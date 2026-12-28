import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Download, ExternalLink, FileText, Loader2, X } from 'lucide-react';
import { Alert } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import {
  createDemoPdfBlob,
  getPdfBlobFromDb,
  isImageFileName,
} from '../../kp/mahasiswa/shared';
import {
  TA_ANNOUNCEMENTS_UPDATED_EVENT,
  TA_DOC_SETTINGS_UPDATED_EVENT,
  TA_STUDENTS_UPDATED_EVENT,
  taStaffApi,
  type Snapshot,
  type TaCompletionStage,
} from './api';

export const TA_STAFF_BASE = '/app/ta';
export const taStaffPath = (sub = '') => (sub ? `${TA_STAFF_BASE}/${sub}` : TA_STAFF_BASE);

/* ───────────────────────── Gaya Konsisten TA Staff (Identik KP Staff) ───────────────────────── */

export const staffInputCls =
  'w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-800 transition focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100';

export const staffCardInteractiveCls =
  'rounded-xl border border-slate-200 bg-white transition hover:border-blue-500 hover:bg-blue-50/50 active:bg-blue-100/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400';

const staffOutlineBlueBase =
  'inline-flex items-center justify-center gap-1.5 rounded-xl border border-blue-200 bg-white hover:bg-blue-50 hover:border-blue-400 active:bg-blue-100/60 disabled:opacity-50 disabled:cursor-not-allowed font-semibold text-blue-700 transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300';

export const staffBtnCls = {
  primary:
    'inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-700 hover:bg-blue-800 active:bg-blue-900 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2 text-xs sm:text-sm font-bold text-white transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300',
  save:
    'inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2 text-xs sm:text-sm font-bold text-white transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300',
  danger:
    'inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 active:bg-red-800 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2 text-xs sm:text-sm font-bold text-white transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-red-300',
  outlineBlue: `${staffOutlineBlueBase} px-3.5 py-2 text-xs sm:text-sm`,
  outlineBlueSm: `${staffOutlineBlueBase} px-3 py-1.5 text-xs`,
  iconBlue:
    'inline-flex items-center justify-center rounded-lg border border-blue-200 bg-white p-2 text-blue-700 hover:bg-blue-50 hover:border-blue-400 active:bg-blue-100/70 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300',
  iconRed:
    'inline-flex items-center justify-center rounded-lg border border-red-200 bg-white p-2 text-red-600 hover:bg-red-50 hover:border-red-400 active:bg-red-100/70 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-red-300',
};

/* ───────────────────────── Formatters ───────────────────────── */

export const fmtDate = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : '-';

export const fmtDateTime = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '-';

export const fmtSize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/* ───────────────────────── Hooks & Status Bersama ───────────────────────── */

