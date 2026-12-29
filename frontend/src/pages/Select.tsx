import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, ROLE_LABEL } from '../Auth';
import { Mod } from '../types';
import { Footer } from '../components/Footer';
import {
  HiBriefcase,
  HiAcademicCap,
  HiUserCircle,
  HiArrowRightOnRectangle,
  HiChevronRight,
} from 'react-icons/hi2';

const MODS: [Mod, string, React.ElementType][] = [
  ['kp', 'Kerja Praktek', HiBriefcase],
  ['ta', 'Tugas Akhir', HiAcademicCap],
];

const LOGOS = [
  { src: '/images/logowidit.jpg', alt: 'Logo Widyatama' },
  { src: '/images/logoif.jpg', alt: 'Logo IF' },
];

const BADGES = [
  { label: 'Teknik Informatika', cls: 'bg-[#EF8F00] text-white' },
  { label: 'Universitas Widyatama', cls: 'bg-white/15 border border-white/25 text-white' },
];

export function Modules() {
  const { user, mod, setMod, setRole, signOut } = useAuth();
  const nav = useNavigate();
  const cur = MODS.find((m) => m[0] === mod);

  const isSuperAdmin = Boolean(user?.roles?.includes('super_admin'));
  const roles = (user?.roles ?? []).filter(
    (r) => r !== 'super_admin' && !(mod === 'kp' && r === 'dosen_penguji')
  );

  return (
    <div className="min-h-screen flex items-center justify-center p-3 sm:p-6 lg:p-10 relative overflow-x-hidden">
      <div
        aria-hidden="true"
        className="fixed inset-0 bg-cover bg-center scale-105 blur-md"
        style={{ backgroundImage: "url('/images/gedung.jpeg')" }}
      />
      <div aria-hidden="true" className="fixed inset-0 bg-slate-950/55" />

      <div className="relative z-10 w-full max-w-md sm:max-w-2xl md:max-w-3xl lg:max-w-5xl rounded-3xl sm:rounded-4xl overflow-hidden bg-white/95 backdrop-blur-xl border border-white/80 shadow-[0_25px_70px_-15px_rgba(0,0,0,0.65)] ring-1 ring-black/10 flex flex-col my-auto">
        <header className="bg-[#0038BC] text-white px-5 py-5 sm:px-6 lg:px-8 lg:py-6 flex items-center gap-3 sm:gap-4 shrink-0">
          <div className="flex items-center gap-2 lg:gap-3 bg-white rounded-xl lg:rounded-2xl px-2.5 lg:px-3.5 py-1.5 lg:py-2.5 shadow-sm shrink-0">
            {LOGOS.map((l, idx) => (
              <React.Fragment key={l.src}>
                {idx > 0 && <div className="w-px h-6 lg:h-8 bg-slate-200" />}
                <img src={l.src} alt={l.alt} className="h-7 lg:h-10 object-contain" />
              </React.Fragment>
            ))}
          </div>

          <div className="flex-1 min-w-0">
            <h1 className="text-base sm:text-xl lg:text-2xl font-extrabold tracking-tight leading-snug text-white">
              Sistem Informasi Kerja Praktek &amp; Tugas Akhir
            </h1>
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-bold uppercase tracking-wider mt-1.5">
              {BADGES.map((b) => (
                <span key={b.label} className={`rounded-md px-2 py-0.5 ${b.cls}`}>
                  {b.label}
                </span>
              ))}
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-2.5 text-sm shrink-0">
            <span className="flex items-center gap-2 bg-white/15 border border-white/25 rounded-xl px-3.5 py-2 font-medium text-white">
              <HiUserCircle className="w-5 h-5 text-[#EF8F00]" />
              {user?.name?.split(',')[0]}
            </span>
            <button
              type="button"
              className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white rounded-xl px-4 py-2 font-semibold transition cursor-pointer"
              onClick={signOut}
            >
              <HiArrowRightOnRectangle className="w-5 h-5" />
              Keluar
            </button>
          </div>
        </header>

        <div className="flex-1 flex flex-col lg:grid lg:grid-cols-2">
          {cur && (
            <section className="order-1 lg:order-2 p-5 sm:p-6 lg:p-8 bg-slate-50/90 border-b lg:border-b-0 lg:border-l border-slate-200/80">
              <h2 className="font-bold text-lg text-[#25489e] mb-1">Daftar Role</h2>
              <p className="text-sm text-slate-500 mb-4 flex items-center gap-2">
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#EF8F00]" />
                Modul: <span className="font-semibold text-[#25489e]">{cur[1]}</span>
              </p>

              <div className="space-y-3">
                {roles.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => {
                      setRole(r);
                      nav('/app');
                    }}
                    className="group w-full text-left bg-white rounded-xl border border-slate-200 p-4 shadow-2xs hover:-translate-y-0.5 hover:shadow-md hover:border-[#25489e] hover:bg-[#25489e]/5 transition-all duration-200 flex items-center justify-between cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-[#EF8F00]/10 text-[#EF8F00] group-hover:bg-[#25489e] group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                        <HiUserCircle className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-bold text-[#25489e] transition-colors">
                          {ROLE_LABEL[r]}
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {user?.nim || user?.email}
                        </p>
                      </div>
                    </div>
                    <HiChevronRight className="w-5 h-5 text-[#EF8F00] group-hover:text-[#25489e] group-hover:translate-x-1 transition-all" />
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="order-2 lg:order-1 p-5 sm:p-6 lg:p-8 bg-white">
            <h2 className="font-bold text-lg text-[#25489e] mb-4">Daftar Modul</h2>

            <div className="grid gap-4 sm:grid-cols-2">
              {MODS.map(([m, label, Icon]) => {
                const isActive = mod === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMod(m)}
                    className={`group rounded-2xl border-2 p-6 flex flex-col items-center gap-3 transition-all duration-200 cursor-pointer hover:-translate-y-0.5 hover:shadow-md ${
                      isActive
                        ? 'bg-[#25489e]/10 border-[#25489e] shadow-xs'
                        : 'bg-white border-slate-200 hover:border-[#25489e] hover:bg-[#25489e]/5'
                    }`}
                  >
                    <div
                      className={`rounded-2xl p-3.5 transition-colors ${
                        isActive
                          ? 'bg-[#25489e] text-white'
                          : 'bg-[#EF8F00]/10 text-[#EF8F00] group-hover:bg-[#25489e] group-hover:text-white'
                      }`}
                    >
                      <Icon className="w-8 h-8" />
                    </div>
                    <span className="text-sm text-[#25489e] font-bold transition-colors">
                      {label}
                    </span>
                  </button>
                );
              })}

              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setMod('kp');
                    setRole('super_admin');
                    nav('/app/admin');
                  }}
                  className="group sm:col-span-2 rounded-2xl border-2 border-[#0038BC]/35 bg-[#0038BC]/5 hover:border-[#0038BC] hover:bg-[#0038BC]/10 p-5 flex items-center justify-between gap-3 transition-all duration-200 cursor-pointer hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="flex items-center gap-3.5 text-left">
                    <div className="rounded-2xl p-3 bg-[#0038BC] text-white shrink-0">
                      <HiUserCircle className="w-7 h-7" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#0038BC]">Super Admin</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Kelola akun pengguna, role, dan status aktif
                      </p>
                    </div>
                  </div>
                  <HiChevronRight className="w-5 h-5 text-[#EF8F00] group-hover:text-[#0038BC] group-hover:translate-x-1 transition-all shrink-0" />
                </button>
              )}
            </div>
          </section>
        </div>

        <div className="lg:hidden px-5 py-4 bg-slate-50 border-t border-slate-200 shrink-0">
          <button
            type="button"
            onClick={signOut}
            className="flex items-center justify-center gap-2 w-full bg-red-600 hover:bg-red-700 text-white font-semibold text-sm py-3 rounded-xl transition cursor-pointer"
          >
            <HiArrowRightOnRectangle className="w-5 h-5" />
            Keluar
          </button>
        </div>

        <Footer highlightBrand className="bg-white border-t border-slate-100 shrink-0" />
      </div>
    </div>
  );
}
