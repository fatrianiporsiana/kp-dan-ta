import { getAuthToken, http, invalidateHttpCache } from './http';

export interface AppNotification {
  id: string;
  aksi?: string | null;
  title: string;
  text: string;
  modul?: string | null;
  actionUrl?: string | null;
  entityType?: string | null;
  entityId?: string | number | null;
  rujukan?: Record<string, unknown> | null;
  read: boolean;
  readAt?: string | null;
  createdAt: string;
}

interface BackendNotificationItem {
  id: string;
  aksi?: string | null;
  judul?: string | null;
  pesan?: string | null;
  modul?: string | null;
  action_url?: string | null;
  type?: string | null;
  entity_id?: string | number | null;
  rujukan?: Record<string, unknown> | null;
  dibaca?: boolean;
  read_at?: string | null;
  created_at?: string | null;
}

interface NotificationListResponse {
  success: boolean;
  data: BackendNotificationItem[];
  meta?: {
    unread_count?: number;
  };
}

export const NOTIFICATIONS_UPDATED_EVENT = 'app:notifications-updated';

const CACHE_TTL_MS = 15_000;

interface CachedEntry {
  items: AppNotification[];
  unreadCount: number;
  fetchedAt: number;
}

const cacheByUser = new Map<string, CachedEntry>();
const inflightByUser = new Map<string, Promise<CachedEntry>>();

function resolveUserKey(userKey?: string | null): string {
  const token = getAuthToken() ?? 'anon';
  const uid = (userKey || '').trim().toLowerCase();
  return `${token}:${uid}`;
}

export function sortNotifications(items: AppNotification[]): AppNotification[] {
  return [...items].sort((a, b) => {
    if (a.read !== b.read) {
      return a.read ? 1 : -1;
    }
    const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    if (ta !== tb) return tb - ta;
    return String(b.id).localeCompare(String(a.id));
  });
}

function mapItem(raw: BackendNotificationItem): AppNotification {
  const rujukan = raw.rujukan && typeof raw.rujukan === 'object' ? raw.rujukan : null;
  const actionUrl =
    (typeof raw.action_url === 'string' && raw.action_url.trim()) ||
    (rujukan && typeof rujukan.action_url === 'string' && rujukan.action_url.trim()) ||
    null;
  const entityType =
    (typeof raw.type === 'string' && raw.type.trim()) ||
    (rujukan && typeof rujukan.tipe === 'string' && rujukan.tipe.trim()) ||
    null;
  const entityId =
    raw.entity_id ??
    (rujukan && (typeof rujukan.id === 'string' || typeof rujukan.id === 'number')
      ? rujukan.id
      : null);

  return {
    id: String(raw.id),
    aksi: raw.aksi ?? null,
    title: raw.judul?.trim() || 'Notifikasi',
    text: raw.pesan?.trim() || '',
    modul: raw.modul ?? null,
    actionUrl,
    entityType,
    entityId,
    rujukan,
    read: Boolean(raw.dibaca || raw.read_at),
    readAt: raw.read_at ?? null,
    createdAt: raw.created_at ?? '',
  };
}

export function getCachedNotifications(userKey?: string | null): CachedEntry | null {
  const key = resolveUserKey(userKey);
  const entry = cacheByUser.get(key);
  if (!entry) return null;
  return {
    items: [...entry.items],
    unreadCount: entry.unreadCount,
    fetchedAt: entry.fetchedAt,
  };
}

export function invalidateNotificationsCache(userKey?: string | null): void {
  if (userKey) {
    const key = resolveUserKey(userKey);
    cacheByUser.delete(key);
    inflightByUser.delete(key);
  } else {
    cacheByUser.clear();
    inflightByUser.clear();
  }
  invalidateHttpCache('/notifications');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(NOTIFICATIONS_UPDATED_EVENT));
  }
}

