import { useMemo, useState } from 'react';
import { Eye, Search, X } from 'lucide-react';
import type { Advisee } from './api';
import {
  Button,
  Card,
  EmptyState,
  LoadError,
  Page,
  PageHeader,
  PageLoader,
  RoleBapStatusRow,
  StageBadge,
  fmtDate,
  useSnapshot,
} from './shared';

type StageFilter = 'ALL' | Advisee['stage'];
type TrackFilter = 'ALL' | 'SKRIPSI' | 'JURNAL';

export default function Advisees() {
  const { data, loading, error, reload } = useSnapshot();
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<StageFilter>('ALL');
  const [trackFilter, setTrackFilter] = useState<TrackFilter>('ALL');
  const [selected, setSelected] = useState<Advisee | null>(null);

  const advisees = useMemo(() => data?.advisees ?? [], [data]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return advisees.filter((a) => {
      if (
        q &&
        !a.name.toLowerCase().includes(q) &&
        !a.nim.toLowerCase().includes(q) &&
        !a.title.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (stageFilter !== 'ALL' && a.stage !== stageFilter) return false;
      if (trackFilter !== 'ALL' && a.track !== trackFilter) return false;
      return true;
    });
  }, [advisees, search, stageFilter, trackFilter]);

  if (loading) return <PageLoader />;
  if (error || !data) {
    return (
      <Page>
        <LoadError message={error ?? 'Data kosong.'} onRetry={reload} />
      </Page>
    );
  }

  if (!data.dosen.isPembimbing) {
    return (
      <Page>
        <PageHeader title="Mahasiswa Bimbingan" />
        <EmptyState title="Akses khusus Dosen Pembimbing" />
      </Page>
    );
  }

  return (
    <Page>
      <PageHeader
        title="Mahasiswa Bimbingan"
        subtitle={`${filtered.length} dari ${advisees.length} mahasiswa`}
      />

      <div className="space-y-5">
        <Card>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-sm">
              <span className="mb-1 block text-xs font-semibold text-slate-600">Cari</span>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Nama, NIM, atau judul..."
                  className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-blue-200"
                />
              </div>
            </label>

            <label className="block text-sm">
              <span className="mb-1 block text-xs font-semibold text-slate-600">Tahap</span>
              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value as StageFilter)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-blue-200"
              >
                <option value="ALL">Semua Tahap</option>
                <option value="PENDAFTARAN">Pendaftaran</option>
                <option value="BIMBINGAN">Bimbingan</option>
                <option value="SIDANG">Sidang</option>
                <option value="REVISI">Revisi</option>
                <option value="SELESAI">Selesai</option>
              </select>
            </label>

            <label className="block text-sm">
              <span className="mb-1 block text-xs font-semibold text-slate-600">Jalur</span>
              <select
                value={trackFilter}
                onChange={(e) => setTrackFilter(e.target.value as TrackFilter)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-blue-200"
              >
                <option value="ALL">Semua Jalur</option>
                <option value="SKRIPSI">Skripsi</option>
                <option value="JURNAL">Jurnal</option>
              </select>
            </label>
          </div>
        </Card>

        {advisees.length === 0 ? (
          <EmptyState title="Belum ada mahasiswa bimbingan" />
        ) : filtered.length === 0 ? (
          <EmptyState title="Tidak ada data sesuai filter" />
        ) : (
          <Card title="Daftar Mahasiswa Bimbingan">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold uppercase text-slate-600">
                    <th className="w-12 px-3 py-2.5 text-center">No</th>
                    <th className="px-3 py-2.5">Mahasiswa</th>
                    <th className="px-3 py-2.5">Jalur</th>
                    <th className="px-3 py-2.5">Judul TA</th>
                    <th className="px-3 py-2.5">Tahap</th>
                    <th className="px-3 py-2.5">Jadwal Sidang</th>
                    <th className="w-24 px-3 py-2.5 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filtered.map((a, idx) => (
                    <tr key={a.nim} className="hover:bg-slate-50/70">
                      <td className="px-3 py-3 text-center font-semibold text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-semibold text-slate-900">{a.name}</p>
                        <p className="text-xs text-slate-500">{a.nim}</p>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-xs font-medium text-slate-700">
                        {a.track === 'SKRIPSI' ? 'Skripsi' : 'Jurnal'} · Reg {a.regular}
                      </td>
                      <td className="px-3 py-3 max-w-[260px]">
                        <p className="line-clamp-2 text-xs sm:text-sm text-slate-800">{a.title}</p>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <StageBadge stage={a.stage} />
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-xs text-slate-600">
                        {a.schedule ? (
                          <div>
                            <p className="font-medium text-slate-800">{fmtDate(a.schedule.date)}</p>
                            <p>{a.schedule.time} · {a.schedule.room}</p>
                          </div>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <Button
                          variant="outline"
                          onClick={() => setSelected(a)}
                          icon={<Eye className="h-3.5 w-3.5" />}
                          className="px-2.5 py-1 text-xs"
                        >
                          Detail
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>

      {/* ─── Modal Detail Mahasiswa ─── */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-xl rounded-2xl border border-slate-300 bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
              <div>
                <h3 className="text-base font-bold text-[#0038BC]">
                  {selected.name} · {selected.nim}
                </h3>
                <p className="text-xs text-slate-500">
                  {selected.track === 'SKRIPSI' ? 'Skripsi' : 'Jurnal'} · Reg {selected.regular}
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm max-h-[75vh] overflow-y-auto">
              <div>
                <p className="text-xs font-semibold text-slate-500">Judul TA</p>
                <p className="font-medium text-slate-900 mt-0.5">{selected.title}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs font-semibold text-slate-500">Kontak</p>
                  <p className="font-medium text-slate-900">{selected.phone || selected.email}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-500">Tahap</p>
                  <div className="mt-1">
                    <StageBadge stage={selected.stage} />
                  </div>
                </div>
              </div>

              {selected.taActivation && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                  <span className="font-semibold text-slate-700">Status KP/TA: </span>
                  <span className="text-slate-800">{selected.taActivation.statusLabel}</span>
                </div>
              )}

              {selected.schedule && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1">
                  <p className="font-bold text-slate-800">Jadwal Sidang</p>
                  <p className="text-slate-700">
                    {fmtDate(selected.schedule.date)} · {selected.schedule.time} WIB · {selected.schedule.room}
                  </p>
                </div>
              )}

              {selected.examiners && selected.examiners.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-slate-700">Dosen Penguji</p>
                  <ul className="space-y-1 text-xs text-slate-700">
                    {selected.examiners.map((ex, i) => (
                      <li key={ex.id}>
                        {i + 1}. {ex.name} (NIDN {ex.nidn})
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {selected.roleBap && selected.schedule && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-slate-700">Status BAP</p>
                  <RoleBapStatusRow roleBap={selected.roleBap} />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Page>
  );
}
