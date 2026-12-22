import { useState } from 'react';
import { CalendarPlus, Send } from 'lucide-react';
import { Badge, Alert } from '../../../components/ui';
import { DsSectionCard, DsPrimaryButton } from '../../../components/DesignSystem';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { useAuth } from '../../../Auth';
import { kpApi } from './api';
import {
  useSnapshot,
  isPdfFileName,
  LoadingCard,
  UploadFileCard,
  FileReaderModal,
  createFilePreviewTarget,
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
      const msg = e instanceof Error && e.message ? e.message : 'Gagal mengajukan perpanjangan KP.';
      setErr(msg);
      showError('Pengajuan Perpanjangan Gagal', msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto">
      <DsSectionCard className="space-y-5">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-orange-50 text-[#EF8F00] p-2.5">
              <CalendarPlus className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-bold text-base sm:text-lg text-[#0038BC]">
                Perpanjangan Kerja Praktek
              </h2>
              <p className="text-xs text-slate-500">
                Ajukan perpanjangan masa KP dan unggah berkas persyaratan.
              </p>
            </div>
          </div>
          {data.extStatus && <Badge s={data.extStatus} />}
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Alasan Perpanjangan <span className="text-red-600">*</span>
            </label>
            <textarea
              rows={3}
              value={alasan}
              onChange={(e) => setAlasan(e.target.value)}
              placeholder="Tuliskan alasan perpanjangan KP..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:border-[#1d399c]"
            />
          </div>

          <UploadFileCard
            label="Scan Kartu Bimbingan (Bolak-Balik)"
            helperText="Kartu bimbingan ditandatangani oleh dosen pembimbing, lalu di-scan depan dan belakang."
            fileName={kartuBimbingan}
            onSelectFile={(file, error) =>
              updatePickedFile('kartuBimbingan', setKartuBimbingan, file, error)
            }
            onPreview={() =>
              setPreview(
                createFilePreviewTarget(
                  'Scan Kartu Bimbingan (Bolak-Balik)',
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
              helperText="FRS semester berjalan"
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
              helperText="Bukti pembayaran kuliah semester berjalan"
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
      </DsSectionCard>

      <FileReaderModal preview={preview} onClose={() => setPreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}