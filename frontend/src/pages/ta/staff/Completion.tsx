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
  Search,
  XCircle,
} from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { Alert, Badge } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import { TaGradePreviewModal } from '../TaFormPreviewModal';
import { downloadTaPenilaianPdf, type TaGradeDocData } from '../taDocumentsPdf';
import {
  getTaCompletionStage,
  resolveTaGradeDocument,
  taStaffApi,
  type StudentTA,
  type TaCompletionStage,
} from './api';
import {
  COMPLETION_STAGE_LABELS,
  LoadError,
  StaffFileReaderModal,
  StaffLoadingCard,
  fmtDate,
  fmtSize,
  resolveStaffFilePreview,
  staffBtnCls,
  staffInputCls,
  taStaffPath,
  useSnapshot,
  type StaffPreviewTarget,
} from './shared';

type StageFilter = 'ALL' | 'STAGE_1' | 'WAITING_STAGE_2' | 'STAGE_2' | 'HISTORY';

const STAGE_1_FIELDS = [
  { key: 'laporanFinal', label: 'Softfile Laporan Final TA' },
  { key: 'lembarPengesahan', label: 'Lembar Pengesahan' },
  { key: 'beritaAcara', label: 'Berita Acara Sidang TA' },
] as const;

const STAGE_2_FIELDS = [
  { key: 'suratTandaTerimaPerpus', label: 'Surat Tanda Terima Perpustakaan' },
  { key: 'fileScanPerpus', label: 'Softfile Laporan TA (Upload Perpustakaan)' },
] as const;