export async function fetchNotifications(
  userKey?: string | null,
  opts?: { force?: boolean; perPage?: number },
): Promise<{ items: AppNotification[]; unreadCount: number }> {
  const key = resolveUserKey(userKey);
  const force = Boolean(opts?.force);
  const perPage = opts?.perPage ?? 50;

  const cached = cacheByUser.get(key);
  if (!force && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return { items: [...cached.items], unreadCount: cached.unreadCount };
  }

  if (!force) {
    const existing = inflightByUser.get(key);
    if (existing) {
      const res = await existing;
      return { items: [...res.items], unreadCount: res.unreadCount };
    }
  }

  const req = (async (): Promise<CachedEntry> => {
    const res = await http<NotificationListResponse>(
      `/notifications?per_page=${perPage}`,
      force ? { cache: 'no-store' } : undefined,
    );
    const items = sortNotifications(
      (Array.isArray(res?.data) ? res.data : []).map(mapItem),
    );
    const unreadCount =
      typeof res?.meta?.unread_count === 'number'
        ? res.meta.unread_count
        : items.filter((i) => !i.read).length;

    const entry: CachedEntry = {
      items,
      unreadCount,
      fetchedAt: Date.now(),
    };
    cacheByUser.set(key, entry);
    return entry;
  })().finally(() => {
    if (inflightByUser.get(key) === req) {
      inflightByUser.delete(key);
    }
  });

  inflightByUser.set(key, req);
  const result = await req;
  return { items: [...result.items], unreadCount: result.unreadCount };
}

export async function markNotificationRead(
  id: string,
  userKey?: string | null,
): Promise<AppNotification[]> {
  await http(`/notifications/${encodeURIComponent(id)}/read`, {
    method: 'PATCH',
  });

  const key = resolveUserKey(userKey);
  const cached = cacheByUser.get(key);
  const nowIso = new Date().toISOString();
  let nextItems: AppNotification[] = [];

  if (cached) {
    nextItems = sortNotifications(
      cached.items.map((item) =>
        item.id === id ? { ...item, read: true, readAt: item.readAt || nowIso } : item,
      ),
    );
    cacheByUser.set(key, {
      items: nextItems,
      unreadCount: nextItems.filter((i) => !i.read).length,
      fetchedAt: Date.now(),
    });
  }

  invalidateHttpCache('/notifications');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(NOTIFICATIONS_UPDATED_EVENT));
  }
  return nextItems;
}

export async function markAllNotificationsRead(
  userKey?: string | null,
): Promise<AppNotification[]> {
  await http('/notifications/read-all', {
    method: 'POST',
  });

  const key = resolveUserKey(userKey);
  const cached = cacheByUser.get(key);
  const nowIso = new Date().toISOString();
  let nextItems: AppNotification[] = [];

  if (cached) {
    nextItems = sortNotifications(
      cached.items.map((item) => ({
        ...item,
        read: true,
        readAt: item.readAt || nowIso,
      })),
    );
    cacheByUser.set(key, {
      items: nextItems,
      unreadCount: 0,
      fetchedAt: Date.now(),
    });
  }

  invalidateHttpCache('/notifications');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(NOTIFICATIONS_UPDATED_EVENT));
  }
  return nextItems;
}

const COMMON_APP_ROUTES = [
  '/app',
  '/app/notifikasi',
  '/app/profil',
  '/app/ta',
  '/app/ta/notifikasi',
  '/app/ta/profil',
];

const ROLE_ALLOWED_PREFIXES: Record<'m' | 's' | 'd' | 'p', string[]> = {
  m: [
    ...COMMON_APP_ROUTES,
    '/app/pendaftaran',
    '/app/logbook',
    '/app/penyelesaian',
    '/app/perpanjangan',
    '/app/nilai',
    '/app/kp/mahasiswa',
    '/app/ta/pendaftaran',
    '/app/ta/status-pendaftaran',
    '/app/ta/perpanjangan',
    '/app/ta/pengajuan-sidang',
    '/app/ta/status-sidang',
    '/app/ta/penyelesaian',
    '/app/ta/nilai',
  ],
  s: [
    ...COMMON_APP_ROUTES,
    '/app/rekap-kp',
    '/app/verifikasi',
    '/app/penyelesaian-kp',
    '/app/perpanjangan-kp',
    '/app/pengaturan-kp',
    '/app/ta/verifikasi',
    '/app/ta/verifikasi-sidang',
    '/app/ta/jadwal-sidang',
    '/app/ta/rekap-ta',
    '/app/ta/perpanjangan-ta',
    '/app/ta/penyelesaian-ta',
    '/app/ta/nilai-ta',
    '/app/ta/pengaturan-ta',
  ],
  d: [
    ...COMMON_APP_ROUTES,
    '/app/bimbingan',
    '/app/nilai-kp',
    '/app/pengaturan-dosen',
    '/app/ta/bimbingan',
    '/app/ta/jadwal-menguji',
    '/app/ta/bap-sidang',
    '/app/ta/revisi-sidang',
  ],
  p: [
    ...COMMON_APP_ROUTES,
    '/app/prodi',
    '/app/ta/prodi',
  ],
};

