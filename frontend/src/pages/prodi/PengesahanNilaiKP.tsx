import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Award,
  Eye,
  FileCheck2,
  Loader2,
  Search,
} from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../components/ActionPopup';
import { DsSectionCard } from '../../components/DesignSystem';
import { Alert } from '../../components/ui';
import { http } from '../../lib/http';
import type { StoredKpGradePayload } from '../kp/dosen/penilaianKp';
import { dosenKpApi } from '../kp/dosen/api';
import { kpStaffApi } from '../kp/staff/api';
import { prodiApi } from './api';

interface KaprodiNilaiItem extends StoredKpGradePayload {
  pendaftaranKpId?: number;
  nim: string;
  nama: string;
  formNilaiStatus: 'MENUNGGU_TTD_KAPRODI' | 'TERKIRIM_STAF';
  hasKaprodiSignature?: boolean;
}

type ProdiNilaiFilter = 'ALL' | 'PENDING' | 'DONE';

const fieldCls =
  'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition';

const cardSurfaceCls =
  'p-5 sm:p-6 space-y-5 border border-slate-200 bg-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.12)]';

const outlineBtnCls =
  'inline-flex items-center gap-1.5 rounded-xl border border-[#0038BC]/25 bg-white hover:bg-[#0038BC]/10 px-3 py-1.5 text-xs font-bold text-[#0038BC] cursor-pointer transition';

const primaryBtnCls =
  'inline-flex items-center gap-1.5 rounded-xl bg-[#0038BC] hover:bg-[#002e9c] disabled:opacity-60 px-4 py-2 text-xs font-bold text-white cursor-pointer transition';

const pdfBlobCache = new Map<string, Blob>();
const inflightPdfLoads = new Map<string, Promise<Blob>>();
const detailInflight = new Map<string, Promise<KaprodiNilaiItem>>();

function getPdfCacheKey(
  nim: string,
  status: KaprodiNilaiItem['formNilaiStatus'],
  useSignature: boolean,
): string {
  const sigKey = status === 'TERKIRIM_STAF' ? 'signed' : useSignature ? 'sig1' : 'sig0';
  return `${nim}::${status}::${sigKey}`;
}

async function fetchCachedPdfBlob(
  cacheKey: string,
  pendaftaranId: number,
  isSigned: boolean,
  useSignature: boolean,
): Promise<Blob> {
  const cached = pdfBlobCache.get(cacheKey);
  if (cached) return cached;

  const existing = inflightPdfLoads.get(cacheKey);
  if (existing) return existing;

  const req = (async () => {
    const tempUrl = await kpStaffApi.fetchFormNilaiPdfUrl(
      pendaftaranId,
      cacheKey,
      isSigned ? undefined : { preview: true, useSignature },
    );
    try {
      const res = await fetch(tempUrl);
      const blob = await res.blob();
      pdfBlobCache.set(cacheKey, blob);
      return blob;
    } finally {
      URL.revokeObjectURL(tempUrl);
    }
  })();

  inflightPdfLoads.set(cacheKey, req);
  try {
    return await req;
  } finally {
    if (inflightPdfLoads.get(cacheKey) === req) {
      inflightPdfLoads.delete(cacheKey);
    }
  }
}

