import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowLeft, Download, X } from 'lucide-react';
import { useAuth } from '../../../Auth';
import { Alert } from '../../../components/ui';
import { DsPrimaryButton, DsSectionCard } from '../../../components/DesignSystem';
import { HttpError } from '../../../lib/http';
import { dosenKpApi, type DosenKpSnapshot } from './api';
import {
  buildPenilaianDocumentHtml,
  downloadPenilaianPdf,
  type StoredKpGradePayload,
} from './penilaianKp';

/* ───────────────────────── Gaya Konsisten KP Dosen ───────────────────────── */

export const dosenInputCls =
  'w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-800 transition focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100';

export const dosenCardInteractiveCls =
  'rounded-2xl border border-slate-200 bg-white transition hover:border-blue-400 hover:bg-blue-50/40 active:bg-blue-100/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300';

const dosenOutlineBlueBase =
  'inline-flex items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-white hover:bg-blue-50 hover:border-blue-400 active:bg-blue-100/60 disabled:opacity-50 disabled:cursor-not-allowed font-semibold text-blue-700 transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300';

export const dosenBtnCls = {
  primary:
    'inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1d399c] hover:bg-blue-800 active:bg-blue-900 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2 text-xs sm:text-sm font-bold text-white transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300',
  save:
    'inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2 text-xs sm:text-sm font-bold text-white transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300',
  danger:
    'inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 active:bg-red-800 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2 text-xs sm:text-sm font-bold text-white transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-red-300',
  outlineBlue: `${dosenOutlineBlueBase} px-3.5 py-2 text-xs sm:text-sm`,
  outlineBlueSm: `${dosenOutlineBlueBase} px-3 py-1.5 text-xs`,
  iconBlue:
    'inline-flex items-center justify-center rounded-lg border border-blue-200 bg-white p-2 text-blue-700 hover:bg-blue-50 hover:border-blue-400 active:bg-blue-100/70 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300',
};

/* ───────────────────────── Hook Snapshot Dosen ───────────────────────── */

const DOSEN_SNAPSHOT_ROLES = new Set([
  'dosen_pembimbing',
  'dosen_penguji',
  'kaprodi',
  'sekprodi',
]);

function resolveSnapshotErrorMessage(err: unknown): string {
  if (err instanceof HttpError) {
    if (err.status === 401) {
      return err.message || 'Sesi berakhir. Silakan masuk kembali.';
    }
    if (err.status === 403) {
      return err.message || 'Anda tidak memiliki akses ke dashboard Dosen KP.';
    }
    if (err.message) return err.message;
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return 'Gagal memuat data bimbingan dan logbook KP.';
}

export function useDosenKpSnapshot() {
  const { user, role } = useAuth();
  const userKey = user?.id ?? user?.name ?? null;
  const [data, setData] = useState<DosenKpSnapshot | null>(() =>
    dosenKpApi.getCachedSnapshot(role, userKey),
  );
  const [loading, setLoading] = useState(() => !dosenKpApi.getCachedSnapshot(role, userKey));
  const [error, setError] = useState<string | null>(null);

  const hasAccess = !role || DOSEN_SNAPSHOT_ROLES.has(role);

  const fetchSnapshot = useCallback(
    async (force: boolean, isCancelled?: () => boolean) => {
      if (!hasAccess) {
        dosenKpApi.invalidateSnapshot();
        setData(null);
        setError('Anda tidak memiliki akses ke dashboard Dosen KP.');
        setLoading(false);
        return;
      }

      const cached = force ? null : dosenKpApi.getCachedSnapshot(role, userKey);
      if (cached) {
        setData(cached);
        setLoading(false);
      }

      try {
        setError(null);
        const fresh = await dosenKpApi.getSnapshot(user?.name, role, {
          force,
          userKey,
        });
        if (!isCancelled?.()) {
          setData(fresh);
        }
      } catch (err) {
        if (isCancelled?.()) {
          return;
        }
        if (err instanceof HttpError && (err.status === 401 || err.status === 403)) {
          dosenKpApi.invalidateSnapshot();
          setData(null);
        }
        setError(resolveSnapshotErrorMessage(err));
      } finally {
        if (!isCancelled?.()) {
          setLoading(false);
        }
      }
    },
    [hasAccess, user?.name, userKey, role],
  );

  const reload = useCallback(() => fetchSnapshot(true), [fetchSnapshot]);

  useEffect(() => {
    let cancelled = false;
    void fetchSnapshot(false, () => cancelled);

    const onFocus = () => {
      if (!cancelled) {
        void fetchSnapshot(true, () => cancelled);
      }
    };
    const onVisibilityChange = () => {
      if (!cancelled && document.visibilityState === 'visible') {
        void fetchSnapshot(true, () => cancelled);
      }
    };

    const onGradeFinalized = () => {
      if (!cancelled) {
        dosenKpApi.invalidateSnapshot();
        void fetchSnapshot(true, () => cancelled);
      }
    };

    window.addEventListener('focus', onFocus);
    window.addEventListener('kp:grade-finalized', onGradeFinalized);
    window.addEventListener('kp:settings-updated', onGradeFinalized);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      cancelled = true;
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('kp:grade-finalized', onGradeFinalized);
      window.removeEventListener('kp:settings-updated', onGradeFinalized);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [fetchSnapshot]);

  return { data, loading, error, reload };
}

/* ───────────────────────── Komponen Bersama Dosen ───────────────────────── */

export function DosenLoadingCard({ text = 'Memuat data dosen KP…' }: { text?: string }) {
  return (
    <DsSectionCard className="p-4 sm:p-5">
      <p className="text-sm text-slate-500">{text}</p>
    </DsSectionCard>
  );
}

export function DosenLoadError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <Alert t="error">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span>{message}</span>
        <button type="button" onClick={onRetry} className={dosenBtnCls.outlineBlue}>
          Coba lagi
        </button>
      </div>
    </Alert>
  );
}

