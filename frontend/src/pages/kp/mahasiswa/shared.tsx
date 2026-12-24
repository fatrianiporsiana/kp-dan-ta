import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { AlertCircle, Check, ChevronDown, Download, ExternalLink, FileCheck2, Upload, X } from 'lucide-react';
import { Card, btnCls } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import { type Status } from '../../../types';
import { kpApi, CITY_OPTIONS, DOSEN_OPTIONS, type Snapshot } from './api';
import { useAuth } from '../../../Auth';
import {
  getKpDocumentSettings,
  formatRentangTanggalIndo,
  DEFAULT_KP_DOC_SETTINGS,
  type UploadedTemplateMeta,
} from '../staff/kpDocumentConfig';

export type Form = Record<string, string>;
export type F = [string, string, string?][];

export const KP_BASE = '/app';

export const kpPath = (sub = '') => {
  const clean = sub.replace(/^\/+/, '');
  if (typeof window !== 'undefined') {
    const match = window.location.pathname.match(/^(.*\/kp\/mahasiswa)(?:\/|$)/);
    if (match) return clean ? `${match[1]}/${clean}` : match[1];
  }
  return clean ? `${KP_BASE}/${clean}` : KP_BASE;
};

function getPublicPrefix(): string {
  if (typeof process !== 'undefined' && process.env && process.env.PUBLIC_URL) {
    return process.env.PUBLIC_URL;
  }
  return '';
}

export const templateUrl = (filename: string) => {
  const publicUrl = getPublicPrefix();
  return `${publicUrl}/templates/${filename}`;
};

export const getBatasWaktuKp = (): string => {
  try {
    const settings = getKpDocumentSettings();
    return formatRentangTanggalIndo(
      settings.tanggalMulaiBimbingan,
      settings.tanggalSelesaiBimbingan,
    );
  } catch {
    return formatRentangTanggalIndo(
      DEFAULT_KP_DOC_SETTINGS.tanggalMulaiBimbingan,
      DEFAULT_KP_DOC_SETTINGS.tanggalSelesaiBimbingan,
    );
  }
};

function resolveUploadedTemplate(
  file: string,
  meta?: UploadedTemplateMeta,
): { href: string; downloadName?: string } {
  if (meta?.dataUrl) {
    return { href: meta.dataUrl, downloadName: meta.name };
  }
  return { href: templateUrl(file) };
}

export const isApprovedStatus = (status?: Status): boolean =>
  status === 'APPROVED' || status === 'COMPLETED';

export function useSnapshot() {
  const { user } = useAuth();
  const [data, setData] = useState<Snapshot | null>(() =>
    kpApi.getCachedSnapshot(user?.nim),
  );
  const [loading, setLoading] = useState(() => !kpApi.getCachedSnapshot(user?.nim));
  const [error, setError] = useState<string | null>(null);

  const fetchSnapshot = useCallback(
    async (force = false) => {
      if (!user?.nim) {
        setLoading(false);
        return;
      }
      const hasCached = Boolean(kpApi.getCachedSnapshot(user.nim));
      if (!hasCached && !force) {
        setLoading(true);
      }
      try {
        setError(null);
        setData(await kpApi.getSnapshot(user.nim, { force }));
      } catch {
        if (!hasCached) {
          setError('Data tidak dapat dimuat.');
        }
      } finally {
        setLoading(false);
      }
    },
    [user?.nim],
  );

  useEffect(() => {
    void fetchSnapshot(false);
  }, [fetchSnapshot]);

  const reload = useCallback(() => fetchSnapshot(true), [fetchSnapshot]);

  return { data, loading, error, reload };
}

export const KP_STAGES = ['Pendaftaran', 'Bimbingan', 'Perpanjangan', 'Penyelesaian'];

export function computeStage(s: Snapshot): number {
  if (s.c2Status === 'COMPLETED' || s.regStatus === 'COMPLETED') return 4;
  if (s.c1Status === 'APPROVED' || s.c1Status === 'PENDING') return 3;
  if (s.extStatus === 'APPROVED' || s.extStatus === 'PENDING') return 2;
  if (s.regStatus === 'APPROVED') return 1;
  if (s.regStatus === 'PENDING') return 0;
  return 0;
}

