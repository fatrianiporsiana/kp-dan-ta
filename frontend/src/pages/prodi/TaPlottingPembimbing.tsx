import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  FileText,
  RotateCcw,
  Search,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../components/ActionPopup';
import { DsSectionCard } from '../../components/DesignSystem';
import { Badge } from '../../components/ui';
import { buildTaFormDocForStudent, type StudentTA } from '../ta/staff/api';
import { TaFormPreviewModal } from '../ta/TaFormPreviewModal';
import type { TaFormDocData } from '../ta/taDocumentsPdf';
import { prodiApi } from './api';
import {
  Alert,
  Button,
  EmptyState,
  LecturerCombobox,
  LoadError,
  Page,
  PageLoader,
  fmtDate,
  useSnapshot,
  type LecturerComboOption,
} from './shared';

type StatusFilter = 'ALL' | 'PENDING' | 'APPROVED';
type TrackFilter = 'ALL' | 'SKRIPSI' | 'JURNAL';

export default function TaPlottingPembimbing() {
  const { data, loading, error, reload } = useSnapshot('ta');
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [trackFilter, setTrackFilter] = useState<TrackFilter>('ALL');

  const [detailStudent, setDetailStudent] = useState<StudentTA | null>(null);
  const [formPreview, setFormPreview] = useState<TaFormDocData | null>(null);
  const [plottingStudent, setPlottingStudent] = useState<StudentTA | null>(null);

  const [mainId, setMainId] = useState('');
  const [coId, setCoId] = useState('');
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectNote, setRejectNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');

  const verifiedStudents = useMemo(
    () => (data?.taStudents ?? []).filter((s) => s.regStatus === 'APPROVED'),
    [data],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return verifiedStudents.filter((s) => {
      const isApproved = s.prodiApprovalStatus === 'APPROVED' && Boolean(s.mainSupervisor);

      if (statusFilter === 'PENDING' && isApproved) return false;
      if (statusFilter === 'APPROVED' && !isApproved) return false;
      if (trackFilter !== 'ALL' && s.track !== trackFilter) return false;

      if (!q) return true;
      return [
        s.nim,
        s.name,
        s.title,
        s.mainSupervisor?.name,
        s.coSupervisor?.name,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [verifiedStudents, search, statusFilter, trackFilter]);

  if (loading) return <PageLoader />;
  if (error || !data) {
    return (
      <Page>
        <LoadError message={error ?? 'Data kosong.'} onRetry={() => void reload()} />
      </Page>
    );
  }

  const { taLecturerWorkloads, taLecturers, taStudents } = data;
  const lecturerNameById = (id?: string) =>
    taLecturers.find((l) => l.id === id)?.name || id || '-';

  const hasActiveFilter =
    search.trim() !== '' || statusFilter !== 'ALL' || trackFilter !== 'ALL';

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
    setTrackFilter('ALL');
  };

  const initSupervisorState = (s: StudentTA) => {
    setActionError('');
    setShowRejectBox(false);
    setRejectNote('');
    const initialMain =
      s.mainSupervisor?.id ||
      s.proposedSupervisors?.[0] ||
      '';
    const initialCo =
      s.coSupervisor?.id ||
      s.proposedSupervisors?.[1] ||
      '';
    setMainId(initialMain);
    setCoId(initialCo === initialMain ? '' : initialCo);
  };

  const openDetailModal = (s: StudentTA) => {
    initSupervisorState(s);
    setDetailStudent(s);
  };

  const openPlottingModal = (s: StudentTA) => {
    initSupervisorState(s);
    setPlottingStudent(s);
  };

  const buildComboOptions = (
    targetStudent: StudentTA,
    excludeId?: string,
  ): LecturerComboOption[] => {
    const conflicts = targetStudent.schedule
      ? prodiApi.getDefenseConflicts(
          taStudents,
          targetStudent.nim,
          targetStudent.schedule.date,
          targetStudent.schedule.time,
        )
      : new Map<string, string>();

    return taLecturerWorkloads.map((w) => {
      const conflictReason = conflicts.get(w.lecturer.id);
      const isSameAsOther = Boolean(excludeId && w.lecturer.id === excludeId);
      const isCurrentMainOrCo =
        targetStudent.mainSupervisor?.id === w.lecturer.id ||
        targetStudent.coSupervisor?.id === w.lecturer.id;
      const quotaBlocked = w.isFull && !isCurrentMainOrCo;

      const disabled = Boolean(quotaBlocked || isSameAsOther || conflictReason);
      const disabledReason = quotaBlocked
        ? 'Kuota Penuh'
        : isSameAsOther
        ? 'Sudah dipilih'
        : conflictReason
        ? 'Bentrok Jadwal'
        : undefined;

      return {
        id: w.lecturer.id,
        name: w.lecturer.name,
        nidn: w.lecturer.nidn,
        quotaText: `${w.adviseeCount}/${w.maxQuota} mhs`,
        secondaryText: `Menguji: ${w.examinerCount} sidang`,
        disabled,
        disabledReason,
      };
    });
  };

  const handleAssign = async (target?: StudentTA | null) => {
    const studentTarget = target ?? plottingStudent;
    if (!studentTarget) return;
    setActionError('');
    setSubmitting(true);
    try {
      const msg = await prodiApi.approveTaSupervisor({
        pendaftaranId: studentTarget.pendaftaranId,
        nim: studentTarget.nim,
        mainId,
        coId: coId || undefined,
      });
      setPlottingStudent(null);
      setDetailStudent(null);
      await reload();
      showSuccess('Pembimbing Ditetapkan', msg);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Gagal menetapkan pembimbing TA.';
      setActionError(msg);
      showError('Gagal Menetapkan', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async (target?: StudentTA | null) => {
    const studentTarget = target ?? plottingStudent ?? detailStudent;
    if (!studentTarget) return;
    if (!rejectNote.trim()) {
      setActionError('Tuliskan alasan penolakan terlebih dahulu.');
      return;
    }
    setActionError('');
    setSubmitting(true);
    try {
      const msg = await prodiApi.rejectTaSupervisor({
        pendaftaranId: studentTarget.pendaftaranId,
        nim: studentTarget.nim,
        catatan: rejectNote,
      });
      setPlottingStudent(null);
      setDetailStudent(null);
      setShowRejectBox(false);
      setRejectNote('');
      await reload();
      showSuccess('Pendaftaran Ditolak', msg);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Gagal menolak pendaftaran TA.';
      setActionError(msg);
      showError('Gagal Menolak', msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Page>
      <ActionPopup popup={popup} onClose={closePopup} />

      <DsSectionCard className="p-5 sm:p-6 space-y-5 border border-slate-200 bg-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.12)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <span
              className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
              style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
            >
              <UserCheck className="h-5 w-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
            </span>
            <div>
              <h1 className="font-bold text-xl text-[#0038BC] leading-tight">
                Plotting Pembimbing TA
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Penetapan Dosen Pembimbing Utama &amp; Co-Pembimbing untuk pendaftaran TA terverifikasi Staf.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#EEEEEE] border border-slate-200 px-3 py-1 text-xs font-bold text-[#0038BC] tabular-nums">
            Total: {filtered.length}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-12 items-center">
          <div className="relative sm:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari NIM, nama mahasiswa, judul, atau dosen..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15"
            />
          </div>
          <div className="sm:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15"
            >
              <option value="ALL">Semua Status</option>
              <option value="PENDING">Menunggu Plotting</option>
              <option value="APPROVED">Sudah Ditetapkan</option>
            </select>
          </div>
          <div className="sm:col-span-3">
            <select
              value={trackFilter}
              onChange={(e) => setTrackFilter(e.target.value as TrackFilter)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15"
            >
              <option value="ALL">Semua Jalur</option>
              <option value="SKRIPSI">Skripsi</option>
              <option value="JURNAL">Jurnal Mandiri</option>
            </select>
          </div>
          <div className="sm:col-span-1 flex justify-end">
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                title="Reset filter"
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white hover:bg-[#EEEEEE] px-3 py-2 text-xs font-semibold text-slate-700 cursor-pointer transition"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#EF8F00]" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState title="Tidak ada mahasiswa pada filter ini">
            Belum ada pendaftaran TA terverifikasi Staf yang sesuai dengan filter.
          </EmptyState>
        ) : (
          <>
            <div className="hidden lg:block overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#EEEEEE]/70 border-b border-slate-200 text-[#0038BC] uppercase">
                    <th className="py-3 px-3 font-bold w-10 text-center">No</th>
                    <th className="py-3 px-3 font-bold">Mahasiswa</th>
                    <th className="py-3 px-3 font-bold">Jalur</th>
                    <th className="py-3 px-3 font-bold">Judul</th>
                    <th className="py-3 px-3 font-bold">Usulan</th>
                    <th className="py-3 px-3 font-bold">Ditetapkan</th>
                    <th className="py-3 px-3 font-bold">Status</th>
                    <th className="py-3 px-3 font-bold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {filtered.map((s, idx) => {
                    const isFinal =
                      s.prodiApprovalStatus === 'APPROVED' && Boolean(s.mainSupervisor);

                    return (
                      <tr key={s.nim} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-3 text-center font-semibold text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-bold text-slate-900">{s.name}</p>
                          <p className="font-mono text-[11px] text-slate-500">{s.nim}</p>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="inline-block rounded-full bg-[#0038BC]/10 border border-[#0038BC]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#0038BC]">
                            {s.track === 'JURNAL' ? 'Jurnal Mandiri' : 'Skripsi'} · Reg. {s.regular}
                          </span>
                        </td>
                        <td className="py-3 px-3 max-w-xs">
                          <p className="text-slate-700 line-clamp-2" title={s.title}>
                            {s.title || '-'}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-slate-600">
                          <p>1. {lecturerNameById(s.proposedSupervisors?.[0])}</p>
                          {s.proposedSupervisors?.[1] && (
                            <p>2. {lecturerNameById(s.proposedSupervisors[1])}</p>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          {isFinal ? (
                            <div className="space-y-0.5">
                              <p className="font-semibold text-[#0038BC]">
                                {s.mainSupervisor?.name}
                              </p>
                              {s.coSupervisor && (
                                <p className="text-[11px] text-slate-500">
                                  Co: {s.coSupervisor.name}
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">Belum ditetapkan</span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <Badge s={isFinal ? 'APPROVED' : 'PENDING'} />
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="outline"
                              className="px-2.5 py-1.5 text-xs"
                              icon={<Eye className="h-3.5 w-3.5" />}
                              onClick={() => openDetailModal(s)}
                            >
                              Detail
                            </Button>
                            <Button
                              variant={isFinal ? 'outline' : 'primary'}
                              className="px-2.5 py-1.5 text-xs"
                              icon={<UserCheck className="h-3.5 w-3.5" />}
                              onClick={() => openPlottingModal(s)}
                            >
                              {isFinal ? 'Ubah' : 'Plot'}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="lg:hidden space-y-3">
              {filtered.map((s) => {
                const isFinal =
                  s.prodiApprovalStatus === 'APPROVED' && Boolean(s.mainSupervisor);
                return (
                  <div
                    key={s.nim}
                    className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-sm text-[#0038BC]">{s.name}</p>
                        <p className="font-mono text-xs text-slate-500">{s.nim}</p>
                      </div>
                      <Badge s={isFinal ? 'APPROVED' : 'PENDING'} />
                    </div>
                    <p className="text-xs text-slate-700">{s.title}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button
                        variant="outline"
                        className="text-xs"
                        icon={<Eye className="h-3.5 w-3.5" />}
                        onClick={() => openDetailModal(s)}
                      >
                        Detail
                      </Button>
                      <Button
                        variant="primary"
                        className="text-xs"
                        icon={<UserCheck className="h-3.5 w-3.5" />}
                        onClick={() => openPlottingModal(s)}
                      >
                        {isFinal ? 'Ubah' : 'Plot'}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </DsSectionCard>

      {/* ─── Modal Detail & Berkas Pendaftaran TA ─── */}
      {detailStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setDetailStudent(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4 max-h-[88vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#0038BC]">
                  Detail Pendaftaran TA — {detailStudent.name}
                </h3>
                <p className="text-xs text-slate-500">
                  NIM {detailStudent.nim} • {detailStudent.track} Reguler {detailStudent.regular}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailStudent(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-[#EEEEEE] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl border border-slate-200 bg-[#EEEEEE]/50 p-3 space-y-1">
                <p className="text-[11px] font-bold uppercase text-[#0038BC]">Identitas &amp; Akademik</p>
                <p>Email: {detailStudent.email}</p>
                <p>No. HP: {detailStudent.phone}</p>
                <p>
                  IPK: <b>{detailStudent.regData?.ipk || '-'}</b> • TOEFL:{' '}
                  <b>{detailStudent.regData?.toefl || '-'}</b>
                </p>
                <p>Tanggal Daftar: {fmtDate(detailStudent.regSubmittedAt)}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-[#EEEEEE]/50 p-3 space-y-1">
                <p className="text-[11px] font-bold uppercase text-[#0038BC]">Usulan Pembimbing</p>
                <p>1. {lecturerNameById(detailStudent.proposedSupervisors?.[0])}</p>
                <p>2. {lecturerNameById(detailStudent.proposedSupervisors?.[1])}</p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-[#EEEEEE]/50 p-3 text-xs space-y-1">
              <p className="text-[11px] font-bold uppercase text-[#0038BC]">Judul / Topik TA</p>
              <p className="font-semibold text-slate-900">{detailStudent.title}</p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-[#0038BC]">Berkas Form TA</p>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs">
                <div>
                  <p className="font-semibold text-slate-800">
                    {detailStudent.regFiles?.formTA?.name ||
                      detailStudent.templateFile?.name ||
                      (detailStudent.track === 'JURNAL'
                        ? 'Form Permohonan Izin Bimbingan Jurnal (Otomatis)'
                        : 'Form Bimbingan & Penyusunan TA (Otomatis)')}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {detailStudent.regFiles?.formTA
                      ? `${Math.max(1, Math.round(detailStudent.regFiles.formTA.size / 1024))} KB`
                      : 'Tergenerate otomatis sesuai jalur pendaftaran TA'}
                  </p>
                </div>
                <Button
                  variant="outline"
                  className="text-xs"
                  icon={<FileText className="h-3.5 w-3.5" />}
                  onClick={() => {
                    const doc =
                      detailStudent.formDoc ||
                      buildTaFormDocForStudent(detailStudent, taLecturers);
                    setFormPreview(doc);
                  }}
                >
                  Pratinjau Form TA
                </Button>
              </div>
            </div>

            {actionError && <Alert tone="danger">{actionError}</Alert>}

            <div className="space-y-3 rounded-xl border border-[#0038BC]/20 bg-[#0038BC]/5 p-3.5">
              <p className="text-xs font-bold text-[#0038BC]">Plotting Dosen Pembimbing</p>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Dosen Pembimbing Utama (Wajib)
                </label>
                <LecturerCombobox
                  value={mainId}
                  onChange={(id) => {
                    setMainId(id);
                    if (id === coId) setCoId('');
                  }}
                  options={buildComboOptions(detailStudent, coId)}
                  placeholder="Ketik nama dosen pembimbing utama..."
                  ariaLabel="Pilih Dosen Pembimbing Utama"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Co-Pembimbing (Opsional)
                </label>
                <LecturerCombobox
                  value={coId}
                  onChange={setCoId}
                  allowClear
                  options={buildComboOptions(detailStudent, mainId)}
                  placeholder="Ketik nama co-pembimbing (opsional)..."
                  ariaLabel="Pilih Co-Pembimbing"
                />
              </div>
            </div>

            {showRejectBox && !detailStudent.mainSupervisor && (
              <div className="space-y-2 rounded-xl border border-red-200 bg-red-50/70 p-3">
                <label className="block text-xs font-bold text-red-700">
                  Alasan Penolakan Pendaftaran TA
                </label>
                <textarea
                  rows={2}
                  value={rejectNote}
                  onChange={(e) => setRejectNote(e.target.value)}
                  placeholder="Tuliskan alasan penolakan..."
                  className="w-full rounded-lg border border-red-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-red-500 focus:outline-none"
                />
                <div className="flex justify-end gap-2">
                  <Button
                    variant="outline"
                    className="text-xs"
                    onClick={() => setShowRejectBox(false)}
                  >
                    Batal
                  </Button>
                  <Button
                    variant="danger"
                    className="text-xs"
                    loading={submitting}
                    icon={<XCircle className="h-3.5 w-3.5" />}
                    onClick={() => void handleReject(detailStudent)}
                  >
                    Konfirmasi Tolak
                  </Button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-3">
              <Button variant="outline" onClick={() => setDetailStudent(null)}>
                Tutup
              </Button>
              {!detailStudent.mainSupervisor && !showRejectBox && (
                <Button
                  variant="danger"
                  disabled={submitting}
                  icon={<XCircle className="h-4 w-4" />}
                  onClick={() => {
                    setActionError('');
                    setShowRejectBox(true);
                  }}
                >
                  Tolak
                </Button>
              )}
              <Button
                variant="primary"
                loading={submitting}
                disabled={!mainId}
                icon={<CheckCircle2 className="h-4 w-4" />}
                onClick={() => void handleAssign(detailStudent)}
              >
                Tetapkan Pembimbing
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Modal Plotting Pembimbing ─── */}
      {plottingStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setPlottingStudent(null)}
        >
          <div
            className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#0038BC]">
                  Plotting Pembimbing — {plottingStudent.name}
                </h3>
                <p className="text-xs text-slate-500">
                  NIM {plottingStudent.nim} • {plottingStudent.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPlottingStudent(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-[#EEEEEE] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {actionError && <Alert tone="danger">{actionError}</Alert>}

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0038BC]">
                  Dosen Pembimbing Utama (Wajib)
                </label>
                <LecturerCombobox
                  value={mainId}
                  onChange={(id) => {
                    setMainId(id);
                    if (id === coId) setCoId('');
                  }}
                  options={buildComboOptions(plottingStudent, coId)}
                  placeholder="Ketik nama dosen pembimbing utama..."
                  ariaLabel="Pilih Dosen Pembimbing Utama"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#0038BC]">
                  Co-Pembimbing (Opsional)
                </label>
                <LecturerCombobox
                  value={coId}
                  onChange={setCoId}
                  allowClear
                  options={buildComboOptions(plottingStudent, mainId)}
                  placeholder="Ketik nama co-pembimbing (opsional)..."
                  ariaLabel="Pilih Co-Pembimbing"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-3">
              <Button variant="outline" onClick={() => setPlottingStudent(null)}>
                Batal
              </Button>
              <Button
                variant="primary"
                loading={submitting}
                disabled={!mainId}
                icon={<CheckCircle2 className="h-4 w-4" />}
                onClick={() => void handleAssign()}
              >
                Tetapkan Pembimbing
              </Button>
            </div>
          </div>
        </div>
      )}

      <TaFormPreviewModal doc={formPreview} onClose={() => setFormPreview(null)} />
    </Page>
  );
}
