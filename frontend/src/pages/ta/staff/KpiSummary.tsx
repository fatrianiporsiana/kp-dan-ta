import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BarChart3, Download, Eye, Search } from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { Alert, Badge } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import { TaGradePreviewModal } from '../TaFormPreviewModal';
import { downloadTaPenilaianPdf, type TaGradeDocData } from '../taDocumentsPdf';
import { getTaCompletionStage, resolveTaGradeDocument } from './api';
import { RegistrationDetail } from './RegistrationDetail';
import {
  COMPLETION_STAGE_LABELS,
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
  | 'DEF_PENDING'
  | 'DEF_SCHEDULED'
  | 'COMP_PENDING'
  | 'COMPLETED'
  | 'REJECTED';

export default function KpiSummary() {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedNim = searchParams.get('nim');
  const { data, loading, error, reload } = useSnapshot();
  const { popup, showError, closePopup } = useActionPopup();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [gradePreview, setGradePreview] = useState<TaGradeDocData | null>(null);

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
  }, [students, query, statusFilter]);

  if (loading) {
    return <StaffLoadingCard text="Memuat rekap proses TA…" />;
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
          contextLabel="Detail Rekap TA"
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
            <h2 className="font-bold text-lg text-[#1d399c]">Rekap Proses TA Mahasiswa</h2>
            <p className="text-xs text-slate-500">
              Rangkuman seluruh tahapan pendaftaran, perpanjangan, sidang, penyelesaian, hingga nilai TA mahasiswa.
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
            placeholder="Cari NIM, nama mahasiswa, judul TA, atau dosen pembimbing..."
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
      </div>

      {filtered.length === 0 ? (
        <Alert t="info">Tidak ada data mahasiswa yang cocok dengan pencarian/filter.</Alert>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[#1d399c]">
                <th className="py-3 px-3 font-bold">Mahasiswa</th>
                <th className="py-3 px-3 font-bold">Jalur &amp; Topik TA</th>
                <th className="py-3 px-3 font-bold">Pembimbing</th>
                <th className="py-3 px-3 font-bold">Pendaftaran</th>
                <th className="py-3 px-3 font-bold">Perpanjangan</th>
                <th className="py-3 px-3 font-bold">Sidang</th>
                <th className="py-3 px-3 font-bold">Penyelesaian</th>
                <th className="py-3 px-3 font-bold">Nilai</th>
                <th className="py-3 px-3 font-bold text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {filtered.map((s) => {
                const compStage = getTaCompletionStage(s);
                const compStatus =
                  s.c2Status && s.c2Status !== 'NONE'
                    ? s.c2Status
                    : s.c1Status && s.c1Status !== 'NONE'
                    ? s.c1Status
                    : 'NONE';
                const gradeDoc = resolveTaGradeDocument(s);
                const gradeLabel = s.grade
                  ? `${s.grade.gradeLetter} (${s.grade.score.toFixed(1)})`
                  : '-';

                return (
                  <tr key={s.nim} className="hover:bg-blue-50/60 transition-colors">
                    <td className="py-3 px-3">
                      <p className="font-bold text-slate-900">{s.name}</p>
                      <p className="font-mono text-[11px] text-slate-500">{s.nim}</p>
                    </td>
                    <td className="py-3 px-3 max-w-xs">
                      <p className="font-semibold text-slate-800">
                        {s.track === 'JURNAL' ? 'Jurnal Mandiri' : 'Skripsi'} · Reg. {s.regular}
                      </p>
                      <p className="text-slate-500 truncate">{s.title || '-'}</p>
                    </td>
                    <td className="py-3 px-3 text-slate-700">
                      <p className="font-medium">{s.mainSupervisor?.name || '-'}</p>
                      {s.coSupervisor && (
                        <p className="text-[11px] text-slate-500">Co: {s.coSupervisor.name}</p>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <Badge s={s.regStatus} />
                    </td>
                    <td className="py-3 px-3">
                      {s.extStatus && s.extStatus !== 'NONE' ? (
                        <Badge s={s.extStatus} />
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      {s.defenseStatus && s.defenseStatus !== 'NONE' ? (
                        <div className="space-y-0.5">
                          <Badge s={s.defenseStatus} />
                          {s.schedule && (
                            <p className="text-[10px] text-slate-500">{s.schedule.date}</p>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      {compStage !== 'NONE' ? (
                        <div className="space-y-0.5">
                          <Badge s={compStatus} />
                          <p className="text-[10px] text-slate-500">
                            {COMPLETION_STAGE_LABELS[compStage]}
                          </p>
                        </div>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-800">{gradeLabel}</td>
                    <td className="py-3 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {gradeDoc && (
                          <>
                            <button
                              type="button"
                              onClick={() => setGradePreview(gradeDoc)}
                              className={staffBtnCls.iconBlue}
                              title="Pratinjau Form Nilai"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const ok = downloadTaPenilaianPdf(gradeDoc, true);
                                if (!ok) {
                                  showError(
                                    'Pop-up Diblokir',
                                    'Izinkan pop-up browser untuk mengunduh PDF nilai.',
                                  );
                                }
                              }}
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

      <TaGradePreviewModal doc={gradePreview} onClose={() => setGradePreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </DsSectionCard>
  );
}
