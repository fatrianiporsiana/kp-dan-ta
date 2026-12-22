import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarClock, Check, Eye, FileCheck2, Search, X } from 'lucide-react';
import { Badge, Alert } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { kpStaffApi, type StudentKP } from './api';
import {
  LoadError,
  StaffFileReaderModal,
  StaffLoadingCard,
  resolveStaffFilePreview,
  staffBtnCls,
  staffInputCls,
  useSnapshot,
  type StaffPreviewTarget,
} from './shared';

type ExtFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';

const EXT_DOC_FIELDS: Array<{
  key: 'kartuBimbingan' | 'frsSemesterDepan' | 'buktiPembayaran';
  label: string;
}> = [
  { key: 'kartuBimbingan', label: 'Scan Kartu Bimbingan (Bolak-Balik)' },
  { key: 'frsSemesterDepan', label: 'FRS Semester Berjalan' },
  { key: 'buktiPembayaran', label: 'Bukti Pembayaran Kuliah' },
];

export default function Extension() {
  const { data, loading, error, reload } = useSnapshot();
  const [searchParams, setSearchParams] = useSearchParams();
  const targetNim = searchParams.get('nim');

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ExtFilter>('ALL');
  const [selectedNim, setSelectedNim] = useState<string | null>(targetNim);
  const [busyNim, setBusyNim] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; msg: string } | null>(null);
  const [preview, setPreview] = useState<StaffPreviewTarget | null>(null);
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  useEffect(() => {
    if (targetNim) {
      setSelectedNim(targetNim);
    }
  }, [targetNim]);

  useEffect(() => {
    if (!targetNim || loading) return;
    const el = document.getElementById(`ext-item-${targetNim}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [targetNim, loading]);

  const extensionStudents = useMemo(() => {
    const list = (data?.students ?? []).filter(
      (s) => s.extStatus && s.extStatus !== 'NONE',
    );
    const q = query.trim().toLowerCase();

    return list.filter((s) => {
      if (statusFilter !== 'ALL' && s.extStatus !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        s.nim,
        s.name,
        s.company,
        s.fieldSupervisor,
        s.regData?.judul,
        s.extData?.alasan,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [data?.students, query, statusFilter]);

  if (loading) {
    return <StaffLoadingCard text="Memuat pengajuan perpanjangan…" />;
  }

  if (error || !data) {
    return <LoadError message={error || 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  const activeStudent: StudentKP | null =
    extensionStudents.find((s) => s.nim === selectedNim) ||
    data.students.find((s) => s.nim === selectedNim && s.extStatus && s.extStatus !== 'NONE') ||
    null;

  const openDetail = (nim: string) => {
    setSelectedNim((prev) => {
      const next = prev === nim ? null : nim;
      if (next) {
        setSearchParams({ nim: next });
      } else {
        setSearchParams({});
      }
      return next;
    });
  };

  const closeDetail = () => {
    setSelectedNim(null);
    setSearchParams({});
  };

  const handlePreviewFile = async (
    student: StudentKP,
    key: 'kartuBimbingan' | 'frsSemesterDepan' | 'buktiPembayaran',
    label: string,
  ) => {
    const fileName = student.extData?.[key] || student.extFiles?.[key]?.name || '';
    if (!fileName) return;
    const docId = student.extData?.[`${key}DocId`];
    if (docId) {
      try {
        const url = await kpStaffApi.fetchDocumentBlobUrl(docId);
        const kind = /\.(png|jpe?g|webp|gif)$/i.test(fileName) ? 'image' : 'pdf';
        setPreview({
          label,
          fileName,
          url,
          kind,
          size: student.extFiles?.[key]?.size,
        });
        return;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : `Berkas "${label}" gagal dimuat dari server.`;
        setFeedback({ type: 'error', msg });
        showError('Pratinjau Gagal', msg);
        return;
      }
    }
    setPreview(
      await resolveStaffFilePreview(key, label, fileName, student.extData, {
        size: student.extFiles?.[key]?.size,
      }),
    );
  };

  const decide = async (nim: string, approved: boolean) => {
    setFeedback(null);
    setBusyNim(nim);
    const target = data.students.find((s) => s.nim === nim);
    const extId = target?.extData?.extId;
    try {
      if (approved) {
        await kpStaffApi.approveExtension(nim, extId);
        const msg = `Perpanjangan KP untuk NIM ${nim} telah disetujui.`;
        setFeedback({ type: 'ok', msg });
        showSuccess('Perpanjangan KP Disetujui', msg);
      } else {
        await kpStaffApi.rejectExtension(nim, notes[nim]?.trim() || 'Perlu dilengkapi', extId);
        const msg = `Pengajuan perpanjangan KP untuk NIM ${nim} ditolak.`;
        setFeedback({ type: 'ok', msg });
        showSuccess('Perpanjangan KP Ditolak', msg);
      }
      await reload();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memproses perpanjangan KP.';
      setFeedback({
        type: 'error',
        msg,
      });
      showError('Proses Perpanjangan Gagal', msg);
    } finally {
      setBusyNim(null);
    }
  };

  const pendingCount = data.students.filter((s) => s.extStatus === 'PENDING').length;

  return (
    <div className="space-y-4">
      <DsSectionCard className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-orange-50 text-[#e07016] p-2.5">
              <CalendarClock className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-bold text-lg text-[#1d399c]">
                Perpanjangan Kerja Praktek
              </h2>
              <p className="text-xs text-slate-500">
                Cari mahasiswa, periksa detail berkas persyaratan, lalu setujui atau tolak pengajuan.
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-[#1d399c]">
            Menunggu: {pendingCount} • Total: {extensionStudents.length}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-8 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari NIM, nama mahasiswa, instansi, topik, atau alasan perpanjangan..."
              className={`${staffInputCls} pl-9`}
            />
          </div>
          <div className="sm:col-span-4">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ExtFilter)}
              className={staffInputCls}
            >
              <option value="ALL">Semua Status</option>
              <option value="PENDING">Menunggu Verifikasi</option>
              <option value="APPROVED">Disetujui</option>
              <option value="REJECTED">Ditolak</option>
            </select>
          </div>
        </div>

        {feedback && <Alert t={feedback.type}>{feedback.msg}</Alert>}

        {extensionStudents.length === 0 ? (
          <Alert>Tidak ada pengajuan perpanjangan yang cocok dengan filter.</Alert>
        ) : (
          <div className="space-y-2.5">
            {extensionStudents.map((s) => {
              const isSelected = activeStudent?.nim === s.nim;
              const isHighlighted = targetNim === s.nim;
              return (
                <div
                  key={s.nim}
                  id={`ext-item-${s.nim}`}
                  className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                    isSelected || isHighlighted
                      ? 'border-blue-600 bg-blue-50/70 ring-1 ring-blue-200'
                      : 'border-slate-200 bg-slate-50/60 hover:border-blue-400 hover:bg-blue-50/40 active:bg-blue-100/60'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-[#1d399c]">{s.name}</span>
                      <span className="font-mono text-xs text-slate-500">({s.nim})</span>
                      {s.extStatus && <Badge s={s.extStatus} />}
                    </div>
                    <p className="text-xs text-slate-700 truncate">
                      Instansi: <b>{s.company || '-'}</b> • Alasan: {s.extData?.alasan || '-'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openDetail(s.nim)}
                    className={`${staffBtnCls.outlineBlue} shrink-0`}
                  >
                    <Eye className="w-4 h-4" />
                    {isSelected ? 'Tutup Detail' : 'Detail & Aksi'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </DsSectionCard>

      {activeStudent && (
        <DsSectionCard className="p-4 sm:p-5 space-y-4 border-blue-200">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h3 className="font-bold text-base text-[#1d399c]">
                Detail Perpanjangan KP — {activeStudent.name} ({activeStudent.nim})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Jalur KP: <b>{activeStudent.regData?.jalurKp || 'Magang'}</b> • Instansi:{' '}
                <b>{activeStudent.company || '-'}</b>
              </p>
            </div>
            <div className="flex items-center gap-2">
              {activeStudent.extStatus && <Badge s={activeStudent.extStatus} />}
              <button
                type="button"
                onClick={closeDetail}
                className={staffBtnCls.outlineBlueSm}
              >
                Tutup
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-slate-50 rounded-xl p-3.5 border border-slate-200">
            <p><b>NIM:</b> {activeStudent.nim}</p>
            <p><b>Nama:</b> {activeStudent.name}</p>
            <p><b>Instansi:</b> {activeStudent.company || '-'}</p>
            <p><b>Pembimbing Lapangan:</b> {activeStudent.fieldSupervisor || '-'}</p>
            <p className="sm:col-span-2">
              <b>Judul / Topik KP:</b> {activeStudent.regData?.judul || '-'}
            </p>
            {activeStudent.extSubmittedAt && (
              <p className="sm:col-span-2">
                <b>Tanggal Pengajuan:</b>{' '}
                {new Date(activeStudent.extSubmittedAt).toLocaleString('id-ID')}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <p className="text-xs font-bold text-slate-700">Alasan Perpanjangan</p>
            <p className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-800 whitespace-pre-line">
              {activeStudent.extData?.alasan || '-'}
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold text-[#1d399c]">
              Berkas Persyaratan Perpanjangan (Klik untuk Pratinjau)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {EXT_DOC_FIELDS.map(({ key, label }) => {
                const fileName =
                  activeStudent.extData?.[key] || activeStudent.extFiles?.[key]?.name || '';
                const hasFile = Boolean(fileName);
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={!hasFile}
                    onClick={() => void handlePreviewFile(activeStudent, key, label)}
                    className={`rounded-xl border p-3 text-left text-xs transition ${
                      hasFile
                        ? 'border-blue-200 bg-blue-50/40 hover:border-blue-500 hover:bg-blue-50 active:bg-blue-100/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer'
                        : 'border-slate-200 bg-slate-50 opacity-70 cursor-not-allowed'
                    }`}
                  >
                    <p className="font-bold text-slate-800 truncate">{label}</p>
                    <p
                      className={`mt-1 font-semibold inline-flex items-center gap-1.5 truncate max-w-full ${
                        hasFile ? 'text-[#1d399c]' : 'text-slate-400'
                      }`}
                    >
                      <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{fileName || 'Belum diunggah'}</span>
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {activeStudent.extStatus === 'PENDING' ? (
            <div className="space-y-3 border-t border-slate-200 pt-3">
              <input
                type="text"
                placeholder="Catatan penolakan (opsional jika ditolak)"
                value={notes[activeStudent.nim] || ''}
                onChange={(e) =>
                  setNotes((prev) => ({ ...prev, [activeStudent.nim]: e.target.value }))
                }
                className={staffInputCls}
              />

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={busyNim === activeStudent.nim}
                  onClick={() => void decide(activeStudent.nim, false)}
                  className={staffBtnCls.danger}
                >
                  <X className="w-4 h-4" />
                  Tolak
                </button>
                <button
                  type="button"
                  disabled={busyNim === activeStudent.nim}
                  onClick={() => void decide(activeStudent.nim, true)}
                  className={staffBtnCls.save}
                >
                  <Check className="w-4 h-4" />
                  {busyNim === activeStudent.nim ? 'Memproses…' : 'Setujui'}
                </button>
              </div>
            </div>
          ) : (
            activeStudent.extNote && (
              <Alert t={activeStudent.extStatus === 'REJECTED' ? 'error' : 'info'}>
                Catatan: {activeStudent.extNote}
              </Alert>
            )
          )}
        </DsSectionCard>
      )}

      <StaffFileReaderModal preview={preview} onClose={() => setPreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
