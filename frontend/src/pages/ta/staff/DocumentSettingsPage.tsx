import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Eye,
  FileText,
  FileUp,
  Megaphone,
  Pencil,
  Plus,
  Save,
  Settings,
  Trash2,
} from 'lucide-react';
import { Alert, AutoTextarea } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import {
  MAX_WORD_TEMPLATE_MB,
  formatRentangTanggalIndo,
  formatTanggalIndo,
  isValidDateRange,
  isWordTemplateFile,
  taStaffApi,
  type TaAnnouncement,
  type TaDocumentSettings,
  type UploadedTemplateMeta,
} from './api';
import {
  ConfirmPopup,
  LoadError,
  StaffFileReaderModal,
  StaffLoadingCard,
  formatFileSizeLabel,
  staffBtnCls,
  staffInputCls,
  taStaffPath,
  useSnapshot,
  type StaffPreviewTarget,
} from './shared';

export type TaSettingsSection =
  | 'menu'
  | 'template'
  | 'periode'
  | 'pengumuman'
  | 'pengumuman-tambah'
  | 'pengumuman-detail'
  | 'pengumuman-edit';

function SubPageHeader({
  title,
  subtitle,
  onBack,
  rightAction,
}: {
  title: string;
  subtitle?: string;
  onBack: () => void;
  rightAction?: React.ReactNode;
}) {
  return (
    <DsSectionCard className="p-5 sm:p-6 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button type="button" onClick={onBack} className={staffBtnCls.outlineBlueSm}>
            <ArrowLeft className="w-4 h-4" />
            Kembali
          </button>
          <div className="min-w-0">
            <h2 className="font-bold text-lg sm:text-xl text-[#0038BC] truncate">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
        </div>
        {rightAction}
      </div>
    </DsSectionCard>
  );
}

/* ───────────────────────── 1. Menu Utama Pengaturan TA ───────────────────────── */

