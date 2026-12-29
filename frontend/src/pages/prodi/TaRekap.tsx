import { useMemo, useState } from 'react';
import { BarChart3, Download, Eye, RotateCcw, Search, Users, X } from 'lucide-react';
import { DsSectionCard } from '../../components/DesignSystem';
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
  EmptyState,
  LoadError,
  Page,
  PageLoader,
  fmtDate,
  useSnapshot,
} from './shared';

type RolePlotFilter =
  | 'ALL'
  | 'PEMBIMBING_PENDING'
  | 'PEMBIMBING_FINAL'
  | 'PENGUJI_PENDING'
  | 'PENGUJI_FINAL';

type StatusFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';

export default function TaRekap() {
  const { data, loading, error, reload } = useSnapshot('ta');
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
      const isSupPending = s.regStatus === 'APPROVED' && !hasMainSup;

      const hasSchedule = Boolean(s.schedule);
      const isDefPending = s.defenseStatus === 'APPROVED' && !hasSchedule;

      if (rolePlotFilter === 'PEMBIMBING_PENDING' && !isSupPending) return false;
      if (rolePlotFilter === 'PEMBIMBING_FINAL' && !hasMainSup) return false;
      if (rolePlotFilter === 'PENGUJI_PENDING' && !isDefPending) return false;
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
          ...(s.examiners ?? []).map((e) => e.id),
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
        <LoadError message={error ?? 'Data kosong.'} onRetry={() => void reload()} />
      </Page>
    );
  }

  const { taStats, taLecturerWorkloads, taLecturers } = data;
  const workloadById = new Map(taLecturerWorkloads.map((w) => [w.lecturer.id, w]));

  const hasActiveFilter =
    search.trim() !== '' ||
    rolePlotFilter !== 'ALL' ||
    statusFilter !== 'ALL' ||
    lecturerFilter !== 'ALL';

  const resetFilters = () => {
    setSearch('');
    setRolePlotFilter('ALL');
    setStatusFilter('ALL');
    setLecturerFilter('ALL');
  };

  return (
    <Page>
      <DsSectionCard className="p-5 sm:p-6 space-y-5 border border-slate-200 bg-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.12)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <span
              className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
              style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
            >
              <BarChart3 className="h-5 w-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
            </span>
            <div>
              <h1 className="font-bold text-xl text-[#0038BC] leading-tight">
                Rekap Plotting &amp; Proses TA
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Rangkuman plotting pembimbing, penguji, kuota dosen, status tahapan, jadwal sidang, hingga nilai TA mahasiswa.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#EEEEEE] border border-slate-200 px-3 py-1 text-xs font-bold text-[#0038BC] tabular-nums">
            {filteredStudents.length} / {students.length} Mahasiswa
          </span>
        </div>

        {/* ─── Ringkasan KPI ─── */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-[#EEEEEE]/50 p-4">
            <p className="text-xs font-semibold text-slate-500">Total Pendaftar TA</p>
            <p className="mt-1 text-2xl font-extrabold text-[#0038BC] tabular-nums">
              {taStats.totalRegistered}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-[#EEEEEE]/50 p-4">
            <p className="text-xs font-semibold text-slate-500">Menunggu Pembimbing</p>
            <p className="mt-1 text-2xl font-extrabold text-[#EF8F00] tabular-nums">
              {taStats.pendingSupervisor}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-[#EEEEEE]/50 p-4">
            <p className="text-xs font-semibold text-slate-500">Menunggu Penguji</p>
            <p className="mt-1 text-2xl font-extrabold text-[#EF8F00] tabular-nums">
              {taStats.pendingDefense}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-[#EEEEEE]/50 p-4">
            <p className="text-xs font-semibold text-slate-500">Sidang Terjadwal</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-700 tabular-nums">
              {taStats.scheduledDefense}
            </p>
          </div>
        </div>

        {/* ─── Filter & Pencarian ─── */}
        <div className="grid gap-3 sm:grid-cols-12 items-center">
          <div className="relative sm:col-span-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari NIM, nama, judul, atau dosen..."
              className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15"
            />
          </div>
          <div className="sm:col-span-3">
            <select
              value={rolePlotFilter}
              onChange={(e) => setRolePlotFilter(e.target.value as RolePlotFilter)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15"
            >
              <option value="ALL">Semua Peran Plotting</option>
              <option value="PEMBIMBING_PENDING">Pembimbing: Menunggu</option>
              <option value="PEMBIMBING_FINAL">Pembimbing: Ditetapkan</option>
              <option value="PENGUJI_PENDING">Penguji: Menunggu</option>
              <option value="PENGUJI_FINAL">Penguji: Terjadwal</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15"
            >
              <option value="ALL">Semua Status</option>
              <option value="PENDING">Menunggu</option>
              <option value="APPROVED">Ditetapkan</option>
              <option value="REJECTED">Ditolak</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <select
              value={lecturerFilter}
              onChange={(e) => setLecturerFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15"
            >
              <option value="ALL">Semua Dosen</option>
              {taLecturers.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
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

        {/* ─── Tabel Rekap Plotting Mahasiswa ─── */}
        {filteredStudents.length === 0 ? (
          <EmptyState title="Tidak ada data sesuai filter">
            Ubah kata kunci pencarian atau filter peran/status untuk melihat data.
          </EmptyState>
        ) : (
          <div className="w-full overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[1120px] text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#EEEEEE]/70 border-b border-slate-200 text-[#0038BC] uppercase">
                  <th className="py-3 px-3 font-bold w-10 text-center">No</th>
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
                {filteredStudents.map((s, idx) => {
                  const hasFinalSup =
                    s.prodiApprovalStatus === 'APPROVED' && Boolean(s.mainSupervisor);
                  const hasSchedule = Boolean(s.schedule);
                  const examinerNames = (s.examiners ?? []).map((e) => e.name);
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
                    <tr key={s.nim} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-3 text-center font-semibold text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <p className="font-bold text-slate-900">{s.name}</p>
                        <p className="font-mono text-[11px] text-slate-500">{s.nim}</p>
                      </td>
                      <td className="py-3 px-3 max-w-xs">
                        <p className="font-semibold text-[#0038BC] whitespace-nowrap">
                          {s.track === 'JURNAL' ? 'Jurnal Mandiri' : 'Skripsi'} · Reg. {s.regular}
                        </p>
                        <p className="text-slate-600 line-clamp-2" title={s.title}>
                          {s.title || '-'}
                        </p>
                      </td>
                      <td className="py-3 px-3 min-w-[170px]">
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
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3 min-w-[180px]">
                        {examinerNames.length > 0 ? (
                          <div className="space-y-0.5">
                            {examinerNames.map((nm, eIdx) => (
                              <p key={`${s.nim}-ex-${eIdx}`} className="text-slate-800">
                                {eIdx + 1}. {nm}
                              </p>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {s.schedule ? (
                          <div className="space-y-0.5">
                            <p className="font-semibold text-slate-800">
                              {fmtDate(s.schedule.date)}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {s.schedule.time} WIB • {s.schedule.room}
                            </p>
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <Badge s={s.regStatus} />
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {hasSchedule ? (
                          <Badge s="APPROVED" />
                        ) : s.defenseStatus && s.defenseStatus !== 'NONE' ? (
                          <Badge s={s.defenseStatus} />
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {compStage !== 'NONE' ? (
                          <Badge s={compStatus} />
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-800 whitespace-nowrap">
                        {gradeLabel}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {gradeDoc && (
                            <>
                              <button
                                type="button"
                                onClick={() => setGradePreview(gradeDoc)}
                                className="rounded-lg border border-[#0038BC]/25 bg-white p-1.5 text-[#0038BC] hover:bg-[#0038BC]/10 cursor-pointer"
                                title="Pratinjau Form Nilai"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => downloadTaPenilaianPdf(gradeDoc, true)}
                                className="rounded-lg border border-[#0038BC]/25 bg-white p-1.5 text-[#0038BC] hover:bg-[#0038BC]/10 cursor-pointer"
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
      </DsSectionCard>

      {/* ─── Rekap Kuota & Beban Dosen ─── */}
      <DsSectionCard className="p-5 sm:p-6 space-y-4 border border-slate-200 bg-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.12)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5">
            <span
              className="rounded-xl p-2 shrink-0 inline-flex items-center justify-center"
              style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
            >
              <Users className="h-4 w-4" strokeWidth={2} style={{ color: '#EF8F00' }} />
            </span>
            <h2 className="font-bold text-base text-[#0038BC]">
              Rekap Kuota Bimbingan &amp; Beban Menguji Dosen
            </h2>
          </div>
          <span className="rounded-full bg-[#EEEEEE] border border-slate-200 px-3 py-1 text-xs font-bold text-[#0038BC] tabular-nums">
            {taLecturerWorkloads.length} Dosen
          </span>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full min-w-[720px] text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#EEEEEE]/70 border-b border-slate-200 text-[#0038BC] uppercase">
                <th className="py-3 px-3 font-bold w-10 text-center">No</th>
                <th className="py-3 px-3 font-bold">Nama Dosen</th>
                <th className="py-3 px-3 font-bold">NIDN</th>
                <th className="py-3 px-3 font-bold">Kuota Bimbingan Aktif</th>
                <th className="py-3 px-3 font-bold text-center">Beban Menguji</th>
                <th className="py-3 px-3 font-bold text-center">Status Kuota</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {taLecturerWorkloads.map((w, idx) => {
                const pct =
                  w.maxQuota > 0
                    ? Math.min(100, Math.round((w.adviseeCount / w.maxQuota) * 100))
                    : 0;
                return (
                  <tr key={w.lecturer.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-3 text-center font-semibold text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-3 font-bold text-slate-900 whitespace-nowrap">
                      {w.lecturer.name}
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-600 whitespace-nowrap">
                      {w.lecturer.nidn}
                    </td>
                    <td className="py-3 px-3 min-w-[200px]">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-semibold text-slate-700">
                          {w.adviseeCount} / {w.maxQuota} mahasiswa
                        </span>
                        <span className="text-[11px] text-slate-500 tabular-nums">{pct}%</span>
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
                    <td className="py-3 px-3 text-center font-bold text-[#0038BC] tabular-nums whitespace-nowrap">
                      {w.examinerCount} sidang
                    </td>
                    <td className="py-3 px-3 text-center whitespace-nowrap">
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
      </DsSectionCard>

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
                  NIM {detailStudent.nim} •{' '}
                  {detailStudent.track === 'JURNAL' ? 'Jurnal Mandiri' : 'Skripsi'} Reg.{' '}
                  {detailStudent.regular}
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

            <div className="rounded-xl border border-slate-200 bg-[#EEEEEE]/50 p-3 text-xs space-y-1">
              <p className="text-[11px] font-bold uppercase text-[#0038BC]">Judul / Topik TA</p>
              <p className="font-semibold text-slate-900">{detailStudent.title || '-'}</p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1.5">
                <p className="text-[11px] font-bold uppercase text-[#0038BC]">
                  Plotting Pembimbing &amp; Kuota
                </p>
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
                <p className="text-[11px] font-bold uppercase text-[#0038BC]">
                  Plotting Penguji &amp; Jadwal
                </p>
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
                <p className="text-[11px] font-bold uppercase text-[#0038BC]">
                  Nilai &amp; Keputusan BAP
                </p>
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
