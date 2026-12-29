import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Gavel,
  Megaphone,
  UserCheck,
  Users,
} from 'lucide-react';
import { Badge } from '../../components/ui';
import { DsSectionCard } from '../../components/DesignSystem';
import { formatRentangTanggalIndo, formatTanggalIndo } from '../ta/staff/api';
import {
  LoadError,
  PageLoader,
  taProdiPath,
  useSnapshot,
} from './shared';

const CALENDAR_DAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function MiniCalendarCard() {
  const today = new Date();
  const [cursor, setCursor] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1),
  );
  const [picked, setPicked] = useState<number>(today.getDate());

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const startOffset = (new Date(year, month, 1).getDay() + 6) % 7;
  const totalDays = new Date(year, month + 1, 0).getDate();

  const cells: Array<number | null> = [
    ...Array<null>(startOffset).fill(null),
    ...Array.from({ length: totalDays }, (_, idx) => idx + 1),
  ];

  return (
    <DsSectionCard className="p-4 border border-slate-200 bg-white">
      <div className="flex items-center justify-between mb-3">
        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0038BC]">
          <CalendarDays className="w-4 h-4 text-[#EF8F00]" />
          {cursor.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' })}
        </span>
        <div className="flex gap-1">
          <button
            type="button"
            aria-label="Bulan lalu"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            className="p-1 rounded-lg hover:bg-[#0038BC]/10 text-slate-500 hover:text-[#0038BC] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Bulan depan"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            className="p-1 rounded-lg hover:bg-[#0038BC]/10 text-slate-500 hover:text-[#0038BC] cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-slate-400 mb-1.5">
        {CALENDAR_DAYS.map((dayName) => (
          <span key={dayName} className="truncate">
            {dayName}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs">
        {cells.map((day, idx) =>
          !day ? (
            <span key={`empty-${year}-${month}-${idx}`} className="py-1.5" />
          ) : (
            <button
              key={`${year}-${month}-${day}`}
              type="button"
              onClick={() => setPicked(day)}
              className={`py-1.5 rounded-lg transition cursor-pointer ${
                day === picked
                  ? 'bg-[#EF8F00] text-white font-bold'
                  : day === today.getDate() &&
                    month === today.getMonth() &&
                    year === today.getFullYear()
                  ? 'bg-[#0038BC] text-white font-bold'
                  : 'text-slate-700 hover:bg-[#0038BC]/10 hover:text-[#0038BC]'
              }`}
            >
              {day}
            </button>
          ),
        )}
      </div>
    </DsSectionCard>
  );
}

export default function TaDashboard() {
  const nav = useNavigate();
  const { data, loading, error, reload } = useSnapshot('ta');
  const [tab, setTab] = useState<'all' | 'ann'>('all');

  if (loading) {
    return <PageLoader />;
  }

  if (error || !data) {
    return <LoadError message={error ?? 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  const {
    user,
    taStats,
    pendingTaAcc,
    pendingTaSidang,
    taAnnouncements,
    taDocumentSettings,
  } = data;

  const totalPending = taStats.pendingSupervisor + taStats.pendingDefense;
  const scheduledPct =
    taStats.totalRegistered > 0
      ? Math.round((taStats.scheduledDefense / taStats.totalRegistered) * 100)
      : 0;
  const pendingPct =
    taStats.totalRegistered > 0
      ? Math.min(100, Math.round((totalPending / taStats.totalRegistered) * 100))
      : 0;

  const kpis = [
    { label: 'Pendaftar TA', count: taStats.totalRegistered, Icon: Users },
    { label: 'Perlu Pembimbing', count: taStats.pendingSupervisor, Icon: UserCheck },
    { label: 'Perlu Penguji', count: taStats.pendingDefense, Icon: Gavel },
    { label: 'Sidang Terjadwal', count: taStats.scheduledDefense, Icon: CheckCircle2 },
  ];

  const shortcuts = [
    {
      to: taProdiPath('plotting-pembimbing'),
      label: 'Pembimbing',
      pending: taStats.pendingSupervisor,
      Icon: UserCheck,
    },
    {
      to: taProdiPath('plotting-penguji'),
      label: 'Penguji',
      pending: taStats.pendingDefense,
      Icon: Gavel,
    },
    {
      to: taProdiPath('rekap'),
      label: 'Rekap',
      pending: 0,
      Icon: BarChart3,
    },
  ];

  const announcements = taAnnouncements.slice(0, 3);
  const summarySubtitle =
    totalPending > 0
      ? `${totalPending} antrean plotting Prodi (${taStats.pendingSupervisor} pembimbing, ${taStats.pendingDefense} penguji & jadwal sidang).`
      : 'Ringkasan progres Tugas Akhir dan antrean plotting program studi.';

  const announcementsSection = (
    <DsSectionCard className="p-4 space-y-2.5 border border-slate-200 bg-white">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-[#0038BC] inline-flex items-center gap-1.5">
          <Megaphone className="w-4 h-4 text-[#EF8F00]" />
          Pengumuman
        </h3>
      </div>

      <div className="rounded-xl bg-[#0038BC] text-white p-3.5 space-y-1">
        <p className="text-xs font-bold">Batas Waktu Bimbingan TA</p>
        <p className="text-[11px] text-blue-100">
          {formatRentangTanggalIndo(
            taDocumentSettings.tanggalMulaiBimbingan,
            taDocumentSettings.tanggalSelesaiBimbingan,
          )}
        </p>
      </div>

      {announcements.length === 0 ? (
        <p className="text-xs text-slate-500">Belum ada pengumuman terbaru.</p>
      ) : (
        announcements.map((item) => (
          <div key={item.id} className="rounded-xl bg-[#0038BC] text-white p-3.5 space-y-1">
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-bold">{item.title}</p>
              <span className="text-[10px] text-blue-100 shrink-0">
                {formatTanggalIndo(item.at)}
              </span>
            </div>
            <p className="text-[11px] text-blue-100">{item.body}</p>
          </div>
        ))
      )}
    </DsSectionCard>
  );

  return (
    <div className="rounded-3xl overflow-hidden border border-slate-200 bg-[#EEEEEE]/70 shadow-lg grid grid-cols-1 lg:grid-cols-12">
      <div className="lg:col-span-8 bg-white p-4 sm:p-6 space-y-5 border-b lg:border-b-0 lg:border-r border-slate-200">
        <section className="rounded-2xl bg-[#0038BC] p-4 sm:p-5 text-white space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">
                Halo, {user.name}!
              </h2>
              <p className="text-xs text-blue-100">{summarySubtitle}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {kpis.map(({ label, count, Icon }) => (
              <div
                key={label}
                className="rounded-xl bg-white/10 border border-white/15 px-3 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-[11px] text-blue-100 whitespace-nowrap">{label}</p>
                  <p className="text-lg font-extrabold tabular-nums">{count}</p>
                </div>
                <Icon className="w-4 h-4 text-[#EF8F00] shrink-0" />
              </div>
            ))}
          </div>
        </section>

        <div className="flex gap-2">
          {(
            [
              ['all', 'Ringkasan'],
              ['ann', 'Pengumuman'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                tab === key
                  ? 'bg-[#0038BC] text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-[#0038BC]/10 hover:text-[#0038BC]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'all' && (
          <>
            {taStats.totalRegistered === 0 && (
              <div className="rounded-2xl border border-slate-200 bg-[#EEEEEE]/50 px-4 py-3 text-xs text-slate-600">
                Belum ada data pendaftaran TA dari server.
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              {shortcuts.map(({ to, label, pending, Icon }) => (
                <button
                  key={to}
                  type="button"
                  onClick={() => nav(to)}
                  className="group flex items-center justify-between gap-2 rounded-2xl border border-[#EF8F00]/35 bg-[#EF8F00]/10 hover:border-[#0038BC] hover:bg-[#0038BC]/10 p-3.5 transition text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="rounded-xl bg-[#EF8F00] text-white group-hover:bg-[#0038BC] p-2 transition-colors shrink-0">
                      <Icon className="w-4 h-4" />
                    </span>
                    <p className="text-xs font-bold text-[#0038BC] truncate">{label}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {pending > 0 && (
                      <span className="rounded-full bg-white border border-[#EF8F00]/40 px-1.5 py-0.5 text-[10px] font-bold text-[#EF8F00]">
                        {pending}
                      </span>
                    )}
                    <ArrowRight className="w-4 h-4 text-[#EF8F00] group-hover:text-[#0038BC]" />
                  </div>
                </button>
              ))}
            </div>

            {totalPending > 0 && (
              <DsSectionCard className="p-4 space-y-2.5 border border-slate-200 bg-white">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#0038BC]">
                    Antrean Plotting ({totalPending})
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      nav(
                        taProdiPath(
                          pendingTaAcc.length > 0 ? 'plotting-pembimbing' : 'plotting-penguji',
                        ),
                      )
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#0038BC] hover:underline cursor-pointer"
                  >
                    <span>Kelola</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-2">
                  {pendingTaAcc.slice(0, 2).map((item) => (
                    <div
                      key={`pem-${item.nim}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#EEEEEE]/50 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">
                          {item.name}{' '}
                          <span className="font-mono font-normal text-slate-500">({item.nim})</span>
                        </p>
                        <p className="text-slate-500 truncate">
                          {item.track} • Plotting Pembimbing
                        </p>
                      </div>
                      <Badge s="PENDING" />
                    </div>
                  ))}

                  {pendingTaSidang.slice(0, 2).map((s) => (
                    <div
                      key={`sid-${s.nim}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#EEEEEE]/50 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">
                          {s.name}{' '}
                          <span className="font-mono font-normal text-slate-500">({s.nim})</span>
                        </p>
                        <p className="text-slate-500 truncate">
                          {s.track} • Plotting Penguji &amp; Jadwal Sidang
                        </p>
                      </div>
                      <Badge s="PENDING" />
                    </div>
                  ))}
                </div>
              </DsSectionCard>
            )}

            {announcementsSection}
          </>
        )}

        {tab === 'ann' && announcementsSection}
      </div>

      <aside className="lg:col-span-4 p-4 sm:p-5 space-y-4 bg-[#EEEEEE]/70">
        <DsSectionCard className="p-4 space-y-2.5 border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] inline-flex items-center gap-1.5">
              <CalendarClock className="w-4 h-4 text-[#EF8F00]" />
              Progres TA
            </h3>
            <Link
              to={taProdiPath('rekap')}
              className="text-xs font-semibold text-[#0038BC] hover:underline"
            >
              Rekap
            </Link>
          </div>

          <div className="rounded-xl bg-[#EEEEEE]/70 p-3 space-y-3 text-xs">
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-700">Sidang Terjadwal</span>
                <span className="font-extrabold text-[#0038BC] tabular-nums">
                  {taStats.scheduledDefense}/{taStats.totalRegistered} ({scheduledPct}%)
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all"
                  style={{ width: `${scheduledPct}%` }}
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#EF8F00]">Menunggu Plotting</span>
                <span className="font-extrabold text-slate-900 tabular-nums">
                  {totalPending}/{taStats.totalRegistered} ({pendingPct}%)
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-[#EF8F00] transition-all"
                  style={{ width: `${pendingPct}%` }}
                />
              </div>
            </div>
          </div>
        </DsSectionCard>

        <MiniCalendarCard />
      </aside>
    </div>
  );
}
