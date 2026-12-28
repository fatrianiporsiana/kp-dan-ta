import { useState } from 'react';
import { CalendarPlus, CheckCircle, Lock, Send } from 'lucide-react';
import { Badge, Alert, Card, AutoTextarea } from '../../../components/ui';
import { DsPrimaryButton } from '../../../components/DesignSystem';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { useAuth } from '../../../Auth';
import { kpApi } from './api';
import {
  useSnapshot,
  isPdfFileName,
  LoadingCard,
  SummaryDocsCard,
  UploadFileCard,
  FileReaderModal,
  createFilePreviewTarget,
  resolveFilePreview,
  type PreviewTarget,
} from './shared';

export function Extension() {
  const { user } = useAuth();
  const { data, loading, reload } = useSnapshot();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  const [alasan, setAlasan] = useState('');
  const [kartuBimbingan, setKartuBimbingan] = useState('');
  const [frsSemesterDepan, setFrsSemesterDepan] = useState('');
  const [buktiPembayaran, setBuktiPembayaran] = useState('');
  const [filesMap, setFilesMap] = useState<Record<string, File>>({});
  const [preview, setPreview] = useState<PreviewTarget | null>(null);
  const [err, setErr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (loading || !data) {
    return <LoadingCard text="Memuat data perpanjangan…" />;
  }

  const nim = user?.nim || data.nim;
  const isSubmitted =
    data.extStatus === 'PENDING' ||
    data.extStatus === 'IN_REVIEW' ||
    data.extStatus === 'APPROVED';
  const isApproved = data.extStatus === 'APPROVED';

  const handleOpenSavedDoc = async (
    key: 'kartuBimbingan' | 'frsSemesterDepan' | 'buktiPembayaran',
    label: string,
    fileName?: string,
  ) => {
    const cleanName = (fileName || '').trim();
    if (!cleanName) return;
    const target = await resolveFilePreview(key, label, cleanName, data.extData);
    if (!target) {
      showError('Pratinjau Gagal', `Berkas "${label}" tidak dapat dimuat.`);
      return;
    }
    setPreview(target);
  };

  const updatePickedFile = (
    key: 'kartuBimbingan' | 'frsSemesterDepan' | 'buktiPembayaran',
    setName: (val: string) => void,
    file: File | null,
    error: string | null,
  ) => {
    if (error) {
      setErr(error);
      showError('Berkas Tidak Valid', error);
    } else {
      setErr('');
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
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !alasan.trim() ||
      !kartuBimbingan.trim() ||
      !frsSemesterDepan.trim() ||
      !buktiPembayaran.trim()
    ) {
      const msg =
        'Lengkapi alasan perpanjangan, scan kartu bimbingan, FRS semester berikutnya, dan bukti pembayaran 1 semester berikutnya.';
      setErr(msg);
      showError('Berkas Perpanjangan Belum Lengkap', msg);
      return;
    }

    if (!isPdfFileName(kartuBimbingan.trim())) {
      const msg = 'Scan Kartu Bimbingan harus berformat PDF (.pdf).';
      setErr(msg);
      showError('Format Berkas Tidak Valid', msg);
      return;
    }

    setErr('');
    setSubmitting(true);
    try {
      await kpApi.submitExtension(
        nim,
        {
          alasan: alasan.trim(),
          kartuBimbingan: kartuBimbingan.trim(),
          frsSemesterDepan: frsSemesterDepan.trim(),
          buktiPembayaran: buktiPembayaran.trim(),
        },
        filesMap,
      );

      setAlasan('');
      setKartuBimbingan('');
      setFrsSemesterDepan('');
      setBuktiPembayaran('');
      setFilesMap({});
      await reload();
      showSuccess(
        'Perpanjangan KP Berhasil Dikirim',
        'Pengajuan perpanjangan Kerja Praktek Anda telah dikirim ke Staff untuk diverifikasi.',
      );
    } catch (e) {
      const msg =
        e instanceof Error && e.message
          ? e.message
          : 'Gagal mengajukan perpanjangan Kerja Praktek.';
      setErr(msg);
      showError('Pengajuan Perpanjangan Gagal', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const summaryDocs = [
    {
      key: 'kartuBimbingan' as const,
      label: 'Scan Kartu Bimbingan',
      fileName: data.extData?.kartuBimbingan,
    },
    {
      key: 'frsSemesterDepan' as const,
      label: 'FRS (yang mencantumkan kerja Praktek)',
      fileName: data.extData?.frsSemesterDepan,
    },
    {
      key: 'buktiPembayaran' as const,
      label: 'Bukti Pembayaran Kuliah',
      fileName: data.extData?.buktiPembayaran,
    },
  ];

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <Card className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-3">
            <span
              className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
              style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
            >
              <CalendarPlus className="w-5 h-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
            </span>
            <h2 className="font-bold text-base sm:text-lg text-[#0038BC]">
              Perpanjangan Kerja Praktek
            </h2>
          </div>
          {data.extStatus && <Badge s={data.extStatus} />}
        </div>

        {isSubmitted ? (
          <div className="space-y-4 text-sm">
            <Alert t={isApproved ? 'ok' : 'info'}>
              {isApproved ? (
                <span className="inline-flex items-center gap-2 text-[#157347] font-medium">
                  <CheckCircle className="w-4 h-4 shrink-0 text-[#157347]" strokeWidth={1.85} />
                  <span>Pengajuan perpanjangan Kerja Praktek Anda telah disetujui.</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-2">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>
                    Pengajuan perpanjangan Kerja Praktek sedang menunggu verifikasi Staff.
                  </span>
                </span>
              )}
            </Alert>

            <SummaryDocsCard
              title="Ringkasan Pengajuan Perpanjangan"
              submittedAt={data.extSubmittedAt}
              extraRows={[
                {
                  label: 'Alasan Perpanjangan',
                  value: data.extData?.alasan?.trim() || '-',
                },
              ]}
              docs={summaryDocs.map(({ key, label, fileName }) => ({
                key,
                label,
                fileName,
                onClick: () => void handleOpenSavedDoc(key, label, (fileName || '').trim()),
              }))}
            />

            {data.extNote && <Alert t="info">{data.extNote}</Alert>}
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5 text-sm">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Alasan Perpanjangan <span className="text-red-600">*</span>
              </label>
              <AutoTextarea
                rows={3}
                value={alasan}
                onChange={(e) => setAlasan(e.target.value)}
                placeholder="Tuliskan alasan perpanjangan Kerja Praktek..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:border-[#0038BC]"
              />
            </div>

            <UploadFileCard
              label="Scan Kartu Bimbingan"
              helperText="Kartu bimbingan ditandatangani oleh dosen pembimbing, lalu di-scan depan dan belakang."
              fileName={kartuBimbingan}
              onSelectFile={(file, error) =>
                updatePickedFile('kartuBimbingan', setKartuBimbingan, file, error)
              }
              onPreview={() =>
                setPreview(
                  createFilePreviewTarget(
                    'Scan Kartu Bimbingan',
                    kartuBimbingan,
                    filesMap.kartuBimbingan,
                  ),
                )
              }
              onClear={() => updatePickedFile('kartuBimbingan', setKartuBimbingan, null, null)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <UploadFileCard
                label="FRS (yang mencantumkan kerja Praktek)"
                fileName={frsSemesterDepan}
                allowImage
                onSelectFile={(file, error) =>
                  updatePickedFile('frsSemesterDepan', setFrsSemesterDepan, file, error)
                }
                onPreview={() =>
                  setPreview(
                    createFilePreviewTarget(
                      'FRS (yang mencantumkan kerja Praktek)',
                      frsSemesterDepan,
                      filesMap.frsSemesterDepan,
                    ),
                  )
                }
                onClear={() =>
                  updatePickedFile('frsSemesterDepan', setFrsSemesterDepan, null, null)
                }
              />
              <UploadFileCard
                label="Bukti Pembayaran Kuliah"
                fileName={buktiPembayaran}
                allowImage
                onSelectFile={(file, error) =>
                  updatePickedFile('buktiPembayaran', setBuktiPembayaran, file, error)
                }
                onPreview={() =>
                  setPreview(
                    createFilePreviewTarget(
                      'Bukti Pembayaran Kuliah',
                      buktiPembayaran,
                      filesMap.buktiPembayaran,
                    ),
                  )
                }
                onClear={() => updatePickedFile('buktiPembayaran', setBuktiPembayaran, null, null)}
              />
            </div>

            {data.extNote && (
              <Alert t={data.extStatus === 'REJECTED' ? 'error' : 'info'}>
                {data.extNote}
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
        )}
      </Card>

      <FileReaderModal preview={preview} onClose={() => setPreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