export function KaprodiPengesahanNilaiListPage() {
  const nav = useNavigate();
  const [items, setItems] = useState<KaprodiNilaiItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProdiNilaiFilter>('ALL');

  useEffect(() => {
    let active = true;
    setLoading(true);
    http<{ success: boolean; data: KaprodiNilaiItem[] }>('/kp/prodi/nilai')
      .then((res) => {
        if (active) setItems(Array.isArray(res.data) ? res.data : []);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Gagal memuat daftar nilai KP.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      const done = item.formNilaiStatus === 'TERKIRIM_STAF';
      if (statusFilter === 'PENDING' && done) return false;
      if (statusFilter === 'DONE' && !done) return false;
      if (!q) return true;
      return [item.nim, item.nama, item.gradedBy, item.gradeLetter]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [items, query, statusFilter]);

  if (loading) {
    return (
      <DsSectionCard className={cardSurfaceCls}>
        <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-[#0038BC]" />
          Memuat daftar nilai KP…
        </div>
      </DsSectionCard>
    );
  }

  if (error) {
    return <Alert t="error">{error}</Alert>;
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
            <h2 className="font-bold text-xl text-[#0038BC] leading-tight">Nilai KP</h2>
          </div>
        </div>
        <span className="rounded-full bg-[#eef2fa] border border-[#0038BC]/20 px-3 py-1 text-xs font-bold text-[#0038BC] tabular-nums">
          Total: {items.length}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-8 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari NIM, nama mahasiswa, atau dosen pembimbing..."
            className={`${fieldCls} pl-10`}
          />
        </div>
        <div className="md:col-span-4">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as ProdiNilaiFilter)}
            aria-label="Filter status nilai"
            className={fieldCls}
          >
            <option value="ALL">Semua Status</option>
            <option value="PENDING">Menunggu TTD</option>
            <option value="DONE">Selesai</option>
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-[#0038BC] font-bold">
              <th className="py-3 px-3 w-12 text-center">No</th>
              <th className="py-3 px-3">Mahasiswa</th>
              <th className="py-3 px-3">Pembimbing</th>
              <th className="py-3 px-3">Nilai</th>
              <th className="py-3 px-3">Status</th>
              <th className="py-3 px-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredItems.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 px-3">
                  <Alert t="info">
                    Belum ada Form Nilai KP yang sesuai dengan pencarian atau filter.
                  </Alert>
                </td>
              </tr>
            ) : (
              filteredItems.map((item, idx) => {
                const done = item.formNilaiStatus === 'TERKIRIM_STAF';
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
                        onClick={() =>
                          nav(`/app/prodi/nilai/${encodeURIComponent(item.nim)}`)
                        }
                        className="font-bold text-slate-900 hover:text-[#0038BC] hover:underline text-left cursor-pointer block leading-snug"
                      >
                        {item.nama}
                      </button>
                      <span className="font-mono text-xs text-slate-500">{item.nim}</span>
                    </td>
                    <td className="py-3.5 px-3 text-slate-700">{item.gradedBy || '-'}</td>
                    <td className="py-3.5 px-3 font-bold text-[#0038BC] tabular-nums">
                      {item.score} ({item.gradeLetter})
                    </td>
                    <td className="py-3.5 px-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
                          done
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {done ? 'Selesai' : 'Menunggu TTD'}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          nav(`/app/prodi/nilai/${encodeURIComponent(item.nim)}`)
                        }
                        className={outlineBtnCls}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Detail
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

export function KaprodiPengesahanNilaiDetailPage() {
  const { nim = '' } = useParams();
  const decodedNim = decodeURIComponent(nim);

  const [item, setItem] = useState<KaprodiNilaiItem | null>(null);
  const [kaprodiSigDataUri, setKaprodiSigDataUri] = useState<string | null>(null);
  const [useDigitalSignature, setUseDigitalSignature] = useState(true);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const pdfUrlRef = useRef<string | null>(null);
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  const revokePdfUrl = useCallback(() => {
    if (pdfUrlRef.current) {
      URL.revokeObjectURL(pdfUrlRef.current);
      pdfUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      revokePdfUrl();
    };
  }, [revokePdfUrl]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    revokePdfUrl();
    setPdfUrl(null);
    setPdfError('');

    let req = detailInflight.get(decodedNim);
    if (!req) {
      req = http<{ success: boolean; data: KaprodiNilaiItem }>(
        `/kp/prodi/nilai/${encodeURIComponent(decodedNim)}`,
      ).then((res) => res.data);
      detailInflight.set(decodedNim, req);
      req.finally(() => {
        if (detailInflight.get(decodedNim) === req) {
          detailInflight.delete(decodedNim);
        }
      });
    }

    req
      .then((detail) => {
        if (!active) return;
        const hasSig = Boolean(
          detail.hasKaprodiSignature ?? detail.kaprodiSignatureDataUri,
        );
        setItem(detail);
        setKaprodiSigDataUri(hasSig ? 'available' : null);
        setUseDigitalSignature(hasSig);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Gagal memuat detail Form Nilai KP.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [decodedNim, revokePdfUrl]);

  useEffect(() => {
    const pendaftaranId = item?.pendaftaranKpId;
    if (!item || !pendaftaranId) {
      revokePdfUrl();
      setPdfUrl(null);
      setPdfError('');
      return;
    }

    const isSigned = item.formNilaiStatus === 'TERKIRIM_STAF';
    const cacheKey = getPdfCacheKey(item.nim, item.formNilaiStatus, useDigitalSignature);
    let active = true;

    setPdfLoading(true);
    setPdfError('');
    fetchCachedPdfBlob(cacheKey, pendaftaranId, isSigned, useDigitalSignature)
      .then((blob) => {
        if (!active) return;
        const url = URL.createObjectURL(blob);
        revokePdfUrl();
        pdfUrlRef.current = url;
        setPdfUrl(url);
      })
      .catch((err) => {
        if (!active) return;
        setPdfUrl(null);
        setPdfError(err instanceof Error ? err.message : 'Gagal memuat pratinjau PDF.');
      })
      .finally(() => {
        if (active) setPdfLoading(false);
      });

    return () => {
      active = false;
    };
  }, [item, useDigitalSignature, revokePdfUrl]);

  const handleApprove = async () => {
    if (!item) return;
    setSubmitting(true);
    try {
      const res = await http<{ success: boolean; data: KaprodiNilaiItem }>(
        `/kp/prodi/nilai/${encodeURIComponent(item.nim)}/sahkan`,
        {
          method: 'POST',
          body: JSON.stringify({ use_signature: useDigitalSignature }),
        },
      );
      setItem(res.data);
      kpStaffApi.invalidateSnapshot();
      dosenKpApi.invalidateSnapshot();
      prodiApi.invalidateSnapshot();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('kp:grade-finalized'));
      }
      showSuccess(
        'Form Nilai KP Disahkan',
        `Nilai ${item.nama} (${item.nim}) disahkan dan dikirim ke Staf.`,
      );
    } catch (err) {
      showError(
        'Gagal Mengesahkan',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat mengesahkan Form Nilai KP.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <DsSectionCard className={cardSurfaceCls}>
        <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-[#0038BC]" />
          Memuat detail Form Nilai KP…
        </div>
      </DsSectionCard>
    );
  }

  if (error || !item) {
    return <Alert t="error">{error || 'Data Form Nilai KP tidak ditemukan.'}</Alert>;
  }

  const isDone = item.formNilaiStatus === 'TERKIRIM_STAF';

  return (
    <div className="space-y-4">
      <DsSectionCard className={cardSurfaceCls}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#0038BC]">
              {item.nama} ({item.nim})
            </h2>
            <p className="text-xs text-slate-500 font-mono tabular-nums">
              Nilai: {item.score} ({item.gradeLetter})
            </p>
          </div>

          <span
            className={`rounded-full px-3 py-1 text-xs font-bold border ${
              isDone
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-700 border-amber-200'
            }`}
          >
            {isDone ? 'Selesai' : 'Menunggu TTD'}
          </span>
        </div>

        {/* Pratinjau Dokumen Resmi (PDF Kanonik) */}
        <div className="rounded-xl border border-slate-200 bg-[#EEEEEE]/50 overflow-hidden">
          {pdfLoading ? (
            <div className="flex items-center justify-center gap-2 py-16 text-xs sm:text-sm text-slate-600">
              <Loader2 className="w-4 h-4 animate-spin text-[#0038BC]" />
              Memuat pratinjau Form Nilai KP…
            </div>
          ) : pdfError ? (
            <div className="p-4">
              <Alert t="error">{pdfError}</Alert>
            </div>
          ) : pdfUrl ? (
            <iframe
              title="Pratinjau Form Nilai KP"
              src={pdfUrl}
              className="w-full h-[65vh] bg-white"
            />
          ) : (
            <div className="p-4">
              <Alert t="info">Pratinjau PDF Form Nilai KP belum tersedia.</Alert>
            </div>
          )}
        </div>

        {/* Checklist TTD Digital & Submit */}
        {!isDone && (
          <>
            <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-[#EEEEEE]/40 px-3.5 py-2.5 text-xs font-semibold text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={useDigitalSignature}
                onChange={(e) => setUseDigitalSignature(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#0038BC] focus:ring-[#0038BC]"
              />
              <span>
                TTD Digital{' '}
                {kaprodiSigDataUri
                  ? '(Sematkan tanda tangan/stempel PNG Kaprodi)'
                  : '(Belum ada TTD/stempel PNG di Pengaturan)'}
              </span>
            </label>

            <div className="flex justify-end border-t border-slate-200 pt-4">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleApprove()}
                className={primaryBtnCls}
              >
                <FileCheck2 className="w-4 h-4" />
                {submitting ? 'Mengesahkan…' : 'Sahkan'}
              </button>
            </div>
          </>
        )}
      </DsSectionCard>

      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
