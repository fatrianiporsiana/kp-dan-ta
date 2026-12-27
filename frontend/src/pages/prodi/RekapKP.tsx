import { useState } from 'react';
import { Briefcase, RotateCcw, Search } from 'lucide-react';
import { DsSectionCard } from '../../components/DesignSystem';
import {
  Alert,
  GradeBadge,
  LecturerCell,
  LoadError,
  PageLoader,
  StageBadge,
  useFilteredRows,
  useSnapshot,
} from './shared';

export default function RekapKP() {
  const { data, loading, error, reload } = useSnapshot();
  const [search, setSearch] = useState('');
  const [filterStage, setFilterStage] = useState('');

  const rows = data?.rekapKP ?? [];
  const filtered = useFilteredRows(rows, search, 'stage', filterStage);

  const hasActiveFilter = search.trim() !== '' || filterStage !== '';

  const resetFilters = () => {
    setSearch('');
    setFilterStage('');
  };

  if (loading) return <PageLoader label="Memuat rekap KP…" />;
  if (error || !data) {
    return <LoadError message={error ?? 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  return (
    <DsSectionCard className="p-5 sm:p-6 space-y-5 border border-slate-200 bg-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.12)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <span
            className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
            style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
          >
            <Briefcase className="h-5 w-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
          </span>
          <div>
            <h2 className="font-bold text-xl text-[#0038BC] leading-tight">Rekap KP</h2>
          </div>
        </div>
        <span className="rounded-full bg-[#eef2fa] border border-[#0038BC]/20 px-3 py-1 text-xs font-bold text-[#0038BC] tabular-nums">
          Total: {filtered.length}
        </span>
      </div>

      {rows.length > 0 && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-8 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari NIM atau nama mahasiswa..."
                className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
              />
            </div>

            <div className="md:col-span-4">
              <select
                aria-label="Filter tahap KP"
                value={filterStage}
                onChange={(e) => setFilterStage(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
              >
                <option value="">Semua Tahap</option>
                <option value="PENDAFTARAN">Pendaftaran</option>
                <option value="BIMBINGAN">Bimbingan</option>
                <option value="PENYELESAIAN">Penyelesaian</option>
                <option value="SELESAI">Selesai</option>
              </select>
            </div>
          </div>

          {hasActiveFilter && (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-600">
                Menampilkan <b className="text-[#0038BC]">{filtered.length}</b> dari{' '}
                <b className="text-slate-800">{rows.length}</b> mahasiswa
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 rounded-lg border border-[#EF8F00]/50 bg-white px-2.5 py-1 font-semibold text-[#EF8F00] hover:bg-[#FDF5EC] transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          )}
        </div>
      )}

      {rows.length === 0 ? (
        <Alert tone="info">Belum ada data rekap Kerja Praktek dari server.</Alert>
      ) : filtered.length === 0 ? (
        <Alert tone="info">Tidak ada data rekap yang cocok dengan pencarian atau filter.</Alert>
      ) : (
        <>
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[#0038BC] font-bold">
                  <th className="py-3 px-3 w-12 text-center">No</th>
                  <th className="py-3 px-3">Mahasiswa</th>
                  <th className="py-3 px-3">Instansi</th>
                  <th className="py-3 px-3">Bidang</th>
                  <th className="py-3 px-3">Pembimbing</th>
                  <th className="py-3 px-3">Tahap</th>
                  <th className="py-3 px-3 text-center">Nilai</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((r, idx) => (
                  <tr
                    key={r.nim}
                    className="hover:bg-[#eef2fa]/35 transition-colors align-middle"
                  >
                    <td className="py-3.5 px-3 text-center font-semibold text-slate-400 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-3">
                      <p className="font-bold text-slate-900 leading-snug">{r.name}</p>
                      <span className="font-mono text-xs text-slate-500">{r.nim}</span>
                    </td>
                    <td className="py-3.5 px-3 font-medium text-slate-800 max-w-52">
                      <span className="line-clamp-2">{r.company}</span>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-slate-600">{r.field}</td>
                    <td className="py-3.5 px-3">
                      <div className="space-y-1">
                        <LecturerCell lecturer={r.supervisor} />
                        {r.fieldSupervisor && (
                          <p
                            className="text-xs text-slate-500 truncate max-w-44"
                            title={r.fieldSupervisor}
                          >
                            Lapangan: {r.fieldSupervisor}
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <StageBadge stage={r.stage} />
                    </td>
                    <td className="py-3.5 px-3 text-center whitespace-nowrap">
                      {r.finalScore != null ? (
                        <div className="inline-flex items-center gap-1.5">
                          <span className="text-sm font-extrabold text-[#0038BC] tabular-nums">
                            {r.finalScore}
                          </span>
                          <GradeBadge grade={r.grade} />
                        </div>
                      ) : (
                        <GradeBadge grade={r.grade} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="lg:hidden space-y-3">
            {filtered.map((r, idx) => (
              <div
                key={r.nim}
                className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900">
                      <span className="text-[#0038BC] mr-1.5 tabular-nums">{idx + 1}.</span>
                      {r.name}
                    </p>
                    <p className="font-mono text-xs text-slate-500">{r.nim}</p>
                  </div>
                  <StageBadge stage={r.stage} />
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <p className="text-slate-500">Instansi</p>
                    <p className="font-medium text-slate-800">{r.company}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Bidang</p>
                    <p className="text-slate-800">{r.field}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Nilai</p>
                    <div className="flex items-center gap-1.5 text-slate-800 font-bold">
                      <span>{r.finalScore ?? '-'}</span>
                      <GradeBadge grade={r.grade} />
                    </div>
                  </div>
                </div>
                <div className="border-t border-slate-100 pt-2">
                  <p className="text-xs text-slate-500 mb-1">Pembimbing</p>
                  <LecturerCell lecturer={r.supervisor} />
                  {r.fieldSupervisor && (
                    <p className="text-xs text-slate-500 mt-1">
                      Lapangan: {r.fieldSupervisor}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </DsSectionCard>
  );
}
