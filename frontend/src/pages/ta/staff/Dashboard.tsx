import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  FilePlus2,
  FileText,
  Megaphone,
  Users,
} from 'lucide-react';
import { Badge } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import { useAuth } from '../../../Auth';
import {
  TA_ANNOUNCEMENTS_UPDATED_EVENT,
  TA_DOC_SETTINGS_UPDATED_EVENT,
  formatRentangTanggalIndo,
  formatTanggalIndo,
  getTaCompletionStage,
} from './api';
import {
  COMPLETION_STAGE_LABELS,
  LoadError,
  StaffLoadingCard,
  taStaffPath,
  useSnapshot,
} from './shared';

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
    <DsSectionCard className="p-4 sm:p-5">
      <div className="flex items-center justify-between mb-3.5">
        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1d399c]">
          <CalendarDays className="w-4 h-4 text-[#e07016]" />
          {cursor.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Bulan sebelumnya"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-[#1d399c] active:bg-blue-100/60 transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Bulan berikutnya"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-blue-50 hover:text-[#1d399c] active:bg-blue-100/60 transition cursor-pointer"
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
                  ? 'bg-[#e07016] text-white font-bold shadow-xs'
                  : isPicked
                  ? 'bg-blue-100 text-[#1d399c] font-bold'
                  : 'text-slate-700 hover:bg-blue-50 hover:text-[#1d399c] active:bg-blue-100/60'
              }`}
            >
              {day}
            </button>
          );
        })}
      </div>
    </DsSectionCard>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const nav = useNavigate();
  const { data, loading, error, reload } = useSnapshot();

  useEffect(() => {
    const handleSync = () => {
      void reload();
    };
    window.addEventListener(TA_DOC_SETTINGS_UPDATED_EVENT, handleSync);
    window.addEventListener(TA_ANNOUNCEMENTS_UPDATED_EVENT, handleSync);
    return () => {
      window.removeEventListener(TA_DOC_SETTINGS_UPDATED_EVENT, handleSync);
      window.removeEventListener(TA_ANNOUNCEMENTS_UPDATED_EVENT, handleSync);
    };
  }, [reload]);

  if (loading) {
    return <StaffLoadingCard />;
  }

  if (error || !data) {
    return <LoadError message={error || 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  const all = data.students;
  const registeredCount = all.filter((s) => s.regStatus && s.regStatus !== 'NONE').length;
  const defenseCount = all.filter(
    (s) => s.defenseStatus && s.defenseStatus !== 'NONE',
  ).length;
  const extensionCount = all.filter((s) => s.extStatus && s.extStatus !== 'NONE').length;
  const completionCount = all.filter((s) => getTaCompletionStage(s) !== 'NONE').length;

  const completionQueue = all.filter((s) => {
    const stage = getTaCompletionStage(s);
    return (
      stage === 'STAGE_1_PENDING' ||
      stage === 'WAITING_STAGE_2' ||
      stage === 'STAGE_2_PENDING'
    );
  });

  const totalPendingQueue =
    data.stats.pendingRegistration +
    data.stats.pendingDefense +
    data.stats.pendingExtension +
    data.stats.pendingCompletion;

  const kpis = [
    {
      label: 'Mendaftar',
      count: registeredCount,
      Icon: Users,
      needsAttention: data.stats.pendingRegistration > 0,
    },
    {
      label: 'Sidang TA',
      count: defenseCount,
      Icon: FileCheck2,
      needsAttention: data.stats.pendingDefense > 0,
    },
    {
      label: 'Perpanjangan',
      count: extensionCount,
      Icon: CalendarPlus,
      needsAttention: data.stats.pendingExtension > 0,
    },
    {
      label: 'Penyelesaian',
      count: completionCount,
      Icon: CheckCircle2,
      needsAttention: data.stats.pendingCompletion > 0,
    },
  ];

  const shortcuts = [
    {
      to: taStaffPath('verifikasi'),
      label: 'Pendaftaran',
      desc: 'Verifikasi pendaftaran TA',
      pending: data.stats.pendingRegistration,
      Icon: FilePlus2,
    },
    {
      to: taStaffPath('verifikasi-sidang'),
      label: 'Sidang',
      desc: 'Verifikasi berkas sidang TA',
      pending: data.stats.pendingDefense,
      Icon: FileCheck2,
    },
    {
      to: taStaffPath('jadwal-sidang'),
      label: 'Jadwal Sidang',
      desc: 'Plot penguji & jadwal sidang',
      pending: all.filter((s) => s.defenseStatus === 'APPROVED' && !s.schedule).length,
      Icon: CalendarClock,
    },
    {
      to: taStaffPath('perpanjangan-ta'),
      label: 'Perpanjangan',
      desc: 'Kelola perpanjangan TA',
      pending: data.stats.pendingExtension,
      Icon: CalendarPlus,
    },
    {
      to: taStaffPath('penyelesaian-ta'),
      label: 'Penyelesaian',
      desc: 'Verifikasi penyelesaian TA',
      pending: data.stats.pendingCompletion,
      Icon: CheckCircle2,
    },
  ];

  const greetingName = user?.name || data.staff?.name || 'Staff';
  const docSettings = data.documentSettings;
  const announcements = data.announcements.slice(0, 3);

  const summarySubtitle =
    totalPendingQueue > 0
      ? `Terdapat ${totalPendingQueue} pengajuan menunggu verifikasi (${data.stats.pendingRegistration} pendaftaran, ${data.stats.pendingDefense} sidang, ${data.stats.pendingExtension} perpanjangan, ${data.stats.pendingCompletion} penyelesaian).`
      : 'Semua antrean pendaftaran, sidang, perpanjangan, dan penyelesaian TA saat ini telah tertangani.';

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 sm:p-6 shadow-sm">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Kolom Utama (Kiri) */}
        <div className="lg:col-span-8 space-y-5 min-w-0">
          {/* Hero Banner Biru + 4 KPI Pasif */}
          <section className="rounded-2xl bg-[#25489e] p-5 sm:p-6 text-white space-y-5">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-blue-100/90">
                Ringkasan Operasional Tugas Akhir
              </p>
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">
                Halo, {greetingName}!
              </h2>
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
                          ? 'bg-orange-400/20 text-orange-200'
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
          <DsSectionCard className="p-4 sm:p-5 space-y-3.5 shadow-sm">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <h3 className="font-bold text-[#1d399c] text-sm">Pintasan Menu</h3>
              <Link
                to={taStaffPath('rekap-ta')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 hover:underline"
              >
                <span>Rekap Proses TA</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {shortcuts.map(({ to, label, desc, pending, Icon }) => (
                <button
                  key={to}
                  type="button"
                  onClick={() => nav(to)}
                  className="group rounded-2xl border border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50/40 active:bg-blue-100/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 p-4 text-left transition cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-xl bg-blue-50 text-[#1d399c] group-hover:bg-[#1d399c] group-hover:text-white p-2.5 transition-colors">
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="flex items-center gap-1.5">
                      {pending > 0 && (
                        <span className="rounded-full bg-orange-50 border border-orange-200 px-2 py-0.5 text-[11px] font-bold text-[#c66010]">
                          {pending}
                        </span>
                      )}
                      <ChevronRight className="w-4 h-4 text-blue-600 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </div>
                  <p className="mt-3 text-xs font-bold text-[#1d399c]">{label}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{desc}</p>
                </button>
              ))}
            </div>
          </DsSectionCard>

          {/* Pengumuman TA & Template TA Aktif */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            <DsSectionCard className="p-4 sm:p-5 space-y-3.5 shadow-sm">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <h3 className="font-bold text-[#1d399c] text-sm inline-flex items-center gap-1.5">
                  <Megaphone className="w-4 h-4 text-[#e07016]" />
                  Pengumuman TA
                </h3>
                <Link
                  to={taStaffPath('pengaturan-ta/pengumuman')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 hover:underline"
                >
                  <span>Kelola</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {announcements.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Belum ada pengumuman aktif untuk mahasiswa TA.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {announcements.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <p className="text-xs font-bold text-[#1d399c] leading-snug break-words">
                          {item.title}
                        </p>
                        <span className="text-[10px] text-slate-400 shrink-0 pt-0.5">
                          {formatTanggalIndo(item.at)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">
                        {item.body}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </DsSectionCard>

            <DsSectionCard className="p-4 sm:p-5 space-y-3.5 shadow-sm">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                <h3 className="font-bold text-[#1d399c] text-sm inline-flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-[#e07016]" />
                  Template TA Aktif
                </h3>
                <Link
                  to={taStaffPath('pengaturan-ta/template')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-800 hover:underline"
                >
                  <span>Atur</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-700">Template Form TA Skripsi</p>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {docSettings.templateFormTa?.name || 'Form TA Skripsi.docx'}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                      docSettings.templateFormTa
                        ? 'bg-blue-50 text-[#1d399c] border border-blue-200'
                        : 'bg-slate-100 text-slate-600 border border-slate-200'
                    }`}
                  >
                    {docSettings.templateFormTa ? 'Kustom' : 'Default'}
                  </span>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-700">Template Form Jurnal Mandiri</p>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {docSettings.templateFormJurnal?.name || 'Form Jurnal Mandiri.docx'}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                      docSettings.templateFormJurnal
                        ? 'bg-blue-50 text-[#1d399c] border border-blue-200'
                        : 'bg-slate-100 text-slate-600 border border-slate-200'
                    }`}
                  >
                    {docSettings.templateFormJurnal ? 'Kustom' : 'Default'}
                  </span>
                </div>
              </div>
            </DsSectionCard>
          </div>

          {/* Antrean Penyelesaian Terbaru */}
          <DsSectionCard className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-[#1d399c] text-sm">
                Pengajuan Penyelesaian Masuk ({completionQueue.length})
              </h3>
              <button
                type="button"
                onClick={() => nav(taStaffPath('penyelesaian-ta'))}
                className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:text-blue-800 active:text-blue-900 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 rounded cursor-pointer"
              >
                <span>Buka Menu Penyelesaian</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {completionQueue.length === 0 ? (
              <p className="text-xs text-slate-500">
                Belum ada mahasiswa yang mengajukan penyelesaian TA.
              </p>
            ) : (
              <div className="space-y-2">
                {completionQueue.slice(0, 4).map((s) => {
                  const stage = getTaCompletionStage(s);
                  const badgeStatus = s.c2Status || s.c1Status || 'PENDING';
                  return (
                    <div
                      key={s.nim}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">
                          {s.name}{' '}
                          <span className="font-mono font-normal text-slate-500">({s.nim})</span>
                        </p>
                        <p className="text-slate-500 truncate">
                          {s.track} • {COMPLETION_STAGE_LABELS[stage]}
                        </p>
                      </div>
                      <Badge s={badgeStatus} />
                    </div>
                  );
                })}
              </div>
            )}
          </DsSectionCard>
        </div>

        {/* Panel Samping (Kanan) */}
        <aside className="lg:col-span-4 rounded-2xl border border-slate-200/90 bg-slate-100/60 p-4 space-y-4">
          <DsSectionCard className="p-4 sm:p-5 space-y-3 shadow-sm">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#1d399c] inline-flex items-center gap-1.5">
                <CalendarClock className="w-4 h-4 text-[#e07016]" />
                Periode Aktif
              </h3>
              <Link
                to={taStaffPath('pengaturan-ta/periode')}
                className="text-xs font-semibold text-blue-700 hover:text-blue-800 hover:underline"
              >
                Ubah
              </Link>
            </div>

            <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-3.5 space-y-1">
              <p className="text-[11px] font-semibold text-slate-500">
                Batas Waktu Bimbingan TA
              </p>
              <p className="text-xs sm:text-sm font-bold text-[#1d399c] leading-snug">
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
    </div>
  );
}
