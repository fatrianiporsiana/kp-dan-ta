import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Loader2 } from 'lucide-react';
import { ActionPopup, useActionPopup } from '../components/ActionPopup';
import { DsSectionCard } from '../components/DesignSystem';
import { Alert } from '../components/ui';
import { useAuth } from '../Auth';
import {
  NOTIFICATIONS_UPDATED_EVENT,
  fetchNotifications,
  filterNotificationsByRole,
  getCachedNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  resolveNotificationRoute,
  sortNotifications,
  type AppNotification,
} from '../lib/notifications';

export default function Notifications() {
  const { user, role } = useAuth();
  const nav = useNavigate();
  const location = useLocation();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  const userKey = user?.email || user?.nim || user?.name || '';
  const initialCached = getCachedNotifications(userKey);
  const [items, setItems] = useState<AppNotification[]>(() => initialCached?.items ?? []);
  const [loading, setLoading] = useState(!initialCached);
  const [error, setError] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const loadList = useCallback(
    async (force = false) => {
      if (!user || !role) {
        setItems([]);
        setLoading(false);
        return;
      }
      try {
        setError(null);
        const res = await fetchNotifications(userKey, { force, perPage: 100 });
        setItems(res.items);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal memuat notifikasi.');
      } finally {
        setLoading(false);
      }
    },
    [user, role, userKey],
  );

  useEffect(() => {
    void loadList(false);

    let scheduled = false;
    const onUpdated = () => {
      const cached = getCachedNotifications(userKey);
      if (cached) {
        setItems(cached.items);
        return;
      }
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        void loadList(false);
      });
    };
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, onUpdated);
    return () => {
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, onUpdated);
    };
  }, [loadList, userKey]);

  const sortedItems = sortNotifications(filterNotificationsByRole(items, role));
  const unreadCount = sortedItems.filter((item) => !item.read).length;

  const handleClickNotification = (item: AppNotification) => {
    if (!item.read) {
      setItems((prev) =>
        sortNotifications(
          prev.map((entry) => (entry.id === item.id ? { ...entry, read: true } : entry)),
        ),
      );
      void markNotificationRead(item.id, userKey).catch(() => {
        void loadList(true);
      });
    }
    const fallback = location.pathname.startsWith('/app/ta')
      ? '/app/ta/notifikasi'
      : location.pathname.startsWith('/app/prodi')
      ? '/app/prodi/notifikasi'
      : '/app/notifikasi';
    nav(resolveNotificationRoute(item, role, fallback));
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || markingAll) return;
    setMarkingAll(true);
    try {
      const next = await markAllNotificationsRead(userKey);
      if (next.length > 0) {
        setItems(next);
      } else {
        setItems((prev) => sortNotifications(prev.map((item) => ({ ...item, read: true }))));
      }
      showSuccess('Notifikasi Diperbarui', 'Semua notifikasi ditandai sudah dibaca.');
    } catch (err) {
      showError('Gagal Memperbarui', err instanceof Error ? err.message : 'Gagal menandai notifikasi.');
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <>
      <ActionPopup popup={popup} onClose={closePopup} />

      <DsSectionCard className="p-4 sm:p-6 space-y-4 border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <span
              className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
              style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
            >
              <Bell className="w-5 h-5" strokeWidth={2} />
            </span>
            <div>
              <h2 className="font-bold text-lg text-[#0038BC]">Semua Notifikasi</h2>
              <p className="text-xs text-slate-500">
                Notifikasi belum dibaca ditampilkan di paling atas, diikuti notifikasi terbaru.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold border ${
                unreadCount > 0
                  ? 'bg-[#EF8F00]/15 border-[#EF8F00]/35 text-[#c66010]'
                  : 'bg-[#EEEEEE] border-slate-200 text-slate-600'
              }`}
            >
              Belum dibaca: {unreadCount}
            </span>
            <button
              type="button"
              onClick={() => void handleMarkAllRead()}
              disabled={unreadCount === 0 || markingAll}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0038BC] hover:bg-[#002d99] disabled:opacity-45 disabled:cursor-not-allowed px-3.5 py-1.5 text-xs font-bold text-white transition cursor-pointer"
            >
              {markingAll ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCheck className="w-3.5 h-3.5" />
              )}
              <span>Baca semua</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-slate-500">Memuat notifikasi...</div>
        ) : error ? (
          <Alert t="error">{error}</Alert>
        ) : sortedItems.length === 0 ? (
          <Alert t="info">Belum ada notifikasi.</Alert>
        ) : (
          <div className="space-y-2.5">
            {sortedItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleClickNotification(item)}
                className={`w-full text-left rounded-xl border p-3.5 transition cursor-pointer ${
                  item.read
                    ? 'border-slate-200 bg-[#EEEEEE]/50 text-slate-600 hover:bg-[#EEEEEE]'
                    : 'border-[#EF8F00]/45 bg-[#EF8F00]/10 hover:border-[#0038BC] hover:bg-[#0038BC]/5'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <p
                      className={`text-xs sm:text-sm font-bold truncate ${
                        item.read ? 'text-slate-600' : 'text-[#0038BC]'
                      }`}
                    >
                      {item.title}
                    </p>
                    {!item.read ? (
                      <span className="rounded-full bg-[#EF8F00] px-2 py-0.5 text-[10px] font-bold text-white shrink-0">
                        Belum Dibaca
                      </span>
                    ) : (
                      <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600 shrink-0">
                        Sudah Dibaca
                      </span>
                    )}
                  </div>
                  {item.createdAt && (
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {new Date(item.createdAt).toLocaleString('id-ID')}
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
    </>
  );
}
