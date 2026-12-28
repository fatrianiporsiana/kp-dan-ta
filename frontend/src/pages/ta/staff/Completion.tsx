import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileCheck2,
  RotateCcw,
  Search,
  XCircle,
} from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { Alert, AutoTextarea, Badge } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import { TaGradePreviewModal } from '../TaFormPreviewModal';
import { downloadTaPenilaianPdf, type TaGradeDocData } from '../taDocumentsPdf';
import {
  getTaCompletionStage,
  resolveTaGradeDocument,
  taStaffApi,
  type StudentTA,
  type TaCompletionStage,
} from './api';
import {
  COMPLETION_STAGE_LABELS,
  LoadError,
  StaffFileReaderModal,
  StaffLoadingCard,
  fmtDate,
  fmtSize,
  resolveStaffFilePreview,
  staffBtnCls,
  taStaffPath,
  useSnapshot,
  type StaffPreviewTarget,
} from './shared';

type StageFilter = 'ALL' | 'STAGE_1' | 'WAITING_STAGE_2' | 'STAGE_2' | 'HISTORY';

const STAGE_1_LABELS: Record<string, string> = {
  naskahFinal: 'Naskah Final TA',
  lembarRevisi: 'Lembar Revisi Sidang',
  kartuBimbingan: 'Scan Kartu Bimbingan (Bolak-Balik)',
  jurnalRingkas: 'Naskah Jurnal Ringkas',
  posterA4: 'Poster A4',
  laporanFinal: 'Softfile Laporan Final TA',
  lembarPengesahan: 'Lembar Pengesahan',
  beritaAcara: 'Berita Acara Sidang TA',
};