export function canShowGradeMenu(s: Snapshot): boolean {
  const isCompleted = s.c2Status === 'COMPLETED' || s.regStatus === 'COMPLETED';
  const hasGrade = Boolean(
    s.grade &&
      (s.grade.gradeLetter?.trim() ||
        (s.grade.score !== undefined && String(s.grade.score).trim() !== '')),
  );
  return isCompleted && hasGrade;
}

export const LABELS: Record<Status, string> = {
  NONE: 'Belum ada',
  PENDING: 'Menunggu verifikasi',
  IN_REVIEW: 'Sedang ditinjau',
  APPROVED: 'Disetujui',
  REJECTED: 'Ditolak',
  COMPLETED: 'Selesai',
};

export const TemplateKP = ({ className = '' }: { className?: string }) => {
  const [docSettings, setDocSettings] = useState(() => getKpDocumentSettings());

  useEffect(() => {
    const onUpdate = () => setDocSettings(getKpDocumentSettings());
    window.addEventListener('kp-doc-settings-updated', onUpdate);
    return () => window.removeEventListener('kp-doc-settings-updated', onUpdate);
  }, []);

  const items = [
    {
      label: docSettings.templateKuesioner?.name
        ? `Template Kuesioner (${docSettings.templateKuesioner.name})`
        : 'Template Kuesioner KP (.DOCX)',
      ...resolveUploadedTemplate('kuesioner-kp.docx', docSettings.templateKuesioner),
    },
    {
      label: docSettings.templateFormKp?.name
        ? `Template KP (${docSettings.templateFormKp.name})`
        : 'Template Laporan KP (.DOCX)',
      ...resolveUploadedTemplate('laporan-kp.docx', docSettings.templateFormKp),
    },
  ];

  return (
    <Card className={className}>
      <h3 className="font-bold mb-3">Template KP</h3>
      <div className="flex flex-wrap gap-2">
        {items.map((t) => (
          <a
            key={t.label}
            className={`${btnCls('primary')} inline-flex items-center gap-1.5`}
            href={t.href}
            download={t.downloadName ?? true}
          >
            <Download className="w-4 h-4" />
            {t.label}
          </a>
        ))}
      </div>
    </Card>
  );
};

export const TemplateDownloadCard = ({
  title,
  baseName,
  Icon,
}: {
  title: string;
  baseName: string;
  Icon: React.ElementType;
}) => {
  const [docSettings, setDocSettings] = useState(() => getKpDocumentSettings());

  useEffect(() => {
    const onUpdate = () => setDocSettings(getKpDocumentSettings());
    window.addEventListener('kp-doc-settings-updated', onUpdate);
    return () => window.removeEventListener('kp-doc-settings-updated', onUpdate);
  }, []);

  const uploadedDocx =
    baseName.includes('kuesioner')
      ? docSettings.templateKuesioner
      : baseName.includes('form') || baseName.includes('laporan')
      ? docSettings.templateFormKp
      : undefined;

  const docxTarget = uploadedDocx?.dataUrl
    ? { href: uploadedDocx.dataUrl, downloadName: uploadedDocx.name }
    : { href: templateUrl(`${baseName}.docx`), downloadName: undefined };

  return (
    <Card>
      <div className="flex items-center gap-3 mb-4">
        <span className="bg-primary-50 text-primary-700 rounded-lg p-2">
          <Icon className="w-6 h-6" />
        </span>
        <h3 className="font-bold">{title}</h3>
      </div>
      <div className="grid gap-2">
        <a
          className={`${btnCls('accent')} py-3 inline-flex items-center justify-center gap-2`}
          href={docxTarget.href}
          download={docxTarget.downloadName ?? true}
        >
          <Download className="w-4 h-4" />
          Download Template (.DOCX)
        </a>
        <a
          className={`${btnCls('soft')} py-3 inline-flex items-center justify-center gap-2`}
          href={templateUrl(`${baseName}.pdf`)}
          download
        >
          Unduh PDF (.PDF)
        </a>
      </div>
    </Card>
  );
};

