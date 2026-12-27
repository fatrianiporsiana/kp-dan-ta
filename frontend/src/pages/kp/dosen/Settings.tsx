import { useEffect, useRef, useState, type RefObject } from 'react';
import { FileImage, Pencil, PenTool, Stamp, Trash2, Upload } from 'lucide-react';
import { useAuth } from '../../../Auth';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { DsSectionCard } from '../../../components/DesignSystem';
import { Alert } from '../../../components/ui';
import { dosenKpApi, dosenSettingsApi, type DosenSignatureSettings } from './api';
import { DosenLoadingCard, dosenBtnCls } from './shared';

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

type AssetKind = 'signature' | 'paraf';

const cardSurfaceCls =
  'p-5 sm:p-6 space-y-5 border border-slate-200 bg-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.12)]';

const editBtnCls =
  'inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 text-xs font-semibold transition cursor-pointer disabled:opacity-50';

const uploadBtnCls =
  'inline-flex items-center gap-1.5 rounded-xl bg-[#0038BC] hover:bg-[#002c96] text-white px-3.5 py-2 text-xs font-semibold transition cursor-pointer disabled:opacity-50';

export function DosenSettingsPage() {
  const { user } = useAuth();
  const userKey = user?.id ?? user?.name ?? null;

  const [settings, setSettings] = useState<DosenSignatureSettings | null>(() =>
    dosenSettingsApi.getCachedSettings(userKey),
  );
  const [loading, setLoading] = useState(() => !dosenSettingsApi.getCachedSettings(userKey));
  const [error, setError] = useState('');
  const [busyKind, setBusyKind] = useState<AssetKind | null>(null);

  const sigInputRef = useRef<HTMLInputElement>(null!);
  const parafInputRef = useRef<HTMLInputElement>(null!);
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  useEffect(() => {
    let active = true;
    const cached = dosenSettingsApi.getCachedSettings(userKey);
    if (cached) {
      setSettings(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError('');

    dosenSettingsApi
      .getSettings({ force: true, userKey })
      .then((fresh) => {
        if (!active) return;
        setSettings(fresh);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        if (!cached) {
          setError(err instanceof Error ? err.message : 'Gagal memuat pengaturan dosen.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userKey]);

  const syncAfterMutation = async (updated?: DosenSignatureSettings | null) => {
    dosenKpApi.invalidateSnapshot();
    if (updated) {
      setSettings(updated);
      return;
    }
    try {
      const fresh = await dosenSettingsApi.getSettings({ force: true, userKey });
      setSettings(fresh);
    } catch {
      // Gunakan respons terbaru jika refetch gagal
    }
  };

  const handleFileChange = async (
    kind: AssetKind,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > MAX_PNG_BYTES) {
      showError('Ukuran Terlalu Besar', 'Maksimal 2 MB.');
      return;
    }

    if (!(await isValidPngFile(file))) {
      showError('Format Tidak Valid', 'Wajib PNG transparan (.png).');
      return;
    }

    const label = kind === 'signature' ? 'Tanda Tangan' : 'Paraf';
    setBusyKind(kind);
    try {
      const updated =
        kind === 'signature'
          ? await dosenSettingsApi.uploadSignature(file, userKey)
          : await dosenSettingsApi.uploadParaf(file, userKey);
      await syncAfterMutation(updated);
      showSuccess(`${label} Disimpan`, `${label} PNG berhasil disimpan.`);
    } catch (err) {
      showError(
        'Gagal Mengunggah',
        err instanceof Error ? err.message : 'Tidak dapat mengunggah berkas.',
      );
    } finally {
      setBusyKind(null);
    }
  };

  const handleDelete = async (kind: AssetKind) => {
    const label = kind === 'signature' ? 'Tanda Tangan' : 'Paraf';
    setBusyKind(kind);
    try {
      const updated =
        kind === 'signature'
          ? await dosenSettingsApi.deleteSignature(userKey)
          : await dosenSettingsApi.deleteParaf(userKey);
      await syncAfterMutation(updated);
      showSuccess(`${label} Dihapus`, `${label} berhasil dihapus.`);
    } catch (err) {
      showError(
        'Gagal Menghapus',
        err instanceof Error ? err.message : 'Tidak dapat menghapus berkas.',
      );
    } finally {
      setBusyKind(null);
    }
  };

  if (loading) return <DosenLoadingCard text="Memuat pengaturan dosen…" />;
  if (error) return <Alert t="error">{error}</Alert>;

  const cards: Array<{
    kind: AssetKind;
    title: string;
    subtitle: string;
    Icon: typeof PenTool;
    inputRef: RefObject<HTMLInputElement>;
    hasAsset: boolean;
    dataUrl: string | null;
    alt: string;
  }> = [
    {
      kind: 'signature',
      title: 'Tanda Tangan (TTD)',
      subtitle: 'Untuk Form Nilai KP PDF.',
      Icon: PenTool,
      inputRef: sigInputRef,
      hasAsset: Boolean(settings?.has_signature),
      dataUrl: settings?.signature_data_url ?? null,
      alt: 'Pratinjau Tanda Tangan',
    },
    {
      kind: 'paraf',
      title: 'Paraf',
      subtitle: 'Untuk paraf logbook mahasiswa.',
      Icon: Stamp,
      inputRef: parafInputRef,
      hasAsset: Boolean(settings?.has_paraf),
      dataUrl: settings?.paraf_data_url ?? null,
      alt: 'Pratinjau Paraf',
    },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <DsSectionCard className={cardSurfaceCls}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <span
              className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
              style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
            >
              <PenTool className="h-5 w-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
            </span>
            <div>
              <h2 className="font-bold text-xl text-[#0038BC] leading-tight">
                Pengaturan Tanda Tangan &amp; Paraf
              </h2>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {cards.map(({ kind, title, subtitle, Icon, inputRef, hasAsset, dataUrl, alt }) => {
            const isBusy = busyKind !== null;
            return (
              <section
                key={kind}
                className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4 shadow-[0_8px_20px_-12px_rgba(15,23,42,0.12)]"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="rounded-xl p-2 shrink-0 inline-flex items-center justify-center"
                    style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
                  >
                    <Icon className="h-4 w-4" strokeWidth={2} style={{ color: '#EF8F00' }} />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-[#0038BC] leading-tight">
                      {title}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
                  </div>
                </div>

                <div className="h-28 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 flex items-center justify-center overflow-hidden p-2">
                  {dataUrl ? (
                    <img
                      src={dataUrl}
                      alt={alt}
                      className="max-h-24 max-w-48 object-contain"
                    />
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                      <FileImage className="w-4 h-4" />
                      Belum ada
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={inputRef}
                    type="file"
                    accept="image/png,.png"
                    className="hidden"
                    onChange={(e) => void handleFileChange(kind, e)}
                  />
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => inputRef.current?.click()}
                    className={hasAsset ? editBtnCls : uploadBtnCls}
                  >
                    {hasAsset ? (
                      <>
                        <Pencil className="w-4 h-4" />
                        Edit
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4" />
                        Unggah
                      </>
                    )}
                  </button>
                  {hasAsset && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDelete(kind)}
                      className={dosenBtnCls.danger}
                    >
                      <Trash2 className="w-4 h-4" />
                      Hapus
                    </button>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </DsSectionCard>

      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
