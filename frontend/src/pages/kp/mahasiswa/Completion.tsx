import React, { useState } from 'react';
import { CheckCircle2, FileCheck2, Lock, Send } from 'lucide-react';
import { Badge, Alert } from '../../../components/ui';
import {
  DsSectionCard,
  DsPrimaryButton,
  DsStepIndicator,
} from '../../../components/DesignSystem';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { useAuth } from '../../../Auth';
import { kpApi } from './api';
import {
  useSnapshot,
  isPdfFileName,
  savePdfToDb,
  LoadingCard,
  UploadFileCard,
  FileReaderModal,
  createFilePreviewTarget,
  resolveFilePreview,
  type PreviewTarget,
} from './shared';

const COMPLETION_STEPS = ['Penyelesaian Tahap 1', 'Penyelesaian Tahap 2'];

type CompletionDocKey =
  | 'laporanFile'
  | 'kartuBimbinganBolakBalik'
  | 'kuesionerPembimbingLapangan'
  | 'suratTandaTerimaPerpus'
  | 'fileScanPerpus';

export function Completion() {
  const { user } = useAuth();
  const { data, loading, reload } = useSnapshot();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  const [laporanFile, setLaporanFile] = useState('');
  const [kartuBimbingan, setKartuBimbingan] = useState('');
  const [kuesioner, setKuesioner] = useState('');
  const [suratTandaTerimaPerpus, setSuratTandaTerimaPerpus] = useState('');
  const [fileScanPerpus, setFileScanPerpus] = useState('');
  const [filesMap, setFilesMap] = useState<Record<string, File>>({});
  const [preview, setPreview] = useState<PreviewTarget | null>(null);
  const [err, setErr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (loading || !data) {
    return <LoadingCard text="Memuat data penyelesaian…" />;
  }

  const nim = user?.nim || data.nim;
  const stage1Approved =
    data.c1Status === 'APPROVED' ||
    data.c2Status === 'PENDING' ||
    data.c2Status === 'IN_REVIEW' ||
    data.c2Status === 'APPROVED' ||
    data.c2Status === 'COMPLETED' ||
    data.regStatus === 'COMPLETED';

  const stage1Locked =
    !stage1Approved &&
    (data.c1Status === 'PENDING' || data.c1Status === 'IN_REVIEW');

  const stage2Submitted =
    stage1Approved &&
    (data.c2Status === 'PENDING' ||
      data.c2Status === 'IN_REVIEW' ||
      data.c2Status === 'APPROVED' ||
      data.c2Status === 'COMPLETED' ||
      data.regStatus === 'COMPLETED');

  const stage2Completed =
    data.c2Status === 'COMPLETED' ||
    data.c2Status === 'APPROVED' ||
    data.regStatus === 'COMPLETED';

  const currentStepIndex = stage2Completed ? COMPLETION_STEPS.length : stage1Approved ? 1 : 0;

  const updatePickedFile = (
    key: CompletionDocKey,
    setName: (val: string) => void,
    file: File | null,
    error: string | null,
  ) => {
    setErr(error || '');
    if (error) {
      showError('Berkas Tidak Valid', error);
    }
    if (!file) {
      setName('');
      setFilesMap((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
      return;
    }
    setName(file.name);
    setFilesMap((prev) => ({ ...prev, [key]: file }));
    if (isPdfFileName(file.name)) {
      void savePdfToDb(key, file);
    }
  };

  const handleOpenSavedDoc = async (
    key: CompletionDocKey,
    label: string,
    fileName?: string,
    sourceData?: Record<string, string>,
  ) => {
    const cleanName = (fileName || '').trim();
    if (!cleanName) return;
    const localFile = filesMap[key];
    if (localFile) {
      setPreview(createFilePreviewTarget(label, cleanName, localFile));
      return;
    }
    const target = await resolveFilePreview(key, label, cleanName, sourceData);
    if (!target) {
      showError('Pratinjau Gagal', `Berkas "${label}" tidak dapat dimuat.`);
      return;
    }
    setPreview(target);
  };

  const handleSubmitStage1 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (stage1Locked || stage1Approved) return;

    if (!laporanFile.trim() || !kartuBimbingan.trim() || !kuesioner.trim()) {
      const msg =
        'Lengkapi softfile laporan KP, scan kartu bimbingan (bolak-balik) yang sudah ditandatangani pembimbing dan sekprodi, serta kuesioner yang sudah diisi dan ditandatangani pembimbing lapangan.';
      setErr(msg);
      showError('Berkas Tahap 1 Belum Lengkap', msg);
      return;
    }

    if (
      !isPdfFileName(laporanFile.trim()) ||
      !isPdfFileName(kartuBimbingan.trim()) ||
      !isPdfFileName(kuesioner.trim())
    ) {
      const msg = 'Semua berkas Penyelesaian Tahap 1 harus berformat PDF (.pdf).';
      setErr(msg);
      showError('Format Berkas Tidak Valid', msg);
      return;
    }

    setErr('');
    setSubmitting(true);
    try {
      await kpApi.submitCompletionStage1(nim, {
        laporanFile: laporanFile.trim(),
        kartuBimbinganBolakBalik: kartuBimbingan.trim(),
        kuesionerPembimbingLapangan: kuesioner.trim(),
        berkasTahap1: `${kartuBimbingan.trim()}, ${kuesioner.trim()}`,
      });
      setLaporanFile('');
      setKartuBimbingan('');
      setKuesioner('');
      setFilesMap({});
      await reload();
      showSuccess(
        'Berkas Tahap 1 Berhasil Dikirim',
        'Berkas penyelesaian KP Tahap 1 Anda telah dikirim ke Staff untuk diverifikasi.',
      );
    } catch {
      const msg = 'Gagal mengirim berkas penyelesaian tahap 1.';
      setErr(msg);
      showError('Pengiriman Tahap 1 Gagal', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitStage2 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (stage2Submitted) return;

    if (!suratTandaTerimaPerpus.trim() || !fileScanPerpus.trim()) {
      const msg =
        'Lengkapi surat tanda terima dari perpustakaan dan softfile laporan KP yang diupload ke perpustakaan.';
      setErr(msg);
      showError('Berkas Tahap 2 Belum Lengkap', msg);
      return;
    }

    if (
      !isPdfFileName(suratTandaTerimaPerpus.trim()) ||
      !isPdfFileName(fileScanPerpus.trim())
    ) {
      const msg = 'Semua berkas Penyelesaian Tahap 2 harus berformat PDF (.pdf).';
      setErr(msg);
      showError('Format Berkas Tidak Valid', msg);
      return;
    }

    setErr('');
    setSubmitting(true);
    try {
      await kpApi.submitCompletionStage2(nim, {
        suratTandaTerimaPerpus: suratTandaTerimaPerpus.trim(),
        fileScanPerpus: fileScanPerpus.trim(),
      });
      setSuratTandaTerimaPerpus('');
      setFileScanPerpus('');
      setFilesMap({});
      await reload();
      showSuccess(
        'Berkas Tahap 2 Berhasil Dikirim',
        'Berkas penyelesaian KP Tahap 2 Anda telah dikirim ke Staff untuk verifikasi akhir.',
      );
    } catch {
      const msg = 'Gagal mengirim berkas penyelesaian tahap 2.';
      setErr(msg);
      showError('Pengiriman Tahap 2 Gagal', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const renderSubmittedFilesSummary = (
    title: string,
    submittedAt: string | undefined,
    items: ReadonlyArray<{ key: CompletionDocKey; label: string; fileName?: string }>,
    sourceData?: Record<string, string>,
  ) => (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wider text-[#1d399c]">{title}</p>
        {submittedAt && (
          <span className="text-[11px] text-slate-500">
            Dikirim: {new Date(submittedAt).toLocaleString('id-ID')}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {items.map(({ key, label, fileName }) => {
          const cleanName = (fileName || '').trim();
          const hasFile = Boolean(cleanName);
          return (
            <button
              key={key}
              type="button"
              disabled={!hasFile}
              onClick={() => void handleOpenSavedDoc(key, label, cleanName, sourceData)}
              className={`rounded-xl border p-3 text-left text-xs transition ${
                hasFile
                  ? 'border-blue-200 bg-white hover:border-blue-500 hover:bg-blue-50/70 active:bg-blue-100/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 cursor-pointer'
                  : 'border-slate-200 bg-slate-100 opacity-70 cursor-not-allowed'
              }`}
            >
              <p className="font-semibold text-slate-600 truncate" title={label}>
                {label}
              </p>
              <p
                className={`mt-1 font-bold inline-flex items-center gap-1.5 truncate max-w-full ${
                  hasFile ? 'text-[#1d399c]' : 'text-slate-400'
                }`}
                title={cleanName || 'Belum ada berkas'}
              >
                <FileCheck2 className="w-3.5 h-3.5 shrink-0 text-[#e07016]" />
                <span className="truncate">{cleanName || 'Belum ada berkas'}</span>
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      <div className="space-y-5">
        <DsSectionCard className="space-y-5">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div className="flex items-center gap-3">
              <span className="rounded-xl bg-orange-50 text-[#e07016] p-2.5">
                <CheckCircle2 className="w-5 h-5" />
              </span>
              <h2 className="font-bold text-base sm:text-lg text-[#1d399c]">
                Penyelesaian Kerja Praktek
              </h2>
            </div>
            {(data.c2Status || data.c1Status) && (
              <Badge s={(data.c2Status || data.c1Status) as never} />
            )}
          </div>

          <DsStepIndicator steps={COMPLETION_STEPS} currentIndex={currentStepIndex} />

          {!stage1Approved ? (
            stage1Locked ? (
              <div className="space-y-3.5">
                <Alert t="info">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="w-4 h-4 shrink-0" />
                    Berkas Tahap 1 sedang menunggu verifikasi Staff.
                  </span>
                </Alert>

                {renderSubmittedFilesSummary(
                  'Ringkasan Berkas Tahap 1',
                  data.c1SubmittedAt,
                  [
                    {
                      key: 'laporanFile',
                      label: 'Softfile Laporan KP',
                      fileName: data.c1Data?.laporanFile,
                    },
                    {
                      key: 'kartuBimbinganBolakBalik',
                      label: 'Scan Kartu Bimbingan (Bolak-Balik)',
                      fileName: data.c1Data?.kartuBimbinganBolakBalik,
                    },
                    {
                      key: 'kuesionerPembimbingLapangan',
                      label: 'Kuesioner Pembimbing Lapangan',
                      fileName: data.c1Data?.kuesionerPembimbingLapangan,
                    },
                  ],
                  data.c1Data,
                )}
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmitStage1(e)} className="space-y-3.5 text-sm">
                <UploadFileCard
                  label="Softfile Laporan KP"
                  fileName={laporanFile}
                  onSelectFile={(file, error) =>
                    updatePickedFile('laporanFile', setLaporanFile, file, error)
                  }
                  onPreview={() =>
                    setPreview(
                      createFilePreviewTarget(
                        'Softfile Laporan KP',
                        laporanFile,
                        filesMap.laporanFile,
                      ),
                    )
                  }
                  onClear={() => updatePickedFile('laporanFile', setLaporanFile, null, null)}
                />

                <UploadFileCard
                  label="Scan Kartu Bimbingan (Bolak-Balik)"
                  helperText="Scan kartu bimbingan bolak-balik yang sudah ditandatangani pembimbing dan sekprodi."
                  fileName={kartuBimbingan}
                  onSelectFile={(file, error) =>
                    updatePickedFile('kartuBimbinganBolakBalik', setKartuBimbingan, file, error)
                  }
                  onPreview={() =>
                    setPreview(
                      createFilePreviewTarget(
                        'Scan Kartu Bimbingan (Bolak-Balik)',
                        kartuBimbingan,
                        filesMap.kartuBimbinganBolakBalik,
                      ),
                    )
                  }
                  onClear={() =>
                    updatePickedFile('kartuBimbinganBolakBalik', setKartuBimbingan, null, null)
                  }
                />

                <UploadFileCard
                  label="Kuesioner Pembimbing Lapangan"
                  helperText="Kuesioner yang sudah diisi dan ditandatangani pembimbing lapangan."
                  fileName={kuesioner}
                  onSelectFile={(file, error) =>
                    updatePickedFile('kuesionerPembimbingLapangan', setKuesioner, file, error)
                  }
                  onPreview={() =>
                    setPreview(
                      createFilePreviewTarget(
                        'Kuesioner Pembimbing Lapangan',
                        kuesioner,
                        filesMap.kuesionerPembimbingLapangan,
                      ),
                    )
                  }
                  onClear={() =>
                    updatePickedFile('kuesionerPembimbingLapangan', setKuesioner, null, null)
                  }
                />

                {data.c1Note && (
                  <Alert t={data.c1Status === 'REJECTED' ? 'error' : 'info'}>
                    {data.c1Note}
                  </Alert>
                )}

                {err && <Alert t="error">{err}</Alert>}

                <div className="flex justify-end pt-1">
                  <DsPrimaryButton type="submit" loading={submitting}>
                    <Send className="w-4 h-4" />
                    Kirim
                  </DsPrimaryButton>
                </div>
              </form>
            )
          ) : stage2Submitted ? (
            <div className="space-y-4">
              <Alert t={stage2Completed ? 'ok' : 'info'}>
                {stage2Completed
                  ? 'Penyelesaian Kerja Praktek telah diverifikasi dan dinyatakan selesai.'
                  : 'Berkas Tahap 2 sedang menunggu verifikasi akhir Staff.'}
              </Alert>

              <div className="space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#1d399c]">
                  Ringkasan Penyelesaian
                </p>

                {renderSubmittedFilesSummary(
                  'Berkas Tahap 1',
                  data.c1SubmittedAt,
                  [
                    {
                      key: 'laporanFile',
                      label: 'Softfile Laporan KP',
                      fileName: data.c1Data?.laporanFile,
                    },
                    {
                      key: 'kartuBimbinganBolakBalik',
                      label: 'Scan Kartu Bimbingan (Bolak-Balik)',
                      fileName: data.c1Data?.kartuBimbinganBolakBalik,
                    },
                    {
                      key: 'kuesionerPembimbingLapangan',
                      label: 'Kuesioner Pembimbing Lapangan',
                      fileName: data.c1Data?.kuesionerPembimbingLapangan,
                    },
                  ],
                  data.c1Data,
                )}

                {renderSubmittedFilesSummary(
                  'Berkas Tahap 2',
                  data.c2SubmittedAt,
                  [
                    {
                      key: 'suratTandaTerimaPerpus',
                      label: 'Surat Tanda Terima dari Perpustakaan',
                      fileName: data.c2Data?.suratTandaTerimaPerpus,
                    },
                    {
                      key: 'fileScanPerpus',
                      label: 'Softfile Laporan KP yang Diupload ke Perpustakaan',
                      fileName: data.c2Data?.fileScanPerpus,
                    },
                  ],
                  data.c2Data,
                )}
              </div>

              {data.c2Note && <Alert t="info">Catatan Staff: {data.c2Note}</Alert>}
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmitStage2(e)} className="space-y-3.5 text-sm">
              {data.c2Status === 'REJECTED' && (
                <Alert t="error">
                  {data.c2Note ||
                    data.c1Note ||
                    'Berkas penyelesaian Tahap 2 perlu diperbaiki. Silakan unggah ulang.'}
                </Alert>
              )}

              <UploadFileCard
                label="Surat Tanda Terima dari Perpustakaan"
                fileName={suratTandaTerimaPerpus}
                onSelectFile={(file, error) =>
                  updatePickedFile(
                    'suratTandaTerimaPerpus',
                    setSuratTandaTerimaPerpus,
                    file,
                    error,
                  )
                }
                onPreview={() =>
                  setPreview(
                    createFilePreviewTarget(
                      'Surat Tanda Terima dari Perpustakaan',
                      suratTandaTerimaPerpus,
                      filesMap.suratTandaTerimaPerpus,
                    ),
                  )
                }
                onClear={() =>
                  updatePickedFile('suratTandaTerimaPerpus', setSuratTandaTerimaPerpus, null, null)
                }
              />

              <UploadFileCard
                label="Softfile Laporan KP yang Diupload ke Perpustakaan"
                fileName={fileScanPerpus}
                onSelectFile={(file, error) =>
                  updatePickedFile('fileScanPerpus', setFileScanPerpus, file, error)
                }
                onPreview={() =>
                  setPreview(
                    createFilePreviewTarget(
                      'Softfile Laporan KP yang Diupload ke Perpustakaan',
                      fileScanPerpus,
                      filesMap.fileScanPerpus,
                    ),
                  )
                }
                onClear={() =>
                  updatePickedFile('fileScanPerpus', setFileScanPerpus, null, null)
                }
              />

              {err && <Alert t="error">{err}</Alert>}

              <div className="flex justify-end pt-1">
                <DsPrimaryButton type="submit" loading={submitting}>
                  <Send className="w-4 h-4" />
                  Kirim
                </DsPrimaryButton>
              </div>
            </form>
          )}
        </DsSectionCard>
      </div>

      <FileReaderModal preview={preview} onClose={() => setPreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </>
  );
}