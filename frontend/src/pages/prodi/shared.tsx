import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Info,
  Loader2,
  ShieldCheck,
  UserRound,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../Auth';
import {
  prodiApi,
  type Lecturer,
  type ProdiSnapshotScope,
  type Snapshot,
} from './api';

/* ───────────────────────── Path helper ───────────────────────── */

export const PRODI_BASE = '/app/prodi';
export const prodiPath = (sub = '') => (sub ? `${PRODI_BASE}/${sub}` : PRODI_BASE);

export const TA_PRODI_BASE = '/app/ta/prodi';
export const taProdiPath = (sub = '') => (sub ? `${TA_PRODI_BASE}/${sub}` : '/app/ta');

export const cn = (...c: Array<string | false | null | undefined>) =>
  c.filter(Boolean).join(' ');

/* ───────────────────────── Format ───────────────────────── */

export const fmtDate = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '-';

/* ───────────────────────── Hooks ───────────────────────── */

export function useSnapshot(scope: ProdiSnapshotScope = 'all') {
  const { role, user } = useAuth();
  const initialCached = prodiApi.getCachedSnapshot(role, user, scope);
  const [data, setData] = useState<Snapshot | null>(initialCached);
  const [loading, setLoading] = useState(!initialCached);
  const [error, setError] = useState<string | null>(null);
  const inFlightReloadRef = useRef(false);

  const reload = useCallback(
    async (force = false) => {
      if (force && inFlightReloadRef.current) {
        return;
      }
      if (force) {
        inFlightReloadRef.current = true;
      }
      try {
        setError(null);
        setData(await prodiApi.getSnapshot(role, user, { force, scope }));
      } catch {
        setError('Data tidak dapat dimuat. Coba lagi.');
      } finally {
        if (force) {
          inFlightReloadRef.current = false;
        }
        setLoading(false);
      }
    },
    [role, user, scope],
  );

  useEffect(() => {
    void reload(false);

    let scheduled = false;
    const onInvalidate = () => {
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        void reload(false);
      });
    };
    window.addEventListener('kp:grade-finalized', onInvalidate);
    window.addEventListener('kp:prodi-mutated', onInvalidate);
    window.addEventListener('kp:settings-updated', onInvalidate);
    window.addEventListener('ta:snapshot-updated', onInvalidate);
    return () => {
      window.removeEventListener('kp:grade-finalized', onInvalidate);
      window.removeEventListener('kp:prodi-mutated', onInvalidate);
      window.removeEventListener('kp:settings-updated', onInvalidate);
      window.removeEventListener('ta:snapshot-updated', onInvalidate);
    };
  }, [reload]);

  return { data, loading, error, reload: () => reload(true) };
}

/** Debounce untuk search */
export function useDebounce<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

/* ───────────────────────── Layout ───────────────────────── */

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1d399c]">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-xs sm:text-sm text-slate-600">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Card({
  title,
  children,
  className,
  aside,
}: {
  title?: string;
  children: ReactNode;
  className?: string;
  aside?: ReactNode;
}) {
  return (
    <section
      className={cn(
        'bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden',
        className,
      )}
    >
      {title && (
        <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 bg-slate-50/70">
          <h2 className="text-sm sm:text-base font-bold text-[#1d399c]">{title}</h2>
          {aside}
        </header>
      )}
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

export function PageLoader({ label = 'Memuat data…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-24 text-sm text-slate-500" role="status">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> {label}
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <p className="font-medium text-slate-900">{title}</p>
      {children && <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">{children}</p>}
    </div>
  );
}

export function Page({ children }: { children: ReactNode }) {
  return <div className="mx-auto w-full max-w-6xl space-y-5">{children}</div>;
}

/* ───────────────────────── Button ───────────────────────── */

type Variant = 'primary' | 'action' | 'outline' | 'danger' | 'ghost';

const variantCls: Record<Variant, string> = {
  primary:
    'bg-[#1d399c] text-white hover:bg-blue-800 active:bg-blue-900 focus-visible:ring-blue-300',
  action:
    'bg-[#e07016] text-white hover:bg-[#c66010] active:bg-[#b5550c] focus-visible:ring-orange-300',
  outline:
    'border border-blue-200 bg-white text-blue-700 hover:bg-blue-50 hover:border-blue-400 active:bg-blue-100/60 focus-visible:ring-blue-300',
  danger: 'bg-red-600 text-white hover:bg-red-700 active:bg-red-800 focus-visible:ring-red-300',
  ghost: 'text-[#1d399c] hover:bg-blue-50 active:bg-blue-100/60 focus-visible:ring-blue-200',
};

const baseBtn =
  'inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition-colors focus:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer';

export function Button({
  variant = 'action',
  loading,
  icon,
  children,
  className,
  disabled,
  type = 'button',
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  loading?: boolean;
  icon?: ReactNode;
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(baseBtn, variantCls[variant], className)}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
}

/* ───────────────────────── Alert ───────────────────────── */

type AlertTone = 'info' | 'warning' | 'danger' | 'success';

const alertStyle: Record<AlertTone, { cls: string; icon: ReactNode }> = {
  info: { cls: 'border-blue-200 bg-blue-50 text-blue-900', icon: <Info className="h-4 w-4" /> },
  warning: { cls: 'border-amber-200 bg-amber-50 text-amber-900', icon: <AlertCircle className="h-4 w-4" /> },
  danger: { cls: 'border-red-300 bg-red-50 text-red-900', icon: <XCircle className="h-4 w-4" /> },
  success: { cls: 'border-emerald-200 bg-emerald-50 text-emerald-900', icon: <CheckCircle2 className="h-4 w-4" /> },
};

export function Alert({
  tone = 'info',
  title,
  children,
}: {
  tone?: AlertTone;
  title?: string;
  children?: ReactNode;
}) {
  const s = alertStyle[tone];
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn('flex gap-3 rounded-md border px-4 py-3 text-sm', s.cls)}
    >
      <span className="mt-0.5 shrink-0">{s.icon}</span>
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={title ? 'mt-0.5' : ''}>{children}</div>}
      </div>
    </div>
  );
}

