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
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { Alert, AutoTextarea } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import {
  MAX_WORD_TEMPLATE_MB,
  TA_ANNOUNCEMENTS_UPDATED_EVENT,
  TA_DOC_SETTINGS_UPDATED_EVENT,
  formatRentangTanggalIndo,
  formatTanggalIndo,
  getTaAnnouncements,
  getTaDocumentSettings,
  isValidDateRange,
  isWordTemplateFile,
  readFileAsTemplateMeta,
  taStaffApi,
  type TaAnnouncement,
  type TaDocumentSettings,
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
  taStaffPath,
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
    <DsSectionCard className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button type="button" onClick={onBack} className={staffBtnCls.outlineBlueSm}>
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

/* ───────────────────────── 1. Menu Utama Pengaturan TA ───────────────────────── */

function SettingsMenuHome({
  settings,
  announcements,
  onSync,
}: {
  settings: TaDocumentSettings;
  announcements: TaAnnouncement[];
  onSync: () => void;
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
      onSync();
      showSuccess(
        'Pengaturan Aktivasi TA Diperbarui',
        nextVal
          ? 'Mahasiswa kini dapat mengaktifkan pendaftaran TA meskipun KP belum selesai.'
          : 'Pendaftaran TA mewajibkan KP selesai terlebih dahulu.',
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
      title: 'Upload Template Dokumen',
      desc: 'Kelola template Word (.doc/.docx maks. 2 MB) untuk Form TA Skripsi dan Form Jurnal Mandiri.',
      badge: `${
        Number(Boolean(settings.templateFormTa)) + Number(Boolean(settings.templateFormJurnal))
      }/2 kustom`,
      Icon: FileUp,
    },
    {
      to: taStaffPath('pengaturan-ta/periode'),
      title: 'Atur Periode Bimbingan',
      desc: 'Tetapkan Tanggal Mulai & Tanggal Selesai Kartu Bimbingan Tugas Akhir.',
      badge: formatRentangTanggalIndo(
        settings.tanggalMulaiBimbingan,
        settings.tanggalSelesaiBimbingan,
      ),
      Icon: CalendarClock,
    },
    {
      to: taStaffPath('pengaturan-ta/pengumuman'),
      title: 'Kelola Pengumuman TA',
      desc: 'Tambah, lihat detail, edit, atau hapus pengumuman resmi TA untuk mahasiswa.',
      badge: `${announcements.length} pengumuman`,
      Icon: Megaphone,
    },
  ];

  return (
    <DsSectionCard className="p-4 sm:p-5 space-y-4">
      <div className="flex items-center gap-3 border-b border-slate-200 pb-3">
        <span className="rounded-xl bg-orange-50 text-[#e07016] p-2.5">
          <Settings className="w-5 h-5" />
        </span>
        <div>
          <h2 className="font-bold text-lg text-[#1d399c]">Pengaturan TA</h2>
          <p className="text-xs text-slate-500">
            Pilih kategori pengaturan template dokumen, periode kartu bimbingan, atau pengumuman TA.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {menus.map(({ to, title, desc, badge, Icon }) => (
          <button
            key={to}
            type="button"
            onClick={() => nav(to)}
            className={`${staffCardInteractiveCls} p-4 text-left flex flex-col justify-between gap-3 cursor-pointer`}
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-xl bg-blue-50 text-[#1d399c] p-2.5">
                  <Icon className="w-4 h-4" />
                </span>
                <ArrowRight className="w-4 h-4 text-blue-600" />
              </div>
              <h3 className="font-bold text-sm text-[#1d399c]">{title}</h3>
              <p className="text-xs text-slate-500 leading-relaxed">{desc}</p>
            </div>
            <span className="inline-block w-fit rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-[11px] font-bold text-[#1d399c]">
              {badge}
            </span>
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="text-sm font-bold text-[#1d399c]">
            Aktivasi TA Jika KP Belum Selesai
          </p>
          <p className="text-xs text-slate-600">
            Izinkan mahasiswa mendaftar Tugas Akhir meskipun status Kerja Praktek (KP) belum selesai.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={allowWithoutKp}
          disabled={toggling}
          onClick={() => void handleToggleTaActivation()}
          className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer shrink-0 ${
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
  onSync,
}: {
  settings: TaDocumentSettings;
  onSync: () => void;
}) {
  const nav = useNavigate();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();
  const [stagedTa, setStagedTa] = useState<UploadedTemplateMeta | undefined>(
    settings.templateFormTa,
  );
  const [stagedJurnal, setStagedJurnal] = useState<UploadedTemplateMeta | undefined>(
    settings.templateFormJurnal,
  );
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState<StaffPreviewTarget | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<'ta' | 'jurnal' | null>(null);

  useEffect(() => {
    setStagedTa(settings.templateFormTa);
    setStagedJurnal(settings.templateFormJurnal);
  }, [settings]);

  const processWordFile = async (target: 'ta' | 'jurnal', file?: File) => {
    if (!file) return;
    if (!isWordTemplateFile(file)) {
      showError('Format Tidak Didukung', 'Hanya berkas .doc atau .docx yang diperbolehkan.');
      return;
    }
    if (file.size > MAX_WORD_TEMPLATE_MB * 1024 * 1024) {
      showError('Ukuran Terlalu Besar', `Ukuran berkas maksimal ${MAX_WORD_TEMPLATE_MB} MB.`);
      return;
    }
    try {
      const meta = await readFileAsTemplateMeta(file);
      if (target === 'ta') setStagedTa(meta);
      else setStagedJurnal(meta);
      showSuccess('Berkas Siap Disimpan', `${meta.name} berhasil dimuat. Klik Simpan Perubahan untuk menerapkan.`);
    } catch (err) {
      showError('Gagal Membaca Berkas', err instanceof Error ? err.message : 'Gagal membaca berkas.');
    }
  };

  const handleFileStage = async (
    target: 'ta' | 'jurnal',
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    await processWordFile(target, file);
  };

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      await taStaffApi.saveDocumentSettings({
        ...settings,
        templateFormTa: stagedTa,
        templateFormJurnal: stagedJurnal,
      });
      onSync();
      showSuccess('Template Disimpan', 'Konfigurasi template dokumen TA berhasil disimpan.');
    } catch (err) {
      showError('Gagal Menyimpan', err instanceof Error ? err.message : 'Gagal menyimpan template.');
    } finally {
      setSaving(false);
    }
  };

  const renderSlot = (
    key: 'ta' | 'jurnal',
    title: string,
    defaultName: string,
    meta?: UploadedTemplateMeta,
  ) => (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-bold text-sm text-[#1d399c]">{title}</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Format: .doc / .docx · Maksimal {MAX_WORD_TEMPLATE_MB} MB
          </p>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
            meta
              ? 'bg-blue-50 text-[#1d399c] border border-blue-200'
              : 'bg-slate-100 text-slate-600 border border-slate-200'
          }`}
        >
          {meta ? 'Kustom' : 'Default'}
        </span>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="min-w-0">
          <p className="font-semibold text-slate-800 truncate">{meta?.name || defaultName}</p>
          <p className="text-[11px] text-slate-500">
            {meta
              ? `${formatFileSizeLabel(meta.size)} · Diunggah ${formatTanggalIndo(meta.updatedAt)}`
              : 'Menggunakan template bawaan sistem'}
          </p>
        </div>
        {meta && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={async () =>
                setPreview(
                  await resolveStaffFilePreview(`template_${key}`, title, meta.name, undefined, {
                    directUrl: meta.dataUrl,
                    size: meta.size,
                    updatedAt: meta.updatedAt,
                  }),
                )
              }
              className={staffBtnCls.outlineBlueSm}
            >
              <Eye className="w-3.5 h-3.5" />
              Pratinjau
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(key)}
              className={staffBtnCls.iconRed}
              title="Hapus template kustom"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      <label
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void processWordFile(key, e.dataTransfer.files?.[0]);
        }}
        className={`${staffBtnCls.outlineBlueSm} w-fit border-dashed`}
      >
        <FileUp className="w-3.5 h-3.5" />
        Pilih atau Seret File (.doc / .docx)
        <input
          type="file"
          accept=".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={(e) => void handleFileStage(key, e)}
          className="hidden"
        />
      </label>
    </div>
  );

  return (
    <div className="space-y-4">
      <SubPageHeader
        title="Upload Template Dokumen TA"
        subtitle="Kelola template Form TA Skripsi dan Form Jurnal Mandiri."
        onBack={() => nav(taStaffPath('pengaturan-ta'))}
      />

      <DsSectionCard className="p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {renderSlot('ta', 'Template Form TA Skripsi', 'Form TA Skripsi.docx', stagedTa)}
          {renderSlot(
            'jurnal',
            'Template Form Jurnal Mandiri',
            'Form Jurnal Mandiri.docx',
            stagedJurnal,
          )}
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-200">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveAll()}
            className={staffBtnCls.save}
          >
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan…' : 'Simpan Perubahan Template'}
          </button>
        </div>
      </DsSectionCard>

      <ConfirmPopup
        open={confirmDelete !== null}
        title="Hapus Template Kustom?"
        message="Template akan dikembalikan ke bawaan sistem setelah Anda menyimpan perubahan."
        confirmLabel="Hapus Template"
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete === 'ta') setStagedTa(undefined);
          if (confirmDelete === 'jurnal') setStagedJurnal(undefined);
          setConfirmDelete(null);
          showSuccess('Template Dihapus', 'Klik Simpan Perubahan Template untuk menerapkan.');
        }}
      />
      <StaffFileReaderModal preview={preview} onClose={() => setPreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}

/* ───────────────────────── 3. Atur Periode Bimbingan TA ───────────────────────── */

function PeriodSettingsSection({
  settings,
  onSync,
}: {
  settings: TaDocumentSettings;
  onSync: () => void;
}) {
  const nav = useNavigate();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();
  const [mulaiBimbingan, setMulaiBimbingan] = useState(settings.tanggalMulaiBimbingan);
  const [selesaiBimbingan, setSelesaiBimbingan] = useState(settings.tanggalSelesaiBimbingan);
  const [mulaiPenyelesaian, setMulaiPenyelesaian] = useState(settings.tanggalMulaiPenyelesaian);
  const [selesaiPenyelesaian, setSelesaiPenyelesaian] = useState(settings.tanggalSelesaiPenyelesaian);
  const [saving, setSaving] = useState(false);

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
      onSync();
      showSuccess('Periode Disimpan', 'Periode Kartu Bimbingan & Penyelesaian TA berhasil diperbarui.');
    } catch (err) {
      showError('Gagal Menyimpan', err instanceof Error ? err.message : 'Gagal menyimpan periode.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <SubPageHeader
        title="Atur Periode Bimbingan TA"
        subtitle="Tanggal Mulai–Selesai digunakan otomatis pada Kartu Bimbingan Tugas Akhir."
        onBack={() => nav(taStaffPath('pengaturan-ta'))}
      />

      <DsSectionCard className="p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <h3 className="font-bold text-sm text-[#1d399c]">Periode Kartu Bimbingan TA</h3>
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
              Tampilan pada Kartu Bimbingan:{' '}
              <b>{formatRentangTanggalIndo(mulaiBimbingan, selesaiBimbingan)}</b>
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <h3 className="font-bold text-sm text-[#1d399c]">Periode Penyelesaian TA</h3>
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
              Rentang Penyelesaian:{' '}
              <b>{formatRentangTanggalIndo(mulaiPenyelesaian, selesaiPenyelesaian)}</b>
            </p>
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-200">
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
  onSync,
}: {
  announcements: TaAnnouncement[];
  onSync: () => void;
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
      onSync();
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
        title="Kelola Pengumuman TA"
        subtitle="Daftar pengumuman resmi Tugas Akhir yang tampil pada dashboard Staff dan Mahasiswa."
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

      <DsSectionCard className="p-4 sm:p-5 space-y-3">
        {announcements.length === 0 ? (
          <Alert t="info">Belum ada pengumuman TA. Klik Tambah Pengumuman untuk membuat baru.</Alert>
        ) : (
          <div className="space-y-2.5">
            {announcements.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => nav(taStaffPath(`pengaturan-ta/pengumuman/${item.id}`))}
                      className="font-bold text-sm text-[#1d399c] hover:underline text-left cursor-pointer"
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
  onSync,
}: {
  mode: 'create' | 'edit';
  existing?: TaAnnouncement;
  onSync: () => void;
}) {
  const nav = useNavigate();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();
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
      onSync();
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

      <DsSectionCard className="p-4 sm:p-5">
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
  onSync,
}: {
  announcement?: TaAnnouncement;
  onSync: () => void;
}) {
  const nav = useNavigate();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!announcement) {
    return (
      <DsSectionCard className="p-5 space-y-3">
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
      onSync();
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

      <DsSectionCard className="p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <FileText className="w-4 h-4 text-[#e07016]" />
          Dipublikasikan pada {formatTanggalIndo(announcement.at)}
        </div>
        <h3 className="text-base sm:text-lg font-bold text-[#1d399c]">{announcement.title}</h3>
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
  const [settings, setSettings] = useState<TaDocumentSettings>(() => getTaDocumentSettings());
  const [announcements, setAnnouncements] = useState<TaAnnouncement[]>(() => getTaAnnouncements());

  const syncAll = () => {
    setSettings(getTaDocumentSettings());
    setAnnouncements(getTaAnnouncements());
  };

  useEffect(() => {
    window.addEventListener(TA_DOC_SETTINGS_UPDATED_EVENT, syncAll);
    window.addEventListener(TA_ANNOUNCEMENTS_UPDATED_EVENT, syncAll);
    return () => {
      window.removeEventListener(TA_DOC_SETTINGS_UPDATED_EVENT, syncAll);
      window.removeEventListener(TA_ANNOUNCEMENTS_UPDATED_EVENT, syncAll);
    };
  }, []);

  if (section === 'template') {
    return <TemplateSettingsSection settings={settings} onSync={syncAll} />;
  }
  if (section === 'periode') {
    return <PeriodSettingsSection settings={settings} onSync={syncAll} />;
  }
  if (section === 'pengumuman') {
    return <AnnouncementsListSection announcements={announcements} onSync={syncAll} />;
  }
  if (section === 'pengumuman-tambah') {
    return <AnnouncementFormSection mode="create" onSync={syncAll} />;
  }
  if (section === 'pengumuman-detail') {
    const target = announcements.find((a) => a.id === announcementId);
    return <AnnouncementDetailSection announcement={target} onSync={syncAll} />;
  }
  if (section === 'pengumuman-edit') {
    const target = announcements.find((a) => a.id === announcementId);
    return <AnnouncementFormSection mode="edit" existing={target} onSync={syncAll} />;
  }

  return <SettingsMenuHome settings={settings} announcements={announcements} onSync={syncAll} />;
}
