import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Download, ExternalLink, FileText, Loader2, X } from 'lucide-react';
import { Alert } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import {
  createDemoPdfBlob,
  getPdfBlobFromDb,
  isImageFileName,
} from '../mahasiswa/shared';
import {
  kpStaffApi,
  type CompletionStage,
  type StaffSnapshot,
  type StudentKP,
} from './api';

/* ───────────────────────── Gaya Konsisten KP Staff ───────────────────────── */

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

/* ───────────────────────── Hooks & Status Bersama ───────────────────────── */

export function useSnapshot() {
  const [data, setData] = useState<StaffSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setError(null);
      setData(await kpStaffApi.getSnapshot());
    } catch {
      setError('Data tidak dapat dimuat. Coba lagi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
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

export const COMPLETION_STAGE_LABELS: Record<CompletionStage, string> = {
  NONE: 'Belum mengajukan',
  STAGE_1_PENDING: 'Tahap 1 · Menunggu Verifikasi',
  STAGE_1_REJECTED: 'Tahap 1 · Perlu Revisi',
  WAITING_STAGE_2: 'Tahap 1 Disetujui · Menunggu Berkas Tahap 2',
  STAGE_2_PENDING: 'Tahap 2 · Menunggu Verifikasi Akhir',
  STAGE_2_REJECTED: 'Tahap 2 · Perlu Revisi',
  COMPLETED: 'Selesai KP',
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

    // Cari End of Central Directory (0x06054b50)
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

    const decoder = new TextDecoder('utf-8');
    let pos = cdOffset;
    let xmlText: string | null = null;

    while (pos + 46 <= cdEnd) {
      if (
        bytes[pos] !== 0x50 ||
        bytes[pos + 1] !== 0x4b ||
        bytes[pos + 2] !== 0x01 ||
        bytes[pos + 3] !== 0x02
      ) {
        break;
      }

      const method = readUint16LE(bytes, pos + 10);
      const compressedSize = readUint32LE(bytes, pos + 20);
      const nameLen = readUint16LE(bytes, pos + 28);
      const extraLen = readUint16LE(bytes, pos + 30);
      const commentLen = readUint16LE(bytes, pos + 32);
      const localHeaderOffset = readUint32LE(bytes, pos + 42);

      const entryName = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
      if (entryName === 'word/document.xml') {
        if (localHeaderOffset + 30 > bytes.length) return null;
        const lfNameLen = readUint16LE(bytes, localHeaderOffset + 26);
        const lfExtraLen = readUint16LE(bytes, localHeaderOffset + 28);
        const dataStart = localHeaderOffset + 30 + lfNameLen + lfExtraLen;
        const compressedSlice = bytes.subarray(dataStart, dataStart + compressedSize);

        if (method === 0) {
          xmlText = decoder.decode(compressedSlice);
        } else if (method === 8) {
          const DecompStream = (
            globalThis as unknown as { DecompressionStream?: DecompressionCtor }
          ).DecompressionStream;
          if (!DecompStream) return null;
          const decompressedStream = new Blob([compressedSlice])
            .stream()
            .pipeThrough(new DecompStream('deflate-raw'));
          xmlText = await new Response(decompressedStream).text();
        }
        break;
      }

      pos += 46 + nameLen + extraLen + commentLen;
    }

    if (!xmlText) return null;

    const xmlDoc = new DOMParser().parseFromString(xmlText, 'application/xml');
    if (xmlDoc.getElementsByTagName('parsererror').length > 0) return null;

    const pNodes = Array.from(xmlDoc.getElementsByTagNameNS('*', 'p'));
    const paragraphs: string[] = [];

    for (const pNode of pNodes) {
      const tNodes = Array.from(pNode.getElementsByTagNameNS('*', 't'));
      const line = tNodes.map((n) => n.textContent || '').join('').trim();
      if (line) {
        paragraphs.push(line);
        if (paragraphs.length >= 400) break;
      }
    }

    return paragraphs.length > 0 ? paragraphs : null;
  } catch {
    return null;
  }
}

export async function resolveStaffFilePreview(
  key: string,
  label: string,
  fileName: string,
  extraData?: Record<string, string>,
  meta?: { size?: number; dataUrl?: string; updatedAt?: string },
): Promise<StaffPreviewTarget | null> {
  const cleanName = fileName.trim();
  if (!cleanName) return null;

  const directUrl = meta?.dataUrl || extraData?.[`${key}Url`] || extraData?.[`${key}DataUrl`];
  const isWord =
    isWordFileName(cleanName) ||
    Boolean(directUrl?.startsWith('data:application/msword')) ||
    Boolean(directUrl?.startsWith('data:application/vnd.openxmlformats-officedocument.wordprocessingml'));

  if (directUrl) {
    return {
      label,
      fileName: cleanName,
      url: directUrl,
      kind: isWord
        ? 'word'
        : isImageFileName(cleanName) || directUrl.startsWith('data:image/')
        ? 'image'
        : 'pdf',
      size: meta?.size,
      updatedAt: meta?.updatedAt,
    };
  }

  const storedBlob = await getPdfBlobFromDb(key);
  if (storedBlob) {
    const blobIsWord =
      isWord ||
      storedBlob.type === 'application/msword' ||
      storedBlob.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    return {
      label,
      fileName: cleanName,
      url: URL.createObjectURL(storedBlob),
      kind: blobIsWord
        ? 'word'
        : isImageFileName(cleanName) || storedBlob.type.startsWith('image/')
        ? 'image'
        : 'pdf',
      size: storedBlob.size || meta?.size,
      updatedAt: meta?.updatedAt,
    };
  }

  if (isWord) {
    const demoWordBlob = new Blob([`${label} - ${cleanName}`], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    return {
      label,
      fileName: cleanName,
      url: URL.createObjectURL(demoWordBlob),
      kind: 'word',
      size: meta?.size,
      updatedAt: meta?.updatedAt,
      isDemo: true,
    };
  }

  return {
    label,
    fileName: cleanName,
    url: URL.createObjectURL(createDemoPdfBlob(label, cleanName)),
    kind: 'pdf',
    size: meta?.size,
    updatedAt: meta?.updatedAt,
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
    return () => {
      if (preview?.url.startsWith('blob:')) {
        URL.revokeObjectURL(preview.url);
      }
    };
  }, [preview]);

  useEffect(() => {
    if (!preview) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [preview, onClose]);

  useEffect(() => {
    let active = true;
    setDocxParagraphs(null);

    if (!preview || preview.kind !== 'word' || !preview.fileName.toLowerCase().endsWith('.docx')) {
      setDocxLoading(false);
      return;
    }

    setDocxLoading(true);
    void extractDocxParagraphsFromUrl(preview.url)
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Pratinjau ${preview.label}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#1d399c] truncate">{preview.label}</p>
            <p className="text-xs text-slate-500 truncate">
              {preview.fileName}
              {preview.isDemo ? ' (Pratinjau contoh lokal)' : ''}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={preview.url}
              download={preview.fileName}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh</span>
            </a>
            {preview.kind !== 'word' && (
              <a
                href={preview.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Buka Tab</span>
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700 active:bg-blue-100/70 transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 bg-slate-50">
          {preview.kind === 'image' ? (
            <img
              src={preview.url}
              alt={preview.fileName}
              className="max-h-[65vh] mx-auto rounded-lg border border-slate-200 bg-white object-contain"
            />
          ) : preview.kind === 'word' ? (
            docxLoading ? (
              <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-10 text-sm text-slate-600">
                <Loader2 className="h-4 w-4 animate-spin text-blue-700" />
                Memuat pratinjau isi dokumen Word…
              </div>
            ) : docxParagraphs && docxParagraphs.length > 0 ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-2 text-xs text-slate-700">
                  <span>
                    Pratinjau teks dokumen <b>.DOCX</b>
                    {preview.size ? ` • ${formatFileSizeLabel(preview.size)}` : ''}
                  </span>
                  {preview.updatedAt && (
                    <span className="text-[11px] text-slate-500">
                      Diunggah: {new Date(preview.updatedAt).toLocaleString('id-ID')}
                    </span>
                  )}
                </div>
                <div className="max-h-[55vh] overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 space-y-2.5 text-sm text-slate-800 leading-relaxed shadow-inner">
                  {docxParagraphs.map((paragraph, idx) => (
                    <p key={idx}>{paragraph}</p>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-blue-200 bg-white p-6 text-center space-y-3">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
                  <FileText className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-900">{preview.fileName}</p>
                  <p className="text-xs text-slate-500">
                    Dokumen Microsoft Word ({preview.fileName.toLowerCase().endsWith('.doc') ? '.DOC' : '.DOCX'})
                    {preview.size ? ` • ${formatFileSizeLabel(preview.size)}` : ''}
                  </p>
                  {preview.updatedAt && (
                    <p className="text-[11px] text-slate-400">
                      Diunggah: {new Date(preview.updatedAt).toLocaleString('id-ID')}
                    </p>
                  )}
                </div>
                <p className="mx-auto max-w-md text-xs text-slate-600 leading-relaxed">
                  Isi dokumen tidak dapat dirender langsung oleh browser untuk berkas ini. Silakan
                  unduh berkas untuk memeriksanya di Microsoft Word atau LibreOffice.
                </p>
                <div className="pt-1">
                  <a
                    href={preview.url}
                    download={preview.fileName}
                    className={staffBtnCls.primary}
                  >
                    <Download className="w-4 h-4" />
                    Unduh Berkas Word
                  </a>
                </div>
              </div>
            )
          ) : (
            <iframe
              src={preview.url}
              title={preview.fileName}
              className="h-[65vh] w-full rounded-lg border border-slate-200 bg-white"
            />
          )}
        </div>
      </div>
    </div>
  );
}

export { GradeDocumentPreviewModal } from '../dosen/shared';
export type { StudentKP, StaffSnapshot, CompletionStage };
