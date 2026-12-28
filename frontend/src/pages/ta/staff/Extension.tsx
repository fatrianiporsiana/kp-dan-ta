import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarClock,
  Check,
  Eye,
  FileCheck2,
  FileText,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { Alert, AutoTextarea, Badge } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import { taStaffApi, type StudentTA } from './api';
import {
  LoadError,
  StaffFileReaderModal,
  StaffLoadingCard,
  fmtDate,
  resolveStaffFilePreview,
  staffBtnCls,
  useSnapshot,
  type StaffPreviewTarget,
} from './shared';

type ExtFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';

const EXT_DOC_LABELS: Record<string, string> = {
  kartuBimbingan: 'Scan Kartu Bimbingan (Bolak-Balik)',
  frsSemesterDepan: 'FRS Semester Berjalan',
  buktiPembayaran: 'Bukti Pembayaran Kuliah',
  scan_perpanjangan: 'Scan Berkas Perpanjangan TA',
};

function formatTrackLabel(track?: string): string {
  return track === 'JURNAL' ? 'Jurnal Mandiri' : 'Skripsi';
}

function InfoRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="grid grid-cols-[140px_1fr] sm:grid-cols-[175px_1fr] gap-3 py-2 border-b border-slate-100 last:border-b-0 items-baseline">
      <span className="text-xs font-semibold text-slate-500">{label}</span>
      <span
        className={`text-xs sm:text-sm font-semibold text-slate-900 wrap-break-words ${
          mono ? 'font-mono tabular-nums' : ''
        }`}
      >
        {value || <span className="text-slate-400 font-normal">-</span>}
      </span>
    </div>
  );
}