const STAGE_2_LABELS: Record<string, string> = {
  naskahFinal: 'Softfile Laporan TA (Upload Perpustakaan)',
  tandaTerimaPerpus: 'Surat Tanda Terima Perpustakaan',
  suratTandaTerimaPerpus: 'Surat Tanda Terima Perpustakaan',
  fileScanPerpus: 'Softfile Laporan TA (Upload Perpustakaan)',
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

export default function Completion() {
  const nav = useNavigate();
  const { data, loading, error, reload } = useSnapshot();
  const { popup, showError, closePopup } = useActionPopup();
  const [searchParams] = useSearchParams();
  const targetNim = searchParams.get('nim');

  const [statusFilter, setStatusFilter] = useState<StageFilter>('ALL');
  const [query, setQuery] = useState('');
  const [gradePreview, setGradePreview] = useState<TaGradeDocData | null>(null);

  const allWithStage = useMemo(() => {
    const order: Record<TaCompletionStage, number> = {
      STAGE_1_PENDING: 0,
      STAGE_2_PENDING: 1,
      WAITING_STAGE_2: 2,
      STAGE_1_REJECTED: 3,
      STAGE_2_REJECTED: 4,
      COMPLETED: 5,
      NONE: 6,
    };

    return (data?.students ?? [])
      .map((student) => ({ student, stage: getTaCompletionStage(student) }))
      .filter(({ stage }) => stage !== 'NONE')
      .sort((a, b) => {
        if (targetNim) {
          if (a.student.nim === targetNim && b.student.nim !== targetNim) return -1;
          if (b.student.nim === targetNim && a.student.nim !== targetNim) return 1;
        }
        return order[a.stage] - order[b.stage];
      });
  }, [data?.students, targetNim]);

  const counts = useMemo(
    () => ({
      all: allWithStage.length,
      stage1: allWithStage.filter((x) => x.stage === 'STAGE_1_PENDING').length,
      waiting2: allWithStage.filter((x) => x.stage === 'WAITING_STAGE_2').length,
      stage2: allWithStage.filter((x) => x.stage === 'STAGE_2_PENDING').length,
      history: allWithStage.filter(
        (x) =>
          x.stage === 'STAGE_1_REJECTED' ||
          x.stage === 'STAGE_2_REJECTED' ||
          x.stage === 'COMPLETED',
      ).length,
    }),
    [allWithStage],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allWithStage.filter(({ student, stage }) => {
      if (statusFilter === 'STAGE_1' && stage !== 'STAGE_1_PENDING') return false;
      if (statusFilter === 'WAITING_STAGE_2' && stage !== 'WAITING_STAGE_2') return false;
      if (statusFilter === 'STAGE_2' && stage !== 'STAGE_2_PENDING') return false;
      if (
        statusFilter === 'HISTORY' &&
        stage !== 'STAGE_1_REJECTED' &&
        stage !== 'STAGE_2_REJECTED' &&
        stage !== 'COMPLETED'
      ) {
        return false;
      }

      if (!q) return true;
      return [student.nim, student.name, student.title, student.mainSupervisor?.name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [allWithStage, query, statusFilter]);

  const hasActiveFilter = query.trim() !== '' || statusFilter !== 'ALL';

  const resetFilters = () => {
    setQuery('');
    setStatusFilter('ALL');
  };

  if (loading) {
    return <StaffLoadingCard text="Memuat data penyelesaian TA…" />;
  }

  if (error || !data) {
    return <LoadError message={error || 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  return (
    <DsSectionCard className="p-5 sm:p-6 space-y-5 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEEEEE] pb-4">
        <div className="flex items-center gap-3">
          <span
            className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
            style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
          >
            <FileCheck2 className="h-5 w-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
          </span>
          <div>
            <h2 className="font-bold text-xl text-[#0038BC] leading-tight">
              Penyelesaian Tugas Akhir
            </h2>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[#FDF5EC] border border-[#EF8F00]/30 px-3 py-1 text-xs font-bold text-[#EF8F00] tabular-nums">
            Menunggu: {counts.stage1 + counts.stage2}
          </span>
          <span className="rounded-full bg-[#eef2fa] border border-[#0038BC]/20 px-3 py-1 text-xs font-bold text-[#0038BC] tabular-nums">
            Total: {filtered.length}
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
              placeholder="Cari NIM, nama mahasiswa, judul TA, atau dosen pembimbing..."
              className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
            />
          </div>
          <div className="md:col-span-4">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StageFilter)}
              aria-label="Filter tahap penyelesaian"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
            >
              <option value="ALL">Semua Tahap ({counts.all})</option>
              <option value="STAGE_1">Tahap 1 Menunggu ({counts.stage1})</option>
              <option value="WAITING_STAGE_2">Menunggu Tahap 2 ({counts.waiting2})</option>
              <option value="STAGE_2">Tahap 2 Menunggu ({counts.stage2})</option>
              <option value="HISTORY">Riwayat / Selesai ({counts.history})</option>
            </select>
          </div>
        </div>

        {hasActiveFilter && (
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600">
              Menampilkan <b className="text-[#0038BC]">{filtered.length}</b> dari{' '}
              <b className="text-slate-800">{allWithStage.length}</b> pengajuan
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

      {allWithStage.length === 0 ? (
        <Alert>Belum ada pengajuan penyelesaian TA dari mahasiswa.</Alert>
      ) : filtered.length === 0 ? (
        <Alert t="info">Tidak ada pengajuan penyelesaian TA yang cocok dengan pencarian atau filter.</Alert>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#EEEEEE]">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="bg-[#EEEEEE]/60 border-b border-[#EEEEEE] text-[#0038BC] font-bold">
                <th className="py-3 px-3 w-12 text-center">No</th>
                <th className="py-3 px-3 text-center">Mahasiswa (Nama/NPM)</th>
                <th className="py-3 px-3 text-center">Jalur</th>
                <th className="py-3 px-3 text-center">Tahap &amp; Status</th>
                <th className="py-3 px-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEEEEE]">
              {filtered.map(({ student, stage }, idx) => {
                const gradeDoc = resolveTaGradeDocument(student);
                const badgeStatus =
                  student.c2Status && student.c2Status !== 'NONE'
                    ? student.c2Status
                    : student.c1Status || 'PENDING';

                return (
                  <tr key={student.nim} className="hover:bg-[#eef2fa]/35 transition-colors align-middle">
                    <td className="py-3.5 px-3 text-center font-semibold text-slate-400 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-3 max-w-64">
                      <button
                        type="button"
                        onClick={() => nav(taStaffPath(`penyelesaian-ta/${student.nim}`))}
                        className="font-bold text-slate-900 hover:text-[#0038BC] hover:underline text-left cursor-pointer block leading-snug"
                      >
                        {student.name}
                      </button>
                      <span className="font-mono text-xs text-slate-500">{student.nim}</span>
                      <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{student.title || '-'}</p>
                    </td>
                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      <span className="font-medium text-slate-800">{formatTrackLabel(student.track)}</span>
                      <span className="block text-[11px] text-slate-500">Reg. {student.regular}</span>
                    </td>
                    <td className="py-3.5 px-3 text-center whitespace-nowrap space-y-1">
                      <div>
                        <Badge s={badgeStatus} />
                      </div>
                      <p className="text-[11px] text-slate-500">{COMPLETION_STAGE_LABELS[stage]}</p>
                    </td>
                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      <div className="inline-flex flex-wrap items-center justify-center gap-1.5">
                        {gradeDoc && (
                          <>
                            <button
                              type="button"
                              onClick={() => setGradePreview(gradeDoc)}
                              className={staffBtnCls.outlineBlueSm}
                            >
                              <Award className="w-3.5 h-3.5" />
                              Nilai
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const ok = downloadTaPenilaianPdf(gradeDoc, true);
                                if (!ok) {
                                  showError(
                                    'Pop-up Diblokir',
                                    'Izinkan pop-up browser untuk mengunduh Form Nilai TA.',
                                  );
                                }
                              }}
                              className={staffBtnCls.iconBlue}
                              title="Unduh Form Nilai PDF"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => nav(taStaffPath(`penyelesaian-ta/${student.nim}`))}
                          className={staffBtnCls.outlineBlueSm}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Detail
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <TaGradePreviewModal doc={gradePreview} onClose={() => setGradePreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </DsSectionCard>
  );
}

export function CompletionDetailPage() {
  const { nim } = useParams<{ nim: string }>();
  const nav = useNavigate();
  const { data, loading, error, reload } = useSnapshot();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<StaffPreviewTarget | null>(null);
  const [gradePreview, setGradePreview] = useState<TaGradeDocData | null>(null);
  const noteRef = useRef<HTMLTextAreaElement | null>(null);

  const syncNoteHeight = () => {
    const el = noteRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  };

  useEffect(() => {
    syncNoteHeight();
  }, [note]);

  if (loading) {
    return <StaffLoadingCard text="Memuat detail penyelesaian TA…" />;
  }

  if (error || !data) {
    return <LoadError message={error || 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  const student: StudentTA | undefined = data.students.find((s) => s.nim === nim);
  if (!student) {
    return (
      <DsSectionCard className="p-5 sm:p-6 space-y-4 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg">
        <button
          type="button"
          onClick={() => nav(taStaffPath('penyelesaian-ta'))}
          className={staffBtnCls.outlineBlueSm}
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Penyelesaian TA
        </button>
        <Alert t="error">Data mahasiswa dengan NIM {nim} tidak ditemukan.</Alert>
      </DsSectionCard>
    );
  }

  const stage = getTaCompletionStage(student);
  const gradeDoc = resolveTaGradeDocument(student);
  const trackLabel = formatTrackLabel(student.track);

  const handleOpenDoc = async (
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
    setPreview(await resolveStaffFilePreview(key, label, fileName, undefined, { size }));
  };

  const handleAction = async (targetStage: 1 | 2, approved: boolean) => {
    if (!approved && !note.trim()) {
      showError('Catatan Diperlukan', 'Isi catatan revisi sebelum menolak berkas.');
      return;
    }
    setBusy(true);
    try {
      if (targetStage === 1) {
        if (approved) {
          await taStaffApi.approveCompletionStage1(student.nim, student.c1Id);
          showSuccess(
            'Tahap 1 Disetujui',
            `Berkas Tahap 1 untuk ${student.name} (${student.nim}) telah disetujui.`,
          );
        } else {
          await taStaffApi.rejectCompletionStage1(student.nim, note.trim(), student.c1Id);
          showSuccess(
            'Tahap 1 Ditolak / Revisi',
            `Berkas Tahap 1 untuk ${student.name} (${student.nim}) dikembalikan untuk revisi.`,
          );
        }
      } else {
        if (approved) {
          await taStaffApi.approveCompletionStage2(student.nim, student.c2Id);
          showSuccess(
            'Penyelesaian TA Selesai',
            `Berkas Tahap 2 untuk ${student.name} (${student.nim}) disetujui. Status TA mahasiswa kini Selesai.`,
          );
        } else {
          await taStaffApi.rejectCompletionStage2(student.nim, note.trim(), student.c2Id);
          showSuccess(
            'Tahap 2 Ditolak / Revisi',
            `Berkas Tahap 2 untuk ${student.name} (${student.nim}) dikembalikan untuk revisi.`,
          );
        }
      }
      setNote('');
      await reload(true);
    } catch (err) {
      showError(
        'Gagal Memproses',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses.',
      );
    } finally {
      setBusy(false);
    }
  };

  const c1Entries = Object.entries(student.c1Files || {});
  const c2Entries = Object.entries(student.c2Files || {});

  return (
    <div className="space-y-4">
      <DsSectionCard className="p-5 sm:p-6 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EEEEEE] pb-4">
          <div className="flex items-start gap-3 min-w-0">
            <button
              type="button"
              onClick={() => nav(taStaffPath('penyelesaian-ta'))}
              className={staffBtnCls.outlineBlueSm}
            >
              <ArrowLeft className="w-4 h-4" />
              Kembali
            </button>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-[#0038BC] leading-tight">
                Detail Penyelesaian TA — {student.name}
              </h2>
              <p className="text-xs text-slate-500 font-mono tabular-nums mt-1">
                NPM: {student.nim} • {COMPLETION_STAGE_LABELS[stage]}
              </p>
            </div>
          </div>

          {gradeDoc && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setGradePreview(gradeDoc)}
                className={staffBtnCls.outlineBlueSm}
              >
                <Award className="w-4 h-4" />
                Form Nilai
              </button>
              <button
                type="button"
                onClick={() => {
                  const ok = downloadTaPenilaianPdf(gradeDoc, true);
                  if (!ok) {
                    showError(
                      'Pop-up Diblokir',
                      'Izinkan pop-up browser untuk mengunduh PDF Form Nilai.',
                    );
                  }
                }}
                className={staffBtnCls.primary}
              >
                <Download className="w-4 h-4" />
                Unduh Nilai PDF
              </button>
            </div>
          )}
        </div>

        <section className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] border-b border-[#EEEEEE] pb-2">
            Data Mahasiswa
          </h3>
          <div>
            <InfoRow label="NIM / NPM" value={student.nim} mono />
            <InfoRow label="Nama Lengkap" value={student.name} />
            <InfoRow label="Jalur / Reguler" value={`${trackLabel} • Reguler ${student.regular}`} />
            <InfoRow label="Judul / Topik TA" value={student.title || '-'} />
            <InfoRow label="Pembimbing Utama" value={student.mainSupervisor?.name || '-'} />
          </div>
        </section>

        {/* Tahap 1 */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-[#EEEEEE] pb-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] inline-flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#EF8F00]" />
              Tahap 1 — Berkas Laporan &amp; Pengesahan
            </h3>
            <div className="flex items-center gap-2">
              {student.c1SubmittedAt && (
                <span className="text-[11px] text-slate-400">
                  Diajukan {fmtDate(student.c1SubmittedAt)}
                </span>
              )}
              <Badge s={student.c1Status || 'NONE'} />
            </div>
          </div>

          {c1Entries.length === 0 ? (
            <Alert t="info">Belum ada berkas Tahap 1 yang diunggah.</Alert>
          ) : (
            <div className="rounded-2xl border border-[#EEEEEE] bg-white divide-y divide-[#EEEEEE] overflow-hidden">
              {c1Entries.map(([key, file]) => {
                const label = STAGE_1_LABELS[key] || key;
                const enabled = Boolean(file.name);
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={!enabled}
                    onClick={() =>
                      void handleOpenDoc(key, label, file.name, file.size, file.docId)
                    }
                    className={`w-full text-left px-4 py-3.5 flex items-start gap-3 transition ${
                      enabled
                        ? 'hover:bg-[#eef2fa]/55 active:bg-[#eef2fa] cursor-pointer'
                        : 'opacity-65 cursor-not-allowed bg-slate-50/50'
                    }`}
                  >
                    <FileCheck2 className="w-4 h-4 text-[#EF8F00] shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-slate-500 font-medium">{label}</p>
                      <p
                        className={`text-xs sm:text-sm font-bold truncate mt-0.5 ${
                          enabled ? 'text-[#0038BC]' : 'text-slate-400'
                        }`}
                      >
                        {file.name || 'Belum diunggah'}
                        {file.size ? ` · ${fmtSize(file.size)}` : ''}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {student.c1Note && (
            <Alert t={student.c1Status === 'REJECTED' ? 'error' : 'info'}>
              Catatan Tahap 1: {student.c1Note}
            </Alert>
          )}
        </section>

        {/* Tahap 2 */}
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-[#EEEEEE] pb-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] inline-flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-[#EF8F00]" />
              Tahap 2 — Penyerahan Perpustakaan
            </h3>
            <div className="flex items-center gap-2">
              {student.c2SubmittedAt && (
                <span className="text-[11px] text-slate-400">
                  Diajukan {fmtDate(student.c2SubmittedAt)}
                </span>
              )}
              <Badge s={student.c2Status || 'NONE'} />
            </div>
          </div>

          {c2Entries.length === 0 ? (
            <Alert t="info">Belum ada berkas Tahap 2 yang diunggah.</Alert>
          ) : (
            <div className="rounded-2xl border border-[#EEEEEE] bg-white divide-y divide-[#EEEEEE] overflow-hidden">
              {c2Entries.map(([key, file]) => {
                const label = STAGE_2_LABELS[key] || key;
                const enabled = Boolean(file.name);
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={!enabled}
                    onClick={() =>
                      void handleOpenDoc(key, label, file.name, file.size, file.docId)
                    }
                    className={`w-full text-left px-4 py-3.5 flex items-start gap-3 transition ${
                      enabled
                        ? 'hover:bg-[#eef2fa]/55 active:bg-[#eef2fa] cursor-pointer'
                        : 'opacity-65 cursor-not-allowed bg-slate-50/50'
                    }`}
                  >
                    <FileCheck2 className="w-4 h-4 text-[#EF8F00] shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-slate-500 font-medium">{label}</p>
                      <p
                        className={`text-xs sm:text-sm font-bold truncate mt-0.5 ${
                          enabled ? 'text-[#0038BC]' : 'text-slate-400'
                        }`}
                      >
                        {file.name || 'Belum diunggah'}
                        {file.size ? ` · ${fmtSize(file.size)}` : ''}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {student.c2Note && (
            <Alert t={student.c2Status === 'REJECTED' ? 'error' : 'info'}>
              Catatan Tahap 2: {student.c2Note}
            </Alert>
          )}
        </section>
      </DsSectionCard>

      {(stage === 'STAGE_1_PENDING' || stage === 'STAGE_2_PENDING') && (
        <DsSectionCard className="p-5 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg space-y-3">
          <label className="text-xs font-bold text-[#0038BC] block">
            Catatan Verifikasi {stage === 'STAGE_1_PENDING' ? 'Tahap 1' : 'Tahap 2'}
          </label>
          <AutoTextarea
            ref={noteRef}
            rows={2}
            placeholder="Catatan revisi atau alasan penolakan (wajib diisi jika menolak)"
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
              onClick={() => void handleAction(stage === 'STAGE_1_PENDING' ? 1 : 2, false)}
              className={staffBtnCls.danger}
            >
              <XCircle className="w-4 h-4" />
              Tolak / Revisi
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleAction(stage === 'STAGE_1_PENDING' ? 1 : 2, true)}
              className={staffBtnCls.save}
            >
              <CheckCircle2 className="w-4 h-4" />
              {stage === 'STAGE_1_PENDING' ? 'Setujui Tahap 1' : 'Setujui Tahap 2 (Selesai TA)'}
            </button>
          </div>
        </DsSectionCard>
      )}

      <StaffFileReaderModal preview={preview} onClose={() => setPreview(null)} />
      <TaGradePreviewModal doc={gradePreview} onClose={() => setGradePreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
