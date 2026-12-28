import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ClipboardCheck, Eye, RotateCcw, Search } from 'lucide-react';
import { Alert, Badge } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import { LoadError, StaffLoadingCard, staffBtnCls, useSnapshot } from './shared';
import { RegistrationDetail } from './RegistrationDetail';

function formatTrackLabel(track?: string): string {
  return track === 'JURNAL' ? 'Jurnal Mandiri' : 'Skripsi';
}

export default function Verify() {
  const { data, loading, error, reload } = useSnapshot();
  const [searchParams, setSearchParams] = useSearchParams();
  const nimParam = searchParams.get('nim');
  const [selectedNim, setSelectedNim] = useState<string | null>(nimParam);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [trackFilter, setTrackFilter] = useState('ALL');

  useEffect(() => {
    setSelectedNim(nimParam);
  }, [nimParam]);

  const openDetail = (nim: string) => {
    setSelectedNim(nim);
    setSearchParams({ nim });
  };

  const closeDetail = () => {
    setSelectedNim(null);
    setSearchParams({});
  };

  const applicants = useMemo(
    () => (data?.students ?? []).filter((s) => s.regStatus && s.regStatus !== 'NONE'),
    [data?.students],
  );

  const statusOptions = useMemo(() => {
    return Array.from(
      new Set(applicants.map((s) => String(s.regStatus || '').toUpperCase()).filter(Boolean)),
    );
  }, [applicants]);

  const trackOptions = useMemo(() => {
    return Array.from(
      new Set(applicants.map((s) => formatTrackLabel(s.track)).filter(Boolean)),
    );
  }, [applicants]);

  const filteredApplicants = useMemo(() => {
    const q = query.trim().toLowerCase();
    return applicants.filter((s) => {
      const status = String(s.regStatus || '').toUpperCase();
      const trackLabel = formatTrackLabel(s.track);
      const title = String(s.title || '').toLowerCase();
      const name = String(s.name || '').toLowerCase();
      const nim = String(s.nim || '').toLowerCase();

      if (statusFilter !== 'ALL' && status !== statusFilter) return false;
      if (trackFilter !== 'ALL' && trackLabel !== trackFilter) return false;
      if (!q) return true;
      return name.includes(q) || nim.includes(q) || title.includes(q);
    });
  }, [applicants, query, statusFilter, trackFilter]);

  const hasActiveFilter =
    query.trim() !== '' || statusFilter !== 'ALL' || trackFilter !== 'ALL';

  const resetFilters = () => {
    setQuery('');
    setStatusFilter('ALL');
    setTrackFilter('ALL');
  };

  if (loading) {
    return <StaffLoadingCard text="Memuat data pendaftaran TA…" />;
  }

  if (error || !data) {
    return <LoadError message={error || 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  if (selectedNim) {
    const targetStudent = data.students.find((s) => s.nim === selectedNim);
    if (targetStudent) {
      return (
        <RegistrationDetail
          student={targetStudent}
          allStudents={data.students}
          lecturers={data.lecturers}
          documentSettings={data.documentSettings}
          onBack={closeDetail}
          onReload={() => reload(true)}
        />
      );
    }
  }

  return (
    <DsSectionCard className="p-5 sm:p-6 space-y-5 border border-[#EEEEEE] bg-white rounded-3xl shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEEEEE] pb-4">
        <div className="flex items-center gap-3">
          <span
            className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
            style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
          >
            <ClipboardCheck className="h-5 w-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
          </span>
          <div>
            <h2 className="font-bold text-xl text-[#0038BC] leading-tight">Pendaftaran TA</h2>
          </div>
        </div>
        <span className="rounded-full bg-[#eef2fa] border border-[#0038BC]/20 px-3 py-1 text-xs font-bold text-[#0038BC] tabular-nums">
          Total: {filteredApplicants.length}
        </span>
      </div>

      <div className="space-y-2.5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari NIM, nama mahasiswa, atau topik..."
              className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter status pendaftaran"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
            >
              <option value="ALL">Semua Status</option>
              {statusOptions.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={trackFilter}
              onChange={(e) => setTrackFilter(e.target.value)}
              aria-label="Filter jalur TA"
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
            >
              <option value="ALL">Semua Jalur</option>
              {trackOptions.map((tr) => (
                <option key={tr} value={tr}>
                  {tr}
                </option>
              ))}
            </select>
          </div>
        </div>

        {hasActiveFilter && (
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600">
              Menampilkan <b className="text-[#0038BC]">{filteredApplicants.length}</b> dari{' '}
              <b className="text-slate-800">{applicants.length}</b> pendaftar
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

      {applicants.length === 0 ? (
        <Alert>Belum ada pendaftaran TA dari mahasiswa.</Alert>
      ) : filteredApplicants.length === 0 ? (
        <Alert t="info">Tidak ada mahasiswa yang cocok dengan pencarian atau filter.</Alert>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#EEEEEE]">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="bg-[#EEEEEE]/60 border-b border-[#EEEEEE] text-[#0038BC] font-bold">
                <th className="py-3 px-3 w-12 text-center">No</th>
                <th className="py-3 px-3 text-center">Mahasiswa (Nama/NPM)</th>
                <th className="py-3 px-3 text-center">Jalur</th>
                <th className="py-3 px-3 text-center">Topik</th>
                <th className="py-3 px-3 text-center">Status</th>
                <th className="py-3 px-3 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEEEEE]">
              {filteredApplicants.map((s, idx) => (
                <tr key={s.nim} className="hover:bg-[#eef2fa]/35 transition-colors align-middle">
                  <td className="py-3.5 px-3 text-center font-semibold text-slate-400 tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="py-3.5 px-3">
                    <button
                      type="button"
                      onClick={() => openDetail(s.nim)}
                      className="font-bold text-slate-900 hover:text-[#0038BC] hover:underline text-left cursor-pointer block leading-snug"
                    >
                      {s.name}
                    </button>
                    <span className="font-mono text-xs text-slate-500">{s.nim}</span>
                  </td>
                  <td className="py-3.5 px-3 text-center whitespace-nowrap">
                    <span className="font-medium text-slate-800">{formatTrackLabel(s.track)}</span>
                    <span className="block text-[11px] text-slate-500">Reg. {s.regular}</span>
                  </td>
                  <td className="py-3.5 px-3 text-slate-600 max-w-64">
                    <span className="line-clamp-2">{s.title || '-'}</span>
                  </td>
                  <td className="py-3.5 px-3 text-center whitespace-nowrap">
                    <Badge s={s.regStatus} />
                  </td>
                  <td className="py-3.5 px-3 text-center whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openDetail(s.nim)}
                      className={staffBtnCls.outlineBlueSm}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Detail
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DsSectionCard>
  );
}
