import { useState } from 'react';
import { Award, BookOpen, Building2, Eye, FileText, User } from 'lucide-react';
import { Alert, Card } from '../../../components/ui';
import {
  computeGradeLetter,
  resolveKpTrackLabel,
  resolveKpTrackType,
} from '../dosen/penilaianKp';
import {
  FileReaderModal,
  LoadingCard,
  resolveFilePreview,
  useSnapshot,
  type PreviewTarget,
} from './shared';

export function Nilai() {
  const { data, loading, error } = useSnapshot();
  const [preview, setPreview] = useState<PreviewTarget | null>(null);
  const [previewErr, setPreviewErr] = useState('');

  if (loading && !data) {
    return <LoadingCard text="Memuat nilai Kerja Praktek…" />;
  }

  if (!data) {
    return <Alert t="error">{error || 'Data nilai Kerja Praktek tidak dapat dimuat.'}</Alert>;
  }

  const rawScore = data.grade?.score;
  const hasScore = rawScore !== undefined && String(rawScore).trim() !== '';
  const numericScore = Number(rawScore) || 0;
  const gradeLetter =
    data.grade?.gradeLetter || (hasScore ? computeGradeLetter(numericScore) : '-');

  const trackType =
    data.grade?.trackType || resolveKpTrackType({ regData: data.regData || {} });
  const jalurLabel = data.grade?.jalurKp || resolveKpTrackLabel(trackType);
  const curriculum = data.grade?.curriculum || data.gradeDetail?.curriculum || '2024';
  const gradedBy =
    data.grade?.gradedBy ||
    data.gradeDetail?.gradedBy ||
    data.assignedDosen ||
    data.regData?.dosen ||
    '-';

  const reportTitle = data.regData?.judul || 'Laporan Kerja Praktek';
  const company = data.company || data.regData?.company || '-';
  const stage2File = data.c2Data?.fileScanPerpus || '';
  const stage1File = data.c1Data?.laporanFile || '';
  const reportFileName = (stage2File || stage1File).trim();
  const reportKey = stage2File ? 'fileScanPerpus' : 'laporanFile';
  const reportSource = stage2File ? data.c2Data : data.c1Data;

  const handleOpenReport = async () => {
    if (!reportFileName) return;
    setPreviewErr('');
    const target = await resolveFilePreview(
      reportKey,
      'Softfile Laporan KP',
      reportFileName,
      reportSource,
    );
    if (!target) {
      setPreviewErr('Softfile laporan KP tidak dapat dimuat.');
      return;
    }
    setPreview(target);
  };

  return (
    <>
      <div className="max-w-3xl mx-auto space-y-4">
        <Card className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div className="flex items-center gap-3">
              <span
                className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
                style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
              >
                <Award className="w-5 h-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
              </span>
              <div>
                <h2 className="font-bold text-base sm:text-lg text-[#0038BC]">
                  Nilai Kerja Praktek
                </h2>
              </div>
            </div>

            {hasScore && (
              <span className="rounded-full bg-blue-50 border border-blue-200 px-3 py-1 text-xs font-bold text-[#0038BC]">
                {jalurLabel} • Kurikulum {curriculum}
              </span>
            )}
          </div>

          {!hasScore ? (
            <Alert t="info">Nilai Kerja Praktek belum tersedia.</Alert>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                {/* Kiri: Cover Preview Softfile Laporan KP (Tahap 2) */}
                <div className="md:col-span-4">
                  <button
                    type="button"
                    disabled={!reportFileName}
                    onClick={() => void handleOpenReport()}
                    className={`group w-full h-full min-h-55 rounded-2xl border p-5 flex flex-col justify-between text-left transition ${
                      reportFileName
                        ? 'border-blue-200 bg-[#0038BC] text-white hover:bg-[#002e9c] cursor-pointer'
                        : 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-xl p-2 ${
                          reportFileName
                            ? 'bg-white/15 text-[#FDF5EC]'
                            : 'bg-slate-200 text-slate-400'
                        }`}
                      >
                        <BookOpen className="w-5 h-5" />
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          reportFileName
                            ? 'bg-white/15 text-blue-100'
                            : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        PDF Laporan
                      </span>
                    </div>

                    <div className="my-4 space-y-1.5">
                      <p
                        className={`text-[11px] font-semibold uppercase tracking-wider ${
                          reportFileName ? 'text-blue-200' : 'text-slate-400'
                        }`}
                      >
                        Arsip Perpustakaan Digital
                      </p>
                      <p className="text-sm font-bold leading-snug line-clamp-3">
                        {reportTitle}
                      </p>
                    </div>

                    <div
                      className={`flex items-center justify-between gap-2 border-t pt-3 text-xs ${
                        reportFileName
                          ? 'border-white/15 text-blue-100'
                          : 'border-slate-200 text-slate-400'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          {reportFileName || 'Softfile belum tersedia'}
                        </span>
                      </span>
                      {reportFileName && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-white/15 group-hover:bg-white/25 px-2.5 py-1 text-[11px] font-bold text-white shrink-0 transition">
                          <Eye className="w-3.5 h-3.5" />
                          Buka
                        </span>
                      )}
                    </div>
                  </button>
                </div>

                {/* Kanan: Judul KP, Metadata Singkat, & Nilai Akhir */}
                <div className="md:col-span-8 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#EF8F00]">
                        Katalog Kerja Praktek
                      </p>
                      <h3 className="text-base sm:text-lg font-extrabold text-[#0038BC] leading-snug">
                        {reportTitle}
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-600">
                      <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 flex items-center gap-2">
                        <User className="w-4 h-4 text-[#0038BC] shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[11px] text-slate-400">Penulis</p>
                          <p className="font-semibold text-slate-800 truncate">
                            {data.name} ({data.nim})
                          </p>
                        </div>
                      </div>

                      <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-[#EF8F00] shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[11px] text-slate-400">Instansi</p>
                          <p className="font-semibold text-slate-800 truncate">{company}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-blue-200 bg-blue-50/60 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <p className="text-xs font-bold text-[#0038BC]">Nilai Akhir KP</p>
                      <p className="text-[11px] text-slate-500">
                        Dosen Pembimbing: <b className="text-slate-700">{gradedBy}</b>
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span className="text-3xl font-extrabold text-[#0038BC] tabular-nums">
                        {rawScore}
                      </span>
                      <span className="rounded-xl bg-[#0038BC] px-3 py-1.5 text-sm font-extrabold text-white">
                        {gradeLetter}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {previewErr && <Alert t="error">{previewErr}</Alert>}

              {data.grade?.note && (
                <Alert t="info">Catatan Dosen: {data.grade.note}</Alert>
              )}
            </div>
          )}
        </Card>
      </div>

      <FileReaderModal preview={preview} onClose={() => setPreview(null)} />
    </>
  );
}
