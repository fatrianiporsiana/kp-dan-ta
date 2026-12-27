import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, Download, Eye, RotateCcw, Search } from 'lucide-react';
import { DsSectionCard } from '../../../components/DesignSystem';
import { Badge, Alert } from '../../../components/ui';
import {
  downloadPenilaianPdf,
  getCompletionStage,
  resolveKpGradeDocument,
  type StoredKpGradePayload,
} from './api';
import {
  GradeDocumentPreviewModal,
  LoadError,
  StaffLoadingCard,
  staffBtnCls,
  useSnapshot,
} from './shared';

type StatusFilter =
  | 'ALL'
  | 'REG_PENDING'
  | 'REG_APPROVED'
  | 'EXT_PENDING'
  | 'COMP_PENDING'
  | 'COMPLETED'
  | 'REJECTED';

export default function KpiSummary() {
  const nav = useNavigate();
  const { data, loading, error, reload } = useSnapshot();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [gradePreview, setGradePreview] = useState<StoredKpGradePayload | null>(null);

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
                  const gradeDoc = resolveKpGradeDocument(s);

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
                          onClick={() => nav(`/app/rekap-kp/${encodedNim}/pendaftaran`)}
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
                          onClick={() => nav(`/app/rekap-kp/${encodedNim}/pendaftaran`)}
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
                            onClick={() => nav(`/app/rekap-kp/${encodedNim}/perpanjangan`)}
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
                            onClick={() => nav(`/app/rekap-kp/${encodedNim}/penyelesaian`)}
                            title="Lihat detail Penyelesaian KP"
                            className="cursor-pointer hover:opacity-80 transition"
                          >
                            <Badge s={compStatus} />
                          </button>
                        ) : (
                          <Badge s="NONE" />
                        )}
                      </td>
                      <td className="py-3.5 px-3 font-bold text-[#0038BC] whitespace-nowrap">
                        {letterGrade ? (
                          <button
                            type="button"
                            onClick={() => nav(`/app/rekap-kp/${encodedNim}/nilai`)}
                            title="Lihat Form Nilai KP & Rincian Penilaian"
                            className="inline-flex items-center justify-center rounded-lg border border-[#0038BC]/25 bg-[#eef2fa] hover:bg-[#0038BC] hover:text-white px-2.5 py-0.5 text-xs font-extrabold text-[#0038BC] cursor-pointer transition"
                          >
                            {letterGrade}
                          </button>
                        ) : (
                          '-'
                        )}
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
                            onClick={() => nav(`/app/rekap-kp/${encodedNim}/pendaftaran`)}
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
