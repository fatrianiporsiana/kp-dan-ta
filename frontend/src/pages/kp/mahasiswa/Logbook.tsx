import { useEffect, useRef, useState } from 'react';
import { BookOpen, Download, Send, CheckCircle2, Clock, Eye } from 'lucide-react';
import { Badge, Alert, AutoTextarea } from '../../../components/ui';
import { DsSectionCard, DsPrimaryButton } from '../../../components/DesignSystem';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { useAuth } from '../../../Auth';
import { kpApi, type LogbookDetailItem, type LogbookEntry } from './api';
import { generateLogbookPrintDoc } from './kpMahasiswaDocs';
import {
  useSnapshot,
  LoadingCard,
  FileReaderModal,
  type PreviewTarget,
} from './shared';

export function Logbook() {
  const { user } = useAuth();
  const { data, loading, reload } = useSnapshot();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  const [tanggal, setTanggal] = useState('');
  const [bidangKerja, setBidangKerja] = useState('');
  const [aktivitas, setAktivitas] = useState('');
  const [prosesPenyelesaian, setProsesPenyelesaian] = useState('');
  const [luaranHasil, setLuaranHasil] = useState('');
  const [fotoName, setFotoName] = useState('');
  const [fotoFile, setFotoFile] = useState<File | null>(null);
  const [fotoPreviewUrl, setFotoPreviewUrl] = useState('');
  const [previewPhoto, setPreviewPhoto] = useState<PreviewTarget | null>(null);
  const [err, setErr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (fotoPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(fotoPreviewUrl);
      }
    };
  }, [fotoPreviewUrl]);

  if (loading || !data) {
    return <LoadingCard />;
  }

  const nim = user?.nim || data.nim;
  const studentName = user?.name || data.name;
  const detailMap = data.logbookDetails || {};
  const entries = data.logbookEntries || [];

  const handlePhotoChange = (file?: File) => {
    if (!file) {
      setFotoFile(null);
      setFotoName('');
      setFotoPreviewUrl('');
      return;
    }
    if (!file.type.startsWith('image/')) {
      if (fileInputRef.current) fileInputRef.current.value = '';
      setFotoFile(null);
      setFotoName('');
      setFotoPreviewUrl('');
      const msg = 'Dokumentasi foto harus berupa file gambar.';
      setErr(msg);
      showError('Format Foto Tidak Valid', msg);
      return;
    }
    setErr('');
    setFotoFile(file);
    setFotoName(file.name);
    setFotoPreviewUrl(URL.createObjectURL(file));
  };

  const handlePreviewSavedPhoto = async (detail: LogbookDetailItem) => {
    if (!detail.fotoName) return;
    const src = await kpApi.getLogbookPhotoDataUrl(detail);
    if (src) {
      setPreviewPhoto({
        label: 'Dokumentasi Logbook',
        fileName: detail.fotoName,
        url: src,
        isImage: true,
      });
    } else {
      showError(
        'Foto Tidak Tersedia',
        'Berkas dokumentasi foto tidak ditemukan di penyimpanan lokal browser.',
      );
    }
  };

  const handleDownloadPdf = async (detail: LogbookDetailItem) => {
    try {
      const fotoSrc = await kpApi.getLogbookPhotoDataUrl(detail);
      const result = generateLogbookPrintDoc({
        nim,
        name: studentName,
        item: detail,
        assignedDosen: data.assignedDosen || data.regData?.dosen,
        fotoDataUrl: fotoSrc,
      });
      if (!result.opened) {
        showError(
          'Gagal Membuka Dokumen',
          'Browser memblokir jendela cetak atau fitur cetak tidak tersedia.',
        );
        return;
      }
      showSuccess(
        'Dokumen Logbook Siap Dicetak',
        `Dokumen logbook (${result.docId}) telah dibuka di tab baru.`,
      );
    } catch {
      showError('Gagal Membuat Dokumen', 'Terjadi kendala saat menyiapkan dokumen logbook.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !tanggal.trim() ||
      !bidangKerja.trim() ||
      !aktivitas.trim() ||
      !prosesPenyelesaian.trim() ||
      !luaranHasil.trim()
    ) {
      const msg =
        'Lengkapi tanggal, bidang kerja, deskripsi masalah, proses penyelesaian, dan luaran/hasil.';
      setErr(msg);
      showError('Data Logbook Belum Lengkap', msg);
      return;
    }

    setErr('');
    setSubmitting(true);
    try {
      await kpApi.submitLogbookEntry(nim, {
        tanggal: tanggal.trim(),
        aktivitas: aktivitas.trim(),
        namaMahasiswa: studentName,
        bidangKerja: bidangKerja.trim(),
        prosesPenyelesaian: prosesPenyelesaian.trim(),
        luaranHasil: luaranHasil.trim(),
        fotoName: fotoName || undefined,
        fotoFile,
      });

      setTanggal('');
      setBidangKerja('');
      setAktivitas('');
      setProsesPenyelesaian('');
      setLuaranHasil('');
      setFotoFile(null);
      setFotoName('');
      setFotoPreviewUrl('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      await reload();
      showSuccess(
        'Logbook Berhasil Dikirim',
        'Catatan logbook harian Anda telah dikirim ke dosen pembimbing untuk ditinjau.',
      );
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Gagal mengirim logbook ke dosen pembimbing.';
      setErr(msg);
      showError('Logbook Gagal Dikirim', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const isAccByDosen = (item: LogbookEntry) =>
    item.status === 'APPROVED' || item.status === 'COMPLETED';

  return (
    <div className="space-y-5">
      <DsSectionCard className="space-y-4">
        <div className="flex items-center gap-3 border-b border-slate-200 pb-3">
          <span className="rounded-xl bg-orange-50 text-[#e07016] p-2.5">
            <BookOpen className="w-5 h-5" />
          </span>
          <div>
            <h2 className="font-bold text-base sm:text-lg text-[#1d399c]">
              Logbook Kegiatan Harian KP
            </h2>
            <p className="text-xs text-slate-600">
              Kirim logbook harian ke dosen pembimbing. Setelah di-ACC, Anda dapat mengunduh PDF.
            </p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tanggal <span className="text-red-600">*</span>
              </label>
              <input
                type="date"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:border-[#1d399c]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Bidang Kerja <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                value={bidangKerja}
                onChange={(e) => setBidangKerja(e.target.value)}
                placeholder="Contoh: Pembuatan Website / Analisis Data"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:border-[#1d399c]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Deskripsi Masalah / Kegiatan <span className="text-red-600">*</span>
            </label>
            <AutoTextarea
              rows={2}
              value={aktivitas}
              onChange={(e) => setAktivitas(e.target.value)}
              placeholder="Uraikan masalah atau kegiatan harian..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:border-[#1d399c]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Proses Penyelesaian <span className="text-red-600">*</span>
            </label>
            <AutoTextarea
              rows={2}
              value={prosesPenyelesaian}
              onChange={(e) => setProsesPenyelesaian(e.target.value)}
              placeholder="Jelaskan langkah penyelesaian..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:border-[#1d399c]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Luaran / Hasil <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                value={luaranHasil}
                onChange={(e) => setLuaranHasil(e.target.value)}
                placeholder="Hasil yang dicapai"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:border-[#1d399c]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Foto Dokumentasi
              </label>
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handlePhotoChange(e.dataTransfer.files?.[0]);
                }}
                onClick={() => fileInputRef.current?.click()}
                className="rounded-lg border-2 border-dashed border-slate-300 hover:border-[#e07016] bg-slate-50/70 px-3 py-2.5 text-xs text-slate-600 cursor-pointer transition"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handlePhotoChange(e.target.files?.[0])}
                  className="hidden"
                />
                <span className="font-semibold text-[#1d399c]">Pilih foto</span>{' '}
                atau seret &amp; lepas gambar ke sini (JPG/PNG/WEBP)
              </div>
              {fotoName && fotoPreviewUrl && (
                <div className="mt-2 flex items-center gap-2.5 rounded-lg border border-blue-200 bg-blue-50/40 p-2">
                  <img
                    src={fotoPreviewUrl}
                    alt={fotoName}
                    className="h-12 w-12 rounded-md object-cover border border-slate-200 shrink-0"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewPhoto({
                        label: 'Dokumentasi Logbook',
                        fileName: fotoName,
                        url: fotoPreviewUrl,
                        isImage: true,
                      })
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1d399c] underline hover:text-[#e07016] cursor-pointer truncate"
                  >
                    <Eye className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{fotoName}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {err && <Alert t="error">{err}</Alert>}

          <div className="flex justify-end pt-1">
            <DsPrimaryButton type="submit" loading={submitting}>
              <Send className="w-4 h-4" />
              Kirim
            </DsPrimaryButton>
          </div>
        </form>
      </DsSectionCard>

      <DsSectionCard className="space-y-3">
        <h3 className="font-bold text-sm text-[#1d399c]">
          Riwayat Logbook ({entries.length})
        </h3>

        {entries.length === 0 ? (
          <Alert t="info">Belum ada logbook yang dikirim.</Alert>
        ) : (
          <div className="space-y-2.5">
            {entries.map((entry) => {
              const acc = isAccByDosen(entry);
              const detail: LogbookDetailItem = {
                ...entry,
                ...(detailMap[entry.id] || {}),
              };

              return (
                <div
                  key={entry.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-900">{entry.tanggal}</span>
                      <Badge s={entry.status} />
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600">
                        {acc ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            Di-ACC Dosen Pembimbing
                          </>
                        ) : (
                          <>
                            <Clock className="w-3.5 h-3.5 text-amber-600" />
                            Menunggu ACC Dosen Pembimbing
                          </>
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700">{entry.aktivitas}</p>
                    {detail.fotoName && (
                      <div className="pt-0.5">
                        {detail.fotoStorageKey || detail.fotoDataUrl ? (
                          <button
                            type="button"
                            onClick={() => void handlePreviewSavedPhoto(detail)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1d399c] underline hover:text-[#e07016] cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            {detail.fotoName}
                          </button>
                        ) : (
                          <span className="text-xs text-slate-500">{detail.fotoName}</span>
                        )}
                      </div>
                    )}
                    {entry.catatanPembimbing && (
                      <p className="text-[11px] text-slate-500">
                        Catatan pembimbing: {entry.catatanPembimbing}
                      </p>
                    )}
                  </div>

                  {acc && (
                    <DsPrimaryButton
                      onClick={() => void handleDownloadPdf(detail)}
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download PDF
                    </DsPrimaryButton>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </DsSectionCard>

      <FileReaderModal preview={previewPhoto} onClose={() => setPreviewPhoto(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}