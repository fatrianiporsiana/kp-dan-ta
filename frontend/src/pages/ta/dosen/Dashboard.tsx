import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  FileCheck2,
  Gavel,
  Users,
} from 'lucide-react';
import {
  Card,
  LoadError,
  Page,
  PageLoader,
  StageBadge,
  fmtDayDate,
  taDosenPath,
  useSnapshot,
} from './shared';

type DashFilter = 'ALL' | 'BIMBINGAN' | 'SIDANG' | 'BAP_PENDING' | 'SELESAI';

const FILTER_OPTIONS: Array<{ key: DashFilter; label: string }> = [
  { key: 'ALL', label: 'Semua' },
  { key: 'BIMBINGAN', label: 'Bimbingan' },
  { key: 'SIDANG', label: 'Sidang' },
  { key: 'BAP_PENDING', label: 'BAP Belum' },
  { key: 'SELESAI', label: 'Selesai' },
];

const CALENDAR_DAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function MiniCalendarCard() {
  const today = new Date();
  const [cursor, setCursor] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1),
  );
  const [picked, setPicked] = useState<Date | null>(null);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const startOffset = (new Date(year, month, 1).getDay() + 6) % 7;
  const totalDays = new Date(year, month + 1, 0).getDate();

  const cells: Array<number | null> = [
    ...Array<null>(startOffset).fill(null),
    ...Array.from({ length: totalDays }, (_, idx) => idx + 1),
  ];

  return (
    <div className="rounded-2xl border border-slate-300 bg-white p-4 sm:p-5 shadow-md">
      <div className="flex items-center justify-between mb-3.5">
        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0038BC]">
          <CalendarDays className="w-4 h-4 text-[#EF8F00]" />
          {cursor.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Bulan sebelumnya"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-[#0038BC] transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Bulan berikutnya"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-[#0038BC] transition cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400 mb-1.5">
        {CALENDAR_DAYS.map((dayName) => (
          <span key={dayName} className="truncate py-0.5">
            {dayName}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs">
        {cells.map((day, idx) => {
          if (!day) {
            return <span key={`empty-${year}-${month}-${idx}`} className="py-1.5" />;
          }

          const isToday =
            day === today.getDate() &&
            month === today.getMonth() &&
            year === today.getFullYear();

          const isPicked =
            picked !== null &&
            day === picked.getDate() &&
            month === picked.getMonth() &&
            year === picked.getFullYear();

          return (
            <button
              key={`${year}-${month}-${day}`}
              type="button"
              onClick={() => setPicked(new Date(year, month, day))}
              aria-current={isToday ? 'date' : undefined}
              className={`py-1.5 rounded-lg transition cursor-pointer ${
                isToday
                  ? 'bg-[#EF8F00] text-white font-bold shadow-xs'
                  : isPicked
                  ? 'bg-blue-100 text-[#0038BC] font-bold'
                  : 'text-slate-700 hover:bg-blue-50 hover:text-[#0038BC]'
              }`}
            >
              {day}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const nav = useNavigate();
  const { data, loading, error, reload } = useSnapshot();
  const [filter, setFilter] = useState<DashFilter>('ALL');

  const advisees = useMemo(() => data?.advisees ?? [], [data]);
  const examinees = useMemo(() => data?.examinees ?? [], [data]);

  const filteredAdvisees = useMemo(() => {
    if (filter === 'ALL') return advisees;
    if (filter === 'BIMBINGAN') return advisees.filter((a) => a.stage === 'BIMBINGAN');
    if (filter === 'SIDANG') return advisees.filter((a) => a.stage === 'SIDANG');
    if (filter === 'SELESAI') return advisees.filter((a) => a.stage === 'SELESAI');
    return advisees.filter(
      (a) => a.roleBap && (!a.roleBap.penguji1.filled || !a.roleBap.pembimbing.filled),
    );
  }, [advisees, filter]);

  const filteredExaminees = useMemo(() => {
    if (filter === 'ALL' || filter === 'SIDANG') return examinees;
    if (filter === 'BAP_PENDING') return examinees.filter((e) => e.bapStatus === 'NOT_FILLED');
    if (filter === 'SELESAI') return examinees.filter((e) => e.bapStatus === 'FILLED');
    return examinees;
  }, [examinees, filter]);

  if (loading) return <PageLoader />;
  if (error || !data) {
    return (
      <Page>
        <LoadError message={error ?? 'Data kosong.'} onRetry={reload} />
      </Page>
    );
  }

  const { dosen, stats } = data;

  const bapFilledCount = examinees.filter((e) => e.bapStatus === 'FILLED').length;
  const bapLockedCount = examinees.filter(
    (e) =>
      e.bapStatus === 'NOT_FILLED' &&
      e.myRole === 'PEMBIMBING' &&
      !e.roleBap.pembimbing.unlocked,
  ).length;
  const bapReadyCount = Math.max(0, stats.pendingBAP - bapLockedCount);
  const bapPct =
    examinees.length > 0 ? Math.round((bapFilledCount / examinees.length) * 100) : 0;

  const kpis = [
    {
      label: 'Mahasiswa',
      count: stats.totalAdvisees,
      Icon: Users,
      needsAttention: false,
    },
    {
      label: 'Tahap Sidang',
      count: stats.pendingDefense,
      Icon: ClipboardCheck,
      needsAttention: stats.pendingDefense > 0,
    },
    {
      label: 'Jadwal Sidang',
      count: stats.totalExaminees,
      Icon: CalendarClock,
      needsAttention: false,
    },
    {
      label: 'BAP Belum',
      count: stats.pendingBAP,
      Icon: FileCheck2,
      needsAttention: stats.pendingBAP > 0,
    },
  ];

  const shortcuts = [
    {
      to: taDosenPath('bimbingan'),
      label: 'Mahasiswa',
      desc: 'Daftar mahasiswa bimbingan',
      pending: 0,
      Icon: Users,
    },
    {
      to: taDosenPath('jadwal-menguji'),
      label: 'Jadwal',
      desc: 'Jadwal sidang mahasiswa',
      pending: stats.totalExaminees,
      Icon: CalendarClock,
    },
    {
      to: taDosenPath('bap-sidang'),
      label: 'BAP',
      desc: 'Penilaian & berita acara',
      pending: stats.pendingBAP,
      Icon: Gavel,
    },
  ];

  const summarySubtitle =
    stats.pendingBAP > 0
      ? `${stats.totalAdvisees} mahasiswa bimbingan aktif dan ${stats.pendingBAP} BAP menunggu pengisian.`
      : `Seluruh ${stats.totalAdvisees} mahasiswa bimbingan dan BAP sidang telah tertangani.`;

  return (
    <Page>
      <div className="rounded-2xl border border-slate-300 bg-slate-50/70 p-4 sm:p-6 shadow-md">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
          {/* Kolom Utama (Kiri) */}
          <div className="lg:col-span-8 space-y-5 min-w-0">
            {/* Hero Banner Biru + 4 KPI Pasif */}
            <section className="rounded-2xl border border-blue-900/20 bg-[#0038BC] p-5 sm:p-6 text-white space-y-5 shadow-md">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-blue-100/90">
                  Ringkasan Pembimbing Tugas Akhir
                </p>
                <h1 className="text-lg sm:text-xl font-extrabold tracking-tight">
                  Halo, {dosen.name}!
                </h1>
                <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
                  {summarySubtitle}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {kpis.map(({ label, count, Icon, needsAttention }) => (
                  <div
                    key={label}
                    className="rounded-xl bg-white/10 border border-white/15 p-3.5 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-lg p-2 ${
                          needsAttention
                            ? 'bg-[#EF8F00] text-white'
                            : 'bg-white/15 text-blue-100'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="text-2xl font-extrabold text-white tabular-nums">
                        {count}
                      </span>
                    </div>
                    <p className="mt-2.5 text-xs font-medium text-blue-100">{label}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Kartu Pintasan */}
            <Card title="Pintasan Menu">
              <div className="grid gap-3 sm:grid-cols-3">
                {shortcuts.map(({ to, label, desc, pending, Icon }) => (
                  <button
                    key={to}
                    type="button"
                    onClick={() => nav(to)}
                    className="group rounded-2xl border border-slate-300 bg-white hover:border-[#0038BC] hover:bg-blue-50/40 p-4 text-left shadow-sm transition cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-xl bg-blue-50 text-[#0038BC] group-hover:bg-[#0038BC] group-hover:text-white p-2.5 transition-colors">
                        <Icon className="w-4 h-4" />
                      </span>
                      <div className="flex items-center gap-1.5">
                        {pending > 0 && (
                          <span className="rounded-full bg-orange-50 border border-orange-200 px-2 py-0.5 text-[11px] font-bold text-[#c66010]">
                            {pending}
                          </span>
                        )}
                        <ChevronRight className="w-4 h-4 text-[#0038BC] group-hover:translate-x-0.5 transition-transform" />
                      </div>
                    </div>
                    <p className="mt-3 text-xs font-bold text-[#0038BC]">{label}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{desc}</p>
                  </button>
                ))}
              </div>
            </Card>

            {/* Ringkasan & Filter */}
            <Card
              title="Ringkasan Bimbingan & Sidang"
              aside={
                <div className="flex flex-wrap gap-1.5">
                  {FILTER_OPTIONS.map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setFilter(opt.key)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                        filter === opt.key
                          ? 'bg-[#0038BC] text-white shadow-sm'
                          : 'border border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              }
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-slate-300 bg-slate-50/70 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase text-[#0038BC]">
                      Mahasiswa ({filteredAdvisees.length})
                    </h3>
                    <Link
                      to={taDosenPath('bimbingan')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0038BC] hover:underline"
                    >
                      <span>Semua</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                  {filteredAdvisees.length === 0 ? (
                    <p className="text-xs text-slate-500">Tidak ada data.</p>
                  ) : (
                    <ul className="divide-y divide-slate-200">
                      {filteredAdvisees.slice(0, 4).map((a) => (
                        <li
                          key={a.nim}
                          className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-slate-900">{a.name}</p>
                            <p className="truncate text-[11px] text-slate-500">{a.nim}</p>
                          </div>
                          <StageBadge stage={a.stage} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-xl border border-slate-300 bg-slate-50/70 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase text-[#0038BC]">
                      Sidang &amp; BAP ({filteredExaminees.length})
                    </h3>
                    <Link
                      to={taDosenPath('jadwal-menguji')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0038BC] hover:underline"
                    >
                      <span>Jadwal</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                  {filteredExaminees.length === 0 ? (
                    <p className="text-xs text-slate-500">Tidak ada jadwal.</p>
                  ) : (
                    <ul className="divide-y divide-slate-200">
                      {filteredExaminees.slice(0, 4).map((e) => (
                        <li
                          key={e.nim}
                          className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-slate-900">{e.name}</p>
                            <p className="truncate text-[11px] text-slate-500">
                              {fmtDayDate(e.schedule.date)} · {e.schedule.time}
                            </p>
                          </div>
                          {e.bapStatus === 'FILLED' ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-200">
                              <CheckCircle2 className="h-3 w-3" />
                              Terisi
                            </span>
                          ) : (
                            <Link
                              to={`${taDosenPath('bap-sidang')}?nim=${encodeURIComponent(e.nim)}`}
                              className="rounded-lg bg-[#EF8F00] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-orange-600"
                            >
                              Isi BAP
                            </Link>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </Card>
          </div>

          {/* Panel Samping (Kanan) */}
          <aside className="lg:col-span-4 rounded-2xl border border-slate-300 bg-slate-100/80 p-4 space-y-4 shadow-md">
            <div className="rounded-2xl border border-slate-300 bg-white p-4 sm:p-5 space-y-3 shadow-md">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] inline-flex items-center gap-1.5">
                  <CalendarClock className="w-4 h-4 text-[#EF8F00]" />
                  Status BAP Sidang
                </h3>
                <span className="text-xs font-extrabold text-[#EF8F00] tabular-nums">
                  {bapPct}%
                </span>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-[#EF8F00] transition-all"
                  style={{ width: `${bapPct}%` }}
                />
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-2">
                  <p className="text-sm font-extrabold text-emerald-700">{bapFilledCount}</p>
                  <p className="text-[11px] font-medium text-slate-600">Terisi</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-2">
                  <p className="text-sm font-extrabold text-amber-700">{bapReadyCount}</p>
                  <p className="text-[11px] font-medium text-slate-600">Siap</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-2">
                  <p className="text-sm font-extrabold text-slate-600">{bapLockedCount}</p>
                  <p className="text-[11px] font-medium text-slate-600">Terkunci</p>
                </div>
              </div>

              <Link
                to={taDosenPath('bap-sidang')}
                className="inline-flex w-full items-center justify-between rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-[#0038BC] hover:border-[#EF8F00] hover:bg-orange-50 transition"
              >
                <span>Kelola BAP</span>
                <ArrowRight className="w-3.5 h-3.5 text-[#EF8F00]" />
              </Link>
            </div>

            <MiniCalendarCard />
          </aside>
        </div>
      </div>
    </Page>
  );
}
