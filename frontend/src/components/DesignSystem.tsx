import React from 'react';
import { AlertCircle, Check } from 'lucide-react';

export function DsSectionCard({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs ${className}`}
    >
      {children}
    </div>
  );
}

export function DsGreetingBanner({
  name,
  subtitle,
  eyebrow,
  rightAction,
  className = '',
}: {
  name: string;
  subtitle?: string;
  eyebrow?: string;
  rightAction?: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl bg-[#0038BC] p-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${className}`}
    >
      <div className="space-y-1">
        {eyebrow && (
          <p className="text-xs font-semibold text-orange-100">{eyebrow}</p>
        )}
        <h2 className="text-lg sm:text-xl font-extrabold">Halo, {name}!</h2>
        {subtitle && <p className="text-xs sm:text-sm text-orange-50">{subtitle}</p>}
      </div>
      {rightAction}
    </section>
  );
}

export function DsPrimaryButton({
  children,
  type = 'button',
  onClick,
  disabled = false,
  loading = false,
  className = '',
}: {
  children: React.ReactNode;
  type?: 'button' | 'submit' | 'reset';
  onClick?: () => void;
  disabled?: boolean;
  loading?: boolean;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#0038BC] hover:bg-[#002a8f] disabled:opacity-50 disabled:cursor-not-allowed px-5 py-2.5 text-xs sm:text-sm font-bold text-white transition cursor-pointer ${className}`}
    >
      {loading ? 'Memproses...' : children}
    </button>
  );
}

export function DsAccentButton({
  children,
  type = 'button',
  onClick,
  disabled = false,
  loading = false,
  className = '',
}: {
  children: React.ReactNode;
  type?: 'button' | 'submit' | 'reset';
  onClick?: () => void;
  disabled?: boolean;
  loading?: boolean;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-xl bg-[#EF8F00] hover:bg-[#d67f00] disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2 text-xs sm:text-sm font-bold text-white transition cursor-pointer ${className}`}
    >
      {loading ? 'Memproses...' : children}
    </button>
  );
}

export function DsOutlineButton({
  children,
  type = 'button',
  onClick,
  disabled = false,
  className = '',
}: {
  children: React.ReactNode;
  type?: 'button' | 'submit' | 'reset';
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 transition cursor-pointer ${className}`}
    >
      {children}
    </button>
  );
}

export function DsStepIndicator({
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
                  active ? 'text-[#0038BC]' : done ? 'text-slate-800' : 'text-slate-500'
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