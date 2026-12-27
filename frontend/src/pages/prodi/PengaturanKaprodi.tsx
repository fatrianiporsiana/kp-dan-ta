import { useEffect, useRef, useState } from 'react';
import { FileImage, Trash2, Upload } from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../components/ActionPopup';
import { DsSectionCard } from '../../components/DesignSystem';
import { Alert } from '../../components/ui';
import { dosenSettingsApi, type DosenSignatureSettings } from '../kp/dosen/api';

const MAX_PNG_BYTES = 2 * 1024 * 1024;

async function isValidPngFile(file: File): Promise<boolean> {
  if (!/\.png$/i.test(file.name) && file.type !== 'image/png') return false;
  const buf = await file.slice(0, 8).arrayBuffer();
  const b = new Uint8Array(buf);
  return (
    b.length >= 8 &&
    b[0] === 0x89 &&
    b[1] === 0x50 &&
    b[2] === 0x4e &&
    b[3] === 0x47 &&
    b[4] === 0x0d &&
    b[5] === 0x0a &&
    b[6] === 0x1a &&
    b[7] === 0x0a
  );
}

export function KaprodiPengaturanPage() {
  const [settings, setSettings] = useState<DosenSignatureSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  useEffect(() => {
    setLoading(true);
    dosenSettingsApi
      .getSettings()
      .then((data) => setSettings(data))
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Gagal memuat pengaturan Kaprodi.'),
      )
      .finally(() => setLoading(false));
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > MAX_PNG_BYTES) {
      showError('Ukuran Terlalu Besar', 'Ukuran berkas tanda tangan/stempel maksimal 2 MB.');
      return;
    }

    if (!(await isValidPngFile(file))) {
      showError('Format Tidak Valid', 'Berkas wajib berupa gambar PNG transparan (.png).');
      return;
    }

    setBusy(true);
    try {
      const updated = await dosenSettingsApi.uploadSignature(file);
      setSettings(updated);
      showSuccess('Tanda Tangan Disimpan', 'Tanda tangan / stempel Kaprodi berhasil disimpan.');
    } catch (err) {
      showError(
        'Gagal Mengunggah',
        err instanceof Error ? err.message : 'Tidak dapat mengunggah tanda tangan.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteSignature = async () => {
    setBusy(true);
    try {
      const updated = await dosenSettingsApi.deleteSignature();
      setSettings(updated);
      showSuccess('Tanda Tangan Dihapus', 'Tanda tangan / stempel Kaprodi telah dihapus.');
    } catch (err) {
      showError(
        'Gagal Menghapus',
        err instanceof Error ? err.message : 'Tidak dapat menghapus tanda tangan.',
      );
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <DsSectionCard className="p-6 text-sm text-slate-500">
        Memuat pengaturan Kaprodi…
      </DsSectionCard>
    );
  }

  if (error) return <Alert t="error">{error}</Alert>;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <DsSectionCard className="p-5 sm:p-6 border border-slate-200 bg-white space-y-5">
        <div className="border-b border-slate-200 pb-4">
          <h2 className="text-lg font-bold text-[#0038BC]">Pengaturan Tanda Tangan Kaprodi</h2>
          <p className="text-xs text-slate-500 mt-1">
            Unggah 1 tanda tangan / stempel PNG transparan untuk pengesahan Form Nilai KP.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col sm:flex-row items-center gap-4">
          <div className="w-48 h-24 rounded-xl border border-dashed border-slate-300 bg-white flex items-center justify-center overflow-hidden shrink-0">
            {settings?.signature_data_url ? (
              <img
                src={settings.signature_data_url}
                alt="Pratinjau TTD Kaprodi"
                className="max-h-20 max-w-44 object-contain"
              />
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                <FileImage className="w-4 h-4" />
                Belum ada TTD
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,.png"
              className="hidden"
              onChange={(e) => void handleFileChange(e)}
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0038BC] hover:bg-[#002e9c] disabled:opacity-60 px-4 py-2 text-xs font-bold text-white cursor-pointer transition"
            >
              <Upload className="w-4 h-4" />
              {settings?.has_signature ? 'Ganti PNG' : 'Unggah PNG'}
            </button>
            {settings?.has_signature && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDeleteSignature()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white hover:bg-red-50 disabled:opacity-60 px-3.5 py-2 text-xs font-bold text-red-600 cursor-pointer transition"
              >
                <Trash2 className="w-4 h-4" />
                Hapus
              </button>
            )}
          </div>
        </div>
      </DsSectionCard>

      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
