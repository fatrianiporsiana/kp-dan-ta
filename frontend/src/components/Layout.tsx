import React, { useState, useRef, useEffect, useCallback } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  Menu,
  Bell,
  ChevronDown,
  LogOut,
  LayoutDashboard,
  FilePlus2,
  BookOpen,
  CalendarPlus,
  CheckCircle2,
  Users,
  FileCheck2,
  UserCheck,
  CalendarClock,
  Gavel,
  Award,
  BarChart3,
  Settings,
} from 'lucide-react';
import { useAuth, ROLE_LABEL } from '../Auth';
import { useDb } from '../store';
import { Footer } from './Footer';
import {
  isKpRekognisi,
  kpApi,
  loadKpNotifications,
  markKpNotificationReadById,
  type KpNotification,
} from '../pages/kp/mahasiswa/api';
import {
  loadTaNotifications,
  markTaNotificationReadById,
  type TaNotification,
} from '../pages/ta/staff/api';
import { kpPath } from '../pages/kp/mahasiswa/shared';

type M = [string, string, React.ElementType][];

const MENU_KP_S: M = [
  ['/app', 'Dashboard', LayoutDashboard],
  ['/app/verifikasi', 'Pendaftaran', FilePlus2],
  ['/app/perpanjangan-kp', 'Perpanjangan', CalendarPlus],
  ['/app/penyelesaian-kp', 'Penyelesaian', CheckCircle2],
  ['/app/rekap-kp', 'Rekap', BarChart3],
  ['/app/pengaturan-kp', 'Pengaturan KP', Settings],
];

const MENU_KP_D: M = [
  ['/app', 'Dashboard', LayoutDashboard],
  ['/app/bimbingan', 'Logbook', BookOpen],
  ['/app/nilai-kp', 'Nilai', Award],
  ['/app/pengaturan-dosen', 'Pengaturan', Settings],
];

const MENU_KP: Record<string, M> = {
  s: MENU_KP_S,
  d: MENU_KP_D,
};

const MENU_TA_M: M = [
  ['/app/ta', 'Dashboard', LayoutDashboard],
  ['/app/ta/pendaftaran', 'Pendaftaran', FilePlus2],
  ['/app/ta/perpanjangan', 'Perpanjangan', CalendarPlus],
  ['/app/ta/pengajuan-sidang', 'Sidang', CalendarClock],
  ['/app/ta/penyelesaian', 'Penyelesaian', FileCheck2],
  ['/app/ta/nilai', 'Nilai', Award],
];

const MENU_TA_S: M = [
  ['/app/ta', 'Dashboard', LayoutDashboard],
  ['/app/ta/verifikasi', 'Pendaftaran', FilePlus2],
  ['/app/ta/verifikasi-sidang', 'Sidang', FileCheck2],
  ['/app/ta/jadwal-sidang', 'Jadwal Sidang', CalendarClock],
  ['/app/ta/perpanjangan-ta', 'Perpanjangan', CalendarPlus],
  ['/app/ta/penyelesaian-ta', 'Penyelesaian', CheckCircle2],
  ['/app/ta/nilai-ta', 'Nilai', Award],
  ['/app/ta/rekap-ta', 'Rekap', BarChart3],
  ['/app/ta/pengaturan-ta', 'Pengaturan', Settings],
];

const MENU_TA_D: M = [
  ['/app/ta', 'Dashboard', LayoutDashboard],
  ['/app/ta/bimbingan', 'Mahasiswa', Users],
  ['/app/ta/jadwal-menguji', 'Jadwal', CalendarClock],
  ['/app/ta/bap-sidang', 'BAP', Gavel],
];

const MENU_TA: Record<string, M> = { m: MENU_TA_M, s: MENU_TA_S, d: MENU_TA_D };

const MENU_PRODI: M = [
  ['/app/prodi', 'Dashboard', LayoutDashboard],
  ['/app/prodi/penetapan-dosen', 'Plotting', UserCheck],
  ['/app/prodi/rekap-kp', 'Rekap', BarChart3],
  ['/app/prodi/nilai', 'Nilai', Award],
  ['/app/prodi/pengaturan', 'Pengaturan', Settings],
];

