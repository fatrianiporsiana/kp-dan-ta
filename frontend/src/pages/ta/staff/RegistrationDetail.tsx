import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  CalendarClock,
  CalendarPlus,
  Check,
  ClipboardCheck,
  Download,
  Eye,
  FileCheck2,
  FileText,
  X,
} from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { Alert, AutoTextarea, Badge } from '../../../components/ui';
import { DsPrimaryButton, DsSectionCard } from '../../../components/DesignSystem';
import {
  TaFormPreviewModal,
  TaGradePreviewModal,
  TaKartuBimbinganPreviewModal,
} from '../TaFormPreviewModal';
import {
  downloadTaPenilaianPdf,
  getTaFormHeading,
  type TaGradeDocData,
} from '../taDocumentsPdf';
import {
  TA_LECTURERS,
  buildTaFormDocForStudent,
  buildTaKartuBimbinganData,
  formatRentangTanggalIndo,
  getTaCompletionStage,
  getTaDocumentSettings,
  getTaLecturerQuotas,
  isValidDateRange,
  resolveTaGradeDocument,
  taStaffApi,
  type StudentTA,
} from './api';
import {
  COMPLETION_STAGE_LABELS,
  StaffFileReaderModal,
  fmtDate,
  resolveStaffFilePreview,
  staffBtnCls,
  staffInputCls,
  taStaffPath,
  type StaffPreviewTarget,
} from './shared';

type DetailTab = 'pendaftaran' | 'sidang' | 'perpanjangan' | 'penyelesaian' | 'nilai';

const REG_DOC_LABELS: Record<string, string> = {
  proposal: 'Proposal Tugas Akhir',
  nilaiBimbingan: 'Transkrip Nilai Akademik Terverifikasi',
  pembayaran: 'Bukti Pembayaran Kuliah & Bimbingan',
  frs: 'FRS Semester Berjalan',
  toefl: 'Sertifikat TOEFL (Min. 450)',
  formTA: 'Form Pendaftaran TA',
  lsp: 'Sertifikat Karya Ilmiah / LSP',
  pkm: 'Sertifikat PKM/Kompetisi',
};

const DEFENSE_DOC_LABELS: Record<string, string> = {
  pasFoto: 'Pas Foto',
  draf: 'Draf Laporan Tugas Akhir',
  kartuBimbingan: 'Scan Kartu Bimbingan (Bolak-Balik)',
  transkrip: 'Transkrip Nilai Terbaru',
  toefl: 'Sertifikat TOEFL',
};

const EXT_DOC_FIELDS = [
  { key: 'kartuBimbingan', label: 'Scan Kartu Bimbingan (Bolak-Balik)' },
  { key: 'frsSemesterDepan', label: 'FRS Semester Berjalan' },
  { key: 'buktiPembayaran', label: 'Bukti Pembayaran Kuliah' },
] as const;

const COMP_STAGE_1_LABELS: Record<string, string> = {
  laporanFinal: 'Softfile Laporan Final TA',
  lembarPengesahan: 'Lembar Pengesahan',
  beritaAcara: 'Berita Acara Sidang TA',
};

const COMP_STAGE_2_LABELS: Record<string, string> = {
  suratTandaTerimaPerpus: 'Surat Tanda Terima Perpustakaan',
  fileScanPerpus: 'Softfile Laporan TA (Upload Perpustakaan)',
};

