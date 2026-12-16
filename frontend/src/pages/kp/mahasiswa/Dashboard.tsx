import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  TrendingUp,
  Building2,
  AlertCircle,
  ArrowRight,
  FileText,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  ClipboardList,
  CalendarPlus,
  CheckCircle2,
  Award,
} from 'lucide-react';
import { useAuth } from '../../../Auth';
import { Badge, Alert } from '../../../components/ui';
import { DsSectionCard, DsGreetingBanner } from '../../../components/DesignSystem';
import { Status } from '../../../types';
import { isKpRekognisi } from './api';
import {
  TemplateKP,
  KP_STAGES,
  computeStage,
  canShowGradeMenu,
  useSnapshot,
  kpPath,
  getBatasWaktuKp,
  LoadingCard,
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
    <DsSectionCard className="p-4 border border-slate-200 bg-white">
      <div className="flex items-center justify-between mb-3">
        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0038BC]">
          <CalendarDays className="w-4 h-4 text-[#EF8F00]" />
          {cur.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' })}
        </span>
        <div className="flex gap-1">
          <button
            type="button"
            aria-label="Bulan lalu"
            onClick={() => setCur(new Date(y, m - 1, 1))}
            className="p-1 rounded-lg hover:bg-[#0038BC]/10 text-slate-500 hover:text-[#0038BC] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Bulan depan"
            onClick={() => setCur(new Date(y, m + 1, 1))}
            className="p-1 rounded-lg hover:bg-[#0038BC]/10 text-slate-500 hover:text-[#0038BC] cursor-pointer"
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
                  ? 'bg-[#EF8F00] text-white font-bold'
                  : day === today.getDate() && m === today.getMonth() && y === today.getFullYear()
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

export function Dashboard() {
  const { user } = useAuth();
  const { data, loading } = useSnapshot();
  const [tab, setTab] = useState<'all' | 'ann' | 'tpl'>('all');
  const [batasWaktuKp, setBatasWaktuKp] = useState(() => getBatasWaktuKp());

  useEffect(() => {
    const syncDeadline = () => setBatasWaktuKp(getBatasWaktuKp());
    window.addEventListener('kp-doc-settings-updated', syncDeadline);
    return () => window.removeEventListener('kp-doc-settings-updated', syncDeadline);
  }, []);

  if (loading || !data) {
    return <LoadingCard />;
  }

  const d = data.regData || {};
  const raw = String(data.regStatus || '').trim().toUpperCase();
  const started = Boolean(raw) && raw !== 'NONE';
  const blocked = raw === 'REJECTED';
  const isApproved = raw === 'APPROVED' || raw === 'COMPLETED';
  const nim = user?.nim || data.nim;

  const hasExtension = Boolean(data.extStatus && String(data.extStatus).trim().toUpperCase() !== 'NONE');

  const rawStages = KP_STAGES;
  const rawCur = computeStage(data);
  const extIdx = rawStages.findIndex((st) => st.toLowerCase().includes('perpanjangan'));

  const stages =
    !hasExtension && extIdx !== -1
      ? rawStages.filter((_, idx) => idx !== extIdx)
      : rawStages;

  const cur =
    !hasExtension && extIdx !== -1 && rawCur > extIdx
      ? Math.max(0, rawCur - 1)
      : rawCur;

  const total = stages.length;
  const currentStepNum = started ? Math.min(cur + 1, total) : 0;
  const pct = Math.round((currentStepNum / total) * 100);

  const companyName = isApproved ? data.company || d.company || '-' : '-';
  const supervisorName = isApproved ? data.fieldSupervisor || d.fieldSupervisor || '-' : '-';

  const showGrade = canShowGradeMenu(data);
  const showLogbook = isKpRekognisi(data.regData, data.regStatus, nim);

  const menus = [
    { to: kpPath('pendaftaran'), title: 'Pendaftaran', Icon: ClipboardList },
    ...(showLogbook ? [{ to: kpPath('logbook'), title: 'Logbook', Icon: BookOpen }] : []),
    { to: kpPath('perpanjangan'), title: 'Perpanjangan', Icon: CalendarPlus },
    { to: kpPath('penyelesaian'), title: 'Penyelesaian', Icon: CheckCircle2 },
    { to: kpPath('nilai'), title: 'Nilai', Icon: Award, ready: showGrade },
  ];

  const annSection = (
    <DsSectionCard className="p-4 space-y-2.5 border border-slate-200 bg-white">
      <h3 className="text-sm font-bold text-[#0038BC]">Pengumuman</h3>
      <div className="rounded-xl bg-[#0038BC] text-white p-3.5 space-y-1">
        <p className="text-xs font-bold">Batas Waktu Bimbingan KP</p>
        <p className="text-[11px] text-blue-100">{batasWaktuKp}</p>
      </div>
      {data.announcements.length === 0 ? (
        <p className="text-xs text-slate-500">Belum ada pengumuman terbaru.</p>
      ) : (
        data.announcements.map((a) => (
          <div key={a.id} className="rounded-xl bg-[#0038BC] text-white p-3.5 space-y-1">
            <p className="text-xs font-bold">{a.title}</p>
            <p className="text-[11px] text-blue-100">{a.body}</p>
          </div>
        ))
      )}
    </DsSectionCard>
  );

  const colWidthPct = 100 / stages.length;

  return (
    <div className="rounded-3xl overflow-hidden border border-slate-200 bg-[#EEEEEE]/70 shadow-lg grid grid-cols-1 lg:grid-cols-12">
      <div className="lg:col-span-8 bg-white p-4 sm:p-6 space-y-5 border-b lg:border-b-0 lg:border-r border-slate-200">
        <DsGreetingBanner
          name={user?.name || data.name}
          eyebrow=""
          subtitle={nim ? `NPM: ${nim}` : undefined}
          rightAction={
            <Link
              to={kpPath('pendaftaran')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#0038BC]/20 bg-white text-[#0038BC] hover:bg-[#0038BC]/10 px-3.5 py-2 text-xs font-bold shrink-0 w-fit"
            >
              <span>Pendaftaran</span>
              <ArrowRight className="w-4 h-4 text-[#EF8F00]" />
            </Link>
          }
        />

        <DsSectionCard className="p-4 border border-slate-200 bg-white">
          <div className="flex justify-between items-center text-sm mb-4">
            <h3 className="font-bold text-[#0038BC] inline-flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[#EF8F00]" />
              Progres Kerja Praktek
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
                  ? 'bg-[#EF8F00] text-white ring-4 ring-[#EF8F00]/20'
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
              ['tpl', 'Template'],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                tab === k
                  ? 'bg-[#0038BC] text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-[#0038BC]/10 hover:text-[#0038BC] active:bg-[#0038BC]/15'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {tab === 'all' && (
          <>
            <div
              className={`grid gap-3 ${
                menus.length >= 3 ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2'
              }`}
            >
              {menus.map(({ to, title, Icon }) => (
                <Link
                  key={to}
                  to={to}
                  className="group flex items-center justify-between gap-2 rounded-2xl border border-[#EF8F00]/35 bg-[#EF8F00]/10 hover:border-[#0038BC] hover:bg-[#0038BC]/10 active:bg-[#0038BC]/15 p-3.5 transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="rounded-xl bg-[#EF8F00] text-white group-hover:bg-[#0038BC] group-hover:text-white p-2 transition-colors shrink-0">
                      <Icon className="w-4 h-4" />
                    </span>
                    <p className="text-xs font-bold text-[#0038BC] wrap-break-word">{title}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#EF8F00] group-hover:text-[#0038BC] shrink-0" />
                </Link>
              ))}
            </div>
            {annSection}
          </>
        )}

        {tab === 'ann' && annSection}
        {(tab === 'all' || tab === 'tpl') && isApproved && <TemplateKP />}
        {data.regNote && <Alert t={blocked ? 'error' : 'info'}>{data.regNote}</Alert>}
      </div>

      <aside className="lg:col-span-4 p-4 sm:p-5 space-y-4 bg-[#EEEEEE]/70">
        <DsSectionCard className="p-4 space-y-2.5 border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#0038BC]">
              Status KP
            </span>
            <Badge s={(started ? data.regStatus : 'NONE') as Status} />
          </div>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-semibold text-slate-600">
              <span>Progres</span>
              <span className="text-[#EF8F00] font-bold">{pct}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#EF8F00] transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </DsSectionCard>

        <DsSectionCard className="p-4 space-y-2.5 border border-slate-200 bg-white">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC]">
            Pembimbing &amp; Instansi
          </h3>
          <div className="rounded-xl bg-[#EEEEEE]/70 p-2.5 text-xs">
            <p className="font-bold text-[#EF8F00]">Dosen Pembimbing</p>
            <p className="font-semibold text-slate-900 mt-0.5 wrap-break-word">
              {isApproved ? d.dosen || '-' : '-'}
            </p>
          </div>
          <div className="rounded-xl bg-[#EEEEEE]/70 p-2.5 text-xs space-y-1">
            <p className="font-bold text-[#EF8F00]">Pembimbing Lapangan</p>
            <p className="font-semibold text-slate-900 wrap-break-word">{supervisorName}</p>
            {isApproved && (
              <>
                <p className="text-slate-500 flex items-start gap-1 wrap-break-word">
                  <Building2 className="w-3.5 h-3.5 text-[#0038BC] shrink-0 mt-0.5" />
                  <span>{companyName}</span>
                </p>
                {d.judul && (
                  <p className="text-slate-500 flex items-start gap-1 wrap-break-word">
                    <FileText className="w-3.5 h-3.5 text-[#0038BC] shrink-0 mt-0.5" />
                    <span>{d.judul}</span>
                  </p>
                )}
              </>
            )}
          </div>
        </DsSectionCard>

        <CalCard />
      </aside>
    </div>
  );
}