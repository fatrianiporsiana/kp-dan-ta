import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Award, CheckCircle2, Eye, Search } from 'lucide-react';
import { Alert, Badge } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import { resolveKpTrackLabel } from './penilaianKp';
import { DosenLoadError, DosenLoadingCard, useDosenKpSnapshot } from './shared';

type GradeListFilter = 'ALL' | 'READY' | 'GRADED';

const fieldCls =
  'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition';

const detailBtnCls =
  'inline-flex items-center gap-1.5 rounded-xl border border-[#0038BC]/25 bg-white hover:bg-[#0038BC]/10 px-3 py-1.5 text-xs font-bold text-[#0038BC] cursor-pointer transition';

const cardSurfaceCls =
  'p-5 sm:p-6 space-y-5 border border-slate-200 bg-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.12)]';

export function DosenNilaiListPage() {
  const nav = useNavigate();
  const { data, loading, error, reload } = useDosenKpSnapshot();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<GradeListFilter>('ALL');

  const eligibleAdvisees = useMemo(
    () =>
      (data?.nilaiAdvisees ?? data?.advisees ?? []).filter(
        (m) => m.canGrade || Boolean(m.grade?.gradeLetter),
      ),
    [data?.nilaiAdvisees, data?.advisees],
  );

  const filteredAdvisees = useMemo(() => {
    const q = query.trim().toLowerCase();
    return eligibleAdvisees.filter((m) => {
      const hasGrade = Boolean(m.grade?.gradeLetter);
      if (statusFilter === 'READY' && (!m.canGrade || hasGrade)) return false;
      if (statusFilter === 'GRADED' && !hasGrade) return false;

      if (!q) return true;
      return [m.nim, m.name, m.company, m.title, m.jalurKp]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [eligibleAdvisees, query, statusFilter]);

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

  return (
    <DsSectionCard className={cardSurfaceCls}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <span
            className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
            style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
          >
            <Award className="h-5 w-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
          </span>
          <div>
            <h2 className="font-bold text-xl text-[#0038BC] leading-tight">
              Penilaian KP
            </h2>
          </div>
        </div>
        <span className="rounded-full bg-[#eef2fa] border border-[#0038BC]/20 px-3 py-1 text-xs font-bold text-[#0038BC] tabular-nums">
          Total: {eligibleAdvisees.length}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-8 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari NIM, nama mahasiswa, instansi, atau topik KP..."
            className={`${fieldCls} pl-10`}
          />
        </div>
        <div className="md:col-span-4">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as GradeListFilter)}
            aria-label="Filter status penilaian"
            className={fieldCls}
          >
            <option value="ALL">Semua Status</option>
            <option value="READY">Menunggu</option>
            <option value="GRADED">Dinilai</option>
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-[#0038BC] font-bold">
              <th className="py-3 px-3 w-12 text-center">No</th>
              <th className="py-3 px-3">Mahasiswa</th>
              <th className="py-3 px-3">Instansi &amp; Topik</th>
              <th className="py-3 px-3">Jalur</th>
              <th className="py-3 px-3">Status Nilai</th>
              <th className="py-3 px-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredAdvisees.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 px-3">
                  <Alert t="info">
                    Tidak ada mahasiswa bimbingan yang cocok dengan pencarian atau filter.
                  </Alert>
                </td>
              </tr>
            ) : (
              filteredAdvisees.map((m, idx) => {
                const hasGrade = Boolean(m.grade?.gradeLetter);
                return (
                  <tr
                    key={m.nim}
                    className="hover:bg-[#eef2fa]/35 transition-colors align-middle"
                  >
                    <td className="py-3.5 px-3 text-center font-semibold text-slate-400 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-3">
                      <button
                        type="button"
                        onClick={() => nav(`/app/nilai-kp/${encodeURIComponent(m.nim)}`)}
                        className="font-bold text-slate-900 hover:text-[#0038BC] hover:underline text-left cursor-pointer block leading-snug"
                      >
                        {m.name}
                      </button>
                      <span className="font-mono text-xs text-slate-500">{m.nim}</span>
                    </td>
                    <td className="py-3.5 px-3 max-w-64">
                      <p className="font-medium text-slate-800 line-clamp-1">
                        {m.company || '-'}
                      </p>
                      <p className="text-xs text-slate-500 line-clamp-1">
                        {m.title || '-'}
                      </p>
                      <span className="text-[11px] text-slate-400">
                        T1: {m.c1Status || 'NONE'} • T2: {m.c2Status || 'NONE'}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span className="rounded-full bg-[#eef2fa] border border-[#0038BC]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#0038BC]">
                        {resolveKpTrackLabel(m.trackType)}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      {hasGrade ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 tabular-nums">
                          <CheckCircle2 className="w-3 h-3" />
                          {m.grade?.gradeLetter}
                          {m.grade?.score !== undefined ? ` (${m.grade.score})` : ''}
                        </span>
                      ) : (
                        <Badge s="APPROVED" />
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => nav(`/app/nilai-kp/${encodeURIComponent(m.nim)}`)}
                        className={detailBtnCls}
                      >
                        <Eye className="w-3.5 h-3.5 text-[#EF8F00]" />
                        {hasGrade ? 'Detail' : 'Input Nilai'}
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </DsSectionCard>
  );
}