const IDB_NAME = 'kp_pdf_preview_db';
const IDB_STORE = 'files';

export function isPdfFileName(fileName: string): boolean {
  return fileName.trim().toLowerCase().endsWith('.pdf');
}

export function isPdfFile(file: File): boolean {
  return file.type === 'application/pdf' || isPdfFileName(file.name);
}

function openFileDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function savePdfToDb(key: string, file: File): Promise<void> {
  try {
    const db = await openFileDb();
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(file, key);
  } catch {
    // Abaikan jika IndexedDB tidak tersedia
  }
}

export async function getPdfBlobFromDb(key: string): Promise<Blob | null> {
  try {
    const db = await openFileDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as Blob) || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function deletePdfFromDb(key: string): Promise<void> {
  try {
    const db = await openFileDb();
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).delete(key);
  } catch {
    // Abaikan jika IndexedDB tidak tersedia
  }
}

export function getDosenSuggestions(extraNames: (string | undefined)[] = []): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const name of [...DOSEN_OPTIONS, ...extraNames]) {
    const clean = (name || '').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(clean);
    }
  }

  return result;
}

export function createDemoPdfBlob(docLabel: string, fileName: string): Blob {
  const safeText = `${docLabel} - ${fileName}`
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/[()\\]/g, '');
  const stream = `BT /F1 14 Tf 50 720 Td (${safeText}) Tj ET`;
  const obj1 = '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n';
  const obj2 = '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n';
  const obj3 =
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n';
  const obj4 = `4 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj\n`;
  const obj5 = '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n';

  const header = '%PDF-1.4\n';
  const o1 = header.length;
  const o2 = o1 + obj1.length;
  const o3 = o2 + obj2.length;
  const o4 = o3 + obj3.length;
  const o5 = o4 + obj4.length;
  const xrefStart = o5 + obj5.length;

  const pad = (n: number) => String(n).padStart(10, '0');
  const xref =
    `xref\n0 6\n` +
    `0000000000 65535 f \n` +
    `${pad(o1)} 00000 n \n` +
    `${pad(o2)} 00000 n \n` +
    `${pad(o3)} 00000 n \n` +
    `${pad(o4)} 00000 n \n` +
    `${pad(o5)} 00000 n \n` +
    `trailer << /Size 6 /Root 1 0 R >>\n` +
    `startxref\n${xrefStart}\n%%EOF`;

  return new Blob([header + obj1 + obj2 + obj3 + obj4 + obj5 + xref], {
    type: 'application/pdf',
  });
}

const IMAGE_EXT_RE = /\.(png|jpe?g)$/i;
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/jpg', 'image/png']);
const IMAGE_OR_PDF_KEYS = new Set(['bayar']);

export const JALUR_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'Magang', label: 'Magang' },
  { value: 'Magang Rekognisi', label: 'Magang Rekognisi' },
];

export const DOC_INFO: Record<string, { accept: string; badge: string; helper?: string }> = {
  krs: {
    accept: '.pdf,application/pdf',
    badge: 'PDF • Maks 2 MB',
    helper: 'KRS semester berjalan yang mencantumkan mata kuliah Kerja Praktek.',
  },
  bayar: {
    accept: '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png',
    badge: 'PDF / JPG / PNG • Maks 2 MB',
    helper: 'Histori pembayaran terbaru dari Portal atau PUPD.',
  },
};

export const isImageFileName = (fileName: string): boolean =>
  IMAGE_EXT_RE.test(fileName.trim());

export const isValidUploadFileName = (key: string, fileName: string): boolean => {
  const clean = fileName.trim();
  if (!clean) return false;
  return isPdfFileName(clean) || (IMAGE_OR_PDF_KEYS.has(key) && isImageFileName(clean));
};

export const formatIpkFloat = (raw: string | undefined): string => {
  if (!raw?.trim()) return '';
  const num = Number(raw.replace(',', '.'));
  if (Number.isNaN(num)) return raw;
  return Math.min(4, Math.max(0, num)).toFixed(2);
};

