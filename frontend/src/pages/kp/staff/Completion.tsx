import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileCheck2,
  Printer,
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
  staffInputCls,
  useSnapshot,
  type StaffPreviewTarget,
} from './shared';

type StageFilter = 'ALL' | 'STAGE_1' | 'WAITING_STAGE_2' | 'STAGE_2' | 'HISTORY';

const STAGE_1_FIELDS = [
  { key: 'laporanFile', label: 'Softfile Laporan KP' },
  { key: 'kartuBimbinganBolakBalik', label: 'Scan Kartu Bimbingan (Bolak-Balik)' },
  { key: 'kuesionerPembimbingLapangan', label: 'Kuesioner Pembimbing Lapangan' },
] as const;

const STAGE_2_FIELDS = [
  { key: 'suratTandaTerimaPerpus', label: 'Surat Tanda Terima Perpustakaan' },
  { key: 'fileScanPerpus', label: 'Softfile Laporan KP (Upload Perpustakaan)' },
] as const;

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
      waiting2: allWithStage.filter((x) => x.stage === 'WAITING_STAGE_2').length,
      stage2: allWithStage.filter((x) => x.stage === 'STAGE_2_PENDING').length,
      history: allWithStage.filter(
        (x) =>
          x.stage === 'STAGE_1_REJECTED' ||
          x.stage === 'STAGE_2_REJECTED' ||
          x.stage === 'COMPLETED',
      ).length,
    }),
    [allWithStage],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allWithStage.filter(({ student, stage }) => {
      if (statusFilter === 'STAGE_1' && stage !== 'STAGE_1_PENDING') return false;
      if (statusFilter === 'WAITING_STAGE_2' && stage !== 'WAITING_STAGE_2') return false;
      if (statusFilter === 'STAGE_2' && stage !== 'STAGE_2_PENDING') return false;
      if (
        statusFilter === 'HISTORY' &&
        stage !== 'STAGE_1_REJECTED' &&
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

  if (loading) {
    return <StaffLoadingCard text="Memuat data penyelesaian…" />;
  }

  if (error || !data) {
    return <LoadError message={error || 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  return (
    <DsSectionCard className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-orange-50 text-[#e07016] p-2.5">
            <FileCheck2 className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-bold text-lg text-[#1d399c]">
              Verifikasi Penyelesaian KP (2 Tahap)
            </h2>
            <p className="text-xs text-slate-500">
              Pilih mahasiswa dan klik Detail untuk memverifikasi berkas Tahap 1, Tahap 2, serta melihat formulir nilai KP.
            </p>
          </div>
        </div>
        <span className="text-xs font-bold text-[#1d399c]">
          Menunggu Verifikasi: {counts.stage1 + counts.stage2} • Total: {counts.all}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-8 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari NIM, nama mahasiswa, instansi, topik, atau dosen pembimbing..."
            className={`${staffInputCls} pl-9`}
          />
        </div>

        <div className="sm:col-span-4">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StageFilter)}
            className={staffInputCls}
          >
            <option value="ALL">Semua Aktif ({counts.all})</option>
            <option value="STAGE_1">Validasi Tahap 1 ({counts.stage1})</option>
            <option value="WAITING_STAGE_2">Menunggu Tahap 2 ({counts.waiting2})</option>
            <option value="STAGE_2">Validasi Tahap 2 ({counts.stage2})</option>
            <option value="HISTORY">Riwayat &amp; Nilai ({counts.history})</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <Alert>Tidak ada pengajuan penyelesaian yang cocok dengan filter atau pencarian.</Alert>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[#1d399c]">
                <th className="py-3 px-3 font-bold">Mahasiswa</th>
                <th className="py-3 px-3 font-bold">Instansi &amp; Topik</th>
                <th className="py-3 px-3 font-bold">Tahap Penyelesaian</th>
                <th className="py-3 px-3 font-bold">Status</th>
                <th className="py-3 px-3 font-bold">Nilai KP</th>
                <th className="py-3 px-3 font-bold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {filtered.map(({ student: s, stage }) => {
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
                    className={`transition-colors ${
                      isHighlighted
                        ? 'bg-blue-50/80'
                        : 'hover:bg-blue-50/60'
                    }`}
                  >
                    <td className="py-3 px-3">
                      <button
                        type="button"
                        onClick={() =>
                          nav(`/app/penyelesaian-kp/${encodeURIComponent(s.nim)}`)
                        }
                        className="font-bold text-slate-900 hover:text-[#1d399c] hover:underline text-left cursor-pointer"
                      >
                        {s.name}
                      </button>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span className="font-mono text-[11px] text-slate-500">{s.nim}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            isRekognisi
                              ? 'bg-orange-100 text-[#c66010]'
                              : 'bg-blue-100 text-[#1d399c]'
                          }`}
                        >
                          {isRekognisi ? 'Rekognisi' : 'Non-Rekognisi'}
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-3 max-w-xs">
                      <p className="font-semibold text-slate-800">{s.company || '-'}</p>
                      <p className="text-slate-500 truncate">{s.regData?.judul || '-'}</p>
                    </td>

                    <td className="py-3 px-3 font-medium text-[#1d399c]">
                      {COMPLETION_STAGE_LABELS[stage]}
                    </td>

                    <td className="py-3 px-3">
                      <Badge s={badgeStatus} />
                    </td>

                    <td className="py-3 px-3 font-bold text-[#1d399c]">{gradeLabel}</td>

                    <td className="py-3 px-3 text-right">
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
  );
}

export function CompletionDetailPage() {
  const nav = useNavigate();
  const { nim } = useParams();
  const decodedNim = nim ? decodeURIComponent(nim) : '';

  const { data, loading, error, reload } = useSnapshot();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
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
      <div className="space-y-4">
        <DsSectionCard className="p-4 sm:p-5 flex items-center gap-3">
          <button
            type="button"
            onClick={() => nav('/app/penyelesaian-kp')}
            className={staffBtnCls.outlineBlueSm}
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali
          </button>
          <h2 className="font-bold text-base sm:text-lg text-[#1d399c]">
            Detail Penyelesaian KP
          </h2>
        </DsSectionCard>
        <Alert t="error">Data mahasiswa penyelesaian KP tidak ditemukan.</Alert>
      </div>
    );
  }

  const stage = getCompletionStage(student);
  const badgeStatus =
    stage === 'COMPLETED'
      ? 'COMPLETED'
      : student.c2Status || student.c1Status || 'PENDING';
  const isRekognisi = isRekognisiKpStudent(student);
  const dosen = student.assignedDosen || student.regData?.dosen || '-';
  const gradeDoc = resolveKpGradeDocument(student);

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
    setPreview(
      await resolveStaffFilePreview(key, label, fileName, sourceData, {
        size: sourceFiles?.[key]?.size,
      }),
    );
  };

  const handleApprove = async () => {
    setBusy(true);
    try {
      const cleanNote = note.trim();
      if (stage === 'STAGE_1_PENDING') {
        await kpStaffApi.approveCompletionStage1(student.nim, cleanNote);
        await reload();
        showSuccess(
          'Tahap 1 Disetujui',
          `Penyelesaian Tahap 1 untuk ${student.name} (${student.nim}) disetujui. Mahasiswa dapat melanjutkan ke Tahap 2.`,
        );
      } else {
        await kpStaffApi.approveCompletionStage2(student.nim, cleanNote);
        await reload();
        showSuccess(
          'Tahap 2 Disetujui',
          `Penyelesaian KP Tahap 2 untuk ${student.name} (${student.nim}) disetujui dan diteruskan ke penilaian dosen pembimbing.`,
        );
      }
      setNote('');
    } catch (err) {
      showError(
        'Gagal Memproses Persetujuan',
        err instanceof Error ? err.message : 'Gagal memproses penyelesaian KP.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    setBusy(true);
    try {
      const cleanNote =
        note.trim() ||
        (stage === 'STAGE_2_PENDING'
          ? 'Berkas penyelesaian Tahap 2 perlu diperbaiki.'
          : 'Berkas penyelesaian Tahap 1 perlu diperbaiki.');

      if (stage === 'STAGE_2_PENDING') {
        await kpStaffApi.rejectCompletionStage2(student.nim, cleanNote);
      } else {
        await kpStaffApi.rejectCompletionStage1(student.nim, cleanNote);
      }
      await reload();
      setNote('');
      showSuccess(
        'Catatan Revisi Dikirim',
        `Catatan revisi penyelesaian untuk ${student.name} (${student.nim}) telah dikirim ke mahasiswa.`,
      );
    } catch (err) {
      showError(
        'Gagal Mengirim Revisi',
        err instanceof Error ? err.message : 'Gagal mengirim revisi penyelesaian.',
      );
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {fields.map(({ key, label }) => {
          const fileName = sourceData?.[key] || sourceFiles?.[key]?.name || '';
          const hasFile = Boolean(fileName);
          return (
            <button
              key={key}
              type="button"
              disabled={!hasFile}
              onClick={() => void handlePreviewDoc(student, stageNum, key, label)}
              className={`rounded-xl border p-3 text-left text-xs transition ${
                hasFile
                  ? 'border-blue-200 bg-white hover:border-blue-500 hover:bg-blue-50/70 active:bg-blue-100/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer'
                  : 'border-slate-200 bg-slate-50 opacity-70 cursor-not-allowed'
              }`}
            >
              <p className="font-bold text-slate-800 truncate">{label}</p>
              <p
                className={`mt-1 font-semibold inline-flex items-center gap-1.5 truncate max-w-full ${
                  hasFile ? 'text-[#1d399c]' : 'text-slate-400'
                }`}
              >
                <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{fileName || 'Belum diunggah'}</span>
              </p>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <DsSectionCard className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => nav('/app/penyelesaian-kp')}
              className={staffBtnCls.outlineBlueSm}
            >
              <ArrowLeft className="w-4 h-4" />
              Kembali
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-bold text-base sm:text-lg text-[#1d399c] truncate">
                  Detail Penyelesaian KP — {student.name} ({student.nim})
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    isRekognisi
                      ? 'bg-orange-100 text-[#c66010]'
                      : 'bg-blue-100 text-[#1d399c]'
                  }`}
                >
                  {isRekognisi ? 'Magang Rekognisi' : 'Magang (Non-Rekognisi)'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {COMPLETION_STAGE_LABELS[stage]} • Instansi: {student.company || '-'}
              </p>
            </div>
          </div>

          <Badge s={badgeStatus} />
        </div>
      </DsSectionCard>

      <DsSectionCard className="p-4 sm:p-5 space-y-2.5">
        <h3 className="font-bold text-sm text-[#1d399c] border-b border-slate-100 pb-2">
          Ringkasan Mahasiswa &amp; Kerja Praktek
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-700">
          <p><b>Nama / NIM:</b> {student.name} ({student.nim})</p>
          <p><b>Dosen Pembimbing:</b> {dosen}</p>
          <p><b>Instansi:</b> {student.company || '-'}</p>
          <p><b>Topik / Judul KP:</b> {student.regData?.judul || '-'}</p>
        </div>
      </DsSectionCard>

      <DsSectionCard className="p-4 sm:p-5 space-y-4">
        <div className="space-y-2">
          <h3 className="font-bold text-sm text-[#1d399c]">
            Berkas Tahap 1 — Laporan, Kartu Bimbingan &amp; Kuesioner
          </h3>
          {renderDocCards(1, STAGE_1_FIELDS)}
          {student.c1Note && (
            <Alert t={student.c1Status === 'REJECTED' ? 'error' : 'info'}>
              Catatan Tahap 1: {student.c1Note}
            </Alert>
          )}
        </div>

        {(stage === 'STAGE_2_PENDING' ||
          stage === 'WAITING_STAGE_2' ||
          stage === 'COMPLETED' ||
          stage === 'STAGE_2_REJECTED') && (
          <div className="space-y-2 border-t border-slate-100 pt-4">
            <h3 className="font-bold text-sm text-[#1d399c]">
              Berkas Tahap 2 — Penyerahan ke Perpustakaan
            </h3>
            {renderDocCards(2, STAGE_2_FIELDS)}
            {student.c2Note && (
              <Alert t={student.c2Status === 'REJECTED' ? 'error' : 'info'}>
                Catatan Tahap 2: {student.c2Note}
              </Alert>
            )}
          </div>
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
              <input
                type="text"
                placeholder="Catatan persetujuan / revisi untuk mahasiswa (opsional)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className={staffInputCls}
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
      {gradeDoc ? (
        <DsSectionCard className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-bold text-sm text-[#1d399c] inline-flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#e07016]" />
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
      ) : (
        stage === 'COMPLETED' && (
          <Alert t="info">
            Penyelesaian KP telah selesai diverifikasi Staff. Menunggu dosen pembimbing ({dosen})
            menginput formulir penilaian KP.
          </Alert>
        )
      )}

      <StaffFileReaderModal preview={preview} onClose={() => setPreview(null)} />
      <GradeDocumentPreviewModal detail={gradePreview} onClose={() => setGradePreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