type GroupedNavEntry =
  | { kind: 'link'; to: string; label: string; Icon: React.ElementType }
  | {
      kind: 'group';
      key: 'plotting' | 'sidang';
      label: string;
      Icon: React.ElementType;
      children: Array<{ to: string; label: string; Icon: React.ElementType }>;
    };

const MENU_STAFF_TA: GroupedNavEntry[] = [
  { kind: 'link', to: '/app/ta', label: 'Dashboard', Icon: LayoutDashboard },
  { kind: 'link', to: '/app/ta/verifikasi', label: 'Pendaftaran', Icon: FilePlus2 },
  {
    kind: 'group',
    key: 'sidang',
    label: 'Sidang',
    Icon: FileCheck2,
    children: [
      { to: '/app/ta/verifikasi-sidang', label: 'Pendaftaran', Icon: FileCheck2 },
      { to: '/app/ta/jadwal-sidang', label: 'Jadwal', Icon: CalendarClock },
    ],
  },
  { kind: 'link', to: '/app/ta/perpanjangan-ta', label: 'Perpanjangan', Icon: CalendarPlus },
  { kind: 'link', to: '/app/ta/penyelesaian-ta', label: 'Penyelesaian', Icon: CheckCircle2 },
  { kind: 'link', to: '/app/ta/nilai-ta', label: 'Nilai', Icon: Award },
  { kind: 'link', to: '/app/ta/rekap-ta', label: 'Rekap', Icon: BarChart3 },
  { kind: 'link', to: '/app/ta/pengaturan-ta', label: 'Pengaturan', Icon: Settings },
];

const MENU_PRODI_TA: GroupedNavEntry[] = [
  { kind: 'link', to: '/app/ta', label: 'Dashboard', Icon: LayoutDashboard },
  {
    kind: 'group',
    key: 'plotting',
    label: 'Plotting',
    Icon: Users,
    children: [
      { to: '/app/ta/prodi/plotting-pembimbing', label: 'Pembimbing', Icon: UserCheck },
      { to: '/app/ta/prodi/plotting-penguji', label: 'Penguji', Icon: Gavel },
    ],
  },
  { kind: 'link', to: '/app/ta/prodi/rekap', label: 'Rekap', Icon: BarChart3 },
];

const MENU_DOSEN_TA: GroupedNavEntry[] = [
  { kind: 'link', to: '/app/ta', label: 'Dashboard', Icon: LayoutDashboard },
  { kind: 'link', to: '/app/ta/bimbingan', label: 'Mahasiswa', Icon: Users },
  {
    kind: 'group',
    key: 'sidang',
    label: 'Sidang',
    Icon: FileCheck2,
    children: [
      { to: '/app/ta/jadwal-menguji', label: 'Jadwal', Icon: CalendarClock },
      { to: '/app/ta/bap-sidang', label: 'BAP', Icon: Gavel },
      { to: '/app/ta/revisi-sidang', label: 'Revisi', Icon: FileCheck2 },
    ],
  },
];

