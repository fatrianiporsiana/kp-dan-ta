import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Plus,
  RotateCcw,
  Search,
  Send,
  XCircle,
} from 'lucide-react';
import { Alert, AutoTextarea, Badge } from '../../../components/ui';
import { DsPrimaryButton, DsSectionCard } from '../../../components/DesignSystem';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { useAuth } from '../../../Auth';
import { kpApi, type LogbookDetailItem, type LogbookEntry } from './api';
import { generateLogbookPrintDoc } from './kpMahasiswaDocs';
import {
  FileReaderModal,
  LoadingCard,
  useSnapshot,
  type PreviewTarget,
} from './shared';

type LogbookView = 'list' | 'create' | 'detail';
type StatusFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';

export function Logbook() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useSnapshot();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  const [view, setView] = useState<LogbookView>('list');
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');

  const [tanggal, setTanggal] = useState('');
  const [bidangKerja, setBidangKerja] = useState('');
  const [aktivitas, setAktivitas] = useState('');
  const [prosesPenyelesaian, setProsesPenyelesaian] = useState('');
  const [luaranHasil, setLuaranHasil] = useState('');
  const [fotoName, setFotoName] = useState('');
  const [fotoFile, setFotoFile] = useState<File | null>(null);
  const [fotoPreviewUrl, setFotoPreviewUrl] = useState('');
  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null);
  const [err, setErr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const modalBlobUrlRef = useRef<string | null>(null);

  const revokeModalBlob = () => {
    if (modalBlobUrlRef.current) {
      URL.revokeObjectURL(modalBlobUrlRef.current);
      modalBlobUrlRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      if (fotoPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(fotoPreviewUrl);
      }
    };
  }, [fotoPreviewUrl]);

  useEffect(() => {
    return () => {
      revokeModalBlob();
    };
  }, []);

  const entries = useMemo(() => data?.logbookEntries ?? [], [data?.logbookEntries]);
  const detailMap = useMemo(() => data?.logbookDetails ?? {}, [data?.logbookDetails]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((entry) => {
      const st = String(entry.status || 'PENDING').toUpperCase();
      if (statusFilter === 'APPROVED' && st !== 'APPROVED' && st !== 'COMPLETED') return false;
      if (statusFilter === 'PENDING' && st !== 'PENDING' && st !== 'IN_REVIEW') return false;
      if (statusFilter === 'REJECTED' && st !== 'REJECTED') return false;
      if (!q) return true;
      const d = detailMap[entry.id];
      return [
        entry.tanggal,
        entry.aktivitas,
        d?.bidangKerja,
        d?.luaranHasil,
        entry.catatanPembimbing,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [entries, detailMap, query, statusFilter]);

  if (loading) {
    return <LoadingCard />;
  }

  if (error || !data) {
    return (
      <DsSectionCard className="p-5 sm:p-6 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg space-y-3">
        <Alert t="error">{error || 'Data logbook tidak dapat dimuat.'}</Alert>
        <div>
          <DsPrimaryButton onClick={() => void reload()}>Coba Lagi</DsPrimaryButton>
        </div>
      </DsSectionCard>
    );
  }

  const nim = user?.nim || data.nim;
  const studentName = user?.name || data.name;
  const hasActiveFilter = query.trim() !== '' || statusFilter !== 'ALL';
  const approvedCount = entries.filter(
    (e) => e.status === 'APPROVED' || e.status === 'COMPLETED',
  ).length;

  const isAccByDosen = (item: LogbookEntry) =>
    item.status === 'APPROVED' || item.status === 'COMPLETED';

  const handleCloseModal = () => {
    revokeModalBlob();
    setPreviewTarget(null);
  };

  const resetForm = () => {
    setTanggal('');
    setBidangKerja('');
    setAktivitas('');
    setProsesPenyelesaian('');
    setLuaranHasil('');
    setFotoFile(null);
    setFotoName('');
    setFotoPreviewUrl('');
    setErr('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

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
      revokeModalBlob();
      if (src.startsWith('blob:')) {
        modalBlobUrlRef.current = src;
      }
      setPreviewTarget({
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

  const handleDownloadServerPdf = async () => {
    setDownloadingPdf(true);
    try {
      const url = await kpApi.fetchLogbookPdfUrl();
      revokeModalBlob();
      modalBlobUrlRef.current = url;
      setPreviewTarget({
        label: 'Logbook KP Resmi (PDF)',
        fileName: `Logbook_KP_${nim}.pdf`,
        url,
        isImage: false,
      });
    } catch (err) {
      showError(
        'Gagal Memuat PDF',
        err instanceof Error ? err.message : 'PDF logbook gagal dimuat dari server.',
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleDownloadEntryPdf = async (detail: LogbookDetailItem) => {
    try {
      const url = await kpApi.fetchLogbookPdfUrl();
      const a = document.createElement('a');
      a.href = url;
      a.download = `Logbook_KP_${nim}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      return;
    } catch {
      // Fallback ke cetak lokal jika PDF server tidak tersedia
    }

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
      }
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

      resetForm();
      await reload();
      setView('list');
      showSuccess(
        'Logbook Berhasil Dikirim',
        'Catatan logbook harian Anda telah dikirim ke dosen pembimbing untuk ditinjau.',
      );
    } catch (submitErr) {
      const msg =
        submitErr instanceof Error && submitErr.message
          ? submitErr.message
          : 'Gagal mengirim logbook ke dosen pembimbing.';
      setErr(msg);
      showError('Logbook Gagal Dikirim', msg);
    } finally {
      setSubmitting(false);
    }
  };

  /* ───────────────────────── Detail View ───────────────────────── */
  if (view === 'detail' && selectedEntryId) {
    const entry = entries.find((item) => item.id === selectedEntryId);
    if (!entry) {
      return (
        <DsSectionCard className="p-5 sm:p-6 space-y-4 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg">
          <Alert t="error">Entri logbook tidak ditemukan.</Alert>
          <div>
            <button
              type="button"
              onClick={() => {
                setSelectedEntryId(null);
                setView('list');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#0038BC]/30 bg-white px-3.5 py-2 text-xs font-bold text-[#0038BC] hover:bg-[#eef2fa] transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Kembali
            </button>
          </div>
        </DsSectionCard>
      );
    }

    const detail: LogbookDetailItem = {
      ...entry,
      ...(detailMap[entry.id] || {}),
    };
    const acc = isAccByDosen(entry);

    return (
      <div className="space-y-4">
        <DsSectionCard className="p-5 sm:p-6 space-y-5 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEEEEE] pb-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedEntryId(null);
                  setView('list');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#0038BC]/30 bg-white px-3.5 py-2 text-xs font-bold text-[#0038BC] hover:bg-[#eef2fa] transition cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Kembali
              </button>
              <div>
                <h2 className="font-bold text-lg sm:text-xl text-[#0038BC]">
                  Detail Logbook KP
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tanggal: {entry.tanggal} · Pembimbing: {data.assignedDosen || '-'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge s={entry.status} />
              {acc && (
                <DsPrimaryButton onClick={() => void handleDownloadEntryPdf(detail)}>
                  <Download className="w-4 h-4" />
                  Unduh PDF
                </DsPrimaryButton>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm">
            <div className="rounded-2xl border border-[#EEEEEE] bg-[#EEEEEE]/35 p-4 space-y-1">
              <p className="text-xs font-bold text-[#0038BC]">Bidang / Topik</p>
              <p className="text-slate-800">{detail.bidangKerja || '-'}</p>
            </div>
            <div className="rounded-2xl border border-[#EEEEEE] bg-[#EEEEEE]/35 p-4 space-y-1">
              <p className="text-xs font-bold text-[#0038BC]">Luaran / Hasil</p>
              <p className="text-slate-800">{detail.luaranHasil || '-'}</p>
            </div>
          </div>

          <div className="space-y-3 text-xs sm:text-sm">
            <div className="rounded-2xl border border-[#EEEEEE] bg-[#EEEEEE]/35 p-4 space-y-1">
              <p className="text-xs font-bold text-[#0038BC]">Deskripsi Masalah / Kegiatan</p>
              <p className="text-slate-800 whitespace-pre-line">{entry.aktivitas}</p>
            </div>
            <div className="rounded-2xl border border-[#EEEEEE] bg-[#EEEEEE]/35 p-4 space-y-1">
              <p className="text-xs font-bold text-[#0038BC]">Proses Penyelesaian</p>
              <p className="text-slate-800 whitespace-pre-line">
                {detail.prosesPenyelesaian || '-'}
              </p>
            </div>
          </div>

          {detail.fotoName && (
            <div className="rounded-2xl border border-[#EEEEEE] bg-[#EEEEEE]/35 p-4 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-slate-700 truncate">
                Dokumentasi: {detail.fotoName}
              </span>
              {(detail.fotoStorageKey || detail.fotoDataUrl) && (
                <button
                  type="button"
                  onClick={() => void handlePreviewSavedPhoto(detail)}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#0038BC]/30 bg-white px-3 py-1.5 text-xs font-bold text-[#0038BC] hover:bg-[#eef2fa] transition cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Pratinjau Foto
                </button>
              )}
            </div>
          )}

          {entry.catatanPembimbing && (
            <Alert t={entry.status === 'REJECTED' ? 'error' : 'info'}>
              Catatan Dosen Pembimbing: <b>{entry.catatanPembimbing}</b>
            </Alert>
          )}
        </DsSectionCard>

        <FileReaderModal preview={previewTarget} onClose={handleCloseModal} />
        <ActionPopup popup={popup} onClose={closePopup} />
      </div>
    );
  }

  /* ───────────────────────── Create View ───────────────────────── */
  if (view === 'create') {
    return (
      <div className="space-y-4">
        <DsSectionCard className="p-5 sm:p-6 space-y-5 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEEEEE] pb-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setView('list');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#0038BC]/30 bg-white px-3.5 py-2 text-xs font-bold text-[#0038BC] hover:bg-[#eef2fa] transition cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Kembali
              </button>
              <div>
                <h2 className="font-bold text-lg sm:text-xl text-[#0038BC]">
                  Tambah Logbook KP
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Dosen Pembimbing: {data.assignedDosen || data.regData?.dosen || '-'}
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#0038BC] mb-1">
                  Tanggal <span className="text-red-600">*</span>
                </label>
                <input
                  type="date"
                  value={tanggal}
                  onChange={(e) => setTanggal(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:border-[#0038BC] focus:ring-2 focus:ring-[#0038BC]/15"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0038BC] mb-1">
                  Bidang Kerja / Topik <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  value={bidangKerja}
                  onChange={(e) => setBidangKerja(e.target.value)}
                  placeholder="Contoh: Pembuatan Website / Analisis Data"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:border-[#0038BC] focus:ring-2 focus:ring-[#0038BC]/15"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0038BC] mb-1">
                Deskripsi Masalah / Kegiatan <span className="text-red-600">*</span>
              </label>
              <AutoTextarea
                rows={2}
                value={aktivitas}
                onChange={(e) => setAktivitas(e.target.value)}
                placeholder="Uraikan masalah atau kegiatan harian..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:border-[#0038BC] focus:ring-2 focus:ring-[#0038BC]/15"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0038BC] mb-1">
                Proses Penyelesaian <span className="text-red-600">*</span>
              </label>
              <AutoTextarea
                rows={2}
                value={prosesPenyelesaian}
                onChange={(e) => setProsesPenyelesaian(e.target.value)}
                placeholder="Jelaskan langkah penyelesaian..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:border-[#0038BC] focus:ring-2 focus:ring-[#0038BC]/15"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#0038BC] mb-1">
                  Luaran / Hasil <span className="text-red-600">*</span>
                </label>
                <input
                  type="text"
                  value={luaranHasil}
                  onChange={(e) => setLuaranHasil(e.target.value)}
                  placeholder="Hasil yang dicapai"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:outline-none focus:border-[#0038BC] focus:ring-2 focus:ring-[#0038BC]/15"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#0038BC] mb-1">
                  Foto Dokumentasi (Opsional)
                </label>
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    handlePhotoChange(e.dataTransfer.files?.[0]);
                  }}
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-xl border-2 border-dashed border-slate-300 hover:border-[#EF8F00] bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-600 cursor-pointer transition"
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => handlePhotoChange(e.target.files?.[0])}
                    className="hidden"
                  />
                  <span className="font-semibold text-[#0038BC]">Pilih foto</span>{' '}
                  atau seret &amp; lepas gambar (JPG/PNG/WEBP)
                </div>
                {fotoName && fotoPreviewUrl && (
                  <div className="mt-2 flex items-center gap-2.5 rounded-xl border border-[#0038BC]/20 bg-[#eef2fa]/50 p-2">
                    <img
                      src={fotoPreviewUrl}
                      alt={fotoName}
                      className="h-10 w-10 rounded-lg object-cover border border-slate-200 shrink-0"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewTarget({
                          label: 'Dokumentasi Logbook',
                          fileName: fotoName,
                          url: fotoPreviewUrl,
                          isImage: true,
                        })
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0038BC] underline hover:text-[#EF8F00] cursor-pointer truncate"
                    >
                      <Eye className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{fotoName}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {err && <Alert t="error">{err}</Alert>}

            <div className="flex justify-end gap-2 pt-2 border-t border-[#EEEEEE]">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  resetForm();
                  setView('list');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#0038BC]/30 bg-white px-4 py-2 text-xs sm:text-sm font-bold text-[#0038BC] hover:bg-[#eef2fa] transition cursor-pointer"
              >
                Batal
              </button>
              <DsPrimaryButton type="submit" loading={submitting}>
                <Send className="w-4 h-4" />
                Kirim ke Dosen
              </DsPrimaryButton>
            </div>
          </form>
        </DsSectionCard>

        <FileReaderModal preview={previewTarget} onClose={handleCloseModal} />
        <ActionPopup popup={popup} onClose={closePopup} />
      </div>
    );
  }

  /* ───────────────────────── List View (Initial) ───────────────────────── */
  return (
    <div className="space-y-4">
      <DsSectionCard className="p-5 sm:p-6 space-y-5 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEEEEE] pb-4">
          <div className="flex items-center gap-3">
            <span
              className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
              style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
            >
              <BookOpen className="h-5 w-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
            </span>
            <div>
              <h2 className="font-bold text-xl text-[#0038BC] leading-tight">
                Logbook Kegiatan Harian KP
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pembimbing: {data.assignedDosen || data.regData?.dosen || '-'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-700 tabular-nums">
              Disetujui: {approvedCount}
            </span>
            <span className="rounded-full bg-[#eef2fa] border border-[#0038BC]/20 px-3 py-1 text-xs font-bold text-[#0038BC] tabular-nums">
              Total: {filtered.length}
            </span>
            {approvedCount > 0 && (
              <button
                type="button"
                disabled={downloadingPdf}
                onClick={() => void handleDownloadServerPdf()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#0038BC]/30 bg-white px-3.5 py-2 text-xs font-bold text-[#0038BC] hover:bg-[#eef2fa] disabled:opacity-50 transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {downloadingPdf ? 'Memuat…' : 'Pratinjau PDF'}
              </button>
            )}
            <DsPrimaryButton onClick={() => setView('create')}>
              <Plus className="w-4 h-4" />
              Tambah Logbook
            </DsPrimaryButton>
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-8 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari tanggal, bidang/topik, aktivitas, atau luaran..."
                className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
              />
            </div>

            <div className="md:col-span-4">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                aria-label="Filter status logbook"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
              >
                <option value="ALL">Semua Status</option>
                <option value="PENDING">Menunggu ACC Dosen</option>
                <option value="APPROVED">Disetujui Dosen</option>
                <option value="REJECTED">Ditolak / Revisi</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-600">
              Menampilkan <b className="text-[#0038BC]">{filtered.length}</b> dari{' '}
              <b className="text-slate-800">{entries.length}</b> catatan logbook
            </span>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setStatusFilter('ALL');
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#EF8F00]/50 bg-white px-2.5 py-1 font-semibold text-[#EF8F00] hover:bg-[#FDF5EC] transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Filter
              </button>
            )}
          </div>
        </div>

        {entries.length === 0 ? (
          <Alert>Belum ada catatan logbook. Klik &ldquo;Tambah Logbook&rdquo; untuk memulai.</Alert>
        ) : filtered.length === 0 ? (
          <Alert t="info">Tidak ada catatan logbook yang cocok dengan pencarian/filter.</Alert>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-[#EEEEEE]">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="bg-[#EEEEEE]/60 border-b border-[#EEEEEE] text-[#0038BC] font-bold">
                  <th className="py-3 px-3 w-12 text-center">No</th>
                  <th className="py-3 px-3 text-center">Tanggal</th>
                  <th className="py-3 px-3 text-center">Bidang / Topik</th>
                  <th className="py-3 px-3 text-center">Status ACC Dosen</th>
                  <th className="py-3 px-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEEEEE] bg-white">
                {filtered.map((entry, idx) => {
                  const acc = isAccByDosen(entry);
                  const rejected = entry.status === 'REJECTED';
                  const detail: LogbookDetailItem = {
                    ...entry,
                    ...(detailMap[entry.id] || {}),
                  };

                  return (
                    <tr
                      key={entry.id}
                      className="hover:bg-[#eef2fa]/35 transition-colors align-middle"
                    >
                      <td className="py-3.5 px-3 text-center font-semibold text-slate-400 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3.5 px-3 text-center font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                        {entry.tanggal}
                      </td>
                      <td className="py-3.5 px-3 max-w-xs">
                        <p className="font-bold text-slate-900 line-clamp-1">
                          {detail.bidangKerja || '-'}
                        </p>
                        <p className="text-xs text-slate-500 line-clamp-1">{entry.aktivitas}</p>
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <div className="inline-flex flex-col items-center gap-1">
                          <Badge s={entry.status} />
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600">
                            {acc ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                Di-ACC Dosen
                              </>
                            ) : rejected ? (
                              <>
                                <XCircle className="w-3.5 h-3.5 text-red-600" />
                                Perlu Revisi
                              </>
                            ) : (
                              <>
                                <Clock className="w-3.5 h-3.5 text-[#EF8F00]" />
                                Menunggu ACC
                              </>
                            )}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-center whitespace-nowrap">
                        <div className="inline-flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedEntryId(entry.id);
                              setView('detail');
                            }}
                            className="inline-flex items-center gap-1 rounded-xl border border-[#0038BC]/30 bg-white px-3 py-1.5 text-xs font-bold text-[#0038BC] hover:bg-[#eef2fa] transition cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Detail
                          </button>
                          {acc && (
                            <button
                              type="button"
                              onClick={() => void handleDownloadEntryPdf(detail)}
                              className="inline-flex items-center justify-center rounded-xl border border-[#0038BC]/30 bg-white p-2 text-[#0038BC] hover:bg-[#eef2fa] transition cursor-pointer"
                              title="Unduh Logbook PDF"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </DsSectionCard>

      <FileReaderModal preview={previewTarget} onClose={handleCloseModal} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