function SettingsMenuHome({
  settings,
  announcements,
  onReload,
}: {
  settings: TaDocumentSettings;
  announcements: TaAnnouncement[];
  onReload: () => Promise<void>;
}) {
  const nav = useNavigate();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();
  const [toggling, setToggling] = useState(false);

  const allowWithoutKp = Boolean(settings.izinkanTaTanpaKpSelesai);

  const handleToggleTaActivation = async () => {
    setToggling(true);
    try {
      const nextVal = !allowWithoutKp;
      await taStaffApi.saveDocumentSettings({
        ...settings,
        izinkanTaTanpaKpSelesai: nextVal,
      });
      await onReload();
      showSuccess(
        'Pengaturan Aktivasi TA Diperbarui',
        nextVal
          ? 'Mahasiswa dapat mendaftar TA meski KP belum selesai.'
          : 'Pendaftaran TA mewajibkan KP selesai.',
      );
    } catch (err) {
      showError(
        'Gagal Menyimpan Pengaturan',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan pengaturan.',
      );
    } finally {
      setToggling(false);
    }
  };

  const menus = [
    {
      to: taStaffPath('pengaturan-ta/template'),
      title: 'Template Dokumen TA',
      desc: 'Kelola template Word Form TA Skripsi & Jurnal Mandiri.',
      badge: `${
        Number(Boolean(settings.templateFormTa)) + Number(Boolean(settings.templateFormJurnal))
      }/2 kustom`,
      Icon: FileUp,
    },
    {
      to: taStaffPath('pengaturan-ta/periode'),
      title: 'Periode Bimbingan & Penyelesaian',
      desc: 'Atur tanggal mulai dan selesai kartu bimbingan serta penyelesaian TA.',
      badge: formatRentangTanggalIndo(
        settings.tanggalMulaiBimbingan,
        settings.tanggalSelesaiBimbingan,
      ),
      Icon: CalendarClock,
    },
    {
      to: taStaffPath('pengaturan-ta/pengumuman'),
      title: 'Pengumuman TA',
      desc: 'Kelola pengumuman resmi TA untuk mahasiswa.',
      badge: `${announcements.length} pengumuman`,
      Icon: Megaphone,
    },
  ];

  return (
    <DsSectionCard className="p-5 sm:p-6 space-y-5 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEEEEE] pb-4">
        <div className="flex items-center gap-3">
          <span
            className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
            style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
          >
            <Settings className="h-5 w-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
          </span>
          <div>
            <h2 className="font-bold text-xl text-[#0038BC] leading-tight">Pengaturan TA</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Template dokumen, periode bimbingan, pengumuman, dan aktivasi TA.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {menus.map(({ to, title, desc, badge, Icon }) => (
          <button
            key={to}
            type="button"
            onClick={() => nav(to)}
            className="group rounded-2xl border border-[#EEEEEE] bg-white p-5 text-left flex flex-col justify-between gap-4 hover:border-[#0038BC]/50 hover:bg-[#eef2fa]/30 transition cursor-pointer"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-xl bg-[#FDF5EC] text-[#EF8F00] group-hover:bg-[#0038BC] group-hover:text-white p-2.5 transition-colors">
                  <Icon className="w-4 h-4" />
                </span>
                <ArrowRight className="w-4 h-4 text-[#0038BC] group-hover:translate-x-0.5 transition-transform" />
              </div>
              <h3 className="font-bold text-sm text-[#0038BC]">{title}</h3>
              <p className="text-xs text-slate-600">{desc}</p>
            </div>
            <span className="inline-block w-fit rounded-full bg-[#eef2fa] border border-[#0038BC]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#0038BC]">
              {badge}
            </span>
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-[#EEEEEE] bg-[#EEEEEE]/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p className="text-sm font-bold text-[#0038BC]">
            Aktivasi TA Tanpa KP Selesai
          </p>
          <p className="text-xs text-slate-600">
            Izinkan mahasiswa mendaftar TA sebelum KP selesai.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={allowWithoutKp}
          disabled={toggling}
          onClick={() => void handleToggleTaActivation()}
          className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer shrink-0 disabled:opacity-60 ${
            allowWithoutKp
              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
              : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
          }`}
        >
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              allowWithoutKp ? 'bg-white' : 'bg-slate-500'
            }`}
          />
          {allowWithoutKp ? 'Aktif (Diizinkan)' : 'Nonaktif (Wajib KP Selesai)'}
        </button>
      </div>

      <ActionPopup popup={popup} onClose={closePopup} />
    </DsSectionCard>
  );
}

/* ───────────────────────── 2. Upload Template Word TA ───────────────────────── */

function TemplateSettingsSection({
  settings,
  onReload,
}: {
  settings: TaDocumentSettings;
  onReload: () => Promise<void>;
}) {
  const nav = useNavigate();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();
  const [stagedFiles, setStagedFiles] = useState<{ ta?: File; jurnal?: File }>({});
  const [savingSlot, setSavingSlot] = useState<'ta' | 'jurnal' | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [preview, setPreview] = useState<StaffPreviewTarget | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<'ta' | 'jurnal' | null>(null);
  const blobUrlRef = useRef<string | null>(null);

  const revokeBlobUrl = () => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      revokeBlobUrl();
    };
  }, []);

  const handleClosePreview = () => {
    revokeBlobUrl();
    setPreview(null);
  };

  const processWordFile = (target: 'ta' | 'jurnal', file?: File) => {
    if (!file) return;
    if (!isWordTemplateFile(file)) {
      showError('Format Tidak Didukung', 'Hanya berkas .doc atau .docx yang diperbolehkan.');
      return;
    }
    if (file.size > MAX_WORD_TEMPLATE_MB * 1024 * 1024) {
      showError('Ukuran Terlalu Besar', `Ukuran berkas maksimal ${MAX_WORD_TEMPLATE_MB} MB.`);
      return;
    }
    setStagedFiles((prev) => ({ ...prev, [target]: file }));
  };

  const handleFileStage = (
    target: 'ta' | 'jurnal',
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    processWordFile(target, file);
  };

  const handleSaveSlot = async (slot: 'ta' | 'jurnal') => {
    const file = stagedFiles[slot];
    if (!file) return;
    setSavingSlot(slot);
    try {
      await taStaffApi.uploadTaTemplate(slot, file);
      await onReload();
      setStagedFiles((prev) => {
        const next = { ...prev };
        delete next[slot];
        return next;
      });
      showSuccess('Template Disimpan', `${file.name} berhasil diunggah ke server.`);
    } catch (err) {
      showError('Gagal Mengunggah', err instanceof Error ? err.message : 'Gagal mengunggah template.');
    } finally {
      setSavingSlot(null);
    }
  };

  const handlePreviewTemplate = async (
    slot: 'ta' | 'jurnal',
    title: string,
    meta?: UploadedTemplateMeta,
  ) => {
    const staged = stagedFiles[slot];
    if (staged) {
      revokeBlobUrl();
      const url = URL.createObjectURL(staged);
      blobUrlRef.current = url;
      setPreview({
        label: title,
        fileName: staged.name,
        url,
        kind: 'word',
        size: staged.size,
      });
      return;
    }
    if (!meta?.kode) return;
    try {
      const url = await taStaffApi.fetchTemplateBlobUrl(meta.kode);
      revokeBlobUrl();
      blobUrlRef.current = url;
      setPreview({
        label: title,
        fileName: meta.name,
        url,
        kind: 'word',
        size: meta.size,
        updatedAt: meta.updatedAt,
      });
    } catch (err) {
      showError(
        'Gagal Memuat Template',
        err instanceof Error ? err.message : 'Template gagal dimuat dari server.',
      );
    }
  };

  const handleDeleteSlot = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await taStaffApi.deleteTaTemplate(confirmDelete);
      await onReload();
      setConfirmDelete(null);
      showSuccess('Template Dihapus', 'Template dikembalikan ke bawaan sistem.');
    } catch (err) {
      showError('Gagal Menghapus', err instanceof Error ? err.message : 'Gagal menghapus template.');
    } finally {
      setDeleting(false);
    }
  };

  const renderSlot = (
    key: 'ta' | 'jurnal',
    title: string,
    defaultName: string,
    meta?: UploadedTemplateMeta,
  ) => {
    const staged = stagedFiles[key];
    const hasCustom = Boolean(staged || meta);
    const activeName = staged?.name || meta?.name || defaultName;
    const activeSize = staged?.size ?? meta?.size;
    const isBusy = savingSlot === key;

    return (
      <div className="rounded-2xl border border-[#EEEEEE] bg-[#EEEEEE]/35 p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-bold text-sm text-[#0038BC]">{title}</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Format: .doc / .docx · Maks. {MAX_WORD_TEMPLATE_MB} MB
            </p>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              staged
                ? 'bg-[#FDF5EC] text-[#EF8F00] border border-[#EF8F00]/30'
                : meta
                ? 'bg-[#eef2fa] text-[#0038BC] border border-[#0038BC]/20'
                : 'bg-slate-100 text-slate-600 border border-slate-200'
            }`}
          >
            {staged ? 'Siap Simpan' : meta ? 'Kustom' : 'Default'}
          </span>
        </div>

        <div className="rounded-xl border border-[#EEEEEE] bg-white p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <p className="font-semibold text-slate-800 truncate">{activeName}</p>
            <p className="text-[11px] text-slate-500">
              {staged
                ? `${formatFileSizeLabel(activeSize)} · Belum disimpan`
                : meta
                ? `${formatFileSizeLabel(activeSize)} · Diunggah ${formatTanggalIndo(meta.updatedAt)}`
                : 'Template bawaan sistem'}
            </p>
          </div>
          {hasCustom && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handlePreviewTemplate(key, title, meta)}
                className={staffBtnCls.outlineBlueSm}
              >
                <Eye className="w-3.5 h-3.5" />
                Pratinjau
              </button>
              {meta && !staged && (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(key)}
                  className={staffBtnCls.iconRed}
                  title="Hapus template kustom"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              processWordFile(key, e.dataTransfer.files?.[0]);
            }}
            className={`${staffBtnCls.outlineBlueSm} border-dashed`}
          >
            <FileUp className="w-3.5 h-3.5" />
            Pilih File (.doc / .docx)
            <input
              type="file"
              accept=".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={(e) => handleFileStage(key, e)}
              className="hidden"
            />
          </label>
          {staged && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleSaveSlot(key)}
              className={staffBtnCls.save}
            >
              <Save className="w-3.5 h-3.5" />
              {isBusy ? 'Mengunggah…' : 'Simpan Template'}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <SubPageHeader
        title="Template Dokumen TA"
        subtitle="Form TA Skripsi dan Form Jurnal Mandiri."
        onBack={() => nav(taStaffPath('pengaturan-ta'))}
      />

      <DsSectionCard className="p-5 sm:p-6 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {renderSlot('ta', 'Template Form TA Skripsi', 'Form TA Skripsi.docx', settings.templateFormTa)}
          {renderSlot(
            'jurnal',
            'Template Form Jurnal Mandiri',
            'Form Jurnal Mandiri.docx',
            settings.templateFormJurnal,
          )}
        </div>
      </DsSectionCard>

      <ConfirmPopup
        open={confirmDelete !== null}
        title="Hapus Template Kustom?"
        message="Template akan dikembalikan ke bawaan sistem."
        confirmLabel="Hapus Template"
        loading={deleting}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => void handleDeleteSlot()}
      />
      <StaffFileReaderModal preview={preview} onClose={handleClosePreview} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}

/* ───────────────────────── 3. Atur Periode Bimbingan TA ───────────────────────── */

function PeriodSettingsSection({
  settings,
  onReload,
}: {
  settings: TaDocumentSettings;
  onReload: () => Promise<void>;
}) {
  const nav = useNavigate();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();
  const [mulaiBimbingan, setMulaiBimbingan] = useState(settings.tanggalMulaiBimbingan);
  const [selesaiBimbingan, setSelesaiBimbingan] = useState(settings.tanggalSelesaiBimbingan);
  const [mulaiPenyelesaian, setMulaiPenyelesaian] = useState(settings.tanggalMulaiPenyelesaian);
  const [selesaiPenyelesaian, setSelesaiPenyelesaian] = useState(settings.tanggalSelesaiPenyelesaian);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setMulaiBimbingan(settings.tanggalMulaiBimbingan);
    setSelesaiBimbingan(settings.tanggalSelesaiBimbingan);
    setMulaiPenyelesaian(settings.tanggalMulaiPenyelesaian);
    setSelesaiPenyelesaian(settings.tanggalSelesaiPenyelesaian);
  }, [
    settings.tanggalMulaiBimbingan,
    settings.tanggalSelesaiBimbingan,
    settings.tanggalMulaiPenyelesaian,
    settings.tanggalSelesaiPenyelesaian,
  ]);

  const handleSave = async () => {
    if (!isValidDateRange(mulaiBimbingan, selesaiBimbingan)) {
      showError(
        'Rentang Tanggal Tidak Valid',
        'Tanggal mulai bimbingan TA harus lebih kecil atau sama dengan tanggal selesai.',
      );
      return;
    }
    if (!isValidDateRange(mulaiPenyelesaian, selesaiPenyelesaian)) {
      showError(
        'Rentang Tanggal Tidak Valid',
        'Tanggal mulai penyelesaian TA harus lebih kecil atau sama dengan tanggal selesai.',
      );
      return;
    }
    setSaving(true);
    try {
      await taStaffApi.saveDocumentSettings({
        ...settings,
        tanggalMulaiBimbingan: mulaiBimbingan,
        tanggalSelesaiBimbingan: selesaiBimbingan,
        tanggalMulaiPenyelesaian: mulaiPenyelesaian,
        tanggalSelesaiPenyelesaian: selesaiPenyelesaian,
        batasWaktuBimbingan: selesaiBimbingan,
        batasWaktuPenyelesaian: selesaiPenyelesaian,
      });
      await onReload();
      showSuccess('Periode Disimpan', 'Periode bimbingan & penyelesaian TA berhasil diperbarui.');
    } catch (err) {
      showError('Gagal Menyimpan', err instanceof Error ? err.message : 'Gagal menyimpan periode.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <SubPageHeader
        title="Periode Bimbingan & Penyelesaian TA"
        subtitle="Digunakan pada Kartu Bimbingan dan batas waktu penyelesaian."
        onBack={() => nav(taStaffPath('pengaturan-ta'))}
      />

      <DsSectionCard className="p-5 sm:p-6 space-y-5 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-[#EEEEEE] bg-[#EEEEEE]/35 p-4 space-y-3">
            <h3 className="font-bold text-sm text-[#0038BC]">Periode Kartu Bimbingan TA</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Tanggal Mulai
                </label>
                <input
                  type="date"
                  value={mulaiBimbingan}
                  onChange={(e) => setMulaiBimbingan(e.target.value)}
                  className={staffInputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Tanggal Selesai
                </label>
                <input
                  type="date"
                  value={selesaiBimbingan}
                  onChange={(e) => setSelesaiBimbingan(e.target.value)}
                  className={staffInputCls}
                />
              </div>
            </div>
            <p className="text-xs text-slate-600">
              Periode aktif: <b>{formatRentangTanggalIndo(mulaiBimbingan, selesaiBimbingan)}</b>
            </p>
          </div>

          <div className="rounded-2xl border border-[#EEEEEE] bg-[#EEEEEE]/35 p-4 space-y-3">
            <h3 className="font-bold text-sm text-[#0038BC]">Periode Penyelesaian TA</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Tanggal Mulai
                </label>
                <input
                  type="date"
                  value={mulaiPenyelesaian}
                  onChange={(e) => setMulaiPenyelesaian(e.target.value)}
                  className={staffInputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Tanggal Selesai
                </label>
                <input
                  type="date"
                  value={selesaiPenyelesaian}
                  onChange={(e) => setSelesaiPenyelesaian(e.target.value)}
                  className={staffInputCls}
                />
              </div>
            </div>
            <p className="text-xs text-slate-600">
              Periode aktif: <b>{formatRentangTanggalIndo(mulaiPenyelesaian, selesaiPenyelesaian)}</b>
            </p>
          </div>
        </div>

        <div className="flex justify-end pt-3 border-t border-[#EEEEEE]">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className={staffBtnCls.save}
          >
            <CheckCircle2 className="w-4 h-4" />
            {saving ? 'Menyimpan…' : 'Simpan Periode'}
          </button>
        </div>
      </DsSectionCard>

      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}

/* ───────────────────────── 4. CRUD Pengumuman TA ───────────────────────── */

function AnnouncementsListSection({
  announcements,
  onReload,
}: {
  announcements: TaAnnouncement[];
  onReload: () => Promise<void>;
}) {
  const nav = useNavigate();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();
  const [deleteTarget, setDeleteTarget] = useState<TaAnnouncement | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await taStaffApi.deleteAnnouncement(deleteTarget.id);
      setDeleteTarget(null);
      await onReload();
      showSuccess('Pengumuman Dihapus', 'Pengumuman TA berhasil dihapus.');
    } catch (err) {
      showError('Gagal Menghapus', err instanceof Error ? err.message : 'Gagal menghapus pengumuman.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <SubPageHeader
        title="Pengumuman TA"
        subtitle="Daftar pengumuman resmi Tugas Akhir."
        onBack={() => nav(taStaffPath('pengaturan-ta'))}
        rightAction={
          <button
            type="button"
            onClick={() => nav(taStaffPath('pengaturan-ta/pengumuman/tambah'))}
            className={staffBtnCls.primary}
          >
            <Plus className="w-4 h-4" />
            Tambah Pengumuman
          </button>
        }
      />

      <DsSectionCard className="p-5 sm:p-6 space-y-3 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg">
        {announcements.length === 0 ? (
          <Alert t="info">Belum ada pengumuman TA.</Alert>
        ) : (
          <div className="space-y-2.5">
            {announcements.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-[#EEEEEE] bg-[#EEEEEE]/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => nav(taStaffPath(`pengaturan-ta/pengumuman/${item.id}`))}
                      className="font-bold text-sm text-[#0038BC] hover:underline text-left cursor-pointer"
                    >
                      {item.title}
                    </button>
                    <span className="text-[11px] text-slate-400">
                      {formatTanggalIndo(item.at)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2">{item.body}</p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => nav(taStaffPath(`pengaturan-ta/pengumuman/${item.id}`))}
                    className={staffBtnCls.iconBlue}
                    title="Lihat Detail"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => nav(taStaffPath(`pengaturan-ta/pengumuman/${item.id}/edit`))}
                    className={staffBtnCls.iconBlue}
                    title="Edit"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    className={staffBtnCls.iconRed}
                    title="Hapus"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </DsSectionCard>

      <ConfirmPopup
        open={deleteTarget !== null}
        title="Hapus Pengumuman TA?"
        message={`Pengumuman "${deleteTarget?.title || ''}" akan dihapus secara permanen.`}
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}

function AnnouncementFormSection({
  mode,
  existing,
  onReload,
}: {
  mode: 'create' | 'edit';
  existing?: TaAnnouncement;
  onReload: () => Promise<void>;
}) {
  const nav = useNavigate();
  const { popup, showError, closePopup } = useActionPopup();
  const [title, setTitle] = useState(existing?.title || '');
  const [body, setBody] = useState(existing?.body || '');
  const [at, setAt] = useState(existing?.at || new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      showError('Data Belum Lengkap', 'Judul dan isi pengumuman wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      if (mode === 'create') {
        await taStaffApi.createAnnouncement({ title, body, at });
      } else if (existing) {
        await taStaffApi.updateAnnouncement(existing.id, { title, body, at });
      }
      await onReload();
      nav(taStaffPath('pengaturan-ta/pengumuman'));
    } catch (err) {
      showError('Gagal Menyimpan', err instanceof Error ? err.message : 'Gagal menyimpan pengumuman.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <SubPageHeader
        title={mode === 'create' ? 'Tambah Pengumuman TA' : 'Edit Pengumuman TA'}
        onBack={() => nav(taStaffPath('pengaturan-ta/pengumuman'))}
      />

      <DsSectionCard className="p-5 sm:p-6 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg">
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-8">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Judul Pengumuman
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Jadwal Pendaftaran Sidang TA Gelombang II"
                className={staffInputCls}
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Tanggal Publikasi
              </label>
              <input
                type="date"
                value={at}
                onChange={(e) => setAt(e.target.value)}
                className={staffInputCls}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Isi Pengumuman
            </label>
            <AutoTextarea
              rows={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Tulis detail informasi pengumuman TA untuk mahasiswa..."
              className={staffInputCls}
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => nav(taStaffPath('pengaturan-ta/pengumuman'))}
              className={staffBtnCls.outlineBlue}
            >
              Batal
            </button>
            <button type="submit" disabled={saving} className={staffBtnCls.save}>
              <Save className="w-4 h-4" />
              {saving ? 'Menyimpan…' : 'Simpan Pengumuman'}
            </button>
          </div>
        </form>
      </DsSectionCard>

      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}

function AnnouncementDetailSection({
  announcement,
  onReload,
}: {
  announcement?: TaAnnouncement;
  onReload: () => Promise<void>;
}) {
  const nav = useNavigate();
  const { popup, showError, closePopup } = useActionPopup();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!announcement) {
    return (
      <DsSectionCard className="p-5 sm:p-6 space-y-3 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg">
        <Alert t="error">Pengumuman tidak ditemukan.</Alert>
        <button
          type="button"
          onClick={() => nav(taStaffPath('pengaturan-ta/pengumuman'))}
          className={staffBtnCls.outlineBlueSm}
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Daftar Pengumuman
        </button>
      </DsSectionCard>
    );
  }

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await taStaffApi.deleteAnnouncement(announcement.id);
      await onReload();
      nav(taStaffPath('pengaturan-ta/pengumuman'));
    } catch (err) {
      showError('Gagal Menghapus', err instanceof Error ? err.message : 'Gagal menghapus.');
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <SubPageHeader
        title="Detail Pengumuman TA"
        onBack={() => nav(taStaffPath('pengaturan-ta/pengumuman'))}
        rightAction={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => nav(taStaffPath(`pengaturan-ta/pengumuman/${announcement.id}/edit`))}
              className={staffBtnCls.outlineBlueSm}
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className={staffBtnCls.danger}
            >
              <Trash2 className="w-3.5 h-3.5" />
              Hapus
            </button>
          </div>
        }
      />

      <DsSectionCard className="p-5 sm:p-6 space-y-3 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <FileText className="w-4 h-4 text-[#EF8F00]" />
          Dipublikasikan pada {formatTanggalIndo(announcement.at)}
        </div>
        <h3 className="text-base sm:text-lg font-bold text-[#0038BC]">{announcement.title}</h3>
        <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
          {announcement.body}
        </p>
      </DsSectionCard>

      <ConfirmPopup
        open={confirmOpen}
        title="Hapus Pengumuman TA?"
        message={`Pengumuman "${announcement.title}" akan dihapus permanen.`}
        loading={deleting}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void handleDelete()}
      />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}

/* ───────────────────────── Entry Page ───────────────────────── */

export default function DocumentSettingsPage({
  section = 'menu',
}: {
  section?: TaSettingsSection;
}) {
  const { announcementId } = useParams<{ announcementId: string }>();
  const { data, loading, error, reload } = useSnapshot();

  if (loading) {
    return <StaffLoadingCard text="Memuat pengaturan TA…" />;
  }

  if (error || !data) {
    return (
      <LoadError
        message={error || 'Pengaturan TA tidak tersedia.'}
        onRetry={() => void reload(true)}
      />
    );
  }

  const settings = data.documentSettings;
  const announcements = data.announcements;
  const forceReload = () => reload(true);

  if (section === 'template') {
    return <TemplateSettingsSection settings={settings} onReload={forceReload} />;
  }
  if (section === 'periode') {
    return <PeriodSettingsSection settings={settings} onReload={forceReload} />;
  }
  if (section === 'pengumuman') {
    return <AnnouncementsListSection announcements={announcements} onReload={forceReload} />;
  }
  if (section === 'pengumuman-tambah') {
    return <AnnouncementFormSection mode="create" onReload={forceReload} />;
  }
  if (section === 'pengumuman-detail') {
    const target = announcements.find((a) => a.id === announcementId);
    return <AnnouncementDetailSection announcement={target} onReload={forceReload} />;
  }
  if (section === 'pengumuman-edit') {
    const target = announcements.find((a) => a.id === announcementId);
    return <AnnouncementFormSection mode="edit" existing={target} onReload={forceReload} />;
  }

  return (
    <SettingsMenuHome
      settings={settings}
      announcements={announcements}
      onReload={forceReload}
    />
  );
}
