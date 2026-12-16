import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BarChart3, Download, Eye, Search } from 'lucide-react';
import { DsSectionCard } from '../../../components/DesignSystem';
import { Badge, Alert } from '../../../components/ui';
import {
  downloadPenilaianPdf,
  getCompletionStage,
  resolveKpGradeDocument,
  type StoredKpGradePayload,
} from './api';
import { RegistrationDetail } from './RegistrationDetail';
import {
  GradeDocumentPreviewModal,
  LoadError,
  StaffLoadingCard,
  staffBtnCls,
  staffInputCls,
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
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedNim = searchParams.get('nim');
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

  if (loading) {
    return <StaffLoadingCard text="Memuat rekap proses KP…" />;
  }

  if (error || !data) {
    return <LoadError message={error || 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  if (selectedNim) {
    const targetStudent = students.find((s) => s.nim === selectedNim);
    if (targetStudent) {
      return (
        <RegistrationDetail
          student={targetStudent}
          allStudents={students}
          onBack={() => setSearchParams({})}
          onReload={reload}
          contextLabel="Detail Rekap KP"
        />
      );
    }
  }

  return (
    <DsSectionCard className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-orange-50 text-[#e07016] p-2.5">
            <BarChart3 className="w-5 h-5" />
          </span>
          <div>
            <h2 className="font-bold text-lg text-[#1d399c]">Rekap Proses KP Mahasiswa</h2>
            <p className="text-xs text-slate-500">
              Rangkuman seluruh tahapan pendaftaran, perpanjangan, penyelesaian, hingga nilai KP mahasiswa.
            </p>
          </div>
        </div>
        <span className="text-xs font-bold text-[#1d399c]">
          Menampilkan {filtered.length} dari {students.length} mahasiswa
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-8 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari NIM, nama mahasiswa, instansi, judul, atau dosen pembimbing..."
            className={`${staffInputCls} pl-9`}
          />
        </div>

        <div className="sm:col-span-4">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className={staffInputCls}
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

      {filtered.length === 0 ? (
        <Alert t="info">Tidak ada data mahasiswa yang cocok dengan pencarian/filter.</Alert>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[#1d399c]">
                <th className="py-3 px-3 font-bold">Mahasiswa</th>
                <th className="py-3 px-3 font-bold">Instansi &amp; Topik</th>
                <th className="py-3 px-3 font-bold">Dosen Pembimbing</th>
                <th className="py-3 px-3 font-bold">Pendaftaran</th>
                <th className="py-3 px-3 font-bold">Perpanjangan</th>
                <th className="py-3 px-3 font-bold">Penyelesaian</th>
                <th className="py-3 px-3 font-bold">Nilai</th>
                <th className="py-3 px-3 font-bold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {filtered.map((s) => {
                const dosen = s.assignedDosen || s.regData?.dosen || '-';
                const gradeLabel = s.grade?.gradeLetter
                  ? `${s.grade.gradeLetter}${s.grade.score !== undefined ? ` (${s.grade.score})` : ''}${
                      s.grade.curriculum ? ` · K${s.grade.curriculum}` : ''
                    }`
                  : '-';
                const compStatus =
                  s.c2Status && s.c2Status !== 'NONE'
                    ? s.c2Status
                    : s.c1Status && s.c1Status !== 'NONE'
                    ? s.c1Status
                    : 'NONE';
                const gradeDoc = resolveKpGradeDocument(s);

                return (
                  <tr key={s.nim} className="hover:bg-blue-50/60 transition-colors">
                    <td className="py-3 px-3">
                      <p className="font-bold text-slate-900">{s.name}</p>
                      <p className="font-mono text-[11px] text-slate-500">{s.nim}</p>
                    </td>
                    <td className="py-3 px-3 max-w-xs">
                      <p className="font-semibold text-slate-800">{s.company || '-'}</p>
                      <p className="text-slate-500 truncate">{s.regData?.judul || '-'}</p>
                    </td>
                    <td className="py-3 px-3 text-slate-700">{dosen}</td>
                    <td className="py-3 px-3">
                      <Badge s={s.regStatus || 'NONE'} />
                    </td>
                    <td className="py-3 px-3">
                      <Badge s={s.extStatus || 'NONE'} />
                    </td>
                    <td className="py-3 px-3">
                      <Badge s={compStatus} />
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
      <GradeDocumentPreviewModal detail={gradePreview} onClose={() => setGradePreview(null)} />
    </DsSectionCard>
  );
}