export function useSnapshot() {
  const [data, setData] = useState<Snapshot | null>(() => taStaffApi.getCachedSnapshot());
  const [loading, setLoading] = useState(() => !taStaffApi.getCachedSnapshot());
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async (force = false) => {
    const hasCached = Boolean(taStaffApi.getCachedSnapshot());
    if (!hasCached && !force) {
      setLoading(true);
    }
    try {
      setError(null);
      setData(await taStaffApi.getSnapshot({ force }));
    } catch (err) {
      if (!hasCached) {
        setError(
          err instanceof Error && err.message
            ? err.message
            : 'Data tidak dapat dimuat. Coba lagi.',
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
    const onSync = () => {
      void reload(true);
    };
    window.addEventListener(TA_STUDENTS_UPDATED_EVENT, onSync);
    window.addEventListener(TA_DOC_SETTINGS_UPDATED_EVENT, onSync);
    window.addEventListener(TA_ANNOUNCEMENTS_UPDATED_EVENT, onSync);
    return () => {
      window.removeEventListener(TA_STUDENTS_UPDATED_EVENT, onSync);
      window.removeEventListener(TA_DOC_SETTINGS_UPDATED_EVENT, onSync);
      window.removeEventListener(TA_ANNOUNCEMENTS_UPDATED_EVENT, onSync);
    };
  }, [reload]);

  return { data, loading, error, reload };
}

export function StaffLoadingCard({ text = 'Memuat data…' }: { text?: string }) {
  return (
    <DsSectionCard className="p-4">
      <p className="text-sm text-slate-500">{text}</p>
    </DsSectionCard>
  );
}

export function LoadError({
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
        <button type="button" onClick={onRetry} className={staffBtnCls.outlineBlue}>
          Coba lagi
        </button>
      </div>
    </Alert>
  );
}

export const COMPLETION_STAGE_LABELS: Record<TaCompletionStage, string> = {
  NONE: 'Belum mengajukan',
  STAGE_1_PENDING: 'Tahap 1 · Menunggu Verifikasi',
  STAGE_1_REJECTED: 'Tahap 1 · Perlu Revisi',
  WAITING_STAGE_2: 'Tahap 1 Disetujui · Menunggu Berkas Tahap 2',
  STAGE_2_PENDING: 'Tahap 2 · Menunggu Verifikasi Akhir',
  STAGE_2_REJECTED: 'Tahap 2 · Perlu Revisi',
  COMPLETED: 'Selesai TA',
};

/* ───────────────────────── Popup Konfirmasi Hapus ───────────────────────── */

export function ConfirmPopup({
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
            className={staffBtnCls.outlineBlue}
          >
            Batal
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={staffBtnCls.danger}
          >
            {loading ? 'Memproses…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── Preview / Reader Berkas (PDF / Gambar / Word) ───────────────────────── */

export type StaffPreviewKind = 'pdf' | 'image' | 'word';

export interface StaffPreviewTarget {
  label: string;
  fileName: string;
  url: string;
  kind: StaffPreviewKind;
  size?: number;
  updatedAt?: string;
  isDemo?: boolean;
}

const WORD_EXT_RE = /\.(docx?)$/i;

export function isWordFileName(fileName: string): boolean {
  return WORD_EXT_RE.test(fileName.trim());
}

export function formatFileSizeLabel(bytes?: number): string {
  if (bytes === undefined || !Number.isFinite(bytes) || bytes <= 0) return '-';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

type DecompressionCtor = new (format: string) => TransformStream<Uint8Array, Uint8Array>;

function readUint16LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function readUint32LE(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

async function extractDocxParagraphsFromUrl(url: string): Promise<string[] | null> {
  try {
    const response = await fetch(url);
    const buffer = await response.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    if (bytes.length < 22) return null;

    const minSearch = Math.max(0, bytes.length - 65557);
    let eocdOffset = -1;
    for (let i = bytes.length - 22; i >= minSearch; i -= 1) {
      if (
        bytes[i] === 0x50 &&
        bytes[i + 1] === 0x4b &&
        bytes[i + 2] === 0x05 &&
        bytes[i + 3] === 0x06
      ) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset === -1) return null;

    const cdSize = readUint32LE(bytes, eocdOffset + 12);
    const cdOffset = readUint32LE(bytes, eocdOffset + 16);
    const cdEnd = Math.min(bytes.length, cdOffset + cdSize);

    let cursor = cdOffset;
    let xmlBytes: Uint8Array | null = null;
    const decoder = new TextDecoder();

    while (cursor + 46 <= cdEnd) {
      if (
        bytes[cursor] !== 0x50 ||
        bytes[cursor + 1] !== 0x4b ||
        bytes[cursor + 2] !== 0x01 ||
        bytes[cursor + 3] !== 0x02
      ) {
        break;
      }

      const compressionMethod = readUint16LE(bytes, cursor + 10);
      const compressedSize = readUint32LE(bytes, cursor + 20);
      const nameLen = readUint16LE(bytes, cursor + 28);
      const extraLen = readUint16LE(bytes, cursor + 30);
      const commentLen = readUint16LE(bytes, cursor + 32);
      const localHeaderOffset = readUint32LE(bytes, cursor + 42);
      const entryName = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLen));

      if (entryName === 'word/document.xml') {
        const localNameLen = readUint16LE(bytes, localHeaderOffset + 26);
        const localExtraLen = readUint16LE(bytes, localHeaderOffset + 28);
        const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
        const compressedData = bytes.subarray(dataStart, dataStart + compressedSize);

        if (compressionMethod === 0) {
          xmlBytes = compressedData;
        } else if (compressionMethod === 8) {
          const DS = (
            globalThis as typeof globalThis & { DecompressionStream?: DecompressionCtor }
          ).DecompressionStream;
          if (!DS) return null;
          const decompressedStream = new Blob([compressedData as unknown as BlobPart])
            .stream()
            .pipeThrough(new DS('deflate-raw'));
          const outBuffer = await new Response(decompressedStream).arrayBuffer();
          xmlBytes = new Uint8Array(outBuffer);
        }
        break;
      }

      cursor += 46 + nameLen + extraLen + commentLen;
    }

    if (!xmlBytes) return null;

    const xmlText = decoder.decode(xmlBytes);
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, 'application/xml');
    const paragraphs = Array.from(xmlDoc.getElementsByTagName('w:p'))
      .map((p) =>
        Array.from(p.getElementsByTagName('w:t'))
          .map((t) => t.textContent || '')
          .join('')
          .trim(),
      )
      .filter(Boolean);

    return paragraphs;
  } catch {
    return null;
  }
}

export async function resolveStaffFilePreview(
  fieldKey: string,
  label: string,
  fileName: string,
  sourceData?: Record<string, unknown>,
  options?: {
    directUrl?: string;
    size?: number;
    updatedAt?: string;
  },
): Promise<StaffPreviewTarget> {
  const kind: StaffPreviewKind = isImageFileName(fileName)
    ? 'image'
    : isWordFileName(fileName)
    ? 'word'
    : 'pdf';

  if (options?.directUrl) {
    return {
      label,
      fileName,
      url: options.directUrl,
      kind,
      size: options.size,
      updatedAt: options.updatedAt,
      isDemo: false,
    };
  }

  const dbKey = sourceData?.[`${fieldKey}DbKey`];
  if (typeof dbKey === 'string' && dbKey.length > 0) {
    try {
      const blob = await getPdfBlobFromDb(dbKey);
      if (blob) {
        return {
          label,
          fileName,
          url: URL.createObjectURL(blob),
          kind,
          size: options?.size ?? blob.size,
          updatedAt: options?.updatedAt,
          isDemo: false,
        };
      }
    } catch {
      // Abaikan dan lanjut ke fallback URL
    }
  }

  const dataUrl = sourceData?.[`${fieldKey}DataUrl`];
  if (typeof dataUrl === 'string' && dataUrl.length > 0) {
    return {
      label,
      fileName,
      url: dataUrl,
      kind,
      size: options?.size,
      updatedAt: options?.updatedAt,
      isDemo: false,
    };
  }

  const demoBlob = createDemoPdfBlob(label, fileName);
  return {
    label,
    fileName,
    url: URL.createObjectURL(demoBlob),
    kind: kind === 'word' ? 'word' : 'pdf',
    size: options?.size ?? demoBlob.size,
    updatedAt: options?.updatedAt,
    isDemo: true,
  };
}

export function StaffFileReaderModal({
  preview,
  onClose,
}: {
  preview: StaffPreviewTarget | null;
  onClose: () => void;
}) {
  const [docxParagraphs, setDocxParagraphs] = useState<string[] | null>(null);
  const [docxLoading, setDocxLoading] = useState(false);

  useEffect(() => {
    if (!preview) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (preview.url.startsWith('blob:')) {
        URL.revokeObjectURL(preview.url);
      }
    };
  }, [preview, onClose]);

  useEffect(() => {
    let active = true;
    if (!preview || preview.kind !== 'word') {
      setDocxParagraphs(null);
      setDocxLoading(false);
      return;
    }

    if (!/\.docx$/i.test(preview.fileName)) {
      setDocxParagraphs(null);
      setDocxLoading(false);
      return;
    }

    setDocxLoading(true);
    extractDocxParagraphsFromUrl(preview.url)
      .then((paragraphs) => {
        if (active) setDocxParagraphs(paragraphs);
      })
      .finally(() => {
        if (active) setDocxLoading(false);
      });

    return () => {
      active = false;
    };
  }, [preview]);

  if (!preview) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Pratinjau ${preview.label}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-2xl space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="rounded-xl bg-blue-50 p-2 text-[#1d399c] shrink-0">
              <FileText className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-[#1d399c] truncate">
                {preview.label}
              </h3>
              <p className="text-xs text-slate-500 truncate">
                {preview.fileName}
                {preview.size ? ` · ${formatFileSizeLabel(preview.size)}` : ''}
                {preview.isDemo ? ' · Pratinjau demo (berkas belum diunggah ulang)' : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-[#1d399c] active:bg-blue-100/60 transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-100 overflow-hidden">
          {preview.kind === 'image' ? (
            <div className="flex max-h-[68vh] items-center justify-center p-4 bg-slate-50 overflow-auto">
              <img
                src={preview.url}
                alt={preview.label}
                className="max-h-[62vh] w-auto rounded-lg object-contain shadow-sm"
              />
            </div>
          ) : preview.kind === 'word' ? (
            <div className="max-h-[68vh] min-h-[320px] overflow-y-auto bg-white p-5 sm:p-6">
              {docxLoading ? (
                <div className="flex flex-col items-center justify-center gap-2 py-16 text-slate-500">
                  <Loader2 className="h-6 w-6 animate-spin text-[#1d399c]" />
                  <p className="text-xs sm:text-sm">Membaca isi dokumen Word…</p>
                </div>
              ) : docxParagraphs && docxParagraphs.length > 0 ? (
                <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-slate-50/50 p-5 sm:p-6 space-y-2.5 text-xs sm:text-sm text-slate-800 leading-relaxed">
                  {docxParagraphs.map((paragraph, idx) => (
                    <p key={idx} className="whitespace-pre-wrap">
                      {paragraph}
                    </p>
                  ))}
                </div>
              ) : (
                <div className="mx-auto max-w-lg rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center space-y-2">
                  <FileText className="h-8 w-8 text-[#1d399c] mx-auto" />
                  <p className="text-sm font-bold text-slate-800">{preview.fileName}</p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Pratinjau teks langsung hanya tersedia untuk format <b>.docx</b>. Anda tetap dapat mengunduh dokumen ini untuk dibuka di Microsoft Word atau LibreOffice.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <iframe
              title={preview.label}
              src={preview.url}
              className="h-[68vh] w-full bg-white"
            />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          {preview.kind !== 'word' && (
            <a
              href={preview.url}
              target="_blank"
              rel="noreferrer"
              className={staffBtnCls.outlineBlue}
            >
              <ExternalLink className="h-4 w-4" />
              Buka Tab Baru
            </a>
          )}
          <a href={preview.url} download={preview.fileName} className={staffBtnCls.primary}>
            <Download className="h-4 w-4" />
            Unduh Berkas
          </a>
        </div>
      </div>
    </div>
  );
}