export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Alert
      tone="danger"
      title="Gagal memuat"
    >
      {message}
      <div className="mt-2">
        <Button variant="outline" onClick={onRetry}>
          Coba lagi
        </Button>
      </div>
    </Alert>
  );
}

/* ───────────────────────── Badge ───────────────────────── */

export function StageBadge({ stage }: { stage: string }) {
  const map: Record<string, { cls: string; label: string }> = {
    PENDAFTARAN: { cls: 'bg-slate-100 text-slate-700', label: 'Pendaftaran' },
    BIMBINGAN: { cls: 'bg-blue-100 text-[#1d399c]', label: 'Bimbingan' },
    PENYELESAIAN: { cls: 'bg-amber-100 text-amber-800', label: 'Penyelesaian' },
    SELESAI: { cls: 'bg-emerald-100 text-emerald-800', label: 'Selesai' },
  };
  const s = map[stage] ?? { cls: 'bg-slate-100 text-slate-700', label: stage };
  return <span className={cn('rounded-full px-2.5 py-1 text-xs font-semibold', s.cls)}>{s.label}</span>;
}

export function GradeBadge({ grade }: { grade?: string }) {
  if (!grade || grade === '-') return <span className="text-xs text-slate-400">-</span>;
  const cls =
    grade === 'A' || grade === 'A-'
      ? 'bg-emerald-100 text-emerald-800'
      : grade === 'B+' || grade === 'B'
      ? 'bg-blue-100 text-blue-800'
      : 'bg-amber-100 text-amber-800';
  return <span className={cn('rounded-full px-2.5 py-1 text-xs font-bold', cls)}>{grade}</span>;
}

export function LecturerCell({ lecturer }: { lecturer?: Lecturer }) {
  if (!lecturer) return <span className="text-xs text-slate-400">-</span>;
  return (
    <div className="flex items-center gap-1.5">
      <UserRound className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden />
      <span className="text-xs text-slate-700 truncate" title={lecturer.name}>
        {lecturer.name.replace(/^(Dr\.|Ir\.|Prof\.)\s/, '').split(',')[0]}
      </span>
    </div>
  );
}

/* ───────────────────────── Filter Bar ───────────────────────── */

