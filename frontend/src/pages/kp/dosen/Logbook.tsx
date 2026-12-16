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
import { dosenKpApi } from './api';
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

export function DosenBimbinganListPage() {
  const nav = useNavigate();
  const { data, loading, error, reload } = useDosenKpSnapshot();

  const [tab, setTab] = useState<BimbinganTab>('logbook');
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
    return <DosenLoadingCard text="Memuat daftar bimbingan & logbook…" />;
  }

  if (error || !data) {
    return (
      <DosenLoadError
        message={error || 'Data bimbingan tidak tersedia.'}
        onRetry={() => void reload()}
      />
    );
  }

  const pendingLogbooksCount = data.logbooks.filter((i) => i.status === 'PENDING').length;

  return (
    <div className="space-y-4">
      <DsSectionCard className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-orange-50 text-[#e07016] p-2.5">
              <BookOpen className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-bold text-lg text-[#1d399c]">Bimbingan &amp; Logbook KP</h2>
              <p className="text-xs text-slate-500">
                Pilih item untuk membuka halaman detail mahasiswa atau melakukan ACC/Revisi logbook.
              </p>
            </div>
          </div>
          <span className="text-xs font-bold text-[#1d399c]">
            Menunggu ACC: {pendingLogbooksCount} • Mahasiswa: {data.advisees.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setTab('logbook')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 ${
                tab === 'logbook'
                  ? 'bg-[#1d399c] text-white hover:bg-blue-800 active:bg-blue-900'
                  : 'bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-blue-700 active:bg-blue-100'
              }`}
            >
              Logbook Masuk ({data.logbooks.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('mahasiswa')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 ${
                tab === 'mahasiswa'
                  ? 'bg-[#1d399c] text-white hover:bg-blue-800 active:bg-blue-900'
                  : 'bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-blue-700 active:bg-blue-100'
              }`}
            >
              Mahasiswa Bimbingan ({data.advisees.length})
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className={`${tab === 'logbook' ? 'sm:col-span-8' : 'sm:col-span-12'} relative`}>
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                tab === 'logbook'
                  ? 'Cari NIM, nama mahasiswa, instansi, tanggal, atau aktivitas...'
                  : 'Cari NIM, nama mahasiswa, instansi, atau topik KP...'
              }
              className={`${dosenInputCls} pl-9`}
            />
          </div>

          {tab === 'logbook' && (
            <div className="sm:col-span-4">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as LogbookStatusFilter)}
                className={dosenInputCls}
              >
                <option value="ALL">Semua Status Logbook</option>
                <option value="PENDING">Menunggu ACC</option>
                <option value="APPROVED">Sudah Di-ACC</option>
                <option value="REJECTED">Perlu Revisi</option>
              </select>
            </div>
          )}
        </div>
      </DsSectionCard>

      {tab === 'logbook' ? (
        <DsSectionCard className="p-4 sm:p-5 space-y-3">
          {filteredLogbooks.length === 0 ? (
            <Alert>Tidak ada logbook mahasiswa yang cocok dengan filter.</Alert>
          ) : (
            <div className="space-y-2.5">
              {filteredLogbooks.map((item) => (
                <div
                  key={`${item.nim}-${item.id}`}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 hover:border-blue-400 hover:bg-blue-50/40 active:border-blue-500 active:bg-blue-100/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          nav(
                            `/app/bimbingan/${encodeURIComponent(item.nim)}/logbook/${encodeURIComponent(
                              item.id,
                            )}`,
                          )
                        }
                        className="font-bold text-sm text-[#1d399c] hover:text-blue-800 hover:underline active:text-blue-950 text-left cursor-pointer"
                      >
                        {item.studentName}
                      </button>
                      <span className="font-mono text-xs text-slate-500">({item.nim})</span>
                      <Badge s={item.status} />
                    </div>
                    <p className="text-xs text-slate-700 truncate">
                      Tanggal: <b>{item.tanggal}</b> • {item.aktivitas}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      Instansi: {item.company}
                      {item.bidangKerja ? ` • Bidang: ${item.bidangKerja}` : ''}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      nav(
                        `/app/bimbingan/${encodeURIComponent(item.nim)}/logbook/${encodeURIComponent(
                          item.id,
                        )}`,
                      )
                    }
                    className={`${dosenBtnCls.outlineBlue} shrink-0`}
                  >
                    <Eye className="w-4 h-4" />
                    Detail &amp; Aksi
                  </button>
                </div>
              ))}
            </div>
          )}
        </DsSectionCard>
      ) : (
        <DsSectionCard className="p-4 sm:p-5 space-y-3">
          {filteredAdvisees.length === 0 ? (
            <Alert>Tidak ada mahasiswa bimbingan yang cocok dengan pencarian.</Alert>
          ) : (
            <div className="space-y-2.5">
              {filteredAdvisees.map((m) => (
                <div
                  key={m.nim}
                  className="rounded-xl border border-slate-200 bg-slate-50/60 hover:border-blue-400 hover:bg-blue-50/40 active:border-blue-500 active:bg-blue-100/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => nav(`/app/bimbingan/${encodeURIComponent(m.nim)}`)}
                        className="font-bold text-sm text-[#1d399c] hover:text-blue-800 hover:underline active:text-blue-950 text-left cursor-pointer"
                      >
                        {m.name}
                      </button>
                      <span className="font-mono text-xs text-slate-500">({m.nim})</span>
                      <Badge s={m.regStatus as Status} />
                    </div>
                    <p className="text-xs text-slate-700 truncate">
                      Instansi: <b>{m.company}</b> • Topik: {m.title}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Tahap 1: <b>{m.c1Status || 'NONE'}</b> • Tahap 2:{' '}
                      <b>{m.c2Status || 'NONE'}</b>
                      {m.extStatus && m.extStatus !== 'NONE'
                        ? ` • Perpanjangan: ${m.extStatus}`
                        : ''}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => nav(`/app/bimbingan/${encodeURIComponent(m.nim)}`)}
                    className={`${dosenBtnCls.outlineBlue} shrink-0`}
                  >
                    <Eye className="w-4 h-4" />
                    Detail
                  </button>
                </div>
              ))}
            </div>
          )}
        </DsSectionCard>
      )}
    </div>
  );
}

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
        title={`Detail Bimbingan — ${student.name} (${student.nim})`}
        subtitle={`${student.jalurKp} • ${student.company}`}
        onBack={() => nav('/app/bimbingan')}
        rightAction={
          <button
            type="button"
            onClick={() => nav(`/app/nilai-kp/${encodeURIComponent(student.nim)}`)}
            className={dosenBtnCls.outlineBlueSm}
          >
            <Award className="w-4 h-4 text-[#e07016]" />
            Buka Penilaian
          </button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <DsSectionCard className="p-4 sm:p-5 space-y-2.5">
          <h3 className="font-bold text-sm text-[#1d399c] border-b border-slate-100 pb-2 inline-flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#e07016]" />
            Identitas &amp; Instansi KP
          </h3>
          <div className="space-y-1.5 text-xs text-slate-700">
            <p><b>Nama / NIM:</b> {student.name} ({student.nim})</p>
            <p><b>Email / Telp:</b> {student.email} / {student.phone}</p>
            <p className="inline-flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-[#1d399c] shrink-0" />
              <span><b>Instansi:</b> {student.company} ({student.city})</span>
            </p>
            <p><b>Alamat Instansi:</b> {student.companyAddress}</p>
            <p><b>Pembimbing Lapangan:</b> {student.fieldSupervisor}</p>
          </div>
        </DsSectionCard>

        <DsSectionCard className="p-4 sm:p-5 space-y-2.5">
          <h3 className="font-bold text-sm text-[#1d399c] border-b border-slate-100 pb-2 inline-flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-[#e07016]" />
            Topik &amp; Berkas Penyelesaian
          </h3>
          <div className="space-y-1.5 text-xs text-slate-700">
            <p><b>Jalur KP:</b> {student.jalurKp}</p>
            <p><b>Topik / Judul KP:</b> {student.title}</p>
            <p><b>Status Pendaftaran:</b> {student.regStatus}</p>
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

      <DsSectionCard className="p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
          <h3 className="font-bold text-sm text-[#1d399c]">
            Riwayat Logbook Mahasiswa ({studentLogs.length})
          </h3>
        </div>

        {studentLogs.length === 0 ? (
          <Alert>Mahasiswa ini belum mengirimkan catatan logbook.</Alert>
        ) : (
          <div className="space-y-2.5">
            {studentLogs.map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl border border-slate-200 bg-slate-50/60 hover:border-blue-400 hover:bg-blue-50/40 active:bg-blue-100/50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[#1d399c]">{entry.tanggal}</span>
                    <Badge s={entry.status} />
                  </div>
                  <p className="text-xs text-slate-700 truncate">{entry.aktivitas}</p>
                  {entry.catatanPembimbing && (
                    <p className="text-[11px] text-slate-500 truncate">
                      Catatan: {entry.catatanPembimbing}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    nav(
                      `/app/bimbingan/${encodeURIComponent(student.nim)}/logbook/${encodeURIComponent(
                        entry.id,
                      )}`,
                    )
                  }
                  className={`${dosenBtnCls.outlineBlueSm} shrink-0`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  Detail &amp; Aksi
                </button>
              </div>
            ))}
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

  const item =
    data?.logbooks.find((l) => l.nim === decodedNim && l.id === decodedLogId) || null;

  useEffect(() => {
    setNote(item?.catatanPembimbing || '');
  }, [item?.id, item?.catatanPembimbing]);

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
        title={`Detail Logbook — ${item.studentName} (${item.nim})`}
        subtitle={`Instansi: ${item.company} • Tanggal ${item.tanggal}`}
        onBack={() => nav('/app/bimbingan')}
        rightAction={<Badge s={item.status} />}
      />

      <DsSectionCard className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-[#e07016]" />
            Tanggal Kegiatan: <b className="text-slate-900">{item.tanggal}</b>
          </span>
          {item.bidangKerja && (
            <span>
              Bidang Kerja: <b className="text-slate-900">{item.bidangKerja}</b>
            </span>
          )}
        </div>

        <div className="space-y-3 text-xs sm:text-sm text-slate-700">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-1">
            <p className="text-xs font-bold text-[#1d399c]">Deskripsi Kegiatan / Masalah</p>
            <p className="whitespace-pre-line leading-relaxed">{item.aktivitas}</p>
          </div>

          {item.prosesPenyelesaian && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-1">
              <p className="text-xs font-bold text-[#1d399c]">Proses Penyelesaian</p>
              <p className="whitespace-pre-line leading-relaxed">{item.prosesPenyelesaian}</p>
            </div>
          )}

          {item.luaranHasil && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-1">
              <p className="text-xs font-bold text-[#1d399c]">Luaran / Hasil</p>
              <p className="whitespace-pre-line leading-relaxed">{item.luaranHasil}</p>
            </div>
          )}

          {(item.fotoName || photoUrl) && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
              <p className="text-xs font-bold text-[#1d399c] inline-flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-[#e07016]" />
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
              <b>Catatan Pembimbing Saat Ini:</b> {item.catatanPembimbing}
            </Alert>
          )}
        </div>

        <div className="space-y-3 border-t border-slate-200 pt-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">
              Catatan Pembimbing (Opsional untuk ACC, disarankan untuk Revisi)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Tuliskan catatan review logbook..."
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
