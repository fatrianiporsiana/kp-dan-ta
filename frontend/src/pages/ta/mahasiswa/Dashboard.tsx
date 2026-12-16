import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Award,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  FileText,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../../../Auth';
import { DsGreetingBanner, DsSectionCard } from '../../../components/DesignSystem';
import {
  Alert,
  LABELS,
  LoadError,
  LoadingCard,
  StatusBadge,
  TA_STAGES,
  computeStage,
  fmtDate,
  taPath,
  useSnapshot,
} from './shared';

const DAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function CalCard() {
  const today = new Date();
  const [cur, setCur] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [picked, setPicked] = useState(today.getDate());

  const y = cur.getFullYear();
  const m = cur.getMonth();
  const offset = (new Date(y, m, 1).getDay() + 6) % 7;
  const totalDays = new Date(y, m + 1, 0).getDate();
  const cells = [
    ...Array<null>(offset).fill(null),
    ...Array.from({ length: totalDays }, (_, i) => i + 1),
  ];

  return (
    <DsSectionCard className="p-4">
      <div className="flex items-center justify-between mb-3">
        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1d399c]">
          <CalendarDays className="w-4 h-4 text-[#e07016]" />
          {cur.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' })}
        </span>
        <div className="flex gap-1">
          <button
            type="button"
            aria-label="Bulan lalu"
            onClick={() => setCur(new Date(y, m - 1, 1))}
            className="p-1 rounded-lg hover:bg-blue-50 text-slate-500 hover:text-[#1d399c] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Bulan depan"
            onClick={() => setCur(new Date(y, m + 1, 1))}
            className="p-1 rounded-lg hover:bg-blue-50 text-slate-500 hover:text-[#1d399c] cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-slate-400 mb-1.5">
        {DAYS.map((dayName) => (
          <span key={dayName} className="truncate">
            {dayName}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs">
        {cells.map((day, idx) =>
          !day ? (
            <span key={`e-${y}-${m}-${idx}`} className="py-1.5" />
          ) : (
            <button
              key={`${y}-${m}-${day}`}
              type="button"
              onClick={() => setPicked(day)}
              className={`py-1.5 rounded-lg transition cursor-pointer ${
                day === picked
                  ? 'bg-[#e07016] text-white font-bold'
                  : day === today.getDate() && m === today.getMonth() && y === today.getFullYear()
                  ? 'bg-[#1d399c] text-white font-bold'
                  : 'text-slate-700 hover:bg-blue-50 hover:text-[#1d399c]'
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
  const { data, loading, error, reload } = useSnapshot();
  const [tab, setTab] = useState<'all' | 'ann'>('all');

  if (loading) {
    return <LoadingCard text="Memuat ringkasan Tugas Akhir…" />;
  }

  if (error || !data) {
    return <LoadError message={error ?? 'Data kosong.'} onRetry={reload} />;
  }

  const reg = data.registration;
  const started = Boolean(reg);
  const blocked = reg?.status === 'REJECTED';
  const cur = computeStage(data);
  const stages = TA_STAGES;
  const total = stages.length;
  const currentStepNum = started ? Math.min(cur + 1, total) : 0;
  const pct = Math.round((currentStepNum / total) * 100);
  const colWidthPct = 100 / stages.length;

  const menus = [
    { to: taPath('status-pendaftaran'), title: 'Status Pendaftaran', Icon: FileCheck2 },
    { to: taPath('perpanjangan'), title: 'Perpanjangan', Icon: CalendarPlus },
    { to: taPath('pengajuan-sidang'), title: 'Pengajuan Sidang', Icon: CalendarClock },
    { to: taPath('status-sidang'), title: 'Status Sidang', Icon: FileText },
    { to: taPath('penyelesaian'), title: 'Penyelesaian', Icon: CheckCircle2 },
    ...(data.grade ? [{ to: taPath('nilai'), title: 'Nilai', Icon: Award }] : []),
  ];

  const annSection = (
    <DsSectionCard className="p-4 space-y-2.5">
      <h3 className="text-sm font-bold text-[#1d399c]">Pengumuman</h3>
      {data.announcements.length === 0 ? (
        <p className="text-xs text-slate-500">Belum ada pengumuman terbaru.</p>
      ) : (
        data.announcements.map((a) => (
          <div key={a.id} className="rounded-xl bg-[#1d399c] text-white p-3.5 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold">{a.title}</p>
              <span className="text-[10px] text-blue-200 shrink-0">{fmtDate(a.at)}</span>
            </div>
            <p className="text-[11px] text-blue-100">{a.body}</p>
          </div>
        ))
      )}
    </DsSectionCard>
  );

  return (
    <div className="rounded-3xl overflow-hidden border border-slate-200 bg-slate-50 shadow-lg grid grid-cols-1 lg:grid-cols-12">
      <div className="lg:col-span-8 bg-white p-4 sm:p-6 space-y-5 border-b lg:border-b-0 lg:border-r border-slate-200">
        <DsGreetingBanner
          name={user?.name || data.profile.name || 'Mahasiswa'}
          eyebrow={`${user?.nim || data.profile.npm || '-'} • ${
            reg ? LABELS.registration[reg.status] : 'Belum dimulai'
          }`}
          subtitle={
            reg?.title
              ? reg.title
              : 'Pantau tahapan Tugas Akhir Anda dari pendaftaran hingga penyelesaian.'
          }
          rightAction={
            <Link
              to={taPath('pendaftaran')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white text-[#1d399c] hover:bg-orange-50 px-3.5 py-2 text-xs font-bold shrink-0 w-fit"
            >
              <span>Pendaftaran</span>
              <ArrowRight className="w-4 h-4 text-[#e07016]" />
            </Link>
          }
        />

        <DsSectionCard className="p-4">
          <div className="flex justify-between items-center text-sm mb-4">
            <h3 className="font-bold text-[#1d399c] inline-flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[#e07016]" />
              Progres Tugas Akhir
            </h3>
            <span className="text-xs text-slate-500">
              Tahap {currentStepNum} / {total}
            </span>
          </div>

          <div className="relative">
            {stages.length > 1 && (
              <div
                aria-hidden="true"
                style={{
                  top: '18px',
                  left: `${colWidthPct / 2}%`,
                  right: `${colWidthPct / 2}%`,
                }}
                className="absolute z-0 h-0.5 bg-slate-200 pointer-events-none"
              />
            )}
            <ol className="relative z-10 flex items-start">
              {stages.map((s, i) => {
                const done = i < cur;
                const act = i === cur && started;
                const errStage = act && blocked;
                const dot = done
                  ? 'bg-emerald-600 text-white'
                  : errStage
                  ? 'bg-red-600 text-white ring-4 ring-red-100'
                  : act
                  ? 'bg-[#e07016] text-white ring-4 ring-orange-100'
                  : 'bg-slate-200 text-slate-600';

                return (
                  <li key={s} className="flex-1 text-center px-1">
                    <div
                      className={`mx-auto w-9 h-9 rounded-full grid place-items-center text-sm font-bold ${dot}`}
                    >
                      {done ? (
                        <Check className="w-5 h-5" />
                      ) : errStage ? (
                        <AlertCircle className="w-5 h-5" />
                      ) : (
                        i + 1
                      )}
                    </div>
                    <p className="mt-2 text-xs font-semibold text-slate-800">{s}</p>
                  </li>
                );
              })}
            </ol>
          </div>
        </DsSectionCard>

        <div className="flex gap-2">
          {(
            [
              ['all', 'Ringkasan'],
              ['ann', 'Pengumuman'],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                tab === k
                  ? 'bg-[#e07016] text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-blue-50 hover:text-[#1d399c] active:bg-blue-100'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {tab === 'all' && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {menus.map(({ to, title, Icon }) => (
                <Link
                  key={to}
                  to={to}
                  className="group flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50/40 active:bg-blue-100/60 p-3.5 transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="rounded-xl bg-orange-50 text-[#e07016] group-hover:bg-[#1d399c] group-hover:text-white p-2 transition-colors shrink-0">
                      <Icon className="w-4 h-4" />
                    </span>
                    <p className="text-xs font-bold text-[#1d399c] truncate">{title}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#e07016] group-hover:text-[#1d399c] shrink-0" />
                </Link>
              ))}
            </div>
            {annSection}
          </>
        )}

        {tab === 'ann' && annSection}
        {reg?.staffNote && (
          <Alert tone={blocked ? 'danger' : 'info'}>{reg.staffNote}</Alert>
        )}
      </div>

      <aside className="lg:col-span-4 p-4 sm:p-5 space-y-4 bg-slate-50/90">
        <DsSectionCard className="p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#1d399c]">
              Status TA
            </span>
            {reg ? (
              <StatusBadge status={reg.status} labels={LABELS.registration} />
            ) : (
              <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                Belum dimulai
              </span>
            )}
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-semibold text-slate-600">
              <span>Progres</span>
              <span className="text-[#e07016] font-bold">{pct}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#e07016] transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </DsSectionCard>

        <DsSectionCard className="p-4 space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#1d399c]">
            Dosen Pembimbing
          </h3>
          <div className="rounded-xl bg-slate-50 p-2.5 text-xs">
            <p className="font-bold text-[#e07016]">Pembimbing Utama</p>
            <p className="font-semibold text-slate-900 mt-0.5">
              {reg?.mainSupervisor?.name || '-'}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-2.5 text-xs space-y-1">
            <p className="font-bold text-[#e07016]">Co-Pembimbing</p>
            <p className="font-semibold text-slate-900">
              {reg?.coSupervisor?.name || '-'}
            </p>
            {reg?.title && (
              <p className="text-slate-500 inline-flex items-center gap-1">
                <FileText className="w-3.5 h-3.5 text-[#1d399c] shrink-0" />
                <span className="truncate">{reg.title}</span>
              </p>
            )}
          </div>
        </DsSectionCard>

        <CalCard />
      </aside>
    </div>
  );
}
