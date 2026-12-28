import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  kpStaffApi,
  type KpAnnouncement,
  type KpDocumentSettings,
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
  type StaffPreviewTarget,
} from './shared';

export type KpSettingsSection =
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

/* ───────────────────────── 1. Menu Utama Pengaturan KP ───────────────────────── */

function SettingsMenuHome({
  settings,
  announcements,
}: {
  settings: KpDocumentSettings;
  announcements: KpAnnouncement[];
}) {
  const nav = useNavigate();

  const menuItems = [
    {
      to: '/app/pengaturan-kp/template',
      title: 'Template Dokumen KP',
      desc: 'Kelola template Word Laporan KP & Kuesioner KP.',
      meta: `Laporan: ${settings.templateFormKp?.name || 'Default'} • Kuesioner: ${
        settings.templateKuesioner?.name || 'Default'
      }`,
      Icon: FileUp,
    },
    {
      to: '/app/pengaturan-kp/periode',
      title: 'Periode Kartu Bimbingan KP',
      desc: 'Atur tanggal mulai dan selesai Kartu Bimbingan KP.',
      meta: formatRentangTanggalIndo(
        settings.tanggalMulaiBimbingan,
        settings.tanggalSelesaiBimbingan,
      ),
      Icon: CalendarClock,
    },
    {
      to: '/app/pengaturan-kp/pengumuman',
      title: 'Pengumuman KP',
      desc: 'Kelola pengumuman resmi KP untuk mahasiswa.',
      meta: `${announcements.length} pengumuman`,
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
            <h2 className="font-bold text-xl text-[#0038BC] leading-tight">Pengaturan KP</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Template dokumen, periode kartu bimbingan, dan pengumuman KP.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {menuItems.map(({ to, title, desc, meta, Icon }) => (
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
            <span className="inline-block w-fit max-w-full truncate rounded-full bg-[#eef2fa] border border-[#0038BC]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#0038BC]">
              {meta}
            </span>
          </button>
        ))}
      </div>
    </DsSectionCard>
  );
}

/* ───────────────────────── 2. Sub-Halaman Template Dokumen KP ───────────────────────── */

function TemplateSettingsView({
  settings,
  onReload,
}: {
  settings: KpDocumentSettings;
  onReload: () => Promise<void>;
}) {
  const nav = useNavigate();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  const [stagedFiles, setStagedFiles] = useState<{ kp?: File; kuesioner?: File }>({});
  const [validatingSlot, setValidatingSlot] = useState<'kp' | 'kuesioner' | null>(null);
  const [savingSlot, setSavingSlot] = useState<'kp' | 'kuesioner' | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<'kp' | 'kuesioner' | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [preview, setPreview] = useState<StaffPreviewTarget | null>(null);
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

  const handleStageWordFile = async (slot: 'kp' | 'kuesioner', file?: File) => {
    if (!file) return;

    if (file.size > MAX_WORD_TEMPLATE_MB * 1024 * 1024) {
      showError(
        'Ukuran Terlalu Besar',
        `Ukuran berkas Word maksimal ${MAX_WORD_TEMPLATE_MB} MB.`,
      );
      return;
    }

    setValidatingSlot(slot);
    try {
      const validWord = await isWordTemplateFile(file);
      if (!validWord) {
        showError(
          'Format Tidak Valid',
          'Template harus berkas Word asli berformat .doc atau .docx.',
        );
        return;
      }
      setStagedFiles((prev) => ({ ...prev, [slot]: file }));
    } catch (err) {
      showError(
        'Gagal Membaca Berkas',
        err instanceof Error ? err.message : 'Gagal membaca file Word.',
      );
    } finally {
      setValidatingSlot(null);
    }
  };

  const handleSaveSlot = async (slot: 'kp' | 'kuesioner') => {
    const rawFile = stagedFiles[slot];
    if (!rawFile) return;

    setSavingSlot(slot);
    try {
      await kpStaffApi.uploadKpTemplate(slot, rawFile);
      await onReload();
      setStagedFiles((prev) => {
        const next = { ...prev };
        delete next[slot];
        return next;
      });
      showSuccess('Template Disimpan', `${rawFile.name} berhasil diunggah ke server.`);
    } catch (err) {
      showError(
        'Gagal Menyimpan Template',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan template.',
      );
    } finally {
      setSavingSlot(null);
    }
  };

  const handlePreviewTemplate = async (
    slot: 'kp' | 'kuesioner',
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
      const url = await kpStaffApi.fetchTemplateBlobUrl(meta.kode);
      revokeBlobUrl();
      blobUrlRef.current = url;
      setPreview({
        label: title,
        fileName: meta.name,
        url,
        kind: meta.name.toLowerCase().endsWith('.pdf') ? 'pdf' : 'word',
        size: meta.size,
        updatedAt: meta.updatedAt,
      });
    } catch (err) {
      showError(
        'Pratinjau Gagal',
        err instanceof Error ? err.message : `Template "${title}" tidak dapat dimuat.`,
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await kpStaffApi.deleteKpTemplate(deleteTarget);
      await onReload();
      setDeleteTarget(null);
      showSuccess('Template Dihapus', 'Template dikembalikan ke bawaan default.');
    } catch (err) {
      setDeleteTarget(null);
      showError(
        'Gagal Menghapus Template',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menghapus template.',
      );
    } finally {
      setDeleting(false);
    }
  };

  const renderSlotCard = (
    slot: 'kp' | 'kuesioner',
    title: string,
    defaultFileName: string,
    savedMeta?: UploadedTemplateMeta,
  ) => {
    const stagedFile = stagedFiles[slot];
    const isBusy = savingSlot === slot || validatingSlot === slot;
    const hasCustom = Boolean(stagedFile || savedMeta);
    const activeName = stagedFile?.name || savedMeta?.name || `${defaultFileName} (default)`;
    const activeSize = stagedFile?.size ?? savedMeta?.size;

    return (
      <div className="rounded-2xl border border-[#EEEEEE] bg-[#EEEEEE]/35 p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-bold text-sm text-[#0038BC] inline-flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-[#EF8F00]" />
              {title}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Format: .doc / .docx · Maks. {MAX_WORD_TEMPLATE_MB} MB
            </p>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              stagedFile
                ? 'bg-[#FDF5EC] text-[#EF8F00] border border-[#EF8F00]/30'
                : savedMeta
                ? 'bg-[#eef2fa] text-[#0038BC] border border-[#0038BC]/20'
                : 'bg-slate-100 text-slate-600 border border-slate-200'
            }`}
          >
            {stagedFile ? 'Siap Simpan' : savedMeta ? 'Kustom' : 'Default'}
          </span>
        </div>

        <div className="rounded-xl border border-[#EEEEEE] bg-white p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <p className="font-semibold text-slate-800 truncate">{activeName}</p>
            <p className="text-[11px] text-slate-500">
              {stagedFile
                ? `${formatFileSizeLabel(activeSize)} · Belum disimpan`
                : savedMeta
                ? `${formatFileSizeLabel(activeSize)} · Diunggah ${formatTanggalIndo(savedMeta.updatedAt)}`
                : 'Template bawaan sistem'}
            </p>
          </div>
          {hasCustom && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handlePreviewTemplate(slot, title, savedMeta)}
                className={staffBtnCls.outlineBlueSm}
              >
                <Eye className="w-3.5 h-3.5" />
                Pratinjau
              </button>
              {savedMeta && !stagedFile && (
                <button
                  type="button"
                  aria-label={`Hapus ${title}`}
                  onClick={() => setDeleteTarget(slot)}
                  className={staffBtnCls.iconRed}
                  title="Hapus template unggahan"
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
              void handleStageWordFile(slot, e.dataTransfer.files?.[0]);
            }}
            className={`${staffBtnCls.outlineBlueSm} border-dashed`}
          >
            <FileUp className="w-3.5 h-3.5" />
            {validatingSlot === slot ? 'Memproses…' : 'Pilih File (.doc / .docx)'}
            <input
              type="file"
              accept=".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="hidden"
              onChange={(e) => {
                void handleStageWordFile(slot, e.target.files?.[0]);
                e.currentTarget.value = '';
              }}
            />
          </label>
          {stagedFile && (
            <>
              <button
                type="button"
                disabled={isBusy}
                onClick={() =>
                  setStagedFiles((prev) => {
                    const next = { ...prev };
                    delete next[slot];
                    return next;
                  })
                }
                className={staffBtnCls.outlineBlueSm}
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => void handleSaveSlot(slot)}
                className={staffBtnCls.save}
              >
                <Save className="w-3.5 h-3.5" />
                {savingSlot === slot ? 'Menyimpan…' : 'Simpan'}
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <SubPageHeader
        title="Template Dokumen KP"
        subtitle="Template Word Laporan KP dan Kuesioner KP."
        onBack={() => nav('/app/pengaturan-kp')}
      />

      <DsSectionCard className="p-5 sm:p-6 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {renderSlotCard(
            'kp',
            'Template Laporan KP',
            'laporan-kp.docx',
            settings.templateFormKp,
          )}
          {renderSlotCard(
            'kuesioner',
            'Template Kuesioner KP',
            'kuesioner-kp.docx',
            settings.templateKuesioner,
          )}
        </div>
      </DsSectionCard>

      <ConfirmPopup
        open={Boolean(deleteTarget)}
        title="Hapus Template Unggahan?"
        message="Template akan dikembalikan ke bawaan default."
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
      <StaffFileReaderModal preview={preview} onClose={handleClosePreview} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}

/* ───────────────────────── 3. Sub-Halaman Periode Kartu Bimbingan KP ───────────────────────── */

function PeriodeKartuSettingsView({
  settings,
  onReload,
}: {
  settings: KpDocumentSettings;
  onReload: () => Promise<void>;
}) {
  const nav = useNavigate();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  const [startDate, setStartDate] = useState(settings.tanggalMulaiBimbingan);
  const [endDate, setEndDate] = useState(settings.tanggalSelesaiBimbingan);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setStartDate(settings.tanggalMulaiBimbingan);
    setEndDate(settings.tanggalSelesaiBimbingan);
  }, [settings.tanggalMulaiBimbingan, settings.tanggalSelesaiBimbingan]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidDateRange(startDate, endDate)) {
      showError(
        'Rentang Tanggal Tidak Valid',
        'Tanggal Selesai tidak boleh lebih awal dari Tanggal Mulai.',
      );
      return;
    }

    setSaving(true);
    try {
      await kpStaffApi.saveDocumentSettings({
        ...settings,
        tanggalMulaiBimbingan: startDate,
        tanggalSelesaiBimbingan: endDate,
        batasWaktuBimbingan: endDate,
      });
      await onReload();
      showSuccess(
        'Periode Disimpan',
        `Periode Kartu Bimbingan KP: ${formatRentangTanggalIndo(startDate, endDate)}.`,
      );
    } catch (err) {
      showError(
        'Gagal Menyimpan',
        err instanceof Error ? err.message : 'Gagal menyimpan periode.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <SubPageHeader
        title="Periode Kartu Bimbingan KP"
        subtitle="Rentang tanggal default pada Kartu Bimbingan KP."
        onBack={() => nav('/app/pengaturan-kp')}
      />

      <form onSubmit={(e) => void handleSave(e)}>
        <DsSectionCard className="p-5 sm:p-6 space-y-5 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#0038BC] block">
                Tanggal Mulai <span className="text-red-600">*</span>
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className={staffInputCls}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#0038BC] block">
                Tanggal Selesai <span className="text-red-600">*</span>
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className={staffInputCls}
              />
            </div>
          </div>

          <div className="rounded-xl border border-[#0038BC]/15 bg-[#eef2fa]/60 px-4 py-3 text-xs text-slate-700">
            Periode aktif:{' '}
            <b className="text-[#0038BC]">{formatRentangTanggalIndo(startDate, endDate)}</b>
          </div>

          <div className="flex justify-end pt-2 border-t border-[#EEEEEE]">
            <button type="submit" disabled={saving} className={staffBtnCls.save}>
              <CheckCircle2 className="w-4 h-4" />
              {saving ? 'Menyimpan…' : 'Simpan Periode'}
            </button>
          </div>
        </DsSectionCard>
      </form>

      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}

/* ───────────────────────── 4. Sub-Halaman Pengumuman KP ───────────────────────── */

function AnnouncementsListView({
  announcements,
  onReload,
}: {
  announcements: KpAnnouncement[];
  onReload: () => Promise<void>;
}) {
  const nav = useNavigate();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();
  const [deleteTarget, setDeleteTarget] = useState<KpAnnouncement | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await kpStaffApi.deleteAnnouncement(deleteTarget.id);
      const removedTitle = deleteTarget.title;
      setDeleteTarget(null);
      await onReload();
      showSuccess('Pengumuman Dihapus', `Pengumuman "${removedTitle}" berhasil dihapus.`);
    } catch (err) {
      showError(
        'Gagal Menghapus',
        err instanceof Error ? err.message : 'Gagal menghapus pengumuman.',
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <SubPageHeader
        title="Pengumuman KP"
        subtitle="Daftar pengumuman resmi Kerja Praktek."
        onBack={() => nav('/app/pengaturan-kp')}
        rightAction={
          <button
            type="button"
            onClick={() => nav('/app/pengaturan-kp/pengumuman/tambah')}
            className={staffBtnCls.primary}
          >
            <Plus className="w-4 h-4" />
            Tambah Pengumuman
          </button>
        }
      />

      <DsSectionCard className="p-5 sm:p-6 space-y-3 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg">
        {announcements.length === 0 ? (
          <Alert t="info">Belum ada pengumuman KP.</Alert>
        ) : (
          <ul className="space-y-2.5">
            {announcements.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EEEEEE] bg-[#EEEEEE]/35 p-4 transition hover:border-[#0038BC]/30 hover:bg-[#eef2fa]/35"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        nav(`/app/pengaturan-kp/pengumuman/${encodeURIComponent(item.id)}`)
                      }
                      className="text-sm font-bold text-[#0038BC] hover:underline text-left cursor-pointer"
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
                    aria-label={`Preview pengumuman ${item.title}`}
                    title="Preview"
                    onClick={() =>
                      nav(`/app/pengaturan-kp/pengumuman/${encodeURIComponent(item.id)}`)
                    }
                    className={staffBtnCls.iconBlue}
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Edit pengumuman ${item.title}`}
                    title="Edit"
                    onClick={() =>
                      nav(`/app/pengaturan-kp/pengumuman/${encodeURIComponent(item.id)}/edit`)
                    }
                    className={staffBtnCls.iconBlue}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Hapus pengumuman ${item.title}`}
                    title="Hapus"
                    onClick={() => setDeleteTarget(item)}
                    className={staffBtnCls.iconRed}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </DsSectionCard>

      <ConfirmPopup
        open={Boolean(deleteTarget)}
        title="Hapus Pengumuman?"
        message={
          deleteTarget
            ? `Pengumuman "${deleteTarget.title}" akan dihapus secara permanen.`
            : ''
        }
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}

function AnnouncementFormView({
  mode,
  announcements,
  onReload,
}: {
  mode: 'create' | 'edit';
  announcements: KpAnnouncement[];
  onReload: () => Promise<void>;
}) {
  const nav = useNavigate();
  const { announcementId } = useParams();
  const decodedId = announcementId ? decodeURIComponent(announcementId) : undefined;
  const targetItem =
    mode === 'edit' ? announcements.find((a) => a.id === decodedId) || null : null;

  const [title, setTitle] = useState(targetItem?.title || '');
  const [body, setBody] = useState(targetItem?.body || '');
  const [at, setAt] = useState(targetItem?.at || new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);
  const { popup, showError, closePopup } = useActionPopup();

  useEffect(() => {
    if (mode === 'edit' && targetItem) {
      setTitle(targetItem.title);
      setBody(targetItem.body);
      setAt(targetItem.at || new Date().toISOString().slice(0, 10));
    } else if (mode === 'create') {
      setTitle('');
      setBody('');
      setAt(new Date().toISOString().slice(0, 10));
    }
  }, [mode, decodedId, targetItem]);

  if (mode === 'edit' && !targetItem) {
    return (
      <div className="space-y-4">
        <SubPageHeader
          title="Edit Pengumuman KP"
          onBack={() => nav('/app/pengaturan-kp/pengumuman')}
        />
        <Alert t="error">Pengumuman tidak ditemukan.</Alert>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      showError('Data Belum Lengkap', 'Judul dan isi pengumuman wajib diisi.');
      return;
    }

    setSaving(true);
    try {
      if (mode === 'edit' && targetItem) {
        await kpStaffApi.updateAnnouncement(targetItem.id, { title, body, at });
      } else {
        await kpStaffApi.createAnnouncement({ title, body, at });
      }
      await onReload();
      nav('/app/pengaturan-kp/pengumuman');
    } catch (err) {
      showError(
        'Gagal Menyimpan Pengumuman',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan pengumuman.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <SubPageHeader
        title={mode === 'edit' ? 'Edit Pengumuman KP' : 'Tambah Pengumuman KP'}
        onBack={() => nav('/app/pengaturan-kp/pengumuman')}
      />

      <form onSubmit={(e) => void handleSubmit(e)}>
        <DsSectionCard className="p-5 sm:p-6 space-y-4 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-8 space-y-1.5">
              <label className="text-xs font-bold text-[#0038BC] block">
                Judul Pengumuman <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Batas Pengumpulan Laporan KP"
                className={staffInputCls}
              />
            </div>
            <div className="sm:col-span-4 space-y-1.5">
              <label className="text-xs font-bold text-[#0038BC] block">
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

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#0038BC] block">
              Isi Pengumuman <span className="text-red-600">*</span>
            </label>
            <AutoTextarea
              rows={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Tuliskan informasi pengumuman untuk mahasiswa KP..."
              className={staffInputCls}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#EEEEEE]">
            <button
              type="button"
              disabled={saving}
              onClick={() => nav('/app/pengaturan-kp/pengumuman')}
              className={staffBtnCls.outlineBlue}
            >
              Batal
            </button>
            <button type="submit" disabled={saving} className={staffBtnCls.save}>
              <Save className="w-4 h-4" />
              {saving ? 'Menyimpan…' : 'Simpan'}
            </button>
          </div>
        </DsSectionCard>
      </form>

      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}

function AnnouncementDetailView({
  announcements,
  onReload,
}: {
  announcements: KpAnnouncement[];
  onReload: () => Promise<void>;
}) {
  const nav = useNavigate();
  const { announcementId } = useParams();
  const decodedId = announcementId ? decodeURIComponent(announcementId) : undefined;
  const item = announcements.find((a) => a.id === decodedId) || null;

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { popup, showError, closePopup } = useActionPopup();

  if (!item) {
    return (
      <div className="space-y-4">
        <SubPageHeader
          title="Detail Pengumuman KP"
          onBack={() => nav('/app/pengaturan-kp/pengumuman')}
        />
        <Alert t="error">Pengumuman tidak ditemukan atau sudah dihapus.</Alert>
      </div>
    );
  }

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await kpStaffApi.deleteAnnouncement(item.id);
      setConfirmOpen(false);
      await onReload();
      nav('/app/pengaturan-kp/pengumuman');
    } catch (err) {
      showError(
        'Gagal Menghapus',
        err instanceof Error ? err.message : 'Gagal menghapus pengumuman.',
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      <SubPageHeader
        title="Detail Pengumuman KP"
        subtitle={`Diperbarui ${formatTanggalIndo(item.at)}`}
        onBack={() => nav('/app/pengaturan-kp/pengumuman')}
        rightAction={
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                nav(`/app/pengaturan-kp/pengumuman/${encodeURIComponent(item.id)}/edit`)
              }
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
        <div className="flex items-center gap-2 text-xs font-semibold text-[#EF8F00]">
          <Megaphone className="w-4 h-4" />
          <span>Pengumuman Kerja Praktek</span>
        </div>
        <h3 className="text-lg font-bold text-[#0038BC]">{item.title}</h3>
        <p className="text-xs text-slate-500">Tanggal publikasi: {formatTanggalIndo(item.at)}</p>
        <div className="rounded-xl border border-[#EEEEEE] bg-[#EEEEEE]/35 p-4 text-sm text-slate-800 whitespace-pre-line leading-relaxed">
          {item.body}
        </div>
      </DsSectionCard>

      <ConfirmPopup
        open={confirmOpen}
        title="Hapus Pengumuman?"
        message={`Pengumuman "${item.title}" akan dihapus secara permanen.`}
        loading={deleting}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void handleConfirmDelete()}
      />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}

/* ───────────────────────── Halaman Utama & Router Pengaturan KP ───────────────────────── */

export function KpDocumentSettingsPanel({
  section = 'menu',
}: {
  section?: KpSettingsSection;
}) {
  const [settings, setSettings] = useState<KpDocumentSettings | null>(null);
  const [announcements, setAnnouncements] = useState<KpAnnouncement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async (force = false) => {
    setError(null);
    try {
      const [nextSettings, nextAnnouncements] = await Promise.all([
        kpStaffApi.getDocumentSettings({ force }),
        kpStaffApi.getAnnouncements({ force }),
      ]);
      setSettings(nextSettings);
      setAnnouncements(nextAnnouncements);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Pengaturan KP gagal dimuat.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (loading) {
    return <StaffLoadingCard text="Memuat pengaturan KP…" />;
  }

  if (error || !settings) {
    return (
      <LoadError
        message={error || 'Pengaturan KP tidak tersedia.'}
        onRetry={() => void loadAll(true)}
      />
    );
  }

  const forceReload = () => loadAll(true);

  if (section === 'template') {
    return <TemplateSettingsView settings={settings} onReload={forceReload} />;
  }
  if (section === 'periode') {
    return <PeriodeKartuSettingsView settings={settings} onReload={forceReload} />;
  }
  if (section === 'pengumuman') {
    return <AnnouncementsListView announcements={announcements} onReload={forceReload} />;
  }
  if (section === 'pengumuman-tambah') {
    return (
      <AnnouncementFormView
        mode="create"
        announcements={announcements}
        onReload={forceReload}
      />
    );
  }
  if (section === 'pengumuman-detail') {
    return <AnnouncementDetailView announcements={announcements} onReload={forceReload} />;
  }
  if (section === 'pengumuman-edit') {
    return (
      <AnnouncementFormView
        mode="edit"
        announcements={announcements}
        onReload={forceReload}
      />
    );
  }

  return <SettingsMenuHome settings={settings} announcements={announcements} />;
}

export default function DocumentSettingsPage({
  section = 'menu',
}: {
  section?: KpSettingsSection;
}) {
  return (
    <div className="space-y-4">
      <KpDocumentSettingsPanel section={section} />
    </div>
  );
}
