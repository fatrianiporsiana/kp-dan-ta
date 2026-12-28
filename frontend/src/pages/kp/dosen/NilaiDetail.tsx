import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Download,
  FileCheck2,
  Loader2,
  Lock,
  Pencil,
  Printer,
  Save,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../../Auth';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { Alert, Badge } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import { kpApi } from '../mahasiswa/api';
import { getKpDocumentSettings } from '../staff/api';
import { dosenKpApi, dosenSettingsApi } from './api';
import {
  KP_GRADING_WEIGHTS,
  computeGradeLetter,
  computeWeightedKpScore,
  getDetailedKpGrade,
  resolveKpTrackLabel,
  type KpCurriculum,
  type KpRubricScores,
  type KpTrackType,
  type StoredKpGradePayload,
} from './penilaianKp';
import {
  DosenConfirmPopup,
  DosenLoadError,
  DosenLoadingCard,
  dosenBtnCls,
  dosenInputCls,
  useDosenKpSnapshot,
} from './shared';

const fieldCls =
  'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition';

const actionOutlineCls =
  'inline-flex items-center gap-1.5 rounded-xl border border-[#0038BC]/25 bg-white hover:bg-[#eef2fa]/60 px-3 py-1.5 text-xs font-bold text-[#0038BC] cursor-pointer transition';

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

