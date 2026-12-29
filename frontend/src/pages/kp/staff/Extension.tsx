import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarClock, Eye, RotateCcw, Search } from 'lucide-react';
import { Badge, Alert } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import { LoadError, StaffLoadingCard, staffBtnCls, useSnapshot } from './shared';

type ExtFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';

export default function Extension() {
  const nav = useNavigate();
  const { data, loading, error, reload } = useSnapshot();
  const [searchParams] = useSearchParams();
  const targetNim = searchParams.get('nim');
  const targetId = searchParams.get('id');

  useEffect(() => {
    if (!data?.students || (!targetNim && !targetId)) return;
    const match =
      (targetNim ? data.students.find((s) => s.nim === targetNim) : undefined) ??
      (targetId
        ? data.students.find(
            (s) => s.extData?.extId === targetId || s.regData?.pendaftaranId === targetId,
          )
        : undefined);
    if (match) {
      nav(`/app/perpanjangan-kp/${encodeURIComponent(match.nim)}`, { replace: true });
    }
  }, [data?.students, targetNim, targetId, nav]);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ExtFilter>('ALL');

  const allExtensions = useMemo(
    () => (data?.students ?? []).filter((s) => s.extStatus && s.extStatus !== 'NONE'),
    [data?.students],
  );

  const extensionStudents = useMemo(() => {
    const q = query.trim().toLowerCase();

    return allExtensions.filter((s) => {
      if (statusFilter !== 'ALL' && s.extStatus !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        s.nim,
        s.name,
        s.company,
        s.fieldSupervisor,
        s.regData?.judul,
        s.extData?.alasan,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [allExtensions, query, statusFilter]);

  const hasActiveFilter = query.trim() !== '' || statusFilter !== 'ALL';

  const resetFilters = () => {
    setQuery('');
    setStatusFilter('ALL');
  };

  if (loading) {
    return <StaffLoadingCard text="Memuat pengajuan perpanjangan…" />;
  }

  if (error || !data) {
    return <LoadError message={error || 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  const goToDetail = (nim: string) => {
    nav(`/app/perpanjangan-kp/${encodeURIComponent(nim)}`);
  };

  const pendingCount = allExtensions.filter((s) => s.extStatus === 'PENDING').length;

  return (
    <div className="space-y-4">
      <DsSectionCard className="p-5 sm:p-6 space-y-5 border border-slate-200 bg-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.12)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <span
              className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
              style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
            >
              <CalendarClock className="h-5 w-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
            </span>
            <div>
              <h2 className="font-bold text-xl text-[#0038BC] leading-tight">
                Perpanjangan Kerja Praktek
              </h2>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#FDF5EC] border border-[#EF8F00]/30 px-3 py-1 text-xs font-bold text-[#EF8F00] tabular-nums">
              Menunggu: {pendingCount}
            </span>
            <span className="rounded-full bg-[#eef2fa] border border-[#0038BC]/20 px-3 py-1 text-xs font-bold text-[#0038BC] tabular-nums">
              Total: {extensionStudents.length}
            </span>
          </div>
        </div>

        {allExtensions.length > 0 && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-8 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari NIM, nama mahasiswa, instansi, topik, atau alasan perpanjangan..."
                  className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
                />
              </div>
              <div className="md:col-span-4">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as ExtFilter)}
                  aria-label="Filter status perpanjangan"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
                >
                  <option value="ALL">Semua Status</option>
                  <option value="PENDING">Menunggu Verifikasi</option>
                  <option value="APPROVED">Disetujui</option>
                  <option value="REJECTED">Ditolak</option>
                </select>
              </div>
            </div>

            {hasActiveFilter && (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-600">
                  Menampilkan <b className="text-[#0038BC]">{extensionStudents.length}</b> dari{' '}
                  <b className="text-slate-800">{allExtensions.length}</b> pengajuan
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

        {allExtensions.length === 0 ? (
          <Alert>Belum ada pengajuan perpanjangan KP dari mahasiswa.</Alert>
        ) : extensionStudents.length === 0 ? (
          <Alert t="info">Tidak ada pengajuan perpanjangan yang cocok dengan filter.</Alert>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[#0038BC] font-bold">
                  <th className="py-3 px-3 w-12 text-center">No</th>
                  <th className="py-3 px-3">Mahasiswa (Nama/NPM)</th>
                  <th className="py-3 px-3">Instansi</th>
                  <th className="py-3 px-3">Alasan</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {extensionStudents.map((s, idx) => {
                  const isHighlighted = targetNim === s.nim;
                  return (
                    <tr
                      key={s.nim}
                      className={`transition-colors align-middle ${
                        isHighlighted ? 'bg-[#eef2fa]/70' : 'hover:bg-[#eef2fa]/35'
                      }`}
                    >
                      <td className="py-3.5 px-3 text-center font-semibold text-slate-400 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3.5 px-3">
                        <button
                          type="button"
                          onClick={() => goToDetail(s.nim)}
                          className="font-bold text-slate-900 hover:text-[#0038BC] hover:underline text-left cursor-pointer block leading-snug"
                        >
                          {s.name}
                        </button>
                        <span className="font-mono text-xs text-slate-500">{s.nim}</span>
                      </td>
                      <td className="py-3.5 px-3 font-medium text-slate-800 max-w-52">
                        <span className="line-clamp-2">{s.company || '-'}</span>
                      </td>
                      <td className="py-3.5 px-3 text-slate-600 max-w-64">
                        <span className="line-clamp-2">{s.extData?.alasan || '-'}</span>
                      </td>
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        {s.extStatus && <Badge s={s.extStatus} />}
                      </td>
                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => goToDetail(s.nim)}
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
      </DsSectionCard>
    </div>
  );
}
