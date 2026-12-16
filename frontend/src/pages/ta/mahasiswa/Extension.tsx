import { useState } from 'react';
import { CalendarPlus, Send } from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { DsPrimaryButton, DsSectionCard } from '../../../components/DesignSystem';
import {
  Alert,
  Field,
  FileReaderModal,
  LABELS,
  LoadError,
  LoadingCard,
  Page,
  RejectionNote,
  StatusBadge,
  UploadFileCard,
  createFilePreviewTarget,
  fmtDate,
  inputCls,
  scrollToFirstError,
  useSnapshot,
  type PreviewTarget,
} from './shared';
import { taApi } from './api';

const MONTHS = [1, 2, 3, 4, 5, 6];

export default function Extension() {
  const { data, loading, error, reload } = useSnapshot();
  const [reason, setReason] = useState('');
  const [months, setMonths] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string>();
  const [preview, setPreview] = useState<PreviewTarget | null>(null);
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  if (loading) return <LoadingCard text="Memuat data perpanjangan…" />;
  if (error || !data)
    return (
      <Page>
        <LoadError message={error ?? 'Data kosong.'} onRetry={reload} />
      </Page>
    );

  const latest = data.extensions[0];
  const hasPending = latest?.status === 'PENDING';

  const submit = async () => {
    const e: Record<string, string> = {};
    if (reason.trim().length < 20) e.reason = 'Jelaskan alasan perpanjangan (min. 20 karakter).';
    if (!months) e.months = 'Pilih durasi perpanjangan.';
    if (!file) e.file = 'Unggah scan kartu bimbingan.';
    setErrors(e);
    if (Object.values(e).some(Boolean)) {
      scrollToFirstError();
      showError(
        'Data Belum Lengkap',
        'Lengkapi alasan perpanjangan, durasi, dan scan kartu bimbingan sebelum mengirim.',
      );
      return;
    }

    setSubmitting(true);
    setSubmitError(undefined);
    try {
      await taApi.submitExtension({ reason: reason.trim(), months: Number(months) }, file!);
      setReason('');
      setMonths('');
      setFile(null);
      await reload();
      showSuccess(
        'Pengajuan Perpanjangan Terkirim',
        'Permohonan perpanjangan Tugas Akhir Anda sedang menunggu verifikasi Staff.',
      );
    } catch {
      const msg = 'Gagal mengirim pengajuan. Coba lagi.';
      setSubmitError(msg);
      showError('Gagal Mengirim Pengajuan', msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {hasPending && (
        <Alert tone="info" title="Pengajuan sedang diproses">
          Pengajuan terakhir Anda (dikirim {fmtDate(latest.submittedAt)}) masih menunggu verifikasi Staff.
        </Alert>
      )}

      <DsSectionCard className="space-y-4">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-orange-50 text-[#e07016] p-2.5">
              <CalendarPlus className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-bold text-base sm:text-lg text-[#1d399c]">
                Perpanjangan Tugas Akhir
              </h2>
              <p className="text-xs text-slate-500">
                Ajukan perpanjangan masa TA dan lampirkan kartu bimbingan yang sudah disetujui dosen.
              </p>
            </div>
          </div>
          {latest && <StatusBadge status={latest.status} labels={LABELS.extension} />}
        </div>

        <div className="space-y-4">
          <Field label="Alasan perpanjangan" required error={errors.reason}>
            <textarea
              rows={4}
              className={inputCls}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setErrors((p) => ({ ...p, reason: '' }));
              }}
              placeholder="Contoh: Data penelitian belum lengkap karena kendala akses lapangan."
            />
          </Field>

          <Field label="Durasi perpanjangan (bulan)" required error={errors.months}>
            <select
              className={inputCls}
              value={months}
              onChange={(e) => {
                setMonths(e.target.value);
                setErrors((p) => ({ ...p, months: '' }));
              }}
            >
              <option value="">Pilih durasi</option>
              {MONTHS.map((m) => (
                <option key={m} value={m}>
                  {m} bulan
                </option>
              ))}
            </select>
          </Field>

          <div data-error={errors.file ? 'true' : undefined}>
            <UploadFileCard
              label="Scan kartu bimbingan (sudah disetujui dosen pembimbing)"
              helperText="Unggah scan kartu bimbingan dalam format PDF atau gambar."
              fileName={file?.name || ''}
              allowImage
              maxMb={2}
              onSelectFile={(picked, errMsg) => {
                if (errMsg) {
                  setErrors((p) => ({ ...p, file: errMsg }));
                  showError('Berkas Tidak Valid', errMsg);
                  return;
                }
                setFile(picked);
                setErrors((p) => ({ ...p, file: '' }));
              }}
              onPreview={() => {
                if (file) {
                  setPreview(createFilePreviewTarget('Scan Kartu Bimbingan', file.name, file));
                }
              }}
              onClear={() => {
                setFile(null);
                setErrors((p) => ({ ...p, file: '' }));
              }}
            />
            {errors.file && (
              <p role="alert" className="mt-1 text-xs text-red-600">
                {errors.file}
              </p>
            )}
          </div>

          {submitError && <Alert tone="danger">{submitError}</Alert>}

          <div className="flex justify-end">
            <DsPrimaryButton loading={submitting} onClick={() => void submit()}>
              <Send className="h-4 w-4" aria-hidden />
              Kirim Pengajuan
            </DsPrimaryButton>
          </div>
        </div>
      </DsSectionCard>

      {data.extensions.length > 0 && (
        <DsSectionCard className="space-y-4">
          <div className="flex items-center gap-3 border-b border-slate-200 pb-3">
            <span className="rounded-xl bg-orange-50 text-[#e07016] p-2.5">
              <CalendarPlus className="w-5 h-5" />
            </span>
            <h3 className="font-bold text-base text-[#1d399c]">Riwayat Pengajuan</h3>
          </div>
          <ul className="space-y-4">
            {data.extensions.map((ext) => (
              <li key={ext.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-slate-500">Dikirim {fmtDate(ext.submittedAt)}</p>
                  <StatusBadge status={ext.status} labels={LABELS.extension} />
                </div>
                <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-slate-500">Durasi</dt>
                    <dd className="font-medium text-slate-900">{ext.months} bulan</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Lampiran</dt>
                    <dd className="font-medium text-slate-900">{ext.file.name}</dd>
                  </div>
                </dl>
                <p className="mt-3 text-sm text-slate-700">
                  <span className="text-slate-500">Alasan: </span>
                  {ext.reason}
                </p>
                {ext.status === 'REJECTED' && (
                  <div className="mt-3">
                    <RejectionNote note={ext.note} title="Pengajuan ditolak" />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </DsSectionCard>
      )}

      <FileReaderModal preview={preview} onClose={() => setPreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
