import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Eye, FileCheck2, Printer } from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../components/ActionPopup';
import { DsSectionCard } from '../../components/DesignSystem';
import { Alert } from '../../components/ui';
import { http } from '../../lib/http';
import {
  buildPenilaianDocumentHtml,
  downloadPenilaianPdf,
  type StoredKpGradePayload,
} from '../kp/dosen/penilaianKp';
import { dosenKpApi, dosenSettingsApi } from '../kp/dosen/api';
import { kpStaffApi } from '../kp/staff/api';
import { prodiApi } from './api';

interface KaprodiNilaiItem extends StoredKpGradePayload {
  nim: string;
  nama: string;
  formNilaiStatus: 'MENUNGGU_TTD_KAPRODI' | 'TERKIRIM_STAF';
}

const outlineBtnCls =
  'inline-flex items-center gap-1.5 rounded-xl border border-[#0038BC]/25 bg-white hover:bg-[#eef2fa]/60 px-3 py-1.5 text-xs font-bold text-[#0038BC] cursor-pointer transition';

const primaryBtnCls =
  'inline-flex items-center gap-1.5 rounded-xl bg-[#0038BC] hover:bg-[#002e9c] disabled:opacity-60 px-4 py-2 text-xs font-bold text-white cursor-pointer transition';

export function KaprodiPengesahanNilaiListPage() {
  const nav = useNavigate();
  const [items, setItems] = useState<KaprodiNilaiItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    http<{ success: boolean; data: KaprodiNilaiItem[] }>('/kp/prodi/nilai')
      .then((res) => {
        if (active) setItems(Array.isArray(res.data) ? res.data : []);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Gagal memuat daftar pengesahan nilai.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <DsSectionCard className="p-6 text-sm text-slate-500">
        Memuat daftar pengesahan Form Nilai KP…
      </DsSectionCard>
    );
  }

  if (error) {
    return <Alert t="error">{error}</Alert>;
  }

  return (
    <DsSectionCard className="p-5 sm:p-6 border border-slate-200 bg-white space-y-4">
      <div className="border-b border-slate-200 pb-3">
        <h2 className="text-lg font-bold text-[#0038BC]">Pengesahan Form Nilai KP</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Daftar nilai KP yang dikirim dosen pembimbing untuk disahkan oleh Kaprodi.
        </p>
      </div>

      {items.length === 0 ? (
        <Alert t="info">Belum ada Form Nilai KP yang menunggu pengesahan.</Alert>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-xs uppercase">
                <th className="py-2.5 px-3">Mahasiswa</th>
                <th className="py-2.5 px-3">Pembimbing</th>
                <th className="py-2.5 px-3">Nilai</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => {
                const done = item.formNilaiStatus === 'TERKIRIM_STAF';
                return (
                  <tr key={item.nim} className="hover:bg-[#eef2fa]/35">
                    <td className="py-3 px-3">
                      <p className="font-bold text-slate-900">{item.nama}</p>
                      <p className="font-mono text-xs text-slate-500">{item.nim}</p>
                    </td>
                    <td className="py-3 px-3 text-slate-700">{item.gradedBy || '-'}</td>
                    <td className="py-3 px-3 font-bold text-[#0038BC] tabular-nums">
                      {item.score} ({item.gradeLetter})
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold border ${
                          done
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {done ? 'Terkirim ke Staf' : 'Menunggu TTD Kaprodi'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          nav(`/app/prodi/pengesahan-nilai-kp/${encodeURIComponent(item.nim)}`)
                        }
                        className={outlineBtnCls}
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

export function KaprodiPengesahanNilaiDetailPage() {
  const nav = useNavigate();
  const { nim = '' } = useParams();
  const decodedNim = decodeURIComponent(nim);

  const [item, setItem] = useState<KaprodiNilaiItem | null>(null);
  const [kaprodiSigDataUri, setKaprodiSigDataUri] = useState<string | null>(null);
  const [useDigitalSignature, setUseDigitalSignature] = useState(true);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  const loadDetail = async () => {
    setLoading(true);
    setError('');
    try {
      const [detailRes, settingsRes] = await Promise.all([
        http<{ success: boolean; data: KaprodiNilaiItem }>(
          `/kp/prodi/nilai/${encodeURIComponent(decodedNim)}`,
        ),
        dosenSettingsApi.getSettings().catch(() => null),
      ]);
      setItem(detailRes.data);
      const sig =
        settingsRes?.signature_data_url || detailRes.data.kaprodiSignatureDataUri || null;
      setKaprodiSigDataUri(sig);
      setUseDigitalSignature(Boolean(sig));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat detail Form Nilai KP.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDetail();
  }, [decodedNim]);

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
        `Nilai ${item.nama} (${item.nim}) disahkan, dikirim ke Staf, dan dipublikasikan ke Mahasiswa.`,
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
      <DsSectionCard className="p-6 text-sm text-slate-500">
        Memuat detail Form Nilai KP…
      </DsSectionCard>
    );
  }

  if (error || !item) {
    return <Alert t="error">{error || 'Data Form Nilai KP tidak ditemukan.'}</Alert>;
  }

  const isDone = item.formNilaiStatus === 'TERKIRIM_STAF';
  const previewPayload: StoredKpGradePayload = {
    ...item,
    kaprodiSignatureDataUri: useDigitalSignature ? kaprodiSigDataUri : null,
  };

  return (
    <div className="space-y-4">
      <DsSectionCard className="p-5 sm:p-6 border border-slate-200 bg-white space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => nav('/app/prodi/pengesahan-nilai-kp')}
              className={outlineBtnCls}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kembali
            </button>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-[#0038BC]">
                {item.nama} ({item.nim})
              </h2>
              <p className="text-xs text-slate-500">
                {item.jalurKp} • Kurikulum {item.curriculum} • Nilai: {item.score} (
                {item.gradeLetter})
              </p>
            </div>
          </div>

          <span
            className={`rounded-full px-3 py-1 text-xs font-bold border ${
              isDone
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-700 border-amber-200'
            }`}
          >
            {isDone ? 'Terkirim ke Staf' : 'Menunggu TTD Kaprodi'}
          </span>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-100 overflow-hidden">
          <iframe
            title="Pratinjau Form Nilai KP Kaprodi"
            srcDoc={buildPenilaianDocumentHtml(previewPayload)}
            className="w-full h-[62vh] bg-white"
          />
        </div>

        {!isDone && (
          <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-semibold text-slate-800 cursor-pointer">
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
                : '(Belum ada TTD/stempel PNG di Pengaturan Kaprodi)'}
            </span>
          </label>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={() => downloadPenilaianPdf(previewPayload)}
            className={outlineBtnCls}
          >
            <Printer className="w-3.5 h-3.5 text-[#EF8F00]" />
            Cetak PDF
          </button>
          {!isDone ? (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleApprove()}
              className={primaryBtnCls}
            >
              <FileCheck2 className="w-4 h-4" />
              {submitting ? 'Mengesahkan…' : 'Sahkan & Kirim ke Staf'}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
              <CheckCircle2 className="w-4 h-4" />
              Sudah Disahkan
            </span>
          )}
        </div>
      </DsSectionCard>

      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
