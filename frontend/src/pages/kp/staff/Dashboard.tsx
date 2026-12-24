import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FilePlus2,
  FileText,
  Megaphone,
  Users,
} from 'lucide-react';
import { DsSectionCard } from '../../../components/DesignSystem';
import { useAuth } from '../../../Auth';
import {
  formatRentangTanggalIndo,
  formatTanggalIndo,
  getCompletionStage,
  kpStaffApi,
  type UploadedTemplateMeta,
} from './api';
import {
  LoadError,
  StaffLoadingCard,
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

export default function Dashboard() {
  const { user } = useAuth();
  const nav = useNavigate();
  const { data, loading, error, reload } = useSnapshot();
  const [tab, setTab] = useState<'all' | 'ann' | 'tpl'>('all');
  const [templates, setTemplates] = useState<{
    templateFormKp?: UploadedTemplateMeta;
    templateKuesioner?: UploadedTemplateMeta;
  }>({});

  useEffect(() => {
    if (!data) return;
    let active = true;
    void kpStaffApi
      .getKpTemplates()
      .then((res) => {
        if (active) setTemplates(res);
      })
      .catch(() => {
        // Biarkan template default tampil jika gagal memuat metadata template
      });
    return () => {
      active = false;
    };
  }, [data]);

  if (loading) {
    return <StaffLoadingCard />;
  }

  if (error || !data) {
    return <LoadError message={error || 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  const all = data.students;
  const registeredCount = all.filter((s) => s.regStatus && s.regStatus !== 'NONE').length;
  const activeCount = all.filter(
    (s) =>
      (s.regStatus === 'APPROVED' || s.regStatus === 'IN_REVIEW') &&
      getCompletionStage(s) !== 'COMPLETED',
  ).length;
  const extensionCount = all.filter((s) => s.extStatus && s.extStatus !== 'NONE').length;
  const completionCount = all.filter((s) => getCompletionStage(s) !== 'NONE').length;

  const regPending = data.stats.pendingRegistration;
  const extPending = data.stats.pendingExtension;
  const compPending = data.stats.pendingCompletion;
  const totalPendingQueue = regPending + extPending + compPending;
  const pendingBase = Math.max(totalPendingQueue, 1);

  const queueSegments = [
    {
      key: 'reg',
      label: 'Pendaftaran',
      count: regPending,
      pct: totalPendingQueue > 0 ? Math.round((regPending / pendingBase) * 100) : 0,
      barCls: 'bg-[#0038BC]',
      dotCls: 'bg-[#0038BC]',
    },
    {
      key: 'ext',
      label: 'Perpanjangan',
      count: extPending,
      pct: totalPendingQueue > 0 ? Math.round((extPending / pendingBase) * 100) : 0,
      barCls: 'bg-[#EF8F00]',
      dotCls: 'bg-[#EF8F00]',
    },
    {
      key: 'comp',
      label: 'Penyelesaian',
      count: compPending,
      pct: totalPendingQueue > 0 ? Math.round((compPending / pendingBase) * 100) : 0,
      barCls: 'bg-emerald-600',
      dotCls: 'bg-emerald-600',
    },
  ];

  const kpis = [
    { label: 'Mendaftar', count: registeredCount, Icon: Users },
    { label: 'Menjalani KP', count: activeCount, Icon: Briefcase },
    { label: 'Perpanjangan', count: extensionCount, Icon: CalendarPlus },
    { label: 'Penyelesaian', count: completionCount, Icon: CheckCircle2 },
  ];

  const shortcuts = [
    { to: '/app/verifikasi', label: 'Pendaftaran', pending: regPending, Icon: FilePlus2 },
    { to: '/app/perpanjangan-kp', label: 'Perpanjangan', pending: extPending, Icon: CalendarPlus },
    { to: '/app/penyelesaian-kp', label: 'Penyelesaian', pending: compPending, Icon: CheckCircle2 },
  ];

  const greetingName = user?.name || data.staff?.name || 'Staff';
  const docSettings = {
    ...data.documentSettings,
    templateFormKp: templates.templateFormKp ?? data.documentSettings.templateFormKp,
    templateKuesioner: templates.templateKuesioner ?? data.documentSettings.templateKuesioner,
  };
  const announcements = data.announcements.slice(0, 3);

  const summarySubtitle =
    totalPendingQueue > 0
      ? `${totalPendingQueue} pengajuan menunggu verifikasi (${regPending} pendaftaran, ${extPending} perpanjangan, ${compPending} penyelesaian).`
      : 'Semua antrean pendaftaran, perpanjangan, dan penyelesaian KP telah tertangani.';

  const announcementsSection = (
    <DsSectionCard className="p-4 space-y-2.5 border border-slate-200 bg-white">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-[#0038BC] inline-flex items-center gap-1.5">
          <Megaphone className="w-4 h-4 text-[#EF8F00]" />
          Pengumuman
        </h3>
        <Link
          to="/app/pengaturan-kp/pengumuman"
          className="text-xs font-semibold text-[#0038BC] hover:underline"
        >
          Kelola
        </Link>
      </div>

      <div className="rounded-xl bg-[#0038BC] text-white p-3.5 space-y-1">
        <p className="text-xs font-bold">Batas Waktu Bimbingan KP</p>
        <p className="text-[11px] text-blue-100">
          {formatRentangTanggalIndo(
            docSettings.tanggalMulaiBimbingan,
            docSettings.tanggalSelesaiBimbingan,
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

  const templatesSection = (
    <DsSectionCard className="p-4 space-y-2.5 border border-slate-200 bg-white">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-[#0038BC] inline-flex items-center gap-1.5">
          <FileText className="w-4 h-4 text-[#EF8F00]" />
          Template KP Aktif
        </h3>
        <Link
          to="/app/pengaturan-kp/template"
          className="text-xs font-semibold text-[#0038BC] hover:underline"
        >
          Atur
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-xl bg-[#EEEEEE]/70 p-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="font-bold text-[#0038BC]">Template Laporan KP</p>
            <p className="text-[11px] text-slate-600 truncate mt-0.5">
              {docSettings.templateFormKp?.name || 'laporan-kp.docx'}
            </p>
          </div>
          <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[10px] font-bold text-[#0038BC] shrink-0">
            {docSettings.templateFormKp ? 'Kustom' : 'Default'}
          </span>
        </div>

        <div className="rounded-xl bg-[#EEEEEE]/70 p-3 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="font-bold text-[#0038BC]">Template Kuesioner KP</p>
            <p className="text-[11px] text-slate-600 truncate mt-0.5">
              {docSettings.templateKuesioner?.name || 'kuesioner-kp.docx'}
            </p>
          </div>
          <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[10px] font-bold text-[#0038BC] shrink-0">
            {docSettings.templateKuesioner ? 'Kustom' : 'Default'}
          </span>
        </div>
      </div>
    </DsSectionCard>
  );

  return (
    <div className="rounded-3xl overflow-hidden border border-slate-200 bg-[#EEEEEE]/70 shadow-lg grid grid-cols-1 lg:grid-cols-12">
      <div className="lg:col-span-8 bg-white p-4 sm:p-6 space-y-5 border-b lg:border-b-0 lg:border-r border-slate-200">
        <section className="rounded-2xl bg-[#0038BC] p-4 sm:p-5 text-white space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">
                Halo, {greetingName}!
              </h2>
              <p className="text-xs text-blue-100">{summarySubtitle}</p>
            </div>
            <Link
              to="/app/rekap-kp"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#0038BC]/20 bg-white text-[#0038BC] hover:bg-[#0038BC]/10 px-3.5 py-2 text-xs font-bold shrink-0"
            >
              <span>Rekap KP</span>
              <ArrowRight className="w-4 h-4 text-[#EF8F00]" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {kpis.map(({ label, count, Icon }) => (
              <div
                key={label}
                className="rounded-xl bg-white/10 border border-white/15 px-3 py-2.5 flex items-center justify-between gap-2"
              >
                <div>
                  <p className="text-[11px] text-blue-100">{label}</p>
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
              ['tpl', 'Template'],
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
            {all.length === 0 && (
              <div className="rounded-2xl border border-slate-200 bg-[#EEEEEE]/50 px-4 py-3 text-xs text-slate-600">
                Belum ada data pendaftaran KP dari server.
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
            {announcementsSection}
            {templatesSection}
          </>
        )}

        {tab === 'ann' && announcementsSection}
        {tab === 'tpl' && templatesSection}
      </div>

      <aside className="lg:col-span-4 p-4 sm:p-5 space-y-4 bg-[#EEEEEE]/70">
        <DsSectionCard className="p-4 space-y-3 border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#0038BC]">
              Antrean Staff
            </span>
            <span className="text-xs font-extrabold text-[#EF8F00] tabular-nums">
              {totalPendingQueue}
            </span>
          </div>

          <div className="space-y-2.5 text-xs">
            {queueSegments.map((seg) => (
              <div key={seg.key} className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-slate-700">
                    <span className={`h-2 w-2 rounded-full shrink-0 ${seg.dotCls}`} />
                    <span>{seg.label}</span>
                  </span>
                  <span className="font-bold text-slate-900 tabular-nums">{seg.count}</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${seg.barCls}`}
                    style={{ width: `${seg.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </DsSectionCard>

        <DsSectionCard className="p-4 space-y-2.5 border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] inline-flex items-center gap-1.5">
              <CalendarClock className="w-4 h-4 text-[#EF8F00]" />
              Periode Aktif
            </h3>
            <Link
              to="/app/pengaturan-kp/periode"
              className="text-xs font-semibold text-[#0038BC] hover:underline"
            >
              Ubah
            </Link>
          </div>
          <div className="rounded-xl bg-[#EEEEEE]/70 p-2.5 text-xs">
            <p className="font-bold text-[#EF8F00]">Batas Waktu Bimbingan KP</p>
            <p className="font-semibold text-slate-900 mt-0.5">
              {formatRentangTanggalIndo(
                docSettings.tanggalMulaiBimbingan,
                docSettings.tanggalSelesaiBimbingan,
              )}
            </p>
          </div>
        </DsSectionCard>

        <MiniCalendarCard />
      </aside>
    </div>
  );
}
