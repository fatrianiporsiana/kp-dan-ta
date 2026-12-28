import React, { useEffect, useState } from 'react';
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
  DEFAULT_KP_DOC_SETTINGS,
  MAX_WORD_TEMPLATE_MB,
  formatRentangTanggalIndo,
  formatTanggalIndo,
  isValidDateRange,
  isWordTemplateFile,
  kpStaffApi,
  readFileAsTemplateMeta,
  type KpAnnouncement,
  type KpDocumentSettings,
  type UploadedTemplateMeta,
} from './api';
import {
  ConfirmPopup,
  StaffFileReaderModal,
  formatFileSizeLabel,
  resolveStaffFilePreview,
  staffBtnCls,
  staffCardInteractiveCls,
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
    <DsSectionCard className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className={staffBtnCls.outlineBlueSm}
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali
          </button>
          <div className="min-w-0">
            <h2 className="font-bold text-base sm:text-lg text-[#1d399c] truncate">{title}</h2>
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
      desc: 'Kelola template Word Laporan KP dan Kuesioner KP untuk diunduh mahasiswa.',
      meta: `Laporan: ${settings.templateFormKp?.name || 'Default'} • Kuesioner: ${
        settings.templateKuesioner?.name || 'Default'
      }`,
      Icon: FileUp,
    },
    {
      to: '/app/pengaturan-kp/periode',
      title: 'Periode Tanggal Kartu Bimbingan KP',
      desc: 'Atur rentang Tanggal Mulai dan Tanggal Selesai Kartu Bimbingan KP.',
      meta: `Periode aktif: ${formatRentangTanggalIndo(
        settings.tanggalMulaiBimbingan,
        settings.tanggalSelesaiBimbingan,
      )}`,
      Icon: CalendarClock,
    },
    {
      to: '/app/pengaturan-kp/pengumuman',
      title: 'Pengumuman KP',
      desc: 'Buat, lihat, revisi, atau hapus pengumuman informasi KP bagi mahasiswa.',
      meta: `${announcements.length} pengumuman aktif`,
      Icon: Megaphone,
    },
  ];

  return (
    <div className="space-y-4">
      <DsSectionCard className="p-4 sm:p-5">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-orange-50 text-[#e07016] p-2.5">
            <Settings className="w-5 h-5" />
          </span>
          <div>
            <h2 className="font-bold text-lg text-[#1d399c]">Pengaturan KP</h2>
            <p className="text-xs text-slate-500">
              Pilih kategori pengaturan yang ingin dikelola untuk modul Kerja Praktek.
            </p>
          </div>
        </div>
      </DsSectionCard>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {menuItems.map(({ to, title, desc, meta, Icon }) => (
          <button
            key={to}
            type="button"
            onClick={() => nav(to)}
            className={`group p-5 text-left flex flex-col justify-between gap-4 cursor-pointer ${staffCardInteractiveCls}`}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-xl bg-orange-50 text-[#e07016] group-hover:bg-blue-700 group-hover:text-white p-2.5 transition-colors">
                  <Icon className="w-5 h-5" />
                </span>
                <ArrowRight className="w-4 h-4 text-blue-600 group-hover:translate-x-0.5 transition-transform" />
              </div>
              <div>
                <h3 className="font-bold text-sm text-[#1d399c]">{title}</h3>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">{desc}</p>
              </div>
            </div>
            <p className="rounded-lg bg-slate-50 border border-slate-200/80 px-3 py-2 text-[11px] font-medium text-slate-600 truncate">
              {meta}
            </p>
          </button>
        ))}
      </div>
    </div>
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

  const [stagedKp, setStagedKp] = useState<UploadedTemplateMeta | null>(null);
  const [stagedKuesioner, setStagedKuesioner] = useState<UploadedTemplateMeta | null>(null);
  const [stagedFiles, setStagedFiles] = useState<{ kp?: File; kuesioner?: File }>({});
  const [uploadingSlot, setUploadingSlot] = useState<'kp' | 'kuesioner' | null>(null);
  const [savingSlot, setSavingSlot] = useState<'kp' | 'kuesioner' | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<'kp' | 'kuesioner' | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [preview, setPreview] = useState<StaffPreviewTarget | null>(null);

  const handleStageWordFile = async (slot: 'kp' | 'kuesioner', file?: File) => {
    if (!file) return;

    if (file.size > MAX_WORD_TEMPLATE_MB * 1024 * 1024) {
      showError(
        'Ukuran Terlalu Besar',
        `Ukuran berkas Word maksimal ${MAX_WORD_TEMPLATE_MB} MB.`,
      );
      return;
    }

    setUploadingSlot(slot);
    try {
      const validWord = await isWordTemplateFile(file);
      if (!validWord) {
        showError(
          'Format Tidak Valid',
          'Template harus berkas Word asli berformat .doc atau .docx.',
        );
        return;
      }

      const meta = await readFileAsTemplateMeta(file);
      setStagedFiles((prev) => ({ ...prev, [slot]: file }));
      if (slot === 'kp') {
        setStagedKp(meta);
      } else {
        setStagedKuesioner(meta);
      }
    } catch (err) {
      showError(
        'Gagal Membaca Berkas',
        err instanceof Error ? err.message : 'Gagal membaca file Word. Coba pilih ulang file.',
      );
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleSaveSlot = async (slot: 'kp' | 'kuesioner') => {
    const staged = slot === 'kp' ? stagedKp : stagedKuesioner;
    const rawFile = stagedFiles[slot];
    if (!staged || !rawFile) return;

    setSavingSlot(slot);
    try {
      await kpStaffApi.uploadKpTemplate(slot, rawFile);
      await onReload();
      setStagedFiles((prev) => {
        const next = { ...prev };
        delete next[slot];
        return next;
      });
      if (slot === 'kp') {
        setStagedKp(null);
      } else {
        setStagedKuesioner(null);
      }
      showSuccess(
        'Template Berhasil Disimpan',
        slot === 'kp'
          ? `Template Laporan KP (${staged.name}) berhasil diunggah dan disimpan ke server.`
          : `Template Kuesioner KP (${staged.name}) berhasil diunggah dan disimpan ke server.`,
      );
    } catch (err) {
      showError(
        'Gagal Menyimpan Template',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan template.',
      );
    } finally {
      setSavingSlot(null);
    }
  };

  const handlePreviewMeta = async (slot: 'kp' | 'kuesioner', meta: UploadedTemplateMeta) => {
    const label = slot === 'kp' ? 'Template Laporan KP' : 'Template Kuesioner KP';
    if (meta.kode && !meta.dataUrl) {
      try {
        const url = await kpStaffApi.fetchTemplateBlobUrl(meta.kode);
        setPreview({
          label,
          fileName: meta.name,
          url,
          kind: meta.name.toLowerCase().endsWith('.pdf') ? 'pdf' : 'word',
          size: meta.size,
          updatedAt: meta.updatedAt,
        });
        return;
      } catch (err) {
        showError(
          'Pratinjau Gagal',
          err instanceof Error ? err.message : `Template "${label}" tidak dapat dimuat.`,
        );
        return;
      }
    }
    setPreview(
      await resolveStaffFilePreview(slot, label, meta.name, undefined, {
        size: meta.size,
        dataUrl: meta.dataUrl,
        updatedAt: meta.updatedAt,
      }),
    );
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await kpStaffApi.deleteKpTemplate(deleteTarget);
      await onReload();
      const label =
        deleteTarget === 'kp' ? 'Template Laporan KP' : 'Template Kuesioner KP';
      setDeleteTarget(null);
      showSuccess('Template Dihapus', `${label} dikembalikan ke template bawaan default.`);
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
    desc: string,
    defaultFileName: string,
    savedMeta?: UploadedTemplateMeta,
    stagedMeta?: UploadedTemplateMeta | null,
  ) => {
    const isBusy = savingSlot === slot || uploadingSlot === slot;
    return (
      <DsSectionCard className="p-4 sm:p-5 space-y-3.5">
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="font-bold text-sm text-[#1d399c] inline-flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-[#e07016]" />
              {title}
            </h3>
            <p className="text-xs text-slate-500 mt-1">{desc}</p>
          </div>
          {savedMeta && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-label={`Pratinjau ${title}`}
                title="Pratinjau dokumen"
                onClick={() => void handlePreviewMeta(slot, savedMeta)}
                className={staffBtnCls.iconBlue}
              >
                <Eye className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label={`Hapus ${title}`}
                title="Hapus template unggahan"
                onClick={() => setDeleteTarget(slot)}
                className={staffBtnCls.iconRed}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        <div className="rounded-xl bg-blue-50/70 border border-blue-100 p-3 text-xs text-slate-700 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0" />
            <span className="truncate">
              Aktif: <b>{savedMeta?.name || `${defaultFileName} (default)`}</b>
            </span>
          </div>
          {savedMeta && (
            <span className="text-[11px] text-slate-500 shrink-0">
              {formatFileSizeLabel(savedMeta.size)}
            </span>
          )}
        </div>

        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void handleStageWordFile(slot, e.dataTransfer.files?.[0]);
          }}
          className="block rounded-xl border border-dashed border-slate-300 hover:border-blue-500 hover:bg-blue-50/40 active:bg-blue-100/60 bg-slate-50/70 p-3.5 text-xs cursor-pointer transition"
        >
          <span className="font-semibold text-blue-800 block mb-1.5">
            {uploadingSlot === slot
              ? 'Memproses berkas Word…'
              : savedMeta
              ? 'Pilih Berkas Pengganti (.doc / .docx)'
              : 'Pilih Berkas Word (.doc / .docx)'}
          </span>
          <input
            type="file"
            accept=".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-700 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-blue-800 active:file:bg-blue-900 cursor-pointer"
            onChange={(e) => {
              void handleStageWordFile(slot, e.target.files?.[0]);
              e.currentTarget.value = '';
            }}
          />
        </label>

        {stagedMeta && (
          <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-bold text-blue-900 truncate">
                  Berkas siap disimpan: {stagedMeta.name}
                </p>
                <p className="text-[11px] text-slate-600">
                  Ukuran: {formatFileSizeLabel(stagedMeta.size)} • Belum disimpan
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handlePreviewMeta(slot, stagedMeta)}
                className={staffBtnCls.outlineBlue}
              >
                <Eye className="w-3.5 h-3.5" />
                Pratinjau
              </button>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          {stagedMeta && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() =>
                slot === 'kp' ? setStagedKp(null) : setStagedKuesioner(null)
              }
              className={staffBtnCls.outlineBlue}
            >
              Batal
            </button>
          )}
          <button
            type="button"
            disabled={!stagedMeta || isBusy}
            onClick={() => void handleSaveSlot(slot)}
            className={staffBtnCls.save}
          >
            <Save className="w-4 h-4" />
            {savingSlot === slot ? 'Menyimpan…' : 'Simpan'}
          </button>
        </div>
      </DsSectionCard>
    );
  };

  return (
    <div className="space-y-4">
      <SubPageHeader
        title="Template Dokumen KP"
        subtitle="Unggah atau perbarui template Word (.doc / .docx), lalu klik Simpan."
        onBack={() => nav('/app/pengaturan-kp')}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {renderSlotCard(
          'kp',
          'Template Laporan KP (Word)',
          'Template laporan KP yang akan diunduh mahasiswa di dashboard.',
          'laporan-kp.docx',
          settings.templateFormKp,
          stagedKp,
        )}
        {renderSlotCard(
          'kuesioner',
          'Template Kuesioner KP (Word)',
          'Template kuesioner pembimbing lapangan yang akan diunduh mahasiswa.',
          'kuesioner-kp.docx',
          settings.templateKuesioner,
          stagedKuesioner,
        )}
      </div>

      <ConfirmPopup
        open={Boolean(deleteTarget)}
        title="Hapus Template Unggahan?"
        message="Template unggahan akan dihapus dan sistem kembali menggunakan template bawaan default."
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
      <StaffFileReaderModal preview={preview} onClose={() => setPreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}

/* ───────────────────────── 3. Sub-Halaman Periode Kartu Bimbingan KP ───────────────────────── */

function PeriodeKartuSettingsView({ settings }: { settings: KpDocumentSettings }) {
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
      showSuccess(
        'Periode Berhasil Disimpan',
        `Periode Kartu Bimbingan KP diperbarui menjadi ${formatRentangTanggalIndo(
          startDate,
          endDate,
        )}.`,
      );
    } catch (err) {
      showError(
        'Belum Tersedia di Server',
        err instanceof Error ? err.message : 'Penyimpanan periode di server belum tersedia.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <SubPageHeader
        title="Periode Tanggal Kartu Bimbingan KP"
        subtitle="Tentukan satu rentang tanggal mulai hingga selesai sebagai standar Kartu Bimbingan KP."
        onBack={() => nav('/app/pengaturan-kp')}
      />

      <form onSubmit={(e) => void handleSave(e)}>
        <DsSectionCard className="p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 block">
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
              <label className="text-xs font-bold text-slate-700 block">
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

          <div className="rounded-xl border border-blue-100 bg-blue-50/70 px-4 py-3 text-xs text-slate-700">
            Format tampilan pada Kartu Bimbingan &amp; Dashboard Mahasiswa:{' '}
            <b className="text-blue-900">{formatRentangTanggalIndo(startDate, endDate)}</b>
          </div>

          <div className="flex justify-end pt-1">
            <button type="submit" disabled={saving} className={staffBtnCls.save}>
              <Save className="w-4 h-4" />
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

function AnnouncementsListView({ announcements }: { announcements: KpAnnouncement[] }) {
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
        subtitle="Daftar pengumuman aktif yang ditampilkan kepada mahasiswa Kerja Praktek."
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

      <DsSectionCard className="p-4 sm:p-5 space-y-3">
        {announcements.length === 0 ? (
          <Alert>Belum ada pengumuman aktif. Klik &ldquo;+ Tambah Pengumuman&rdquo; untuk membuat baru.</Alert>
        ) : (
          <ul className="space-y-2.5">
            {announcements.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 transition hover:border-blue-300 hover:bg-blue-50/40 active:bg-blue-100/50"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="text-sm font-bold text-[#1d399c] truncate">{item.title}</p>
                  <p className="text-xs text-slate-600 line-clamp-2">{item.body}</p>
                  <p className="text-[11px] text-slate-400">
                    Diperbarui: {formatTanggalIndo(item.at)}
                  </p>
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
}: {
  mode: 'create' | 'edit';
  announcements: KpAnnouncement[];
}) {
  const nav = useNavigate();
  const { announcementId } = useParams();
  const decodedId = announcementId ? decodeURIComponent(announcementId) : undefined;
  const targetItem =
    mode === 'edit' ? announcements.find((a) => a.id === decodedId) || null : null;

  const [title, setTitle] = useState(targetItem?.title || '');
  const [body, setBody] = useState(targetItem?.body || '');
  const [saving, setSaving] = useState(false);
  const [redirectAfterClose, setRedirectAfterClose] = useState(false);
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  useEffect(() => {
    setRedirectAfterClose(false);
    if (mode === 'edit' && targetItem) {
      setTitle(targetItem.title);
      setBody(targetItem.body);
    } else if (mode === 'create') {
      setTitle('');
      setBody('');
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
        await kpStaffApi.updateAnnouncement(targetItem.id, { title, body });
        setRedirectAfterClose(true);
        showSuccess(
          'Pengumuman Diperbarui',
          `Pengumuman "${title.trim()}" berhasil diperbarui.`,
        );
      } else {
        await kpStaffApi.createAnnouncement({ title, body });
        setRedirectAfterClose(true);
        showSuccess(
          'Pengumuman Ditambahkan',
          `Pengumuman "${title.trim()}" berhasil ditambahkan.`,
        );
      }
    } catch (err) {
      showError(
        'Gagal Menyimpan Pengumuman',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan pengumuman.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handlePopupClose = () => {
    closePopup();
    if (redirectAfterClose) {
      nav('/app/pengaturan-kp/pengumuman');
    }
  };

  return (
    <div className="space-y-4">
      <SubPageHeader
        title={mode === 'edit' ? 'Edit Pengumuman KP' : 'Tambah Pengumuman KP'}
        subtitle={
          mode === 'edit'
            ? 'Perbarui judul atau isi pengumuman yang tampil untuk mahasiswa.'
            : 'Buat pengumuman baru untuk mahasiswa Kerja Praktek.'
        }
        onBack={() => nav('/app/pengaturan-kp/pengumuman')}
      />

      <form onSubmit={(e) => void handleSubmit(e)}>
        <DsSectionCard className="p-4 sm:p-5 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">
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

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 block">
              Isi Pengumuman <span className="text-red-600">*</span>
            </label>
            <AutoTextarea
              rows={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Tuliskan informasi lengkap pengumuman untuk mahasiswa KP..."
              className={staffInputCls}
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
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

      <ActionPopup popup={popup} onClose={handlePopupClose} />
    </div>
  );
}

function AnnouncementDetailView({ announcements }: { announcements: KpAnnouncement[] }) {
  const nav = useNavigate();
  const { announcementId } = useParams();
  const decodedId = announcementId ? decodeURIComponent(announcementId) : undefined;
  const item = announcements.find((a) => a.id === decodedId) || null;

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [redirectAfterClose, setRedirectAfterClose] = useState(false);
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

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
      setRedirectAfterClose(true);
      showSuccess('Pengumuman Dihapus', `Pengumuman "${item.title}" berhasil dihapus.`);
    } catch (err) {
      showError(
        'Gagal Menghapus',
        err instanceof Error ? err.message : 'Gagal menghapus pengumuman.',
      );
    } finally {
      setDeleting(false);
    }
  };

  const handlePopupClose = () => {
    closePopup();
    if (redirectAfterClose) {
      nav('/app/pengaturan-kp/pengumuman');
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
              className={staffBtnCls.outlineBlue}
            >
              <Pencil className="w-4 h-4" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className={staffBtnCls.danger}
            >
              <Trash2 className="w-4 h-4" />
              Hapus
            </button>
          </div>
        }
      />

      <DsSectionCard className="p-5 sm:p-6 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#e07016]">
          <Megaphone className="w-4 h-4" />
          <span>Pengumuman Kerja Praktek</span>
        </div>
        <h3 className="text-lg font-bold text-[#1d399c]">{item.title}</h3>
        <p className="text-xs text-slate-500">Tanggal pembaruan: {formatTanggalIndo(item.at)}</p>
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-sm text-slate-800 whitespace-pre-line leading-relaxed">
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
      <ActionPopup popup={popup} onClose={handlePopupClose} />
    </div>
  );
}

/* ───────────────────────── Halaman Utama & Router Pengaturan KP ───────────────────────── */

export function KpDocumentSettingsPanel({
  section = 'menu',
}: {
  section?: KpSettingsSection;
}) {
  const [settings, setSettings] = useState<KpDocumentSettings>(DEFAULT_KP_DOC_SETTINGS);
  const [announcements] = useState<KpAnnouncement[]>([]);

  const reloadTemplates = async () => {
    const next = await kpStaffApi.getDocumentSettings();
    setSettings(next);
  };

  useEffect(() => {
    void reloadTemplates();
  }, []);

  if (section === 'template') {
    return <TemplateSettingsView settings={settings} onReload={reloadTemplates} />;
  }
  if (section === 'periode') {
    return (
      <div className="space-y-4">
        <Alert t="info">
          Pengaturan periode Kartu Bimbingan KP belum tersedia di server.
        </Alert>
        <PeriodeKartuSettingsView settings={settings} />
      </div>
    );
  }
  if (section === 'pengumuman') {
    return (
      <div className="space-y-4">
        <Alert t="info">
          Fitur pengumuman KP belum tersedia di server.
        </Alert>
        <AnnouncementsListView announcements={announcements} />
      </div>
    );
  }
  if (section === 'pengumuman-tambah') {
    return (
      <div className="space-y-4">
        <Alert t="info">
          Fitur pengumuman KP belum tersedia di server.
        </Alert>
        <AnnouncementFormView mode="create" announcements={announcements} />
      </div>
    );
  }
  if (section === 'pengumuman-detail') {
    return <AnnouncementDetailView announcements={announcements} />;
  }
  if (section === 'pengumuman-edit') {
    return (
      <div className="space-y-4">
        <Alert t="info">
          Fitur pengumuman KP belum tersedia di server.
        </Alert>
        <AnnouncementFormView mode="edit" announcements={announcements} />
      </div>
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
