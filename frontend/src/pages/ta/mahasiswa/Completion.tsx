import { useState } from 'react';
import { CheckCircle2, FileCheck2, Lock, Send } from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import {
  DsPrimaryButton,
  DsSectionCard,
  DsStepIndicator,
} from '../../../components/DesignSystem';
import {
  Alert,
  COMPLETION_STAGE1,
  COMPLETION_STAGE2,
  FileReaderModal,
  LABELS,
  LoadError,
  LoadingCard,
  Page,
  RejectionNote,
  SKRIPSI_COMPLETION_EXTRA,
  StatusBadge,
  UploadFileCard,
  createFilePreviewTarget,
  fmtDate,
  missingAttachments,
  scrollToFirstError,
  useSnapshot,
  type AttachmentDef,
  type PreviewTarget,
} from './shared';
import { taApi } from './api';

const COMPLETION_STEPS = ['Penyelesaian Tahap 1', 'Penyelesaian Tahap 2'];

export default function Completion() {
  const { data, loading, error, reload } = useSnapshot();
  const [f1, setF1] = useState<Record<string, File | null>>({});
  const [f2, setF2] = useState<Record<string, File | null>>({});
  const [e1, setE1] = useState<Record<string, string>>({});
  const [e2, setE2] = useState<Record<string, string>>({});
  const [s1Loading, setS1Loading] = useState(false);
  const [s2Loading, setS2Loading] = useState(false);
  const [submitError, setSubmitError] = useState<string>();
  const [preview, setPreview] = useState<PreviewTarget | null>(null);
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  if (loading) return <LoadingCard text="Memuat data penyelesaian…" />;
  if (error || !data)
    return (
      <Page>
        <LoadError message={error ?? 'Data kosong.'} onRetry={reload} />
      </Page>
    );

  const { completion } = data;
  const isSkripsi = (data.registration?.track ?? 'SKRIPSI') === 'SKRIPSI';
  const stage1Defs = isSkripsi
    ? [...COMPLETION_STAGE1, ...SKRIPSI_COMPLETION_EXTRA]
    : COMPLETION_STAGE1;
  const stage1 = completion.stage1;
  const stage2 = completion.stage2;
  const stage1Approved = stage1?.status === 'APPROVED';
  const stage1Rejected = stage1?.status === 'REJECTED';
  const isCompleted = !!stage2;
  const currentStepIndex = isCompleted ? COMPLETION_STEPS.length : stage1Approved ? 1 : 0;

  const submit1 = async () => {
    const e = missingAttachments(stage1Defs, f1);
    setE1(e);
    if (Object.values(e).some(Boolean)) {
      scrollToFirstError();
      showError(
        'Berkas Tahap 1 Belum Lengkap',
        'Unggah seluruh berkas prasyarat cetak terlebih dahulu.',
      );
      return;
    }
    setS1Loading(true);
    setSubmitError(undefined);
    try {
      await taApi.submitCompletionStage1(f1 as Record<string, File>);
      setF1({});
      await reload();
      showSuccess(
        'Berkas Tahap 1 Terkirim',
        'Berkas penyelesaian Tahap 1 telah dikirim untuk diverifikasi Staff.',
      );
    } catch (err) {
      const msg =
        err instanceof Error && err.message ? err.message : 'Gagal mengirim berkas Tahap 1.';
      setSubmitError(msg);
      showError('Gagal Mengirim Berkas', msg);
    } finally {
      setS1Loading(false);
    }
  };

  const submit2 = async () => {
    const e = missingAttachments(COMPLETION_STAGE2, f2);
    setE2(e);
    if (Object.values(e).some(Boolean)) {
      scrollToFirstError();
      showError(
        'Berkas Tahap 2 Belum Lengkap',
        'Unggah seluruh berkas penyerahan perpustakaan terlebih dahulu.',
      );
      return;
    }
    setS2Loading(true);
    setSubmitError(undefined);
    try {
      await taApi.submitCompletionStage2(f2 as Record<string, File>);
      setF2({});
      await reload();
      showSuccess(
        'Penyelesaian TA Selesai',
        'Berkas Tahap 2 berhasil dikirim. Anda dinyatakan bebas tanggungan Tugas Akhir.',
      );
    } catch (err) {
      const msg =
        err instanceof Error && err.message ? err.message : 'Gagal mengirim berkas Tahap 2.';
      setSubmitError(msg);
      showError('Gagal Mengirim Berkas', msg);
    } finally {
      setS2Loading(false);
    }
  };

  const renderStackedUploads = (
    defs: AttachmentDef[],
    files: Record<string, File | null>,
    errs: Record<string, string>,
    setFiles: React.Dispatch<React.SetStateAction<Record<string, File | null>>>,
    setErrs: React.Dispatch<React.SetStateAction<Record<string, string>>>,
  ) => (
    <div className="space-y-4">
      {defs.map((d, i) => {
        const picked = files[d.key] || null;
        return (
          <div key={d.key} data-error={errs[d.key] ? 'true' : undefined}>
            <UploadFileCard
              label={`${i + 1}. ${d.label}`}
              helperText={d.hint}
              fileName={picked?.name || ''}
              allowImage={d.accept !== 'pdf'}
              maxMb={d.maxMB}
              onSelectFile={(f, errMsg) => {
                if (errMsg) {
                  setErrs((p) => ({ ...p, [d.key]: errMsg }));
                  showError('Berkas Tidak Valid', errMsg);
                  return;
                }
                setFiles((p) => ({ ...p, [d.key]: f }));
                setErrs((p) => ({ ...p, [d.key]: '' }));
              }}
              onPreview={() => {
                if (picked) {
                  setPreview(createFilePreviewTarget(d.label, picked.name, picked));
                }
              }}
              onClear={() => {
                setFiles((p) => ({ ...p, [d.key]: null }));
                setErrs((p) => ({ ...p, [d.key]: '' }));
              }}
            />
            {errs[d.key] && (
              <p role="alert" className="mt-1 text-xs text-red-600">
                {errs[d.key]}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="max-w-3xl mx-auto">
      <DsSectionCard className="p-4 sm:p-6 border border-slate-200 bg-white shadow-lg rounded-3xl space-y-5">
        <div className="flex items-center gap-3 border-b border-slate-200 pb-3">
          <span className="rounded-xl bg-[#EF8F00]/10 text-[#EF8F00] p-2.5">
            <FileCheck2 className="w-5 h-5" />
          </span>
          <div>
            <h2 className="font-bold text-base sm:text-lg text-[#0038BC]">
              Penyelesaian Tugas Akhir
            </h2>
            <p className="text-xs text-slate-500">
              Unggah berkas prasyarat cetak (Tahap 1) dan bukti penyerahan perpustakaan (Tahap 2).
            </p>
          </div>
        </div>

        <DsStepIndicator steps={COMPLETION_STEPS} currentIndex={currentStepIndex} />

        {isCompleted && (
          <Alert tone="success" title="TA selesai">
            Selamat! Anda dinyatakan bebas tanggungan TA. Nilai akhir akan diproses oleh dosen.
          </Alert>
        )}

        {/* Tahap 1 */}
        <div className="border-t border-slate-200 pt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="rounded-xl bg-[#EF8F00]/10 text-[#EF8F00] p-2">
                <FileCheck2 className="w-4 h-4" />
              </span>
              <h3 className="font-bold text-sm sm:text-base text-[#0038BC]">
                Tahap 1 — Upload Berkas (Prasyarat Cetak)
              </h3>
            </div>
            {stage1 && <StatusBadge status={stage1.status} labels={LABELS.documents} />}
          </div>

          {stage1Rejected && <RejectionNote note={stage1?.note} title="Berkas Tahap 1 ditolak" />}
          {stage1Approved && <Alert tone="success">Tahap 1 disetujui. Silakan lanjut ke Tahap 2.</Alert>}
          {stage1?.status === 'PENDING' && (
            <Alert tone="info">Berkas Tahap 1 sedang diverifikasi Staff.</Alert>
          )}

          {(!stage1 || stage1Rejected) && (
            <>
              {renderStackedUploads(stage1Defs, f1, e1, setF1, setE1)}
              {submitError && <Alert tone="danger">{submitError}</Alert>}
              <div className="flex justify-end">
                <DsPrimaryButton loading={s1Loading} onClick={() => void submit1()}>
                  <Send className="h-4 w-4" aria-hidden />
                  {stage1Rejected ? 'Kirim Ulang Berkas' : 'Kirim Berkas Tahap 1'}
                </DsPrimaryButton>
              </div>
            </>
          )}

          {stage1 && !stage1Rejected && (
            <div className="rounded-2xl border border-slate-200 bg-[#EEEEEE]/50 p-4 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs text-slate-500">Dikirim</p>
                <p className="font-medium text-slate-900">{fmtDate(stage1.submittedAt)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Jumlah berkas</p>
                <p className="font-medium text-slate-900">{Object.keys(stage1.files).length}</p>
              </div>
            </div>
          )}
        </div>

        {/* Tahap 2 */}
        <div className="border-t border-slate-200 pt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="rounded-xl bg-[#EF8F00]/10 text-[#EF8F00] p-2">
                <CheckCircle2 className="w-4 h-4" />
              </span>
              <h3 className="font-bold text-sm sm:text-base text-[#0038BC]">
                Tahap 2 — Upload Bukti Penyerahan Perpustakaan (Final)
              </h3>
            </div>
            {!stage1Approved ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Lock className="h-3.5 w-3.5" aria-hidden /> Terkunci
              </span>
            ) : stage2 ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 ring-1 ring-inset ring-emerald-200">
                Selesai
              </span>
            ) : null}
          </div>

          {!stage1Approved ? (
            <Alert tone="locked" title="Tahap 2 terkunci">
              Tahap ini terbuka setelah Tahap 1 disetujui Staff.
            </Alert>
          ) : stage2 ? (
            <div className="space-y-4">
              <Alert tone="success" title="TA Selesai">
                Anda dinyatakan bebas tanggungan TA. Nilai akhir akan diproses oleh dosen.
              </Alert>
              <div className="rounded-2xl border border-slate-200 bg-[#EEEEEE]/50 p-4 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs text-slate-500">Dikirim</p>
                  <p className="font-medium text-slate-900">{fmtDate(stage2.submittedAt)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Jumlah berkas</p>
                  <p className="font-medium text-slate-900">{Object.keys(stage2.files).length}</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {renderStackedUploads(COMPLETION_STAGE2, f2, e2, setF2, setE2)}
              {submitError && <Alert tone="danger">{submitError}</Alert>}
              <div className="flex justify-end">
                <DsPrimaryButton loading={s2Loading} onClick={() => void submit2()}>
                  <Send className="h-4 w-4" aria-hidden />
                  Selesaikan TA
                </DsPrimaryButton>
              </div>
            </div>
          )}
        </div>
      </DsSectionCard>

      <FileReaderModal preview={preview} onClose={() => setPreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
