import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarClock, Check, Eye, FileCheck2, Search, X } from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { Alert, Badge } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import { taStaffApi, type StudentTA } from './api';
import {
  LoadError,
  StaffFileReaderModal,
  StaffLoadingCard,
  fmtDate,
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
  const { popup, showSuccess, showError, closePopup } = useActionPopup();
  const [searchParams, setSearchParams] = useSearchParams();
  const targetNim = searchParams.get('nim');

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ExtFilter>('ALL');
  const [selectedNim, setSelectedNim] = useState<string | null>(targetNim);
  const [busyNim, setBusyNim] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [preview, setPreview] = useState<StaffPreviewTarget | null>(null);

  useEffect(() => {
    if (targetNim) setSelectedNim(targetNim);
  }, [targetNim]);

  useEffect(() => {
    if (!targetNim || loading) return;
    const el = document.getElementById(`ta-ext-item-${targetNim}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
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
        s.title,
        s.mainSupervisor?.name,
        s.extData?.alasan,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [data?.students, query, statusFilter]);

  if (loading) {
    return <StaffLoadingCard text="Memuat pengajuan perpanjangan TA…" />;
  }

  if (error || !data) {
    return <LoadError message={error || 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  const activeStudent: StudentTA | null =
    extensionStudents.find((s) => s.nim === selectedNim) ||
    data.students.find((s) => s.nim === selectedNim && s.extStatus && s.extStatus !== 'NONE') ||
    null;

  const openDetail = (nim: string) => {
    setSelectedNim((prev) => {
      const next = prev === nim ? null : nim;
      if (next) setSearchParams({ nim: next });
      else setSearchParams({});
      return next;
    });
  };

  const closeDetail = () => {
    setSelectedNim(null);
    setSearchParams({});
  };

  const handlePreviewFile = async (
    student: StudentTA,
    key: 'kartuBimbingan' | 'frsSemesterDepan' | 'buktiPembayaran',
    label: string,
  ) => {
    const fileName =
      (student.extData?.[key] as string | undefined) || student.extFiles?.[key]?.name || '';
    if (!fileName) return;
    setPreview(
      await resolveStaffFilePreview(key, label, fileName, student.extData, {
        size: student.extFiles?.[key]?.size,
      }),
    );
  };

  const decide = async (student: StudentTA, approved: boolean) => {
    const note = notes[student.nim]?.trim() || '';
    if (!approved && !note) {
      showError('Catatan Diperlukan', 'Isi catatan alasan penolakan sebelum menolak perpanjangan.');
      return;
    }
    setBusyNim(student.nim);
    try {
      if (approved) {
        await taStaffApi.approveExtension(student.nim);
        showSuccess(
          'Perpanjangan TA Disetujui',
          `Perpanjangan Tugas Akhir untuk ${student.name} (${student.nim}) telah disetujui.`,
        );
      } else {
        await taStaffApi.rejectExtension(student.nim, note);
        showSuccess(
          'Perpanjangan TA Ditolak',
          `Pengajuan perpanjangan TA untuk ${student.name} (${student.nim}) ditolak dengan catatan revisi.`,
        );
      }
      await reload();
    } catch (err) {
      showError(
        'Gagal Memproses',
        err instanceof Error ? err.message : 'Gagal memproses perpanjangan TA.',
      );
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
              <h2 className="font-bold text-lg text-[#1d399c]">Perpanjangan Tugas Akhir</h2>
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
              placeholder="Cari NIM, nama mahasiswa, judul TA, atau alasan perpanjangan..."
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

        {extensionStudents.length === 0 ? (
          <Alert t="info">Tidak ada pengajuan perpanjangan TA yang cocok dengan filter.</Alert>
        ) : (
          <div className="space-y-2.5">
            {extensionStudents.map((s) => {
              const isSelected = activeStudent?.nim === s.nim;
              return (
                <div
                  key={s.nim}
                  id={`ta-ext-item-${s.nim}`}
                  className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                    isSelected
                      ? 'border-blue-500 bg-blue-50/50'
                      : 'border-slate-200 bg-slate-50/60 hover:border-blue-400 hover:bg-blue-50/40'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openDetail(s.nim)}
                        className="font-bold text-sm text-[#1d399c] hover:underline text-left cursor-pointer"
                      >
                        {s.name}
                      </button>
                      <span className="font-mono text-xs text-slate-500">({s.nim})</span>
                      <Badge s={s.extStatus || 'PENDING'} />
                    </div>
                    <p className="text-xs text-slate-700 truncate">
                      Topik: <b>{s.title || '-'}</b> • Durasi: <b>{s.extData?.months || 1} bulan</b>
                    </p>
                    <p className="text-[11px] text-slate-500 line-clamp-1">
                      Alasan: {s.extData?.alasan || '-'}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openDetail(s.nim)}
                    className={staffBtnCls.outlineBlue}
                  >
                    <Eye className="w-4 h-4" />
                    {isSelected ? 'Tutup Detail' : 'Detail & Berkas'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </DsSectionCard>

      {activeStudent && (
        <DsSectionCard className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <h3 className="font-bold text-base text-[#1d399c]">
                Detail Perpanjangan — {activeStudent.name} ({activeStudent.nim})
              </h3>
              <p className="text-xs text-slate-500">
                Diajukan pada {fmtDate(activeStudent.extSubmittedAt)} • Durasi{' '}
                {activeStudent.extData?.months || 1} bulan
              </p>
            </div>
            <button type="button" onClick={closeDetail} className={staffBtnCls.outlineBlueSm}>
              Tutup
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs space-y-1">
            <p className="font-bold text-[#1d399c]">Alasan Perpanjangan</p>
            <p className="text-slate-700 leading-relaxed">
              {activeStudent.extData?.alasan || '-'}
            </p>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-bold text-[#1d399c] flex items-center gap-1.5">
              <FileCheck2 className="w-4 h-4 text-[#e07016]" />
              Berkas Persyaratan Perpanjangan
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {EXT_DOC_FIELDS.map(({ key, label }) => {
                const fileName =
                  (activeStudent.extData?.[key] as string | undefined) ||
                  activeStudent.extFiles?.[key]?.name;
                return (
                  <div
                    key={key}
                    className="rounded-xl border border-slate-200 bg-white p-3 flex flex-col justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-800">{label}</p>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {fileName || 'Belum diunggah'}
                      </p>
                    </div>
                    {fileName && (
                      <button
                        type="button"
                        onClick={() => void handlePreviewFile(activeStudent, key, label)}
                        className={staffBtnCls.outlineBlueSm}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Pratinjau
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {activeStudent.extStatus === 'PENDING' && (
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-slate-200">
              <input
                type="text"
                value={notes[activeStudent.nim] ?? ''}
                onChange={(e) =>
                  setNotes((prev) => ({ ...prev, [activeStudent.nim]: e.target.value }))
                }
                placeholder="Catatan penolakan/revisi (wajib jika menolak)..."
                className={`${staffInputCls} flex-1`}
              />
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busyNim === activeStudent.nim}
                  onClick={() => void decide(activeStudent, false)}
                  className={staffBtnCls.danger}
                >
                  <X className="w-4 h-4" />
                  Tolak
                </button>
                <button
                  type="button"
                  disabled={busyNim === activeStudent.nim}
                  onClick={() => void decide(activeStudent, true)}
                  className={staffBtnCls.save}
                >
                  <Check className="w-4 h-4" />
                  ACC Perpanjangan
                </button>
              </div>
            </div>
          )}

          {activeStudent.extStatus === 'REJECTED' && activeStudent.extNote && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              Catatan Revisi: {activeStudent.extNote}
            </p>
          )}
        </DsSectionCard>
      )}

      <StaffFileReaderModal preview={preview} onClose={() => setPreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