export function DosenSubPageHeader({
  title,
  subtitle,
  onBack,
  rightAction,
}: {
  title: string;
  subtitle?: string;
  onBack: () => void;
  rightAction?: React.ReactNode;
}) {
  return (
    <DsSectionCard className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button type="button" onClick={onBack} className={dosenBtnCls.outlineBlueSm}>
            <ArrowLeft className="w-4 h-4" />
            Kembali
          </button>
          <div className="min-w-0">
            <h2 className="font-bold text-base sm:text-lg text-[#1d399c] truncate">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>}
          </div>
        </div>
        {rightAction}
      </div>
    </DsSectionCard>
  );
}

export function DosenConfirmPopup({
  open,
  title,
  message,
  confirmLabel = 'Hapus',
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, loading, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={() => {
        if (!loading) onCancel();
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <span className="rounded-xl bg-red-50 p-2.5 text-red-600 shrink-0">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold text-slate-900">{title}</h3>
            <p className="mt-1 text-sm text-slate-600 leading-relaxed">{message}</p>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className={dosenBtnCls.outlineBlue}
          >
            Batal
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={dosenBtnCls.danger}
          >
            {loading ? 'Memproses…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function GradeDocumentPreviewModal({
  detail,
  onClose,
}: {
  detail: StoredKpGradePayload | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!detail) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detail, onClose]);

  const srcDoc = useMemo(
    () => (detail ? buildPenilaianDocumentHtml(detail, false) : ''),
    [detail],
  );

  if (!detail) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pratinjau Formulir Penilaian KP"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl rounded-2xl bg-white p-4 sm:p-5 shadow-2xl border border-slate-200 space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-bold text-[#1d399c] truncate">
              Formulir Penilaian Kerja Praktek
            </h3>
            <p className="text-xs text-slate-500 truncate">
              {detail.autoData.nama} ({detail.autoData.nim}) • {detail.jalurKp} • Kurikulum{' '}
              {detail.curriculum}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700 active:bg-blue-100/70 transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-100 overflow-hidden">
          <iframe
            title="Pratinjau Formulir Penilaian KP"
            srcDoc={srcDoc}
            className="h-[65vh] w-full bg-white"
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-1">
          <button type="button" onClick={onClose} className={dosenBtnCls.outlineBlue}>
            Tutup
          </button>
          <DsPrimaryButton
            type="button"
            onClick={() => {
              downloadPenilaianPdf(detail);
            }}
          >
            <Download className="w-4 h-4" />
            Unduh / Cetak PDF
          </DsPrimaryButton>
        </div>
      </div>
    </div>
  );
}
