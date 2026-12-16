import { useMemo, useState } from 'react';
import { Calendar, CalendarClock, Clock, Edit3, MapPin, Printer, Save, Search, UserCheck, X } from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { Alert, Badge } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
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
  const [editRoom, setEditRoom] = useState('');
  const [editNomorSurat, setEditNomorSurat] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const students = data?.students ?? [];
  const pending = students.filter(
    (s) => s.defenseStatus === 'APPROVED' && !s.schedule,
  );
  const scheduled = students.filter((s) => Boolean(s.schedule));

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
        s.suratPermohonan?.nomorSurat,
        s.mainSupervisor?.name,
        ...(s.examiners ?? []).map((e) => e.name),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [scheduled, query, trackFilter, dateFilter, dayFilter, roomFilter, timeFilter]);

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
      trackFilter === 'ALL' ? 'Semua Jalur' : trackFilter,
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
    setEditRoom(s.schedule?.room || '');
    setEditNomorSurat(s.suratPermohonan?.nomorSurat || '');
  };

  const handleSaveScheduleEdit = async () => {
    if (!editingStudent) return;
    setSavingEdit(true);
    try {
      await taStaffApi.updateScheduleMetadataByStaff(
        editingStudent.nim,
        { date: editDate, time: editTime, room: editRoom },
        editNomorSurat,
      );
      showSuccess(
        'Jadwal & No. Surat Diperbarui',
        `Jadwal dan nomor surat sidang ${editingStudent.name} (${editingStudent.nim}) berhasil diperbarui.`,
      );
      setEditingStudent(null);
      await reload();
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
      <DsSectionCard className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-orange-50 text-[#e07016] p-2.5">
              <CalendarClock className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-bold text-lg text-[#1d399c]">Jadwal Sidang Tugas Akhir</h2>
              <p className="text-xs text-slate-500">
                Kelola jadwal, ruangan, nomor surat sidang, serta cetak Jadwal Sidang (Landscape). Plotting dosen penguji ditetapkan oleh Prodi.
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-[#1d399c]">
            Menunggu Plotting Prodi: {pending.length} • Terjadwal: {scheduled.length}
          </span>
        </div>

        {pending.length === 0 ? (
          <Alert t="info">
            Semua mahasiswa yang lolos verifikasi berkas sidang sudah dijadwalkan oleh Prodi.
          </Alert>
        ) : (
          <div className="space-y-2">
            <Alert t="info">
              {pending.length} mahasiswa telah lolos verifikasi berkas sidang dan sedang menunggu plotting dosen penguji oleh Prodi.
            </Alert>
            <div className="grid gap-2 sm:grid-cols-2">
              {pending.map((s) => (
                <div
                  key={s.nim}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-xs"
                >
                  <p className="font-bold text-[#1d399c]">
                    {s.name} <span className="font-mono font-normal text-slate-500">({s.nim})</span>
                  </p>
                  <p className="text-slate-600 truncate">{s.title}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Pembimbing: {s.mainSupervisor?.name || '-'}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </DsSectionCard>

      {scheduled.length > 0 && (
        <DsSectionCard className="p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-sm sm:text-base text-[#1d399c]">
              Sidang Terjadwal ({filteredScheduled.length} / {scheduled.length})
            </h3>
            <button
              type="button"
              onClick={handlePrintSchedulePdf}
              disabled={filteredScheduled.length === 0}
              className={staffBtnCls.primary}
            >
              <Printer className="w-4 h-4" />
              Print Jadwal Sidang (Landscape)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="relative sm:col-span-4">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari NIM, nama, judul, penguji, no. surat..."
                className={`${staffInputCls} pl-9`}
              />
            </div>
            <div className="sm:col-span-2">
              <select
                value={dayFilter}
                onChange={(e) => setDayFilter(e.target.value)}
                className={staffInputCls}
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
            <div className="sm:col-span-2">
              <select
                value={roomFilter}
                onChange={(e) => setRoomFilter(e.target.value)}
                className={staffInputCls}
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
            <div className="sm:col-span-2">
              <input
                type="time"
                value={timeFilter}
                onChange={(e) => setTimeFilter(e.target.value)}
                className={staffInputCls}
                aria-label="Filter jam sidang"
                title="Filter jam sidang"
              />
            </div>
            <div className="sm:col-span-2">
              <select
                value={trackFilter}
                onChange={(e) => setTrackFilter(e.target.value as 'ALL' | 'SKRIPSI' | 'JURNAL')}
                className={staffInputCls}
                aria-label="Filter jalur TA"
              >
                <option value="ALL">Semua Jalur</option>
                <option value="SKRIPSI">Skripsi</option>
                <option value="JURNAL">Jurnal Mandiri</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="inline-flex items-center gap-1.5 text-slate-600">
              <span>Tanggal spesifik:</span>
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
              />
            </label>
            {(dateFilter || dayFilter !== 'ALL' || roomFilter !== 'ALL' || timeFilter || trackFilter !== 'ALL' || query) && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setDateFilter('');
                  setDayFilter('ALL');
                  setRoomFilter('ALL');
                  setTimeFilter('');
                  setTrackFilter('ALL');
                }}
                className="text-xs font-semibold text-[#e07016] hover:underline cursor-pointer"
              >
                Reset Filter
              </button>
            )}
          </div>

          {filteredScheduled.length === 0 ? (
            <Alert t="info">Tidak ada jadwal sidang yang sesuai dengan filter.</Alert>
          ) : (
            <div className="space-y-3">
              {filteredScheduled.map((s) => (
              <div
                key={s.nim}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-[#1d399c]">{s.name}</span>
                      <span className="font-mono text-xs text-slate-500">({s.nim})</span>
                      <Badge s="APPROVED" />
                    </div>
                    <p className="text-xs text-slate-700 mt-0.5">{s.title}</p>
                    {s.suratPermohonan?.nomorSurat && (
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        No. Surat: <b className="text-slate-700">{s.suratPermohonan.nomorSurat}</b>
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => openEditSchedule(s)}
                    className={staffBtnCls.outlineBlueSm}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Kelola Jadwal / No. Surat
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-3 text-xs">
                  <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1.5">
                    <p className="font-bold text-[#1d399c] uppercase text-[11px]">Jadwal</p>
                    <p className="flex items-center gap-1.5 text-slate-800">
                      <Calendar className="h-3.5 w-3.5 text-[#e07016]" />
                      {getIndoDayName(s.schedule?.date)}, {fmtDate(s.schedule?.date)}
                    </p>
                    <p className="flex items-center gap-1.5 text-slate-800">
                      <Clock className="h-3.5 w-3.5 text-[#e07016]" />
                      {s.schedule?.time} WIB
                    </p>
                    <p className="flex items-center gap-1.5 text-slate-800">
                      <MapPin className="h-3.5 w-3.5 text-[#e07016]" />
                      {s.schedule?.room}
                    </p>
                  </div>

                  <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-white p-3 space-y-1.5">
                    <p className="font-bold text-[#1d399c] uppercase text-[11px]">Dosen Penguji (Plot Prodi)</p>
                    <div className="flex flex-wrap gap-2">
                      {(s.examiners ?? []).map((ex, idx) => (
                        <span
                          key={ex.id}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 py-1 text-xs font-semibold text-[#1d399c]"
                        >
                          <UserCheck className="w-3.5 h-3.5 text-[#e07016]" />
                          Penguji {idx + 1}: {ex.name}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
            </div>
          )}
        </DsSectionCard>
      )}

      {editingStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingStudent(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#1d399c]">
                  Kelola Jadwal &amp; No. Surat — {editingStudent.name}
                </h3>
                <p className="text-xs text-slate-500">NIM {editingStudent.nim}</p>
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
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Tanggal Sidang</label>
                <input
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className={staffInputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Jam Sidang (WIB)</label>
                <input
                  type="time"
                  value={editTime}
                  onChange={(e) => setEditTime(e.target.value)}
                  className={staffInputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Ruangan</label>
                <input
                  type="text"
                  value={editRoom}
                  onChange={(e) => setEditRoom(e.target.value)}
                  className={staffInputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nomor Surat</label>
                <input
                  type="text"
                  value={editNomorSurat}
                  onChange={(e) => setEditNomorSurat(e.target.value)}
                  placeholder="Contoh: 012/IF-UTama/TA/XII/2026"
                  className={staffInputCls}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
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
