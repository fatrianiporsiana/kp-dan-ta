import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  CalendarClock,
  CalendarPlus,
  Check,
  FileCheck2,
  FileText,
  Download,
  Eye,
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
  buildTaFormDocForStudent,
  buildTaKartuBimbinganData,
  formatRentangTanggalIndo,
  getTaCompletionStage,
  getTaLecturerQuotas,
  isValidDateRange,
  resolveTaGradeDocument,
  taStaffApi,
  type Lecturer,
  type StudentTA,
  type TaDocumentSettings,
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
  proposal: 'Soft file Proposal TA/Kapsel yang sudah ACC',
  verifikasi_nilai: 'Verifikasi nilai untuk bimbingan (dari Akademik)',
  nilaiBimbingan: 'Transkrip Nilai Akademik Terverifikasi',
  histori_pembayaran: 'Histori Pembayaran',
  pembayaran: 'Bukti Pembayaran Kuliah & Bimbingan',
  frs: 'FRS semester berjalan (Registrasi TA)',
  sertifikat_toefl: 'Sertifikat TOEFL min. 450 (atau bukti bayar pendaftaran test)',
  toefl: 'Sertifikat TOEFL (Min. 450)',
  sertifikat_lsp: 'Sertifikat LSP (atau surat keterangan pendaftaran)',
  lsp: 'Sertifikat Karya Ilmiah / LSP',
  sertifikat_pkm: 'Sertifikat PKM',
  pkm: 'Sertifikat PKM/Kompetisi',
  sertifikat_kegiatan_ilmiah: 'Sertifikat Kegiatan Ilmiah/Seminar',
  formTA: 'Form Pendaftaran TA',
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

function InfoRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="grid grid-cols-[140px_1fr] sm:grid-cols-[175px_1fr] gap-3 py-2 border-b border-slate-100 last:border-b-0 items-baseline">
      <span className="text-xs font-semibold text-slate-500">{label}</span>
      <span
        className={`text-xs sm:text-sm font-semibold text-slate-900 wrap-break-words ${
          mono ? 'font-mono tabular-nums' : ''
        }`}
      >
        {value || <span className="text-slate-400 font-normal">-</span>}
      </span>
    </div>
  );
}

