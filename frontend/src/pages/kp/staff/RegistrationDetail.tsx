import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check,
  X,
  FileText,
  FileCheck2,
  Download,
  CalendarPlus,
  ArrowLeft,
  Award,
  BookOpen,
  CalendarClock,
  ClipboardCheck,
  Eye,
  Printer,
} from 'lucide-react';
import { Badge, Alert } from '../../../components/ui';
import {
  DsSectionCard,
  DsPrimaryButton,
} from '../../../components/DesignSystem';
import { DOC_FIELDS } from '../mahasiswa/RegisterDocs';
import {
  DOSEN_QUOTAS,
  countAssignedDosenStudents,
  downloadPenilaianPdf,
  formatRentangTanggalIndo,
  getCompletionStage,
  getKpDocumentSettings,
  getStudentLogbooksForStaff,
  isRekognisiKpStudent,
  isValidDateRange,
  kpStaffApi,
  resolveKpGradeDocument,
  type StoredKpGradePayload,
  type StudentKP,
} from './api';
import {
  buildFormKpDocumentHtml,
  buildKartuBimbinganDocumentHtml,
  generateFormKpPdf,
  generateKartuBimbinganPdf,
} from './kpDocumentsPdf';
import {
  COMPLETION_STAGE_LABELS,
  GradeDocumentPreviewModal,
  StaffFileReaderModal,
  resolveStaffFilePreview,
  staffBtnCls,
  staffInputCls,
  type StaffPreviewTarget,
} from './shared';

type DocPreviewModalState =
  | { kind: 'form_kp'; title: string }
  | { kind: 'kartu_bimbingan'; title: string; periodDisplay: string }
  | null;

type DetailTab = 'pendaftaran' | 'penyelesaian' | 'perpanjangan' | 'logbook' | 'nilai';

const COMP_STAGE_1_FIELDS = [
  { key: 'laporanFile', label: 'Softfile Laporan KP' },
  { key: 'kartuBimbinganBolakBalik', label: 'Scan Kartu Bimbingan (Bolak-Balik)' },
  { key: 'kuesionerPembimbingLapangan', label: 'Kuesioner Pembimbing Lapangan' },
] as const;

const COMP_STAGE_2_FIELDS = [
  { key: 'suratTandaTerimaPerpus', label: 'Surat Tanda Terima Perpustakaan' },
  { key: 'fileScanPerpus', label: 'Softfile Laporan KP (Upload Perpustakaan)' },
] as const;

const EXT_DOC_FIELDS = [
  { key: 'kartuBimbingan', label: 'Scan Kartu Bimbingan (Bolak-Balik)' },
  { key: 'frsSemesterDepan', label: 'FRS Semester Berjalan' },
  { key: 'buktiPembayaran', label: 'Bukti Pembayaran Kuliah' },
] as const;

