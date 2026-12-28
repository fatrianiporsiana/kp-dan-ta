import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeft, BarChart3, Download, Eye, Loader2, RotateCcw, Search } from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { Alert, Badge } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import { TaGradePreviewModal } from '../TaFormPreviewModal';
import { downloadTaPenilaianPdf, type TaGradeDocData } from '../taDocumentsPdf';
import { getTaCompletionStage, resolveTaGradeDocument, taStaffApi, type StudentTA } from './api';
import { RegistrationDetail } from './RegistrationDetail';
import {
  COMPLETION_STAGE_LABELS,
  LoadError,
  StaffFileReaderModal,
  StaffLoadingCard,
  staffBtnCls,
  useSnapshot,
  type StaffPreviewTarget,
} from './shared';

type StatusFilter =
  | 'ALL'
  | 'REG_PENDING'
  | 'REG_APPROVED'
  | 'EXT_PENDING'
  | 'DEF_PENDING'
  | 'DEF_SCHEDULED'
  | 'COMP_PENDING'
  | 'COMPLETED'
  | 'REJECTED';

type TrackFilter = 'ALL' | 'SKRIPSI' | 'JURNAL';

export default function KpiSummary() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedNim = searchParams.get('nim');
  const { data, loading, error, reload } = useSnapshot();
  const { popup, showError, closePopup } = useActionPopup();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [trackFilter, setTrackFilter] = useState<TrackFilter>('ALL');
  const [gradePreview, setGradePreview] = useState<TaGradeDocData | null>(null);
  const [pdfPreview, setPdfPreview] = useState<StaffPreviewTarget | null>(null);
  const [loadingGradeNim, setLoadingGradeNim] = useState<string | null>(null);
  const blobUrlRef = useRef<string | null>(null);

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

  const handleClosePdfPreview = () => {
    revokeBlobUrl();
    setPdfPreview(null);
  };

  const handleOpenGradePdf = async (student: StudentTA, downloadOnly = false) => {
    const gradeDoc = resolveTaGradeDocument(student);
    if (student.defenseId) {
      setLoadingGradeNim(student.nim);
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
        setPdfPreview({
          label: `Form Nilai TA — ${student.name}`,
          fileName: `Form_Nilai_TA_${student.nim}.pdf`,
          url,
          kind: 'pdf',
        });
        return;
      } catch {
        // Fallback ke pratinjau/unduh lokal jika PDF server belum tersedia
      } finally {
        setLoadingGradeNim(null);
      }
    }

    if (!gradeDoc) {
      showError('Belum Dinilai', 'Nilai Tugas Akhir untuk mahasiswa ini belum tersedia.');
      return;
    }
    if (downloadOnly) {
      const ok = downloadTaPenilaianPdf(gradeDoc, true);
      if (!ok) {
        showError('Pop-up Diblokir', 'Izinkan pop-up browser untuk mengunduh PDF nilai.');
      }
    } else {
      setGradePreview(gradeDoc);
    }
  };

  const students = useMemo(() => data?.students ?? [], [data]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((s) => {
      const reg = String(s.regStatus || 'NONE').toUpperCase();
      const ext = String(s.extStatus || 'NONE').toUpperCase();
      const def = String(s.defenseStatus || 'NONE').toUpperCase();
      const c1 = String(s.c1Status || 'NONE').toUpperCase();
      const c2 = String(s.c2Status || 'NONE').toUpperCase();
      const compStage = getTaCompletionStage(s);

      if (trackFilter !== 'ALL' && s.track !== trackFilter) return false;
      if (statusFilter === 'REG_PENDING' && reg !== 'PENDING' && reg !== 'IN_REVIEW') return false;
      if (statusFilter === 'REG_APPROVED' && reg !== 'APPROVED') return false;
      if (statusFilter === 'EXT_PENDING' && ext !== 'PENDING' && ext !== 'IN_REVIEW') return false;
      if (statusFilter === 'DEF_PENDING' && def !== 'PENDING' && def !== 'IN_REVIEW') return false;
      if (statusFilter === 'DEF_SCHEDULED' && !(def === 'APPROVED' && s.schedule)) return false;
      if (
        statusFilter === 'COMP_PENDING' &&
        compStage !== 'STAGE_1_PENDING' &&
        compStage !== 'STAGE_2_PENDING'
      ) {
        return false;
      }
      if (statusFilter === 'COMPLETED' && compStage !== 'COMPLETED') return false;
      if (
        statusFilter === 'REJECTED' &&
        reg !== 'REJECTED' &&
        ext !== 'REJECTED' &&
        def !== 'REJECTED' &&
        c1 !== 'REJECTED' &&
        c2 !== 'REJECTED'
      ) {
        return false;
      }

      if (!q) return true;
      const haystack = [
        s.nim,
        s.name,
        s.title,
        s.track,
        s.mainSupervisor?.name,
        s.coSupervisor?.name,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [students, query, statusFilter, trackFilter]);

  const hasActiveFilter =
    query.trim() !== '' || statusFilter !== 'ALL' || trackFilter !== 'ALL';

  const resetFilters = () => {
    setQuery('');
    setStatusFilter('ALL');
    setTrackFilter('ALL');
  };

  if (loading) {
    return <StaffLoadingCard text="Memuat rekap proses TA…" />;
  }

  if (error || !data) {
    return (
      <LoadError
        message={error || 'Data tidak tersedia.'}
        onRetry={() => void reload(true)}
      />
    );
  }

  if (selectedNim) {
    const targetStudent = students.find((s) => s.nim === selectedNim);
    if (targetStudent) {
      return (
        <RegistrationDetail
          student={targetStudent}
          allStudents={students}
          lecturers={data.lecturers}
          documentSettings={data.documentSettings}
          onBack={() => setSearchParams({})}
          onReload={() => reload(true)}
          contextLabel="Detail Rekap TA"
        />
      );
    }
    return (
      <DsSectionCard className="p-5 sm:p-6 space-y-4 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg">
        <Alert t="info">
          Data mahasiswa dengan NPM <b className="font-mono">{selectedNim}</b> tidak ditemukan pada rekap TA.
        </Alert>
        <div>
          <button
            type="button"
            onClick={() => setSearchParams({})}
            className={staffBtnCls.outlineBlueSm}
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Rekap TA
          </button>
        </div>
      </DsSectionCard>
    );
  }

  const pendingTotal =
    data.stats.pendingRegistration +
    data.stats.pendingExtension +
    data.stats.pendingDefense +
    data.stats.pendingCompletion;

  return (
    <DsSectionCard className="p-5 sm:p-6 space-y-5 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEEEEE] pb-4">
        <div className="flex items-center gap-3">
          <span
            className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
            style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
          >
            <BarChart3 className="h-5 w-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
          </span>
          <div>
            <h2 className="font-bold text-xl text-[#0038BC] leading-tight">
              Rekap Proses TA Mahasiswa
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Rangkuman tahapan pendaftaran, perpanjangan, sidang, penyelesaian, hingga nilai TA mahasiswa.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[#FDF5EC] border border-[#EF8F00]/30 px-3 py-1 text-xs font-bold text-[#EF8F00] tabular-nums">
            Menunggu: {pendingTotal}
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
              placeholder="Cari NIM, nama mahasiswa, judul TA, atau dosen pembimbing..."
              className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              aria-label="Filter status rekap TA"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
            >
              <option value="ALL">Semua Status</option>
              <option value="REG_PENDING">Pendaftaran Menunggu</option>
              <option value="REG_APPROVED">Disetujui</option>
              <option value="EXT_PENDING">Perpanjangan</option>
              <option value="DEF_PENDING">Sidang Menunggu</option>
              <option value="DEF_SCHEDULED">Terjadwal</option>
              <option value="COMP_PENDING">Penyelesaian Menunggu</option>
              <option value="COMPLETED">Selesai TA</option>
              <option value="REJECTED">Ditolak / Revisi</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={trackFilter}
              onChange={(e) => setTrackFilter(e.target.value as TrackFilter)}
              aria-label="Filter jalur rekap TA"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
            >
              <option value="ALL">Semua Jalur</option>
              <option value="SKRIPSI">Skripsi</option>
              <option value="JURNAL">Jurnal Mandiri</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-600">
            Menampilkan <b className="text-[#0038BC]">{filtered.length}</b> dari{' '}
            <b className="text-slate-800">{students.length}</b> mahasiswa
          </span>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 rounded-lg border border-[#EF8F00]/50 bg-white px-2.5 py-1 font-semibold text-[#EF8F00] hover:bg-[#FDF5EC] transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Filter
            </button>
          )}
        </div>
      </div>

      {students.length === 0 ? (
        <Alert>Belum ada data rekap TA mahasiswa.</Alert>
      ) : filtered.length === 0 ? (
        <Alert t="info">Tidak ada data mahasiswa yang cocok dengan pencarian/filter.</Alert>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#EEEEEE]">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="bg-[#EEEEEE]/60 border-b border-[#EEEEEE] text-[#0038BC] font-bold">
                <th className="py-3 px-3 w-12 text-center">No</th>
                <th className="py-3 px-3 text-center">Mahasiswa (Nama/NPM)</th>
                <th className="py-3 px-3 text-center">Jalur &amp; Topik TA</th>
                <th className="py-3 px-3 text-center">Pembimbing</th>
                <th className="py-3 px-3 text-center">Pendaftaran</th>
                <th className="py-3 px-3 text-center">Perpanjangan</th>
                <th className="py-3 px-3 text-center">Sidang</th>
                <th className="py-3 px-3 text-center">Penyelesaian</th>
                <th className="py-3 px-3 text-center">Nilai</th>
                <th className="py-3 px-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEEEEE] bg-white">
              {filtered.map((s, idx) => {
                const compStage = getTaCompletionStage(s);
                const compStatus =
                  s.c2Status && s.c2Status !== 'NONE'
                    ? s.c2Status
                    : s.c1Status && s.c1Status !== 'NONE'
                    ? s.c1Status
                    : 'NONE';
                const hasGrade = Boolean(s.grade);
                const gradeLabel = s.grade
                  ? `${s.grade.gradeLetter} (${s.grade.score.toFixed(1)})`
                  : '-';
                const isLoadingGrade = loadingGradeNim === s.nim;

                return (
                  <tr
                    key={s.nim}
                    className="hover:bg-[#eef2fa]/35 transition-colors align-middle"
                  >
                    <td className="py-3.5 px-3 text-center font-semibold text-slate-400 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-3">
                      <button
                        type="button"
                        onClick={() => setSearchParams({ nim: s.nim })}
                        className="font-bold text-slate-900 hover:text-[#0038BC] hover:underline text-left cursor-pointer block leading-snug"
                      >
                        {s.name}
                      </button>
                      <span className="font-mono text-xs text-slate-500">{s.nim}</span>
                    </td>
                    <td className="py-3.5 px-3 max-w-xs">
                      <p className="font-semibold text-slate-800">
                        {s.track === 'JURNAL' ? 'Jurnal Mandiri' : 'Skripsi'} · Reg. {s.regular}
                      </p>
                      <p className="text-xs text-slate-500 truncate">{s.title || '-'}</p>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-slate-700">
                      <p className="font-medium">{s.mainSupervisor?.name || '-'}</p>
                      {s.coSupervisor && (
                        <p className="text-[11px] text-slate-500">Co: {s.coSupervisor.name}</p>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      <Badge s={s.regStatus || 'NONE'} />
                    </td>
                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      {s.extStatus && s.extStatus !== 'NONE' ? (
                        <Badge s={s.extStatus} />
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      {s.defenseStatus && s.defenseStatus !== 'NONE' ? (
                        <div className="space-y-0.5 inline-flex flex-col items-center">
                          <Badge s={s.defenseStatus} />
                          {s.schedule && (
                            <p className="text-[10px] text-slate-500">{s.schedule.date}</p>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      {compStage !== 'NONE' ? (
                        <div className="space-y-0.5 inline-flex flex-col items-center">
                          <Badge s={compStatus} />
                          <p className="text-[10px] text-slate-500">
                            {COMPLETION_STAGE_LABELS[compStage]}
                          </p>
                        </div>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-center font-semibold text-[#0038BC] whitespace-nowrap">
                      {gradeLabel}
                    </td>
                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      <div className="inline-flex items-center justify-center gap-1.5">
                        {hasGrade && (
                          <>
                            <button
                              type="button"
                              disabled={isLoadingGrade}
                              onClick={() => void handleOpenGradePdf(s, false)}
                              className={staffBtnCls.iconBlue}
                              title="Pratinjau Form Nilai"
                            >
                              {isLoadingGrade ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={isLoadingGrade}
                              onClick={() => void handleOpenGradePdf(s, true)}
                              className={staffBtnCls.iconBlue}
                              title="Unduh Form Nilai PDF"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => setSearchParams({ nim: s.nim })}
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

      <StaffFileReaderModal preview={pdfPreview} onClose={handleClosePdfPreview} />
      <TaGradePreviewModal doc={gradePreview} onClose={() => setGradePreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </DsSectionCard>
  );
}