export function RegistrationDetail({
  student,
  allStudents,
  onBack,
  onReload,
  contextLabel = 'Detail Pendaftaran TA',
}: {
  student: StudentTA;
  allStudents: StudentTA[];
  onBack?: () => void;
  onReload: () => Promise<void>;
  contextLabel?: string;
}) {
  const nav = useNavigate();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();
  const [activeTab, setActiveTab] = useState<DetailTab>('pendaftaran');
  const [note, setNote] = useState(student.regNote || '');
  const [busy, setBusy] = useState(false);
  const [savingPeriod, setSavingPeriod] = useState(false);

  const [preview, setPreview] = useState<StaffPreviewTarget | null>(null);
  const [showFormModal, setShowFormModal] = useState(false);
  const [showKartuModal, setShowKartuModal] = useState(false);
  const [gradePreview, setGradePreview] = useState<TaGradeDocData | null>(null);

  const defaultSettings = getTaDocumentSettings();
  const [kartuStart, setKartuStart] = useState<string>(
    student.kartuBimbinganPeriod?.tanggalMulai || defaultSettings.tanggalMulaiBimbingan,
  );
  const [kartuEnd, setKartuEnd] = useState<string>(
    student.kartuBimbinganPeriod?.tanggalSelesai || defaultSettings.tanggalSelesaiBimbingan,
  );

  const noteRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const settings = getTaDocumentSettings();
    setNote(student.regNote || '');
    setKartuStart(
      student.kartuBimbinganPeriod?.tanggalMulai || settings.tanggalMulaiBimbingan,
    );
    setKartuEnd(
      student.kartuBimbinganPeriod?.tanggalSelesai || settings.tanggalSelesaiBimbingan,
    );
    setActiveTab('pendaftaran');
  }, [
    student.nim,
    student.regNote,
    student.kartuBimbinganPeriod?.tanggalMulai,
    student.kartuBimbinganPeriod?.tanggalSelesai,
  ]);

  useEffect(() => {
    const el = noteRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [note]);

  const formDoc = useMemo(
    () => buildTaFormDocForStudent(student, TA_LECTURERS),
    [student],
  );
  const formHeading = getTaFormHeading(student.track);

  const quotaMap = useMemo(() => {
    const list = getTaLecturerQuotas(allStudents, TA_LECTURERS);
    return new Map(list.map((q) => [q.lecturer.id, q]));
  }, [allStudents]);

  const isApprovedByStaff =
    student.regStatus === 'APPROVED' || student.regStatus === 'COMPLETED';
  const isDosenAssignedByProdi =
    isApprovedByStaff &&
    Boolean(student.mainSupervisor) &&
    student.prodiApprovalStatus === 'APPROVED';

  const savedPeriodDisplay = student.kartuBimbinganPeriod
    ? formatRentangTanggalIndo(
        student.kartuBimbinganPeriod.tanggalMulai,
        student.kartuBimbinganPeriod.tanggalSelesai,
      )
    : null;

  const activePeriodDisplay = isValidDateRange(kartuStart, kartuEnd)
    ? formatRentangTanggalIndo(kartuStart, kartuEnd)
    : savedPeriodDisplay ||
      formatRentangTanggalIndo(
        defaultSettings.tanggalMulaiBimbingan,
        defaultSettings.tanggalSelesaiBimbingan,
      );

  const kartuData = useMemo(
    () => buildTaKartuBimbinganData(student, activePeriodDisplay),
    [student, activePeriodDisplay],
  );

  const gradeDoc = useMemo(() => resolveTaGradeDocument(student), [student]);
  const compStage = getTaCompletionStage(student);

  const decideRegistration = async (approved: boolean) => {
    if (!approved && !note.trim()) {
      showError('Catatan Diperlukan', 'Isi catatan revisi sebelum menolak pendaftaran TA.');
      return;
    }
    setBusy(true);
    try {
      if (approved) {
        await taStaffApi.approveRegistration(student.nim);
        showSuccess(
          'Pendaftaran TA Disetujui',
          `Pendaftaran ${student.name} (${student.nim}) telah diverifikasi dan diteruskan ke Prodi untuk penetapan pembimbing.`,
        );
      } else {
        await taStaffApi.rejectRegistration(student.nim, note.trim());
        showSuccess(
          'Pendaftaran TA Ditolak / Revisi',
          `Pendaftaran ${student.name} (${student.nim}) dikembalikan dengan catatan revisi.`,
        );
      }
      await onReload();
    } catch (err) {
      showError(
        'Gagal Memproses',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses pendaftaran.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSavePeriod = async () => {
    if (!isValidDateRange(kartuStart, kartuEnd)) {
      showError(
        'Rentang Tanggal Tidak Valid',
        'Tanggal mulai bimbingan harus lebih kecil atau sama dengan tanggal selesai.',
      );
      return;
    }
    setSavingPeriod(true);
    try {
      await taStaffApi.saveKartuBimbinganPeriod(student.nim, kartuStart, kartuEnd);
      showSuccess(
        'Periode Kartu Bimbingan Disimpan',
        `Periode bimbingan TA untuk ${student.name} (${student.nim}) berhasil diperbarui.`,
      );
      await onReload();
    } catch (err) {
      showError(
        'Gagal Menyimpan Periode',
        err instanceof Error ? err.message : 'Terjadi kesalahan.',
      );
    } finally {
      setSavingPeriod(false);
    }
  };

  const openFilePreview = async (
    key: string,
    label: string,
    fileName: string,
    size?: number,
    sourceData?: Record<string, unknown>,
  ) => {
    if (key === 'formTA') {
      setShowFormModal(true);
      return;
    }
    setPreview(
      await resolveStaffFilePreview(key, label, fileName, sourceData, { size }),
    );
  };

  const renderPressableCard = ({
    title,
    subtitle,
    enabled = true,
    onClick,
  }: {
    title: string;
    subtitle: string;
    enabled?: boolean;
    onClick?: () => void;
  }) => (
    <div
      role={enabled ? 'button' : undefined}
      tabIndex={enabled ? 0 : undefined}
      onClick={() => {
        if (enabled && onClick) onClick();
      }}
      onKeyDown={(e) => {
        if (enabled && onClick && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onClick();
        }
      }}
      className={`rounded-xl border p-3.5 transition ${
        enabled
          ? 'border-blue-200 bg-blue-50/40 hover:border-blue-500 hover:bg-blue-50 active:bg-blue-100/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer'
          : 'border-slate-200 bg-slate-50 opacity-75'
      }`}
    >
      <p className="text-xs font-bold text-slate-800">{title}</p>
      <p
        className={`mt-1.5 text-xs font-semibold inline-flex items-center gap-1.5 truncate max-w-full ${
          enabled ? 'text-[#1d399c]' : 'text-slate-400'
        }`}
        title={subtitle}
      >
        <FileCheck2 className="w-4 h-4 shrink-0" />
        <span className="truncate">{subtitle}</span>
      </p>
    </div>
  );

  const tabs: Array<{ id: DetailTab; label: string }> = [
    { id: 'pendaftaran', label: 'Pendaftaran' },
    { id: 'sidang', label: 'Sidang' },
    { id: 'perpanjangan', label: 'Perpanjangan' },
    { id: 'penyelesaian', label: 'Penyelesaian' },
    { id: 'nilai', label: 'Nilai TA' },
  ];

  const findProposedLabel = (idOrName?: string) => {
    if (!idOrName) return '-';
    const found = TA_LECTURERS.find((l) => l.id === idOrName);
    if (!found) return idOrName;
    const quota = quotaMap.get(found.id);
    return quota ? `${found.name} (${quota.used}/${quota.maxQuota})` : found.name;
  };

  return (
    <div className="space-y-4">
      <DsSectionCard className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-3 min-w-0">
            {onBack && (
              <button type="button" onClick={onBack} className={staffBtnCls.outlineBlueSm}>
                <ArrowLeft className="w-4 h-4" />
                Kembali
              </button>
            )}
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {contextLabel}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-bold text-lg text-[#1d399c] truncate">
                  {student.name}
                </h2>
                <span className="font-mono text-xs text-slate-500">({student.nim})</span>
                <Badge s={student.regStatus} />
              </div>
            </div>
          </div>

          <Badge s={student.regStatus} />
        </div>

        {/* Tab Navigasi */}
        <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-3">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#1d399c] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-blue-50 hover:text-[#1d399c]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: PENDAFTARAN */}
        {activeTab === 'pendaftaran' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                <h3 className="font-bold text-sm text-[#1d399c] flex items-center gap-1.5">
                  <ClipboardCheck className="w-4 h-4 text-[#e07016]" />
                  Biodata &amp; Akademik Mahasiswa
                </h3>
                <dl className="grid grid-cols-3 gap-y-1.5 gap-x-2">
                  <dt className="text-slate-500">Jalur / Reguler</dt>
                  <dd className="col-span-2 font-semibold text-slate-800">
                    {student.track === 'JURNAL' ? 'Jurnal Mandiri' : 'Skripsi'} · Reguler{' '}
                    {student.regular}
                  </dd>
                  <dt className="text-slate-500">Semester / IPK</dt>
                  <dd className="col-span-2 font-semibold text-slate-800">
                    Semester {student.regData?.semester || '7'} · IPK {student.regData?.ipk || '-'}
                  </dd>
                  <dt className="text-slate-500">Skor TOEFL</dt>
                  <dd className="col-span-2 font-semibold text-slate-800">
                    {student.regData?.toefl || '-'}
                  </dd>
                  <dt className="text-slate-500">Email / Telp</dt>
                  <dd className="col-span-2 text-slate-800">
                    {student.email} • {student.phone}
                  </dd>
                  <dt className="text-slate-500">Alamat</dt>
                  <dd className="col-span-2 text-slate-800">{student.regData?.alamat || '-'}</dd>
                  <dt className="text-slate-500">Tgl Pengajuan</dt>
                  <dd className="col-span-2 text-slate-800">{fmtDate(student.regSubmittedAt)}</dd>
                </dl>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                <h3 className="font-bold text-sm text-[#1d399c] flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-[#e07016]" />
                  Topik &amp; Pembimbing TA
                </h3>
                <p className="font-semibold text-slate-900 text-xs sm:text-sm leading-snug">
                  {student.title || '-'}
                </p>
                <dl className="grid grid-cols-3 gap-y-1.5 gap-x-2 pt-1">
                  <dt className="text-slate-500">Usulan 1</dt>
                  <dd className="col-span-2 text-slate-800">
                    {findProposedLabel(student.proposedSupervisors?.[0])}
                  </dd>
                  <dt className="text-slate-500">Usulan 2</dt>
                  <dd className="col-span-2 text-slate-800">
                    {findProposedLabel(student.proposedSupervisors?.[1])}
                  </dd>
                  <dt className="text-slate-500">Pembimbing Utama</dt>
                  <dd className="col-span-2 font-semibold text-[#1d399c]">
                    {student.mainSupervisor?.name || 'Menunggu penetapan Prodi'}
                  </dd>
                  <dt className="text-slate-500">Co-Pembimbing</dt>
                  <dd className="col-span-2 font-semibold text-[#1d399c]">
                    {student.coSupervisor?.name || '-'}
                  </dd>
                </dl>
              </div>
            </div>

            {/* Dokumen Persyaratan & Dokumen PDF Resmi (identik KP) */}
            <div className="rounded-xl border border-slate-200 p-4 space-y-3">
              <div>
                <h3 className="font-bold text-sm text-[#1d399c] inline-flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-[#e07016]" />
                  Dokumen Persyaratan &amp; Dokumen PDF Resmi
                </h3>
                <p className="text-xs text-slate-500">
                  Tekan kartu dokumen untuk membuka pratinjau berkas sebelum mengunduh atau mencetak PDF.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {Object.entries(student.regFiles || {})
                  .filter(([key]) => key !== 'formTA')
                  .map(([key, file]) => {
                    const label = REG_DOC_LABELS[key] || key;
                    return (
                      <div key={key}>
                        {renderPressableCard({
                          title: label,
                          subtitle: file.name || 'Belum diunggah',
                          enabled: Boolean(file.name),
                          onClick: () => {
                            void openFilePreview(key, label, file.name, file.size, student.regData);
                          },
                        })}
                      </div>
                    );
                  })}

                {renderPressableCard({
                  title: `${formHeading.code} (Resmi)`,
                  subtitle: `Buka Pratinjau & Cetak PDF ${formHeading.code}`,
                  enabled: true,
                  onClick: () => setShowFormModal(true),
                })}

                {gradeDoc &&
                  renderPressableCard({
                    title: 'Formulir Penilaian TA (Dari Penguji)',
                    subtitle: `Nilai: ${gradeDoc.score.toFixed(2)} (${gradeDoc.gradeLetter}) — Pratinjau & Unduh PDF`,
                    enabled: true,
                    onClick: () => setGradePreview(gradeDoc),
                  })}
              </div>

              {isDosenAssignedByProdi && (
                <div className="pt-3 border-t border-slate-100 space-y-3">
                  <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#1d399c] block">
                          Tanggal Mulai Bimbingan TA
                        </label>
                        <input
                          type="date"
                          value={kartuStart}
                          onChange={(e) => setKartuStart(e.target.value)}
                          className={staffInputCls}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#1d399c] block">
                          Tanggal Selesai Bimbingan TA
                        </label>
                        <input
                          type="date"
                          value={kartuEnd}
                          onChange={(e) => setKartuEnd(e.target.value)}
                          className={staffInputCls}
                        />
                      </div>
                    </div>

                    <DsPrimaryButton
                      type="button"
                      loading={savingPeriod}
                      onClick={() => void handleSavePeriod()}
                    >
                      <CalendarPlus className="w-4 h-4" />
                      {student.kartuBimbinganPeriod
                        ? 'Simpan Perubahan Kartu Bimbingan'
                        : 'Create Kartu Bimbingan'}
                    </DsPrimaryButton>
                  </div>

                  <p className="text-[11px] text-slate-500">
                    Format periode pada kartu:{' '}
                    <b className="text-slate-700">
                      {formatRentangTanggalIndo(kartuStart, kartuEnd)}
                    </b>
                  </p>

                  {savedPeriodDisplay && (
                    <div>
                      {renderPressableCard({
                        title: `Kartu Bimbingan TA (${savedPeriodDisplay})`,
                        subtitle: 'Buka Pratinjau Resmi / Unduh PDF Kartu Bimbingan',
                        enabled: true,
                        onClick: () => setShowKartuModal(true),
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Panel Verifikasi Staff */}
            <div className="rounded-xl border border-slate-200 p-4 space-y-3">
              <h3 className="font-bold text-sm text-[#1d399c]">Verifikasi Pendaftaran Staff</h3>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Catatan Staff (wajib diisi jika menolak/revisi)
                </label>
                <AutoTextarea
                  ref={noteRef}
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Tulis catatan verifikasi atau alasan revisi..."
                  className={staffInputCls}
                />
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void decideRegistration(false)}
                  className={staffBtnCls.danger}
                >
                  <X className="w-4 h-4" />
                  Tolak / Revisi
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void decideRegistration(true)}
                  className={staffBtnCls.save}
                >
                  <Check className="w-4 h-4" />
                  Setujui Pendaftaran
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: SIDANG */}
        {activeTab === 'sidang' && (
          <div className="space-y-4">
            {!student.defenseStatus || student.defenseStatus === 'NONE' ? (
              <Alert t="info">Mahasiswa ini belum mengajukan sidang Tugas Akhir.</Alert>
            ) : (
              <>
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-sm text-[#1d399c] flex items-center gap-1.5">
                      <CalendarClock className="w-4 h-4 text-[#e07016]" />
                      Status &amp; Jadwal Sidang TA
                    </h3>
                    <Badge s={student.defenseStatus} />
                  </div>
                  <p className="text-slate-700">
                    Tgl Pengajuan: <b>{fmtDate(student.defenseSubmittedAt)}</b>
                  </p>
                  {student.schedule ? (
                    <p className="text-slate-800">
                      Jadwal: <b>{fmtDate(student.schedule.date)}</b> ·{' '}
                      <b>{student.schedule.time} WIB</b> · Ruang <b>{student.schedule.room}</b>
                    </p>
                  ) : (
                    <p className="text-slate-500">Jadwal sidang belum ditetapkan.</p>
                  )}
                  {student.examiners && student.examiners.length > 0 && (
                    <p className="text-slate-800">
                      Penguji: <b>{student.examiners.map((e) => e.name).join(' • ')}</b>
                    </p>
                  )}
                </div>

                {student.defenseFiles && Object.keys(student.defenseFiles).length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {Object.entries(student.defenseFiles).map(([key, file]) => {
                      const label = DEFENSE_DOC_LABELS[key] || key;
                      return (
                        <div key={key}>
                          {renderPressableCard({
                            title: label,
                            subtitle: file.name || 'Belum diunggah',
                            enabled: Boolean(file.name),
                            onClick: () => {
                              void openFilePreview(key, label, file.name, file.size, student.defenseData);
                            },
                          })}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => nav(taStaffPath('verifikasi-sidang'))}
                    className={staffBtnCls.outlineBlueSm}
                  >
                    Kelola di Menu Sidang
                  </button>
                  <button
                    type="button"
                    onClick={() => nav(taStaffPath('jadwal-sidang'))}
                    className={staffBtnCls.primary}
                  >
                    Atur Jadwal Sidang
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 3: PERPANJANGAN */}
        {activeTab === 'perpanjangan' && (
          <div className="space-y-4">
            {!student.extStatus || student.extStatus === 'NONE' ? (
              <Alert t="info">Mahasiswa ini belum mengajukan perpanjangan TA.</Alert>
            ) : (
              <>
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-sm text-[#1d399c] flex items-center gap-1.5">
                      <CalendarPlus className="w-4 h-4 text-[#e07016]" />
                      Pengajuan Perpanjangan TA
                    </h3>
                    <Badge s={student.extStatus} />
                  </div>
                  <p className="text-slate-700">
                    Alasan: <b>{student.extData?.alasan || '-'}</b>
                  </p>
                  <p className="text-slate-600">
                    Durasi: <b>{student.extData?.months || 1} bulan</b> · Tgl Pengajuan:{' '}
                    <b>{fmtDate(student.extSubmittedAt)}</b>
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {EXT_DOC_FIELDS.map(({ key, label }) => {
                    const fileName =
                      (student.extData?.[key] as string | undefined) ||
                      student.extFiles?.[key]?.name;
                    if (!fileName) return null;
                    return (
                      <div key={key}>
                        {renderPressableCard({
                          title: label,
                          subtitle: fileName,
                          enabled: true,
                          onClick: () => {
                            void openFilePreview(
                              key,
                              label,
                              fileName,
                              student.extFiles?.[key]?.size,
                              student.extData,
                            );
                          },
                        })}
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => nav(taStaffPath(`perpanjangan-ta?nim=${student.nim}`))}
                    className={staffBtnCls.primary}
                  >
                    Kelola di Menu Perpanjangan
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 4: PENYELESAIAN */}
        {activeTab === 'penyelesaian' && (
          <div className="space-y-4">
            {compStage === 'NONE' ? (
              <Alert t="info">Mahasiswa ini belum mengajukan penyelesaian TA.</Alert>
            ) : (
              <>
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-sm text-[#1d399c] flex items-center gap-1.5">
                      <FileCheck2 className="w-4 h-4 text-[#e07016]" />
                      Status Penyelesaian TA (2 Tahap)
                    </h3>
                    <span className="rounded-full bg-blue-50 border border-blue-200 px-2.5 py-0.5 font-bold text-[#1d399c]">
                      {COMPLETION_STAGE_LABELS[compStage]}
                    </span>
                  </div>
                </div>

                {student.c1Files && Object.keys(student.c1Files).length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-slate-700">Berkas Tahap 1</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {Object.entries(student.c1Files).map(([key, file]) => {
                        const label = COMP_STAGE_1_LABELS[key] || key;
                        return (
                          <div key={key}>
                            {renderPressableCard({
                              title: label,
                              subtitle: file.name,
                              enabled: Boolean(file.name),
                              onClick: () => {
                                void openFilePreview(key, label, file.name, file.size);
                              },
                            })}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {student.c2Files && Object.keys(student.c2Files).length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-slate-700">Berkas Tahap 2</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {Object.entries(student.c2Files).map(([key, file]) => {
                        const label = COMP_STAGE_2_LABELS[key] || key;
                        return (
                          <div key={key}>
                            {renderPressableCard({
                              title: label,
                              subtitle: file.name,
                              enabled: Boolean(file.name),
                              onClick: () => {
                                void openFilePreview(key, label, file.name, file.size);
                              },
                            })}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => nav(taStaffPath(`penyelesaian-ta/${student.nim}`))}
                    className={staffBtnCls.primary}
                  >
                    Buka Detail Penyelesaian
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* TAB 5: NILAI TA */}
        {activeTab === 'nilai' && (
          <div className="space-y-4">
            {!gradeDoc ? (
              <Alert t="info">Nilai Tugas Akhir untuk mahasiswa ini belum diinput oleh Penguji/Pembimbing.</Alert>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Award className="w-5 h-5 text-[#e07016]" />
                    <div>
                      <h3 className="font-bold text-sm text-[#1d399c]">Hasil Penilaian Tugas Akhir</h3>
                      <p className="text-xs text-slate-500">
                        Dinilai oleh {gradeDoc.gradedBy || '-'} · {fmtDate(gradeDoc.gradedAt)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="rounded-xl bg-white border border-blue-200 px-3 py-1.5 text-sm font-extrabold text-[#1d399c]">
                      {gradeDoc.score.toFixed(2)} ({gradeDoc.gradeLetter})
                    </span>
                  </div>
                </div>
                {gradeDoc.note && (
                  <p className="text-xs text-slate-700 bg-white rounded-lg border border-slate-200 p-3">
                    Catatan: {gradeDoc.note}
                  </p>
                )}
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setGradePreview(gradeDoc)}
                    className={staffBtnCls.outlineBlueSm}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Pratinjau Form Nilai
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const ok = downloadTaPenilaianPdf(gradeDoc, true);
                      if (!ok) {
                        showError(
                          'Pop-up Diblokir',
                          'Izinkan pop-up browser untuk mengunduh Form Nilai TA.',
                        );
                      }
                    }}
                    className={staffBtnCls.primary}
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unduh Form Nilai PDF
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </DsSectionCard>

      <StaffFileReaderModal preview={preview} onClose={() => setPreview(null)} />
      <TaFormPreviewModal
        doc={showFormModal ? formDoc : null}
        onClose={() => setShowFormModal(false)}
      />
      <TaKartuBimbinganPreviewModal
        data={showKartuModal ? kartuData : null}
        periodDisplay={activePeriodDisplay}
        onClose={() => setShowKartuModal(false)}
      />
      <TaGradePreviewModal doc={gradePreview} onClose={() => setGradePreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