export function RegistrationDetail({
  student,
  allStudents,
  onBack,
  onReload,
  contextLabel = 'Detail Pendaftaran KP',
}: {
  student: StudentKP;
  allStudents: StudentKP[];
  onBack?: () => void;
  onReload: () => Promise<void>;
  contextLabel?: string;
}) {
  const nav = useNavigate();
  const [activeTab, setActiveTab] = useState<DetailTab>('pendaftaran');
  const [note, setNote] = useState(student.regNote || '');
  const [busy, setBusy] = useState(false);
  const [savingPeriod, setSavingPeriod] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; msg: string } | null>(null);
  const [preview, setPreview] = useState<StaffPreviewTarget | null>(null);
  const [docModal, setDocModal] = useState<DocPreviewModalState>(null);
  const [gradePreview, setGradePreview] = useState<StoredKpGradePayload | null>(null);

  const defaultSettings = getKpDocumentSettings();
  const [kartuStart, setKartuStart] = useState<string>(
    student.kartuBimbinganPeriod?.tanggalMulai || defaultSettings.tanggalMulaiBimbingan,
  );
  const [kartuEnd, setKartuEnd] = useState<string>(
    student.kartuBimbinganPeriod?.tanggalSelesai || defaultSettings.tanggalSelesaiBimbingan,
  );

  const noteRef = useRef<HTMLTextAreaElement | null>(null);

  const syncNoteHeight = () => {
    const el = noteRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  };

  useEffect(() => {
    const settings = getKpDocumentSettings();
    setNote(student.regNote || '');
    setKartuStart(
      student.kartuBimbinganPeriod?.tanggalMulai || settings.tanggalMulaiBimbingan,
    );
    setKartuEnd(
      student.kartuBimbinganPeriod?.tanggalSelesai || settings.tanggalSelesaiBimbingan,
    );
    setDocModal(null);
    setActiveTab('pendaftaran');
  }, [
    student.nim,
    student.regNote,
    student.kartuBimbinganPeriod?.tanggalMulai,
    student.kartuBimbinganPeriod?.tanggalSelesai,
  ]);

  useEffect(() => {
    syncNoteHeight();
  }, [note]);

  useEffect(() => {
    if (!docModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDocModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [docModal]);

  const docModalSrcDoc = useMemo(() => {
    if (!docModal) return '';
    if (docModal.kind === 'form_kp') {
      return buildFormKpDocumentHtml(student, false);
    }
    return buildKartuBimbinganDocumentHtml(student, false, docModal.periodDisplay);
  }, [docModal, student]);

  const reg = student.regData || {};
  const doc = student.regFormDoc;

  const nama = doc?.nama || student.name || reg.nama || '-';
  const nim = doc?.nim || student.nim;
  const semester = doc?.semester || reg.semester || '-';
  const ipk = reg.ipk || '-';
  const ttl = reg.ttl || '-';
  const tgl = reg.tgl || '-';
  const alamat = doc?.alamat || reg.alamat || '-';
  const telp = doc?.telp || student.phone || reg.telp || '-';
  const email = doc?.email || student.email || reg.email || '-';
  const topik = doc?.topik || reg.judul || '-';
  const dosen1 = doc?.dosen1 || reg.dosen || '-';
  const dosen2 = doc?.dosen2 || reg.dosen2 || '-';
  const company = doc?.company || student.company || reg.company || '-';
  const companyAddress = doc?.companyAddress || student.companyAddress || reg.companyAddress || '-';
  const city = student.city || reg.city || '-';
  const companyContact = doc?.companyContact || student.companyContact || reg.companyContact || '-';
  const fieldSupervisor =
    doc?.fieldSupervisor || student.fieldSupervisor || reg.fieldSupervisor || '-';
  const jenisKp = reg.jalurKp || reg.jalur || 'Magang';

  const quotaInfo1 = DOSEN_QUOTAS.find((q) => q.name.toLowerCase() === dosen1.toLowerCase());
  const usedCount1 = countAssignedDosenStudents(allStudents, dosen1);

  const hasDosen2 = Boolean(dosen2 && dosen2 !== '-');
  const quotaInfo2 = hasDosen2
    ? DOSEN_QUOTAS.find((q) => q.name.toLowerCase() === dosen2.toLowerCase())
    : undefined;
  const usedCount2 = hasDosen2 ? countAssignedDosenStudents(allStudents, dosen2) : 0;

  const isApprovedByStaff =
    student.regStatus === 'APPROVED' || student.regStatus === 'COMPLETED';

  const isDosenAssignedByProdi =
    isApprovedByStaff &&
    student.prodiApprovalStatus === 'APPROVED' &&
    Boolean(student.assignedDosen);

  const savedPeriodDisplay = student.kartuBimbinganPeriod
    ? formatRentangTanggalIndo(
        student.kartuBimbinganPeriod.tanggalMulai,
        student.kartuBimbinganPeriod.tanggalSelesai,
      )
    : null;
  const gradeDoc =
    isApprovedByStaff && isDosenAssignedByProdi ? resolveKpGradeDocument(student) : null;
  const completionStage = getCompletionStage(student);
  const hasCompletion = completionStage !== 'NONE';
  const hasExtension = Boolean(student.extStatus && student.extStatus !== 'NONE');
  const isRekognisi = isRekognisiKpStudent(student);
  const logbooks = useMemo(() => getStudentLogbooksForStaff(student), [student]);

  const dynamicTabs = useMemo(() => {
    const items: Array<{ id: DetailTab; label: string; Icon: typeof ClipboardCheck }> = [
      { id: 'pendaftaran', label: 'Pendaftaran', Icon: ClipboardCheck },
    ];
    if (hasCompletion) {
      items.push({ id: 'penyelesaian', label: 'Penyelesaian (Tahap 1 & 2)', Icon: FileCheck2 });
    }
    if (hasExtension) {
      items.push({ id: 'perpanjangan', label: 'Perpanjangan', Icon: CalendarClock });
    }
    if (isRekognisi) {
      items.push({
        id: 'logbook',
        label: `Bimbingan / Logbook (${logbooks.length})`,
        Icon: BookOpen,
      });
    }
    if (gradeDoc) {
      items.push({ id: 'nilai', label: 'Nilai KP', Icon: Award });
    }
    return items;
  }, [hasCompletion, hasExtension, isRekognisi, logbooks.length, gradeDoc]);

  const currentTab: DetailTab = dynamicTabs.some((t) => t.id === activeTab)
    ? activeTab
    : 'pendaftaran';

  const handleOpenSourceDoc = async (
    sourceData: Record<string, string> | undefined,
    sourceFiles: Record<string, { name: string; size?: number }> | undefined,
    key: string,
    label: string,
  ) => {
    const fileName = sourceData?.[key] || sourceFiles?.[key]?.name || '';
    if (!fileName) return;
    const docId = sourceData?.[`${key}DocId`];
    if (docId) {
      try {
        const url = await kpStaffApi.fetchDocumentBlobUrl(docId);
        const kind = /\.(png|jpe?g|webp|gif)$/i.test(fileName) ? 'image' : 'pdf';
        setPreview({
          label,
          fileName,
          url,
          kind,
          size: sourceFiles?.[key]?.size,
        });
        return;
      } catch (err) {
        setFeedback({
          type: 'error',
          msg: err instanceof Error ? err.message : `Berkas "${label}" gagal dimuat dari server.`,
        });
        return;
      }
    }
    setPreview(
      await resolveStaffFilePreview(key, label, fileName, sourceData, {
        size: sourceFiles?.[key]?.size,
      }),
    );
  };

  const handleOpenUploadedDoc = async (key: string, label: string) => {
    await handleOpenSourceDoc(reg, student.regFiles, key, label);
  };

  const handleDecide = async (approved: boolean) => {
    setFeedback(null);
    setBusy(true);
    try {
      if (approved) {
        await kpStaffApi.approveRegistration(student.nim, reg.pendaftaranId);
        setFeedback({
          type: 'ok',
          msg: 'Pendaftaran KP disetujui oleh Staf dan diteruskan ke Kaprodi/Sekprodi untuk penetapan dosen pembimbing.',
        });
      } else {
        await kpStaffApi.rejectRegistration(
          student.nim,
          note.trim() || 'Perlu dilengkapi',
          reg.pendaftaranId,
        );
        setFeedback({ type: 'ok', msg: 'Catatan penolakan/revisi telah dikirim.' });
      }
      await onReload();
    } catch (err) {
      setFeedback({
        type: 'error',
        msg: err instanceof Error ? err.message : 'Gagal memproses verifikasi pendaftaran.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveKartuBimbingan = async () => {
    setFeedback(null);
    if (!kartuStart.trim() || !kartuEnd.trim()) {
      setFeedback({
        type: 'error',
        msg: 'Silakan pilih Tanggal Mulai dan Tanggal Selesai bimbingan terlebih dahulu.',
      });
      return;
    }
    if (!isValidDateRange(kartuStart, kartuEnd)) {
      setFeedback({
        type: 'error',
        msg: 'Tanggal Selesai bimbingan tidak boleh lebih awal dari Tanggal Mulai.',
      });
      return;
    }

    setSavingPeriod(true);
    try {
      const saved = await kpStaffApi.saveKartuBimbinganPeriod(student.nim, {
        tanggalMulai: kartuStart,
        tanggalSelesai: kartuEnd,
      });
      const displayRange = formatRentangTanggalIndo(saved.tanggalMulai, saved.tanggalSelesai);
      setFeedback({
        type: 'ok',
        msg: `Kartu Bimbingan KP berhasil ${
          student.kartuBimbinganPeriod ? 'diperbarui' : 'dibuat'
        } dengan periode ${displayRange}.`,
      });
      await onReload();
    } catch (err) {
      setFeedback({
        type: 'error',
        msg: err instanceof Error ? err.message : 'Gagal menyimpan periode Kartu Bimbingan.',
      });
    } finally {
      setSavingPeriod(false);
    }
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

  return (
    <div className="space-y-4">
      <DsSectionCard className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className={staffBtnCls.outlineBlueSm}
              >
                <ArrowLeft className="w-4 h-4" />
                Kembali
              </button>
            )}
            <div>
              <h2 className="font-bold text-lg text-[#1d399c]">
                {contextLabel} — {nama} ({nim})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Jalur KP: <span className="font-semibold text-slate-700">{jenisKp}</span>
              </p>
            </div>
          </div>
          <Badge s={student.regStatus} />
        </div>

        {dynamicTabs.length > 1 && (
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2 overflow-x-auto">
            {dynamicTabs.map(({ id, label, Icon }) => {
              const isActive = currentTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                    isActive
                      ? 'bg-[#1d399c] text-white shadow-xs'
                      : 'border border-slate-200 bg-slate-50 text-slate-600 hover:border-blue-300 hover:bg-blue-50/70 hover:text-[#1d399c]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        )}
      </DsSectionCard>

      {feedback && <Alert t={feedback.type}>{feedback.msg}</Alert>}

      {currentTab === 'pendaftaran' && (
        <>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <DsSectionCard className="p-4 sm:p-5 space-y-2.5">
          <h3 className="font-bold text-sm text-[#1d399c] border-b border-slate-100 pb-2">
            Data Diri Mahasiswa
          </h3>
          <div className="space-y-2 text-xs text-slate-700">
            <p><b>Nama Lengkap:</b> {nama}</p>
            <p><b>NIM / NPM:</b> {nim}</p>
            <p><b>Semester / IPK:</b> Semester {semester} / IPK {ipk}</p>
            <p><b>Tempat, Tanggal Lahir:</b> {ttl}, {tgl}</p>
            <p><b>E-mail:</b> {email}</p>
            <p><b>No. Telepon / WhatsApp:</b> {telp}</p>
            <p><b>Alamat Tinggal:</b> {alamat}</p>
          </div>
        </DsSectionCard>

        <DsSectionCard className="p-4 sm:p-5 space-y-2.5">
          <h3 className="font-bold text-sm text-[#1d399c] border-b border-slate-100 pb-2">
            Rencana Topik &amp; Dosen Pembimbing
          </h3>
          <div className="space-y-2 text-xs text-slate-700">
            <p><b>Jalur KP:</b> {jenisKp}</p>
            <p><b>Topik / Judul KP:</b> {topik}</p>
            <p>
              <b>Usulan Pembimbing 1:</b> {dosen1}{' '}
              {dosen1 !== '-' && (
                <span className="font-semibold text-[#1d399c]">
                  (Kuota: {usedCount1}/{quotaInfo1 ? quotaInfo1.maxQuota : 4})
                </span>
              )}
            </p>
            <p>
              <b>Usulan Pembimbing 2:</b> {dosen2}{' '}
              {hasDosen2 && (
                <span className="font-semibold text-[#1d399c]">
                  (Kuota: {usedCount2}/{quotaInfo2 ? quotaInfo2.maxQuota : 4})
                </span>
              )}
            </p>
            <p>
              <b>Penetapan Dosen (Kaprodi/Sekprodi):</b>{' '}
              {isDosenAssignedByProdi ? (
                <span className="font-semibold text-emerald-700">
                  Ditetapkan ({student.assignedDosen})
                </span>
              ) : (
                <span className="font-semibold text-amber-700">
                  Menunggu Penetapan Kaprodi/Sekprodi
                </span>
              )}
            </p>
          </div>
        </DsSectionCard>
      </div>

      <DsSectionCard className="p-4 sm:p-5 space-y-2.5">
        <h3 className="font-bold text-sm text-[#1d399c] border-b border-slate-100 pb-2">
          Data Instansi / Perusahaan KP
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs text-slate-700">
          <p><b>Nama Perusahaan / Instansi:</b> {company}</p>
          <p><b>Bidang Usaha / Industri:</b> {student.field || reg.field || '-'}</p>
          <p><b>Kota / Kabupaten:</b> {city}</p>
          <p><b>Kontak Instansi:</b> {companyContact}</p>
          <p className="sm:col-span-2"><b>Alamat Instansi:</b> {companyAddress}</p>
          <p className="sm:col-span-2"><b>Pembimbing Lapangan:</b> {fieldSupervisor}</p>
        </div>
      </DsSectionCard>

      <DsSectionCard className="p-4 sm:p-5 space-y-3">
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
          {DOC_FIELDS.map(([key, label]) => {
            const fileName = reg[key] || student.regFiles?.[key]?.name || '';
            const hasFile = Boolean(fileName);

            return (
              <div key={key}>
                {renderPressableCard({
                  title: label,
                  subtitle: fileName || 'Belum diunggah',
                  enabled: hasFile,
                  onClick: () => {
                    void handleOpenUploadedDoc(key, label);
                  },
                })}
              </div>
            );
          })}

          {renderPressableCard({
            title: 'Form Kerja Praktek (Resmi)',
            subtitle: 'Buka Pratinjau & Cetak PDF Form KP',
            enabled: true,
            onClick: () =>
              setDocModal({
                kind: 'form_kp',
                title: 'Form Kerja Praktek',
              }),
          })}

          {gradeDoc &&
            renderPressableCard({
              title: 'Formulir Penilaian KP (Dari Dosen Pembimbing)',
              subtitle: `Nilai: ${gradeDoc.score} (${gradeDoc.gradeLetter}) — Pratinjau & Unduh PDF`,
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
                    Tanggal Mulai Bimbingan KP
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
                    Tanggal Selesai Bimbingan KP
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
                onClick={() => void handleSaveKartuBimbingan()}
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
                  title: `Kartu Bimbingan KP (${savedPeriodDisplay})`,
                  subtitle: 'Buka Pratinjau Resmi / Unduh PDF Kartu Bimbingan',
                  enabled: true,
                  onClick: () =>
                    setDocModal({
                      kind: 'kartu_bimbingan',
                      title: 'Kartu Bimbingan Kerja Praktek',
                      periodDisplay: savedPeriodDisplay,
                    }),
                })}
              </div>
            )}
          </div>
        )}
      </DsSectionCard>

      {!isApprovedByStaff && (
        <DsSectionCard className="p-4 sm:p-5 space-y-3">
          <textarea
            ref={noteRef}
            rows={2}
            placeholder="Catatan revisi / alasan penolakan"
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              syncNoteHeight();
            }}
            className="w-full overflow-hidden resize-none rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDecide(false)}
              className={staffBtnCls.danger}
            >
              <X className="w-4 h-4" />
              Tolak / Revisi
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDecide(true)}
              className={staffBtnCls.save}
            >
              <Check className="w-4 h-4" />
              {busy ? 'Memproses…' : 'Setujui'}
            </button>
          </div>
        </DsSectionCard>
      )}
        </>
      )}

      {currentTab === 'penyelesaian' && hasCompletion && (
        <DsSectionCard className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-bold text-sm text-[#1d399c]">
                Penyelesaian KP (Tahap 1 &amp; Tahap 2)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {COMPLETION_STAGE_LABELS[completionStage]}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                s={
                  completionStage === 'COMPLETED'
                    ? 'COMPLETED'
                    : student.c2Status || student.c1Status || 'PENDING'
                }
              />
              <button
                type="button"
                onClick={() => nav(`/app/penyelesaian-kp/${encodeURIComponent(student.nim)}`)}
                className={staffBtnCls.outlineBlueSm}
              >
                <Eye className="w-3.5 h-3.5" />
                Halaman Verifikasi
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="font-bold text-xs text-[#1d399c]">
              Berkas Tahap 1 — Laporan, Kartu Bimbingan &amp; Kuesioner
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {COMP_STAGE_1_FIELDS.map(({ key, label }) => {
                const fileName = student.c1Data?.[key] || student.c1Files?.[key]?.name || '';
                return (
                  <div key={key}>
                    {renderPressableCard({
                      title: label,
                      subtitle: fileName || 'Belum diunggah',
                      enabled: Boolean(fileName),
                      onClick: () =>
                        void handleOpenSourceDoc(student.c1Data, student.c1Files, key, label),
                    })}
                  </div>
                );
              })}
            </div>
            {student.c1Note && (
              <Alert t={student.c1Status === 'REJECTED' ? 'error' : 'info'}>
                Catatan Tahap 1: {student.c1Note}
              </Alert>
            )}
          </div>

          {(completionStage === 'WAITING_STAGE_2' ||
            completionStage === 'STAGE_2_PENDING' ||
            completionStage === 'STAGE_2_REJECTED' ||
            completionStage === 'COMPLETED') && (
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <h4 className="font-bold text-xs text-[#1d399c]">
                Berkas Tahap 2 — Penyerahan ke Perpustakaan
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {COMP_STAGE_2_FIELDS.map(({ key, label }) => {
                  const fileName = student.c2Data?.[key] || student.c2Files?.[key]?.name || '';
                  return (
                    <div key={key}>
                      {renderPressableCard({
                        title: label,
                        subtitle: fileName || 'Belum diunggah',
                        enabled: Boolean(fileName),
                        onClick: () =>
                          void handleOpenSourceDoc(student.c2Data, student.c2Files, key, label),
                      })}
                    </div>
                  );
                })}
              </div>
              {student.c2Note && (
                <Alert t={student.c2Status === 'REJECTED' ? 'error' : 'info'}>
                  Catatan Tahap 2: {student.c2Note}
                </Alert>
              )}
            </div>
          )}
        </DsSectionCard>
      )}

      {currentTab === 'perpanjangan' && hasExtension && (
        <DsSectionCard className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-bold text-sm text-[#1d399c]">Pengajuan Perpanjangan KP</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Detail alasan serta berkas persyaratan perpanjangan Kerja Praktek.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge s={student.extStatus || 'NONE'} />
              <button
                type="button"
                onClick={() => nav(`/app/perpanjangan-kp?nim=${encodeURIComponent(student.nim)}`)}
                className={staffBtnCls.outlineBlueSm}
              >
                <Eye className="w-3.5 h-3.5" />
                Menu Perpanjangan
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs text-slate-700 space-y-1">
            <p className="font-bold text-[#1d399c]">Alasan Perpanjangan</p>
            <p className="leading-relaxed">{student.extData?.alasan || '-'}</p>
          </div>

          {student.extNote && (
            <Alert t={student.extStatus === 'REJECTED' ? 'error' : 'info'}>
              Catatan Staff: {student.extNote}
            </Alert>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {EXT_DOC_FIELDS.map(({ key, label }) => {
              const fileName = student.extData?.[key] || student.extFiles?.[key]?.name || '';
              return (
                <div key={key}>
                  {renderPressableCard({
                    title: label,
                    subtitle: fileName || 'Belum diunggah',
                    enabled: Boolean(fileName),
                    onClick: () =>
                      void handleOpenSourceDoc(student.extData, student.extFiles, key, label),
                  })}
                </div>
              );
            })}
          </div>
        </DsSectionCard>
      )}

      {currentTab === 'logbook' && isRekognisi && (
        <DsSectionCard className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-bold text-sm text-[#1d399c]">
                Bimbingan / Logbook Magang Rekognisi
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Riwayat logbook bimbingan mahasiswa bersama dosen pembimbing.
              </p>
            </div>
            <span className="text-xs font-bold text-[#1d399c]">
              Total: {logbooks.length} entri • Disetujui:{' '}
              {logbooks.filter((l) => l.status === 'APPROVED').length}
            </span>
          </div>

          {logbooks.length === 0 ? (
            <Alert t="info">Belum ada catatan logbook bimbingan yang diunggah mahasiswa.</Alert>
          ) : (
            <div className="space-y-2.5">
              {logbooks.map((entry, idx) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-xs space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-[#1d399c]">
                      Pertemuan #{idx + 1} • {entry.tanggal || '-'}
                    </p>
                    <Badge s={entry.status} />
                  </div>
                  <p className="text-slate-800 leading-relaxed">{entry.aktivitas || '-'}</p>
                  {entry.catatanPembimbing && (
                    <p className="text-[11px] text-slate-600 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5">
                      <b>Catatan Pembimbing:</b> {entry.catatanPembimbing}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </DsSectionCard>
      )}

      {currentTab === 'nilai' && gradeDoc && (
        <DsSectionCard className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-bold text-sm text-[#1d399c] inline-flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#e07016]" />
                Formulir &amp; Nilai KP dari Dosen Pembimbing
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {gradeDoc.jalurKp} • Kurikulum {gradeDoc.curriculum} • Penilai:{' '}
                {gradeDoc.gradedBy || dosen1}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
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
                onClick={() => downloadPenilaianPdf(gradeDoc)}
                className={staffBtnCls.primary}
              >
                <Printer className="w-3.5 h-3.5" />
                Unduh / Cetak PDF
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-600">Nilai Akhir Kerja Praktek</p>
              {gradeDoc.gradedAt && (
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Diinput: {new Date(gradeDoc.gradedAt).toLocaleString('id-ID')}
                </p>
              )}
            </div>
            <div>
              <span className="text-2xl font-extrabold text-[#1d399c]">{gradeDoc.score}</span>
              <span className="ml-2 rounded-lg bg-[#1d399c] px-2.5 py-1 text-xs font-bold text-white">
                {gradeDoc.gradeLetter}
              </span>
            </div>
          </div>

          {gradeDoc.note && (
            <Alert t="info">Catatan Dosen Pembimbing: {gradeDoc.note}</Alert>
          )}
        </DsSectionCard>
      )}

      {docModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Pratinjau ${docModal.title}`}
          onClick={() => setDocModal(null)}
        >
          <div
            className="w-full max-w-4xl rounded-2xl bg-white p-4 sm:p-5 shadow-2xl border border-slate-200 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={docModal.kind === 'form_kp' ? '/images/logo.png' : '/images/logowidit.jpg'}
                  alt="Universitas Widyatama"
                  className="h-9 w-auto rounded bg-white object-contain border border-slate-200 p-1 shrink-0"
                />
                <div className="min-w-0">
                  <h3 className="text-base sm:text-lg font-bold text-[#1d399c] truncate">
                    {docModal.title}
                  </h3>
                  <p className="text-xs text-slate-500 truncate">
                    {nama} ({nim}) • {company}
                    {docModal.kind === 'kartu_bimbingan'
                      ? ` • ${docModal.periodDisplay}`
                      : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDocModal(null)}
                className={`${staffBtnCls.outlineBlueSm} shrink-0`}
              >
                Tutup
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-100 overflow-hidden">
              <iframe
                title={docModal.title}
                srcDoc={docModalSrcDoc}
                className="h-[66vh] w-full bg-white"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setDocModal(null)}
                className={staffBtnCls.outlineBlue}
              >
                Tutup
              </button>
              <DsPrimaryButton
                type="button"
                onClick={() => {
                  if (docModal.kind === 'form_kp') {
                    generateFormKpPdf(student, true);
                  } else {
                    generateKartuBimbinganPdf(student, true, docModal.periodDisplay);
                  }
                  setDocModal(null);
                }}
              >
                <Download className="w-4 h-4" />
                Unduh / Cetak PDF
              </DsPrimaryButton>
            </div>
          </div>
        </div>
      )}

      <StaffFileReaderModal preview={preview} onClose={() => setPreview(null)} />
      <GradeDocumentPreviewModal detail={gradePreview} onClose={() => setGradePreview(null)} />
    </div>
  );
}
