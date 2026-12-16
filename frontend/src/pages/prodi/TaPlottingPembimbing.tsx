import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  FileText,
  Lock,
  Save,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import { Badge } from '../../components/ui';
import { buildTaFormDocForStudent, type StudentTA } from '../ta/staff/api';
import { TaFormPreviewModal } from '../ta/TaFormPreviewModal';
import type { TaFormDocData } from '../ta/taDocumentsPdf';
import { prodiApi } from './api';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  LecturerCombobox,
  LoadError,
  Page,
  PageHeader,
  PageLoader,
  fmtDate,
  useSnapshot,
  type LecturerComboOption,
} from './shared';

type StatusFilter = 'ALL' | 'PENDING' | 'DRAFT' | 'APPROVED';
type TrackFilter = 'ALL' | 'SKRIPSI' | 'JURNAL';

export default function TaPlottingPembimbing() {
  const { data, loading, error, reload } = useSnapshot();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [trackFilter, setTrackFilter] = useState<TrackFilter>('ALL');

  const [detailStudent, setDetailStudent] = useState<StudentTA | null>(null);
  const [formPreview, setFormPreview] = useState<TaFormDocData | null>(null);
  const [plottingStudent, setPlottingStudent] = useState<StudentTA | null>(null);

  const [mainId, setMainId] = useState('');
  const [coId, setCoId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const verifiedStudents = useMemo(
    () => (data?.taStudents ?? []).filter((s) => s.regStatus === 'APPROVED'),
    [data],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return verifiedStudents.filter((s) => {
      const isApproved = s.prodiApprovalStatus === 'APPROVED' && Boolean(s.mainSupervisor);
      const isDraft = !isApproved && Boolean(s.prodiDraftSupervisors?.mainId);

      if (statusFilter === 'PENDING' && (isApproved || isDraft)) return false;
      if (statusFilter === 'DRAFT' && !isDraft) return false;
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
        <LoadError message={error ?? 'Data kosong.'} onRetry={reload} />
      </Page>
    );
  }

  const { user, taLecturerWorkloads, taLecturers, taStudents } = data;
  const lecturerNameById = (id?: string) =>
    taLecturers.find((l) => l.id === id)?.name || id || '-';

  const openDetailModal = (s: StudentTA) => {
    setActionError('');
    setDetailStudent(s);
    const initialMain =
      s.mainSupervisor?.id ||
      s.prodiDraftSupervisors?.mainId ||
      s.proposedSupervisors?.[0] ||
      '';
    const initialCo =
      s.coSupervisor?.id ||
      s.prodiDraftSupervisors?.coId ||
      s.proposedSupervisors?.[1] ||
      '';
    setMainId(initialMain);
    setCoId(initialCo === initialMain ? '' : initialCo);
  };

  const openPlottingModal = (s: StudentTA) => {
    setActionError('');
    setPlottingStudent(s);
    const initialMain =
      s.mainSupervisor?.id ||
      s.prodiDraftSupervisors?.mainId ||
      s.proposedSupervisors?.[0] ||
      '';
    const initialCo =
      s.coSupervisor?.id ||
      s.prodiDraftSupervisors?.coId ||
      s.proposedSupervisors?.[1] ||
      '';
    setMainId(initialMain);
    setCoId(initialCo === initialMain ? '' : initialCo);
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

  const handleSaveDraft = async (target?: StudentTA | null) => {
    const studentTarget = target ?? plottingStudent;
    if (!studentTarget) return;
    setActionError('');
    setActionSuccess('');
    setSubmitting(true);
    try {
      await prodiApi.saveTaSupervisorDraft(
        studentTarget.nim,
        mainId,
        coId || undefined,
        `${user.name} (Sekprodi)`,
      );
      setActionSuccess(
        `Draf plotting pembimbing ${studentTarget.name} (${studentTarget.nim}) disimpan dan siap diotorisasi Kaprodi.`,
      );
      setPlottingStudent(null);
      setDetailStudent(null);
      await reload();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Gagal menyimpan draf plotting.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinalize = async (target?: StudentTA | null) => {
    const studentTarget = target ?? plottingStudent;
    if (!studentTarget) return;
    setActionError('');
    setActionSuccess('');
    setSubmitting(true);
    try {
      await prodiApi.approveTaSupervisor(
        studentTarget.nim,
        mainId,
        coId || undefined,
        `${user.name} (Ketua Program Studi)`,
        user.activeRole,
      );
      setActionSuccess(
        `Pembimbing TA untuk ${studentTarget.name} (${studentTarget.nim}) resmi ditetapkan dan disinkronkan ke Staf & Mahasiswa.`,
      );
      setPlottingStudent(null);
      setDetailStudent(null);
      await reload();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Gagal menetapkan pembimbing TA.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Page>
      <PageHeader
        title="Plotting Pembimbing TA"
        subtitle="Penetapan Dosen Pembimbing Utama & Co-Pembimbing dari pendaftaran TA yang telah lolos verifikasi Staf."
      />

      {actionError && !plottingStudent && <Alert tone="danger">{actionError}</Alert>}
      {actionSuccess && <Alert tone="success">{actionSuccess}</Alert>}

      {user.isSekprodi && (
        <Alert tone="info" title="Mode Operasional Sekprodi">
          Anda dapat memeriksa berkas pendaftaran, mengecek kuota dosen, dan menyimpan{' '}
          <b>Draf Plotting</b>. Penetapan final membutuhkan otorisasi <b>Kaprodi</b>.
        </Alert>
      )}

      <Card>
        <div className="mb-4 grid gap-3 sm:grid-cols-12">
          <div className="relative sm:col-span-6">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari NIM, nama mahasiswa, judul, atau dosen..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-blue-200"
            />
          </div>
          <div className="sm:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-blue-200"
            >
              <option value="ALL">Semua Status</option>
              <option value="PENDING">Menunggu Plotting</option>
              <option value="DRAFT">Draf Sekprodi</option>
              <option value="APPROVED">Sudah Ditetapkan</option>
            </select>
          </div>
          <div className="sm:col-span-3">
            <select
              value={trackFilter}
              onChange={(e) => setTrackFilter(e.target.value as TrackFilter)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-blue-200"
            >
              <option value="ALL">Semua Jalur</option>
              <option value="SKRIPSI">Skripsi</option>
              <option value="JURNAL">Jurnal Mandiri</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState title="Tidak ada mahasiswa pada filter ini">
            Belum ada pendaftaran TA terverifikasi Staf yang sesuai dengan filter.
          </EmptyState>
        ) : (
          <>
            <div className="hidden lg:block overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[#0038BC]">
                    <th className="py-3 px-3 font-bold w-10 text-center">No</th>
                    <th className="py-3 px-3 font-bold">Mahasiswa (Nama/NPM)</th>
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
                    const isFinal = s.prodiApprovalStatus === 'APPROVED' && Boolean(s.mainSupervisor);
                    const hasDraft = !isFinal && Boolean(s.prodiDraftSupervisors?.mainId);

                    return (
                      <tr key={s.nim} className="hover:bg-blue-50/50 transition-colors">
                        <td className="py-3 px-3 text-center font-semibold text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-bold text-slate-900">{s.name}</p>
                          <p className="font-mono text-[11px] text-slate-500">{s.nim}</p>
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span className="inline-block rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[10px] font-bold text-[#0038BC]">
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
                          ) : hasDraft ? (
                            <div className="space-y-0.5">
                              <p className="font-semibold text-[#b56700]">
                                {lecturerNameById(s.prodiDraftSupervisors?.mainId)}
                              </p>
                              {s.prodiDraftSupervisors?.coId && (
                                <p className="text-[11px] text-slate-500">
                                  Co: {lecturerNameById(s.prodiDraftSupervisors.coId)}
                                </p>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">Belum ditetapkan</span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          {isFinal ? (
                            <Badge s="APPROVED" />
                          ) : hasDraft ? (
                            <span className="inline-flex items-center rounded-full bg-orange-50 border border-orange-200 px-2.5 py-0.5 text-[11px] font-bold text-[#EF8F00]">
                              Draf Sekprodi
                            </span>
                          ) : (
                            <Badge s="PENDING" />
                          )}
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
                              variant={isFinal ? 'ghost' : 'primary'}
                              className="px-2.5 py-1.5 text-xs"
                              icon={<UserCheck className="h-3.5 w-3.5" />}
                              onClick={() => openPlottingModal(s)}
                            >
                              Edit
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
                const isFinal = s.prodiApprovalStatus === 'APPROVED' && Boolean(s.mainSupervisor);
                const hasDraft = !isFinal && Boolean(s.prodiDraftSupervisors?.mainId);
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
                      {isFinal ? (
                        <Badge s="APPROVED" />
                      ) : hasDraft ? (
                        <span className="rounded-full bg-orange-50 border border-orange-200 px-2.5 py-0.5 text-[11px] font-bold text-[#EF8F00]">
                          Draf Sekprodi
                        </span>
                      ) : (
                        <Badge s="PENDING" />
                      )}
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
                        Edit
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </Card>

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
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-1">
                <p className="text-[11px] font-bold uppercase text-[#0038BC]">Identitas &amp; Akademik</p>
                <p>Email: {detailStudent.email}</p>
                <p>No. HP: {detailStudent.phone}</p>
                <p>
                  IPK: <b>{detailStudent.regData?.ipk || '-'}</b> • TOEFL:{' '}
                  <b>{detailStudent.regData?.toefl || '-'}</b>
                </p>
                <p>Tanggal Daftar: {fmtDate(detailStudent.regSubmittedAt)}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-1">
                <p className="text-[11px] font-bold uppercase text-[#0038BC]">Usulan Pembimbing</p>
                <p>1. {lecturerNameById(detailStudent.proposedSupervisors?.[0])}</p>
                <p>2. {lecturerNameById(detailStudent.proposedSupervisors?.[1])}</p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-1">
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

            <div className="space-y-3 rounded-xl border border-blue-200/80 bg-blue-50/30 p-3.5">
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

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-3">
              <Button variant="outline" onClick={() => setDetailStudent(null)}>
                Tutup
              </Button>
              {user.isSekprodi ? (
                <>
                  <Button
                    variant="action"
                    loading={submitting}
                    disabled={!mainId}
                    icon={<Save className="h-4 w-4" />}
                    onClick={() => void handleSaveDraft(detailStudent)}
                  >
                    Simpan Draf Plotting
                  </Button>
                  <Button
                    variant="primary"
                    disabled
                    title="Penetapan final membutuhkan otorisasi Kaprodi"
                    icon={<Lock className="h-4 w-4" />}
                  >
                    Tetapkan Final (Butuh Kaprodi)
                  </Button>
                </>
              ) : (
                <Button
                  variant="primary"
                  loading={submitting}
                  disabled={!mainId}
                  icon={<CheckCircle2 className="h-4 w-4" />}
                  onClick={() => void handleFinalize(detailStudent)}
                >
                  Tetapkan Final
                </Button>
              )}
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
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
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

              {user.isSekprodi ? (
                <>
                  <Button
                    variant="action"
                    loading={submitting}
                    disabled={!mainId}
                    icon={<Save className="h-4 w-4" />}
                    onClick={() => void handleSaveDraft()}
                  >
                    Simpan Draf Plotting
                  </Button>
                  <Button
                    variant="primary"
                    disabled
                    title="Penetapan final membutuhkan otorisasi Kaprodi"
                    icon={<Lock className="h-4 w-4" />}
                  >
                    Tetapkan Final (Butuh Kaprodi)
                  </Button>
                </>
              ) : (
                <Button
                  variant="primary"
                  loading={submitting}
                  disabled={!mainId}
                  icon={<CheckCircle2 className="h-4 w-4" />}
                  onClick={() => void handleFinalize()}
                >
                  Tetapkan Final
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      <TaFormPreviewModal doc={formPreview} onClose={() => setFormPreview(null)} />
    </Page>
  );
}
