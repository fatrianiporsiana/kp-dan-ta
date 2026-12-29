import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  FileText,
  Gavel,
  Loader2,
  RotateCcw,
  Search,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../../Auth';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { DsSectionCard } from '../../../components/DesignSystem';
import {
  taDosenApi,
  type Advisee,
  type AdviseeDetail,
  type Examinee,
  type JadwalPengujiDetail,
} from './api';
import {
  EmptyState,
  LoadError,
  Page,
  PageLoader,
  RoleBapStatusRow,
  StageBadge,
  fmtDate,
  formatRoleLabel,
  taDosenPath,
  useSnapshot,
} from './shared';

type StageFilter = 'ALL' | Advisee['stage'];
type TrackFilter = 'ALL' | 'SKRIPSI' | 'JURNAL';
type ExaminerStatusFilter =
  | 'ALL'
  | 'TERJADWAL'
  | 'MENUNGGU_JADWAL'
  | 'BAP_BELUM'
  | 'REVISI'
  | 'SELESAI';

const fieldCls =
  'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition';

const detailBtnCls =
  'inline-flex items-center gap-1.5 rounded-xl border border-[#0038BC]/25 bg-white hover:bg-[#0038BC]/10 px-3 py-1.5 text-xs font-bold text-[#0038BC] cursor-pointer transition';

function deriveExaminerStatus(e: Examinee): {
  key: Exclude<ExaminerStatusFilter, 'ALL'>;
  label: string;
  cls: string;
} {
  if (e.revisiStatus === 'APPROVED') {
    return {
      key: 'SELESAI',
      label: 'Selesai',
      cls: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
    };
  }
  if (e.revisiStatus === 'PENDING' || e.revisiStatus === 'REJECTED') {
    return {
      key: 'REVISI',
      label: 'Revisi',
      cls: 'bg-[#EF8F00]/15 text-[#c66010] border border-[#EF8F00]/35',
    };
  }
  if (!e.schedule?.date) {
    return {
      key: 'MENUNGGU_JADWAL',
      label: 'Menunggu Jadwal',
      cls: 'bg-[#EEEEEE] text-slate-700 border border-slate-300',
    };
  }
  if (e.bapStatus === 'NOT_FILLED') {
    return {
      key: 'BAP_BELUM',
      label: 'BAP Belum',
      cls: 'bg-[#EF8F00]/15 text-[#c66010] border border-[#EF8F00]/35',
    };
  }
  return {
    key: 'TERJADWAL',
    label: 'Terjadwal',
    cls: 'bg-[#0038BC]/10 text-[#0038BC] border border-[#0038BC]/25',
  };
}