export default function Layout() {
  const { user, mod, role, signOut } = useAuth();
  const nav = useNavigate();
  const location = useLocation();
  const [db, upd] = useDb();

  const [open, setOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  );
  const [dd, setDd] = useState<'' | 'n' | 'u'>('');
  const [plottingOpen, setPlottingOpen] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.location.pathname.startsWith('/app/ta/prodi/plotting')
      : true,
  );
  const [sidangOpen, setSidangOpen] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.location.pathname.startsWith('/app/ta/verifikasi-sidang') ||
        window.location.pathname.startsWith('/app/ta/jadwal-sidang') ||
        window.location.pathname.startsWith('/app/ta/jadwal-menguji') ||
        window.location.pathname.startsWith('/app/ta/bap-sidang') ||
        window.location.pathname.startsWith('/app/ta/revisi-sidang')
      : true,
  );
  const [kpNotifs, setKpNotifs] = useState<Array<KpNotification | TaNotification>>([]);
  const [kpLogbookAllowed, setKpLogbookAllowed] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isTaActive = mod === 'ta' || location.pathname.startsWith('/app/ta');
  const isProdiRoute = location.pathname.startsWith('/app/prodi');
  const notifPagePath = isTaActive
    ? '/app/ta/notifikasi'
    : isProdiRoute
    ? '/app/prodi/notifikasi'
    : '/app/notifikasi';

  const syncNotifs = useCallback(() => {
    if (!user || !role) {
      setKpNotifs([]);
      return;
    }
    const all = isTaActive ? loadTaNotifications() : loadKpNotifications();
    if (role === 'mahasiswa') {
      setKpNotifs(all.filter((n) => n.target === 'mahasiswa' && (!n.nim || n.nim === user.nim)));
    } else if (role === 'kaprodi' || role === 'sekprodi') {
      setKpNotifs(all.filter((n) => n.target === 'prodi'));
    } else if (role.startsWith('dosen')) {
      setKpNotifs(all.filter((n) => n.target === 'dosen'));
    } else {
      setKpNotifs(all.filter((n) => n.target === 'staff'));
    }
  }, [user, role, isTaActive]);

  useEffect(() => {
    syncNotifs();
  }, [syncNotifs, location.pathname, dd]);

  useEffect(() => {
    if (!dd) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setDd('');
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDd('');
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [dd]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) setOpen(false);
    if (location.pathname.startsWith('/app/ta/prodi/plotting')) {
      setPlottingOpen(true);
    }
    if (
      location.pathname.startsWith('/app/ta/verifikasi-sidang') ||
      location.pathname.startsWith('/app/ta/jadwal-sidang') ||
      location.pathname.startsWith('/app/ta/jadwal-menguji') ||
      location.pathname.startsWith('/app/ta/bap-sidang') ||
      location.pathname.startsWith('/app/ta/revisi-sidang')
    ) {
      setSidangOpen(true);
    }
  }, [location.pathname]);

  useEffect(() => {
    if (!user?.nim || role !== 'mahasiswa' || isTaActive) {
      setKpLogbookAllowed(false);
      return;
    }
    let active = true;
    kpApi
      .getSnapshot(user.nim)
      .then((snap) => {
        if (!active) return;
        const isApproved =
          snap.regStatus === 'APPROVED' || snap.regStatus === 'COMPLETED';
        const hasDosen = Boolean(snap.assignedDosen?.trim());
        const isRekognisi = isKpRekognisi(snap.regData, snap.regStatus, user.nim);
        setKpLogbookAllowed(isApproved && hasDosen && isRekognisi);
      })
      .catch(() => {
        if (active) setKpLogbookAllowed(false);
      });
    return () => {
      active = false;
    };
  }, [user?.nim, role, isTaActive, location.pathname]);

  if (!user || !role) return null;

  const k = role === 'mahasiswa' ? 'm' : role.startsWith('dosen') ? 'd' : 's';
  const showLogbook = role === 'mahasiswa' && !isTaActive && kpLogbookAllowed;

  const menuKpMahasiswa: M = [
    [kpPath(''), 'Dashboard', LayoutDashboard],
    [kpPath('pendaftaran'), 'Pendaftaran', FilePlus2],
    [kpPath('logbook'), 'Logbook & BA', BookOpen],
    [kpPath('perpanjangan'), 'Perpanjangan', CalendarPlus],
    [kpPath('penyelesaian'), 'Penyelesaian', CheckCircle2],
    [kpPath('nilai'), 'Nilai', Award],
  ];

  const baseMenu: M =
    role === 'kaprodi' || role === 'sekprodi'
      ? role === 'kaprodi'
        ? MENU_PRODI
        : MENU_PRODI.filter(
            ([to]) =>
              to !== '/app/prodi/nilai' && to !== '/app/prodi/pengaturan',
          )
      : role === 'mahasiswa' && mod === 'kp'
      ? menuKpMahasiswa
      : mod === 'ta'
      ? MENU_TA[k]
      : MENU_KP[k] || MENU_KP_S;

  const menu: M =
    role === 'mahasiswa' && mod === 'kp' && !showLogbook
      ? baseMenu.filter(([to]) => !to.endsWith('/logbook'))
      : baseMenu;

  const isProdiTaMenu = (role === 'kaprodi' || role === 'sekprodi') && isTaActive;
  const isStaffTaMenu = role === 'staff' && isTaActive;
  const isDosenTaMenu = role.startsWith('dosen') && isTaActive;
  const groupedMenu = isProdiTaMenu
    ? MENU_PRODI_TA
    : isStaffTaMenu
    ? MENU_STAFF_TA
    : isDosenTaMenu
    ? MENU_DOSEN_TA
    : null;

  const title =
    role === 'kaprodi' || role === 'sekprodi'
      ? isTaActive
        ? 'Tugas Akhir'
        : 'Prodi Informatika'
      : mod === 'kp'
      ? 'Kerja Praktek'
      : 'Tugas Akhir';

  const dbNotifs = !isTaActive && Array.isArray(db?.notifs) ? db.notifs : [];
  const mergedNotifs = [
    ...kpNotifs.map((n) => ({
      id: n.id,
      source: 'module' as const,
      title: n.title,
      text: n.body,
      to: n.to,
      nim: n.nim,
      read: n.read,
    })),
    ...dbNotifs.map((n) => ({
      id: String(n.id),
      source: 'db' as const,
      title: 'Notifikasi',
      text: n.text,
      to: undefined as string | undefined,
      nim: undefined as string | undefined,
      read: n.read,
    })),
  ];

  const unread = mergedNotifs.filter((n) => !n.read).length;

  const bell = () => {
    setDd(dd === 'n' ? '' : 'n');
  };

  const handleClickNotif = (n: (typeof mergedNotifs)[number]) => {
    if (!n.read) {
      if (n.source === 'module') {
        if (isTaActive) markTaNotificationReadById(n.id);
        else markKpNotificationReadById(n.id);
      } else {
        upd((prev) => ({
          ...prev,
          notifs: (prev.notifs || []).map((item) =>
            String(item.id) === n.id ? { ...item, read: true } : item,
          ),
        }));
      }
      syncNotifs();
    }
    go(resolveNotifTarget(`${n.title} ${n.text}`, n.to, n.nim));
  };

  const go = (p: string) => {
    setDd('');
    nav(p);
  };

  const resolveNotifTarget = (combinedText: string, explicitTo?: string, nim?: string) => {
    if (isTaActive) {
      if (role === 'kaprodi' || role === 'sekprodi') {
        const lowerTa = combinedText.toLowerCase();
        if (lowerTa.includes('penguji') || lowerTa.includes('sidang')) {
          return '/app/ta/prodi/plotting-penguji';
        }
        if (lowerTa.includes('pembimbing') || lowerTa.includes('pendaftaran')) {
          return '/app/ta/prodi/plotting-pembimbing';
        }
      }
      return notifPagePath;
    }

    const extractedNim = nim || combinedText.match(/\((\d{5,})\)/)?.[1];
    const lower = combinedText.toLowerCase();
    const isProdi = role === 'kaprodi' || role === 'sekprodi';
    const isDosen = role.startsWith('dosen');

    if (explicitTo) {
      if (isProdi) {
        if (explicitTo.startsWith('/app/prodi')) return explicitTo;
        if (lower.includes('pembimbing') || lower.includes('daftar')) {
          return '/app/prodi/penetapan-dosen';
        }
        return '/app/prodi/rekap-kp';
      }
      if (isDosen) {
        if (explicitTo === '/app/logbook') return '/app/bimbingan';
        if (explicitTo === '/app/nilai') return '/app/nilai-kp';
        return explicitTo;
      }
      if (role !== 'mahasiswa') {
        if (explicitTo === '/app/logbook' || explicitTo === '/app/nilai') {
          return '/app/rekap-kp';
        }
        if (
          (explicitTo.startsWith('/app/verifikasi') ||
            explicitTo.startsWith('/app/perpanjangan-kp') ||
            explicitTo.startsWith('/app/penyelesaian-kp')) &&
          extractedNim &&
          !explicitTo.includes('nim=')
        ) {
          const sep = explicitTo.includes('?') ? '&' : '?';
          return `${explicitTo}${sep}nim=${encodeURIComponent(extractedNim)}`;
        }
      }
      return explicitTo;
    }

    if (lower.includes('perpanjangan')) {
      if (role === 'mahasiswa') return kpPath('perpanjangan');
      if (isProdi) return '/app/prodi/rekap-kp';
      if (isDosen) return '/app/bimbingan';
      return extractedNim
        ? `/app/perpanjangan-kp?nim=${encodeURIComponent(extractedNim)}`
        : '/app/perpanjangan-kp';
    }
    if (lower.includes('penyelesaian') || lower.includes('selesai')) {
      if (role === 'mahasiswa') return kpPath('penyelesaian');
      if (isProdi) return '/app/prodi/rekap-kp';
      if (isDosen) return '/app/bimbingan';
      return extractedNim
        ? `/app/penyelesaian-kp?nim=${encodeURIComponent(extractedNim)}`
        : '/app/penyelesaian-kp';
    }
    if (lower.includes('pendaftaran') || lower.includes('daftar')) {
      if (role === 'mahasiswa') return kpPath('pendaftaran');
      if (isProdi) return '/app/prodi/penetapan-dosen';
      if (isDosen) return '/app/bimbingan';
      return extractedNim
        ? `/app/verifikasi?nim=${encodeURIComponent(extractedNim)}`
        : '/app/verifikasi';
    }
    if (lower.includes('logbook')) {
      if (role === 'mahasiswa') return showLogbook ? kpPath('logbook') : '/app';
      if (isDosen) return '/app/bimbingan';
      if (isProdi) return '/app/prodi/rekap-kp';
      return '/app/rekap-kp';
    }
    if (lower.includes('nilai')) {
      if (role === 'mahasiswa') return kpPath('nilai');
      if (isDosen) return '/app/nilai-kp';
      if (isProdi) return '/app/prodi/rekap-kp';
      return '/app/rekap-kp';
    }
    return notifPagePath;
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {open && (
        <div className="fixed inset-0 bg-black/40 z-30 md:hidden" onClick={() => setOpen(false)} />
      )}

      <aside
        className={`fixed md:sticky md:top-0 inset-y-0 left-0 z-40 h-screen bg-[#25489e] text-white flex flex-col shrink-0 transition-all duration-200 overflow-hidden ${
          open
            ? 'w-72 max-w-[85vw] translate-x-0 shadow-2xl md:shadow-none'
            : 'w-0 -translate-x-full md:w-0 md:translate-x-0'
        }`}
      >
        <div className="w-72 max-w-[85vw] h-full flex flex-col">
          <div className="h-16 px-4 flex items-center justify-between border-b border-white/15 shrink-0">
            <div className="flex items-center gap-2 w-fit bg-white rounded-lg px-2.5 py-1 shadow-xs">
              <img src="/images/logowidit.jpg" alt="Widyatama" className="h-7 object-contain" />
              <div className="w-px h-5 bg-slate-200" />
              <img src="/images/logoif.jpg" alt="IF" className="h-7 object-contain" />
            </div>

            <button
              type="button"
              className="rounded-lg p-1.5 text-white/90 hover:bg-white/10 hover:text-white transition cursor-pointer"
              aria-label="Sembunyikan menu"
              onClick={() => setOpen(false)}
            >
              <Menu className="w-6 h-6" />
            </button>
          </div>

          <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
            {groupedMenu
              ? groupedMenu.map((entry) => {
                  if (entry.kind === 'link') {
                    const Icon = entry.Icon;
                    return (
                      <NavLink
                        key={entry.to}
                        to={entry.to}
                        end={entry.to === '/app/ta'}
                        className={({ isActive }) =>
                          `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                            isActive
                              ? 'bg-[#e07016] text-white font-semibold'
                              : 'text-blue-100 hover:bg-white/10 hover:text-white'
                          }`
                        }
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{entry.label}</span>
                      </NavLink>
                    );
                  }

                  const GroupIcon = entry.Icon;
                  const isSidangGroup = entry.key === 'sidang';
                  const groupOpen = isSidangGroup ? sidangOpen : plottingOpen;
                  const toggleGroup = () =>
                    isSidangGroup
                      ? setSidangOpen((prev) => !prev)
                      : setPlottingOpen((prev) => !prev);
                  const groupActive = isSidangGroup
                    ? location.pathname.startsWith('/app/ta/verifikasi-sidang') ||
                      location.pathname.startsWith('/app/ta/jadwal-sidang') ||
                      location.pathname.startsWith('/app/ta/jadwal-menguji') ||
                      location.pathname.startsWith('/app/ta/bap-sidang') ||
                      location.pathname.startsWith('/app/ta/revisi-sidang')
                    : location.pathname.startsWith('/app/ta/prodi/plotting');

                  return (
                    <div key={entry.key} className="space-y-1">
                      <button
                        type="button"
                        onClick={toggleGroup}
                        aria-expanded={groupOpen}
                        className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm transition-colors cursor-pointer ${
                          groupActive
                            ? 'bg-white/15 text-white font-semibold'
                            : 'text-blue-100 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-3 min-w-0">
                          <GroupIcon className="w-4 h-4 shrink-0" />
                          <span className="truncate">{entry.label}</span>
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 shrink-0 transition-transform ${
                            groupOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {groupOpen && (
                        <div className="ml-4 pl-2.5 border-l border-white/20 space-y-1">
                          {entry.children.map((sub) => {
                            const SubIcon = sub.Icon;
                            return (
                              <NavLink
                                key={sub.to}
                                to={sub.to}
                                className={({ isActive }) =>
                                  `flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs sm:text-sm transition-colors ${
                                    isActive
                                      ? 'bg-[#e07016] text-white font-semibold'
                                      : 'text-blue-100 hover:bg-white/10 hover:text-white'
                                  }`
                                }
                              >
                                <SubIcon className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{sub.label}</span>
                              </NavLink>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })
              : menu.map(([to, label, Icon]) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={
                      to === '/app' ||
                      to === '/app/ta' ||
                      to === '/app/prodi' ||
                      to.endsWith('/kp/mahasiswa')
                    }
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                        isActive
                          ? 'bg-[#e07016] text-white font-semibold'
                          : 'text-blue-100 hover:bg-white/10 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{label}</span>
                  </NavLink>
                ))}
          </nav>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 bg-white text-slate-800 h-16 px-3 sm:px-6 flex items-center gap-2 sm:gap-3 border-b border-slate-200/90 shadow-2xs">
          {!open && (
            <button
              type="button"
              className="shrink-0 rounded-lg p-1.5 sm:p-2 text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              aria-label="Tampilkan menu"
              onClick={() => setOpen(true)}
            >
              <Menu className="w-6 h-6" />
            </button>
          )}

          <div className="flex-1 min-w-0">
            <h1 className="font-bold text-sm sm:text-base text-[#1e3b82] leading-tight truncate">
              {title}
            </h1>
            <p className="text-[10px] sm:text-xs text-slate-500 leading-tight truncate">
              Teknik Informatika Universitas Widyatama
            </p>
          </div>

          <div ref={menuRef} className="flex items-center gap-2 sm:gap-3 shrink-0">
            {dd && (
              <div
                className="fixed inset-0 bg-slate-900/20 backdrop-blur-[2px] z-10"
                onClick={() => setDd('')}
              />
            )}

            <div className="relative">
              <button
                type="button"
                onClick={bell}
                aria-label={`Notifikasi${unread > 0 ? ` (${unread} belum dibaca)` : ''}`}
                className="relative z-30 h-9 w-9 rounded-full bg-orange-50 text-[#e07016] hover:bg-orange-100 grid place-items-center transition cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unread > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-4.5 h-4.5 px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center shadow-xs">
                    {unread > 99 ? '99+' : unread}
                  </span>
                )}
              </button>

              {dd === 'n' && (
                <div className="relative z-30">
                  <div className="absolute right-0 mt-3 w-80 max-w-[85vw] bg-white text-slate-800 rounded-xl shadow-xl border border-slate-200 ring-4 ring-slate-900/5 overflow-hidden">
                    <div className="flex items-center justify-between px-3 py-2 border-b border-slate-100 bg-slate-50/80 text-xs">
                      <span className="font-bold text-[#1d399c]">Notifikasi</span>
                      <span className="font-semibold text-[#e07016]">
                        {unread} belum dibaca
                      </span>
                    </div>
                    <div className="max-h-80 overflow-y-auto p-2.5 space-y-2">
                      {mergedNotifs.length ? (
                        mergedNotifs.slice(0, 5).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => handleClickNotif(n)}
                            className={`w-full text-left rounded-lg border p-2.5 transition cursor-pointer ${
                              n.read
                                ? 'border-slate-200 bg-slate-50/50 text-slate-500 hover:bg-slate-100'
                                : 'border-orange-300 bg-orange-50/70 hover:bg-blue-50 hover:border-blue-400 shadow-2xs'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p
                                className={`text-xs font-bold ${
                                  n.read ? 'text-slate-600' : 'text-[#1d399c]'
                                }`}
                              >
                                {n.title}
                              </p>
                              {!n.read && (
                                <span className="rounded-full bg-[#e07016] px-1.5 py-0.5 text-[10px] font-bold text-white shrink-0">
                                  Baru
                                </span>
                              )}
                            </div>
                            <p
                              className={`text-xs mt-0.5 leading-relaxed ${
                                n.read ? 'text-slate-500' : 'text-slate-800 font-medium'
                              }`}
                            >
                              {n.text}
                            </p>
                          </button>
                        ))
                      ) : (
                        <p className="text-sm p-3 text-slate-500">Belum ada notifikasi.</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => go(notifPagePath)}
                      className="w-full border-t border-slate-200 bg-slate-50 py-2.5 text-center text-sm font-semibold text-[#25489e] hover:bg-blue-50 transition cursor-pointer"
                    >
                      Lihat semua notifikasi
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setDd(dd === 'u' ? '' : 'u')}
                aria-label="Profil"
                className="relative z-30 flex items-center gap-2 rounded-full bg-slate-100 hover:bg-slate-200/80 border border-slate-200 pl-1 pr-2.5 py-1 cursor-pointer transition"
              >
                <span className="h-8 w-8 rounded-full bg-[#25489e] text-white font-bold text-xs grid place-items-center">
                  {user.name?.[0] || 'U'}
                </span>
                <span className="hidden sm:inline text-sm font-semibold text-slate-800 max-w-32 truncate">
                  {user.name.split(',')[0]}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-500 transition-transform ${
                    dd === 'u' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {dd === 'u' && (
                <div className="relative z-30">
                  <div className="absolute right-0 mt-3 w-60 max-w-[85vw] bg-white text-slate-800 rounded-xl shadow-xl border border-slate-200 ring-4 ring-slate-900/5 py-2 text-sm overflow-hidden">
                      <div className="px-4 pb-2 border-b border-slate-100">
                        <p className="font-semibold text-slate-900">{user.name}</p>
                        <p className="text-xs text-slate-500">{ROLE_LABEL[role]}</p>
                      </div>
                      <button
                        type="button"
                        className="w-full text-left px-4 py-2 hover:bg-slate-100 transition cursor-pointer"
                        onClick={() =>
                          go(
                            isTaActive
                              ? '/app/ta/profil'
                              : isProdiRoute
                              ? '/app/prodi/profil'
                              : '/app/profil',
                          )
                        }
                      >
                        Profil Saya
                      </button>
                      {user.roles.length > 1 && (
                        <button
                          type="button"
                          className="w-full text-left px-4 py-2 hover:bg-slate-100 transition cursor-pointer"
                          onClick={() => go('/modules')}
                        >
                          Ganti Role
                        </button>
                      )}
                      <button
                        type="button"
                        className="w-full text-left px-4 py-2 hover:bg-slate-100 transition cursor-pointer"
                        onClick={() => go('/modules')}
                      >
                        Ganti Modul
                      </button>
                      <button
                        type="button"
                        className="w-full flex items-center gap-2 text-left px-4 py-2 text-red-600 hover:bg-red-50 transition cursor-pointer"
                        onClick={signOut}
                      >
                        <LogOut className="w-4 h-4" />
                        Keluar
                      </button>
                    </div>
                  </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          <Outlet />
        </main>

        <Footer highlightBrand />
      </div>
    </div>
  );
}