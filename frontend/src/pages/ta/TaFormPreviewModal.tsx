import { useEffect, useMemo } from 'react';
import { Download, FileText, X } from 'lucide-react';
import {
  buildTaFormDocumentHtml,
  buildTaKartuBimbinganDocumentHtml,
  buildTaPenilaianDocumentHtml,
  downloadTaPenilaianPdf,
  generateTaFormPdf,
  generateTaKartuBimbinganPdf,
  getTaFormHeading,
  type TaFormDocData,
  type TaGradeDocData,
  type TaKartuBimbinganData,
} from './taDocumentsPdf';

export function TaFormPreviewModal({
  doc,
  onClose,
}: {
  doc: TaFormDocData | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!doc) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [doc, onClose]);

  const srcDoc = useMemo(() => (doc ? buildTaFormDocumentHtml(doc, false) : ''), [doc]);

  if (!doc) return null;
  const heading = getTaFormHeading(doc.track);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Pratinjau ${heading.code}`}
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
                {heading.code} — {doc.nama} ({doc.npm})
              </h3>
              <p className="text-xs text-slate-500 truncate">{heading.subject}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-[#1d399c] transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-100 overflow-hidden">
          <iframe
            title={heading.code}
            srcDoc={srcDoc}
            className="h-[66vh] w-full bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-blue-200 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-blue-700 hover:bg-blue-50 transition cursor-pointer"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={() => {
              generateTaFormPdf(doc, true);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1d399c] hover:bg-blue-800 px-4 py-2 text-xs sm:text-sm font-bold text-white transition cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Unduh / Cetak PDF
          </button>
        </div>
      </div>
    </div>
  );
}

export function TaKartuBimbinganPreviewModal({
  data,
  periodDisplay,
  onClose,
}: {
  data: TaKartuBimbinganData | null;
  periodDisplay?: string;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!data) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [data, onClose]);

  const srcDoc = useMemo(
    () => (data ? buildTaKartuBimbinganDocumentHtml(data, false, periodDisplay) : ''),
    [data, periodDisplay],
  );

  if (!data) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Pratinjau Kartu Bimbingan TA`}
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
                Kartu Bimbingan TA — {data.nama} ({data.nim})
              </h3>
              <p className="text-xs text-slate-500 truncate">
                2 Lembar A4 • Batas Waktu: {periodDisplay || data.batasWaktuDisplay || '-'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-[#1d399c] transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-100 overflow-hidden">
          <iframe
            title="Kartu Bimbingan TA"
            srcDoc={srcDoc}
            className="h-[66vh] w-full bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-blue-200 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-blue-700 hover:bg-blue-50 transition cursor-pointer"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={() => {
              generateTaKartuBimbinganPdf(data, true, periodDisplay);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1d399c] hover:bg-blue-800 px-4 py-2 text-xs sm:text-sm font-bold text-white transition cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Unduh / Cetak PDF
          </button>
        </div>
      </div>
    </div>
  );
}

export function TaGradePreviewModal({
  doc,
  onClose,
}: {
  doc: TaGradeDocData | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!doc) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [doc, onClose]);

  const srcDoc = useMemo(
    () => (doc ? buildTaPenilaianDocumentHtml(doc, false) : ''),
    [doc],
  );

  if (!doc) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pratinjau Form Nilai TA"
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
                Form Nilai TA — {doc.nama} ({doc.nim})
              </h3>
              <p className="text-xs text-slate-500 truncate">
                Nilai: {doc.score.toFixed(2)} ({doc.gradeLetter})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup pratinjau"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-blue-50 hover:text-[#1d399c] transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-100 overflow-hidden">
          <iframe
            title="Form Nilai TA"
            srcDoc={srcDoc}
            className="h-[66vh] w-full bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-blue-200 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-blue-700 hover:bg-blue-50 transition cursor-pointer"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={() => {
              downloadTaPenilaianPdf(doc, true);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1d399c] hover:bg-blue-800 px-4 py-2 text-xs sm:text-sm font-bold text-white transition cursor-pointer"
          >
            <Download className="h-4 w-4" />
            Unduh / Cetak PDF
          </button>
        </div>
      </div>
    </div>
  );
}
