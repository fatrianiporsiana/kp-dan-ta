import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Gavel,
  Lock,
  MapPin,
  Printer,
  Save,
  Search,
  X,
} from 'lucide-react';
import { Badge } from '../../components/ui';
import { findRoomScheduleConflict, type StudentTA } from '../ta/staff/api';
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

type StatusFilter = 'ALL' | 'PENDING' | 'DRAFT' | 'SCHEDULED';
type TrackFilter = 'ALL' | 'SKRIPSI' | 'JURNAL';

export default function TaPlottingPenguji() {
  const { data, loading, error, reload } = useSnapshot();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [trackFilter, setTrackFilter] = useState<TrackFilter>('ALL');

  const [plottingStudent, setPlottingStudent] = useState<StudentTA | null>(null);
  const [examiner1Id, setExaminer1Id] = useState('');
  const [examiner2Id, setExaminer2Id] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [room, setRoom] = useState('');
  const [nomorSurat, setNomorSurat] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const defenseReadyStudents = useMemo(
    () => (data?.taStudents ?? []).filter((s) => s.defenseStatus === 'APPROVED'),
    [data],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return defenseReadyStudents.filter((s) => {
      const isScheduled = Boolean(s.schedule);
      const isDraft = !isScheduled && Boolean(s.prodiDefenseDraft);

      if (statusFilter === 'PENDING' && (isScheduled || isDraft)) return false;
      if (statusFilter === 'DRAFT' && !isDraft) return false;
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
        <LoadError message={error ?? 'Data kosong.'} onRetry={reload} />
      </Page>
    );
  }

  const { user, taStudents, taLecturerWorkloads, taLecturers } = data;

  const openPlotModal = (s: StudentTA) => {
    setActionError('');
    setPlottingStudent(s);
    if (s.schedule) {
      setExaminer1Id(s.examiners?.[0]?.id || '');
      setExaminer2Id(s.examiners?.[1]?.id || '');
      setDate(s.schedule.date);
      setTime(s.schedule.time);
      setRoom(s.schedule.room);
      setNomorSurat(s.suratPermohonan?.nomorSurat || '');
    } else if (s.prodiDefenseDraft) {
      setExaminer1Id(s.prodiDefenseDraft.examinerIds[0] || '');
      setExaminer2Id(s.prodiDefenseDraft.examinerIds[1] || '');
      setDate(s.prodiDefenseDraft.schedule.date);
      setTime(s.prodiDefenseDraft.schedule.time);
      setRoom(s.prodiDefenseDraft.schedule.room);
      setNomorSurat(s.prodiDefenseDraft.nomorSurat || '');
    } else {
      setExaminer1Id('');
      setExaminer2Id('');
      setDate('');
      setTime('');
      setRoom('');
      setNomorSurat('');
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

  const handleSaveDraft = async () => {
    if (!plottingStudent) return;
    setActionError('');
    setActionSuccess('');
    setSubmitting(true);
    try {
      await prodiApi.saveTaDefenseDraft(
        plottingStudent.nim,
        selectedExaminerIds,
        { date, time, room },
        nomorSurat,
        `${user.name} (Sekprodi)`,
      );
      setActionSuccess(
        `Draf penguji & jadwal sidang ${plottingStudent.name} (${plottingStudent.nim}) berhasil disimpan.`,
      );
      setPlottingStudent(null);
      await reload();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Gagal menyimpan draf penguji.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinalize = async () => {
    if (!plottingStudent) return;
    setActionError('');
    setActionSuccess('');
    setSubmitting(true);
    try {
      await prodiApi.scheduleTaDefense(
        plottingStudent.nim,
        selectedExaminerIds,
        { date, time, room },
        {
          nomorSurat,
          prodiSignerName: user.name,
          actorRole: user.activeRole,
        },
      );
      setActionSuccess(
        `Penguji, jadwal sidang, dan Surat Permohonan Menguji untuk ${plottingStudent.name} (${plottingStudent.nim}) resmi ditetapkan.`,
      );
      setPlottingStudent(null);
      await reload();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Gagal menetapkan penguji sidang.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrintSurat = (s: StudentTA) => {
    const draft = s.prodiDefenseDraft;
    const examiners = s.schedule
      ? s.examiners ?? []
      : (draft?.examinerIds ?? [])
          .map((id) => taLecturers.find((l) => l.id === id))
          .filter((l): l is NonNullable<typeof l> => Boolean(l));

    const sched = s.schedule || draft?.schedule;
    if (!sched || examiners.length === 0) {
      setActionError('Lengkapi draf atau penetapan penguji & jadwal terlebih dahulu.');
      return;
    }

    const isDraft = !s.schedule || user.isSekprodi;
    const ok = prodiApi.openSuratPermohonanPreview(s, {
      examiners,
      schedule: sched,
      nomorSurat: s.suratPermohonan?.nomorSurat || draft?.nomorSurat,
      signerName: s.suratPermohonan?.prodiSignerName || user.name,
      isDraft,
    });
    if (!ok) {
      setActionError('Pop-up browser diblokir. Izinkan pop-up untuk mencetak surat.');
    }
  };

  return (
    <Page>
      <PageHeader
        title="Plotting Penguji & Jadwal Sidang TA"
        subtitle="Penetapan dosen penguji, anti-bentrok jadwal otomatis, dan penerbitan Surat Permohonan Menguji."
      />

      {actionError && !plottingStudent && <Alert tone="danger">{actionError}</Alert>}
      {actionSuccess && <Alert tone="success">{actionSuccess}</Alert>}

      {user.isSekprodi && (
        <Alert tone="info" title="Mode Operasional Sekprodi">
          Anda dapat mengecek bentrok jadwal, menyimpan <b>Draf Penguji &amp; Jadwal</b>, dan
          mencetak <b>Draf Surat Permohonan Menguji</b>. Penetapan final membutuhkan otorisasi{' '}
          <b>Kaprodi</b>.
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
              placeholder="Cari NIM, nama, judul, penguji, atau ruangan..."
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
              <option value="SCHEDULED">Terjadwal Final</option>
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
            Belum ada mahasiswa dengan berkas sidang terverifikasi yang sesuai filter.
          </EmptyState>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[#0038BC]">
                  <th className="py-3 px-3 font-bold w-10 text-center">No</th>
                  <th className="py-3 px-3 font-bold">Mahasiswa (Nama/NPM)</th>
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
                  const draft = s.prodiDefenseDraft;
                  const isDraft = !isScheduled && Boolean(draft);
                  const canPrintSurat = isScheduled || isDraft;

                  const examinerNames = isScheduled
                    ? (s.examiners ?? []).map((e) => e.name)
                    : (draft?.examinerIds ?? []).map(
                        (id) => taLecturers.find((l) => l.id === id)?.name || id,
                      );
                  const sched = s.schedule || draft?.schedule;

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
                      <td className="py-3 px-3 text-slate-700">
                        <p className="font-medium">{s.mainSupervisor?.name || '-'}</p>
                        {s.coSupervisor && (
                          <p className="text-[11px] text-slate-500">Co: {s.coSupervisor.name}</p>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {sched ? (
                          <div className="space-y-1">
                            <p className="font-semibold text-slate-800">
                              {fmtDate(sched.date)} • {sched.time} WIB • {sched.room}
                            </p>
                            {examinerNames.map((nm, idx) => (
                              <p key={nm} className="text-[11px] text-slate-600">
                                Penguji {idx + 1}: {nm}
                              </p>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-400">Belum dijadwalkan</span>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {isScheduled ? (
                          <Badge s="APPROVED" />
                        ) : isDraft ? (
                          <span className="inline-flex rounded-full bg-orange-50 border border-orange-200 px-2.5 py-0.5 text-[11px] font-bold text-[#EF8F00]">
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
                            disabled={!canPrintSurat}
                            className="px-2.5 py-1.5 text-xs"
                            icon={<Printer className="h-3.5 w-3.5" />}
                            onClick={() => handlePrintSurat(s)}
                          >
                            {user.isSekprodi || !isScheduled ? 'Draf Surat' : 'Surat'}
                          </Button>
                          <Button
                            variant={isScheduled ? 'ghost' : 'primary'}
                            className="px-2.5 py-1.5 text-xs"
                            icon={<Gavel className="h-3.5 w-3.5" />}
                            onClick={() => openPlotModal(s)}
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
        )}
      </Card>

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
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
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

            {/* Tanggal, Jam, Ruangan, Nomor Surat */}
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
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-blue-200"
                />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1 text-xs font-bold text-[#0038BC]">
                  <Clock className="h-3.5 w-3.5 text-[#EF8F00]" />
                  Jam Sidang (WIB)
                </label>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-blue-200"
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
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-blue-200"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-[#0038BC]">
                  Nomor Surat Permohonan (Opsional)
                </label>
                <input
                  type="text"
                  value={nomorSurat}
                  onChange={(e) => setNomorSurat(e.target.value)}
                  placeholder="Contoh: 012/IF-UTama/TA/XII/2026"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-blue-200"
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
                    nomorSurat,
                    signerName: user.name,
                    isDraft: user.isSekprodi || !plottingStudent.schedule,
                  });
                }}
              >
                Pratinjau Surat Permohonan
              </Button>

              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" onClick={() => setPlottingStudent(null)}>
                  Batal
                </Button>

                {user.isSekprodi ? (
                  <>
                    <Button
                      variant="action"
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
                      icon={<Save className="h-4 w-4" />}
                      onClick={() => void handleSaveDraft()}
                    >
                      Simpan Draf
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
                    disabled={
                      selectedExaminerIds.length === 0 ||
                      !date ||
                      !time ||
                      !room.trim() ||
                      Boolean(supervisorConflictMsg) ||
                      Boolean(selectedExaminerConflict)
                    }
                    icon={<CheckCircle2 className="h-4 w-4" />}
                    onClick={() => void handleFinalize()}
                  >
                    Tetapkan Final
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </Page>
  );
}
