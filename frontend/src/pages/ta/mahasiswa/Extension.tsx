import { useEffect, useState } from 'react';
import { CalendarPlus, Send } from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { DsPrimaryButton, DsSectionCard } from '../../../components/DesignSystem';
import { AutoTextarea } from '../../../components/ui';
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
  filledInputCls,
  fmtDate,
  isPdfFileName,
  scrollToFirstError,
  useSnapshot,
  type PreviewTarget,
} from './shared';
import { taApi } from './api';

type ExtDocKey = 'kartuBimbingan' | 'frsSemesterDepan' | 'buktiPembayaran';

export default function Extension() {
  const { data, loading, error, reload } = useSnapshot();
  const [reason, setReason] = useState('');
  const [filesMap, setFilesMap] = useState<Partial<Record<ExtDocKey, File>>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string>();
  const [preview, setPreview] = useState<PreviewTarget | null>(null);
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  const latest = data?.extensions[0];
  const hasPending = latest?.status === 'PENDING' && latest?.rawStatus !== 'DRAFT';
  const editableId =
    latest && (latest.rawStatus === 'DRAFT' || latest.status === 'REJECTED')
      ? latest.id
      : undefined;

  useEffect(() => {
    if (editableId && latest?.reason && !reason) {
      setReason(latest.reason);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editableId, latest?.reason]);

  if (loading) return <LoadingCard text="Memuat data perpanjangan…" />;
  if (error || !data)
    return (
      <Page>
        <LoadError message={error ?? 'Data kosong.'} onRetry={reload} />
      </Page>
    );

  const updatePickedFile = (key: ExtDocKey, picked: File | null, errMsg: string | null) => {
    if (errMsg) {
      setErrors((p) => ({ ...p, [key]: errMsg }));
      showError('Berkas Tidak Valid', errMsg);
    } else {
      setErrors((p) => ({ ...p, [key]: '' }));
    }
    setFilesMap((prev) => {
      const next = { ...prev };
      if (picked) next[key] = picked;
      else delete next[key];
      return next;
    });
  };

  const submit = async () => {
    const e: Record<string, string> = {};
    if (!reason.trim()) {
      e.reason = 'Isi alasan perpanjangan Tugas Akhir.';
    }
    if (!filesMap.kartuBimbingan) {
      e.kartuBimbingan = 'Unggah scan kartu bimbingan (PDF).';
    } else if (!isPdfFileName(filesMap.kartuBimbingan.name)) {
      e.kartuBimbingan = 'Scan Kartu Bimbingan harus berformat PDF (.pdf).';
    }
    if (!filesMap.frsSemesterDepan) {
      e.frsSemesterDepan = 'Unggah FRS yang mencantumkan Tugas Akhir.';
    }
    if (!filesMap.buktiPembayaran) {
      e.buktiPembayaran = 'Unggah bukti pembayaran kuliah.';
    }

    setErrors(e);
    if (Object.values(e).some(Boolean)) {
      scrollToFirstError();
      showError(
        'Berkas Perpanjangan Belum Lengkap',
        'Lengkapi alasan perpanjangan, scan kartu bimbingan, FRS, dan bukti pembayaran kuliah.',
      );
      return;
    }

    setSubmitting(true);
    setSubmitError(undefined);
    try {
      await taApi.submitExtension(
        { reason: reason.trim() },
        {
          kartuBimbingan: filesMap.kartuBimbingan!,
          frsSemesterDepan: filesMap.frsSemesterDepan!,
          buktiPembayaran: filesMap.buktiPembayaran!,
        },
        editableId,
      );
      setReason('');
      setFilesMap({});
      await reload();
      showSuccess(
        'Pengajuan Perpanjangan Terkirim',
        'Permohonan perpanjangan Tugas Akhir Anda sedang menunggu verifikasi Staff.',
      );
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Gagal mengirim pengajuan. Coba lagi.';
      setSubmitError(msg);
      showError('Gagal Mengirim Pengajuan', msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto">
      <DsSectionCard className="p-4 sm:p-6 border border-slate-200 bg-white shadow-lg rounded-3xl space-y-5">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-[#EF8F00]/10 text-[#EF8F00] p-2.5">
              <CalendarPlus className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-bold text-base sm:text-lg text-[#0038BC]">
                Perpanjangan Tugas Akhir
              </h2>              
            </div>
          </div>
          {latest && <StatusBadge status={latest.status} labels={LABELS.extension} />}
        </div>

        {hasPending && (
          <Alert tone="info" title="Pengajuan sedang diproses">
            Pengajuan terakhir Anda (dikirim {fmtDate(latest.submittedAt)}) masih menunggu verifikasi Staff.
          </Alert>
        )}

        <div className="space-y-4">
          <Field label="Alasan perpanjangan" required error={errors.reason}>
            <AutoTextarea
              rows={3}
              className={filledInputCls(reason)}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setErrors((p) => ({ ...p, reason: '' }));
              }}
              placeholder="Tuliskan alasan perpanjangan Tugas Akhir..."
            />
          </Field>

          <div data-error={errors.kartuBimbingan ? 'true' : undefined}>
            <UploadFileCard
              label="Scan Kartu Bimbingan"
              helperText="Kartu bimbingan ditandatangani oleh dosen pembimbing, lalu di-scan depan dan belakang (PDF, maks. 2 MB)."
              fileName={filesMap.kartuBimbingan?.name || ''}
              maxMb={2}
              onSelectFile={(picked, errMsg) =>
                updatePickedFile('kartuBimbingan', picked, errMsg)
              }
              onPreview={() => {
                if (filesMap.kartuBimbingan) {
                  setPreview(
                    createFilePreviewTarget(
                      'Scan Kartu Bimbingan',
                      filesMap.kartuBimbingan.name,
                      filesMap.kartuBimbingan,
                    ),
                  );
                }
              }}
              onClear={() => updatePickedFile('kartuBimbingan', null, null)}
            />
            {errors.kartuBimbingan && (
              <p role="alert" className="mt-1 text-xs text-red-600">
                {errors.kartuBimbingan}
              </p>
            )}
          </div>

          <div className="space-y-4">
            <div data-error={errors.frsSemesterDepan ? 'true' : undefined}>
              <UploadFileCard
                label="FRS (yang mencantumkan Tugas Akhir)"
                fileName={filesMap.frsSemesterDepan?.name || ''}
                allowImage
                maxMb={2}
                onSelectFile={(picked, errMsg) =>
                  updatePickedFile('frsSemesterDepan', picked, errMsg)
                }
                onPreview={() => {
                  if (filesMap.frsSemesterDepan) {
                    setPreview(
                      createFilePreviewTarget(
                        'FRS (yang mencantumkan Tugas Akhir)',
                        filesMap.frsSemesterDepan.name,
                        filesMap.frsSemesterDepan,
                      ),
                    );
                  }
                }}
                onClear={() => updatePickedFile('frsSemesterDepan', null, null)}
              />
              {errors.frsSemesterDepan && (
                <p role="alert" className="mt-1 text-xs text-red-600">
                  {errors.frsSemesterDepan}
                </p>
              )}
            </div>

            <div data-error={errors.buktiPembayaran ? 'true' : undefined}>
              <UploadFileCard
                label="Bukti Pembayaran Kuliah"
                fileName={filesMap.buktiPembayaran?.name || ''}
                allowImage
                maxMb={2}
                onSelectFile={(picked, errMsg) =>
                  updatePickedFile('buktiPembayaran', picked, errMsg)
                }
                onPreview={() => {
                  if (filesMap.buktiPembayaran) {
                    setPreview(
                      createFilePreviewTarget(
                        'Bukti Pembayaran Kuliah',
                        filesMap.buktiPembayaran.name,
                        filesMap.buktiPembayaran,
                      ),
                    );
                  }
                }}
                onClear={() => updatePickedFile('buktiPembayaran', null, null)}
              />
              {errors.buktiPembayaran && (
                <p role="alert" className="mt-1 text-xs text-red-600">
                  {errors.buktiPembayaran}
                </p>
              )}
            </div>
          </div>

          {submitError && <Alert tone="danger">{submitError}</Alert>}

          <div className="flex justify-end">
            <DsPrimaryButton loading={submitting} onClick={() => void submit()}>
              <Send className="h-4 w-4" aria-hidden />
              Kirim Pengajuan
            </DsPrimaryButton>
          </div>
        </div>

        {data.extensions.length > 0 && (
          <div className="border-t border-slate-200 pt-5 space-y-3">
            <h3 className="font-bold text-sm sm:text-base text-[#0038BC]">Riwayat Pengajuan</h3>
            <ul className="space-y-3">
              {data.extensions.map((ext) => {
                const docEntries = ext.files
                  ? Object.values(ext.files)
                  : ext.file?.name
                  ? [ext.file]
                  : [];
                return (
                  <li key={ext.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm text-slate-500">Dikirim {fmtDate(ext.submittedAt)}</p>
                      <StatusBadge status={ext.status} labels={LABELS.extension} />
                    </div>
                    <p className="mt-2.5 text-sm text-slate-700">
                      <span className="text-slate-500">Alasan: </span>
                      {ext.reason}
                    </p>
                    {docEntries.length > 0 && (
                      <div className="mt-2.5 text-xs text-slate-600">
                        <span className="text-slate-500">Lampiran: </span>
                        <span className="font-medium text-slate-900">
                          {docEntries.map((d) => d.name).join(', ')}
                        </span>
                      </div>
                    )}
                    {ext.status === 'REJECTED' && (
                      <div className="mt-3">
                        <RejectionNote note={ext.note} title="Pengajuan ditolak" />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </DsSectionCard>

      <FileReaderModal preview={preview} onClose={() => setPreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