export const autoResizeTextarea = (el: HTMLTextAreaElement | null): void => {
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${Math.max(el.scrollHeight, 56)}px`;
};

export function LoadingCard({ text = 'Memuat data…' }: { text?: string }) {
  return (
    <DsSectionCard className="p-4">
      <p className="text-sm text-slate-500">{text}</p>
    </DsSectionCard>
  );
}

export function KpStepper({
  steps,
  currentIndex,
  started = true,
  error = false,
}: {
  steps: string[];
  currentIndex: number;
  started?: boolean;
  error?: boolean;
}) {
  const colWidthPct = steps.length > 0 ? 100 / steps.length : 100;

  return (
    <div className="relative">
      {steps.length > 1 && (
        <div
          aria-hidden="true"
          style={{
            top: '18px',
            left: `${colWidthPct / 2}%`,
            right: `${colWidthPct / 2}%`,
          }}
          className="absolute z-0 h-0.5 bg-slate-200 pointer-events-none"
        />
      )}
      <ol className="relative z-10 flex items-start">
        {steps.map((label, idx) => {
          const done = started && idx < currentIndex;
          const active = started && idx === currentIndex;
          const isError = active && error;

          const dotCls = done
            ? 'bg-emerald-600 text-white'
            : isError
            ? 'bg-red-600 text-white ring-4 ring-red-100'
            : active
            ? 'bg-[#EF8F00] text-white ring-4 ring-[#EF8F00]/20'
            : 'bg-slate-200 text-slate-600';

          return (
            <li key={label} className="flex-1 text-center px-1">
              <div
                className={`mx-auto w-9 h-9 rounded-full grid place-items-center text-xs sm:text-sm font-bold transition ${dotCls}`}
              >
                {done ? (
                  <Check className="w-4 h-4" />
                ) : isError ? (
                  <AlertCircle className="w-4 h-4" />
                ) : (
                  idx + 1
                )}
              </div>
              <p
                className={`mt-2 text-xs font-semibold ${
                  active || done ? 'text-[#0038BC]' : 'text-slate-500'
                }`}
              >
                {label}
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/* ───────────────────────── Form & Autocomplete ───────────────────────── */

export const getInputCls = (val: string | undefined, isAuto = false) => {
  if (isAuto) {
    return 'w-full h-[42px] rounded-lg border border-[#0038BC]/50 bg-[#eef2fa] px-3.5 text-sm font-medium text-[#0038BC] cursor-default hover:border-[#0038BC] focus:outline-none focus:border-[#0038BC] focus:ring-0 focus:shadow-none transition-colors';
  }
  const filled = Boolean(val?.trim());
  return `w-full h-[42px] rounded-lg border px-3.5 text-sm text-slate-800 focus:outline-none focus:ring-0 focus:shadow-none transition-colors ${
    filled
      ? 'border-[#0038BC] bg-[#eef2fa] hover:border-[#0038BC] focus:border-[#0038BC]'
      : 'border-slate-300 bg-white hover:border-[#0038BC] focus:border-[#0038BC]'
  }`;
};

export function FieldLabel({
  label,
  required,
  optional,
}: {
  label: string;
  required?: boolean;
  optional?: boolean;
}) {
  return (
    <div className="mb-1.5">
      <span className="inline-block text-sm font-medium text-slate-700">
        {label}
        {required && <span className="text-red-600 font-bold ml-0.5">*</span>}
        {optional && <span className="text-xs font-normal text-slate-400 ml-1">(Opsional)</span>}
      </span>
    </div>
  );
}

export function ComboInput({
  label,
  required,
  optional,
  value,
  options,
  placeholder,
  autoAdvanceOnPick = true,
  onChange,
  onEnterNext,
  inputRef,
}: {
  label: string;
  required?: boolean;
  optional?: boolean;
  value: string;
  options: string[];
  placeholder?: string;
  autoAdvanceOnPick?: boolean;
  onChange: (val: string) => void;
  onEnterNext?: () => void;
  inputRef?: (el: HTMLInputElement | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const wrapRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  useEffect(() => {
    const onOut = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        setActiveIdx(-1);
      }
    };
    document.addEventListener('mousedown', onOut);
    return () => document.removeEventListener('mousedown', onOut);
  }, []);

  const q = value.trim().toLowerCase();
  const filtered = q ? options.filter((o) => o.toLowerCase().includes(q)) : options;

  const pick = (opt: string) => {
    onChange(opt);
    setOpen(false);
    setActiveIdx(-1);
    if (autoAdvanceOnPick) setTimeout(() => onEnterNext?.(), 0);
  };

  return (
    <div ref={wrapRef} className="relative">
      <FieldLabel label={label} required={required} optional={optional} />
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          autoComplete="off"
          value={value}
          placeholder={placeholder || 'Ketik atau pilih dari daftar...'}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setActiveIdx(-1);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
              setActiveIdx(-1);
              return;
            }
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setOpen(true);
              setActiveIdx((prev) => (filtered.length ? Math.min(prev + 1, filtered.length - 1) : -1));
              return;
            }
            if (e.key === 'ArrowUp') {
              e.preventDefault();
              setOpen(true);
              setActiveIdx((prev) => (filtered.length ? Math.max(prev - 1, 0) : -1));
              return;
            }
            if (e.key !== 'Enter') return;
            e.preventDefault();
            if (open && filtered.length > 0) {
              const targetOpt = activeIdx >= 0 && activeIdx < filtered.length ? filtered[activeIdx] : filtered[0];
              pick(targetOpt);
              return;
            }
            if (autoAdvanceOnPick) onEnterNext?.();
          }}
          className={`${getInputCls(value)} pr-9`}
        />
        <button
          type="button"
          tabIndex={-1}
          aria-label="Tampilkan pilihan"
          onClick={() => {
            setOpen((p) => !p);
            setActiveIdx(-1);
          }}
          className="absolute inset-y-0 right-0 px-2.5 flex items-center text-slate-400 hover:text-[#0038BC] cursor-pointer"
        >
          <ChevronDown
            className={`w-4 h-4 transition-transform ${open ? 'rotate-180 text-[#0038BC]' : ''}`}
          />
        </button>
      </div>

      {open && filtered.length > 0 && (
        <ul
          id={listboxId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-[#0038BC]/25 bg-white py-1 shadow-lg text-sm"
        >
          {filtered.map((opt, idx) => {
            const selected = value.trim().toLowerCase() === opt.toLowerCase();
            const highlighted = idx === activeIdx;
            return (
              <li key={opt} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pick(opt);
                  }}
                  className={`w-full text-left px-3.5 py-2 transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[#0038BC] text-white font-medium'
                      : highlighted
                      ? 'bg-[#e9effb] text-[#0038BC] font-medium'
                      : 'text-slate-700 hover:bg-[#e9effb] hover:text-[#0038BC]'
                  }`}
                >
                  {opt}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function CityAutocomplete(
  props: Omit<React.ComponentProps<typeof ComboInput>, 'options' | 'placeholder'> & {
    placeholder?: string;
  },
) {
  const [options, setOptions] = useState<string[]>(CITY_OPTIONS);

  useEffect(() => {
    const q = props.value.trim();
    if (!q) {
      setOptions(CITY_OPTIONS);
      return;
    }

    let active = true;
    const timer = window.setTimeout(() => {
      kpApi
        .getCityOptions(q)
        .then((list) => {
          if (!active) return;
          setOptions(list.length > 0 ? list : CITY_OPTIONS);
        })
        .catch(() => {
          if (active) setOptions(CITY_OPTIONS);
        });
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [props.value]);

  return (
    <ComboInput
      {...props}
      options={options}
      placeholder={props.placeholder || 'Ketik atau pilih kota/kabupaten...'}
    />
  );
}

/* ───────────────────────── Upload & File Validation ───────────────────────── */

export const MAX_UPLOAD_MB = 2;

async function hasPdfMagicHeader(file: File): Promise<boolean> {
  try {
    const buf = await file.slice(0, 5).arrayBuffer();
    return new TextDecoder('ascii').decode(buf) === '%PDF-';
  } catch {
    return file.type === 'application/pdf' && isPdfFileName(file.name);
  }
}

async function hasImageMagicHeader(file: File): Promise<boolean> {
  try {
    const bytes = new Uint8Array(await file.slice(0, 4).arrayBuffer());
    const isJpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    const isPng =
      bytes.length >= 4 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47;
    return isJpeg || isPng;
  } catch {
    return ALLOWED_IMAGE_MIMES.has(file.type);
  }
}

export async function validateUploadFile(
  file: File,
  {
    label,
    allowImage = false,
    maxMb = MAX_UPLOAD_MB,
  }: {
    label: string;
    allowImage?: boolean;
    maxMb?: number;
  },
): Promise<string | null> {
  const pdfName = isPdfFileName(file.name);
  const imgName = isImageFileName(file.name);

  if (!pdfName && !(allowImage && imgName)) {
    return allowImage
      ? `Berkas "${label}" harus berformat PDF atau gambar (.pdf, .jpg, .jpeg, .png).`
      : `Berkas "${label}" harus berformat PDF (.pdf).`;
  }

  if (file.size > maxMb * 1024 * 1024) {
    return `Ukuran berkas "${label}" maksimal ${maxMb} MB.`;
  }

  if (pdfName) {
    const mimeOk = file.type === 'application/pdf';
    const headerOk = await hasPdfMagicHeader(file);
    if (!mimeOk || !headerOk) {
      return `Berkas "${label}" bukan file PDF yang valid (application/pdf).`;
    }
    return null;
  }

  if (allowImage && imgName) {
    const mimeOk = !file.type || ALLOWED_IMAGE_MIMES.has(file.type.toLowerCase());
    const headerOk = await hasImageMagicHeader(file);
    if (!mimeOk || !headerOk) {
      return `MIME type berkas gambar "${label}" harus JPG/JPEG atau PNG yang valid.`;
    }
  }

  return null;
}

export function UploadFileCard({
  label,
  helperText,
  badgeText,
  fileName,
  allowImage = false,
  maxMb = MAX_UPLOAD_MB,
  onSelectFile,
  onPreview,
  onClear,
}: {
  label: string;
  helperText?: string;
  badgeText?: string;
  fileName: string;
  allowImage?: boolean;
  maxMb?: number;
  onSelectFile: (file: File | null, error: string | null) => void;
  onPreview?: () => void;
  onClear?: () => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [checking, setChecking] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);
  const cleanName = fileName.trim();
  const hasFile =
    Boolean(cleanName) &&
    (isPdfFileName(cleanName) || (allowImage && isImageFileName(cleanName)));

  useEffect(() => {
    return () => {
      if (thumbUrl?.startsWith('blob:')) URL.revokeObjectURL(thumbUrl);
    };
  }, [thumbUrl]);

  useEffect(() => {
    if (!hasFile && thumbUrl) {
      URL.revokeObjectURL(thumbUrl);
      setThumbUrl(null);
    }
  }, [hasFile, thumbUrl]);

  const resolvedBadge =
    badgeText || (allowImage ? `PDF / JPG / PNG • Maks ${maxMb} MB` : `PDF • Maks ${maxMb} MB`);
  const accept = allowImage
    ? '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png'
    : '.pdf,application/pdf';

  const handlePicked = async (file: File | null) => {
    if (!file) {
      setThumbUrl(null);
      onSelectFile(null, null);
      return;
    }
    setChecking(true);
    const errMsg = await validateUploadFile(file, { label, allowImage, maxMb });
    setChecking(false);

    if (errMsg) {
      if (inputRef.current) inputRef.current.value = '';
      setThumbUrl(null);
      onSelectFile(null, errMsg);
      return;
    }

    if (file.type.startsWith('image/') || isImageFileName(file.name)) {
      const nextUrl = URL.createObjectURL(file);
      setThumbUrl(nextUrl);
    } else {
      setThumbUrl(null);
    }

    onSelectFile(file, null);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div
      onClick={() => {
        if (hasFile && !checking) onPreview?.();
      }}
      onDragOver={(e) => {
        e.preventDefault();
        if (!dragging) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const dropped = e.dataTransfer.files?.[0] || null;
        void handlePicked(dropped);
      }}
      className={`h-full min-h-37 flex flex-col justify-between rounded-2xl border p-4 transition-colors gap-2.5 ${
        dragging
          ? 'border-[#0038BC] bg-[#e9effb]'
          : hasFile
          ? 'border-[#0038BC] bg-[#eef2fa] hover:bg-[#e9effb] cursor-pointer'
          : 'border-slate-300 bg-slate-50/80 hover:border-[#0038BC] hover:bg-[#eef2fa]/60'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5 min-w-0">
          <span className="block text-xs sm:text-sm font-bold text-slate-800">
            {label} <span className="text-red-600">*</span>
          </span>
          {helperText && <p className="text-xs text-slate-500">{helperText}</p>}
        </div>
        <span className="rounded-md bg-white border border-slate-200 px-2 py-0.5 text-[11px] font-semibold text-[#0038BC] shrink-0">
          {resolvedBadge}
        </span>
      </div>

      <div className="flex items-center gap-3 rounded-xl border border-slate-300 bg-white px-3 py-2">
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          onChange={(e) => {
            const picked = e.target.files?.[0] || null;
            void handlePicked(picked);
          }}
          className="hidden"
        />
        <button
          type="button"
          disabled={checking}
          onClick={(e) => {
            e.stopPropagation();
            inputRef.current?.click();
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0038BC] hover:bg-[#002a8f] disabled:opacity-50 px-3 py-1.5 text-xs font-semibold text-white shrink-0 transition cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>{checking ? 'Memeriksa...' : 'Choose File'}</span>
        </button>
        <span
          className={`text-xs truncate ${
            hasFile
              ? 'font-bold text-[#0038BC] underline decoration-blue-200'
              : 'text-slate-500'
          }`}
          title={cleanName || 'Seret & lepas atau pilih berkas'}
        >
          {hasFile ? cleanName : 'Seret & lepas berkas atau pilih file'}
        </span>
        <div className="ml-auto flex items-center gap-1.5 shrink-0">
          {hasFile && <FileCheck2 className="w-4 h-4 text-[#0038BC]" />}
          {hasFile && onClear && (
            <button
              type="button"
              aria-label={`Hapus ${label}`}
              onClick={(e) => {
                e.stopPropagation();
                if (inputRef.current) inputRef.current.value = '';
                setThumbUrl(null);
                onClear();
              }}
              className="rounded-md p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {hasFile && thumbUrl && (
        <div className="flex items-center gap-3 rounded-xl border border-blue-200 bg-white p-2">
          <img
            src={thumbUrl}
            alt={cleanName}
            className="h-16 w-16 rounded-lg object-cover border border-slate-200 shrink-0"
          />
          <div className="min-w-0 text-xs">
            <p className="font-semibold text-[#0038BC] truncate">Pratinjau Gambar</p>
            <p className="text-[11px] text-slate-500">Klik kartu ini untuk memperbesar gambar.</p>
          </div>
        </div>
      )}
    </div>
  );
}

export interface SummaryDocItem {
  key: string;
  label: string;
  fileName?: string;
  onClick?: () => void;
}

export function SummaryDocsCard({
  title,
  submittedAt,
  extraRows,
  docs,
}: {
  title: string;
  submittedAt?: string;
  extraRows?: ReadonlyArray<{ label: string; value: string }>;
  docs: ReadonlyArray<SummaryDocItem>;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <p className="text-xs font-bold uppercase tracking-wider text-[#0038BC]">{title}</p>
        {submittedAt && (
          <span className="text-[11px] text-slate-500">
            Dikirim: {new Date(submittedAt).toLocaleString('id-ID')}
          </span>
        )}
      </div>

      <div className="divide-y divide-slate-200">
        {extraRows?.map((row) => (
          <div key={row.label} className="px-4 py-3">
            <p className="text-xs font-medium text-slate-500">{row.label}</p>
            <p className="mt-1 text-sm font-medium text-slate-800 whitespace-pre-line">
              {row.value || '-'}
            </p>
          </div>
        ))}

        {docs.map(({ key, label, fileName, onClick }) => {
          const cleanName = (fileName || '').trim();
          const hasFile = Boolean(cleanName) && cleanName !== '-';
          return (
            <button
              key={key}
              type="button"
              disabled={!hasFile}
              onClick={onClick}
              className={`w-full px-4 py-3 text-left flex items-start gap-3 transition ${
                hasFile
                  ? 'bg-white hover:bg-[#EEEEEE]/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0038BC]/30 cursor-pointer'
                  : 'bg-slate-50/70 cursor-not-allowed'
              }`}
            >
              <FileCheck2
                className={`w-4 h-4 mt-0.5 shrink-0 ${
                  hasFile ? 'text-[#EF8F00]' : 'text-slate-400'
                }`}
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-slate-500">{label}</p>
                <p
                  className={`mt-0.5 text-sm font-semibold ${
                    hasFile ? 'text-[#0038BC] break-all sm:truncate' : 'text-slate-400'
                  }`}
                  title={cleanName || 'Belum ada berkas'}
                >
                  {cleanName || 'Belum ada berkas'}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ───────────────────────── Preview / Reader Modal ───────────────────────── */

export interface PreviewTarget {
  label: string;
  fileName: string;
  url: string;
  isDemo?: boolean;
  isImage?: boolean;
}

export function createFilePreviewTarget(
  label: string,
  fileName: string,
  pickedFile?: File | null,
): PreviewTarget {
  if (pickedFile) {
    return {
      label,
      fileName: pickedFile.name || fileName,
      url: URL.createObjectURL(pickedFile),
      isImage: pickedFile.type.startsWith('image/') || isImageFileName(pickedFile.name),
    };
  }
  return {
    label,
    fileName,
    url: URL.createObjectURL(createDemoPdfBlob(label, fileName)),
    isDemo: true,
    isImage: false,
  };
}

export async function resolveFilePreview(
  key: string,
  label: string,
  fileName: string,
  regData?: Form,
): Promise<PreviewTarget | null> {
  if (!fileName) return null;
  const docId = regData?.[`${key}DocId`];
  if (docId) {
    try {
      const blobUrl = await kpApi.fetchDocumentBlobUrl(docId);
      return {
        label,
        fileName,
        url: blobUrl,
        isImage: isImageFileName(fileName),
      };
    } catch {
      // Fallback ke sumber lokal bila unduhan gagal
    }
  }

  const backendUrl = regData?.[`${key}Url`] || regData?.[`${key}DataUrl`];
  if (backendUrl) {
    return {
      label,
      fileName,
      url: backendUrl,
      isImage: isImageFileName(fileName) || backendUrl.startsWith('data:image/'),
    };
  }

  const storedBlob = await getPdfBlobFromDb(key);
  if (storedBlob) {
    return {
      label,
      fileName,
      url: URL.createObjectURL(storedBlob),
      isImage: isImageFileName(fileName) || storedBlob.type.startsWith('image/'),
    };
  }

  return createFilePreviewTarget(label, fileName);
}

export function FileReaderModal({
  preview,
  onClose,
}: {
  preview: PreviewTarget | null;
  onClose: () => void;
}) {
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

  if (!preview) return null;

  const showAsImage =
    Boolean(preview.isImage) ||
    isImageFileName(preview.fileName) ||
    preview.url.startsWith('data:image/');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Baca ${preview.label}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#0038BC] truncate">{preview.label}</p>
            <p className="text-xs text-slate-500 truncate">
              {preview.fileName}
              {preview.isDemo ? ' (Pratinjau contoh lokal)' : ''}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={preview.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-[#0038BC] hover:bg-blue-100 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Buka Tab</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-blue-700 active:bg-blue-100/70 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="p-4 bg-slate-100">
          {showAsImage ? (
            <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white p-3">
              <img
                src={preview.url}
                alt={preview.fileName}
                className="max-h-[70vh] w-auto object-contain rounded-lg"
              />
            </div>
          ) : (
            <iframe
              src={preview.url}
              title={preview.fileName}
              className="h-[70vh] w-full rounded-xl border border-slate-200 bg-white"
            />
          )}
        </div>
      </div>
    </div>
  );
}
