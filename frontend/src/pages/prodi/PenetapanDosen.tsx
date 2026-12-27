import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, RotateCcw, Search, UserCheck } from 'lucide-react';
import { DsSectionCard } from '../../components/DesignSystem';
import { prodiApi, type PendingKpSupervisorAcc } from './api';
import {
  Alert,
  LoadError,
  PageLoader,
  useDebounce,
} from './shared';

type StatusFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';
type JalurFilter = 'ALL' | 'rekognisi' | 'non_rekognisi';

export default function PenetapanDosen() {
  const nav = useNavigate();

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [jalurFilter, setJalurFilter] = useState<JalurFilter>('ALL');

  const initialCached = prodiApi.getCachedKpPlottingList({
    q: '',
    status: 'ALL',
    jalur: 'ALL',
  });
  const [items, setItems] = useState<PendingKpSupervisorAcc[]>(
    initialCached?.items ?? [],
  );
  const [loading, setLoading] = useState(!initialCached);
  const [error, setError] = useState<string | null>(null);
  const isMountedRef = useRef(true);

  const loadList = useCallback(
    async (force = false) => {
      try {
        setError(null);
        const res = await prodiApi.getKpPlottingList(
          {
            q: debouncedSearch,
            status: statusFilter,
            jalur: jalurFilter,
          },
          { force },
        );
        if (isMountedRef.current) {
          setItems(res.items);
        }
      } catch (e) {
        if (isMountedRef.current) {
          setError(
            e instanceof Error
              ? e.message
              : 'Gagal memuat daftar plotting pembimbing KP dari server.',
          );
        }
      } finally {
        if (isMountedRef.current) {
          setLoading(false);
        }
      }
    },
    [debouncedSearch, statusFilter, jalurFilter],
  );

  useEffect(() => {
    isMountedRef.current = true;
    void loadList(false);
    return () => {
      isMountedRef.current = false;
    };
  }, [loadList]);

  useEffect(() => {
    let scheduled = false;
    const onMutated = () => {
      if (scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        void loadList(false);
      });
    };
    window.addEventListener('kp:prodi-mutated', onMutated);
    return () => window.removeEventListener('kp:prodi-mutated', onMutated);
  }, [loadList]);

  const hasActiveFilter =
    search.trim().length > 0 || statusFilter !== 'ALL' || jalurFilter !== 'ALL';

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
    setJalurFilter('ALL');
  };

  const openDetail = (nim: string) => {
    nav(`/app/prodi/penetapan-dosen/${encodeURIComponent(nim)}`);
  };

  if (loading) return <PageLoader label="Memuat data plotting…" />;
  if (error) {
    return <LoadError message={error} onRetry={() => void loadList(true)} />;
  }

  return (
    <DsSectionCard className="p-5 sm:p-6 space-y-5 border border-slate-200 bg-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.12)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <span
            className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
            style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
          >
            <UserCheck className="h-5 w-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
          </span>
          <div>
            <h2 className="font-bold text-xl text-[#0038BC] leading-tight">Plotting</h2>
          </div>
        </div>
        <span className="rounded-full bg-[#eef2fa] border border-[#0038BC]/20 px-3 py-1 text-xs font-bold text-[#0038BC] tabular-nums">
          Total: {items.length}
        </span>
      </div>

      <div className="space-y-2.5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari NIM, nama mahasiswa, instansi, atau dosen..."
              className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter status plotting"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
            >
              <option value="ALL">Semua Status</option>
              <option value="PENDING">Menunggu</option>
              <option value="APPROVED">Disetujui</option>
              <option value="REJECTED">Ditolak</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter jalur KP"
              value={jalurFilter}
              onChange={(e) => setJalurFilter(e.target.value as JalurFilter)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
            >
              <option value="ALL">Semua Jalur</option>
              <option value="rekognisi">Rekognisi</option>
              <option value="non_rekognisi">Non-Rekognisi</option>
            </select>
          </div>
        </div>

        {hasActiveFilter && (
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600">
              Menampilkan <b className="text-[#0038BC]">{items.length}</b> data plotting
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

      {items.length === 0 ? (
        <Alert tone="info">
          {hasActiveFilter
            ? 'Tidak ada mahasiswa yang cocok dengan pencarian atau filter.'
            : 'Belum ada pendaftaran KP yang lolos verifikasi Staff untuk ditetapkan pembimbingnya.'}
        </Alert>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[#0038BC] font-bold">
                <th className="py-3 px-3 w-12 text-center">No</th>
                <th className="py-3 px-3">Mahasiswa (Nama/NPM)</th>
                <th className="py-3 px-3">Jalur KP</th>
                <th className="py-3 px-3">Usulan Pembimbing 1 &amp; 2</th>
                <th className="py-3 px-3">Pembimbing Ditetapkan</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item, idx) => {
                const statusBadge =
                  item.prodiApprovalStatus === 'APPROVED'
                    ? {
                        label: 'Disetujui',
                        cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
                      }
                    : item.prodiApprovalStatus === 'REJECTED'
                    ? {
                        label: 'Ditolak',
                        cls: 'bg-red-50 text-red-700 border-red-200',
                      }
                    : {
                        label: 'Menunggu Penetapan',
                        cls: 'bg-amber-50 text-amber-700 border-amber-200',
                      };

                return (
                  <tr
                    key={item.nim}
                    className="hover:bg-[#eef2fa]/35 transition-colors align-middle"
                  >
                    <td className="py-3.5 px-3 text-center font-semibold text-slate-400 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-3">
                      <button
                        type="button"
                        onClick={() => openDetail(item.nim)}
                        className="font-bold text-slate-900 hover:text-[#0038BC] hover:underline text-left cursor-pointer block leading-snug"
                      >
                        {item.name}
                      </button>
                      <span className="font-mono text-xs text-slate-500">{item.nim}</span>
                    </td>
                    <td className="py-3.5 px-3 text-slate-700 whitespace-nowrap">
                      {item.jalurKp}
                    </td>
                    <td className="py-3.5 px-3 text-xs text-slate-700">
                      <div>1. {item.proposedDosen || '-'}</div>
                      <div className="text-slate-500">2. {item.proposedDosen2 || '-'}</div>
                    </td>
                    <td className="py-3.5 px-3 text-xs font-semibold text-[#0038BC]">
                      {item.assignedDosen || '-'}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadge.cls}`}
                      >
                        {statusBadge.label}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openDetail(item.nim)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#0038BC]/30 bg-white px-3 py-1.5 text-xs font-bold text-[#0038BC] hover:bg-[#0038BC] hover:text-white transition cursor-pointer"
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
  );
}
