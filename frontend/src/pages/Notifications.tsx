import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { DsSectionCard } from '../components/DesignSystem';
import { Alert } from '../components/ui';
import { useAuth } from '../Auth';
import { useDb } from '../store';
import {
  loadKpNotifications,
  markKpNotificationReadById,
  type KpNotification,
} from './kp/mahasiswa/api';
import {
  loadTaNotifications,
  markTaNotificationReadById,
  type TaNotification,
} from './ta/staff/api';

interface UnifiedNotifItem {
  id: string;
  source: 'kp' | 'ta' | 'db';
  rawId: string | number;
  title: string;
  text: string;
  at: string;
  read: boolean;
  orderIndex: number;
  nim?: string;
  to?: string;
}

function resolveTarget(
  item: { title: string; text: string; to?: string; nim?: string },
  role?: string | null,
): string {
  const extractedNim = item.nim || `${item.title} ${item.text}`.match(/\((\d{5,})\)/)?.[1];

  if (item.to) {
    if (
      role !== 'mahasiswa' &&
      (item.to.startsWith('/app/verifikasi') ||
        item.to.startsWith('/app/perpanjangan-kp') ||
        item.to.startsWith('/app/penyelesaian-kp')) &&
      extractedNim &&
      !item.to.includes('nim=')
    ) {
      const sep = item.to.includes('?') ? '&' : '?';
      return `${item.to}${sep}nim=${encodeURIComponent(extractedNim)}`;
    }
    return item.to;
  }

  const lower = `${item.title} ${item.text}`.toLowerCase();
  if (lower.includes('perpanjangan')) {
    if (role === 'mahasiswa') return '/app/perpanjangan';
    return extractedNim
      ? `/app/perpanjangan-kp?nim=${encodeURIComponent(extractedNim)}`
      : '/app/perpanjangan-kp';
  }
  if (lower.includes('penyelesaian') || lower.includes('selesai')) {
    if (role === 'mahasiswa') return '/app/penyelesaian';
    return extractedNim
      ? `/app/penyelesaian-kp?nim=${encodeURIComponent(extractedNim)}`
      : '/app/penyelesaian-kp';
  }
  if (lower.includes('pendaftaran') || lower.includes('daftar')) {
    if (role === 'mahasiswa') return '/app/pendaftaran';
    return extractedNim
      ? `/app/verifikasi?nim=${encodeURIComponent(extractedNim)}`
      : '/app/verifikasi';
  }
  if (lower.includes('logbook')) {
    return '/app/logbook';
  }
  if (lower.includes('nilai')) {
    return '/app/nilai';
  }
  return '/app';
}

