import { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarClock,
  Clock,
  Edit3,
  MapPin,
  Printer,
  RotateCcw,
  Save,
  Search,
  UserCheck,
  X,
} from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { Alert, Badge } from '../../../components/ui';
import { DsPrimaryButton, DsSectionCard } from '../../../components/DesignSystem';
import { generateTaJadwalSidangPdf } from '../taDocumentsPdf';
import { taStaffApi, type StudentTA } from './api';
import {
  LoadError,
  StaffLoadingCard,
  fmtDate,
  staffBtnCls,
  staffInputCls,
  useSnapshot,
} from './shared';

const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

function getIndoDayName(dateIso?: string): string {
  if (!dateIso) return '';
  const d = new Date(dateIso);
  if (Number.isNaN(d.getTime())) return '';
  return DAY_NAMES[d.getDay()] || '';
}

function formatTrackLabel(track?: string): string {
  return track === 'JURNAL' ? 'Jurnal Mandiri' : 'Skripsi';
}

export default function ScheduleDefense() {
  const { data, loading, error, reload } = useSnapshot();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();
  const [query, setQuery] = useState('');
  const [trackFilter, setTrackFilter] = useState<'ALL' | 'SKRIPSI' | 'JURNAL'>('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [dayFilter, setDayFilter] = useState('ALL');
  const [roomFilter, setRoomFilter] = useState('ALL');
  const [timeFilter, setTimeFilter] = useState('');

  const [editingStudent, setEditingStudent] = useState<StudentTA | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editEndTime, setEditEndTime] = useState('');
  const [editRoom, setEditRoom] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const students = useMemo(() => data?.students ?? [], [data?.students]);
  const scheduled = useMemo(
    () => students.filter((s) => Boolean(s.schedule)),
    [students],
  );

  const roomOptions = useMemo(
    () =>
      Array.from(
        new Set(scheduled.map((s) => s.schedule?.room?.trim()).filter((r): r is string => Boolean(r))),
      ).sort(),
    [scheduled],
  );

  const filteredScheduled = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scheduled.filter((s) => {
      if (trackFilter !== 'ALL' && s.track !== trackFilter) return false;
      if (dateFilter && s.schedule?.date !== dateFilter) return false;
      if (dayFilter !== 'ALL' && getIndoDayName(s.schedule?.date) !== dayFilter) return false;
      if (roomFilter !== 'ALL' && s.schedule?.room?.trim() !== roomFilter) return false;
      if (timeFilter && !(s.schedule?.time || '').startsWith(timeFilter)) return false;
      if (!q) return true;
      return [
        s.nim,
        s.name,
        s.title,
        s.schedule?.room,
        s.mainSupervisor?.name,
        ...(s.examiners ?? []).map((e) => e.name),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [scheduled, query, trackFilter, dateFilter, dayFilter, roomFilter, timeFilter]);

  const hasActiveFilter =
    Boolean(dateFilter) ||
    dayFilter !== 'ALL' ||
    roomFilter !== 'ALL' ||
    Boolean(timeFilter) ||
    trackFilter !== 'ALL' ||
    query.trim() !== '';

  const resetFilters = () => {
    setQuery('');
    setDateFilter('');
    setDayFilter('ALL');
    setRoomFilter('ALL');
    setTimeFilter('');
    setTrackFilter('ALL');
  };

  if (loading) {
    return <StaffLoadingCard text="Memuat jadwal sidang TA…" />;
  }

  if (error || !data) {
    return <LoadError message={error || 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  const handlePrintSchedulePdf = () => {
    const rows = filteredScheduled.map((s) => ({
      nim: s.nim,
      nama: s.name,
      track: s.track,
      judul: s.title,
      pembimbing: s.mainSupervisor?.name,
      penguji: (s.examiners ?? []).map((e) => e.name),
      date: fmtDate(s.schedule?.date),
      time: s.schedule?.time || '-',
      room: s.schedule?.room || '-',
    }));
    const parts = [
      trackFilter === 'ALL' ? 'Semua Jalur' : formatTrackLabel(trackFilter),
      dayFilter !== 'ALL' ? `Hari ${dayFilter}` : '',
      roomFilter !== 'ALL' ? `Ruang ${roomFilter}` : '',
      timeFilter ? `Jam ${timeFilter}` : '',
      dateFilter ? `Tanggal ${dateFilter}` : '',
      query.trim() ? `Kata kunci "${query.trim()}"` : '',
    ].filter(Boolean);
    const ok = generateTaJadwalSidangPdf(rows, parts.join(' • '), true);
    if (!ok) {
      showError('Pop-up Diblokir', 'Izinkan pop-up browser untuk mencetak jadwal sidang.');
    }
  };

  const openEditSchedule = (s: StudentTA) => {
    setEditingStudent(s);
    setEditDate(s.schedule?.date || '');
    setEditTime(s.schedule?.time || '');
    setEditEndTime(s.schedule?.endTime || '');
    setEditRoom(s.schedule?.room || '');
  };

  const handleSaveScheduleEdit = async () => {
    if (!editingStudent) return;
    setSavingEdit(true);
    try {
      await taStaffApi.updateScheduleMetadataByStaff(
        editingStudent.nim,
        {
          date: editDate,
          time: editTime,
          endTime: editEndTime || undefined,
          room: editRoom,
        },
        undefined,
        editingStudent.defenseId,
      );
      showSuccess(
        'Jadwal Sidang Diperbarui',
        `Jadwal sidang ${editingStudent.name} (${editingStudent.nim}) berhasil diperbarui.`,
      );
      setEditingStudent(null);
      await reload(true);
    } catch (err) {
      showError(
        'Gagal Memperbarui Jadwal',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan jadwal.',
      );
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="space-y-4">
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
                Jadwal Sidang Tugas Akhir
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-full bg-[#eef2fa] border border-[#0038BC]/20 px-3 py-1 text-xs font-bold text-[#0038BC] tabular-nums">
              Total: {filteredScheduled.length}
            </span>
            <DsPrimaryButton
              type="button"
              onClick={handlePrintSchedulePdf}
              disabled={filteredScheduled.length === 0}
            >
              <Printer className="w-4 h-4" />
              Print Jadwal Sidang (Landscape)
            </DsPrimaryButton>
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-4 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari NIM, nama, judul, penguji, ruang..."
                className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
              />
            </div>

            <div className="md:col-span-2">
              <select
                value={trackFilter}
                onChange={(e) => setTrackFilter(e.target.value as 'ALL' | 'SKRIPSI' | 'JURNAL')}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
                aria-label="Filter jalur TA"
              >
                <option value="ALL">Semua Jalur</option>
                <option value="SKRIPSI">Skripsi</option>
                <option value="JURNAL">Jurnal Mandiri</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={dayFilter}
                onChange={(e) => setDayFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
                aria-label="Filter hari sidang"
              >
                <option value="ALL">Semua Hari</option>
                {['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'].map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                value={roomFilter}
                onChange={(e) => setRoomFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
                aria-label="Filter ruangan sidang"
              >
                <option value="ALL">Semua Ruangan</option>
                {roomOptions.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <input
                type="time"
                value={timeFilter}
                onChange={(e) => setTimeFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs sm:text-sm text-slate-700 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
                aria-label="Filter jam sidang"
                title="Filter jam sidang"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <label className="inline-flex items-center gap-2 text-slate-600">
              <span>Tanggal spesifik:</span>
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs focus:border-[#0038BC] focus:outline-none"
              />
            </label>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-lg border border-[#EF8F00]/50 bg-white px-2.5 py-1 font-semibold text-[#EF8F00] hover:bg-[#FDF5EC] transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Filter
              </button>
            )}
          </div>
        </div>

        {scheduled.length === 0 ? (
          <Alert>Belum ada sidang Tugas Akhir yang dijadwalkan.</Alert>
        ) : filteredScheduled.length === 0 ? (
          <Alert t="info">Tidak ada jadwal sidang yang cocok dengan pencarian atau filter.</Alert>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-[#EEEEEE]">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-[#EEEEEE]/60 border-b border-[#EEEEEE] text-[#0038BC] font-bold">
                  <th className="py-3 px-3 w-12 text-center">No</th>
                  <th className="py-3 px-3 text-center">Mahasiswa (Nama/NPM)</th>
                  <th className="py-3 px-3 text-center">Jalur</th>
                  <th className="py-3 px-3 text-center">Jadwal &amp; Ruang</th>
                  <th className="py-3 px-3 text-center">Dosen Penguji</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEEEEE]">
                {filteredScheduled.map((s, idx) => (
                  <tr key={s.nim} className="hover:bg-[#eef2fa]/35 transition-colors align-middle">
                    <td className="py-3.5 px-3 text-center font-semibold text-slate-400 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-3 max-w-60">
                      <p className="font-bold text-slate-900 leading-snug">{s.name}</p>
                      <p className="font-mono text-xs text-slate-500">{s.nim}</p>
                      <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{s.title || '-'}</p>
                    </td>
                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      <span className="font-medium text-slate-800">{formatTrackLabel(s.track)}</span>
                      <span className="block text-[11px] text-slate-500">Reg. {s.regular}</span>
                    </td>
                    <td className="py-3.5 px-3 text-xs space-y-1 whitespace-nowrap">
                      <p className="flex items-center gap-1.5 text-slate-800 font-semibold">
                        <Calendar className="h-3.5 w-3.5 text-[#EF8F00] shrink-0" />
                        {getIndoDayName(s.schedule?.date)}, {fmtDate(s.schedule?.date)}
                      </p>
                      <p className="flex items-center gap-1.5 text-slate-700">
                        <Clock className="h-3.5 w-3.5 text-[#EF8F00] shrink-0" />
                        {s.schedule?.time}
                        {s.schedule?.endTime ? ` – ${s.schedule.endTime}` : ''} WIB
                      </p>
                      <p className="flex items-center gap-1.5 text-slate-700">
                        <MapPin className="h-3.5 w-3.5 text-[#EF8F00] shrink-0" />
                        {s.schedule?.room}
                      </p>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="flex flex-col gap-1">
                        {(s.examiners ?? []).map((ex, i) => (
                          <span
                            key={ex.id}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#0038BC]/20 bg-[#eef2fa] px-2 py-0.5 text-[11px] font-semibold text-[#0038BC]"
                          >
                            <UserCheck className="w-3 h-3 text-[#EF8F00] shrink-0" />
                            Penguji {i + 1}: {ex.name}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      <Badge s={s.defenseStatus || 'APPROVED'} />
                    </td>
                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditSchedule(s)}
                        className={staffBtnCls.outlineBlueSm}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Ubah Jadwal
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DsSectionCard>

      {editingStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingStudent(null)}
        >
          <div
            className="w-full max-w-lg rounded-3xl border border-[#EEEEEE] bg-white p-5 sm:p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 border-b border-[#EEEEEE] pb-3">
              <div>
                <h3 className="text-base font-bold text-[#0038BC]">
                  Kelola Jadwal Sidang — {editingStudent.name}
                </h3>
                <p className="text-xs text-slate-500 font-mono">NIM {editingStudent.nim}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#0038BC] mb-1">Tanggal Sidang</label>
                <input
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className={staffInputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0038BC] mb-1">Jam Mulai (WIB)</label>
                <input
                  type="time"
                  value={editTime}
                  onChange={(e) => setEditTime(e.target.value)}
                  className={staffInputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0038BC] mb-1">Jam Selesai (WIB)</label>
                <input
                  type="time"
                  value={editEndTime}
                  onChange={(e) => setEditEndTime(e.target.value)}
                  className={staffInputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#0038BC] mb-1">Ruangan</label>
                <input
                  type="text"
                  value={editRoom}
                  onChange={(e) => setEditRoom(e.target.value)}
                  className={staffInputCls}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-[#EEEEEE] pt-3">
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className={staffBtnCls.outlineBlueSm}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => void handleSaveScheduleEdit()}
                className={staffBtnCls.save}
              >
                <Save className="w-4 h-4" />
                {savingEdit ? 'Menyimpan…' : 'Simpan Perubahan'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
