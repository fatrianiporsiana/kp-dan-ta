
import { useMemo, useState } from 'react';
import { Award, Download, Eye, Search } from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { Alert } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import { TaGradePreviewModal } from '../TaFormPreviewModal';
import { downloadTaPenilaianPdf, type TaGradeDocData } from '../taDocumentsPdf';
import { resolveTaGradeDocument } from './api';
import {
  LoadError,
  StaffLoadingCard,
  fmtDate,
  staffBtnCls,
  staffInputCls,
  useSnapshot,
} from './shared';

type GradeFilter = 'ALL' | 'GRADED' | 'PENDING';

export default function Nilai() {
  const { data, loading, error, reload } = useSnapshot();
  const { popup, showError, closePopup } = useActionPopup();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<GradeFilter>('ALL');
  const [gradePreview, setGradePreview] = useState<TaGradeDocData | null>(null);

  const students = useMemo(() => data?.students ?? [], [data]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((s) => {
      const hasGrade = Boolean(s.grade);
      if (filter === 'GRADED' && !hasGrade) return false;
      if (filter === 'PENDING' && hasGrade) return false;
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
  }, [students, query, filter]);

  if (loading) {
    return <StaffLoadingCard text="Memuat data nilai TA…" />;
  }

  if (error || !data) {
    return <LoadError message={error || 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  const gradedCount = students.filter((s) => Boolean(s.grade)).length;

  return (
    <DsSectionCard className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-orange-50 text-[#e07016] p-2.5">
            <Award className="w-5 h-5" />
          </span>
          <div>
            <h2 className="font-bold text-lg text-[#1d399c]">Nilai Tugas Akhir Mahasiswa</h2>
            <p className="text-xs text-slate-500">
              Pantau nilai angka dan huruf mahasiswa TA serta pratinjau atau unduh Form Nilai PDF.
            </p>
          </div>
        </div>
        <span className="text-xs font-bold text-[#1d399c]">
          Sudah Dinilai: {gradedCount} • Total: {students.length}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-8 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari NIM, nama mahasiswa, judul TA, atau nilai huruf..."
            className={`${staffInputCls} pl-9`}
          />
        </div>
        <div className="sm:col-span-4">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value as GradeFilter)}
            className={staffInputCls}
          >
            <option value="ALL">Semua Status</option>
            <option value="GRADED">Sudah Dinilai</option>
            <option value="PENDING">Menunggu Nilai</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <Alert t="info">Tidak ada data nilai mahasiswa yang cocok.</Alert>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[#1d399c]">
                <th className="py-3 px-3 font-bold">Mahasiswa</th>
                <th className="py-3 px-3 font-bold">Topik / Judul TA</th>
                <th className="py-3 px-3 font-bold">Status</th>
                <th className="py-3 px-3 font-bold">Nilai Angka</th>
                <th className="py-3 px-3 font-bold">Nilai Huruf</th>
                <th className="py-3 px-3 font-bold">Penilai</th>
                <th className="py-3 px-3 font-bold text-right">Form Nilai</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {filtered.map((s) => {
                const gradeDoc = resolveTaGradeDocument(s);
                return (
                  <tr key={s.nim} className="hover:bg-blue-50/60 transition-colors">
                    <td className="py-3 px-3">
                      <p className="font-bold text-slate-900">{s.name}</p>
                      <p className="font-mono text-[11px] text-slate-500">{s.nim}</p>
                    </td>
                    <td className="py-3 px-3 max-w-xs">
                      <p className="text-slate-800 font-medium truncate">{s.title || '-'}</p>
                      <p className="text-[11px] text-slate-500">
                        {s.track === 'JURNAL' ? 'Jurnal Mandiri' : 'Skripsi'}
                      </p>
                    </td>
                    <td className="py-3 px-3">
                      {s.grade ? (
                        <span className="inline-flex rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                          Sudah Dinilai
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                          Menunggu
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-bold text-slate-900">
                      {s.grade ? s.grade.score.toFixed(2) : '-'}
                    </td>
                    <td className="py-3 px-3 font-extrabold text-[#1d399c]">
                      {s.grade ? s.grade.gradeLetter : '-'}
                    </td>
                    <td className="py-3 px-3 text-slate-600">
                      {s.grade ? (
                        <div>
                          <p className="font-medium text-slate-800">{s.grade.gradedBy || '-'}</p>
                          <p className="text-[10px] text-slate-400">{fmtDate(s.grade.gradedAt)}</p>
                        </div>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="py-3 px-3 text-right">
                      {gradeDoc ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setGradePreview(gradeDoc)}
                            className={staffBtnCls.outlineBlueSm}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Pratinjau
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
                            className={staffBtnCls.primary}
                          >
                            <Download className="w-3.5 h-3.5" />
                            PDF
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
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