function ExtensionDetail({
  student,
  onBack,
  onReload,
}: {
  student: StudentTA;
  onBack: () => void;
  onReload: () => Promise<void>;
}) {
  const { popup, showSuccess, showError, closePopup } = useActionPopup();
  const [note, setNote] = useState(student.extNote || '');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<StaffPreviewTarget | null>(null);
  const noteRef = useRef<HTMLTextAreaElement | null>(null);

  const syncNoteHeight = () => {
    const el = noteRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  };

  useEffect(() => {
    setNote(student.extNote || '');
  }, [student.nim, student.extNote]);

  useEffect(() => {
    syncNoteHeight();
  }, [note]);

  const handlePreviewFile = async (
    key: string,
    label: string,
    fileName: string,
    size?: number,
    docId?: string | number,
  ) => {
    if (!fileName) return;
    if (docId) {
      try {
        const url = await taStaffApi.fetchDocumentBlobUrl(docId);
        const kind = /\.(png|jpe?g|webp|gif)$/i.test(fileName)
          ? 'image'
          : /\.(docx?)$/i.test(fileName)
          ? 'word'
          : 'pdf';
        setPreview({ label, fileName, url, kind, size });
        return;
      } catch (err) {
        showError(
          'Gagal Memuat Berkas',
          err instanceof Error ? err.message : `Berkas "${label}" gagal dimuat dari server.`,
        );
        return;
      }
    }
    setPreview(
      await resolveStaffFilePreview(key, label, fileName, student.extData, { size }),
    );
  };

  const decide = async (approved: boolean) => {
    const trimmed = note.trim();
    if (!approved && !trimmed) {
      showError('Catatan Diperlukan', 'Isi catatan alasan penolakan sebelum menolak perpanjangan.');
      return;
    }

    setBusy(true);
    try {
      if (approved) {
        await taStaffApi.approveExtension(student.nim, student.extData?.extId);
        showSuccess(
          'Perpanjangan TA Disetujui',
          `Perpanjangan Tugas Akhir untuk ${student.name} (${student.nim}) telah disetujui.`,
        );
      } else {
        await taStaffApi.rejectExtension(student.nim, trimmed, student.extData?.extId);
        showSuccess(
          'Perpanjangan TA Ditolak / Revisi',
          `Pengajuan perpanjangan TA untuk ${student.name} (${student.nim}) ditolak dengan catatan revisi.`,
        );
      }
      await onReload();
    } catch (err) {
      showError(
        'Gagal Memproses',
        err instanceof Error ? err.message : 'Gagal memproses perpanjangan TA.',
      );
    } finally {
      setBusy(false);
    }
  };

  const trackLabel = formatTrackLabel(student.track);
  const canVerify = student.extStatus === 'PENDING' || student.extStatus === 'IN_REVIEW';

  const docItems = useMemo(() => {
    const keys = Array.from(
      new Set([
        'kartuBimbingan',
        'frsSemesterDepan',
        'buktiPembayaran',
        ...Object.keys(student.extFiles || {}),
      ]),
    );
    return keys
      .map((key) => {
        const file = student.extFiles?.[key];
        const fileName =
          (student.extData?.[key] as string | undefined) || file?.name || '';
        if (!fileName && key === 'scan_perpanjangan') return null;
        return {
          key,
          label: EXT_DOC_LABELS[key] || key,
          fileName,
          size: file?.size,
          docId: file?.docId,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [student.extData, student.extFiles]);

  return (
    <div className="space-y-4">
      <DsSectionCard className="p-5 sm:p-6 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg space-y-6">
        <div className="border-b border-[#EEEEEE] pb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <button type="button" onClick={onBack} className={staffBtnCls.outlineBlueSm}>
              <ArrowLeft className="w-4 h-4" />
              Kembali
            </button>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-[#0038BC] leading-tight">
                Detail Perpanjangan TA — {student.name}
              </h2>
              <p className="text-xs text-slate-500 font-mono tabular-nums mt-1">
                NPM: {student.nim} • Jalur: {trackLabel} • Reguler {student.regular}
              </p>
            </div>
          </div>
          {student.extStatus && <Badge s={student.extStatus} />}
        </div>

        <section className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] border-b border-[#EEEEEE] pb-2">
            Data Mahasiswa &amp; Pengajuan
          </h3>
          <div>
            <InfoRow label="NIM / NPM" value={student.nim} mono />
            <InfoRow label="Nama Lengkap" value={student.name} />
            <InfoRow label="Jalur / Reguler" value={`${trackLabel} • Reguler ${student.regular}`} />
            <InfoRow label="Judul / Topik TA" value={student.title || '-'} />
            <InfoRow label="Pembimbing Utama" value={student.mainSupervisor?.name || '-'} />
            <InfoRow label="Durasi Perpanjangan" value={`${student.extData?.months || 1} bulan`} />
            <InfoRow label="Tanggal Pengajuan" value={fmtDate(student.extSubmittedAt)} />
            {student.extNote && (
              <InfoRow
                label="Catatan Sebelumnya"
                value={<span className="text-red-600">{student.extNote}</span>}
              />
            )}
          </div>
        </section>

        <section className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] border-b border-[#EEEEEE] pb-2">
            Alasan Perpanjangan
          </h3>
          <p className="rounded-xl border border-[#EEEEEE] bg-[#EEEEEE]/35 p-3.5 text-xs sm:text-sm text-slate-800 whitespace-pre-line leading-relaxed">
            {student.extData?.alasan || '-'}
          </p>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-[#EEEEEE] pb-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] inline-flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#EF8F00]" />
              Berkas Persyaratan Perpanjangan
            </h3>
            <span className="text-[11px] text-slate-400">Klik baris untuk pratinjau</span>
          </div>

          <div className="rounded-2xl border border-[#EEEEEE] bg-white divide-y divide-[#EEEEEE] overflow-hidden">
            {docItems.map((item) => {
              const enabled = Boolean(item.fileName);
              return (
                <button
                  key={item.key}
                  type="button"
                  disabled={!enabled}
                  onClick={() =>
                    void handlePreviewFile(
                      item.key,
                      item.label,
                      item.fileName,
                      item.size,
                      item.docId,
                    )
                  }
                  className={`w-full text-left px-4 py-3.5 flex items-start gap-3 transition ${
                    enabled
                      ? 'hover:bg-[#eef2fa]/55 active:bg-[#eef2fa] cursor-pointer'
                      : 'opacity-65 cursor-not-allowed bg-slate-50/50'
                  }`}
                >
                  <FileCheck2 className="w-4 h-4 text-[#EF8F00] shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-slate-500 font-medium">{item.label}</p>
                    <p
                      className={`text-xs sm:text-sm font-bold truncate mt-0.5 ${
                        enabled ? 'text-[#0038BC]' : 'text-slate-400'
                      }`}
                    >
                      {item.fileName || 'Belum diunggah'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </DsSectionCard>

      {canVerify && (
        <DsSectionCard className="p-5 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg space-y-3">
          <label className="text-xs font-bold text-[#0038BC] block">
            Catatan Verifikasi Perpanjangan
          </label>
          <AutoTextarea
            ref={noteRef}
            rows={2}
            placeholder="Catatan penolakan atau revisi (wajib diisi jika menolak)"
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              syncNoteHeight();
            }}
            className="w-full overflow-hidden resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void decide(false)}
              className={staffBtnCls.danger}
            >
              <X className="w-4 h-4" />
              Tolak / Revisi
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void decide(true)}
              className={staffBtnCls.save}
            >
              <Check className="w-4 h-4" />
              {busy ? 'Memproses…' : 'Setujui'}
            </button>
          </div>
        </DsSectionCard>
      )}

      <StaffFileReaderModal preview={preview} onClose={() => setPreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}

export default function Extension() {
  const { data, loading, error, reload } = useSnapshot();
  const [searchParams, setSearchParams] = useSearchParams();
  const nimParam = searchParams.get('nim');

  const [selectedNim, setSelectedNim] = useState<string | null>(nimParam);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ExtFilter>('ALL');

  useEffect(() => {
    setSelectedNim(nimParam);
  }, [nimParam]);

  const openDetail = (nim: string) => {
    setSelectedNim(nim);
    setSearchParams({ nim });
  };

  const closeDetail = () => {
    setSelectedNim(null);
    setSearchParams({});
  };

  const allExtensions = useMemo(
    () => (data?.students ?? []).filter((s) => s.extStatus && s.extStatus !== 'NONE'),
    [data?.students],
  );

  const extensionStudents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allExtensions.filter((s) => {
      if (statusFilter !== 'ALL' && s.extStatus !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        s.nim,
        s.name,
        s.title,
        s.mainSupervisor?.name,
        s.extData?.alasan,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [allExtensions, query, statusFilter]);

  const hasActiveFilter = query.trim() !== '' || statusFilter !== 'ALL';

  const resetFilters = () => {
    setQuery('');
    setStatusFilter('ALL');
  };

  if (loading) {
    return <StaffLoadingCard text="Memuat pengajuan perpanjangan TA…" />;
  }

  if (error || !data) {
    return <LoadError message={error || 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  if (selectedNim) {
    const targetStudent = allExtensions.find((s) => s.nim === selectedNim);
    if (targetStudent) {
      return (
        <ExtensionDetail
          student={targetStudent}
          onBack={closeDetail}
          onReload={() => reload(true)}
        />
      );
    }
  }

  const pendingCount = allExtensions.filter((s) => s.extStatus === 'PENDING').length;

  return (
    <DsSectionCard className="p-5 sm:p-6 space-y-5 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEEEEE] pb-4">
        <div className="flex items-center gap-3">
          <span
            className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
            style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
          >
            <CalendarClock className="h-5 w-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
          </span>
          <div>
            <h2 className="font-bold text-xl text-[#0038BC] leading-tight">
              Perpanjangan Tugas Akhir
            </h2>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[#FDF5EC] border border-[#EF8F00]/30 px-3 py-1 text-xs font-bold text-[#EF8F00] tabular-nums">
            Menunggu: {pendingCount}
          </span>
          <span className="rounded-full bg-[#eef2fa] border border-[#0038BC]/20 px-3 py-1 text-xs font-bold text-[#0038BC] tabular-nums">
            Total: {extensionStudents.length}
          </span>
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-8 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari NIM, nama mahasiswa, judul TA, atau alasan perpanjangan..."
              className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
            />
          </div>
          <div className="md:col-span-4">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ExtFilter)}
              aria-label="Filter status perpanjangan"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
            >
              <option value="ALL">Semua Status</option>
              <option value="PENDING">Menunggu Verifikasi</option>
              <option value="APPROVED">Disetujui</option>
              <option value="REJECTED">Ditolak</option>
            </select>
          </div>
        </div>

        {hasActiveFilter && (
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600">
              Menampilkan <b className="text-[#0038BC]">{extensionStudents.length}</b> dari{' '}
              <b className="text-slate-800">{allExtensions.length}</b> pengajuan
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 rounded-lg border border-[#EF8F00]/50 bg-white px-2.5 py-1 font-semibold text-[#EF8F00] hover:bg-[#FDF5EC] transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filter
            </button>
          </div>
        )}
      </div>

      {allExtensions.length === 0 ? (
        <Alert>Belum ada pengajuan perpanjangan TA dari mahasiswa.</Alert>
      ) : extensionStudents.length === 0 ? (
        <Alert t="info">Tidak ada pengajuan perpanjangan yang cocok dengan pencarian atau filter.</Alert>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#EEEEEE]">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="bg-[#EEEEEE]/60 border-b border-[#EEEEEE] text-[#0038BC] font-bold">
                <th className="py-3 px-3 w-12 text-center">No</th>
                <th className="py-3 px-3 text-center">Mahasiswa (Nama/NPM)</th>
                <th className="py-3 px-3 text-center">Jalur</th>
                <th className="py-3 px-3 text-center">Alasan</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEEEEE]">
              {extensionStudents.map((s, idx) => (
                <tr key={s.nim} className="hover:bg-[#eef2fa]/35 transition-colors align-middle">
                  <td className="py-3.5 px-3 text-center font-semibold text-slate-400 tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="py-3.5 px-3">
                    <button
                      type="button"
                      onClick={() => openDetail(s.nim)}
                      className="font-bold text-slate-900 hover:text-[#0038BC] hover:underline text-left cursor-pointer block leading-snug"
                    >
                      {s.name}
                    </button>
                    <span className="font-mono text-xs text-slate-500">{s.nim}</span>
                  </td>
                  <td className="py-3.5 px-3 text-center whitespace-nowrap">
                    <span className="font-medium text-slate-800">{formatTrackLabel(s.track)}</span>
                    <span className="block text-[11px] text-slate-500">
                      {s.extData?.months || 1} bulan
                    </span>
                  </td>
                  <td className="py-3.5 px-3 text-slate-600 max-w-64">
                    <span className="line-clamp-2">{s.extData?.alasan || '-'}</span>
                  </td>
                  <td className="py-3.5 px-3 text-center whitespace-nowrap">
                    {s.extStatus && <Badge s={s.extStatus} />}
                  </td>
                  <td className="py-3.5 px-3 text-center whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openDetail(s.nim)}
                      className={staffBtnCls.outlineBlueSm}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Detail
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DsSectionCard>
  );
}
