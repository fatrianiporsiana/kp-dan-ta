import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Award,
  BookOpen,
  Building2,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Image as ImageIcon,
  RotateCcw,
  Search,
  Users,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../../../Auth';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { Alert, Badge } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import { type Status } from '../../../types';
import { kpApi } from '../mahasiswa/api';
import { dosenKpApi, dosenSettingsApi, type DosenSignatureSettings } from './api';
import {
  DosenLoadError,
  DosenLoadingCard,
  DosenSubPageHeader,
  dosenBtnCls,
  dosenInputCls,
  useDosenKpSnapshot,
} from './shared';

type LogbookStatusFilter = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';
type BimbinganTab = 'logbook' | 'mahasiswa';

const fieldCls =
  'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition';

const detailBtnCls =
  'inline-flex items-center gap-1.5 rounded-xl border border-[#0038BC]/25 bg-white hover:bg-[#0038BC]/10 px-3 py-1.5 text-xs font-bold text-[#0038BC] cursor-pointer transition';

export function DosenBimbinganListPage() {
  const nav = useNavigate();
  const { data, loading, error, reload } = useDosenKpSnapshot();

  const [tab] = useState<BimbinganTab>('logbook');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<LogbookStatusFilter>('ALL');

  const filteredLogbooks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.logbooks ?? []).filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (!q) return true;
      return [
        item.nim,
        item.studentName,
        item.company,
        item.aktivitas,
        item.bidangKerja,
        item.tanggal,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [data?.logbooks, query, statusFilter]);

  const filteredAdvisees = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.advisees ?? []).filter((m) => {
      if (!q) return true;
      return [m.nim, m.name, m.company, m.title, m.field]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [data?.advisees, query]);

  if (loading) {
    return <DosenLoadingCard text="Memuat daftar logbook…" />;
  }

  if (error || !data) {
    return (
      <DosenLoadError
        message={error || 'Data logbook tidak tersedia.'}
        onRetry={() => void reload()}
      />
    );
  }

  const activeCount = tab === 'logbook' ? filteredLogbooks.length : filteredAdvisees.length;
  const sourceTotal = tab === 'logbook' ? data.logbooks.length : data.advisees.length;
  const hasActiveFilter =
    query.trim() !== '' || (tab === 'logbook' && statusFilter !== 'ALL');

  const resetFilters = () => {
    setQuery('');
    setStatusFilter('ALL');
  };

  return (
    <DsSectionCard className="p-5 sm:p-6 space-y-5 border border-slate-200 bg-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.12)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <span
            className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
            style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
          >
            <BookOpen className="h-5 w-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
          </span>
          <h2 className="font-bold text-xl text-[#0038BC] leading-tight">Logbook KP</h2>
        </div>
        <span className="rounded-full bg-[#eef2fa] border border-[#0038BC]/20 px-3 py-1 text-xs font-bold text-[#0038BC] tabular-nums">
          Total: {activeCount}
        </span>
      </div>

      <div className="space-y-2.5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className={`${tab === 'logbook' ? 'md:col-span-8' : 'md:col-span-12'} relative`}>
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                tab === 'logbook'
                  ? 'Cari NIM, nama, instansi, tanggal, atau aktivitas...'
                  : 'Cari NIM, nama, instansi, atau topik...'
              }
              className={`${fieldCls} pl-10`}
            />
          </div>

          {tab === 'logbook' && (
            <div className="md:col-span-4">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as LogbookStatusFilter)}
                aria-label="Filter status logbook"
                className={fieldCls}
              >
                <option value="ALL">Semua Status</option>
                <option value="PENDING">Menunggu</option>
                <option value="APPROVED">Disetujui</option>
                <option value="REJECTED">Revisi</option>
              </select>
            </div>
          )}
        </div>

        {hasActiveFilter && (
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-600">
              Menampilkan <b className="text-[#0038BC]">{activeCount}</b> dari{' '}
              <b className="text-slate-800">{sourceTotal}</b> data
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

      {tab === 'logbook' ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[#0038BC] font-bold">
                <th className="py-3 px-3 w-12 text-center">No</th>
                <th className="py-3 px-3">Mahasiswa</th>
                <th className="py-3 px-3">Instansi</th>
                <th className="py-3 px-3">Aktivitas</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogbooks.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 px-3">
                    <Alert t="info">
                      {data.logbooks.length === 0
                        ? 'Belum ada logbook masuk.'
                        : 'Tidak ada logbook yang cocok dengan filter.'}
                    </Alert>
                  </td>
                </tr>
              ) : (
                filteredLogbooks.map((item, idx) => (
                  <tr
                    key={`${item.nim}-${item.id}`}
                    className="hover:bg-[#eef2fa]/35 transition-colors align-middle"
                  >
                    <td className="py-3.5 px-3 text-center font-semibold text-slate-400 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-3">
                      <button
                        type="button"
                        onClick={() =>
                          nav(
                            `/app/bimbingan/${encodeURIComponent(item.nim)}/logbook/${encodeURIComponent(
                              item.id,
                            )}`,
                          )
                        }
                        className="font-bold text-slate-900 hover:text-[#0038BC] hover:underline text-left cursor-pointer block leading-snug"
                      >
                        {item.studentName}
                      </button>
                      <span className="font-mono text-xs text-slate-500">{item.nim}</span>
                    </td>
                    <td className="py-3.5 px-3 font-medium text-slate-800 max-w-52">
                      <span className="line-clamp-2">{item.company || '-'}</span>
                    </td>
                    <td className="py-3.5 px-3 text-slate-600 max-w-64">
                      <span className="line-clamp-2">{item.aktivitas || '-'}</span>
                      <span className="text-[11px] text-slate-400">{item.tanggal}</span>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <Badge s={item.status} />
                    </td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          nav(
                            `/app/bimbingan/${encodeURIComponent(item.nim)}/logbook/${encodeURIComponent(
                              item.id,
                            )}`,
                          )
                        }
                        className={detailBtnCls}
                      >
                        <Eye className="w-3.5 h-3.5 text-[#EF8F00]" />
                        Detail
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[#0038BC] font-bold">
                <th className="py-3 px-3 w-12 text-center">No</th>
                <th className="py-3 px-3">Mahasiswa</th>
                <th className="py-3 px-3">Instansi</th>
                <th className="py-3 px-3">Topik</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAdvisees.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 px-3">
                    <Alert t="info">
                      {data.advisees.length === 0
                        ? 'Belum ada mahasiswa bimbingan.'
                        : 'Tidak ada mahasiswa yang cocok dengan pencarian.'}
                    </Alert>
                  </td>
                </tr>
              ) : (
                filteredAdvisees.map((m, idx) => (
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
                        onClick={() => nav(`/app/bimbingan/${encodeURIComponent(m.nim)}`)}
                        className="font-bold text-slate-900 hover:text-[#0038BC] hover:underline text-left cursor-pointer block leading-snug"
                      >
                        {m.name}
                      </button>
                      <span className="font-mono text-xs text-slate-500">{m.nim}</span>
                    </td>
                    <td className="py-3.5 px-3 font-medium text-slate-800 max-w-52">
                      <span className="line-clamp-2">{m.company || '-'}</span>
                    </td>
                    <td className="py-3.5 px-3 text-slate-600 max-w-64">
                      <span className="line-clamp-2">{m.title || '-'}</span>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <Badge s={m.regStatus as Status} />
                    </td>
                    <td className="py-3.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => nav(`/app/bimbingan/${encodeURIComponent(m.nim)}`)}
                        className={detailBtnCls}
                      >
                        <Eye className="w-3.5 h-3.5 text-[#EF8F00]" />
                        Detail
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </DsSectionCard>
  );
}

export const DosenLogbookListPage = DosenBimbinganListPage;

export function DosenAdviseeDetailPage() {
  const nav = useNavigate();
  const { nim } = useParams();
  const decodedNim = nim ? decodeURIComponent(nim) : '';
  const { data, loading, error, reload } = useDosenKpSnapshot();

  if (loading) {
    return <DosenLoadingCard text="Memuat detail mahasiswa bimbingan…" />;
  }

  if (error || !data) {
    return (
      <DosenLoadError
        message={error || 'Data mahasiswa tidak tersedia.'}
        onRetry={() => void reload()}
      />
    );
  }

  const student = data.advisees.find((m) => m.nim === decodedNim) || null;
  if (!student) {
    return (
      <div className="space-y-4">
        <DosenSubPageHeader
          title="Detail Mahasiswa Bimbingan"
          onBack={() => nav('/app/bimbingan')}
        />
        <Alert t="error">Data mahasiswa bimbingan tidak ditemukan.</Alert>
      </div>
    );
  }

  const studentLogs = data.logbooks.filter((l) => l.nim === student.nim);

  return (
    <div className="space-y-4">
      <DosenSubPageHeader
        title={`${student.name} (${student.nim})`}
        subtitle={`${student.jalurKp} • ${student.company}`}
        onBack={() => nav('/app/bimbingan')}
        rightAction={
          <button
            type="button"
            onClick={() => nav(`/app/nilai-kp/${encodeURIComponent(student.nim)}`)}
            className={dosenBtnCls.outlineBlueSm}
          >
            <Award className="w-4 h-4 text-[#EF8F00]" />
            Nilai KP
          </button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <DsSectionCard className="p-4 sm:p-5 space-y-2.5 border border-slate-200 bg-white">
          <h3 className="font-bold text-sm text-[#0038BC] border-b border-slate-100 pb-2 inline-flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#EF8F00]" />
            Identitas &amp; Instansi
          </h3>
          <div className="space-y-1.5 text-xs text-slate-700">
            <p><b>Nama / NIM:</b> {student.name} ({student.nim})</p>
            <p><b>Kontak:</b> {student.email} / {student.phone}</p>
            <p className="inline-flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-[#0038BC] shrink-0" />
              <span><b>Instansi:</b> {student.company} ({student.city})</span>
            </p>
            <p><b>Alamat:</b> {student.companyAddress}</p>
            <p><b>Pembimbing Lapangan:</b> {student.fieldSupervisor}</p>
          </div>
        </DsSectionCard>

        <DsSectionCard className="p-4 sm:p-5 space-y-2.5 border border-slate-200 bg-white">
          <h3 className="font-bold text-sm text-[#0038BC] border-b border-slate-100 pb-2 inline-flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-[#EF8F00]" />
            Topik &amp; Berkas KP
          </h3>
          <div className="space-y-1.5 text-xs text-slate-700">
            <p><b>Jalur:</b> {student.jalurKp}</p>
            <p><b>Topik:</b> {student.title}</p>
            <p><b>Status:</b> {student.regStatus}</p>
            <p>
              <b>Tahap 1 ({student.c1Status || 'NONE'}):</b>{' '}
              {student.c1Data?.laporanFile || '-'} / {student.c1Data?.berkasTahap1 || '-'}
            </p>
            <p>
              <b>Tahap 2 ({student.c2Status || 'NONE'}):</b>{' '}
              {student.c2Data?.suratTandaTerimaPerpus || '-'} /{' '}
              {student.c2Data?.fileScanPerpus || '-'}
            </p>
          </div>
        </DsSectionCard>
      </div>

      <DsSectionCard className="p-4 sm:p-5 space-y-3 border border-slate-200 bg-white">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
          <h3 className="font-bold text-sm text-[#0038BC]">Riwayat Logbook</h3>
          <span className="rounded-full bg-[#eef2fa] px-2.5 py-0.5 text-xs font-bold text-[#0038BC] tabular-nums">
            {studentLogs.length}
          </span>
        </div>

        {studentLogs.length === 0 ? (
          <Alert>Belum ada logbook.</Alert>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-[#0038BC] font-bold">
                  <th className="py-2.5 px-3 w-12 text-center">No</th>
                  <th className="py-2.5 px-3">Tanggal</th>
                  <th className="py-2.5 px-3">Aktivitas</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {studentLogs.map((entry, idx) => (
                  <tr key={entry.id} className="hover:bg-[#eef2fa]/35 transition">
                    <td className="py-3 px-3 text-center font-semibold text-slate-400 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">{entry.tanggal}</td>
                    <td className="py-3 px-3 max-w-xs truncate">{entry.aktivitas}</td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <Badge s={entry.status} />
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          nav(
                            `/app/bimbingan/${encodeURIComponent(student.nim)}/logbook/${encodeURIComponent(
                              entry.id,
                            )}`,
                          )
                        }
                        className={detailBtnCls}
                      >
                        <Eye className="w-3.5 h-3.5 text-[#EF8F00]" />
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
    </div>
  );
}

export function DosenLogbookDetailPage() {
  const { user } = useAuth();
  const nav = useNavigate();
  const { nim, logbookId } = useParams();
  const decodedNim = nim ? decodeURIComponent(nim) : '';
  const decodedLogId = logbookId ? decodeURIComponent(logbookId) : '';

  const { data, loading, error, reload } = useDosenKpSnapshot();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [dosenSettings, setDosenSettings] = useState<DosenSignatureSettings | null>(null);

  const item =
    data?.logbooks.find((l) => l.nim === decodedNim && l.id === decodedLogId) || null;

  useEffect(() => {
    setNote(item?.catatanPembimbing || '');
  }, [item?.id, item?.catatanPembimbing]);

  useEffect(() => {
    let active = true;
    const fetchSettings = () => {
      dosenSettingsApi
        .getSettings()
        .then((s) => {
          if (active) setDosenSettings(s);
        })
        .catch(() => {
          // Abaikan jika pengaturan belum tersedia
        });
    };
    fetchSettings();
    window.addEventListener('kp:settings-updated', fetchSettings);
    return () => {
      active = false;
      window.removeEventListener('kp:settings-updated', fetchSettings);
    };
  }, []);

  useEffect(() => {
    let active = true;
    setPhotoUrl(null);
    if (!item || (!item.fotoStorageKey && !item.fotoDataUrl)) return;
    void kpApi
      .getLogbookPhotoDataUrl({
        fotoStorageKey: item.fotoStorageKey,
        fotoDataUrl: item.fotoDataUrl,
      })
      .then((url) => {
        if (active) setPhotoUrl(url);
      });
    return () => {
      active = false;
    };
  }, [item]);

  if (loading) {
    return <DosenLoadingCard text="Memuat detail logbook…" />;
  }

  if (error || !data) {
    return (
      <DosenLoadError
        message={error || 'Data logbook tidak tersedia.'}
        onRetry={() => void reload()}
      />
    );
  }

  if (!item) {
    return (
      <div className="space-y-4">
        <DosenSubPageHeader
          title="Detail Logbook Mahasiswa"
          onBack={() => nav('/app/bimbingan')}
        />
        <Alert t="error">Entri logbook tidak ditemukan.</Alert>
      </div>
    );
  }

  const handleDecision = async (decision: 'APPROVED' | 'REJECTED') => {
    setBusy(true);
    const reviewerName = user?.name || 'Dosen Pembimbing';
    try {
      await dosenKpApi.reviewLogbook(
        item.nim,
        item.id,
        item.tanggal,
        decision,
        reviewerName,
        note,
      );
      await reload();
      showSuccess(
        decision === 'APPROVED' ? 'Logbook Di-ACC' : 'Revisi Logbook Dikirim',
        decision === 'APPROVED'
          ? `Logbook ${item.studentName} tanggal ${item.tanggal} berhasil di-ACC.`
          : `Logbook ${item.studentName} tanggal ${item.tanggal} ditandai perlu revisi.`,
      );
    } catch (err) {
      showError(
        'Gagal Memproses Logbook',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses logbook.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <DosenSubPageHeader
        title={`${item.studentName} (${item.nim})`}
        subtitle={`${item.company} • ${item.tanggal}`}
        onBack={() => nav('/app/bimbingan')}
        rightAction={<Badge s={item.status} />}
      />

      <DsSectionCard className="p-4 sm:p-5 space-y-4 border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-[#EF8F00]" />
            Tanggal: <b className="text-slate-900">{item.tanggal}</b>
          </span>
          {item.bidangKerja && (
            <span>
              Bidang: <b className="text-slate-900">{item.bidangKerja}</b>
            </span>
          )}
        </div>

        <div className="space-y-3 text-xs sm:text-sm text-slate-700">
          <div className="rounded-xl border border-slate-200 bg-[#EEEEEE]/50 p-3.5 space-y-1">
            <p className="text-xs font-bold text-[#0038BC]">Aktivitas</p>
            <p className="whitespace-pre-line leading-relaxed">{item.aktivitas}</p>
          </div>

          {item.prosesPenyelesaian && (
            <div className="rounded-xl border border-slate-200 bg-[#EEEEEE]/50 p-3.5 space-y-1">
              <p className="text-xs font-bold text-[#0038BC]">Proses Penyelesaian</p>
              <p className="whitespace-pre-line leading-relaxed">{item.prosesPenyelesaian}</p>
            </div>
          )}

          {item.luaranHasil && (
            <div className="rounded-xl border border-slate-200 bg-[#EEEEEE]/50 p-3.5 space-y-1">
              <p className="text-xs font-bold text-[#0038BC]">Luaran / Hasil</p>
              <p className="whitespace-pre-line leading-relaxed">{item.luaranHasil}</p>
            </div>
          )}

          {(item.fotoName || photoUrl) && (
            <div className="rounded-xl border border-slate-200 bg-[#EEEEEE]/50 p-3.5 space-y-2">
              <p className="text-xs font-bold text-[#0038BC] inline-flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-[#EF8F00]" />
                Dokumentasi {item.fotoName ? `(${item.fotoName})` : ''}
              </p>
              {photoUrl && (
                <img
                  src={photoUrl}
                  alt={item.fotoName || 'Dokumentasi logbook'}
                  className="max-h-72 rounded-lg border border-slate-200 bg-white object-contain"
                />
              )}
            </div>
          )}

          {item.catatanPembimbing && (
            <Alert t={item.status === 'REJECTED' ? 'error' : 'info'}>
              <b>Catatan:</b> {item.catatanPembimbing}
            </Alert>
          )}

          {item.parafApplied && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 flex items-center justify-between gap-3 text-xs">
              <span className="font-semibold text-emerald-700">
                Paraf digital pembimbing terpasang pada logbook ini.
              </span>
              {(dosenSettings?.paraf_data_url || dosenSettings?.signature_data_url) && (
                <img
                  src={dosenSettings.paraf_data_url || dosenSettings.signature_data_url || ''}
                  alt="Paraf Pembimbing"
                  className="max-h-10 max-w-28 object-contain bg-white rounded border border-emerald-200 px-1.5 py-0.5"
                />
              )}
            </div>
          )}
        </div>

        <div className="space-y-3 border-t border-slate-200 pt-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">Catatan Pembimbing</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Catatan review logbook..."
              className={dosenInputCls}
            />
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDecision('REJECTED')}
              className={dosenBtnCls.danger}
            >
              <XCircle className="w-4 h-4" />
              Revisi
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDecision('APPROVED')}
              className={dosenBtnCls.save}
            >
              <CheckCircle2 className="w-4 h-4" />
              {busy ? 'Memproses…' : 'ACC Logbook'}
            </button>
          </div>
        </div>
      </DsSectionCard>

      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
