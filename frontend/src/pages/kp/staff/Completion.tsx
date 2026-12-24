import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileCheck2,
  Printer,
  RotateCcw,
  Search,
  XCircle,
} from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { Alert, Badge } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import {
  downloadPenilaianPdf,
  getCompletionStage,
  isRekognisiKpStudent,
  kpStaffApi,
  resolveKpGradeDocument,
  type CompletionStage,
  type StoredKpGradePayload,
  type StudentKP,
} from './api';
import {
  COMPLETION_STAGE_LABELS,
  GradeDocumentPreviewModal,
  LoadError,
  StaffFileReaderModal,
  StaffLoadingCard,
  resolveStaffFilePreview,
  staffBtnCls,
  useSnapshot,
  type StaffPreviewTarget,
} from './shared';

type StageFilter = 'ALL' | 'STAGE_1' | 'STAGE_2';

const STAGE_1_FIELDS = [
  { key: 'laporanFile', label: 'Softfile Laporan KP' },
  { key: 'kartuBimbinganBolakBalik', label: 'Scan Kartu Bimbingan (Bolak-Balik)' },
  { key: 'kuesionerPembimbingLapangan', label: 'Kuesioner Pembimbing Lapangan' },
] as const;

const STAGE_2_FIELDS = [
  { key: 'suratTandaTerimaPerpus', label: 'Surat Tanda Terima Perpustakaan' },
  { key: 'fileScanPerpus', label: 'Softfile Laporan KP (Upload Perpustakaan)' },
] as const;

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