export function FilterBar({
  search,
  onSearch,
  filters,
}: {
  search: string;
  onSearch: (v: string) => void;
  filters?: {
    label: string;
    value: string;
    options: { value: string; label: string }[];
    onChange: (v: string) => void;
  }[];
}) {
  return (
    <div className="mb-4 flex flex-wrap gap-3">
      <input
        type="text"
        placeholder="Cari NIM, nama, atau judul..."
        value={search}
        onChange={(e) => onSearch(e.target.value)}
        className="flex-1 min-w-[200px] rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-200"
      />
      {filters?.map((f) => (
        <select
          key={f.label}
          value={f.value}
          onChange={(e) => f.onChange(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-200"
        >
          <option value="">{f.label}</option>
          {f.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ))}
    </div>
  );
}

/** Hook filter+search untuk rekap */
export function useFilteredRows<T extends { nim: string; name: string; title?: string }>(
  rows: T[],
  search: string,
  filterKey: keyof T,
  filterValue: string,
) {
  const debounced = useDebounce(search);
  return useMemo(() => {
    const q = debounced.toLowerCase().trim();
    return rows.filter((r) => {
      if (filterValue && String(r[filterKey]) !== filterValue) return false;
      if (!q) return true;
      return (
        r.nim.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        (r.title?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [rows, debounced, filterKey, filterValue]);
}

/* ───────────────────────── Prodi Role Banner & Combobox ───────────────────────── */

export function ProdiRoleBadge({
  isKaprodi,
  signerName,
}: {
  isKaprodi: boolean;
  signerName: string;
}) {
  return (
    <div
      className={cn(
        'inline-flex flex-wrap items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold shadow-2xs',
        isKaprodi
          ? 'border-[#0038BC]/30 bg-blue-50 text-[#0038BC]'
          : 'border-[#EF8F00]/40 bg-orange-50 text-[#b56700]',
      )}
    >
      <ShieldCheck className="h-4 w-4 shrink-0" />
      <span>
        {isKaprodi ? 'KAPRODI (Otoritas Final)' : 'SEKPRODI (Operasional & Draf)'}
      </span>
      <span className="text-slate-400">•</span>
      <span className="font-normal text-slate-700">Penandatangan: {signerName}</span>
    </div>
  );
}

export interface LecturerComboOption {
  id: string;
  name: string;
  nidn?: string;
  quotaText?: string;
  secondaryText?: string;
  disabled?: boolean;
  disabledReason?: string;
}

export function LecturerCombobox({
  value,
  onChange,
  options,
  placeholder = 'Ketik nama atau pilih dosen...',
  disabled = false,
  allowClear = false,
  ariaLabel,
  emptyText = 'Tidak ada dosen yang cocok.',
}: {
  value: string;
  onChange: (id: string) => void;
  options: LecturerComboOption[];
  placeholder?: string;
  disabled?: boolean;
  allowClear?: boolean;
  ariaLabel?: string;
  emptyText?: string;
}) {
  const selectedOption = options.find((o) => o.id === value);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.name.toLowerCase().includes(q) ||
        (o.nidn?.toLowerCase().includes(q) ?? false),
    );
  }, [options, query]);

  const displayValue = open
    ? query
    : selectedOption
    ? `${selectedOption.name}${selectedOption.quotaText ? ` (${selectedOption.quotaText})` : ''}`
    : '';

  const selectOpt = (opt: LecturerComboOption) => {
    if (opt.disabled) return;
    onChange(opt.id);
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={rootRef} className="relative">
      <div className="relative flex items-center">
        <input
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-label={ariaLabel || placeholder}
          autoComplete="off"
          disabled={disabled}
          value={displayValue}
          placeholder={placeholder}
          onFocus={() => {
            if (!disabled) {
              setOpen(true);
              setQuery('');
              setActiveIdx(0);
            }
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActiveIdx(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
              setQuery('');
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              setOpen(true);
              setActiveIdx((prev) => Math.min(prev + 1, Math.max(0, filtered.length - 1)));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActiveIdx((prev) => Math.max(prev - 1, 0));
            } else if (e.key === 'Enter' && open) {
              e.preventDefault();
              const target = filtered[activeIdx];
              if (target && !target.disabled) selectOpt(target);
            }
          }}
          className={cn(
            'w-full rounded-xl border border-slate-300 bg-white py-2 pl-3 pr-14 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-blue-200 disabled:bg-slate-100 disabled:cursor-not-allowed',
            selectedOption?.disabled && 'border-red-300 text-red-700',
          )}
        />
        <div className="absolute right-2 flex items-center gap-1">
          {allowClear && value && !disabled && (
            <button
              type="button"
              aria-label="Hapus pilihan dosen"
              onClick={() => {
                onChange('');
                setQuery('');
              }}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            aria-label="Buka daftar dosen"
            onClick={() => {
              if (disabled) return;
              setOpen((o) => !o);
              setQuery('');
            }}
            className="rounded p-0.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
          </button>
        </div>
      </div>

      {open && (
        <ul
          role="listbox"
          className="absolute z-40 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg"
        >
          {filtered.length === 0 ? (
            <li className="px-3 py-2 text-xs text-slate-500">{emptyText}</li>
          ) : (
            filtered.map((opt, idx) => {
              const isSelected = opt.id === value;
              const isHighlighted = idx === activeIdx;
              return (
                <li
                  key={opt.id}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={opt.disabled}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectOpt(opt);
                  }}
                  className={cn(
                    'rounded-lg px-3 py-2 text-xs transition flex items-start justify-between gap-2',
                    opt.disabled
                      ? 'bg-slate-100 text-slate-400 cursor-not-allowed opacity-70'
                      : isSelected
                      ? 'bg-blue-50 text-[#0038BC] font-semibold cursor-pointer'
                      : isHighlighted
                      ? 'bg-slate-100 text-slate-900 cursor-pointer'
                      : 'text-slate-800 hover:bg-blue-50/60 cursor-pointer',
                  )}
                >
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{opt.name}</p>
                    {(opt.nidn || opt.secondaryText) && (
                      <p className="text-[11px] text-slate-500 truncate">
                        {opt.nidn ? `NIDN ${opt.nidn}` : ''}
                        {opt.nidn && opt.secondaryText ? ' • ' : ''}
                        {opt.secondaryText || ''}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-0.5 shrink-0">
                    {opt.quotaText && (
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-[10px] font-bold',
                          opt.disabled
                            ? 'bg-slate-200 text-slate-500'
                            : 'bg-blue-50 text-[#0038BC] border border-blue-200',
                        )}
                      >
                        {opt.quotaText}
                      </span>
                    )}
                    {opt.disabled && opt.disabledReason && (
                      <span className="text-[10px] font-semibold text-red-600">
                        {opt.disabledReason}
                      </span>
                    )}
                  </div>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}