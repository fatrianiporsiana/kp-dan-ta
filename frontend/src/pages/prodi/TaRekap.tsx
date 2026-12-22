import { useMemo, useState } from 'react';
import { BarChart3, Download, Eye, Search, Users, X } from 'lucide-react';
import { Badge } from '../../components/ui';
import { TaGradePreviewModal } from '../ta/TaFormPreviewModal';
import { downloadTaPenilaianPdf, type TaGradeDocData } from '../ta/taDocumentsPdf';
import {
  getTaCompletionStage,
  resolveTaGradeDocument,
  type StudentTA,
} from '../ta/staff/api';
import {
  Button,
  Card,
  EmptyState,
  LoadError,
  Page,
  PageHeader,
  PageLoader,
  fmtDate,
  useSnapshot,
} from './shared';

type RolePlotFilter =
  | 'ALL'
  | 'PEMBIMBING_PENDING'
  | 'PEMBIMBING_DRAFT'
  | 'PEMBIMBING_FINAL'
  | 'PENGUJI_PENDING'
  | 'PENGUJI_DRAFT'
  | 'PENGUJI_FINAL';

type StatusFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';

export default function TaRekap() {
  const { data, loading, error, reload } = useSnapshot();
  const [search, setSearch] = useState('');
  const [rolePlotFilter, setRolePlotFilter] = useState<RolePlotFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [lecturerFilter, setLecturerFilter] = useState('ALL');
  const [detailStudent, setDetailStudent] = useState<StudentTA | null>(null);
  const [gradePreview, setGradePreview] = useState<TaGradeDocData | null>(null);

  const students = useMemo(() => data?.taStudents ?? [], [data]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const hasMainSup = s.prodiApprovalStatus === 'APPROVED' && Boolean(s.mainSupervisor);
      const hasSupDraft = !hasMainSup && Boolean(s.prodiDraftSupervisors?.mainId);
      const isSupPending = s.regStatus === 'APPROVED' && !hasMainSup && !hasSupDraft;

      const hasSchedule = Boolean(s.schedule);
      const hasDefDraft = !hasSchedule && Boolean(s.prodiDefenseDraft);
      const isDefPending = s.defenseStatus === 'APPROVED' && !hasSchedule && !hasDefDraft;

      if (rolePlotFilter === 'PEMBIMBING_PENDING' && !isSupPending) return false;
      if (rolePlotFilter === 'PEMBIMBING_DRAFT' && !hasSupDraft) return false;
      if (rolePlotFilter === 'PEMBIMBING_FINAL' && !hasMainSup) return false;
      if (rolePlotFilter === 'PENGUJI_PENDING' && !isDefPending) return false;
      if (rolePlotFilter === 'PENGUJI_DRAFT' && !hasDefDraft) return false;
      if (rolePlotFilter === 'PENGUJI_FINAL' && !hasSchedule) return false;

      if (statusFilter === 'PENDING') {
        if (!isSupPending && !isDefPending && s.regStatus !== 'PENDING') return false;
      } else if (statusFilter === 'APPROVED') {
        if (!hasMainSup && !hasSchedule) return false;
      } else if (statusFilter === 'REJECTED') {
        if (s.regStatus !== 'REJECTED' && s.defenseStatus !== 'REJECTED') return false;
      }

      if (lecturerFilter !== 'ALL') {
        const involvedIds = [
          s.mainSupervisor?.id,
          s.coSupervisor?.id,
          s.prodiDraftSupervisors?.mainId,
          s.prodiDraftSupervisors?.coId,
          ...(s.examiners ?? []).map((e) => e.id),
          ...(s.prodiDefenseDraft?.examinerIds ?? []),
        ].filter(Boolean);
        if (!involvedIds.includes(lecturerFilter)) return false;
      }

      if (!q) return true;
      return [
        s.nim,
        s.name,
        s.title,
        s.mainSupervisor?.name,
        s.coSupervisor?.name,
        ...(s.examiners ?? []).map((e) => e.name),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [students, search, rolePlotFilter, statusFilter, lecturerFilter]);

  if (loading) return <PageLoader />;
  if (error || !data) {
    return (
      <Page>
        <LoadError message={error ?? 'Data kosong.'} onRetry={reload} />
      </Page>
    );
  }

  const { taStats, taLecturerWorkloads, taLecturers } = data;
  const lecturerNameById = (id?: string) =>
    taLecturers.find((l) => l.id === id)?.name || id || '-';
  const workloadById = new Map(taLecturerWorkloads.map((w) => [w.lecturer.id, w]));

  return (
    <Page>
      <PageHeader
        title="Rekap Plotting & Proses TA"
        subtitle="Rangkuman plotting pembimbing, penguji, kuota dosen, status tahapan, jadwal sidang, hingga nilai TA mahasiswa."
      />

      {/* ─── Ringkasan KPI ─── */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">Total Pendaftar TA</p>
          <p className="mt-1 text-2xl font-extrabold text-[#0038BC] tabular-nums">
            {taStats.totalRegistered}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">Menunggu Plotting Pembimbing</p>
          <p className="mt-1 text-2xl font-extrabold text-[#EF8F00] tabular-nums">
            {taStats.pendingSupervisor}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">Menunggu Plotting Penguji</p>
          <p className="mt-1 text-2xl font-extrabold text-[#EF8F00] tabular-nums">
            {taStats.pendingDefense}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold text-slate-500">Sidang Terjadwal Final</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700 tabular-nums">
            {taStats.scheduledDefense}
          </p>
        </div>
      </div>

      {/* ─── Rekap Plotting Mahasiswa ─── */}
      <Card
        title="Rekap Plotting Pembimbing & Penguji Mahasiswa"
        aside={
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0038BC]">
            <BarChart3 className="h-4 w-4 text-[#EF8F00]" />
            {filteredStudents.length} dari {students.length} mahasiswa
          </span>
        }
      >
        <div className="mb-4 grid gap-3 sm:grid-cols-12">
          <div className="relative sm:col-span-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari NIM, nama, judul, atau dosen..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-blue-200"
            />
          </div>
          <div className="sm:col-span-3">
            <select
              value={rolePlotFilter}
              onChange={(e) => setRolePlotFilter(e.target.value as RolePlotFilter)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-blue-200"
            >
              <option value="ALL">Semua Peran Plotting</option>
              <option value="PEMBIMBING_PENDING">Pembimbing: Menunggu</option>
              <option value="PEMBIMBING_DRAFT">Pembimbing: Draf Sekprodi</option>
              <option value="PEMBIMBING_FINAL">Pembimbing: Final</option>
              <option value="PENGUJI_PENDING">Penguji: Menunggu</option>
              <option value="PENGUJI_DRAFT">Penguji: Draf Sekprodi</option>
              <option value="PENGUJI_FINAL">Penguji: Terjadwal Final</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-blue-200"
            >
              <option value="ALL">Semua Status</option>
              <option value="PENDING">Menunggu</option>
              <option value="APPROVED">Ditetapkan</option>
              <option value="REJECTED">Ditolak</option>
            </select>
          </div>
          <div className="sm:col-span-3">
            <select
              value={lecturerFilter}
              onChange={(e) => setLecturerFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-blue-200"
            >
              <option value="ALL">Semua Dosen</option>
              {taLecturers.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredStudents.length === 0 ? (
          <EmptyState title="Tidak ada data sesuai filter">
            Ubah kata kunci pencarian atau filter peran/status untuk melihat data.
          </EmptyState>
        ) : (
          <div className="w-full overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[1040px] text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[#0038BC]">
                  <th className="py-3 px-3 font-bold">Mahasiswa</th>
                  <th className="py-3 px-3 font-bold">Jalur &amp; Topik TA</th>
                  <th className="py-3 px-3 font-bold">Pembimbing</th>
                  <th className="py-3 px-3 font-bold">Penguji</th>
                  <th className="py-3 px-3 font-bold">Jadwal Sidang</th>
                  <th className="py-3 px-3 font-bold">Pendaftaran</th>
                  <th className="py-3 px-3 font-bold">Sidang</th>
                  <th className="py-3 px-3 font-bold">Penyelesaian</th>
                  <th className="py-3 px-3 font-bold">Nilai</th>
                  <th className="py-3 px-3 font-bold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {filteredStudents.map((s) => {
                  const hasFinalSup =
                    s.prodiApprovalStatus === 'APPROVED' && Boolean(s.mainSupervisor);
                  const hasSupDraft = !hasFinalSup && Boolean(s.prodiDraftSupervisors?.mainId);
                  const hasSchedule = Boolean(s.schedule);
                  const hasDefDraft = !hasSchedule && Boolean(s.prodiDefenseDraft);

                  const examinerNames = hasSchedule
                    ? (s.examiners ?? []).map((e) => e.name)
                    : (s.prodiDefenseDraft?.examinerIds ?? []).map((id) => lecturerNameById(id));

                  const sched = s.schedule || s.prodiDefenseDraft?.schedule;
                  const compStage = getTaCompletionStage(s);
                  const compStatus =
                    s.c2Status && s.c2Status !== 'NONE'
                      ? s.c2Status
                      : s.c1Status && s.c1Status !== 'NONE'
                      ? s.c1Status
                      : 'NONE';
                  const gradeDoc = resolveTaGradeDocument(s);
                  const gradeLabel = s.grade
                    ? `${s.grade.gradeLetter} (${s.grade.score.toFixed(1)})`
                    : '-';

                  return (
                    <tr key={s.nim} className="hover:bg-blue-50/50 transition-colors">
                      <td className="py-3 px-3">
                        <p className="font-bold text-slate-900">{s.name}</p>
                        <p className="font-mono text-[11px] text-slate-500">{s.nim}</p>
                      </td>
                      <td className="py-3 px-3 max-w-xs">
                        <p className="font-semibold text-[#0038BC]">
                          {s.track === 'JURNAL' ? 'Jurnal Mandiri' : 'Skripsi'} · Reg. {s.regular}
                        </p>
                        <p className="text-slate-600 line-clamp-2">{s.title || '-'}</p>
                      </td>
                      <td className="py-3 px-3">
                        {hasFinalSup ? (
                          <div>
                            <p className="font-semibold text-slate-900">
                              {s.mainSupervisor?.name}
                            </p>
                            {s.coSupervisor && (
                              <p className="text-[11px] text-slate-500">
                                Co: {s.coSupervisor.name}
                              </p>
                            )}
                          </div>
                        ) : hasSupDraft ? (
                          <div>
                            <p className="font-semibold text-[#b56700]">
                              {lecturerNameById(s.prodiDraftSupervisors?.mainId)} (Draf)
                            </p>
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3 min-w-[180px] whitespace-normal break-words">
                        {examinerNames.length > 0 ? (
                          <div className="space-y-0.5">
                            {examinerNames.map((nm, idx) => (
                              <p
                                key={nm}
                                className={
                                  hasDefDraft ? 'text-[#b56700] font-medium' : 'text-slate-800'
                                }
                              >
                                {idx + 1}. {nm}
                                {hasDefDraft ? ' (Draf)' : ''}
                              </p>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3 min-w-[170px] whitespace-normal break-words">
                        {sched ? (
                          <div className="space-y-0.5">
                            <p className="font-semibold text-slate-800">{fmtDate(sched.date)}</p>
                            <p className="text-[11px] text-slate-500">
                              {sched.time} WIB • {sched.room}
                            </p>
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <Badge s={s.regStatus} />
                      </td>
                      <td className="py-3 px-3">
                        {hasSchedule ? (
                          <Badge s="APPROVED" />
                        ) : hasDefDraft ? (
                          <span className="rounded-full bg-orange-50 border border-orange-200 px-2 py-0.5 text-[10px] font-bold text-[#EF8F00]">
                            Draf
                          </span>
                        ) : s.defenseStatus && s.defenseStatus !== 'NONE' ? (
                          <Badge s={s.defenseStatus} />
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {compStage !== 'NONE' ? (
                          <Badge s={compStatus} />
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-800 whitespace-nowrap">
                        {gradeLabel}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {gradeDoc && (
                            <>
                              <button
                                type="button"
                                onClick={() => setGradePreview(gradeDoc)}
                                className="rounded-lg border border-blue-200 bg-white p-1.5 text-[#0038BC] hover:bg-blue-50 cursor-pointer"
                                title="Pratinjau Form Nilai"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => downloadTaPenilaianPdf(gradeDoc, true)}
                                className="rounded-lg border border-blue-200 bg-white p-1.5 text-[#0038BC] hover:bg-blue-50 cursor-pointer"
                                title="Unduh Form Nilai PDF"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          <Button
                            variant="outline"
                            className="px-2.5 py-1 text-xs"
                            onClick={() => setDetailStudent(s)}
                          >
                            Detail
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* ─── Rekap Kuota & Beban Dosen ─── */}
      <Card
        title="Rekap Kuota Bimbingan & Beban Menguji Dosen"
        aside={
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0038BC]">
            <Users className="h-4 w-4 text-[#EF8F00]" />
            {taLecturerWorkloads.length} Dosen
          </span>
        }
      >
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[#0038BC]">
                <th className="py-3 px-3 font-bold">Nama Dosen</th>
                <th className="py-3 px-3 font-bold">NIDN</th>
                <th className="py-3 px-3 font-bold">Kuota Bimbingan Aktif</th>
                <th className="py-3 px-3 font-bold text-center">Beban Menguji</th>
                <th className="py-3 px-3 font-bold text-center">Status Kuota</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {taLecturerWorkloads.map((w) => {
                const pct =
                  w.maxQuota > 0
                    ? Math.min(100, Math.round((w.adviseeCount / w.maxQuota) * 100))
                    : 0;
                return (
                  <tr key={w.lecturer.id} className="hover:bg-blue-50/50 transition-colors">
                    <td className="py-3 px-3 font-bold text-slate-900">{w.lecturer.name}</td>
                    <td className="py-3 px-3 font-mono text-slate-600">{w.lecturer.nidn}</td>
                    <td className="py-3 px-3 min-w-[200px]">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-slate-700">
                          {w.adviseeCount} / {w.maxQuota} mahasiswa
                        </span>
                        <span className="text-[11px] text-slate-500">{pct}%</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full rounded-full transition-all ${
                            w.isFull ? 'bg-red-600' : 'bg-[#0038BC]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center font-bold text-[#0038BC] tabular-nums">
                      {w.examinerCount} sidang
                    </td>
                    <td className="py-3 px-3 text-center">
                      {w.isFull ? (
                        <span className="rounded-full bg-red-50 border border-red-200 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
                          Penuh
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                          Tersedia ({w.maxQuota - w.adviseeCount})
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* ─── Modal Detail Rekap TA Prodi ─── */}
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
                  Detail Rekap TA — {detailStudent.name}
                </h3>
                <p className="text-xs text-slate-500">
                  NIM {detailStudent.nim} • {detailStudent.track === 'JURNAL' ? 'Jurnal Mandiri' : 'Skripsi'} Reg. {detailStudent.regular}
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

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-1">
              <p className="text-[11px] font-bold uppercase text-[#0038BC]">Judul / Topik TA</p>
              <p className="font-semibold text-slate-900">{detailStudent.title || '-'}</p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1.5">
                <p className="text-[11px] font-bold uppercase text-[#0038BC]">Plotting Pembimbing &amp; Kuota</p>
                {detailStudent.mainSupervisor ? (
                  <>
                    <p className="font-semibold text-slate-900">
                      Utama: {detailStudent.mainSupervisor.name}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Kuota aktif:{' '}
                      {workloadById.get(detailStudent.mainSupervisor.id)?.adviseeCount ?? 0}/
                      {workloadById.get(detailStudent.mainSupervisor.id)?.maxQuota ?? 15} mahasiswa
                    </p>
                    {detailStudent.coSupervisor && (
                      <p className="text-slate-700">Co: {detailStudent.coSupervisor.name}</p>
                    )}
                  </>
                ) : (
                  <p className="text-slate-500">Belum ditetapkan</p>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1.5">
                <p className="text-[11px] font-bold uppercase text-[#0038BC]">Plotting Penguji &amp; Jadwal</p>
                {detailStudent.schedule ? (
                  <>
                    <p className="font-semibold text-slate-900">
                      {fmtDate(detailStudent.schedule.date)} • {detailStudent.schedule.time} WIB
                    </p>
                    <p className="text-slate-600">{detailStudent.schedule.room}</p>
                    {(detailStudent.examiners ?? []).map((ex, i) => (
                      <p key={ex.id} className="text-slate-700">
                        Penguji {i + 1}: {ex.name}
                      </p>
                    ))}
                    {detailStudent.suratPermohonan?.nomorSurat && (
                      <p className="text-[11px] text-slate-500">
                        No. Surat: {detailStudent.suratPermohonan.nomorSurat}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-slate-500">Belum dijadwalkan</p>
                )}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1.5">
                <p className="text-[11px] font-bold uppercase text-[#0038BC]">Status Tahapan</p>
                <div className="flex items-center justify-between">
                  <span>Pendaftaran:</span>
                  <Badge s={detailStudent.regStatus} />
                </div>
                <div className="flex items-center justify-between">
                  <span>Perpanjangan:</span>
                  {detailStudent.extStatus && detailStudent.extStatus !== 'NONE' ? (
                    <Badge s={detailStudent.extStatus} />
                  ) : (
                    <span className="text-slate-400">-</span>
                  )}
                </div>
                <div className="flex items-center justify-between">
                  <span>Sidang:</span>
                  {detailStudent.defenseStatus && detailStudent.defenseStatus !== 'NONE' ? (
                    <Badge s={detailStudent.defenseStatus} />
                  ) : (
                    <span className="text-slate-400">-</span>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1.5">
                <p className="text-[11px] font-bold uppercase text-[#0038BC]">Nilai &amp; Keputusan BAP</p>
                {detailStudent.grade ? (
                  <>
                    <p className="text-lg font-extrabold text-[#0038BC]">
                      {detailStudent.grade.gradeLetter} ({detailStudent.grade.score.toFixed(1)})
                    </p>
                    <p className="text-slate-600">
                      Keputusan: {detailStudent.grade.decision || '-'}
                    </p>
                    {detailStudent.grade.note && (
                      <p className="text-slate-500 italic">"{detailStudent.grade.note}"</p>
                    )}
                  </>
                ) : (
                  <p className="text-slate-500">Belum ada nilai sidang</p>
                )}
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-200 pt-3">
              <Button variant="outline" onClick={() => setDetailStudent(null)}>
                Tutup
              </Button>
            </div>
          </div>
        </div>
      )}

      <TaGradePreviewModal doc={gradePreview} onClose={() => setGradePreview(null)} />
    </Page>
  );
}
