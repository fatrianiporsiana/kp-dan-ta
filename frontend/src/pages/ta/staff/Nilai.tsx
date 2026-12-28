import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeft, Award, Download, Eye, RotateCcw, Search } from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { Alert } from '../../../components/ui';
import { DsPrimaryButton, DsSectionCard } from '../../../components/DesignSystem';
import { TaGradePreviewModal } from '../TaFormPreviewModal';
import { downloadTaPenilaianPdf, type TaGradeDocData } from '../taDocumentsPdf';
import { resolveTaGradeDocument, taStaffApi, type StudentTA } from './api';
import {
  LoadError,
  StaffFileReaderModal,
  StaffLoadingCard,
  fmtDate,
  staffBtnCls,
  useSnapshot,
  type StaffPreviewTarget,
} from './shared';

type GradeFilter = 'ALL' | 'GRADED' | 'PENDING';

function formatTrackLabel(track?: string): string {
  return track === 'JURNAL' ? 'Jurnal Mandiri' : 'Skripsi';
}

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

function NilaiDetail({
  student,
  onBack,
}: {
  student: StudentTA;
  onBack: () => void;
}) {
  const { popup, showError, closePopup } = useActionPopup();
  const [gradePreview, setGradePreview] = useState<TaGradeDocData | null>(null);
  const [pdfPreview, setPdfPreview] = useState<StaffPreviewTarget | null>(null);
  const gradeDoc = useMemo(() => resolveTaGradeDocument(student), [student]);
  const trackLabel = formatTrackLabel(student.track);

  const openOfficialPdf = async (downloadOnly = false) => {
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
        setPdfPreview({
          label: `Form Nilai TA — ${student.name}`,
          fileName: `Form_Nilai_TA_${student.nim}.pdf`,
          url,
          kind: 'pdf',
        });
        return;
      } catch {
        // Fallback ke modal/print lokal jika endpoint PDF belum tersedia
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

  return (
    <div className="space-y-4">
      <DsSectionCard className="p-5 sm:p-6 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg space-y-6">
        <div className="border-b border-[#EEEEEE] pb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <button type="button" onClick={onBack} className={staffBtnCls.outlineBlueSm}>
              <ArrowLeft className="w-4 h-4" />
              Kembali
            </button>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-[#0038BC] leading-tight">
                Detail Nilai Tugas Akhir — {student.name}
              </h2>
              <p className="text-xs text-slate-500 font-mono tabular-nums mt-1">
                NPM: {student.nim} • Jalur: {trackLabel} • Reguler {student.regular}
              </p>
            </div>
          </div>

          {student.grade ? (
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-700">
              {student.grade.approvalStatus || 'FINAL'}
            </span>
          ) : (
            <span className="rounded-full bg-[#FDF5EC] border border-[#EF8F00]/30 px-3 py-1 text-xs font-bold text-[#EF8F00]">
              Menunggu Nilai
            </span>
          )}
        </div>

        <section className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] border-b border-[#EEEEEE] pb-2">
            Ringkasan Mahasiswa &amp; Penilaian
          </h3>
          <div>
            <InfoRow label="NIM / NPM" value={student.nim} mono />
            <InfoRow label="Nama Lengkap" value={student.name} />
            <InfoRow label="Jalur / Reguler" value={`${trackLabel} • Reguler ${student.regular}`} />
            <InfoRow label="Judul / Topik TA" value={student.title || '-'} />
            <InfoRow label="Pembimbing Utama" value={student.mainSupervisor?.name || '-'} />
            <InfoRow
              label="Nilai Akhir"
              value={
                student.grade
                  ? `${student.grade.score.toFixed(2)} (${student.grade.gradeLetter})`
                  : '-'
              }
            />
            <InfoRow
              label="Keputusan Sidang"
              value={student.grade?.decisionLabel || student.grade?.decision || '-'}
            />
            <InfoRow label="Ditetapkan Oleh" value={student.grade?.gradedBy || '-'} />
            <InfoRow label="Tanggal Finalisasi" value={fmtDate(student.grade?.gradedAt)} />
            {student.grade?.note && <InfoRow label="Catatan" value={student.grade.note} />}
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEEEEE] pb-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC]">
              Rincian Komponen Penilaian
            </h3>
            {student.grade && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void openOfficialPdf(false)}
                  className={staffBtnCls.outlineBlueSm}
                >
                  <Eye className="w-3.5 h-3.5" />
                  Pratinjau Form Nilai
                </button>
                <DsPrimaryButton type="button" onClick={() => void openOfficialPdf(true)}>
                  <Download className="w-4 h-4" />
                  Unduh Form Nilai PDF
                </DsPrimaryButton>
              </div>
            )}
          </div>

          {!student.grade ? (
            <Alert t="info">
              Nilai sidang Tugas Akhir belum ditetapkan oleh Ketua Sidang / Penguji.
            </Alert>
          ) : !student.grade.components || student.grade.components.length === 0 ? (
            <Alert t="info">
              Rekap komponen nilai belum tersedia; gunakan Pratinjau Form Nilai untuk melihat dokumen resmi.
            </Alert>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-[#EEEEEE]">
              <table className="w-full text-left text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="bg-[#EEEEEE]/60 border-b border-[#EEEEEE] text-[#0038BC] font-bold">
                    <th className="py-3 px-3 w-12 text-center">No</th>
                    <th className="py-3 px-3 text-center">Komponen / Peran</th>
                    <th className="py-3 px-3 text-center">Penilai</th>
                    <th className="py-3 px-3 text-center">Bobot</th>
                    <th className="py-3 px-3 text-center">Nilai</th>
                    <th className="py-3 px-3 text-center">Nilai × Bobot</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEEEEE]">
                  {student.grade.components.map((comp, idx) => (
                    <tr key={`${comp.label}-${idx}`} className="hover:bg-[#eef2fa]/35">
                      <td className="py-3 px-3 text-center font-semibold text-slate-400 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-800">{comp.label}</td>
                      <td className="py-3 px-3 text-slate-600">{comp.assessorName || '-'}</td>
                      <td className="py-3 px-3 text-center tabular-nums">
                        {Math.round(comp.weight * 100)}%
                      </td>
                      <td className="py-3 px-3 text-center font-semibold tabular-nums">
                        {comp.score.toFixed(2)}
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-[#0038BC] tabular-nums">
                        {comp.weightedScore.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </DsSectionCard>

      <StaffFileReaderModal preview={pdfPreview} onClose={() => setPdfPreview(null)} />
      <TaGradePreviewModal doc={gradePreview} onClose={() => setGradePreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}

export default function Nilai() {
  const { data, loading, error, reload } = useSnapshot();
  const { popup, showError, closePopup } = useActionPopup();
  const [searchParams, setSearchParams] = useSearchParams();
  const nimParam = searchParams.get('nim');

  const [selectedNim, setSelectedNim] = useState<string | null>(nimParam);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<GradeFilter>('ALL');
  const [trackFilter, setTrackFilter] = useState<'ALL' | 'SKRIPSI' | 'JURNAL'>('ALL');
  const [gradePreview, setGradePreview] = useState<TaGradeDocData | null>(null);

  useEffect(() => {
    setSelectedNim(nimParam);
  }, [nimParam]);

  const openDetail = (nim: string) => {
    setSelectedNim(nim);
    setSearchParams({ nim });
  };

  const closeDetail = () => {
    setSelectedNim(null);
    setSearchParams({});
  };

  const students = useMemo(() => data?.students ?? [], [data?.students]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((s) => {
      const hasGrade = Boolean(s.grade);
      if (filter === 'GRADED' && !hasGrade) return false;
      if (filter === 'PENDING' && hasGrade) return false;
      if (trackFilter !== 'ALL' && s.track !== trackFilter) return false;
      if (!q) return true;
      return [
        s.nim,
        s.name,
        s.title,
        s.mainSupervisor?.name,
        s.grade?.gradeLetter,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [students, query, filter, trackFilter]);

  const hasActiveFilter =
    query.trim() !== '' || filter !== 'ALL' || trackFilter !== 'ALL';

  const resetFilters = () => {
    setQuery('');
    setFilter('ALL');
    setTrackFilter('ALL');
  };

  if (loading) {
    return <StaffLoadingCard text="Memuat data nilai TA…" />;
  }

  if (error || !data) {
    return <LoadError message={error || 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  if (selectedNim) {
    const targetStudent = students.find((s) => s.nim === selectedNim);
    if (targetStudent) {
      return <NilaiDetail student={targetStudent} onBack={closeDetail} />;
    }
  }

  const gradedCount = students.filter((s) => Boolean(s.grade)).length;

  return (
    <DsSectionCard className="p-5 sm:p-6 space-y-5 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEEEEE] pb-4">
        <div className="flex items-center gap-3">
          <span
            className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
            style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
          >
            <Award className="h-5 w-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
          </span>
          <div>
            <h2 className="font-bold text-xl text-[#0038BC] leading-tight">
              Nilai Tugas Akhir
            </h2>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[#FDF5EC] border border-[#EF8F00]/30 px-3 py-1 text-xs font-bold text-[#EF8F00] tabular-nums">
            Sudah Dinilai: {gradedCount}
          </span>
          <span className="rounded-full bg-[#eef2fa] border border-[#0038BC]/20 px-3 py-1 text-xs font-bold text-[#0038BC] tabular-nums">
            Total: {filtered.length}
          </span>
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari NIM, nama mahasiswa, judul TA, atau nilai huruf..."
              className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as GradeFilter)}
              aria-label="Filter status nilai"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
            >
              <option value="ALL">Semua Status</option>
              <option value="GRADED">Sudah Dinilai</option>
              <option value="PENDING">Menunggu Nilai</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={trackFilter}
              onChange={(e) => setTrackFilter(e.target.value as 'ALL' | 'SKRIPSI' | 'JURNAL')}
              aria-label="Filter jalur TA"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
            >
              <option value="ALL">Semua Jalur</option>
              <option value="SKRIPSI">Skripsi</option>
              <option value="JURNAL">Jurnal Mandiri</option>
            </select>
          </div>
        </div>

        {hasActiveFilter && (
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600">
              Menampilkan <b className="text-[#0038BC]">{filtered.length}</b> dari{' '}
              <b className="text-slate-800">{students.length}</b> mahasiswa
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

      {students.length === 0 ? (
        <Alert>Belum ada data mahasiswa Tugas Akhir.</Alert>
      ) : filtered.length === 0 ? (
        <Alert t="info">Tidak ada data nilai mahasiswa yang cocok dengan pencarian atau filter.</Alert>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#EEEEEE]">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="bg-[#EEEEEE]/60 border-b border-[#EEEEEE] text-[#0038BC] font-bold">
                <th className="py-3 px-3 w-12 text-center">No</th>
                <th className="py-3 px-3 text-center">Mahasiswa (Nama/NPM)</th>
                <th className="py-3 px-3 text-center">Jalur</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-3 text-center">Nilai Angka</th>
                <th className="py-3 px-3 text-center">Nilai Huruf</th>
                <th className="py-3 px-3 text-center">Penilai</th>
                <th className="py-3 px-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEEEEE]">
              {filtered.map((s, idx) => {
                const gradeDoc = resolveTaGradeDocument(s);
                return (
                  <tr key={s.nim} className="hover:bg-[#eef2fa]/35 transition-colors align-middle">
                    <td className="py-3.5 px-3 text-center font-semibold text-slate-400 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-3 max-w-60">
                      <button
                        type="button"
                        onClick={() => openDetail(s.nim)}
                        className="font-bold text-slate-900 hover:text-[#0038BC] hover:underline text-left cursor-pointer block leading-snug"
                      >
                        {s.name}
                      </button>
                      <span className="font-mono text-xs text-slate-500">{s.nim}</span>
                      <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{s.title || '-'}</p>
                    </td>
                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      <span className="font-medium text-slate-800">{formatTrackLabel(s.track)}</span>
                      <span className="block text-[11px] text-slate-500">Reg. {s.regular}</span>
                    </td>
                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      {s.grade ? (
                        <span className="inline-flex rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                          Sudah Dinilai
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-[#FDF5EC] border border-[#EF8F00]/30 px-2.5 py-0.5 text-[11px] font-bold text-[#EF8F00]">
                          Menunggu
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-center font-bold text-slate-900 tabular-nums">
                      {s.grade ? s.grade.score.toFixed(2) : '-'}
                    </td>
                    <td className="py-3.5 px-3 text-center font-extrabold text-[#0038BC]">
                      {s.grade ? s.grade.gradeLetter : '-'}
                    </td>
                    <td className="py-3.5 px-3 text-xs text-slate-600">
                      {s.grade ? (
                        <div>
                          <p className="font-medium text-slate-800">{s.grade.gradedBy || '-'}</p>
                          <p className="text-[11px] text-slate-400">{fmtDate(s.grade.gradedAt)}</p>
                        </div>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      <div className="inline-flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openDetail(s.nim)}
                          className={staffBtnCls.outlineBlueSm}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Detail
                        </button>
                        {gradeDoc && (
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
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <TaGradePreviewModal doc={gradePreview} onClose={() => setGradePreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </DsSectionCard>
  );
}