export default function Notifications() {
  const { user, mod, role } = useAuth();
  const nav = useNavigate();
  const location = useLocation();
  const [db, upd] = useDb();
  const [moduleItems, setModuleItems] = useState<Array<KpNotification | TaNotification>>([]);

  const isTaActive = mod === 'ta' || location.pathname.startsWith('/app/ta');

  const reloadNotifs = useCallback(() => {
    if (!user || !role) {
      setModuleItems([]);
      return;
    }
    const all = isTaActive ? loadTaNotifications() : loadKpNotifications();
    if (role === 'mahasiswa') {
      setModuleItems(all.filter((n) => n.target === 'mahasiswa' && (!n.nim || n.nim === user.nim)));
    } else if (role === 'kaprodi' || role === 'sekprodi') {
      setModuleItems(all.filter((n) => n.target === 'prodi' || n.target === 'staff'));
    } else if (role.startsWith('dosen')) {
      setModuleItems(all.filter((n) => n.target === 'dosen'));
    } else {
      setModuleItems(all.filter((n) => n.target === 'staff'));
    }
  }, [user, role, isTaActive]);

  useEffect(() => {
    reloadNotifs();
  }, [reloadNotifs]);

  const dbItems: UnifiedNotifItem[] = !isTaActive
    ? (Array.isArray(db?.notifs) ? db.notifs : []).map((n, idx) => {
        const rawNotif = n as { id: number | string; text: string; at?: string; read?: boolean };
        return {
          id: `db-${String(rawNotif.id)}-${idx}`,
          source: 'db',
          rawId: rawNotif.id,
          title: 'Notifikasi',
          text: rawNotif.text,
          at: rawNotif.at || '',
          read: Boolean(rawNotif.read),
          orderIndex: idx + 10000,
        };
      })
    : [];

  const combined: UnifiedNotifItem[] = [
    ...moduleItems.map((n, idx) => ({
      id: n.id,
      source: (isTaActive ? 'ta' : 'kp') as 'ta' | 'kp',
      rawId: n.id,
      title: n.title,
      text: n.body,
      at: n.at,
      read: Boolean(n.read),
      orderIndex: idx,
      nim: n.nim,
      to: n.to,
    })),
    ...dbItems,
  ].sort((a, b) => {
    const ta = a.at ? new Date(a.at).getTime() : 0;
    const tb = b.at ? new Date(b.at).getTime() : 0;
    if (ta !== tb) return tb - ta;
    return a.orderIndex - b.orderIndex;
  });

  const unreadCount = combined.filter((item) => !item.read).length;

  const handleClickNotification = (item: UnifiedNotifItem) => {
    if (!item.read) {
      if (item.source === 'ta') {
        markTaNotificationReadById(String(item.rawId));
      } else if (item.source === 'kp') {
        markKpNotificationReadById(String(item.rawId));
      } else {
        upd((prev) => ({
          ...prev,
          notifs: (prev.notifs || []).map((n) =>
            String(n.id) === String(item.rawId) ? { ...n, read: true } : n,
          ),
        }));
      }
      reloadNotifs();
    }
    nav(resolveTarget(item, role));
  };

  return (
    <DsSectionCard className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-orange-50 text-[#e07016] p-2.5">
            <Bell className="w-5 h-5" />
          </span>
          <div>
            <h2 className="font-bold text-lg text-[#1d399c]">Semua Notifikasi</h2>
            <p className="text-xs text-slate-500">
              Seluruh notifikasi ditampilkan dengan urutan terbaru di paling atas.
            </p>
          </div>
        </div>

        <span
          className={`rounded-full px-3 py-1 text-xs font-bold border ${
            unreadCount > 0
              ? 'bg-orange-50 border-orange-300 text-[#c66010]'
              : 'bg-slate-100 border-slate-200 text-slate-600'
          }`}
        >
          Belum dibaca: {unreadCount}
        </span>
      </div>

      {combined.length === 0 ? (
        <Alert t="info">Belum ada notifikasi.</Alert>
      ) : (
        <div className="space-y-2.5">
          {combined.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleClickNotification(item)}
              className={`w-full text-left rounded-xl border p-3.5 transition cursor-pointer ${
                item.read
                  ? 'border-slate-200 bg-slate-50/50 text-slate-600 hover:bg-slate-100'
                  : 'border-orange-300 bg-orange-50/70 hover:bg-blue-50 hover:border-[#1d399c] shadow-2xs'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <p
                    className={`text-xs sm:text-sm font-bold truncate ${
                      item.read ? 'text-slate-600' : 'text-[#1d399c]'
                    }`}
                  >
                    {item.title}
                  </p>
                  {!item.read ? (
                    <span className="rounded-full bg-[#e07016] px-2 py-0.5 text-[10px] font-bold text-white shrink-0">
                      Belum Dibaca
                    </span>
                  ) : (
                    <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600 shrink-0">
                      Sudah Dibaca
                    </span>
                  )}
                </div>
                {item.at && (
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {new Date(item.at).toLocaleString('id-ID')}
                  </span>
                )}
              </div>
              <p
                className={`text-xs mt-1 ${
                  item.read ? 'text-slate-500' : 'text-slate-800 font-medium'
                }`}
              >
                {item.text}
              </p>
            </button>
          ))}
        </div>
      )}
    </DsSectionCard>
  );
}