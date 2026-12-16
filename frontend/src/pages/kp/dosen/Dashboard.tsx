import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarPlus,
  CheckCircle2,
  ChevronRight,
  Eye,
  Users,
} from 'lucide-react';
import { ROLE_LABEL, useAuth } from '../../../Auth';
import { Alert, Badge } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import { type Status } from '../../../types';
import {
  DosenLoadError,
  DosenLoadingCard,
  dosenBtnCls,
  dosenCardInteractiveCls,
  useDosenKpSnapshot,
} from './shared';

export function DosenDashboardPage() {
  const { user, role } = useAuth();
  const nav = useNavigate();
  const { data, loading, error, reload } = useDosenKpSnapshot();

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
    {
      label: 'Mahasiswa Bimbingan',
      count: advisees.length,
      Icon: Users,
      needsAttention: false,
    },
    {
      label: 'Selesai KP',
      count: completedCount,
      Icon: CheckCircle2,
      needsAttention: false,
    },
    {
      label: 'Perpanjangan KP',
      count: extensionCount,
      Icon: CalendarPlus,
      needsAttention: extensionCount > 0,
    },
    {
      label: 'Logbook Menunggu',
      count: pendingLogbooks.length,
      Icon: BookOpen,
      needsAttention: pendingLogbooks.length > 0,
    },
  ];

  const shortcuts = [
    {
      to: '/app/bimbingan',
      label: 'Bimbingan & Logbook',
      desc: 'Lihat daftar bimbingan dan ACC logbook mahasiswa',
      badge: pendingLogbooks.length,
      Icon: Users,
    },
    {
      to: '/app/nilai-kp',
      label: 'Penilaian KP',
      desc: 'Input atau pratinjau formulir penilaian KP mahasiswa',
      badge: readyToGradeCount,
      Icon: Award,
    },
  ];

  const roleLabel = role ? ROLE_LABEL[role] : 'Dosen Pembimbing';
  const greetingName = user?.name || 'Dosen';
  const summaryText =
    pendingLogbooks.length > 0 || readyToGradeCount > 0
      ? `Anda memiliki ${pendingLogbooks.length} logbook menunggu ACC dan ${readyToGradeCount} mahasiswa siap dinilai.`
      : 'Seluruh logbook dan penilaian mahasiswa bimbingan saat ini sudah tertangani.';

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Kolom Utama (Kiri) */}
        <div className="lg:col-span-8 space-y-5 min-w-0">
          {/* Hero Banner Biru + 4 KPI Pasif */}
          <section className="rounded-2xl bg-[#25489e] p-5 sm:p-6 text-white space-y-5">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-blue-100/90">{roleLabel}</p>
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">
                Halo, {greetingName}!
              </h2>
              <p className="text-xs sm:text-sm text-blue-100 leading-relaxed">
                {summaryText}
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

          {/* Kartu Pintasan Menu */}
          <DsSectionCard className="p-4 sm:p-5 space-y-3.5">
            <h3 className="font-bold text-[#1d399c] text-sm">Pintasan Menu Dosen</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {shortcuts.map(({ to, label, desc, badge, Icon }) => (
                <button
                  key={to}
                  type="button"
                  onClick={() => nav(to)}
                  className={`group p-4 text-left cursor-pointer ${dosenCardInteractiveCls}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-xl bg-orange-50 text-[#e07016] group-hover:bg-[#1d399c] group-hover:text-white p-2.5 transition-colors">
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="flex items-center gap-1.5">
                      {badge > 0 && (
                        <span className="rounded-full bg-orange-50 border border-orange-200 px-2 py-0.5 text-[11px] font-bold text-[#c66010]">
                          {badge} perlu aksi
                        </span>
                      )}
                      <ChevronRight className="w-4 h-4 text-blue-600 group-hover:translate-x-0.5 transition-transform" />
                    </div>
                  </div>
                  <p className="mt-3 text-xs sm:text-sm font-bold text-[#1d399c]">{label}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">{desc}</p>
                </button>
              ))}
            </div>
          </DsSectionCard>

          {/* Daftar Ringkas Mahasiswa Bimbingan */}
          <DsSectionCard className="p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="rounded-xl bg-blue-50 text-[#1d399c] p-2">
                  <Users className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="font-bold text-sm text-[#1d399c]">
                    Mahasiswa Bimbingan ({advisees.length})
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Klik Detail untuk membuka halaman rincian bimbingan dan logbook mahasiswa.
                  </p>
                </div>
              </div>
              <Link
                to="/app/bimbingan"
                className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:text-blue-800 hover:underline shrink-0"
              >
                <span>Semua</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {advisees.length === 0 ? (
              <Alert>Belum ada mahasiswa bimbingan yang ditetapkan.</Alert>
            ) : (
              <div className="space-y-2.5">
                {advisees.slice(0, 5).map((m) => (
                  <div
                    key={m.nim}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 hover:border-blue-400 hover:bg-blue-50/40 active:bg-blue-100/50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-[#1d399c]">{m.name}</span>
                        <span className="font-mono text-xs text-slate-500">({m.nim})</span>
                        <Badge s={m.regStatus as Status} />
                        {m.grade?.gradeLetter && (
                          <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-bold text-[#1d399c]">
                            Nilai: {m.grade.gradeLetter}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 truncate">
                        Instansi: <b>{m.company}</b> • {m.title}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => nav(`/app/bimbingan/${encodeURIComponent(m.nim)}`)}
                      className={`${dosenBtnCls.outlineBlueSm} shrink-0`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Detail
                    </button>
                  </div>
                ))}
              </div>
            )}
          </DsSectionCard>
        </div>

        {/* Panel Samping (Kanan) */}
        <aside className="lg:col-span-4 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-4">
          <DsSectionCard className="p-4 sm:p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#1d399c]">
              Status Penilaian KP
            </h3>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl border border-orange-200/80 bg-orange-50/70 p-3">
                <p className="text-[11px] font-semibold text-[#c66010]">Siap Dinilai</p>
                <p className="mt-1 text-xl font-extrabold text-[#e07016] tabular-nums">
                  {readyToGradeCount}
                </p>
              </div>
              <div className="rounded-xl border border-blue-200/80 bg-blue-50/70 p-3">
                <p className="text-[11px] font-semibold text-[#1d399c]">Sudah Dinilai</p>
                <p className="mt-1 text-xl font-extrabold text-[#1d399c] tabular-nums">
                  {gradedCount}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => nav('/app/nilai-kp')}
              className={`${dosenBtnCls.outlineBlue} w-full`}
            >
              <Award className="w-4 h-4 text-[#e07016]" />
              Buka Daftar Penilaian
            </button>
          </DsSectionCard>

          <DsSectionCard className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#1d399c] inline-flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-[#e07016]" />
                Logbook Masuk
              </h3>
              <Link
                to="/app/bimbingan"
                className="text-xs font-semibold text-blue-700 hover:text-blue-800 hover:underline"
              >
                Lihat Semua
              </Link>
            </div>

            {logbooks.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada logbook masuk.</p>
            ) : (
              <ul className="space-y-2.5">
                {logbooks.slice(0, 4).map((item) => (
                  <li key={`${item.nim}-${item.id}`}>
                    <button
                      type="button"
                      onClick={() =>
                        nav(
                          `/app/bimbingan/${encodeURIComponent(item.nim)}/logbook/${encodeURIComponent(
                            item.id,
                          )}`,
                        )
                      }
                      className="w-full text-left rounded-xl border border-slate-200 bg-white hover:border-blue-400 hover:bg-blue-50/40 active:bg-blue-100/60 p-3 space-y-1 transition cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#1d399c] truncate">
                          {item.studentName}
                        </span>
                        <Badge s={item.status} />
                      </div>
                      <p className="text-[11px] text-slate-600 line-clamp-1">{item.aktivitas}</p>
                      <p className="text-[10px] text-slate-400">{item.tanggal}</p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </DsSectionCard>
        </aside>
      </div>
    </div>
  );
}
