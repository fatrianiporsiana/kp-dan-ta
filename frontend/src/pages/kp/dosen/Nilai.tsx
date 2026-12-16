import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  Eye,
  Lock,
  Pencil,
  Printer,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../../../Auth';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { Alert, Badge } from '../../../components/ui';
import { DsPrimaryButton, DsSectionCard } from '../../../components/DesignSystem';
import { dosenKpApi } from './api';
import {
  KP_GRADING_WEIGHTS,
  computeGradeLetter,
  computeWeightedKpScore,
  downloadPenilaianPdf,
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
  DosenSubPageHeader,
  GradeDocumentPreviewModal,
  dosenBtnCls,
  dosenInputCls,
  useDosenKpSnapshot,
} from './shared';

type GradeListFilter = 'ALL' | 'READY' | 'GRADED' | 'LOCKED';

export function DosenNilaiListPage() {
  const nav = useNavigate();
  const { data, loading, error, reload } = useDosenKpSnapshot();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<GradeListFilter>('ALL');

  const filteredAdvisees = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.advisees ?? []).filter((m) => {
      const hasGrade = Boolean(m.grade?.gradeLetter);
      if (statusFilter === 'READY' && (!m.canGrade || hasGrade)) return false;
      if (statusFilter === 'GRADED' && !hasGrade) return false;
      if (statusFilter === 'LOCKED' && m.canGrade) return false;

      if (!q) return true;
      return [m.nim, m.name, m.company, m.title, m.jalurKp]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [data?.advisees, query, statusFilter]);

  if (loading) {
    return <DosenLoadingCard text="Memuat daftar penilaian KP…" />;
  }

  if (error || !data) {
    return (
      <DosenLoadError
        message={error || 'Data penilaian tidak tersedia.'}
        onRetry={() => void reload()}
      />
    );
  }

  const readyCount = data.advisees.filter(
    (m) => m.canGrade && !m.grade?.gradeLetter,
  ).length;
  const gradedCount = data.advisees.filter((m) => Boolean(m.grade?.gradeLetter)).length;

  return (
    <div className="space-y-4">
      <DsSectionCard className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-orange-50 text-[#e07016] p-2.5">
              <Award className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-bold text-lg text-[#1d399c]">Penilaian Kerja Praktek</h2>
              <p className="text-xs text-slate-500">
                Penilaian dibuka setelah penyelesaian Tahap 1 &amp; 2 di-ACC Staf. Klik Detail untuk input atau pratinjau nilai.
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-[#1d399c]">
            Siap Dinilai: {readyCount} • Sudah Dinilai: {gradedCount} • Total:{' '}
            {data.advisees.length}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-8 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari NIM, nama mahasiswa, instansi, atau topik KP..."
              className={`${dosenInputCls} pl-9`}
            />
          </div>
          <div className="sm:col-span-4">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as GradeListFilter)}
              className={dosenInputCls}
            >
              <option value="ALL">Semua Status</option>
              <option value="READY">Siap Dinilai (Belum Ada Nilai)</option>
              <option value="GRADED">Sudah Dinilai</option>
              <option value="LOCKED">Belum Siap Dinilai</option>
            </select>
          </div>
        </div>
      </DsSectionCard>

      <DsSectionCard className="p-4 sm:p-5 space-y-3">
        {filteredAdvisees.length === 0 ? (
          <Alert>Tidak ada mahasiswa bimbingan yang cocok dengan pencarian atau filter.</Alert>
        ) : (
          <div className="space-y-2.5">
            {filteredAdvisees.map((m) => {
              const hasGrade = Boolean(m.grade?.gradeLetter);
              return (
                <div
                  key={m.nim}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 hover:border-blue-400 hover:bg-blue-50/40 active:border-blue-500 active:bg-blue-100/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => nav(`/app/nilai-kp/${encodeURIComponent(m.nim)}`)}
                        className="font-bold text-sm text-[#1d399c] hover:text-blue-800 hover:underline active:text-blue-950 text-left cursor-pointer"
                      >
                        {m.name}
                      </button>
                      <span className="font-mono text-xs text-slate-500">({m.nim})</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          m.trackType === 'REKOGNISI'
                            ? 'bg-orange-100 text-[#c66010]'
                            : 'bg-blue-100 text-[#1d399c]'
                        }`}
                      >
                        {resolveKpTrackLabel(m.trackType)}
                      </span>
                      {hasGrade ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                          <CheckCircle2 className="w-3 h-3" />
                          Nilai: {m.grade?.gradeLetter}
                          {m.grade?.score !== undefined ? ` (${m.grade.score})` : ''}
                        </span>
                      ) : m.canGrade ? (
                        <Badge s="APPROVED" />
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                          <Lock className="w-3 h-3" />
                          Belum Siap Dinilai
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-slate-700 truncate">
                      Instansi: <b>{m.company}</b> • Topik: {m.title}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Tahap 1: <b>{m.c1Status || 'NONE'}</b> • Tahap 2:{' '}
                      <b>{m.c2Status || 'NONE'}</b>
                      {m.c2Data?.suratTandaTerimaPerpus
                        ? ` • Perpus: ${m.c2Data.suratTandaTerimaPerpus}`
                        : ''}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => nav(`/app/nilai-kp/${encodeURIComponent(m.nim)}`)}
                    className={`${dosenBtnCls.outlineBlue} shrink-0`}
                  >
                    <Eye className="w-4 h-4" />
                    {hasGrade ? 'Detail & Nilai' : m.canGrade ? 'Input Nilai' : 'Detail'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </DsSectionCard>
    </div>
  );
}

export function DosenNilaiDetailPage() {
  const { user } = useAuth();
  const nav = useNavigate();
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

  // Kurikulum 2019
  const [bimbinganTataTulis, setBimbinganTataTulis] = useState('85');
  const [presentasiHasil, setPresentasiHasil] = useState('85');

  // Kurikulum 2024
  const [komunikasi, setKomunikasi] = useState('85');
  const [problemSolving, setProblemSolving] = useState('85');
  const [adaptasi, setAdaptasi] = useState('85');
  const [berfikirKritis, setBerfikirKritis] = useState('85');
  const [kerjasamaTim, setKerjasamaTim] = useState('85');
  const [kreativitas, setKreativitas] = useState('85');

  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<StoredKpGradePayload | null>(null);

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

  if (loading) {
    return <DosenLoadingCard text="Memuat detail penilaian mahasiswa…" />;
  }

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
      <div className="space-y-4">
        <DosenSubPageHeader
          title="Detail Penilaian KP"
          onBack={() => nav('/app/nilai-kp')}
        />
        <Alert t="error">Data mahasiswa bimbingan tidak ditemukan.</Alert>
      </div>
    );
  }

  const activeTrackType: KpTrackType = trackOverride ?? advisee.trackType;
  const pctLabel = (w: number) => `${Math.round(w * 100)}%`;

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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!advisee.canGrade) {
      showError(
        'Penilaian Belum Dibuka',
        advisee.gradeLockReason ||
          'Penilaian belum tersedia sebelum penyelesaian tahap 1 & tahap 2 disetujui Staf.',
      );
      return;
    }

    const wasExisting = Boolean(savedDetail);
    setSaving(true);
    try {
      const reviewer = user?.name || 'Dosen Pembimbing';
      const jalurLabel = resolveKpTrackLabel(activeTrackType);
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
        autoData: advisee.autoData,
      };

      await dosenKpApi.saveGrade(advisee.nim, payload, wasExisting);
      setSavedDetail(payload);
      setIsEditing(false);
      await reload();

      showSuccess(
        wasExisting ? 'Nilai Berhasil Diperbarui' : 'Nilai Berhasil Disimpan',
        `Nilai KP (${calculatedScore} / ${calculatedLetter}) untuk ${advisee.name} berhasil ${
          wasExisting ? 'diperbarui' : 'disimpan'
        }, tersedia untuk mahasiswa, dan formulir nilai telah dikirim ke Staff.`,
      );
    } catch (err) {
      showError(
        'Gagal Menyimpan Nilai',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan nilai KP.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEnterEdit = () => {
    syncFormFromDetail(savedDetail);
    setIsEditing(true);
    showSuccess(
      'Mode Edit Nilai Aktif',
      `Anda dapat memperbarui komponen penilaian untuk ${advisee.name} (${advisee.nim}), lalu simpan kembali.`,
    );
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
      showSuccess(
        'Nilai Berhasil Dihapus',
        `Data nilai KP untuk ${advisee.name} (${advisee.nim}) telah dihapus.`,
      );
    } catch (err) {
      setConfirmDeleteOpen(false);
      showError(
        'Gagal Menghapus Nilai',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menghapus nilai KP.',
      );
    } finally {
      setDeleting(false);
    }
  };

  const showPreviewOnly = Boolean(savedDetail) && !isEditing;

  const renderPreviewSummary = (detail: StoredKpGradePayload) => {
    const trackType: KpTrackType = detail.trackType || 'NON_REKOGNISI';
    const items =
      detail.curriculum === '2019'
        ? [
            {
              label: `Bimbingan & Tata Tulis (${pctLabel(
                KP_GRADING_WEIGHTS['2019'][trackType].bimbinganTataTulis,
              )})`,
              value: detail.rubric.bimbinganTataTulis ?? '-',
            },
            {
              label: `Presentasi Hasil KP (${pctLabel(
                KP_GRADING_WEIGHTS['2019'][trackType].presentasiHasil,
              )})`,
              value: detail.rubric.presentasiHasil ?? '-',
            },
          ]
        : [
            {
              label: `Komunikasi (${pctLabel(
                KP_GRADING_WEIGHTS['2024'][trackType].komunikasi,
              )})`,
              value: detail.rubric.komunikasi ?? '-',
            },
            {
              label: `Problem Solving (${pctLabel(
                KP_GRADING_WEIGHTS['2024'][trackType].problemSolving,
              )})`,
              value: detail.rubric.problemSolving ?? '-',
            },
            {
              label: `Adaptasi (${pctLabel(
                KP_GRADING_WEIGHTS['2024'][trackType].adaptasi,
              )})`,
              value: detail.rubric.adaptasi ?? '-',
            },
            {
              label: `Berfikir Kritis (${pctLabel(
                KP_GRADING_WEIGHTS['2024'][trackType].berfikirKritis,
              )})`,
              value: detail.rubric.berfikirKritis ?? '-',
            },
            {
              label: `Kerjasama Tim (${pctLabel(
                KP_GRADING_WEIGHTS['2024'][trackType].kerjasamaTim,
              )})`,
              value: detail.rubric.kerjasamaTim ?? '-',
            },
            {
              label: `Kreativitas (${pctLabel(
                KP_GRADING_WEIGHTS['2024'][trackType].kreativitas,
              )})`,
              value: detail.rubric.kreativitas ?? '-',
            },
          ];

    return (
      <DsSectionCard className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div>
            <h3 className="font-bold text-base text-[#1d399c] inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Ringkasan &amp; Pratinjau Nilai Tersimpan
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Data nilai otomatis tersedia untuk mahasiswa dan formulir nilai terkirim ke Staff KP.
            </p>
          </div>
          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-700">
            Terkirim ke Mahasiswa &amp; Staff
          </span>
        </div>

        <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-slate-600">
              {detail.jalurKp} • Kurikulum {detail.curriculum}
            </p>
            <p className="text-sm font-bold text-[#1d399c] mt-0.5">
              Nilai Akhir Kerja Praktek
            </p>
            {detail.gradedAt && (
              <p className="text-[11px] text-slate-500 mt-1">
                Dinilai oleh {detail.gradedBy || '-'} •{' '}
                {new Date(detail.gradedAt).toLocaleString('id-ID')}
              </p>
            )}
          </div>
          <div className="text-right">
            <span className="text-3xl font-extrabold text-[#1d399c]">{detail.score}</span>
            <span className="ml-2 rounded-xl bg-[#1d399c] px-3 py-1 text-sm font-bold text-white">
              {detail.gradeLetter}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          {items.map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 flex items-center justify-between gap-2"
            >
              <span className="text-slate-600">{item.label}</span>
              <span className="font-bold text-[#1d399c]">{item.value}</span>
            </div>
          ))}
        </div>

        {detail.note && (
          <Alert t="info">
            <b>Catatan Pembimbing:</b> {detail.note}
          </Alert>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className={dosenBtnCls.danger}
          >
            <Trash2 className="w-4 h-4" />
            Hapus Nilai
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewDoc(detail)}
              className={dosenBtnCls.outlineBlue}
            >
              <Eye className="w-4 h-4" />
              Pratinjau Dokumen
            </button>
            <button
              type="button"
              onClick={() => downloadPenilaianPdf(detail)}
              className={dosenBtnCls.outlineBlue}
            >
              <Printer className="w-4 h-4" />
              Unduh / Cetak PDF
            </button>
            <DsPrimaryButton type="button" onClick={handleEnterEdit}>
              <Pencil className="w-4 h-4" />
              Edit Ulang
            </DsPrimaryButton>
          </div>
        </div>
      </DsSectionCard>
    );
  };

  return (
    <div className="space-y-4">
      <DosenSubPageHeader
        title={`Penilaian KP — ${advisee.name} (${advisee.nim})`}
        subtitle={`${resolveKpTrackLabel(advisee.trackType)} • ${advisee.company}`}
        onBack={() => nav('/app/nilai-kp')}
        rightAction={
          savedDetail ? (
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-700">
              Nilai: {savedDetail.score} ({savedDetail.gradeLetter})
            </span>
          ) : advisee.canGrade ? (
            <Badge s="APPROVED" />
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-semibold text-amber-700">
              <Lock className="w-3.5 h-3.5" />
              Belum Siap Dinilai
            </span>
          )
        }
      />

      <DsSectionCard className="p-4 sm:p-5 space-y-3">
        <h3 className="font-bold text-sm text-[#1d399c] border-b border-slate-100 pb-2">
          Ringkasan Data &amp; Berkas Penyelesaian Mahasiswa
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-700">
          <p><b>Topik / Judul KP:</b> {advisee.autoData.topik}</p>
          <p><b>Instansi:</b> {advisee.autoData.instansi}</p>
          <p><b>Pembimbing Kampus:</b> {advisee.autoData.pembimbingKampus}</p>
          <p><b>Pembimbing Lapangan:</b> {advisee.autoData.pembimbingLapangan}</p>
          <p>
            <b>Tahap 1 ({advisee.c1Status || 'NONE'}):</b>{' '}
            {advisee.c1Data?.laporanFile || '-'} / {advisee.c1Data?.berkasTahap1 || '-'}
          </p>
          <p>
            <b>Tahap 2 ({advisee.c2Status || 'NONE'}):</b>{' '}
            {advisee.c2Data?.suratTandaTerimaPerpus || '-'} /{' '}
            {advisee.c2Data?.fileScanPerpus || '-'}
          </p>
        </div>
      </DsSectionCard>

      {!advisee.canGrade ? (
        <Alert t="info">
          {advisee.gradeLockReason ||
            'Mahasiswa belum mengajukan/menyelesaikan tahap 1 & tahap 2 yang di-ACC Staf.'}
        </Alert>
      ) : showPreviewOnly && savedDetail ? (
        renderPreviewSummary(savedDetail)
      ) : (
        <DsSectionCard className="p-4 sm:p-5 space-y-4">
          <div className="border-b border-slate-200 pb-3">
            <h3 className="font-bold text-base text-[#1d399c]">
              {savedDetail ? 'Edit Ulang Nilai Kerja Praktek' : 'Input Nilai Kerja Praktek'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Isi seluruh komponen nilai (0–100). Setelah disimpan, nilai otomatis terkirim ke Mahasiswa &amp; Staff KP.
            </p>
          </div>

          <form onSubmit={(e) => void handleSave(e)} className="space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kurikulum Penilaian
                </label>
                <select
                  value={curriculum}
                  onChange={(e) => setCurriculum(e.target.value as KpCurriculum)}
                  className={dosenInputCls}
                >
                  <option value="2024">Kurikulum 2024</option>
                  <option value="2019">Kurikulum 2019</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Skema Jalur KP (Bobot)
                </label>
                <select
                  value={activeTrackType}
                  onChange={(e) => setTrackOverride(e.target.value as KpTrackType)}
                  className={dosenInputCls}
                >
                  <option value="NON_REKOGNISI">Magang (Non-Rekognisi)</option>
                  <option value="REKOGNISI">Magang Rekognisi</option>
                </select>
              </div>
            </div>

            {curriculum === '2019' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    A. Bimbingan &amp; Tata Tulis (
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    B. Presentasi Hasil KP (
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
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

            <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#1d399c]">
              <span>
                Nilai Akhir ({resolveKpTrackLabel(activeTrackType)} · Kurikulum {curriculum})
              </span>
              <span className="text-base">
                {calculatedScore} ({calculatedLetter})
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Catatan (Opsional)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Catatan tambahan..."
                className={dosenInputCls}
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              {isEditing && savedDetail && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    syncFormFromDetail(savedDetail);
                    setIsEditing(false);
                  }}
                  className={dosenBtnCls.outlineBlue}
                >
                  Batal
                </button>
              )}
              <button type="submit" disabled={saving} className={dosenBtnCls.save}>
                <Save className="w-4 h-4" />
                {saving
                  ? 'Menyimpan…'
                  : savedDetail
                  ? 'Perbarui Nilai'
                  : 'Simpan Nilai'}
              </button>
            </div>
          </form>
        </DsSectionCard>
      )}

      <GradeDocumentPreviewModal detail={previewDoc} onClose={() => setPreviewDoc(null)} />

      <DosenConfirmPopup
        open={confirmDeleteOpen}
        title="Hapus Nilai KP?"
        message={`Nilai KP untuk ${advisee.name} (${advisee.nim}) akan dihapus dari data mahasiswa dan formulir Staff.`}
        loading={deleting}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => void handleConfirmDelete()}
      />

      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