export function DosenNilaiDetailPage() {
  const { user } = useAuth();
  const { nim } = useParams();
  const decodedNim = nim ? decodeURIComponent(nim) : '';

  const { data, loading, error, reload } = useDosenKpSnapshot();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  const advisee = data?.advisees.find((m) => m.nim === decodedNim) || null;

  const [savedDetail, setSavedDetail] = useState<StoredKpGradePayload | null>(() =>
    decodedNim ? getDetailedKpGrade(decodedNim) : null,
  );
  const [isEditing, setIsEditing] = useState(false);

  const [curriculum, setCurriculum] = useState<KpCurriculum>('2024');
  const [trackOverride, setTrackOverride] = useState<KpTrackType | null>(null);

  const [bimbinganTataTulis, setBimbinganTataTulis] = useState('85');
  const [presentasiHasil, setPresentasiHasil] = useState('85');

  const [komunikasi, setKomunikasi] = useState('85');
  const [problemSolving, setProblemSolving] = useState('85');
  const [adaptasi, setAdaptasi] = useState('85');
  const [berfikirKritis, setBerfikirKritis] = useState('85');
  const [kerjasamaTim, setKerjasamaTim] = useState('85');
  const [kreativitas, setKreativitas] = useState('85');

  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [useDigitalSignature, setUseDigitalSignature] = useState(true);
  const [dosenSignatureDataUri, setDosenSignatureDataUri] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const pdfUrlRef = useRef<string | null>(null);
  const [reportPreview, setReportPreview] = useState<{
    label: string;
    fileName: string;
    url: string;
  } | null>(null);

  const revokePdfUrl = () => {
    if (pdfUrlRef.current) {
      URL.revokeObjectURL(pdfUrlRef.current);
      pdfUrlRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      revokePdfUrl();
    };
  }, []);

  const syncFormFromDetail = (detail: StoredKpGradePayload | null) => {
    setTrackOverride(detail?.trackType ?? null);
    if (detail) {
      setCurriculum(detail.curriculum);
      setBimbinganTataTulis(String(detail.rubric.bimbinganTataTulis ?? 85));
      setPresentasiHasil(String(detail.rubric.presentasiHasil ?? 85));
      setKomunikasi(String(detail.rubric.komunikasi ?? 85));
      setProblemSolving(String(detail.rubric.problemSolving ?? 85));
      setAdaptasi(String(detail.rubric.adaptasi ?? 85));
      setBerfikirKritis(String(detail.rubric.berfikirKritis ?? 85));
      setKerjasamaTim(String(detail.rubric.kerjasamaTim ?? 85));
      setKreativitas(String(detail.rubric.kreativitas ?? 85));
      setNote(detail.note || '');
    } else {
      setCurriculum('2024');
      setBimbinganTataTulis('85');
      setPresentasiHasil('85');
      setKomunikasi('85');
      setProblemSolving('85');
      setAdaptasi('85');
      setBerfikirKritis('85');
      setKerjasamaTim('85');
      setKreativitas('85');
      setNote('');
    }
  };

  useEffect(() => {
    if (!decodedNim) return;
    const detail = getDetailedKpGrade(decodedNim);
    setSavedDetail(detail);
    setIsEditing(false);
    syncFormFromDetail(detail);
  }, [decodedNim]);

  useEffect(() => {
    let active = true;
    const fetchSettings = () => {
      dosenSettingsApi
        .getSettings()
        .then((s) => {
          if (!active) return;
          setUseDigitalSignature(s.use_signature_form_nilai);
          setDosenSignatureDataUri(s.signature_data_url);
        })
        .catch(() => {
          // Abaikan jika pengaturan belum tersedia
        });
    };
    fetchSettings();
    window.addEventListener('kp:settings-updated', fetchSettings);
    return () => {
      active = false;
      window.removeEventListener('kp:settings-updated', fetchSettings);
    };
  }, []);

  const topFormNilaiStatus =
    advisee?.grade?.formNilaiStatus || savedDetail?.formNilaiStatus || 'MENUNGGU_TTD_KAPRODI';
  const topShowPreview =
    topFormNilaiStatus === 'TERKIRIM_STAF' ||
    ((Boolean(advisee?.grade) || Boolean(savedDetail)) && !isEditing);
  const topGradedAt = advisee?.grade?.gradedAt || savedDetail?.gradedAt || '';

  useEffect(() => {
    const pendaftaranId = advisee?.pendaftaranKpId;
    if (!topShowPreview || !pendaftaranId) {
      revokePdfUrl();
      setPdfUrl(null);
      setPdfError('');
      return;
    }
    let active = true;
    setPdfLoading(true);
    setPdfError('');
    dosenKpApi
      .fetchFormNilaiPdfUrl(
        pendaftaranId,
        `${topFormNilaiStatus}-${topGradedAt}-${Date.now()}`,
      )
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        revokePdfUrl();
        pdfUrlRef.current = url;
        setPdfUrl(url);
      })
      .catch((err) => {
        if (active) {
          setPdfUrl(null);
          setPdfError(err instanceof Error ? err.message : 'Gagal memuat PDF Form Nilai KP.');
        }
      })
      .finally(() => {
        if (active) setPdfLoading(false);
      });
    return () => {
      active = false;
    };
  }, [topShowPreview, advisee?.pendaftaranKpId, topFormNilaiStatus, topGradedAt]);

  if (loading) return <DosenLoadingCard text="Memuat detail penilaian…" />;

  if (error || !data) {
    return (
      <DosenLoadError
        message={error || 'Data penilaian tidak tersedia.'}
        onRetry={() => void reload()}
      />
    );
  }

  if (!advisee) {
    return (
      <DsSectionCard className="p-5 sm:p-6 border border-slate-200 bg-white">
        <Alert t="error">Data mahasiswa bimbingan tidak ditemukan.</Alert>
      </DsSectionCard>
    );
  }

  const activeTrackType: KpTrackType = trackOverride ?? advisee.trackType;
  const pctLabel = (w: number) => `${Number((w * 100).toFixed(2))}%`;

  const rubricValues: KpRubricScores = {
    bimbinganTataTulis: Number(bimbinganTataTulis) || 0,
    presentasiHasil: Number(presentasiHasil) || 0,
    komunikasi: Number(komunikasi) || 0,
    problemSolving: Number(problemSolving) || 0,
    adaptasi: Number(adaptasi) || 0,
    berfikirKritis: Number(berfikirKritis) || 0,
    kerjasamaTim: Number(kerjasamaTim) || 0,
    kreativitas: Number(kreativitas) || 0,
  };

  const calculatedScore = computeWeightedKpScore(curriculum, activeTrackType, rubricValues);
  const calculatedLetter = computeGradeLetter(calculatedScore);

  const c2 = (advisee.c2Data || {}) as Record<string, unknown>;
  const resolvedDocId =
    c2.fileScanPerpusDocId ??
    c2.suratTandaTerimaPerpusDocId ??
    c2.laporanPerpusDocId ??
    c2.docId ??
    null;
  const resolvedFileName = String(
    c2.fileScanPerpus ||
      c2.suratTandaTerimaPerpus ||
      c2.laporanPerpus ||
      c2.fileName ||
      (resolvedDocId ? `Laporan-KP-${advisee.nim}.pdf` : ''),
  );

  const reportFile = {
    label: 'Softfile Laporan KP (Upload Perpustakaan)',
    fileName: resolvedFileName,
    docId: resolvedDocId as string | number | null,
  };

  const handleOpenReport = async (
    label: string,
    fileName: string,
    docId?: string | number | null,
  ) => {
    if (!fileName && !docId) return;
    try {
      if (docId) {
        const url = await kpApi.fetchDocumentBlobUrl(docId);
        setReportPreview({ label, fileName: fileName || 'Laporan-KP.pdf', url });
        return;
      }
      showError('Pratinjau Belum Tersedia', `Berkas "${fileName}" belum memiliki URL pratinjau.`);
    } catch (err) {
      showError(
        'Gagal Memuat Berkas',
        err instanceof Error ? err.message : 'Tidak dapat membuka soft file laporan.',
      );
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!advisee.canGrade) {
      showError(
        'Penilaian Belum Dibuka',
        advisee.gradeLockReason || 'Menunggu penyelesaian Tahap 1 & 2 di-ACC Staf.',
      );
      return;
    }

    const activeInputs: Array<[string, string]> =
      curriculum === '2019'
        ? [
            ['Bimbingan & Tata Tulis', bimbinganTataTulis],
            ['Presentasi Hasil KP', presentasiHasil],
          ]
        : [
            ['Komunikasi', komunikasi],
            ['Problem Solving', problemSolving],
            ['Adaptasi', adaptasi],
            ['Berfikir Kritis', berfikirKritis],
            ['Kerjasama Tim', kerjasamaTim],
            ['Kreativitas', kreativitas],
          ];

    for (const [label, raw] of activeInputs) {
      const trimmed = raw.trim();
      const num = Number(trimmed);
      if (trimmed === '' || !Number.isFinite(num) || num < 0 || num > 100) {
        showError(
          'Nilai Tidak Valid',
          `Komponen "${label}" harus berupa angka antara 0 sampai 100.`,
        );
        return;
      }
    }

    const wasExisting = Boolean(effectiveDetail);
    setSaving(true);
    try {
      const reviewer = user?.name || 'Dosen Pembimbing';
      const jalurLabel = resolveKpTrackLabel(activeTrackType);
      const staffDocSettings = getKpDocumentSettings();
      const batasWaktuBimbingan =
        advisee.kartuBimbinganPeriod?.tanggalSelesai ||
        staffDocSettings.batasWaktuBimbingan ||
        staffDocSettings.tanggalSelesaiBimbingan ||
        null;

      const payload: StoredKpGradePayload = {
        curriculum,
        trackType: activeTrackType,
        jalurKp: jalurLabel,
        score: calculatedScore,
        gradeLetter: calculatedLetter,
        rubric: rubricValues,
        note: note.trim(),
        gradedBy: reviewer,
        gradedAt: new Date().toISOString(),
        formNilaiStatus: 'MENUNGGU_TTD_KAPRODI',
        batasWaktuBimbingan,
        dosenSignatureDataUri: useDigitalSignature ? dosenSignatureDataUri : null,
        autoData: advisee.autoData,
      };

      await dosenKpApi.saveGrade(
        advisee.nim,
        payload,
        wasExisting,
        useDigitalSignature,
      );
      setSavedDetail(payload);
      setIsEditing(false);
      await reload();

      showSuccess(
        wasExisting ? 'Nilai Diperbarui & Diteruskan ke Kaprodi' : 'Nilai Disimpan & Diteruskan ke Kaprodi',
        `${advisee.name} — ${calculatedScore} (${calculatedLetter}) menunggu pengesahan Kaprodi.`,
      );
    } catch (err) {
      showError(
        'Gagal Menyimpan Nilai',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan nilai.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await dosenKpApi.deleteGrade(advisee.nim);
      setConfirmDeleteOpen(false);
      setSavedDetail(null);
      setIsEditing(false);
      syncFormFromDetail(null);
      await reload();
      showSuccess('Nilai Dihapus', `${advisee.name} (${advisee.nim})`);
    } catch (err) {
      setConfirmDeleteOpen(false);
      showError(
        'Gagal Menghapus Nilai',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menghapus nilai.',
      );
    } finally {
      setDeleting(false);
    }
  };

  const snapshotGrade = advisee.grade;
  const hasSnapshotGrade = Boolean(
    snapshotGrade &&
      (snapshotGrade.score !== undefined || snapshotGrade.gradeLetter),
  );
  const effectiveDetail: StoredKpGradePayload | null = hasSnapshotGrade
    ? {
        curriculum: snapshotGrade?.curriculum || savedDetail?.curriculum || '2024',
        trackType: savedDetail?.trackType || advisee.trackType,
        jalurKp:
          savedDetail?.jalurKp || resolveKpTrackLabel(savedDetail?.trackType || advisee.trackType),
        score: Number(snapshotGrade?.score ?? savedDetail?.score ?? 0),
        gradeLetter: snapshotGrade?.gradeLetter || savedDetail?.gradeLetter || 'E',
        rubric: snapshotGrade?.rubric ?? savedDetail?.rubric ?? {},
        note: snapshotGrade?.note ?? savedDetail?.note,
        gradedBy: snapshotGrade?.gradedBy || savedDetail?.gradedBy || advisee.assignedDosen,
        gradedAt: snapshotGrade?.gradedAt || savedDetail?.gradedAt,
        formNilaiStatus:
          snapshotGrade?.formNilaiStatus || savedDetail?.formNilaiStatus || 'DRAFT_DOSEN',
        batasWaktuBimbingan:
          snapshotGrade?.batasWaktuBimbingan ?? savedDetail?.batasWaktuBimbingan ?? null,
        dosenSignatureDataUri:
          snapshotGrade?.dosenSignatureDataUri ?? savedDetail?.dosenSignatureDataUri ?? null,
        kaprodiSignatureDataUri:
          snapshotGrade?.kaprodiSignatureDataUri ?? savedDetail?.kaprodiSignatureDataUri ?? null,
        autoData: advisee.autoData,
      }
    : null;

  const activeFormNilaiStatus =
    advisee.grade?.formNilaiStatus || effectiveDetail?.formNilaiStatus || 'MENUNGGU_TTD_KAPRODI';
  const isFinalizedByKaprodi = activeFormNilaiStatus === 'TERKIRIM_STAF';
  const isWaitingKaprodi = activeFormNilaiStatus === 'MENUNGGU_TTD_KAPRODI';
  const showPreviewOnly = isFinalizedByKaprodi || (Boolean(effectiveDetail) && !isEditing);

  const previewPayload: StoredKpGradePayload | null = effectiveDetail
    ? {
        ...effectiveDetail,
        dosenSignatureDataUri: isFinalizedByKaprodi
          ? effectiveDetail.dosenSignatureDataUri ?? null
          : useDigitalSignature
          ? dosenSignatureDataUri ?? effectiveDetail.dosenSignatureDataUri ?? null
          : null,
        kaprodiSignatureDataUri: effectiveDetail.kaprodiSignatureDataUri ?? null,
        batasWaktuBimbingan:
          effectiveDetail.batasWaktuBimbingan ||
          advisee.kartuBimbinganPeriod?.tanggalSelesai ||
          getKpDocumentSettings().batasWaktuBimbingan ||
          null,
      }
    : null;

  const rubricSummaryItems = effectiveDetail
    ? effectiveDetail.curriculum === '2019'
      ? [
          {
            label: `Bimbingan & Tata Tulis (${pctLabel(
              KP_GRADING_WEIGHTS['2019'][effectiveDetail.trackType || 'NON_REKOGNISI']
                .bimbinganTataTulis,
            )})`,
            value: effectiveDetail.rubric.bimbinganTataTulis ?? '-',
          },
          {
            label: `Presentasi Hasil KP (${pctLabel(
              KP_GRADING_WEIGHTS['2019'][effectiveDetail.trackType || 'NON_REKOGNISI']
                .presentasiHasil,
            )})`,
            value: effectiveDetail.rubric.presentasiHasil ?? '-',
          },
        ]
      : [
          {
            label: `Komunikasi (${pctLabel(
              KP_GRADING_WEIGHTS['2024'][effectiveDetail.trackType || 'NON_REKOGNISI']
                .komunikasi,
            )})`,
            value: effectiveDetail.rubric.komunikasi ?? '-',
          },
          {
            label: `Problem Solving (${pctLabel(
              KP_GRADING_WEIGHTS['2024'][effectiveDetail.trackType || 'NON_REKOGNISI']
                .problemSolving,
            )})`,
            value: effectiveDetail.rubric.problemSolving ?? '-',
          },
          {
            label: `Adaptasi (${pctLabel(
              KP_GRADING_WEIGHTS['2024'][effectiveDetail.trackType || 'NON_REKOGNISI']
                .adaptasi,
            )})`,
            value: effectiveDetail.rubric.adaptasi ?? '-',
          },
          {
            label: `Berfikir Kritis (${pctLabel(
              KP_GRADING_WEIGHTS['2024'][effectiveDetail.trackType || 'NON_REKOGNISI']
                .berfikirKritis,
            )})`,
            value: effectiveDetail.rubric.berfikirKritis ?? '-',
          },
          {
            label: `Kerjasama Tim (${pctLabel(
              KP_GRADING_WEIGHTS['2024'][effectiveDetail.trackType || 'NON_REKOGNISI']
                .kerjasamaTim,
            )})`,
            value: effectiveDetail.rubric.kerjasamaTim ?? '-',
          },
          {
            label: `Kreativitas (${pctLabel(
              KP_GRADING_WEIGHTS['2024'][effectiveDetail.trackType || 'NON_REKOGNISI']
                .kreativitas,
            )})`,
            value: effectiveDetail.rubric.kreativitas ?? '-',
          },
        ]
    : [];

  return (
    <div className="space-y-4">
      <DsSectionCard className="p-5 sm:p-6 border border-slate-200 bg-white space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-[#0038BC] leading-tight">
              Penilaian KP — {advisee.name}
            </h2>
            <p className="text-xs text-slate-500 font-mono tabular-nums mt-1">
              NIM: {advisee.nim} • {resolveKpTrackLabel(advisee.trackType)}
            </p>
          </div>
          {effectiveDetail ? (
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-700 tabular-nums">
              {effectiveDetail.score} ({effectiveDetail.gradeLetter})
            </span>
          ) : advisee.canGrade ? (
            <Badge s="APPROVED" />
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FDF5EC] border border-[#EF8F00]/30 px-3 py-1 text-xs font-semibold text-[#EF8F00]">
              <Lock className="w-3.5 h-3.5" />
              Belum Siap
            </span>
          )}
        </div>

        <section className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] border-b border-slate-200 pb-2">
            Data Mahasiswa &amp; Instansi
          </h3>
          <div>
            <InfoRow label="NIM" value={advisee.nim} mono />
            <InfoRow label="Nama" value={advisee.name} />
            <InfoRow label="Instansi" value={advisee.autoData.instansi} />
            <InfoRow label="Topik KP" value={advisee.autoData.topik} />
            <InfoRow label="Pembimbing Lapangan" value={advisee.autoData.pembimbingLapangan} />
          </div>
        </section>

        <section className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] border-b border-slate-200 pb-2">
            Soft File Laporan KP
          </h3>
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <button
              type="button"
              disabled={!reportFile.fileName && !reportFile.docId}
              onClick={() =>
                void handleOpenReport(
                  reportFile.label,
                  reportFile.fileName,
                  reportFile.docId,
                )
              }
              className={`w-full text-left px-4 py-3 flex items-center gap-3 transition ${
                reportFile.fileName || reportFile.docId
                  ? 'hover:bg-[#eef2fa]/55 cursor-pointer'
                  : 'opacity-65 cursor-not-allowed bg-slate-50/50'
              }`}
            >
              <FileCheck2 className="w-4 h-4 text-[#EF8F00] shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-xs text-slate-500 font-medium">{reportFile.label}</p>
                <p
                  className={`text-xs sm:text-sm font-bold truncate ${
                    reportFile.fileName || reportFile.docId
                      ? 'text-[#0038BC]'
                      : 'text-slate-400'
                  }`}
                >
                  {reportFile.fileName || 'Belum tersedia'}
                </p>
              </div>
            </button>
          </div>
        </section>

        {!advisee.canGrade ? (
          <Alert t="info">
            {advisee.gradeLockReason || 'Menunggu penyelesaian Tahap 1 & 2 di-ACC Staf.'}
          </Alert>
        ) : showPreviewOnly && effectiveDetail ? (
          <section className="space-y-4 border-t border-slate-200 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC]">
                  Hasil Penilaian — {effectiveDetail.jalurKp} • Kurikulum {effectiveDetail.curriculum}
                </h3>
              </div>
              <div className="text-right tabular-nums">
                <span className="text-2xl font-extrabold text-[#0038BC]">
                  {effectiveDetail.score}
                </span>
                <span className="ml-2 rounded-xl bg-[#0038BC] px-2.5 py-0.5 text-xs font-bold text-white">
                  {effectiveDetail.gradeLetter}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
              {rubricSummaryItems.map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 flex items-center justify-between gap-2"
                >
                  <span className="text-slate-600">{item.label}</span>
                  <span className="font-bold text-[#0038BC] tabular-nums">{item.value}</span>
                </div>
              ))}
            </div>

            {effectiveDetail.note && <Alert t="info">Catatan: {effectiveDetail.note}</Alert>}

            {previewPayload && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700">
                    Pratinjau Form Nilai KP
                  </span>
                  {isWaitingKaprodi && (
                    <span className="rounded-full px-2.5 py-0.5 text-[11px] font-bold border bg-amber-50 text-amber-700 border-amber-200">
                      Menunggu TTD Kaprodi
                    </span>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-[#EEEEEE]/50 overflow-hidden">
                  {pdfLoading ? (
                    <div className="flex items-center justify-center gap-2 py-16 text-xs sm:text-sm text-slate-600">
                      <Loader2 className="w-4 h-4 animate-spin text-[#0038BC]" />
                      Memuat pratinjau Form Nilai KP…
                    </div>
                  ) : pdfError ? (
                    <div className="p-4">
                      <Alert t="error">{pdfError}</Alert>
                    </div>
                  ) : pdfUrl ? (
                    <iframe
                      title="Pratinjau Form Nilai KP"
                      src={pdfUrl}
                      className="w-full h-96 bg-white"
                    />
                  ) : (
                    <div className="p-4">
                      <Alert t="info">Pratinjau PDF Form Nilai KP belum tersedia.</Alert>
                    </div>
                  )}
                </div>

                {!isFinalizedByKaprodi && (
                  <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-semibold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={useDigitalSignature}
                      onChange={(e) => setUseDigitalSignature(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#0038BC] focus:ring-[#0038BC]"
                    />
                    <span>
                      TTD Digital{' '}
                      {dosenSignatureDataUri
                        ? '(Sematkan tanda tangan PNG dosen)'
                        : '(Belum ada TTD PNG di Pengaturan Dosen)'}
                    </span>
                  </label>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
              {!isFinalizedByKaprodi ? (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className={dosenBtnCls.danger}
                >
                  <Trash2 className="w-4 h-4" />
                  Hapus
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="w-4 h-4" />
                  Nilai telah ditandatangani Kaprodi
                </span>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!pdfUrl}
                  onClick={() => {
                    if (!pdfUrl) return;
                    const a = document.createElement('a');
                    a.href = pdfUrl;
                    a.download = `Form_Nilai_KP_${advisee.nim}.pdf`;
                    a.click();
                  }}
                  className={`${actionOutlineCls} disabled:opacity-50`}
                >
                  <Printer className="w-4 h-4 text-[#EF8F00]" />
                  Unduh PDF
                </button>
                {!isFinalizedByKaprodi && (
                  <button
                    type="button"
                    onClick={() => {
                      syncFormFromDetail(effectiveDetail);
                      setIsEditing(true);
                    }}
                    className={actionOutlineCls}
                  >
                    <Pencil className="w-4 h-4 text-[#0038BC]" />
                    Edit
                  </button>
                )}
              </div>
            </div>
          </section>
        ) : (
          <form
            onSubmit={(e) => void handleSave(e)}
            className="space-y-4 border-t border-slate-200 pt-5 text-sm"
          >
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC]">
              {effectiveDetail ? 'Edit Nilai' : 'Form Penilaian'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Kurikulum
                </label>
                <select
                  value={curriculum}
                  onChange={(e) => setCurriculum(e.target.value as KpCurriculum)}
                  className={fieldCls}
                >
                  <option value="2024">Kurikulum 2024</option>
                  <option value="2019">Kurikulum 2019</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Jalur KP
                </label>
                <select
                  value={activeTrackType}
                  onChange={(e) => setTrackOverride(e.target.value as KpTrackType)}
                  className={fieldCls}
                >
                  <option value="NON_REKOGNISI">Magang (Non-Rekognisi)</option>
                  <option value="REKOGNISI">Magang Rekognisi</option>
                </select>
              </div>
            </div>

            {curriculum === '2019' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Bimbingan &amp; Tata Tulis (
                    {pctLabel(KP_GRADING_WEIGHTS['2019'][activeTrackType].bimbinganTataTulis)})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={bimbinganTataTulis}
                    onChange={(e) => setBimbinganTataTulis(e.target.value)}
                    className={dosenInputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Presentasi Hasil KP (
                    {pctLabel(KP_GRADING_WEIGHTS['2019'][activeTrackType].presentasiHasil)})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={presentasiHasil}
                    onChange={(e) => setPresentasiHasil(e.target.value)}
                    className={dosenInputCls}
                  />
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Komunikasi (
                    {pctLabel(KP_GRADING_WEIGHTS['2024'][activeTrackType].komunikasi)})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={komunikasi}
                    onChange={(e) => setKomunikasi(e.target.value)}
                    className={dosenInputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Problem Solving (
                    {pctLabel(KP_GRADING_WEIGHTS['2024'][activeTrackType].problemSolving)})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={problemSolving}
                    onChange={(e) => setProblemSolving(e.target.value)}
                    className={dosenInputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Adaptasi ({pctLabel(KP_GRADING_WEIGHTS['2024'][activeTrackType].adaptasi)})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={adaptasi}
                    onChange={(e) => setAdaptasi(e.target.value)}
                    className={dosenInputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Berfikir Kritis (
                    {pctLabel(KP_GRADING_WEIGHTS['2024'][activeTrackType].berfikirKritis)})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={berfikirKritis}
                    onChange={(e) => setBerfikirKritis(e.target.value)}
                    className={dosenInputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Kerjasama Tim (
                    {pctLabel(KP_GRADING_WEIGHTS['2024'][activeTrackType].kerjasamaTim)})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={kerjasamaTim}
                    onChange={(e) => setKerjasamaTim(e.target.value)}
                    className={dosenInputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Kreativitas (
                    {pctLabel(KP_GRADING_WEIGHTS['2024'][activeTrackType].kreativitas)})
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={kreativitas}
                    onChange={(e) => setKreativitas(e.target.value)}
                    className={dosenInputCls}
                  />
                </div>
              </div>
            )}

            <div className="rounded-xl border border-[#0038BC]/20 bg-[#eef2fa]/60 px-4 py-3 flex items-center justify-between text-xs font-bold text-[#0038BC] tabular-nums">
              <span>Nilai Akhir</span>
              <span className="text-base">
                {calculatedScore} ({calculatedLetter})
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Catatan (Opsional)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Catatan penilaian..."
                className={dosenInputCls}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              {isEditing && effectiveDetail && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    syncFormFromDetail(effectiveDetail);
                    setIsEditing(false);
                  }}
                  className={actionOutlineCls}
                >
                  Batal
                </button>
              )}
              <button type="submit" disabled={saving} className={dosenBtnCls.save}>
                <Save className="w-4 h-4" />
                {saving ? 'Menyimpan…' : 'Simpan'}
              </button>
            </div>
          </form>
        )}
      </DsSectionCard>

      {reportPreview && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => {
            URL.revokeObjectURL(reportPreview.url);
            setReportPreview(null);
          }}
        >
          <div
            className="w-full max-w-4xl rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-200">
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#0038BC] truncate">
                  {reportPreview.label}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  {reportPreview.fileName}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={reportPreview.url}
                  download={reportPreview.fileName}
                  className={actionOutlineCls}
                >
                  <Download className="w-3.5 h-3.5 text-[#EF8F00]" />
                  Unduh
                </a>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(reportPreview.url);
                    setReportPreview(null);
                  }}
                  className={actionOutlineCls}
                >
                  Tutup
                </button>
              </div>
            </div>
            <iframe
              src={reportPreview.url}
              title={reportPreview.fileName}
              className="w-full h-[72vh] bg-slate-50"
            />
          </div>
        </div>
      )}

      <DosenConfirmPopup
        open={confirmDeleteOpen}
        title="Hapus Nilai KP?"
        message={`Nilai KP untuk ${advisee.name} (${advisee.nim}) akan dihapus.`}
        loading={deleting}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => void handleConfirmDelete()}
      />

      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