export default function Completion() {
  const nav = useNavigate();
  const { data, loading, error, reload } = useSnapshot();
  const [searchParams] = useSearchParams();
  const targetNim = searchParams.get('nim');

  const [statusFilter, setStatusFilter] = useState<StageFilter>('ALL');
  const [query, setQuery] = useState('');
  const [gradePreview, setGradePreview] = useState<StoredKpGradePayload | null>(null);

  const allWithStage = useMemo(() => {
    const order: Record<CompletionStage, number> = {
      STAGE_1_PENDING: 0,
      STAGE_2_PENDING: 1,
      WAITING_STAGE_2: 2,
      STAGE_1_REJECTED: 3,
      STAGE_2_REJECTED: 4,
      COMPLETED: 5,
      NONE: 6,
    };

    return (data?.students ?? [])
      .map((student) => ({ student, stage: getCompletionStage(student) }))
      .filter(({ stage }) => stage !== 'NONE')
      .sort((a, b) => {
        if (targetNim) {
          if (a.student.nim === targetNim && b.student.nim !== targetNim) return -1;
          if (b.student.nim === targetNim && a.student.nim !== targetNim) return 1;
        }
        return order[a.stage] - order[b.stage];
      });
  }, [data?.students, targetNim]);

  const counts = useMemo(
    () => ({
      all: allWithStage.length,
      stage1: allWithStage.filter((x) => x.stage === 'STAGE_1_PENDING').length,
      stage2: allWithStage.filter((x) => x.stage === 'STAGE_2_PENDING').length,
    }),
    [allWithStage],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allWithStage.filter(({ student, stage }) => {
      if (
        statusFilter === 'STAGE_1' &&
        stage !== 'STAGE_1_PENDING' &&
        stage !== 'STAGE_1_REJECTED'
      ) {
        return false;
      }
      if (
        statusFilter === 'STAGE_2' &&
        stage !== 'WAITING_STAGE_2' &&
        stage !== 'STAGE_2_PENDING' &&
        stage !== 'STAGE_2_REJECTED' &&
        stage !== 'COMPLETED'
      ) {
        return false;
      }

      if (!q) return true;
      return [
        student.nim,
        student.name,
        student.company,
        student.assignedDosen,
        student.regData?.judul,
        student.regData?.jalurKp,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [allWithStage, statusFilter, query]);

  const hasActiveFilter = query.trim() !== '' || statusFilter !== 'ALL';

  const resetFilters = () => {
    setQuery('');
    setStatusFilter('ALL');
  };

  if (loading) {
    return <StaffLoadingCard text="Memuat data penyelesaian…" />;
  }

  if (error || !data) {
    return <LoadError message={error || 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  const pendingCount = counts.stage1 + counts.stage2;

  return (
    <div className="space-y-4">
      <DsSectionCard className="p-5 sm:p-6 space-y-5 border border-slate-200 bg-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.12)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <span
              className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
              style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
            >
              <FileCheck2 className="h-5 w-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
            </span>
            <div>
              <h2 className="font-bold text-xl text-[#0038BC] leading-tight">
                Penyelesaian Kerja Praktek
              </h2>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#FDF5EC] border border-[#EF8F00]/30 px-3 py-1 text-xs font-bold text-[#EF8F00] tabular-nums">
              Menunggu: {pendingCount}
            </span>
            <span className="rounded-full bg-[#eef2fa] border border-[#0038BC]/20 px-3 py-1 text-xs font-bold text-[#0038BC] tabular-nums">
              Total: {filtered.length}
            </span>
          </div>
        </div>

        {counts.all > 0 && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-8 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari NIM, nama mahasiswa, instansi, topik, atau dosen pembimbing..."
                  className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
                />
              </div>

              <div className="md:col-span-4">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as StageFilter)}
                  aria-label="Filter status penyelesaian"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
                >
                  <option value="ALL">Semua</option>
                  <option value="STAGE_1">Tahap 1</option>
                  <option value="STAGE_2">Tahap 2</option>
                </select>
              </div>
            </div>

            {hasActiveFilter && (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-600">
                  Menampilkan <b className="text-[#0038BC]">{filtered.length}</b> dari{' '}
                  <b className="text-slate-800">{counts.all}</b> pengajuan
                </span>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#EF8F00]/50 bg-white px-2.5 py-1 font-semibold text-[#EF8F00] hover:bg-[#FDF5EC] transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Filter
                </button>
              </div>
            )}
          </div>
        )}

        {counts.all === 0 ? (
          <Alert>Belum ada pengajuan penyelesaian KP dari mahasiswa.</Alert>
        ) : filtered.length === 0 ? (
          <Alert t="info">Tidak ada pengajuan penyelesaian yang cocok dengan filter.</Alert>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[#0038BC] font-bold">
                  <th className="py-3 px-3 w-12 text-center">No</th>
                  <th className="py-3 px-3">Mahasiswa (Nama/NPM)</th>
                  <th className="py-3 px-3">Instansi &amp; Topik</th>
                  <th className="py-3 px-3">Tahap</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Nilai KP</th>
                  <th className="py-3 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map(({ student: s, stage }, idx) => {
                  const badgeStatus =
                    stage === 'COMPLETED'
                      ? 'COMPLETED'
                      : s.c2Status || s.c1Status || 'PENDING';
                  const isRekognisi = isRekognisiKpStudent(s);
                  const isHighlighted = targetNim === s.nim;
                  const gradeDoc = resolveKpGradeDocument(s);
                  const gradeLabel = gradeDoc
                    ? `${gradeDoc.gradeLetter} (${gradeDoc.score})`
                    : stage === 'COMPLETED'
                    ? 'Menunggu nilai'
                    : '-';

                  return (
                    <tr
                      key={s.nim}
                      className={`transition-colors align-middle ${
                        isHighlighted ? 'bg-[#eef2fa]/70' : 'hover:bg-[#eef2fa]/35'
                      }`}
                    >
                      <td className="py-3.5 px-3 text-center font-semibold text-slate-400 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3.5 px-3">
                        <button
                          type="button"
                          onClick={() =>
                            nav(`/app/penyelesaian-kp/${encodeURIComponent(s.nim)}`)
                          }
                          className="font-bold text-slate-900 hover:text-[#0038BC] hover:underline text-left cursor-pointer block leading-snug"
                        >
                          {s.name}
                        </button>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span className="font-mono text-xs text-slate-500">{s.nim}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              isRekognisi
                                ? 'bg-[#FDF5EC] text-[#EF8F00] border border-[#EF8F00]/30'
                                : 'bg-[#eef2fa] text-[#0038BC] border border-[#0038BC]/20'
                            }`}
                          >
                            {isRekognisi ? 'Rekognisi' : 'Non-Rekognisi'}
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-3 max-w-xs">
                        <p className="font-medium text-slate-800 line-clamp-1">
                          {s.company || '-'}
                        </p>
                        <p className="text-xs text-slate-500 truncate">{s.regData?.judul || '-'}</p>
                      </td>

                      <td className="py-3.5 px-3 font-medium text-[#0038BC] text-xs">
                        {COMPLETION_STAGE_LABELS[stage]}
                      </td>

                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <Badge s={badgeStatus} />
                      </td>

                      <td className="py-3.5 px-3 font-bold text-[#0038BC] whitespace-nowrap">
                        {gradeLabel}
                      </td>

                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {gradeDoc && (
                            <>
                              <button
                                type="button"
                                onClick={() => setGradePreview(gradeDoc)}
                                className={staffBtnCls.outlineBlueSm}
                                title="Pratinjau Formulir Penilaian KP"
                              >
                                Form Nilai
                              </button>
                              <button
                                type="button"
                                onClick={() => downloadPenilaianPdf(gradeDoc)}
                                className={staffBtnCls.iconBlue}
                                title="Unduh Formulir Nilai PDF"
                                aria-label={`Unduh Formulir Nilai ${s.name}`}
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              nav(`/app/penyelesaian-kp/${encodeURIComponent(s.nim)}`)
                            }
                            className={staffBtnCls.outlineBlueSm}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Detail
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <GradeDocumentPreviewModal detail={gradePreview} onClose={() => setGradePreview(null)} />
      </DsSectionCard>
    </div>
  );
}

export function CompletionDetailPage() {
  const { nim } = useParams();
  const decodedNim = nim ? decodeURIComponent(nim) : '';

  const { data, loading, error, reload } = useSnapshot();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; msg: string } | null>(null);
  const [preview, setPreview] = useState<StaffPreviewTarget | null>(null);
  const [gradePreview, setGradePreview] = useState<StoredKpGradePayload | null>(null);

  if (loading) {
    return <StaffLoadingCard text="Memuat detail penyelesaian mahasiswa…" />;
  }

  if (error || !data) {
    return <LoadError message={error || 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  const student = data.students.find((s) => s.nim === decodedNim) || null;
  if (!student) {
    return (
      <DsSectionCard className="p-5 sm:p-6 space-y-4 border border-slate-200 bg-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.12)]">
        <Alert t="error">Data mahasiswa penyelesaian KP tidak ditemukan.</Alert>
      </DsSectionCard>
    );
  }

  const stage = getCompletionStage(student);
  const badgeStatus =
    stage === 'COMPLETED'
      ? 'COMPLETED'
      : student.c2Status || student.c1Status || 'PENDING';
  const isRekognisi = isRekognisiKpStudent(student);
  const dosen = student.assignedDosen || student.regData?.dosen || '-';
  const isCompletionFullyApproved =
    student.c1Status === 'APPROVED' &&
    (student.c2Status === 'APPROVED' ||
      student.c2Status === 'COMPLETED' ||
      student.regStatus === 'COMPLETED');
  const hasFinalGrade =
    Boolean(student.grade) &&
    (!student.grade?.status || student.grade.status === 'FINAL');
  const gradeDoc =
    isCompletionFullyApproved && hasFinalGrade
      ? resolveKpGradeDocument(student)
      : null;

  const handlePreviewDoc = async (
    targetStudent: StudentKP,
    stageNum: 1 | 2,
    key: string,
    label: string,
  ) => {
    const sourceData = stageNum === 1 ? targetStudent.c1Data : targetStudent.c2Data;
    const sourceFiles = stageNum === 1 ? targetStudent.c1Files : targetStudent.c2Files;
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
        const msg =
          err instanceof Error ? err.message : `Berkas "${label}" gagal dimuat dari server.`;
        setFeedback({ type: 'error', msg });
        showError('Pratinjau Gagal', msg);
        return;
      }
    }

    const localPreview = await resolveStaffFilePreview(key, label, fileName, sourceData, {
      size: sourceFiles?.[key]?.size,
    });
    if (localPreview) {
      setPreview(localPreview);
    } else {
      const msg = `Berkas "${label}" belum tersedia di server.`;
      setFeedback({ type: 'error', msg });
      showError('Pratinjau Gagal', msg);
    }
  };

  const handleApprove = async () => {
    setFeedback(null);
    setBusy(true);
    try {
      const cleanNote = note.trim();
      if (stage === 'STAGE_1_PENDING') {
        await kpStaffApi.approveCompletionStage1(
          student.nim,
          cleanNote,
          student.c1Data?.c1Id,
        );
        await reload();
        const msg = `Penyelesaian Tahap 1 untuk ${student.name} (${student.nim}) disetujui. Mahasiswa dapat melanjutkan ke Tahap 2.`;
        setFeedback({ type: 'ok', msg });
        showSuccess('Tahap 1 Disetujui', msg);
      } else {
        await kpStaffApi.approveCompletionStage2(
          student.nim,
          cleanNote,
          student.c2Data?.c2Id,
        );
        await reload();
        const msg = `Penyelesaian KP Tahap 2 untuk ${student.name} (${student.nim}) disetujui dan diteruskan ke penilaian dosen pembimbing.`;
        setFeedback({ type: 'ok', msg });
        showSuccess('Tahap 2 Disetujui', msg);
      }
      setNote('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memproses penyelesaian KP.';
      setFeedback({ type: 'error', msg });
      showError('Gagal Memproses Persetujuan', msg);
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    setFeedback(null);
    setBusy(true);
    try {
      const cleanNote =
        note.trim() ||
        (stage === 'STAGE_2_PENDING'
          ? 'Berkas penyelesaian Tahap 2 perlu diperbaiki.'
          : 'Berkas penyelesaian Tahap 1 perlu diperbaiki.');

      if (stage === 'STAGE_2_PENDING') {
        await kpStaffApi.rejectCompletionStage2(
          student.nim,
          cleanNote,
          student.c2Data?.c2Id,
        );
      } else {
        await kpStaffApi.rejectCompletionStage1(
          student.nim,
          cleanNote,
          student.c1Data?.c1Id,
        );
      }
      await reload();
      setNote('');
      const msg = `Catatan revisi penyelesaian untuk ${student.name} (${student.nim}) telah dikirim ke mahasiswa.`;
      setFeedback({ type: 'ok', msg });
      showSuccess('Catatan Revisi Dikirim', msg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengirim revisi penyelesaian.';
      setFeedback({ type: 'error', msg });
      showError('Gagal Mengirim Revisi', msg);
    } finally {
      setBusy(false);
    }
  };

  const renderDocCards = (
    stageNum: 1 | 2,
    fields: ReadonlyArray<{ key: string; label: string }>,
  ) => {
    const sourceData = stageNum === 1 ? student.c1Data : student.c2Data;
    const sourceFiles = stageNum === 1 ? student.c1Files : student.c2Files;

    return (
      <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100 overflow-hidden">
        {fields.map(({ key, label }) => {
          const fileName = sourceData?.[key] || sourceFiles?.[key]?.name || '';
          const hasFile = Boolean(fileName);
          return (
            <button
              key={key}
              type="button"
              disabled={!hasFile}
              onClick={() => void handlePreviewDoc(student, stageNum, key, label)}
              className={`w-full text-left px-4 py-3.5 flex items-start gap-3 transition ${
                hasFile
                  ? 'hover:bg-[#eef2fa]/55 cursor-pointer'
                  : 'opacity-65 cursor-not-allowed bg-slate-50/50'
              }`}
            >
              <FileCheck2 className="w-4 h-4 text-[#EF8F00] shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <p className="text-xs text-slate-500 font-medium">{label}</p>
                <p
                  className={`text-xs sm:text-sm font-bold truncate mt-0.5 ${
                    hasFile ? 'text-[#0038BC]' : 'text-slate-400'
                  }`}
                >
                  {fileName || 'Belum diunggah'}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {feedback && <Alert t={feedback.type}>{feedback.msg}</Alert>}

      <DsSectionCard className="p-5 sm:p-6 border border-slate-200 bg-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.12)] space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg sm:text-xl font-bold text-[#0038BC] leading-tight">
                Detail Penyelesaian KP — {student.name}
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  isRekognisi
                    ? 'bg-[#FDF5EC] text-[#EF8F00] border border-[#EF8F00]/30'
                    : 'bg-[#eef2fa] text-[#0038BC] border border-[#0038BC]/20'
                }`}
              >
                {isRekognisi ? 'Magang Rekognisi' : 'Magang (Non-Rekognisi)'}
              </span>
            </div>
            <p className="text-xs text-slate-500 font-mono tabular-nums mt-1">
              NPM: {student.nim} • {COMPLETION_STAGE_LABELS[stage]}
            </p>
          </div>
          <Badge s={badgeStatus} />
        </div>

        <section className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] border-b border-slate-200 pb-2">
            Ringkasan Mahasiswa &amp; Kerja Praktek
          </h3>
          <div>
            <InfoRow label="NIM / NPM" value={student.nim} mono />
            <InfoRow label="Nama Lengkap" value={student.name} />
            <InfoRow label="Dosen Pembimbing" value={dosen} />
            <InfoRow label="Instansi" value={student.company || '-'} />
            <InfoRow label="Topik / Judul KP" value={student.regData?.judul || '-'} />
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC]">
              Berkas Tahap 1 — Laporan, Kartu Bimbingan &amp; Kuesioner
            </h3>
          </div>
          {renderDocCards(1, STAGE_1_FIELDS)}
          {student.c1Note && (
            <Alert t={student.c1Status === 'REJECTED' ? 'error' : 'info'}>
              Catatan Tahap 1: {student.c1Note}
            </Alert>
          )}
        </section>

        {(stage === 'STAGE_2_PENDING' ||
          stage === 'WAITING_STAGE_2' ||
          stage === 'COMPLETED' ||
          stage === 'STAGE_2_REJECTED') && (
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC]">
                Berkas Tahap 2 — Penyerahan ke Perpustakaan
              </h3>
            </div>
            {renderDocCards(2, STAGE_2_FIELDS)}
            {student.c2Note && (
              <Alert t={student.c2Status === 'REJECTED' ? 'error' : 'info'}>
                Catatan Tahap 2: {student.c2Note}
              </Alert>
            )}
          </section>
        )}

        {stage === 'STAGE_2_PENDING' && (
          <Alert t="info">
            <span className="inline-flex items-center gap-1.5 text-xs">
              <Award className="h-4 w-4 shrink-0" />
              Setelah Tahap 2 disetujui, status mahasiswa otomatis diteruskan ke{' '}
              <b>Penilaian Dosen Pembimbing ({dosen})</b> sesuai bobot jalur{' '}
              <b>{isRekognisi ? 'Magang Rekognisi' : 'Non-Rekognisi'}</b> (Kurikulum 2024 / 2019).
            </span>
          </Alert>
        )}

        {stage === 'WAITING_STAGE_2' ? (
          <Alert t="info">
            <span className="inline-flex items-center gap-1.5 text-xs">
              <Clock className="h-4 w-4 shrink-0" />
              Tahap 1 sudah disetujui. Menunggu mahasiswa mengunggah berkas Tahap 2 dari perpustakaan.
            </span>
          </Alert>
        ) : (
          (stage === 'STAGE_1_PENDING' || stage === 'STAGE_2_PENDING') && (
            <div className="space-y-3 border-t border-slate-200 pt-4">
              <label className="text-xs font-bold text-[#0038BC] block">
                Catatan Verifikasi Penyelesaian
              </label>
              <input
                type="text"
                placeholder="Catatan persetujuan / revisi untuk mahasiswa (opsional)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
              />

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleReject()}
                  className={staffBtnCls.danger}
                >
                  <XCircle className="h-4 w-4" />
                  {stage === 'STAGE_2_PENDING' ? 'Revisi Tahap 2' : 'Revisi Tahap 1'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleApprove()}
                  className={staffBtnCls.save}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {busy
                    ? 'Memproses…'
                    : stage === 'STAGE_2_PENDING'
                    ? 'Setujui Tahap 2 & Teruskan ke Dosen'
                    : 'Setujui Tahap 1'}
                </button>
              </div>
            </div>
          )
        )}
      </DsSectionCard>

      {/* Formulir & Nilai KP dari Dosen Pembimbing */}
      {gradeDoc && (
        <DsSectionCard className="p-5 sm:p-6 border border-slate-200 bg-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.12)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h3 className="font-bold text-sm text-[#0038BC] inline-flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#EF8F00]" />
                Formulir &amp; Nilai KP dari Dosen Pembimbing
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {gradeDoc.jalurKp} • Kurikulum {gradeDoc.curriculum} • Penilai:{' '}
                {gradeDoc.gradedBy || dosen}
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

          <div className="rounded-xl border border-[#0038BC]/20 bg-[#eef2fa]/60 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-slate-600">Nilai Akhir Kerja Praktek</p>
              {gradeDoc.gradedAt && (
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Diinput: {new Date(gradeDoc.gradedAt).toLocaleString('id-ID')}
                </p>
              )}
            </div>
            <div>
              <span className="text-2xl font-extrabold text-[#0038BC]">{gradeDoc.score}</span>
              <span className="ml-2 rounded-lg bg-[#0038BC] px-2.5 py-1 text-xs font-bold text-white">
                {gradeDoc.gradeLetter}
              </span>
            </div>
          </div>
        </DsSectionCard>
      )}

      <StaffFileReaderModal preview={preview} onClose={() => setPreview(null)} />
      <GradeDocumentPreviewModal detail={gradePreview} onClose={() => setGradePreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
