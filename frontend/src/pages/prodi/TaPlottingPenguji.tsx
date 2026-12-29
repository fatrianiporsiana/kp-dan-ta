import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Gavel,
  MapPin,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../components/ActionPopup';
import { DsSectionCard } from '../../components/DesignSystem';
import { Badge } from '../../components/ui';
import { findRoomScheduleConflict, type StudentTA } from '../ta/staff/api';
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

type StatusFilter = 'ALL' | 'PENDING' | 'SCHEDULED';
type TrackFilter = 'ALL' | 'SKRIPSI' | 'JURNAL';

function suggestEndTime(startTime: string): string {
  const m = /^(\d{2}):(\d{2})$/.exec(startTime.trim());
  if (!m) return '';
  const startMins = Number(m[1]) * 60 + Number(m[2]);
  const target = Math.min(23 * 60 + 59, startMins + 90);
  const hh = String(Math.floor(target / 60)).padStart(2, '0');
  const mm = String(target % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export default function TaPlottingPenguji() {
  const { data, loading, error, reload } = useSnapshot('ta');
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [trackFilter, setTrackFilter] = useState<TrackFilter>('ALL');

  const [plottingStudent, setPlottingStudent] = useState<StudentTA | null>(null);
  const [examiner1Id, setExaminer1Id] = useState('');
  const [examiner2Id, setExaminer2Id] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [room, setRoom] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');

  const defenseReadyStudents = useMemo(
    () => (data?.taStudents ?? []).filter((s) => s.defenseStatus === 'APPROVED'),
    [data],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return defenseReadyStudents.filter((s) => {
      const isScheduled = Boolean(s.schedule);

      if (statusFilter === 'PENDING' && isScheduled) return false;
      if (statusFilter === 'SCHEDULED' && !isScheduled) return false;
      if (trackFilter !== 'ALL' && s.track !== trackFilter) return false;

      if (!q) return true;
      return [
        s.nim,
        s.name,
        s.title,
        s.mainSupervisor?.name,
        s.schedule?.room,
        ...(s.examiners ?? []).map((e) => e.name),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [defenseReadyStudents, search, statusFilter, trackFilter]);

  if (loading) return <PageLoader />;
  if (error || !data) {
    return (
      <Page>
        <LoadError message={error ?? 'Data kosong.'} onRetry={() => void reload()} />
      </Page>
    );
  }

  const { user, taStudents, taLecturerWorkloads, taLecturers } = data;

  const hasActiveFilter =
    search.trim() !== '' || statusFilter !== 'ALL' || trackFilter !== 'ALL';

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
    setTrackFilter('ALL');
  };

  const openPlotModal = (s: StudentTA) => {
    setActionError('');
    setPlottingStudent(s);
    if (s.schedule) {
      setExaminer1Id(s.examiners?.[0]?.id || '');
      setExaminer2Id(s.examiners?.[1]?.id || '');
      setDate(s.schedule.date);
      setTime(s.schedule.time);
      setEndTime(s.schedule.endTime || suggestEndTime(s.schedule.time));
      setRoom(s.schedule.room);
    } else {
      setExaminer1Id('');
      setExaminer2Id('');
      setDate('');
      setTime('');
      setEndTime('');
      setRoom('');
    }
  };

  const activeConflicts = plottingStudent
    ? prodiApi.getDefenseConflicts(taStudents, plottingStudent.nim, date, time)
    : new Map<string, string>();

  const supervisorConflictMsg =
    plottingStudent?.mainSupervisor?.id &&
    activeConflicts.get(plottingStudent.mainSupervisor.id);

  const selectedExaminerIds = [examiner1Id, examiner2Id].filter(Boolean);
  const selectedExaminerConflict = selectedExaminerIds.find((id) => activeConflicts.has(id));
  const roomConflictMsg = plottingStudent
    ? findRoomScheduleConflict(taStudents, plottingStudent.nim, date, time, room)
    : null;

  const buildExaminerOptions = (
    targetStudent: StudentTA,
    otherExaminerId: string,
  ): LecturerComboOption[] => {
    const blockedSupervisors = [
      targetStudent.mainSupervisor?.id,
      targetStudent.coSupervisor?.id,
    ].filter(Boolean);

    return taLecturerWorkloads.map((w) => {
      const isSupervisor = blockedSupervisors.includes(w.lecturer.id);
      const isOtherExaminer = Boolean(otherExaminerId && w.lecturer.id === otherExaminerId);
      const conflictReason = activeConflicts.get(w.lecturer.id);

      const disabled = Boolean(isSupervisor || isOtherExaminer || conflictReason);
      const disabledReason = isSupervisor
        ? 'Pembimbing'
        : isOtherExaminer
        ? 'Sudah dipilih'
        : conflictReason
        ? 'Bentrok Jadwal'
        : undefined;

      return {
        id: w.lecturer.id,
        name: w.lecturer.name,
        nidn: w.lecturer.nidn,
        quotaText: `Menguji: ${w.examinerCount}`,
        secondaryText: conflictReason || `Bimbingan: ${w.adviseeCount}/${w.maxQuota} mhs`,
        disabled,
        disabledReason,
      };
    });
  };

  const handleSaveSchedule = async () => {
    if (!plottingStudent) return;
    setActionError('');
    setSubmitting(true);
    try {
      const msg = await prodiApi.scheduleTaDefense({
        defenseId: plottingStudent.defenseId ?? undefined,
        nim: plottingStudent.nim,
        examinerIds: selectedExaminerIds,
        schedule: {
          date,
          time,
          endTime: endTime || undefined,
          room,
        },
      });
      setPlottingStudent(null);
      await reload();
      showSuccess('Jadwal & Penguji Ditetapkan', msg);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Gagal menetapkan penguji sidang.';
      setActionError(msg);
      showError('Gagal Menetapkan', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelSchedule = async () => {
    if (!plottingStudent || !plottingStudent.schedule) return;
    setActionError('');
    setSubmitting(true);
    try {
      const msg = await prodiApi.cancelTaDefenseSchedule({
        defenseId: plottingStudent.defenseId ?? undefined,
        nim: plottingStudent.nim,
      });
      setPlottingStudent(null);
      await reload();
      showSuccess('Jadwal Dibatalkan', msg);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Gagal membatalkan jadwal sidang.';
      setActionError(msg);
      showError('Gagal Membatalkan', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrintSurat = (s: StudentTA) => {
    const examiners = s.examiners ?? [];
    if (!s.schedule || examiners.length === 0) {
      showError('Belum Terjadwal', 'Tetapkan penguji & jadwal sidang terlebih dahulu.');
      return;
    }

    const ok = prodiApi.openSuratPermohonanPreview(s, {
      examiners,
      schedule: s.schedule,
      nomorSurat: s.suratPermohonan?.nomorSurat,
      signerName: s.suratPermohonan?.prodiSignerName || user.name,
      isDraft: false,
    });
    if (!ok) {
      showError('Pop-up Diblokir', 'Izinkan pop-up browser untuk mencetak surat.');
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
              <Gavel className="h-5 w-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
            </span>
            <div>
              <h1 className="font-bold text-xl text-[#0038BC] leading-tight">
                Plotting Penguji &amp; Jadwal Sidang TA
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Penetapan dosen penguji, jadwal sidang, dan pengecekan bentrok otomatis.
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
              placeholder="Cari NIM, nama, judul, penguji, atau ruangan..."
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
              <option value="SCHEDULED">Terjadwal</option>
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
            Belum ada mahasiswa dengan berkas sidang terverifikasi yang sesuai filter.
          </EmptyState>
        ) : (
          <>
            <div className="hidden lg:block overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full min-w-[920px] text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#EEEEEE]/70 border-b border-slate-200 text-[#0038BC] uppercase">
                    <th className="py-3 px-3 font-bold w-10 text-center">No</th>
                    <th className="py-3 px-3 font-bold">Mahasiswa</th>
                    <th className="py-3 px-3 font-bold">Jalur</th>
                    <th className="py-3 px-3 font-bold">Judul</th>
                    <th className="py-3 px-3 font-bold">Pembimbing</th>
                    <th className="py-3 px-3 font-bold">Penguji &amp; Jadwal</th>
                    <th className="py-3 px-3 font-bold">Status</th>
                    <th className="py-3 px-3 font-bold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 bg-white">
                  {filtered.map((s, idx) => {
                    const isScheduled = Boolean(s.schedule);
                    const examinerNames = (s.examiners ?? []).map((e) => e.name);

                    return (
                      <tr key={s.nim} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-3 text-center font-semibold text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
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
                        <td className="py-3 px-3 text-slate-700">
                          <p className="font-medium">{s.mainSupervisor?.name || '-'}</p>
                          {s.coSupervisor && (
                            <p className="text-[11px] text-slate-500">Co: {s.coSupervisor.name}</p>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          {s.schedule ? (
                            <div className="space-y-1">
                              <p className="font-semibold text-slate-800 whitespace-nowrap">
                                {fmtDate(s.schedule.date)} • {s.schedule.time} WIB • {s.schedule.room}
                              </p>
                              {examinerNames.map((nm, eIdx) => (
                                <p key={`${s.nim}-${eIdx}`} className="text-[11px] text-slate-600">
                                  Penguji {eIdx + 1}: {nm}
                                </p>
                              ))}
                            </div>
                          ) : (
                            <span className="text-slate-400">Belum dijadwalkan</span>
                          )}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <Badge s={isScheduled ? 'APPROVED' : 'PENDING'} />
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              variant="outline"
                              disabled={!isScheduled}
                              className="px-2.5 py-1.5 text-xs"
                              icon={<Printer className="h-3.5 w-3.5" />}
                              onClick={() => handlePrintSurat(s)}
                            >
                              Surat
                            </Button>
                            <Button
                              variant={isScheduled ? 'outline' : 'primary'}
                              className="px-2.5 py-1.5 text-xs"
                              icon={<Gavel className="h-3.5 w-3.5" />}
                              onClick={() => openPlotModal(s)}
                            >
                              {isScheduled ? 'Ubah' : 'Plot'}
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
                const isScheduled = Boolean(s.schedule);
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
                      <Badge s={isScheduled ? 'APPROVED' : 'PENDING'} />
                    </div>
                    <p className="text-xs text-slate-700">{s.title}</p>
                    {s.schedule && (
                      <p className="text-xs font-medium text-slate-600">
                        {fmtDate(s.schedule.date)} • {s.schedule.time} WIB • {s.schedule.room}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      {isScheduled && (
                        <Button
                          variant="outline"
                          className="text-xs"
                          icon={<Printer className="h-3.5 w-3.5" />}
                          onClick={() => handlePrintSurat(s)}
                        >
                          Surat
                        </Button>
                      )}
                      <Button
                        variant="primary"
                        className="text-xs"
                        icon={<Gavel className="h-3.5 w-3.5" />}
                        onClick={() => openPlotModal(s)}
                      >
                        {isScheduled ? 'Ubah' : 'Plot'}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </DsSectionCard>

      {/* ─── Modal Plotting Penguji & Jadwal Sidang ─── */}
      {plottingStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setPlottingStudent(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#0038BC]">
                  Plotting Penguji &amp; Jadwal — {plottingStudent.name}
                </h3>
                <p className="text-xs text-slate-500">
                  NIM {plottingStudent.nim} • Pembimbing:{' '}
                  <b>{plottingStudent.mainSupervisor?.name || '-'}</b>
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

            {supervisorConflictMsg && (
              <Alert tone="danger" title="Konflik Jadwal Pembimbing">
                Pembimbing utama ({plottingStudent.mainSupervisor?.name}) sudah memiliki jadwal
                pada slot ini: {supervisorConflictMsg}. Pilih tanggal/jam lain.
              </Alert>
            )}

            {selectedExaminerConflict && (
              <Alert tone="warning" title="Penguji Terpilih Bentrok">
                Salah satu dosen penguji yang terpilih bentrok pada slot tanggal &amp; jam ini.
                Silakan ganti dosen penguji atau ubah jam sidang.
              </Alert>
            )}

            {roomConflictMsg && (
              <Alert tone="danger" title="Bentrok Ruangan Sidang">
                {roomConflictMsg}. Pilih ruangan atau jam lain.
              </Alert>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-bold text-[#0038BC]">
                  <Calendar className="h-3.5 w-3.5 text-[#EF8F00]" />
                  Tanggal Sidang
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15"
                />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-bold text-[#0038BC]">
                  <MapPin className="h-3.5 w-3.5 text-[#EF8F00]" />
                  Ruangan Sidang
                </label>
                <input
                  type="text"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                  placeholder="Contoh: Ruang Sidang 3.1"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15"
                />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-bold text-[#0038BC]">
                  <Clock className="h-3.5 w-3.5 text-[#EF8F00]" />
                  Jam Mulai (WIB)
                </label>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => {
                    const nextStart = e.target.value;
                    setTime(nextStart);
                    if (nextStart && (!endTime || endTime <= nextStart)) {
                      setEndTime(suggestEndTime(nextStart));
                    }
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15"
                />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-bold text-[#0038BC]">
                  <Clock className="h-3.5 w-3.5 text-[#EF8F00]" />
                  Jam Selesai (WIB)
                </label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15"
                />
              </div>
            </div>

            {date && time && activeConflicts.size > 0 && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#EF8F00]" />
                <span>
                  Deteksi anti-bentrok aktif: <b>{activeConflicts.size} dosen</b> sudah terjadwal
                  pada rentang waktu ±90 menit di tanggal ini dan otomatis dinonaktifkan di
                  pilihan.
                </span>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0038BC]">
                  Dosen Penguji 1 (Wajib)
                </label>
                <LecturerCombobox
                  value={examiner1Id}
                  onChange={setExaminer1Id}
                  options={buildExaminerOptions(plottingStudent, examiner2Id)}
                  placeholder="Ketik nama dosen penguji 1..."
                  ariaLabel="Pilih Dosen Penguji 1"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#0038BC]">
                  Dosen Penguji 2 (Opsional)
                </label>
                <LecturerCombobox
                  value={examiner2Id}
                  onChange={setExaminer2Id}
                  allowClear
                  options={buildExaminerOptions(plottingStudent, examiner1Id)}
                  placeholder="Ketik nama dosen penguji 2 (opsional)..."
                  ariaLabel="Pilih Dosen Penguji 2"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="outline"
                  disabled={selectedExaminerIds.length === 0 || !date || !time || !room.trim()}
                  icon={<Printer className="h-4 w-4" />}
                  onClick={() => {
                    const examiners = selectedExaminerIds
                      .map((id) => taLecturers.find((l) => l.id === id))
                      .filter((l): l is NonNullable<typeof l> => Boolean(l));
                    prodiApi.openSuratPermohonanPreview(plottingStudent, {
                      examiners,
                      schedule: { date, time, room: room.trim() },
                      nomorSurat: plottingStudent.suratPermohonan?.nomorSurat,
                      signerName: user.name,
                      isDraft: false,
                    });
                  }}
                >
                  Pratinjau Surat
                </Button>
                {plottingStudent.schedule && (
                  <Button
                    variant="danger"
                    loading={submitting}
                    icon={<Trash2 className="h-4 w-4" />}
                    onClick={() => void handleCancelSchedule()}
                  >
                    Batalkan Jadwal
                  </Button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" onClick={() => setPlottingStudent(null)}>
                  Batal
                </Button>
                <Button
                  variant="primary"
                  loading={submitting}
                  disabled={
                    selectedExaminerIds.length === 0 ||
                    !date ||
                    !time ||
                    !room.trim() ||
                    Boolean(supervisorConflictMsg) ||
                    Boolean(selectedExaminerConflict) ||
                    Boolean(roomConflictMsg)
                  }
                  icon={<CheckCircle2 className="h-4 w-4" />}
                  onClick={() => void handleSaveSchedule()}
                >
                  Tetapkan Jadwal &amp; Penguji
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </Page>
  );
}
