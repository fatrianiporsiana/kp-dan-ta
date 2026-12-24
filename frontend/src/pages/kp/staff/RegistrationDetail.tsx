import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  X,
  FileText,
  FileCheck2,
  Download,
  CalendarPlus,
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
  formatRentangTanggalIndo,
  getKpDocumentSettings,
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
  onReload,
  contextLabel = 'Detail Pendaftaran KP',
}: {
  student: StudentKP;
  allStudents: StudentKP[];
  onBack?: () => void;
  onReload: () => Promise<void>;
  contextLabel?: string;
}) {
  const [note, setNote] = useState(student.regNote || '');
  const [busy, setBusy] = useState(false);
  const [savingPeriod, setSavingPeriod] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; msg: string } | null>(null);
  const [preview, setPreview] = useState<StaffPreviewTarget | null>(null);
  const [docModal, setDocModal] = useState<DocPreviewModalState>(null);
  const [gradePreview, setGradePreview] = useState<StoredKpGradePayload | null>(null);

  const normalizeDateInput = (value?: string): string => {
    const clean = (value || '').trim();
    if (!clean) return '';
    if (/^\d{4}-\d{2}-\d{2}/.test(clean)) return clean.slice(0, 10);
    const slash = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(clean);
    if (slash) return `${slash[3]}-${slash[1]}-${slash[2]}`;
    return clean;
  };

  const defaultSettings = getKpDocumentSettings();
  const [kartuStart, setKartuStart] = useState<string>(() =>
    normalizeDateInput(
      student.kartuBimbinganPeriod?.tanggalMulai || defaultSettings.tanggalMulaiBimbingan,
    ),
  );
  const [kartuEnd, setKartuEnd] = useState<string>(() =>
    normalizeDateInput(
      student.kartuBimbinganPeriod?.tanggalSelesai || defaultSettings.tanggalSelesaiBimbingan,
    ),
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
      normalizeDateInput(
        student.kartuBimbinganPeriod?.tanggalMulai || settings.tanggalMulaiBimbingan,
      ),
    );
    setKartuEnd(
      normalizeDateInput(
        student.kartuBimbinganPeriod?.tanggalSelesai || settings.tanggalSelesaiBimbingan,
      ),
    );
    setDocModal(null);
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
    const localPreview = await resolveStaffFilePreview(key, label, fileName, sourceData, {
      size: sourceFiles?.[key]?.size,
    });
    if (localPreview) {
      setPreview(localPreview);
    } else {
      setFeedback({
        type: 'error',
        msg: `Berkas "${label}" belum tersedia di server.`,
      });
    }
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
      const saved = await kpStaffApi.saveKartuBimbinganPeriod(
        student.nim,
        {
          tanggalMulai: kartuStart,
          tanggalSelesai: kartuEnd,
        },
        reg.pendaftaranId,
      );
      setKartuStart(normalizeDateInput(saved.tanggalMulai));
      setKartuEnd(normalizeDateInput(saved.tanggalSelesai));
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

  const docItems = [
    ...DOC_FIELDS.map(([key, label]) => {
      const fileName = reg[key] || student.regFiles?.[key]?.name || '';
      return {
        key,
        label,
        subtitle: fileName || 'Belum diunggah',
        enabled: Boolean(fileName),
        onClick: () => void handleOpenUploadedDoc(key, label),
      };
    }),
    {
      key: 'form_kp',
      label: 'Form Kerja Praktek (Resmi)',
      subtitle: 'Buka Pratinjau & Cetak PDF Form KP',
      enabled: true,
      onClick: () =>
        setDocModal({
          kind: 'form_kp' as const,
          title: 'Form Kerja Praktek',
        }),
    },
    ...(gradeDoc
      ? [
          {
            key: 'grade_doc',
            label: 'Formulir Penilaian KP (Dosen Pembimbing)',
            subtitle: `Nilai: ${gradeDoc.score} (${gradeDoc.gradeLetter}) — Pratinjau & PDF`,
            enabled: true,
            onClick: () => setGradePreview(gradeDoc),
          },
        ]
      : []),
  ];

  const handleOpenKartuBimbinganPdf = () => {
    const fallbackPeriodDisplay =
      savedPeriodDisplay || formatRentangTanggalIndo(kartuStart, kartuEnd);

    if (reg.pendaftaranId) {
      void kpStaffApi
        .fetchKartuBimbinganPdfUrl(reg.pendaftaranId, kartuEnd || undefined)
        .then((url) =>
          setPreview({
            label: 'Kartu Bimbingan Kerja Praktek',
            fileName: `Kartu_Bimbingan_KP_${nim}.pdf`,
            url,
            kind: 'pdf',
          }),
        )
        .catch(() => {
          setDocModal({
            kind: 'kartu_bimbingan',
            title: 'Kartu Bimbingan Kerja Praktek',
            periodDisplay: fallbackPeriodDisplay,
          });
        });
      return;
    }
    setDocModal({
      kind: 'kartu_bimbingan',
      title: 'Kartu Bimbingan Kerja Praktek',
      periodDisplay: fallbackPeriodDisplay,
    });
  };

  return (
    <div className="space-y-4">
      {feedback && <Alert t={feedback.type}>{feedback.msg}</Alert>}

      {/* 1 Card Besar: Header + Data Diri + Rencana Topik & Dosen + Data Instansi */}
      <DsSectionCard className="p-5 sm:p-6 border border-slate-200 bg-white space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-[#0038BC] leading-tight">
              {contextLabel} — {nama}
            </h2>
            <p className="text-xs text-slate-500 font-mono tabular-nums mt-1">
              NPM: {nim} • Jalur: {jenisKp}
            </p>
          </div>
          <Badge s={student.regStatus} />
        </div>

        <section className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] border-b border-slate-200 pb-2">
            Data Diri Mahasiswa
          </h3>
          <div>
            <InfoRow label="Nama Lengkap" value={nama} />
            <InfoRow label="NIM / NPM" value={nim} mono />
            <InfoRow label="Semester / IPK" value={`Semester ${semester} • IPK ${ipk}`} />
            <InfoRow label="Tempat, Tgl Lahir" value={`${ttl}, ${tgl}`} />
            <InfoRow label="E-mail" value={email} />
            <InfoRow label="No. Telepon / WA" value={telp} mono />
            <InfoRow label="Alamat Tinggal" value={alamat} />
          </div>
        </section>

        <section className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] border-b border-slate-200 pb-2">
            Rencana Topik &amp; Dosen Pembimbing
          </h3>
          <div>
            <InfoRow label="Jalur KP" value={jenisKp} />
            <InfoRow label="Topik / Judul KP" value={topik} />
            <InfoRow
              label="Usulan Pembimbing 1"
              value={
                dosen1 !== '-' ? (
                  <>
                    {dosen1}{' '}
                    <span className="text-[#0038BC] font-normal">
                      ({usedCount1}/{quotaInfo1 ? quotaInfo1.maxQuota : 4})
                    </span>
                  </>
                ) : (
                  '-'
                )
              }
            />
            <InfoRow
              label="Usulan Pembimbing 2"
              value={
                hasDosen2 ? (
                  <>
                    {dosen2}{' '}
                    <span className="text-[#0038BC] font-normal">
                      ({usedCount2}/{quotaInfo2 ? quotaInfo2.maxQuota : 4})
                    </span>
                  </>
                ) : (
                  '-'
                )
              }
            />
            <InfoRow
              label="Penetapan Dosen"
              value={
                isDosenAssignedByProdi ? (
                  <span className="text-emerald-700">{student.assignedDosen}</span>
                ) : (
                  <span className="text-[#EF8F00]">Menunggu Kaprodi/Sekprodi</span>
                )
              }
            />
          </div>
        </section>

        <section className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] border-b border-slate-200 pb-2">
            Data Instansi / Perusahaan KP
          </h3>
          <div>
            <InfoRow label="Nama Instansi" value={company} />
            <InfoRow label="Bidang Usaha" value={student.field || reg.field || '-'} />
            <InfoRow label="Kota / Kabupaten" value={city} />
            <InfoRow label="Kontak Instansi" value={companyContact} mono />
            <InfoRow label="Alamat Instansi" value={companyAddress} />
            <InfoRow label="Pembimbing Lapangan" value={fieldSupervisor} />
          </div>
        </section>
      </DsSectionCard>

      {/* Dokumen Persyaratan & Dokumen PDF Resmi */}
      <DsSectionCard className="p-5 border border-slate-200 bg-white space-y-3">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] inline-flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#EF8F00]" />
            Dokumen Persyaratan &amp; Dokumen PDF Resmi
          </h3>
          <span className="text-[11px] text-slate-400">Klik baris untuk pratinjau</span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100 overflow-hidden">
          {docItems.map((item) => (
            <button
              key={item.key}
              type="button"
              disabled={!item.enabled}
              onClick={item.onClick}
              className={`w-full text-left px-4 py-3.5 flex items-start gap-3 transition ${
                item.enabled
                  ? 'hover:bg-[#eef2fa]/55 cursor-pointer'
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
      </DsSectionCard>

      {/* Create Kartu Bimbingan: 1 card */}
      {isDosenAssignedByProdi && (
        <DsSectionCard className="p-5 border border-slate-200 bg-white space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#0038BC] block">
                Tanggal Mulai Bimbingan KP
              </label>
              <input
                type="date"
                value={kartuStart}
                onChange={(e) => setKartuStart(e.target.value)}
                className={staffInputCls}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#0038BC] block">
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

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-slate-500">Periode Kartu Bimbingan</p>
              <p className="text-sm font-bold text-[#0038BC]">
                {formatRentangTanggalIndo(kartuStart, kartuEnd)}
              </p>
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

          {(savedPeriodDisplay || reg.pendaftaranId) && (
            <button
              type="button"
              onClick={handleOpenKartuBimbinganPdf}
              className="w-full text-left rounded-xl border border-slate-200 bg-white px-4 py-3.5 flex items-start gap-3 hover:bg-[#eef2fa]/55 transition cursor-pointer"
            >
              <FileCheck2 className="w-4 h-4 text-[#EF8F00] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs text-slate-500 font-medium">
                  {savedPeriodDisplay
                    ? `Kartu Bimbingan KP (${savedPeriodDisplay})`
                    : 'Kartu Bimbingan KP (PDF Server)'}
                </p>
                <p className="text-xs sm:text-sm font-bold text-[#0038BC] mt-0.5">
                  Buka Pratinjau Resmi / Unduh PDF Kartu Bimbingan
                </p>
              </div>
            </button>
          )}
        </DsSectionCard>
      )}

      {!isApprovedByStaff && (
        <DsSectionCard className="p-5 border border-slate-200 bg-white space-y-3">
          <label className="text-xs font-bold text-[#0038BC] block">
            Catatan Verifikasi Pendaftaran
          </label>
          <textarea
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
                  <h3 className="text-base sm:text-lg font-bold text-[#0038BC] truncate">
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