export default function Completion() {
  const nav = useNavigate();
  const { data, loading, error, reload } = useSnapshot();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();
  const [searchParams] = useSearchParams();
  const targetNim = searchParams.get('nim');

  const [statusFilter, setStatusFilter] = useState<StageFilter>('ALL');
  const [query, setQuery] = useState('');
  const [gradePreview, setGradePreview] = useState<TaGradeDocData | null>(null);

  const allWithStage = useMemo(() => {
    const order: Record<TaCompletionStage, number> = {
      STAGE_1_PENDING: 0,
      STAGE_2_PENDING: 1,
      WAITING_STAGE_2: 2,
      STAGE_1_REJECTED: 3,
      STAGE_2_REJECTED: 4,
      COMPLETED: 5,
      NONE: 6,
    };

    return (data?.students ?? [])
      .map((student) => ({ student, stage: getTaCompletionStage(student) }))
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
      return [student.nim, student.name, student.title, student.mainSupervisor?.name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [allWithStage, query, statusFilter]);

  if (loading) {
    return <StaffLoadingCard text="Memuat data penyelesaian TA…" />;
  }

  if (error || !data) {
    return <LoadError message={error || 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  const filterTabs: Array<{ id: StageFilter; label: string; count: number }> = [
    { id: 'ALL', label: 'Semua', count: counts.all },
    { id: 'STAGE_1', label: 'Tahap 1 Menunggu', count: counts.stage1 },
    { id: 'WAITING_STAGE_2', label: 'Menunggu Tahap 2', count: counts.waiting2 },
    { id: 'STAGE_2', label: 'Tahap 2 Menunggu', count: counts.stage2 },
    { id: 'HISTORY', label: 'Riwayat / Selesai', count: counts.history },
  ];

  return (
    <DsSectionCard className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-orange-50 text-[#e07016] p-2.5">
            <FileCheck2 className="w-5 h-5" />
          </span>
          <div>
            <h2 className="font-bold text-lg text-[#1d399c]">Penyelesaian Tugas Akhir</h2>
            <p className="text-xs text-slate-500">
              Verifikasi 2 tahap penyelesaian TA mahasiswa, pratinjau berkas, serta Form Nilai TA.
            </p>
          </div>
        </div>
        <span className="text-xs font-bold text-[#1d399c]">Total: {allWithStage.length}</span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {filterTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setStatusFilter(t.id)}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
              statusFilter === t.id
                ? 'bg-[#1d399c] text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-blue-50 hover:text-[#1d399c]'
            }`}
          >
            {t.label} ({t.count})
          </button>
        ))}
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari NIM, nama mahasiswa, judul TA, atau dosen pembimbing..."
          className={`${staffInputCls} pl-9`}
        />
      </div>

      {filtered.length === 0 ? (
        <Alert t="info">Tidak ada pengajuan penyelesaian TA pada filter ini.</Alert>
      ) : (
        <div className="space-y-2.5">
          {filtered.map(({ student, stage }) => {
            const gradeDoc = resolveTaGradeDocument(student);
            const badgeStatus =
              student.c2Status && student.c2Status !== 'NONE'
                ? student.c2Status
                : student.c1Status || 'PENDING';

            return (
              <div
                key={student.nim}
                className="rounded-xl border border-slate-200 bg-slate-50/60 hover:border-blue-400 hover:bg-blue-50/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => nav(taStaffPath(`penyelesaian-ta/${student.nim}`))}
                      className="font-bold text-sm text-[#1d399c] hover:underline text-left cursor-pointer"
                    >
                      {student.name}
                    </button>
                    <span className="font-mono text-xs text-slate-500">({student.nim})</span>
                    <Badge s={badgeStatus} />
                  </div>
                  <p className="text-xs text-slate-700 truncate">{student.title}</p>
                  <p className="text-[11px] text-slate-500">
                    {COMPLETION_STAGE_LABELS[stage]}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {gradeDoc && (
                    <>
                      <button
                        type="button"
                        onClick={() => setGradePreview(gradeDoc)}
                        className={staffBtnCls.outlineBlueSm}
                      >
                        <Award className="w-3.5 h-3.5" />
                        Form Nilai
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
                        className={staffBtnCls.iconBlue}
                        title="Unduh Form Nilai PDF"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => nav(taStaffPath(`penyelesaian-ta/${student.nim}`))}
                    className={staffBtnCls.outlineBlue}
                  >
                    <Eye className="w-4 h-4" />
                    Detail &amp; Verifikasi
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <TaGradePreviewModal doc={gradePreview} onClose={() => setGradePreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </DsSectionCard>
  );
}

export function CompletionDetailPage() {
  const { nim } = useParams<{ nim: string }>();
  const nav = useNavigate();
  const { data, loading, error, reload } = useSnapshot();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<StaffPreviewTarget | null>(null);
  const [gradePreview, setGradePreview] = useState<TaGradeDocData | null>(null);

  if (loading) {
    return <StaffLoadingCard text="Memuat detail penyelesaian TA…" />;
  }

  if (error || !data) {
    return <LoadError message={error || 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  const student: StudentTA | undefined = data.students.find((s) => s.nim === nim);
  if (!student) {
    return (
      <DsSectionCard className="p-5 space-y-3">
        <Alert t="error">Data mahasiswa dengan NIM {nim} tidak ditemukan.</Alert>
        <button
          type="button"
          onClick={() => nav(taStaffPath('penyelesaian-ta'))}
          className={staffBtnCls.outlineBlueSm}
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Penyelesaian TA
        </button>
      </DsSectionCard>
    );
  }

  const stage = getTaCompletionStage(student);
  const gradeDoc = resolveTaGradeDocument(student);

  const handleAction = async (targetStage: 1 | 2, approved: boolean) => {
    if (!approved && !note.trim()) {
      showError('Catatan Diperlukan', 'Isi catatan revisi sebelum menolak berkas.');
      return;
    }
    setBusy(true);
    try {
      if (targetStage === 1) {
        if (approved) {
          await taStaffApi.approveCompletionStage1(student.nim);
          showSuccess(
            'Tahap 1 Disetujui',
            `Berkas Tahap 1 untuk ${student.name} (${student.nim}) telah disetujui.`,
          );
        } else {
          await taStaffApi.rejectCompletionStage1(student.nim, note.trim());
          showSuccess(
            'Tahap 1 Ditolak / Revisi',
            `Berkas Tahap 1 untuk ${student.name} (${student.nim}) dikembalikan untuk revisi.`,
          );
        }
      } else {
        if (approved) {
          await taStaffApi.approveCompletionStage2(student.nim);
          showSuccess(
            'Penyelesaian TA Selesai',
            `Berkas Tahap 2 untuk ${student.name} (${student.nim}) disetujui. Status TA mahasiswa kini Selesai.`,
          );
        } else {
          await taStaffApi.rejectCompletionStage2(student.nim, note.trim());
          showSuccess(
            'Tahap 2 Ditolak / Revisi',
            `Berkas Tahap 2 untuk ${student.name} (${student.nim}) dikembalikan untuk revisi.`,
          );
        }
      }
      setNote('');
      await reload();
    } catch (err) {
      showError(
        'Gagal Memproses',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <DsSectionCard className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => nav(taStaffPath('penyelesaian-ta'))}
              className={staffBtnCls.outlineBlueSm}
            >
              <ArrowLeft className="w-4 h-4" />
              Kembali
            </button>
            <div>
              <h2 className="font-bold text-lg text-[#1d399c]">
                {student.name} ({student.nim})
              </h2>
              <p className="text-xs text-slate-500">{COMPLETION_STAGE_LABELS[stage]}</p>
            </div>
          </div>

          {gradeDoc && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setGradePreview(gradeDoc)}
                className={staffBtnCls.outlineBlueSm}
              >
                <Award className="w-4 h-4" />
                Form Nilai
              </button>
              <button
                type="button"
                onClick={() => {
                  const ok = downloadTaPenilaianPdf(gradeDoc, true);
                  if (!ok) {
                    showError(
                      'Pop-up Diblokir',
                      'Izinkan pop-up browser untuk mengunduh PDF Form Nilai.',
                    );
                  }
                }}
                className={staffBtnCls.primary}
              >
                <Download className="w-4 h-4" />
                Unduh Nilai PDF
              </button>
            </div>
          )}
        </div>

        {/* Tahap 1 */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-sm text-[#1d399c] flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#e07016]" />
              Tahap 1 — Berkas Laporan &amp; Pengesahan
            </h3>
            <Badge s={student.c1Status || 'NONE'} />
          </div>
          {student.c1SubmittedAt && (
            <p className="text-[11px] text-slate-500">
              Diajukan pada {fmtDate(student.c1SubmittedAt)}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {STAGE_1_FIELDS.map(({ key, label }) => {
              const file = student.c1Files?.[key];
              return (
                <div
                  key={key}
                  className="rounded-xl border border-slate-200 bg-white p-3 flex flex-col justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-800">{label}</p>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {file ? `${file.name} · ${fmtSize(file.size)}` : 'Belum diunggah'}
                    </p>
                  </div>
                  {file && (
                    <button
                      type="button"
                      onClick={async () =>
                        setPreview(
                          await resolveStaffFilePreview(key, label, file.name, undefined, {
                            size: file.size,
                          }),
                        )
                      }
                      className={staffBtnCls.outlineBlueSm}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Pratinjau
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {stage === 'STAGE_1_PENDING' && (
            <div className="space-y-2 pt-2 border-t border-slate-200">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Catatan revisi Tahap 1 (wajib jika menolak)..."
                className={staffInputCls}
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleAction(1, false)}
                  className={staffBtnCls.danger}
                >
                  <XCircle className="w-4 h-4" />
                  Tolak Tahap 1
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleAction(1, true)}
                  className={staffBtnCls.save}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Setujui Tahap 1
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Tahap 2 */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-sm text-[#1d399c] flex items-center gap-1.5">
              <FileCheck2 className="w-4 h-4 text-[#e07016]" />
              Tahap 2 — Penyerahan Perpustakaan
            </h3>
            <Badge s={student.c2Status || 'NONE'} />
          </div>
          {student.c2SubmittedAt && (
            <p className="text-[11px] text-slate-500">
              Diajukan pada {fmtDate(student.c2SubmittedAt)}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {STAGE_2_FIELDS.map(({ key, label }) => {
              const file = student.c2Files?.[key];
              return (
                <div
                  key={key}
                  className="rounded-xl border border-slate-200 bg-white p-3 flex flex-col justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-800">{label}</p>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {file ? `${file.name} · ${fmtSize(file.size)}` : 'Belum diunggah'}
                    </p>
                  </div>
                  {file && (
                    <button
                      type="button"
                      onClick={async () =>
                        setPreview(
                          await resolveStaffFilePreview(key, label, file.name, undefined, {
                            size: file.size,
                          }),
                        )
                      }
                      className={staffBtnCls.outlineBlueSm}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Pratinjau
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {stage === 'STAGE_2_PENDING' && (
            <div className="space-y-2 pt-2 border-t border-slate-200">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Catatan revisi Tahap 2 (wajib jika menolak)..."
                className={staffInputCls}
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleAction(2, false)}
                  className={staffBtnCls.danger}
                >
                  <XCircle className="w-4 h-4" />
                  Tolak Tahap 2
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleAction(2, true)}
                  className={staffBtnCls.save}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Setujui Tahap 2 (Selesai TA)
                </button>
              </div>
            </div>
          )}
        </div>
      </DsSectionCard>

      <StaffFileReaderModal preview={preview} onClose={() => setPreview(null)} />
      <TaGradePreviewModal doc={gradePreview} onClose={() => setGradePreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