function ExaminerStudentsView({ examinees }: { examinees: Examinee[] }) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ExaminerStatusFilter>('ALL');
  const [selected, setSelected] = useState<Examinee | null>(null);
  const [jadwalDetail, setJadwalDetail] = useState<JadwalPengujiDetail | null>(null);
  const [jadwalLoading, setJadwalLoading] = useState(false);

  useEffect(() => {
    const jadwalId = selected?.jadwalId;
    if (!selected || !jadwalId) {
      setJadwalDetail(null);
      setJadwalLoading(false);
      return;
    }

    let cancelled = false;
    const cached = taDosenApi.getCachedJadwalPengujiDetail(jadwalId);
    if (cached) {
      setJadwalDetail(cached);
      setJadwalLoading(false);
    } else {
      setJadwalDetail(null);
      setJadwalLoading(true);
    }

    taDosenApi
      .getJadwalPengujiDetail(jadwalId)
      .then((res) => {
        if (!cancelled) {
          setJadwalDetail(res);
          setJadwalLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setJadwalLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selected]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return examinees.filter((e) => {
      const badge = deriveExaminerStatus(e);
      if (statusFilter !== 'ALL' && badge.key !== statusFilter) return false;
      if (!q) return true;
      return [e.nim, e.name, e.title, e.schedule?.room]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [examinees, search, statusFilter]);

  const hasActiveFilter = search.trim() !== '' || statusFilter !== 'ALL';
  const resetFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
  };

  return (
    <Page>
      <DsSectionCard className="p-5 sm:p-6 space-y-5 border border-slate-200 bg-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.12)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <span
              className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
              style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
            >
              <Gavel className="h-5 w-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
            </span>
            <div>
              <h1 className="font-bold text-xl text-[#0038BC] leading-tight">
                Mahasiswa Diuji TA
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Daftar mahasiswa sidang yang Anda uji beserta status BAP dan revisi.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#eef2fa] border border-[#0038BC]/20 px-3 py-1 text-xs font-bold text-[#0038BC] tabular-nums">
            Total: {filtered.length}
          </span>
        </div>

        <div className="space-y-2.5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-8 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari NIM, nama mahasiswa, judul, atau ruangan..."
                className={`${fieldCls} pl-10`}
              />
            </div>

            <div className="md:col-span-4">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as ExaminerStatusFilter)}
                aria-label="Filter status mahasiswa diuji"
                className={fieldCls}
              >
                <option value="ALL">Semua Status</option>
                <option value="TERJADWAL">Terjadwal</option>
                <option value="MENUNGGU_JADWAL">Menunggu Jadwal</option>
                <option value="BAP_BELUM">BAP Belum</option>
                <option value="REVISI">Revisi</option>
                <option value="SELESAI">Selesai</option>
              </select>
            </div>
          </div>

          {hasActiveFilter && (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-600">
                Menampilkan <b className="text-[#0038BC]">{filtered.length}</b> dari{' '}
                <b className="text-slate-800">{examinees.length}</b> mahasiswa
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-semibold text-[#EF8F00] hover:text-[#d97e00] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Filter
              </button>
            </div>
          )}
        </div>

        {examinees.length === 0 ? (
          <EmptyState title="Belum ada mahasiswa yang diuji" />
        ) : filtered.length === 0 ? (
          <EmptyState title="Tidak ada data sesuai filter" />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[860px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#EEEEEE]/70 text-xs font-bold uppercase text-[#0038BC]">
                  <th className="w-12 px-3 py-3 text-center">No</th>
                  <th className="px-3 py-3">NIM &amp; Nama</th>
                  <th className="px-3 py-3">Judul</th>
                  <th className="px-3 py-3">Peran Penguji</th>
                  <th className="px-3 py-3">Jadwal</th>
                  <th className="px-3 py-3">Status BAP</th>
                  <th className="w-28 px-3 py-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {filtered.map((e, idx) => {
                  const statusBadge = deriveExaminerStatus(e);
                  return (
                    <tr key={e.nim} className="hover:bg-[#0038BC]/[0.03] transition-colors">
                      <td className="px-3 py-3 text-center font-bold text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <p className="font-bold text-slate-900">{e.name}</p>
                        <p className="text-xs text-slate-500 tabular-nums">{e.nim}</p>
                      </td>
                      <td className="px-3 py-3 max-w-[260px]">
                        <p className="line-clamp-2 text-xs text-slate-800">{e.title}</p>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span className="inline-block rounded-full bg-[#eef2fa] border border-[#0038BC]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#0038BC]">
                          {formatRoleLabel(e.myRole)}
                        </span>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-xs text-slate-700">
                        {e.schedule?.date ? (
                          <div>
                            <p className="font-semibold">{fmtDate(e.schedule.date)}</p>
                            <p className="text-slate-500">
                              {e.schedule.time} · {e.schedule.room}
                            </p>
                          </div>
                        ) : (
                          'Menunggu Jadwal'
                        )}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusBadge.cls}`}
                          >
                            {statusBadge.label}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {e.bapStatus === 'FILLED' ? 'BAP Terisi' : 'BAP Belum'}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => setSelected(e)}
                          className={detailBtnCls}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>Detail</span>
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

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#0038BC] px-5 py-3.5 text-white">
              <div>
                <h3 className="text-base font-bold">
                  {selected.name} · {selected.nim}
                </h3>
                <p className="text-xs text-blue-100">
                  {formatRoleLabel(selected.myRole)} ·{' '}
                  {selected.track === 'SKRIPSI' ? 'Skripsi' : 'Jurnal'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-blue-100 hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm max-h-[75vh] overflow-y-auto">
              <div>
                <p className="text-xs font-semibold text-slate-500">Judul TA</p>
                <p className="font-semibold text-slate-900 mt-0.5">{selected.title}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-[#EEEEEE]/50 p-3.5 text-xs">
                <div>
                  <p className="font-bold text-[#0038BC]">Jadwal Sidang</p>
                  <p className="text-slate-800 mt-0.5">
                    {fmtDate(selected.schedule.date)} · {selected.schedule.time} WIB
                  </p>
                  <p className="text-slate-600">{selected.schedule.room}</p>
                </div>
                <div>
                  <p className="font-bold text-[#0038BC]">Peran Anda</p>
                  <p className="text-slate-800 mt-0.5 font-semibold">
                    {formatRoleLabel(selected.myRole)}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-bold text-[#0038BC]">Majelis Sidang</p>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1">
                  <p>
                    <span className="font-semibold text-slate-600">Pembimbing Utama:</span>{' '}
                    {selected.supervisor.name}
                  </p>
                  {selected.coSupervisor && (
                    <p>
                      <span className="font-semibold text-slate-600">Co-Pembimbing:</span>{' '}
                      {selected.coSupervisor.name}
                    </p>
                  )}
                  {selected.examiners.map((ex, i) => (
                    <p key={ex.id}>
                      <span className="font-semibold text-slate-600">Penguji {i + 1}:</span>{' '}
                      {ex.name} (NIDN {ex.nidn})
                    </p>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-bold text-[#0038BC]">Dokumen Draft Skripsi</p>
                {jadwalLoading ? (
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0038BC]" />
                    <span>Memuat draft skripsi…</span>
                  </div>
                ) : !jadwalDetail?.dokumen || jadwalDetail.dokumen.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Belum ada dokumen draft tersedia.
                  </p>
                ) : (
                  <ul className="grid gap-1.5 sm:grid-cols-2">
                    {jadwalDetail.dokumen.map((doc) => (
                      <li
                        key={doc.id}
                        className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                      >
                        <FileText className="h-3.5 w-3.5 text-[#0038BC] shrink-0" />
                        <span className="truncate font-medium text-slate-800">
                          {doc.nama_file}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-bold text-[#0038BC]">Status BAP</p>
                <RoleBapStatusRow roleBap={selected.roleBap} />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#EEEEEE]/50 px-3.5 py-2.5 text-xs">
                <div>
                  <span className="font-bold text-[#0038BC]">Status Revisi: </span>
                  <span className="font-semibold text-slate-800">
                    {selected.revisiStatus || 'Belum ada'}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <Link
                    to={`${taDosenPath('bap-sidang')}?nim=${encodeURIComponent(selected.nim)}`}
                    className="inline-flex items-center gap-1 font-bold text-[#EF8F00] hover:underline"
                  >
                    <span>Buka BAP</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    to={taDosenPath('revisi-sidang')}
                    className="inline-flex items-center gap-1 font-bold text-[#0038BC] hover:underline"
                  >
                    <span>Revisi</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </Page>
  );
}

export default function Advisees() {
  const { role } = useAuth();
  const { data, loading, error, reload } = useSnapshot();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<StageFilter>('ALL');
  const [trackFilter, setTrackFilter] = useState<TrackFilter>('ALL');
  const [selected, setSelected] = useState<Advisee | null>(null);

  const [detail, setDetail] = useState<AdviseeDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [actionBusy, setActionBusy] = useState(false);
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectNote, setRejectNote] = useState('');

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

  useEffect(() => {
    const pendaftaranId = selected?.pendaftaranId;
    if (!selected || !pendaftaranId) {
      setDetail(null);
      setDetailError(null);
      setDetailLoading(false);
      return;
    }

    let cancelled = false;
    const cached = taDosenApi.getCachedAdviseeDetail(pendaftaranId);
    if (cached) {
      setDetail(cached);
      setDetailLoading(false);
    } else {
      setDetail(null);
      setDetailLoading(true);
    }
    setDetailError(null);

    taDosenApi
      .getAdviseeDetail(pendaftaranId)
      .then((res) => {
        if (!cancelled) {
          setDetail(res);
          setDetailLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setDetailError(
            err instanceof Error ? err.message : 'Gagal memuat detail mahasiswa.',
          );
          setDetailLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selected]);

  const openDetail = (advisee: Advisee) => {
    setSelected(advisee);
    setShowRejectBox(false);
    setRejectNote('');
  };

  const handleConfirmDefense = async () => {
    if (!selected?.defenseId) return;
    setActionBusy(true);
    try {
      const msg = await taDosenApi.confirmDefenseReadiness(selected.defenseId);
      setSelected(null);
      await reload();
      showSuccess('Berhasil', msg);
    } catch (err) {
      showError(
        'Gagal Konfirmasi',
        err instanceof Error ? err.message : 'Gagal mengonfirmasi kesiapan sidang.',
      );
    } finally {
      setActionBusy(false);
    }
  };

  const handleRejectDefense = async () => {
    if (!selected?.defenseId) return;
    if (!rejectNote.trim()) {
      showError('Catatan Wajib', 'Isi catatan pengembalian untuk mahasiswa.');
      return;
    }
    setActionBusy(true);
    try {
      const msg = await taDosenApi.rejectDefenseReadiness(
        selected.defenseId,
        rejectNote,
      );
      setSelected(null);
      await reload();
      showSuccess('Berhasil', msg);
    } catch (err) {
      showError(
        'Gagal Mengembalikan',
        err instanceof Error ? err.message : 'Gagal mengembalikan pengajuan sidang.',
      );
    } finally {
      setActionBusy(false);
    }
  };

  if (loading) return <PageLoader />;
  if (error || !data) {
    return (
      <Page>
        <LoadError message={error ?? 'Data kosong.'} onRetry={() => void reload()} />
      </Page>
    );
  }

  if (!data.dosen.isPembimbing || role === 'dosen_penguji') {
    return <ExaminerStudentsView examinees={data.examinees} />;
  }

  const hasActiveFilter =
    search.trim() !== '' || stageFilter !== 'ALL' || trackFilter !== 'ALL';

  const resetFilters = () => {
    setSearch('');
    setStageFilter('ALL');
    setTrackFilter('ALL');
  };

  return (
    <Page>
      <ActionPopup popup={popup} onClose={closePopup} />

      <DsSectionCard className="p-5 sm:p-6 space-y-5 border border-slate-200 bg-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.12)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <span
              className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
              style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
            >
              <Users className="h-5 w-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
            </span>
            <div>
              <h1 className="font-bold text-xl text-[#0038BC] leading-tight">
                Mahasiswa Bimbingan TA
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Daftar mahasiswa bimbingan tugas akhir beserta progres dan jadwal sidang.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#eef2fa] border border-[#0038BC]/20 px-3 py-1 text-xs font-bold text-[#0038BC] tabular-nums">
            Total: {filtered.length}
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
                placeholder="Cari NIM, nama, atau judul TA..."
                className={`${fieldCls} pl-10`}
              />
            </div>

            <div className="md:col-span-3">
              <select
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value as StageFilter)}
                aria-label="Filter tahap TA"
                className={fieldCls}
              >
                <option value="ALL">Semua Tahap</option>
                <option value="PENDAFTARAN">Pendaftaran</option>
                <option value="BIMBINGAN">Bimbingan</option>
                <option value="SIDANG">Sidang</option>
                <option value="REVISI">Revisi</option>
                <option value="SELESAI">Selesai</option>
              </select>
            </div>

            <div className="md:col-span-3">
              <select
                value={trackFilter}
                onChange={(e) => setTrackFilter(e.target.value as TrackFilter)}
                aria-label="Filter jalur TA"
                className={fieldCls}
              >
                <option value="ALL">Semua Jalur</option>
                <option value="SKRIPSI">Skripsi</option>
                <option value="JURNAL">Jurnal</option>
              </select>
            </div>
          </div>

          {hasActiveFilter && (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-600">
                Menampilkan <b className="text-[#0038BC]">{filtered.length}</b> dari{' '}
                <b className="text-slate-800">{advisees.length}</b> mahasiswa
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-semibold text-[#EF8F00] hover:text-[#d97e00] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Filter
              </button>
            </div>
          )}
        </div>

        {advisees.length === 0 ? (
          <EmptyState title="Belum ada mahasiswa bimbingan" />
        ) : filtered.length === 0 ? (
          <EmptyState title="Tidak ada data sesuai filter" />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#EEEEEE]/70 text-xs font-bold uppercase text-[#0038BC]">
                  <th className="w-12 px-3 py-3 text-center">No</th>
                  <th className="px-3 py-3">Mahasiswa</th>
                  <th className="px-3 py-3">Jalur</th>
                  <th className="px-3 py-3">Judul TA</th>
                  <th className="px-3 py-3">Tahap</th>
                  <th className="px-3 py-3">Jadwal Sidang</th>
                  <th className="w-28 px-3 py-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {filtered.map((a, idx) => (
                  <tr key={a.nim} className="hover:bg-[#0038BC]/[0.03] transition-colors">
                    <td className="px-3 py-3 text-center font-bold text-slate-500 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-bold text-slate-900">{a.name}</p>
                      <p className="text-xs text-slate-500 tabular-nums">{a.nim}</p>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-xs font-semibold text-slate-700">
                      {a.track === 'SKRIPSI' ? 'Skripsi' : 'Jurnal'} · Reg {a.regular}
                    </td>
                    <td className="px-3 py-3 max-w-[260px]">
                      <p className="line-clamp-2 text-xs sm:text-sm text-slate-800">
                        {a.title}
                      </p>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap">
                      <div className="flex flex-col items-start gap-1">
                        <StageBadge stage={a.stage} />
                        {a.defenseNeedsConfirmation && (
                          <span className="rounded-full bg-[#EF8F00]/15 border border-[#EF8F00]/35 px-2 py-0.5 text-[10px] font-bold text-[#c66010]">
                            Perlu ACC Sidang
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-xs text-slate-600">
                      {a.schedule ? (
                        <div>
                          <p className="font-semibold text-slate-800">
                            {fmtDate(a.schedule.date)}
                          </p>
                          <p>
                            {a.schedule.time} · {a.schedule.room}
                          </p>
                        </div>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="px-3 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => openDetail(a)}
                        className={detailBtnCls}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Detail</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DsSectionCard>

      {/* ─── Modal Detail Mahasiswa Bimbingan ─── */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#0038BC] px-5 py-3.5 text-white">
              <div>
                <h3 className="text-base font-bold">
                  {selected.name} · {selected.nim}
                </h3>
                <p className="text-xs text-blue-100">
                  {selected.track === 'SKRIPSI' ? 'Skripsi' : 'Jurnal'} · Reg{' '}
                  {selected.regular}
                  {selected.mySupervisorRole
                    ? ` · Pembimbing ${
                        selected.mySupervisorRole === 'utama' ? 'Utama' : 'Pendamping'
                      }`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-blue-100 hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm max-h-[75vh] overflow-y-auto">
              <div>
                <p className="text-xs font-semibold text-slate-500">Judul TA</p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {detail?.data_ta?.judul_ta || selected.title}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl border border-slate-200 bg-[#EEEEEE]/50 p-3.5 text-xs">
                <div>
                  <p className="text-slate-500 font-semibold">Telepon</p>
                  <p className="font-bold text-slate-900 mt-0.5">
                    {detail?.data_pribadi?.nomor_telepon || selected.phone || '-'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 font-semibold">Email</p>
                  <p className="font-bold text-slate-900 mt-0.5 break-all">
                    {detail?.data_pribadi?.email_widyatama || selected.email || '-'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 font-semibold">IPK</p>
                  <p className="font-bold text-slate-900 mt-0.5 tabular-nums">
                    {detail?.data_pribadi?.ipk ?? '-'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 font-semibold">TOEFL</p>
                  <p className="font-bold text-slate-900 mt-0.5 tabular-nums">
                    {detail?.data_pribadi?.skor_toefl ?? '-'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-500">Tahap:</span>
                  <StageBadge stage={selected.stage} />
                </div>
                {detail?.dosen_pembimbing?.utama && (
                  <p className="text-xs text-slate-600">
                    Pembimbing Utama:{' '}
                    <b className="text-slate-900">{detail.dosen_pembimbing.utama.name}</b>
                  </p>
                )}
              </div>

              {detailLoading && (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0038BC]" />
                  <span>Memuat detail pendaftaran TA…</span>
                </div>
              )}

              {detailError && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {detailError}
                </p>
              )}

              {detail?.dokumen && detail.dokumen.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-[#0038BC]">
                    Dokumen Pendaftaran ({detail.dokumen.length})
                  </p>
                  <ul className="grid gap-1.5 sm:grid-cols-2">
                    {detail.dokumen.map((doc) => (
                      <li
                        key={doc.id}
                        className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                      >
                        <FileText className="h-3.5 w-3.5 text-[#0038BC] shrink-0" />
                        <span className="truncate font-medium text-slate-800">
                          {doc.nama_file}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {selected.schedule && (
                <div className="rounded-xl border border-slate-200 bg-[#EEEEEE]/50 p-3.5 text-xs space-y-1">
                  <p className="font-bold text-[#0038BC]">Jadwal Sidang</p>
                  <p className="text-slate-700">
                    {fmtDate(selected.schedule.date)} · {selected.schedule.time} WIB ·{' '}
                    {selected.schedule.room}
                  </p>
                </div>
              )}

              {selected.examiners && selected.examiners.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-[#0038BC]">Dosen Penguji</p>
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
                  <p className="text-xs font-bold text-[#0038BC]">Status BAP</p>
                  <RoleBapStatusRow roleBap={selected.roleBap} />
                </div>
              )}

              {selected.defenseNeedsConfirmation && selected.defenseId && (
                <div className="rounded-xl border border-[#EF8F00]/40 bg-[#EF8F00]/10 p-4 space-y-3">
                  <p className="text-xs font-bold text-[#0038BC]">
                    Konfirmasi Kesiapan Sidang (Pembimbing Utama)
                  </p>

                  {showRejectBox ? (
                    <div className="space-y-2">
                      <textarea
                        rows={2}
                        value={rejectNote}
                        onChange={(e) => setRejectNote(e.target.value)}
                        placeholder="Tuliskan catatan perbaikan sebelum sidang..."
                        className={fieldCls}
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void handleRejectDefense()}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Kirim Pengembalian
                        </button>
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => setShowRejectBox(false)}
                          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => void handleConfirmDefense()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0038BC] hover:bg-blue-900 disabled:opacity-50 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Setujui Siap Sidang
                      </button>
                      <button
                        type="button"
                        disabled={actionBusy}
                        onClick={() => setShowRejectBox(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#EF8F00] hover:bg-[#d97e00] disabled:opacity-50 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Kembalikan
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Page>
  );
}