function getRoleGroup(role?: string | null): 'm' | 's' | 'd' | 'p' | null {
  if (!role) return null;
  if (role === 'mahasiswa') return 'm';
  if (role.startsWith('dosen')) return 'd';
  if (role === 'staff') return 's';
  if (role === 'kaprodi' || role === 'sekprodi') return 'p';
  return null;
}

export function isNotificationRouteAllowed(target: string, role?: string | null): boolean {
  if (!target || !target.startsWith('/app')) return false;
  const pathname = target.split(/[?#]/)[0].replace(/\/+$/, '') || '/app';
  const group = getRoleGroup(role);
  if (!group) return false;

  const allowed = ROLE_ALLOWED_PREFIXES[group];
  return allowed.some((prefix) => {
    if (prefix === '/app' || prefix === '/app/ta') {
      return pathname === prefix;
    }
    return pathname === prefix || pathname.startsWith(`${prefix}/`);
  });
}

function withSafeFallback(
  candidate: string | null | undefined,
  role?: string | null,
  fallbackPath = '/app/notifikasi',
): string {
  if (candidate && isNotificationRouteAllowed(candidate, role)) {
    return candidate;
  }
  if (isNotificationRouteAllowed(fallbackPath, role)) {
    return fallbackPath;
  }
  if (role === 'kaprodi' || role === 'sekprodi') return '/app/prodi';
  return '/app';
}

export function resolveNotificationRoute(
  item: Pick<
    AppNotification,
    'title' | 'text' | 'modul' | 'aksi' | 'actionUrl' | 'entityType' | 'entityId' | 'rujukan'
  >,
  role?: string | null,
  fallbackPath = '/app/notifikasi',
): string {
  if (item.actionUrl && isNotificationRouteAllowed(item.actionUrl, role)) {
    return item.actionUrl;
  }

  const rujukan = item.rujukan ?? {};
  const nim =
    typeof rujukan.nim === 'string' && rujukan.nim.trim()
      ? rujukan.nim.trim()
      : `${item.title} ${item.text}`.match(/\((\d{5,})\)/)?.[1];
  const modul = (item.modul || '').toLowerCase();
  const entityType = (item.entityType || '').toLowerCase();
  const entityId = item.entityId != null ? String(item.entityId) : '';
  const text = `${item.aksi || ''} ${entityType} ${item.title} ${item.text}`.toLowerCase();

  if (modul === 'ta' || entityType.includes('_ta')) {
    if (role === 'mahasiswa') {
      if (text.includes('sidang') || text.includes('jadwal') || text.includes('revisi')) {
        return withSafeFallback('/app/ta/status-sidang', role, fallbackPath);
      }
      if (text.includes('perpanjangan')) {
        return withSafeFallback('/app/ta/perpanjangan', role, fallbackPath);
      }
      if (text.includes('penyelesaian')) {
        return withSafeFallback('/app/ta/penyelesaian', role, fallbackPath);
      }
      if (text.includes('nilai')) {
        return withSafeFallback('/app/ta/nilai', role, fallbackPath);
      }
      return withSafeFallback('/app/ta/status-pendaftaran', role, fallbackPath);
    }
    if (role === 'kaprodi' || role === 'sekprodi') {
      if (text.includes('penguji') || text.includes('jadwal') || text.includes('sidang')) {
        return withSafeFallback('/app/ta/prodi/plotting-penguji', role, fallbackPath);
      }
      if (text.includes('pembimbing') || text.includes('plotting') || text.includes('pendaftaran')) {
        return withSafeFallback('/app/ta/prodi/plotting-pembimbing', role, fallbackPath);
      }
      if (text.includes('rekap')) {
        return withSafeFallback('/app/ta/prodi/rekap', role, fallbackPath);
      }
      return withSafeFallback('/app/ta', role, fallbackPath);
    }
    if (role?.startsWith('dosen')) {
      if (text.includes('revisi')) {
        return withSafeFallback('/app/ta/revisi-sidang', role, fallbackPath);
      }
      if (text.includes('bap') || text.includes('nilai')) {
        return withSafeFallback('/app/ta/bap-sidang', role, fallbackPath);
      }
      if (text.includes('jadwal') || text.includes('sidang') || text.includes('penguji')) {
        return withSafeFallback(
          nim ? `/app/ta/jadwal-menguji/${encodeURIComponent(nim)}` : '/app/ta/jadwal-menguji',
          role,
          fallbackPath,
        );
      }
      return withSafeFallback('/app/ta/bimbingan', role, fallbackPath);
    }
    if (text.includes('sidang') || text.includes('jadwal')) {
      return withSafeFallback('/app/ta/verifikasi-sidang', role, fallbackPath);
    }
    if (text.includes('perpanjangan')) {
      return withSafeFallback('/app/ta/perpanjangan-ta', role, fallbackPath);
    }
    if (text.includes('penyelesaian')) {
      return withSafeFallback(
        nim ? `/app/ta/penyelesaian-ta/${encodeURIComponent(nim)}` : '/app/ta/penyelesaian-ta',
        role,
        fallbackPath,
      );
    }
    if (text.includes('nilai')) {
      return withSafeFallback('/app/ta/nilai-ta', role, fallbackPath);
    }
    return withSafeFallback('/app/ta/verifikasi', role, fallbackPath);
  }

  if (role === 'mahasiswa') {
    if (text.includes('perpanjangan')) return withSafeFallback('/app/perpanjangan', role, fallbackPath);
    if (text.includes('penyelesaian') || text.includes('selesai')) {
      return withSafeFallback('/app/penyelesaian', role, fallbackPath);
    }
    if (text.includes('logbook')) return withSafeFallback('/app/logbook', role, fallbackPath);
    if (text.includes('nilai')) return withSafeFallback('/app/nilai', role, fallbackPath);
    if (text.includes('pendaftaran') || text.includes('daftar')) {
      return withSafeFallback('/app/pendaftaran', role, fallbackPath);
    }
    return withSafeFallback('/app', role, fallbackPath);
  }

  if (role === 'kaprodi' || role === 'sekprodi') {
    if (text.includes('nilai') || text.includes('penilaian')) {
      return withSafeFallback(
        nim ? `/app/prodi/nilai/${encodeURIComponent(nim)}` : '/app/prodi/nilai',
        role,
        fallbackPath,
      );
    }
    if (
      text.includes('pembimbing') ||
      text.includes('plotting') ||
      text.includes('pendaftaran') ||
      text.includes('daftar')
    ) {
      return withSafeFallback(
        nim ? `/app/prodi/penetapan-dosen/${encodeURIComponent(nim)}` : '/app/prodi/penetapan-dosen',
        role,
        fallbackPath,
      );
    }
    if (text.includes('perpanjangan')) {
      return withSafeFallback(
        nim ? `/app/prodi/rekap-kp/${encodeURIComponent(nim)}/perpanjangan` : '/app/prodi/rekap-kp',
        role,
        fallbackPath,
      );
    }
    if (text.includes('penyelesaian') || text.includes('selesai')) {
      return withSafeFallback(
        nim ? `/app/prodi/rekap-kp/${encodeURIComponent(nim)}/penyelesaian` : '/app/prodi/rekap-kp',
        role,
        fallbackPath,
      );
    }
    return withSafeFallback('/app/prodi', role, fallbackPath);
  }

  if (role?.startsWith('dosen')) {
    if (text.includes('nilai') || text.includes('penilaian')) {
      return withSafeFallback(
        nim ? `/app/nilai-kp/${encodeURIComponent(nim)}` : '/app/nilai-kp',
        role,
        fallbackPath,
      );
    }
    if (text.includes('logbook') && nim && entityId) {
      return withSafeFallback(
        `/app/bimbingan/${encodeURIComponent(nim)}/logbook/${encodeURIComponent(entityId)}`,
        role,
        fallbackPath,
      );
    }
    return withSafeFallback(
      nim ? `/app/bimbingan/${encodeURIComponent(nim)}` : '/app/bimbingan',
      role,
      fallbackPath,
    );
  }

  if (text.includes('perpanjangan')) {
    return withSafeFallback(
      nim ? `/app/perpanjangan-kp/${encodeURIComponent(nim)}` : '/app/perpanjangan-kp',
      role,
      fallbackPath,
    );
  }
  if (text.includes('penyelesaian') || text.includes('selesai')) {
    return withSafeFallback(
      nim ? `/app/penyelesaian-kp/${encodeURIComponent(nim)}` : '/app/penyelesaian-kp',
      role,
      fallbackPath,
    );
  }
  if (text.includes('nilai') || text.includes('penilaian')) {
    return withSafeFallback(
      nim ? `/app/rekap-kp/${encodeURIComponent(nim)}/nilai` : '/app/rekap-kp',
      role,
      fallbackPath,
    );
  }
  if (text.includes('pendaftaran') || text.includes('daftar')) {
    return withSafeFallback(
      nim ? `/app/verifikasi?nim=${encodeURIComponent(nim)}` : '/app/verifikasi',
      role,
      fallbackPath,
    );
  }
  return withSafeFallback(fallbackPath, role, '/app');
}