export function RegistrationDetail({
  student,
  allStudents,
  lecturers,
  documentSettings,
  onBack,
  onReload,
  contextLabel = 'Detail Pendaftaran TA',
  showTabs,
}: {
  student: StudentTA;
  allStudents: StudentTA[];
  lecturers?: Lecturer[];
  documentSettings?: TaDocumentSettings;
  onBack?: () => void;
  onReload: () => Promise<void>;
  contextLabel?: string;
  showTabs?: boolean;
}) {
  const nav = useNavigate();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();
  const isRekapMode = showTabs ?? contextLabel === 'Detail Rekap TA';
  const [activeTab, setActiveTab] = useState<DetailTab>('pendaftaran');
  const [note, setNote] = useState(student.regNote || '');
  const [busy, setBusy] = useState(false);
  const [savingPeriod, setSavingPeriod] = useState(false);

  const [preview, setPreview] = useState<StaffPreviewTarget | null>(null);
  const [showFormModal, setShowFormModal] = useState(false);
  const [showKartuModal, setShowKartuModal] = useState(false);
  const [gradePreview, setGradePreview] = useState<TaGradeDocData | null>(null);
  const blobUrlRef = useRef<string | null>(null);

  const resolvedLecturers = useMemo(
    () => lecturers ?? taStaffApi.getCachedSnapshot()?.lecturers ?? [],
    [lecturers],
  );
  const resolvedSettings = useMemo(
    () =>
      documentSettings ??
      taStaffApi.getCachedSnapshot()?.documentSettings ?? {
        tanggalMulaiBimbingan: '',
        tanggalSelesaiBimbingan: '',
        tanggalMulaiPenyelesaian: '',
        tanggalSelesaiPenyelesaian: '',
        batasWaktuBimbingan: '',
        batasWaktuPenyelesaian: '',
      },
    [documentSettings],
  );

  const [kartuStart, setKartuStart] = useState<string>(
    student.kartuBimbinganPeriod?.tanggalMulai || resolvedSettings.tanggalMulaiBimbingan,
  );
  const [kartuEnd, setKartuEnd] = useState<string>(
    student.kartuBimbinganPeriod?.tanggalSelesai || resolvedSettings.tanggalSelesaiBimbingan,
  );

  const noteRef = useRef<HTMLTextAreaElement | null>(null);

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

  const syncNoteHeight = () => {
    const el = noteRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  };

  useEffect(() => {
    setNote(student.regNote || '');
    setKartuStart(
      student.kartuBimbinganPeriod?.tanggalMulai || resolvedSettings.tanggalMulaiBimbingan,
    );
    setKartuEnd(
      student.kartuBimbinganPeriod?.tanggalSelesai || resolvedSettings.tanggalSelesaiBimbingan,
    );
    setActiveTab('pendaftaran');
  }, [
    student.nim,
    student.regNote,
    student.kartuBimbinganPeriod?.tanggalMulai,
    student.kartuBimbinganPeriod?.tanggalSelesai,
    resolvedSettings.tanggalMulaiBimbingan,
    resolvedSettings.tanggalSelesaiBimbingan,
  ]);

  useEffect(() => {
    syncNoteHeight();
  }, [note]);

  const formDoc = useMemo(
    () => buildTaFormDocForStudent(student, resolvedLecturers),
    [student, resolvedLecturers],
  );
  const formHeading = getTaFormHeading(student.track);

  const quotaMap = useMemo(() => {
    const list = getTaLecturerQuotas(allStudents, resolvedLecturers);
    return new Map(list.map((q) => [q.lecturer.id, q]));
  }, [allStudents, resolvedLecturers]);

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
        resolvedSettings.tanggalMulaiBimbingan,
        resolvedSettings.tanggalSelesaiBimbingan,
      );

  const kartuData = useMemo(
    () => buildTaKartuBimbinganData(student, activePeriodDisplay, resolvedSettings),
    [student, activePeriodDisplay, resolvedSettings],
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
        await taStaffApi.approveRegistration(student.nim, student.pendaftaranId);
        showSuccess(
          'Pendaftaran TA Disetujui',
          `Pendaftaran ${student.name} (${student.nim}) telah diverifikasi dan diteruskan ke Prodi untuk penetapan pembimbing.`,
        );
      } else {
        await taStaffApi.rejectRegistration(student.nim, note.trim(), student.pendaftaranId);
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
    docId?: string | number,
  ) => {
    if (key === 'formTA') {
      if (student.pendaftaranId) {
        try {
          const url = await taStaffApi.fetchFormTaPdfUrl(student.pendaftaranId);
          revokeBlobUrl();
          blobUrlRef.current = url;
          setPreview({
            label: `${formHeading.code} (Resmi)`,
            fileName: `Form_TA_${student.nim}.pdf`,
            url,
            kind: 'pdf',
          });
          return;
        } catch {
          // Fallback ke pratinjau lokal jika PDF server belum tersedia
        }
      }
      setShowFormModal(true);
      return;
    }

    if (docId) {
      try {
        const url = await taStaffApi.fetchDocumentBlobUrl(docId);
        const kind = /\.(png|jpe?g|webp|gif)$/i.test(fileName)
          ? 'image'
          : /\.(docx?)$/i.test(fileName)
          ? 'word'
          : 'pdf';
        revokeBlobUrl();
        blobUrlRef.current = url;
        setPreview({
          label,
          fileName,
          url,
          kind,
          size,
        });
        return;
      } catch (err) {
        showError(
          'Gagal Memuat Berkas',
          err instanceof Error ? err.message : `Berkas "${label}" gagal dimuat dari server.`,
        );
        return;
      }
    }

    const fallbackPreview = await resolveStaffFilePreview(
      key,
      label,
      fileName,
      sourceData,
      { size },
    );
    if (fallbackPreview.url.startsWith('blob:')) {
      revokeBlobUrl();
      blobUrlRef.current = fallbackPreview.url;
    }
    setPreview(fallbackPreview);
  };

  const handleOpenGradePdf = async (downloadOnly = false) => {
    if (student.defenseId) {
      try {
        const url = await taStaffApi.fetchPenilaianPdfUrl(student.defenseId);
        if (downloadOnly) {
          const a = document.createElement('a');
          a.href = url;
          a.download = `Form_Nilai_TA_${student.nim}.pdf`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 5000);
          return;
        }
        revokeBlobUrl();
        blobUrlRef.current = url;
        setPreview({
          label: `Form Nilai TA — ${student.name}`,
          fileName: `Form_Nilai_TA_${student.nim}.pdf`,
          url,
          kind: 'pdf',
        });
        return;
      } catch {
        // Fallback ke modal/print lokal jika PDF server belum tersedia
      }
    }
    if (!gradeDoc) {
      showError('Belum Dinilai', 'Nilai Tugas Akhir untuk mahasiswa ini belum tersedia.');
      return;
    }
    if (downloadOnly) {
      const ok = downloadTaPenilaianPdf(gradeDoc, true);
      if (!ok) {
        showError('Pop-up Diblokir', 'Izinkan pop-up browser untuk mengunduh Form Nilai TA.');
      }
    } else {
      setGradePreview(gradeDoc);
    }
  };

  const findProposedLabel = (idOrName?: string, idx?: number) => {
    const named = idx !== undefined ? student.proposedSupervisorNames?.[idx] : undefined;
    if (!idOrName && !named) return '-';
    const found = idOrName ? resolvedLecturers.find((l) => l.id === idOrName) : undefined;
    const displayName = found?.name || named || idOrName || '-';
    if (!found) return displayName;
    const quota = quotaMap.get(found.id);
    return quota ? `${displayName} (${quota.used}/${quota.maxQuota})` : displayName;
  };

  const trackLabel = student.track === 'JURNAL' ? 'Jurnal Mandiri' : 'Skripsi';
  const ttlDisplay =
    student.regData?.tempatLahir && student.regData?.tanggalLahir
      ? `${student.regData.tempatLahir}, ${fmtDate(student.regData.tanggalLahir)}`
      : student.regData?.tempatLahir || '-';

  const docItems = [
    ...Object.entries(student.regFiles || {})
      .filter(([key]) => key !== 'formTA')
      .map(([key, file]) => {
        const label = REG_DOC_LABELS[key] || key;
        return {
          key,
          label,
          subtitle: file.name || 'Belum diunggah',
          enabled: Boolean(file.name),
          onClick: () =>
            void openFilePreview(key, label, file.name, file.size, student.regData, file.docId),
        };
      }),
    {
      key: 'formTA',
      label: `${formHeading.code} (Resmi)`,
      subtitle: `Form TA-${student.nim}`,
      enabled: true,
      onClick: () => void openFilePreview('formTA', `${formHeading.code} (Resmi)`, `Form_TA_${student.nim}.pdf`),
    },
    ...(gradeDoc
      ? [
          {
            key: 'grade_ta',
            label: 'Formulir Penilaian TA (Dari Penguji)',
            subtitle: `Nilai: ${gradeDoc.score.toFixed(2)} (${gradeDoc.gradeLetter})`,
            enabled: true,
            onClick: () => void handleOpenGradePdf(false),
          },
        ]
      : []),
    ...(isDosenAssignedByProdi && savedPeriodDisplay
      ? [
          {
            key: 'kartu_bimbingan',
            label: `Kartu Bimbingan TA (${savedPeriodDisplay})`,
            subtitle: `Kartu Bimbingan TA-${student.nim}`,
            enabled: true,
            onClick: () => setShowKartuModal(true),
          },
        ]
      : []),
  ];

  const tabs: Array<{ id: DetailTab; label: string }> = [
    { id: 'pendaftaran', label: 'Pendaftaran' },
    { id: 'sidang', label: 'Sidang' },
    { id: 'perpanjangan', label: 'Perpanjangan' },
    { id: 'penyelesaian', label: 'Penyelesaian' },
    { id: 'nilai', label: 'Nilai TA' },
  ];

  return (
    <div className="space-y-4">
      <DsSectionCard className="p-5 sm:p-6 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg space-y-6">
        <div className="border-b border-[#EEEEEE]">
          <div className={`flex flex-wrap items-start justify-between gap-3 ${isRekapMode ? 'pb-3' : 'pb-4'}`}>
            <div className="flex items-start gap-3 min-w-0">
              {onBack && (
                <button type="button" onClick={onBack} className={staffBtnCls.outlineBlueSm}>
                  <ArrowLeft className="w-4 h-4" />
                  Kembali
                </button>
              )}
              <div className="min-w-0">
                <h2 className="text-lg sm:text-xl font-bold text-[#0038BC] leading-tight">
                  {contextLabel} — {student.name}
                </h2>
                <p className="text-xs text-slate-500 font-mono tabular-nums mt-1">
                  NPM: {student.nim} • Jalur: {trackLabel} • Reguler {student.regular}
                </p>
              </div>
            </div>
            <Badge s={student.regStatus} />
          </div>

          {isRekapMode && (
            <div className="flex flex-wrap gap-1.5 pb-3">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-[#0038BC] text-white shadow-xs'
                      : 'bg-[#EEEEEE]/70 text-slate-600 hover:bg-[#eef2fa] hover:text-[#0038BC]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* TAB 1: PENDAFTARAN */}
        {(!isRekapMode || activeTab === 'pendaftaran') && (
          <div className="space-y-6">
            <section className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] border-b border-[#EEEEEE] pb-2">
                Data Diri Mahasiswa
              </h3>
              <div>
                <InfoRow label="Nama Lengkap" value={student.name} />
                <InfoRow label="NIM / NPM" value={student.nim} mono />
                <InfoRow
                  label="IPK / Skor TOEFL"
                  value={`IPK ${student.regData?.ipk || '-'} • TOEFL ${student.regData?.toefl || '-'}`}
                />
                <InfoRow label="Tempat, Tgl Lahir" value={ttlDisplay} />
                <InfoRow label="E-mail" value={student.email} />
                <InfoRow label="No. Telepon / WA" value={student.phone} mono />
                <InfoRow label="Alamat Tinggal" value={student.regData?.alamat || '-'} />
                <InfoRow label="Tgl Pengajuan" value={fmtDate(student.regSubmittedAt)} />
              </div>
            </section>

            <section className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] border-b border-[#EEEEEE] pb-2">
                Rencana Topik &amp; Dosen Pembimbing
              </h3>
              <div>
                <InfoRow label="Jalur / Reguler" value={`${trackLabel} • Reguler ${student.regular}`} />
                <InfoRow label="Topik / Judul TA" value={student.title || '-'} />
                <InfoRow
                  label="Usulan Pembimbing 1"
                  value={findProposedLabel(student.proposedSupervisors?.[0], 0)}
                />
                <InfoRow
                  label="Usulan Pembimbing 2"
                  value={findProposedLabel(student.proposedSupervisors?.[1], 1)}
                />
                <InfoRow
                  label="Pembimbing Utama"
                  value={
                    student.mainSupervisor?.name ? (
                      <span className="text-emerald-700">{student.mainSupervisor.name}</span>
                    ) : (
                      <span className="text-[#EF8F00]">Menunggu Kaprodi/Sekprodi</span>
                    )
                  }
                />
                <InfoRow
                  label="Co-Pembimbing"
                  value={student.coSupervisor?.name || '-'}
                />
              </div>
            </section>

            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2 border-b border-[#EEEEEE] pb-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] inline-flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#EF8F00]" />
                  Dokumen Persyaratan &amp; Dokumen PDF Resmi
                </h3>
                <span className="text-[11px] text-slate-400">Klik baris untuk pratinjau</span>
              </div>

              <div className="rounded-2xl border border-[#EEEEEE] bg-white divide-y divide-[#EEEEEE] overflow-hidden">
                {docItems.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    disabled={!item.enabled}
                    onClick={item.onClick}
                    className={`w-full text-left px-4 py-3.5 flex items-start gap-3 transition ${
                      item.enabled
                        ? 'hover:bg-[#eef2fa]/55 active:bg-[#eef2fa] cursor-pointer'
                        : 'opacity-65 cursor-not-allowed bg-slate-50/50'
                    }`}
                  >
                    <FileCheck2 className="w-4 h-4 text-[#EF8F00] shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-slate-500 font-medium">{item.label}</p>
                      <p
                        className={`text-xs sm:text-sm font-bold truncate mt-0.5 ${
                          item.enabled ? 'text-[#0038BC]' : 'text-slate-400'
                        }`}
                      >
                        {item.subtitle}
                      </p>
                    </div>
                  </button>
                ))}
              </div>

              {isDosenAssignedByProdi && (
                <div className="pt-3 border-t border-[#EEEEEE] space-y-3">
                  <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#0038BC] block">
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
                        <label className="text-xs font-bold text-[#0038BC] block">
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
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 2: SIDANG (Rekap mode) */}
        {isRekapMode && activeTab === 'sidang' && (
          <div className="space-y-4">
            {!student.defenseStatus || student.defenseStatus === 'NONE' ? (
              <Alert t="info">Mahasiswa ini belum mengajukan sidang Tugas Akhir.</Alert>
            ) : (
              <>
                <div className="rounded-xl border border-[#EEEEEE] bg-[#EEEEEE]/40 p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-sm text-[#0038BC] flex items-center gap-1.5">
                      <CalendarClock className="w-4 h-4 text-[#EF8F00]" />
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
                  <div className="rounded-2xl border border-[#EEEEEE] bg-white divide-y divide-[#EEEEEE] overflow-hidden">
                    {Object.entries(student.defenseFiles).map(([key, file]) => {
                      const label = DEFENSE_DOC_LABELS[key] || key;
                      return (
                        <button
                          key={key}
                          type="button"
                          disabled={!file.name}
                          onClick={() =>
                            void openFilePreview(
                              key,
                              label,
                              file.name,
                              file.size,
                              student.defenseData,
                              file.docId,
                            )
                          }
                          className="w-full text-left px-4 py-3.5 flex items-start gap-3 hover:bg-[#eef2fa]/55 transition cursor-pointer"
                        >
                          <FileCheck2 className="w-4 h-4 text-[#EF8F00] shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-500 font-medium">{label}</p>
                            <p className="text-xs sm:text-sm font-bold text-[#0038BC] truncate mt-0.5">
                              {file.name || 'Belum diunggah'}
                            </p>
                          </div>
                        </button>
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

        {/* TAB 3: PERPANJANGAN (Rekap mode) */}
        {isRekapMode && activeTab === 'perpanjangan' && (
          <div className="space-y-4">
            {!student.extStatus || student.extStatus === 'NONE' ? (
              <Alert t="info">Mahasiswa ini belum mengajukan perpanjangan TA.</Alert>
            ) : (
              <>
                <div className="rounded-xl border border-[#EEEEEE] bg-[#EEEEEE]/40 p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-sm text-[#0038BC] flex items-center gap-1.5">
                      <CalendarPlus className="w-4 h-4 text-[#EF8F00]" />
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

                <div className="rounded-2xl border border-[#EEEEEE] bg-white divide-y divide-[#EEEEEE] overflow-hidden">
                  {EXT_DOC_FIELDS.map(({ key, label }) => {
                    const file = student.extFiles?.[key];
                    const fileName =
                      (student.extData?.[key] as string | undefined) || file?.name;
                    if (!fileName) return null;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() =>
                          void openFilePreview(
                            key,
                            label,
                            fileName,
                            file?.size,
                            student.extData,
                            file?.docId,
                          )
                        }
                        className="w-full text-left px-4 py-3.5 flex items-start gap-3 hover:bg-[#eef2fa]/55 transition cursor-pointer"
                      >
                        <FileCheck2 className="w-4 h-4 text-[#EF8F00] shrink-0 mt-0.5" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-slate-500 font-medium">{label}</p>
                          <p className="text-xs sm:text-sm font-bold text-[#0038BC] truncate mt-0.5">
                            {fileName}
                          </p>
                        </div>
                      </button>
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

        {/* TAB 4: PENYELESAIAN (Rekap mode) */}
        {isRekapMode && activeTab === 'penyelesaian' && (
          <div className="space-y-4">
            {compStage === 'NONE' ? (
              <Alert t="info">Mahasiswa ini belum mengajukan penyelesaian TA.</Alert>
            ) : (
              <>
                <div className="rounded-xl border border-[#EEEEEE] bg-[#EEEEEE]/40 p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-sm text-[#0038BC] flex items-center gap-1.5">
                      <FileCheck2 className="w-4 h-4 text-[#EF8F00]" />
                      Status Penyelesaian TA (2 Tahap)
                    </h3>
                    <span className="rounded-full bg-[#eef2fa] border border-[#0038BC]/20 px-2.5 py-0.5 font-bold text-[#0038BC]">
                      {COMPLETION_STAGE_LABELS[compStage]}
                    </span>
                  </div>
                </div>

                {student.c1Files && Object.keys(student.c1Files).length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-slate-700">Berkas Tahap 1</p>
                    <div className="rounded-2xl border border-[#EEEEEE] bg-white divide-y divide-[#EEEEEE] overflow-hidden">
                      {Object.entries(student.c1Files).map(([key, file]) => {
                        const label = COMP_STAGE_1_LABELS[key] || key;
                        return (
                          <button
                            key={key}
                            type="button"
                            disabled={!file.name}
                            onClick={() =>
                              void openFilePreview(key, label, file.name, file.size, undefined, file.docId)
                            }
                            className="w-full text-left px-4 py-3.5 flex items-start gap-3 hover:bg-[#eef2fa]/55 transition cursor-pointer"
                          >
                            <FileCheck2 className="w-4 h-4 text-[#EF8F00] shrink-0 mt-0.5" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-500 font-medium">{label}</p>
                              <p className="text-xs sm:text-sm font-bold text-[#0038BC] truncate mt-0.5">
                                {file.name}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {student.c2Files && Object.keys(student.c2Files).length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-slate-700">Berkas Tahap 2</p>
                    <div className="rounded-2xl border border-[#EEEEEE] bg-white divide-y divide-[#EEEEEE] overflow-hidden">
                      {Object.entries(student.c2Files).map(([key, file]) => {
                        const label = COMP_STAGE_2_LABELS[key] || key;
                        return (
                          <button
                            key={key}
                            type="button"
                            disabled={!file.name}
                            onClick={() =>
                              void openFilePreview(key, label, file.name, file.size, undefined, file.docId)
                            }
                            className="w-full text-left px-4 py-3.5 flex items-start gap-3 hover:bg-[#eef2fa]/55 transition cursor-pointer"
                          >
                            <FileCheck2 className="w-4 h-4 text-[#EF8F00] shrink-0 mt-0.5" />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs text-slate-500 font-medium">{label}</p>
                              <p className="text-xs sm:text-sm font-bold text-[#0038BC] truncate mt-0.5">
                                {file.name}
                              </p>
                            </div>
                          </button>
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

        {/* TAB 5: NILAI TA (Rekap mode) */}
        {isRekapMode && activeTab === 'nilai' && (
          <div className="space-y-4">
            {!gradeDoc ? (
              <Alert t="info">Nilai Tugas Akhir untuk mahasiswa ini belum diinput oleh Penguji/Pembimbing.</Alert>
            ) : (
              <div className="rounded-xl border border-[#EEEEEE] bg-[#EEEEEE]/40 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Award className="w-5 h-5 text-[#EF8F00]" />
                    <div>
                      <h3 className="font-bold text-sm text-[#0038BC]">Hasil Penilaian Tugas Akhir</h3>
                      <p className="text-xs text-slate-500">
                        Dinilai oleh {gradeDoc.gradedBy || '-'} · {fmtDate(gradeDoc.gradedAt)}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-xl bg-white border border-[#0038BC]/20 px-3 py-1.5 text-sm font-extrabold text-[#0038BC]">
                    {gradeDoc.score.toFixed(2)} ({gradeDoc.gradeLetter})
                  </span>
                </div>
                {gradeDoc.note && (
                  <p className="text-xs text-slate-700 bg-white rounded-lg border border-slate-200 p-3">
                    Catatan: {gradeDoc.note}
                  </p>
                )}
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => void handleOpenGradePdf(false)}
                    className={staffBtnCls.outlineBlueSm}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Pratinjau Form Nilai
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleOpenGradePdf(true)}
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

      {(!isRekapMode || activeTab === 'pendaftaran') && !isApprovedByStaff && (
        <DsSectionCard className="p-5 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg space-y-3">
          <label className="text-xs font-bold text-[#0038BC] block">
            Catatan Verifikasi Pendaftaran
          </label>
          <AutoTextarea
            ref={noteRef}
            rows={2}
            placeholder="Catatan revisi atau alasan penolakan"
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              syncNoteHeight();
            }}
            className="w-full overflow-hidden resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15"
          />

          <div className="flex justify-end gap-2">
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
              {busy ? 'Memproses…' : 'Setujui'}
            </button>
          </div>
        </DsSectionCard>
      )}

      <StaffFileReaderModal preview={preview} onClose={handleClosePreview} />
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
