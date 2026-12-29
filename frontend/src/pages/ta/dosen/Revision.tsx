import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardEdit,
  Eye,
  FileText,
  Loader2,
  RotateCcw,
  Save,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { DsSectionCard } from '../../../components/DesignSystem';
import {
  taDosenApi,
  type RevisiDetail,
  type RevisiItem,
} from './api';
import {
  EmptyState,
  LoadError,
  Page,
  PageLoader,
  fmtDate,
  fmtDayDate,
} from './shared';

type RevisiFilter = 'ALL' | 'BELUM' | 'PENDING' | 'APPROVED' | 'REJECTED';

const fieldCls =
  'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition';

const detailBtnCls =
  'inline-flex items-center gap-1.5 rounded-xl border border-[#0038BC]/25 bg-white hover:bg-[#0038BC]/10 px-3 py-1.5 text-xs font-bold text-[#0038BC] cursor-pointer transition';

const STATUS_BADGE: Record<
  RevisiItem['status_naskah'],
  { label: string; cls: string }
> = {
  BELUM: {
    label: 'Belum Unggah',
    cls: 'bg-[#EEEEEE] text-slate-700 border border-slate-300',
  },
  PENDING: {
    label: 'Menunggu ACC',
    cls: 'bg-[#EF8F00]/15 text-[#c66010] border border-[#EF8F00]/35',
  },
  APPROVED: {
    label: 'Disetujui',
    cls: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
  },
  REJECTED: {
    label: 'Dikembalikan',
    cls: 'bg-red-50 text-red-700 border border-red-200',
  },
};

function formatPeranLabel(peran?: string | null): string {
  if (peran === 'pembimbing_utama') return 'Pembimbing Utama';
  if (peran === 'pembimbing_co') return 'Co-Pembimbing';
  if (peran === 'penguji') return 'Penguji';
  return peran || '-';
}

