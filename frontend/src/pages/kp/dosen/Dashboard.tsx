import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Megaphone,
  Users,
} from 'lucide-react';
import { useAuth } from '../../../Auth';
import { DsSectionCard } from '../../../components/DesignSystem';
import {
  DosenLoadError,
  DosenLoadingCard,
  useDosenKpSnapshot,
} from './shared';

const CALENDAR_DAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

type AnnouncementItem = {
  id: string | number;
  title: string;
  body: string;
  at?: string;
};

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

export function DosenDashboardPage() {
  const { user } = useAuth();
  const nav = useNavigate();
  const { data, loading, error, reload } = useDosenKpSnapshot();
  const [tab, setTab] = useState<'all' | 'announcements'>('all');

  if (loading) {
    return <DosenLoadingCard />;
  }

  if (error || !data) {
    return (
      <DosenLoadError
        message={error || 'Data bimbingan tidak tersedia.'}
        onRetry={() => void reload()}
      />
    );
  }

  const { advisees, logbooks } = data;
  const announcements =
    (data as { announcements?: AnnouncementItem[] }).announcements ?? [];

  const completedCount = advisees.filter(
    (m) => m.regStatus === 'COMPLETED' || m.c2Status === 'COMPLETED',
  ).length;
  const extensionCount = advisees.filter(
    (m) => m.extStatus && m.extStatus !== 'NONE',
  ).length;
  const pendingLogbooks = logbooks.filter((l) => l.status === 'PENDING');
  const readyToGradeCount = advisees.filter(
    (m) => m.canGrade && !m.grade?.gradeLetter,
  ).length;
  const gradedCount = advisees.filter((m) => Boolean(m.grade?.gradeLetter)).length;

  const kpis = [
    { label: 'Bimbingan', count: advisees.length, Icon: Users },
    { label: 'Selesai KP', count: completedCount, Icon: CheckCircle2 },
    { label: 'Perpanjangan', count: extensionCount, Icon: CalendarPlus },
    { label: 'Perlu ACC', count: pendingLogbooks.length, Icon: BookOpen },
  ];

  const shortcuts = [
    {
      to: '/app/bimbingan',
      label: 'Logbook',
      pending: pendingLogbooks.length,
      Icon: Users,
    },
    {
      to: '/app/nilai-kp',
      label: 'Penilaian KP',
      pending: readyToGradeCount,
      Icon: Award,
    },
  ];

  const greetingName = user?.name || 'Dosen';

  const announcementCards =
    announcements.length === 0 ? (
      <div className="rounded-xl bg-[#0038BC] text-white px-3.5 py-3">
        <p className="text-xs font-bold">Penetapan Bimbingan</p>
        <p className="text-[11px] text-blue-100 mt-0.5">
          Diatur oleh Staff/Kaprodi.
        </p>
      </div>
    ) : (
      announcements.slice(0, 2).map((item) => (
        <div key={item.id} className="rounded-xl bg-[#0038BC] text-white px-3.5 py-3">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-bold">{item.title}</p>
            {item.at && (
              <span className="text-[10px] text-blue-100 shrink-0">{item.at}</span>
            )}
          </div>
          <p className="text-[11px] text-blue-100 mt-0.5">{item.body}</p>
        </div>
      ))
    );

  const announcementsSection = (
    <DsSectionCard className="p-4 space-y-2.5 border border-slate-200 bg-white">
      <div className="flex items-center gap-2">
        <span
          className="rounded-lg p-1.5 shrink-0 inline-flex items-center justify-center"
          style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
        >
          <Megaphone className="w-4 h-4" style={{ color: '#EF8F00' }} />
        </span>
        <h3 className="text-sm font-bold text-[#0038BC]">Pengumuman KP</h3>
      </div>

      {announcementCards}
    </DsSectionCard>
  );

  return (
    <div className="rounded-3xl overflow-hidden border border-slate-200 bg-[#EEEEEE]/70 shadow-lg grid grid-cols-1 lg:grid-cols-12">
      <div className="lg:col-span-8 bg-white p-4 sm:p-6 space-y-5 border-b lg:border-b-0 lg:border-r border-slate-200">
        <section className="rounded-2xl bg-[#0038BC] p-4 sm:p-5 text-white space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">
              Halo, {greetingName}!
            </h2>
            <p className="text-xs text-blue-100">
              Ringkasan bimbingan, logbook, dan penilaian KP mahasiswa.
            </p>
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
              ['announcements', 'Pengumuman'],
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
            <div className="grid gap-3 sm:grid-cols-2">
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
            {announcementsSection}
          </>
        )}

        {tab === 'announcements' && announcementsSection}
      </div>

      <aside className="lg:col-span-4 p-4 sm:p-5 space-y-4 bg-[#EEEEEE]/70">
        <DsSectionCard className="p-4 space-y-2.5 border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] inline-flex items-center gap-1.5">
              <CalendarClock className="w-4 h-4 text-[#EF8F00]" />
              Ringkasan Nilai
            </h3>
            <button
              type="button"
              onClick={() => nav('/app/nilai-kp')}
              className="text-xs font-semibold text-[#0038BC] hover:underline cursor-pointer"
            >
              Buka
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-[#EEEEEE]/70 p-2.5">
              <p className="font-bold text-[#EF8F00]">Siap Dinilai</p>
              <p className="font-extrabold text-slate-900 mt-0.5 tabular-nums">
                {readyToGradeCount}
              </p>
            </div>
            <div className="rounded-xl bg-[#EEEEEE]/70 p-2.5">
              <p className="font-bold text-[#0038BC]">Sudah Dinilai</p>
              <p className="font-extrabold text-slate-900 mt-0.5 tabular-nums">
                {gradedCount}
              </p>
            </div>
          </div>
        </DsSectionCard>

        <MiniCalendarCard />
      </aside>
    </div>
  );
}
