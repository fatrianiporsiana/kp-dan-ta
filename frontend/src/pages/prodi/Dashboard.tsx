import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Clock,
  UserCheck,
} from 'lucide-react';
import {
  Card,
  LoadError,
  Page,
  PageLoader,
  prodiPath,
  useSnapshot,
} from './shared';

export default function Dashboard() {
  const { data, loading, error, reload } = useSnapshot();

  if (loading) return <PageLoader />;
  if (error || !data) {
    return (
      <Page>
        <LoadError message={error ?? 'Data kosong.'} onRetry={reload} />
      </Page>
    );
  }

  const { stats, user, pendingKpAcc } = data;
  const roleLabel = user.isKaprodi ? 'Ketua Program Studi' : 'Sekretaris Program Studi';

  const kpis = [
    {
      label: 'Total KP',
      value: stats.totalKP,
      icon: Briefcase,
      to: prodiPath('rekap-kp'),
      tone: 'blue',
    },
    {
      label: 'KP Selesai',
      value: stats.kpSelesai,
      icon: CheckCircle2,
      to: prodiPath('rekap-kp'),
      tone: 'green',
    },
    {
      label: 'KP Berjalan',
      value: stats.kpBerjalan,
      icon: Clock,
      to: prodiPath('rekap-kp'),
      tone: 'blue',
    },
    {
      label: 'Menunggu ACC Dosen',
      value: stats.menungguAcc,
      icon: UserCheck,
      to: prodiPath('penetapan-dosen'),
      tone: 'orange',
    },
  ];

  const toneCls: Record<string, string> = {
    blue: 'bg-blue-50 text-[#1d399c] ring-blue-100',
    orange: 'bg-orange-50 text-[#e07016] ring-orange-100',
    green: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
  };

  const kpProgress =
    stats.totalKP > 0 ? Math.round((stats.kpSelesai / stats.totalKP) * 100) : 0;

  return (
    <Page>
      <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 sm:p-6 shadow-sm space-y-5">
        {/* Hero Banner Biru */}
        <section className="rounded-2xl bg-[#25489e] p-5 sm:p-6 text-white space-y-1.5">
          <p className="text-xs font-semibold text-blue-100/90">{roleLabel}</p>
          <h1 className="text-lg sm:text-xl font-extrabold tracking-tight">
            Halo, {user.name}!
          </h1>
          <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
            Ringkasan progres Kerja Praktek dan antrean plotting pembimbing Program Studi Informatika.
          </p>
        </section>

        {/* ─── 4 KPI KP ─── */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpis.map((c) => {
            const Icon = c.icon;
            return (
              <Link
                key={c.label}
                to={c.to}
                className="group rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm transition hover:border-blue-400 hover:bg-blue-50/40 active:bg-blue-100/50"
              >
                <div className="flex items-start justify-between">
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 ring-inset ${toneCls[c.tone]}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-600" />
                </div>
                <p className="mt-3 text-2xl sm:text-3xl font-extrabold text-[#1d399c] tabular-nums">
                  {c.value}
                </p>
                <p className="mt-0.5 text-xs sm:text-sm font-medium text-slate-600">{c.label}</p>
              </Link>
            );
          })}
        </div>

        {/* ─── Ringkasan Antrean Plotting Pembimbing ─── */}
        <Card
          title="Antrean Plotting Pembimbing"
          aside={
            <Link
              to={prodiPath('penetapan-dosen')}
              className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:text-blue-800 hover:underline"
            >
              <span>Kelola Plotting ({pendingKpAcc.length})</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        >
          {pendingKpAcc.length === 0 ? (
            <p className="text-xs sm:text-sm text-slate-500">
              Semua pengajuan pendaftaran KP sudah memiliki dosen pembimbing yang ditetapkan.
            </p>
          ) : (
            <div className="space-y-2.5">
              {pendingKpAcc.slice(0, 3).map((item) => (
                <div
                  key={item.nim}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">
                      {item.name}{' '}
                      <span className="font-mono font-normal text-slate-500">({item.nim})</span>
                    </p>
                    <p className="text-slate-600 truncate">
                      {item.company} • Usulan: {item.proposedDosen || '-'}
                    </p>
                  </div>
                  <span className="rounded-full bg-orange-50 border border-orange-200 px-2.5 py-0.5 text-[11px] font-bold text-[#c66010] shrink-0">
                    Menunggu ACC
                  </span>
                </div>
              ))}

              <div className="pt-1 flex justify-end">
                <Link
                  to={prodiPath('penetapan-dosen')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1d399c] hover:bg-blue-800 active:bg-blue-900 px-4 py-2 text-xs font-bold text-white transition"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>Buka Plotting Pembimbing</span>
                </Link>
              </div>
            </div>
          )}
        </Card>

        {/* ─── Progres KP & Akses Cepat ─── */}
        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="Progres Kerja Praktek">
            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-slate-600">
                  <Clock className="h-4 w-4 text-[#1d399c]" /> KP Berjalan
                </span>
                <b className="text-[#1d399c] tabular-nums">{stats.kpBerjalan}</b>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 text-slate-600">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" /> KP Selesai
                </span>
                <b className="text-emerald-700 tabular-nums">{stats.kpSelesai}</b>
              </div>
              <div className="pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between text-xs text-slate-600 mb-1.5">
                  <span>Persentase selesai</span>
                  <b className="text-[#1d399c]">{kpProgress}%</b>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-[#1d399c] transition-all"
                    style={{ width: `${kpProgress}%` }}
                  />
                </div>
              </div>
            </div>
          </Card>

          <Card title="Akses Cepat">
            <div className="grid gap-3">
              <Link
                to={prodiPath('penetapan-dosen')}
                className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 hover:border-blue-400 hover:bg-blue-50/50 active:bg-blue-100/50 transition"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-[#e07016] group-hover:bg-[#e07016] group-hover:text-white transition-colors">
                  <UserCheck className="h-5 w-5" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-[#1d399c]">
                    Plotting Pembimbing
                  </p>
                  <p className="text-xs text-slate-500">
                    Tetapkan pembimbing mahasiswa KP ({stats.menungguAcc} menunggu)
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all" />
              </Link>

              <Link
                to={prodiPath('rekap-kp')}
                className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 hover:border-blue-400 hover:bg-blue-50/50 active:bg-blue-100/50 transition"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-[#1d399c] group-hover:bg-[#1d399c] group-hover:text-white transition-colors">
                  <Briefcase className="h-5 w-5" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-[#1d399c]">Rekap Kerja Praktek</p>
                  <p className="text-xs text-slate-500">
                    Lihat seluruh mahasiswa KP ({stats.totalKP} terdaftar)
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-blue-600 group-hover:translate-x-0.5 transition-all" />
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </Page>
  );
}
