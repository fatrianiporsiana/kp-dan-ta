import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, CalendarPlus, Eye, Loader2, RotateCcw, Search } from 'lucide-react';
import { useAuth } from '../../../Auth';
import { DsSectionCard } from '../../../components/DesignSystem';
import { Badge, Alert } from '../../../components/ui';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import {
  getCompletionStage,
  kpStaffApi,
  type StudentKP,
} from './api';
import {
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
  | 'COMP_PENDING'
  | 'COMPLETED'
  | 'REJECTED';

export default function KpiSummary({
  basePath = '/app/rekap-kp',
}: {
  basePath?: string;
} = {}) {
  const { role } = useAuth();
  const isStaff = role === 'staff';
  const nav = useNavigate();
  const { data, loading, error, reload } = useSnapshot();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [gradePreview, setGradePreview] = useState<StaffPreviewTarget | null>(null);
  const [loadingGradeNim, setLoadingGradeNim] = useState<string | null>(null);
  const [gradeError, setGradeError] = useState<string | null>(null);
  const [lastGradeStudent, setLastGradeStudent] = useState<StudentKP | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const { popup, showSuccess, showError, closePopup } = useActionPopup();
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

  const handleCloseGradePreview = () => {
    revokeBlobUrl();
    setGradePreview(null);
  };

  const handleOpenGradePdf = async (student: StudentKP) => {
    const pendaftaranId = student.grade?.pendaftaranKpId;
    if (!pendaftaranId) {
      nav(`${basePath}/${encodeURIComponent(student.nim)}/nilai`);
      return;
    }
    setGradeError(null);
    setLastGradeStudent(student);
    setLoadingGradeNim(student.nim);
    try {
      const cacheBust = student.grade?.kaprodiSignedAt || student.grade?.formNilaiStatus || Date.now();
      const url = await kpStaffApi.fetchFormNilaiPdfUrl(pendaftaranId, cacheBust);
      revokeBlobUrl();
      blobUrlRef.current = url;
      setGradePreview({
        label: `Form Nilai KP — ${student.name}`,
        fileName: `Form_Nilai_KP_${student.nim}.pdf`,
        url,
        kind: 'pdf',
      });
    } catch (err) {
      setGradeError(err instanceof Error ? err.message : 'Gagal memuat file nilai KP.');
    } finally {
      setLoadingGradeNim(null);
    }
  };

  const students = useMemo(() => data?.students ?? [], [data]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((s) => {
      const reg = String(s.regStatus || 'NONE').toUpperCase();
      const ext = String(s.extStatus || 'NONE').toUpperCase();
      const c1 = String(s.c1Status || 'NONE').toUpperCase();
      const c2 = String(s.c2Status || 'NONE').toUpperCase();
      const compStage = getCompletionStage(s);

      if (statusFilter === 'REG_PENDING' && reg !== 'PENDING' && reg !== 'IN_REVIEW') return false;
      if (statusFilter === 'REG_APPROVED' && reg !== 'APPROVED') return false;
      if (statusFilter === 'EXT_PENDING' && ext !== 'PENDING' && ext !== 'IN_REVIEW') return false;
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
        c1 !== 'REJECTED' &&
        c2 !== 'REJECTED'
      ) {
        return false;
      }

      if (!q) return true;
      const haystack = [
        s.nim,
        s.name,
        s.company,
        s.assignedDosen,
        s.regData?.dosen,
        s.regData?.judul,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [students, query, statusFilter]);

  const hasActiveFilter = query.trim() !== '' || statusFilter !== 'ALL';

  const missingKartuCount = useMemo(
    () =>
      students.filter(
        (s) =>
          (s.regStatus === 'APPROVED' || s.regStatus === 'COMPLETED') &&
          !s.kartuBimbinganPeriod,
      ).length,
    [students],
  );

  const resetFilters = () => {
    setQuery('');
    setStatusFilter('ALL');
  };

  if (loading) {
    return <StaffLoadingCard text="Memuat rekap proses KP…" />;
  }

  if (error || !data) {
    return <LoadError message={error || 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  const pendingTotal =
    data.stats.pendingRegistration + data.stats.pendingExtension + data.stats.pendingCompletion;

  const handleBulkGenerateKartu = async () => {
    setBulkBusy(true);
    try {
      const result = await kpStaffApi.bulkGenerateKartuBimbingan();
      await reload();
      showSuccess(
        'Kartu Bimbingan KP',
        result.updatedCount > 0
          ? `Periode Kartu Bimbingan berhasil di-generate untuk ${result.updatedCount} mahasiswa.`
          : 'Semua mahasiswa KP yang disetujui sudah memiliki periode Kartu Bimbingan.',
      );
    } catch (err) {
      showError(
        'Gagal Generate Kartu Bimbingan',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses permintaan.',
      );
    } finally {
      setBulkBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <DsSectionCard className="p-5 sm:p-6 space-y-5 border border-slate-200 bg-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.12)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <span
              className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
              style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
            >
              <BarChart3 className="h-5 w-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
            </span>
            <div>
              <h2 className="font-bold text-xl text-[#0038BC] leading-tight">
                Rekap Proses KP Mahasiswa
              </h2>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {isStaff && missingKartuCount > 0 && (
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => void handleBulkGenerateKartu()}
                className={staffBtnCls.outlineBlueSm}
                title="Generate periode Kartu Bimbingan untuk semua mahasiswa disetujui yang belum memiliki periode"
              >
                {bulkBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CalendarPlus className="w-3.5 h-3.5" />
                )}
                Generate Kartu Bimbingan ({missingKartuCount})
              </button>
            )}
            <span className="rounded-full bg-[#FDF5EC] border border-[#EF8F00]/30 px-3 py-1 text-xs font-bold text-[#EF8F00] tabular-nums">
              Menunggu: {pendingTotal}
            </span>
            <span className="rounded-full bg-[#eef2fa] border border-[#0038BC]/20 px-3 py-1 text-xs font-bold text-[#0038BC] tabular-nums">
              Total: {filtered.length}
            </span>
          </div>
        </div>

        {students.length > 0 && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-8 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari NIM, nama mahasiswa, instansi, judul, atau dosen pembimbing..."
                  className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
                />
              </div>

              <div className="md:col-span-4">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                  aria-label="Filter status rekap KP"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
                >
                  <option value="ALL">Semua Status</option>
                  <option value="REG_PENDING">Pendaftaran Menunggu Verifikasi</option>
                  <option value="REG_APPROVED">Sedang Menjalani KP (Disetujui)</option>
                  <option value="EXT_PENDING">Perpanjangan Menunggu</option>
                  <option value="COMP_PENDING">Penyelesaian Menunggu</option>
                  <option value="COMPLETED">Selesai KP</option>
                  <option value="REJECTED">Ditolak / Revisi</option>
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
        )}

        {gradeError && (
          <LoadError
            message={gradeError}
            onRetry={() => {
              if (lastGradeStudent) void handleOpenGradePdf(lastGradeStudent);
            }}
          />
        )}

        {students.length === 0 ? (
          <Alert>Belum ada data rekap KP mahasiswa.</Alert>
        ) : filtered.length === 0 ? (
          <Alert t="info">Tidak ada data mahasiswa yang cocok dengan pencarian/filter.</Alert>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[#0038BC] font-bold">
                  <th className="py-3 px-3 w-12 text-center">No</th>
                  <th className="py-3 px-3">Mahasiswa (Nama/NPM)</th>
                  <th className="py-3 px-3">Instansi &amp; Topik</th>
                  <th className="py-3 px-3">Dosen Pembimbing</th>
                  <th className="py-3 px-3">Pendaftaran</th>
                  <th className="py-3 px-3">Perpanjangan</th>
                  <th className="py-3 px-3">Penyelesaian</th>
                  <th className="py-3 px-3">Nilai</th>
                  <th className="py-3 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s, idx) => {
                  const encodedNim = encodeURIComponent(s.nim);
                  const dosen = s.assignedDosen || s.regData?.dosen || '-';
                  const letterGrade = s.grade?.gradeLetter?.trim() || '';
                  const hasExt = Boolean(s.extStatus && s.extStatus !== 'NONE');
                  const compStatus =
                    s.c2Status && s.c2Status !== 'NONE'
                      ? s.c2Status
                      : s.c1Status && s.c1Status !== 'NONE'
                      ? s.c1Status
                      : 'NONE';
                  const hasComp = compStatus !== 'NONE';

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
                          onClick={() => nav(`${basePath}/${encodedNim}/pendaftaran`)}
                          className="font-bold text-slate-900 hover:text-[#0038BC] hover:underline text-left cursor-pointer block leading-snug"
                        >
                          {s.name}
                        </button>
                        <span className="font-mono text-xs text-slate-500">{s.nim}</span>
                      </td>
                      <td className="py-3.5 px-3 max-w-xs">
                        <p className="font-medium text-slate-800 line-clamp-1">
                          {s.company || '-'}
                        </p>
                        <p className="text-xs text-slate-500 truncate">{s.regData?.judul || '-'}</p>
                      </td>
                      <td className="py-3.5 px-3 text-slate-700 text-xs">{dosen}</td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => nav(`${basePath}/${encodedNim}/pendaftaran`)}
                          title="Lihat detail Pendaftaran KP"
                          className="cursor-pointer hover:opacity-80 transition"
                        >
                          <Badge s={s.regStatus || 'NONE'} />
                        </button>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {hasExt ? (
                          <button
                            type="button"
                            onClick={() => nav(`${basePath}/${encodedNim}/perpanjangan`)}
                            title="Lihat detail Perpanjangan KP"
                            className="cursor-pointer hover:opacity-80 transition"
                          >
                            <Badge s={s.extStatus || 'NONE'} />
                          </button>
                        ) : (
                          <Badge s="NONE" />
                        )}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {hasComp ? (
                          <button
                            type="button"
                            onClick={() => nav(`${basePath}/${encodedNim}/penyelesaian`)}
                            title="Lihat detail Penyelesaian KP"
                            className="cursor-pointer hover:opacity-80 transition"
                          >
                            <Badge s={compStatus} />
                          </button>
                        ) : (
                          <Badge s="NONE" />
                        )}
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {letterGrade ? (
                          <button
                            type="button"
                            disabled={loadingGradeNim === s.nim}
                            onClick={() => void handleOpenGradePdf(s)}
                            title="Pratinjau Form Nilai KP"
                            className="inline-flex items-center gap-1 font-bold text-[#0038BC] hover:underline disabled:opacity-50 cursor-pointer"
                          >
                            {loadingGradeNim === s.nim && (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            )}
                            <span>{letterGrade}</span>
                          </button>
                        ) : (
                          <span className="text-slate-400 font-normal">-</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => nav(`${basePath}/${encodedNim}/pendaftaran`)}
                          className={staffBtnCls.outlineBlueSm}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Detail
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <StaffFileReaderModal preview={gradePreview} onClose={handleCloseGradePreview} />
        <ActionPopup popup={popup} onClose={closePopup} />
      </DsSectionCard>
    </div>
  );
}