export default function Revision() {
  const { popup, showSuccess, showError, closePopup } = useActionPopup();
  const [items, setItems] = useState<RevisiItem[]>(
    () => taDosenApi.getCachedRevisiList('ALL') ?? [],
  );
  const [loading, setLoading] = useState(
    () => !taDosenApi.getCachedRevisiList('ALL'),
  );
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<RevisiFilter>('ALL');

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<RevisiDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [catatanInput, setCatatanInput] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [decisionBusy, setDecisionBusy] = useState(false);
  const [showRejectBox, setShowRejectBox] = useState(false);
  const [rejectNote, setRejectNote] = useState('');

  const loadList = useCallback(async (force = false) => {
    try {
      setError(null);
      const data = await taDosenApi.getRevisiList('ALL', { force });
      setItems(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal memuat daftar revisi sidang.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadList(false);
  }, [loadList]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      setDetailLoading(false);
      return;
    }

    const sid = String(selectedId);
    let cancelled = false;
    const cached = taDosenApi.getCachedRevisiDetail(sid);
    if (cached) {
      setDetail(cached);
      setCatatanInput(cached.catatan_saya?.catatan ?? '');
      setDetailLoading(false);
    } else {
      setDetailLoading(true);
    }

    taDosenApi
      .getRevisiDetail(sid)
      .then((res) => {
        if (!cancelled) {
          setDetail(res);
          setCatatanInput(res.catatan_saya?.catatan ?? '');
          setDetailLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setDetailLoading(false);
          showError(
            'Gagal Memuat',
            err instanceof Error ? err.message : 'Gagal memuat detail revisi.',
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedId, showError]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== 'ALL' && item.status_naskah !== statusFilter) return false;
      if (!q) return true;
      return [
        item.mahasiswa?.name,
        item.mahasiswa?.nomor_induk,
        item.judul_ta,
        item.sidang.ruang,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [items, search, statusFilter]);

  const handleSaveNote = async () => {
    if (!selectedId) return;
    if (!catatanInput.trim()) {
      showError('Catatan Wajib', 'Isi catatan revisi terlebih dahulu.');
      return;
    }
    setSavingNote(true);
    try {
      const updated = await taDosenApi.simpanCatatanRevisi(String(selectedId), {
        catatan: catatanInput.trim(),
      });
      setDetail(updated);
      await loadList(true);
      showSuccess('Tersimpan', 'Catatan revisi berhasil disimpan.');
    } catch (err) {
      showError(
        'Gagal Menyimpan',
        err instanceof Error ? err.message : 'Gagal menyimpan catatan revisi.',
      );
    } finally {
      setSavingNote(false);
    }
  };

  const handleApprove = async () => {
    if (!selectedId) return;
    setDecisionBusy(true);
    try {
      const msg = await taDosenApi.approveRevisi(String(selectedId));
      setSelectedId(null);
      await loadList(true);
      showSuccess('Disetujui', msg);
    } catch (err) {
      showError(
        'Gagal Menyetujui',
        err instanceof Error ? err.message : 'Gagal menyetujui naskah revisi.',
      );
    } finally {
      setDecisionBusy(false);
    }
  };

  const handleReject = async () => {
    if (!selectedId) return;
    if (!rejectNote.trim()) {
      showError('Catatan Wajib', 'Isi alasan pengembalian naskah revisi.');
      return;
    }
    setDecisionBusy(true);
    try {
      const msg = await taDosenApi.rejectRevisi(String(selectedId), rejectNote);
      setSelectedId(null);
      await loadList(true);
      showSuccess('Dikembalikan', msg);
    } catch (err) {
      showError(
        'Gagal Mengembalikan',
        err instanceof Error ? err.message : 'Gagal mengembalikan naskah revisi.',
      );
    } finally {
      setDecisionBusy(false);
    }
  };

  if (loading) return <PageLoader />;
  if (error) {
    return (
      <Page>
        <LoadError message={error} onRetry={() => void loadList(true)} />
      </Page>
    );
  }

  const hasActiveFilter = search.trim() !== '' || statusFilter !== 'ALL';
  const resetFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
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
              <ClipboardEdit className="h-5 w-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
            </span>
            <div>
              <h1 className="font-bold text-xl text-[#0038BC] leading-tight">
                Revisi Sidang TA
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Catatan perbaikan pasca sidang dari pembimbing dan dosen penguji.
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
                placeholder="Cari NIM, nama mahasiswa, judul TA, atau ruang..."
                className={`${fieldCls} pl-10`}
              />
            </div>

            <div className="md:col-span-4">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as RevisiFilter)}
                aria-label="Filter status revisi"
                className={fieldCls}
              >
                <option value="ALL">Semua Status</option>
                <option value="BELUM">Belum Unggah</option>
                <option value="PENDING">Menunggu ACC</option>
                <option value="APPROVED">Disetujui</option>
                <option value="REJECTED">Dikembalikan</option>
              </select>
            </div>
          </div>

          {hasActiveFilter && (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-600">
                Menampilkan <b className="text-[#0038BC]">{filtered.length}</b> dari{' '}
                <b className="text-slate-800">{items.length}</b> data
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

        {items.length === 0 ? (
          <EmptyState title="Belum ada data revisi pasca sidang" />
        ) : filtered.length === 0 ? (
          <EmptyState title="Tidak ada data sesuai filter" />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[860px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#EEEEEE]/70 text-xs font-bold uppercase text-[#0038BC]">
                  <th className="w-12 px-3 py-3 text-center">No</th>
                  <th className="px-3 py-3">Mahasiswa</th>
                  <th className="px-3 py-3">Judul TA</th>
                  <th className="px-3 py-3">Sidang</th>
                  <th className="px-3 py-3">Batas Revisi</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="w-28 px-3 py-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                {filtered.map((item, idx) => {
                  const badge = STATUS_BADGE[item.status_naskah];
                  return (
                    <tr
                      key={item.pengajuan_sidang_id}
                      className="hover:bg-[#0038BC]/[0.03] transition-colors"
                    >
                      <td className="px-3 py-3 text-center font-bold text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <p className="font-bold text-slate-900">
                          {item.mahasiswa?.name || '-'}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {item.mahasiswa?.nomor_induk || '-'} ·{' '}
                          {formatPeranLabel(item.peran_saya)}
                        </p>
                      </td>
                      <td className="px-3 py-3 max-w-[260px]">
                        <p className="line-clamp-2 text-xs text-slate-800">
                          {item.judul_ta}
                        </p>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-xs text-slate-700">
                        <p className="font-semibold">{fmtDayDate(item.sidang.tanggal)}</p>
                        <p className="text-slate-500">
                          {item.sidang.waktu_mulai} · {item.sidang.ruang}
                        </p>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-xs text-slate-700">
                        <p className="font-semibold">{fmtDate(item.batas_revisi)}</p>
                        {item.terlambat && (
                          <span className="text-[11px] font-bold text-red-600">
                            Terlambat
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedId(item.pengajuan_sidang_id);
                            setShowRejectBox(false);
                            setRejectNote('');
                          }}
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

      {/* ─── Modal Detail & Catatan Revisi ─── */}
      {selectedId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 bg-[#0038BC] px-5 py-3.5 text-white">
              <div>
                <h3 className="text-base font-bold">
                  {detail?.mahasiswa?.name || 'Detail Revisi Sidang'}
                </h3>
                <p className="text-xs text-blue-100">
                  {detail?.mahasiswa?.nomor_induk || ''} ·{' '}
                  {formatPeranLabel(detail?.peran_saya)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Tutup"
                onClick={() => setSelectedId(null)}
                className="rounded-lg p-1.5 text-blue-100 hover:bg-white/15 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm max-h-[75vh] overflow-y-auto">
              {detailLoading || !detail ? (
                <div className="flex items-center gap-2 py-8 justify-center text-xs text-slate-500">
                  <Loader2 className="h-4 w-4 animate-spin text-[#0038BC]" />
                  <span>Memuat detail revisi…</span>
                </div>
              ) : (
                <>
                  <div>
                    <p className="text-xs font-semibold text-slate-500">Judul TA</p>
                    <p className="font-semibold text-slate-900 mt-0.5">{detail.judul_ta}</p>
                  </div>

                  {detail.naskah ? (
                    <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-[#EEEEEE]/60 p-3 text-xs">
                      <FileText className="h-4 w-4 text-[#0038BC] shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold text-slate-900">
                          {detail.naskah.nama_file}
                        </p>
                        <p className="text-slate-500">
                          Naskah revisi · {Math.max(1, Math.round(detail.naskah.ukuran / 1024))} KB
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-[#EEEEEE]/40 px-3.5 py-2.5 text-xs text-slate-500">
                      Mahasiswa belum mengunggah naskah revisi.
                    </div>
                  )}

                  {detail.catatan_revisi.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-[#0038BC]">
                        Catatan Majelis Sidang
                      </p>
                      <ul className="space-y-2">
                        {detail.catatan_revisi.map((c, idx) => (
                          <li
                            key={`${c.peran}-${idx}`}
                            className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[#0038BC]">
                                {formatPeranLabel(c.peran)} · {c.dosen?.name || '-'}
                              </span>
                            </div>
                            {c.catatan && (
                              <p className="text-slate-700 whitespace-pre-line">{c.catatan}</p>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {detail.status_naskah !== 'APPROVED' && (
                    <div className="space-y-2 border-t border-slate-200 pt-3">
                      <label className="block text-xs">
                        <span className="mb-1 block font-bold text-[#0038BC]">
                          Catatan Revisi Saya
                        </span>
                        <textarea
                          rows={3}
                          value={catatanInput}
                          onChange={(e) => setCatatanInput(e.target.value)}
                          placeholder="Tuliskan catatan perbaikan pasca sidang..."
                          className={fieldCls}
                        />
                      </label>
                      <button
                        type="button"
                        disabled={savingNote}
                        onClick={() => void handleSaveNote()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0038BC] hover:bg-blue-900 disabled:opacity-50 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                      >
                        <Save className="h-3.5 w-3.5" />
                        {savingNote ? 'Menyimpan…' : 'Simpan Catatan'}
                      </button>
                    </div>
                  )}

                  {detail.peran_saya === 'pembimbing_utama' &&
                    detail.status_naskah === 'PENDING' && (
                      <div className="rounded-xl border border-[#EF8F00]/40 bg-[#EF8F00]/10 p-4 space-y-3">
                        <p className="text-xs font-bold text-[#0038BC]">
                          Persetujuan Naskah Revisi (Pembimbing Utama)
                        </p>
                        {showRejectBox ? (
                          <div className="space-y-2">
                            <textarea
                              rows={2}
                              value={rejectNote}
                              onChange={(e) => setRejectNote(e.target.value)}
                              placeholder="Alasan pengembalian naskah revisi..."
                              className={fieldCls}
                            />
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={decisionBusy}
                                onClick={() => void handleReject()}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Kirim Pengembalian
                              </button>
                              <button
                                type="button"
                                disabled={decisionBusy}
                                onClick={() => setShowRejectBox(false)}
                                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={decisionBusy}
                              onClick={() => void handleApprove()}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0038BC] hover:bg-blue-900 disabled:opacity-50 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Setujui Revisi
                            </button>
                            <button
                              type="button"
                              disabled={decisionBusy}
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
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </Page>
  );
}
