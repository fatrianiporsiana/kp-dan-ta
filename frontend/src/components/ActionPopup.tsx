import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, XCircle, X } from 'lucide-react';

export interface PopupState {
  open: boolean;
  type: 'success' | 'error';
  title: string;
  message: string;
}

const INITIAL_POPUP: PopupState = {
  open: false,
  type: 'success',
  title: '',
  message: '',
};

export function useActionPopup() {
  const [popup, setPopup] = useState<PopupState>(INITIAL_POPUP);

  const showSuccess = (title: string, message: string) => {
    setPopup({ open: true, type: 'success', title, message });
  };

  const showError = (title: string, message: string) => {
    setPopup({ open: true, type: 'error', title, message });
  };

  const closePopup = () => {
    setPopup((prev) => ({ ...prev, open: false }));
  };

  return { popup, showSuccess, showError, closePopup };
}

export function ActionPopup({
  popup,
  onClose,
}: {
  popup: PopupState;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!popup.open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [popup.open, onClose]);

  if (!popup.open) return null;

  const isSuccess = popup.type === 'success';

  const content = (
    <div
      style={{
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
      }}
      className="fixed inset-0 m-0 z-50 flex items-center justify-center bg-slate-900/35 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={popup.title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className={`rounded-xl p-2.5 shrink-0 ${
                isSuccess
                  ? 'bg-emerald-50 text-emerald-600'
                  : 'bg-red-50 text-red-600'
              }`}
            >
              {isSuccess ? (
                <CheckCircle2 className="w-6 h-6" />
              ) : (
                <XCircle className="w-6 h-6" />
              )}
            </span>
            <div>
              <h3
                className={`text-base font-bold ${
                  isSuccess ? 'text-[#1d399c]' : 'text-red-700'
                }`}
              >
                {popup.title}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {isSuccess ? 'Aksi berhasil diproses.' : 'Aksi gagal diproses.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Tutup pop-up"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-blue-50 hover:text-blue-700 active:bg-blue-100/70 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-sm text-slate-700 leading-relaxed">{popup.message}</p>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className={`inline-flex items-center justify-center rounded-xl px-5 py-2 text-xs sm:text-sm font-bold text-white transition cursor-pointer ${
              isSuccess
                ? 'bg-[#1d399c] hover:bg-[#162b78] active:bg-blue-950'
                : 'bg-red-600 hover:bg-red-700 active:bg-red-800'
            }`}
          >
            Ok
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
}