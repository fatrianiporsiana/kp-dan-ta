import { useState } from 'react';
import { CheckCircle, FileCheck2, FilePlus2, Lock } from 'lucide-react';
import { useAuth } from '../../../Auth';
import { Card, Badge } from '../../../components/ui';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { kpApi, type KPFormDocument } from './api';

import {
  type Form,
  type PreviewTarget,
  TemplateKP,
  FileReaderModal,
  resolveFilePreview,
} from './shared';

export { FileReaderModal, resolveFilePreview, type PreviewTarget };

export const DOC_FIELDS: [string, string][] = [
  ['transkrip', 'Transkrip Nilai Terbaru'],
  ['krs', 'KRS Semester Berjalan'],
  ['bayar', 'Bukti Pembayaran Kuliah'],
];

function Notice({
  tone,
  children,
}: {
  tone: 'ok' | 'info';
  children: React.ReactNode;
}) {
  const toneClass =
    tone === 'ok'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : 'border-[#EF8F00]/40 bg-[#EF8F00]/10 text-slate-800';

  return (
    <div className={`rounded-lg border px-4 py-3 text-sm ${toneClass}`}>
      {children}
    </div>
  );
}

export function StatusCard({
  st,
  regData,
  regFormDoc,
  regSubmittedAt,
  company,
  nim,
  name,
}: {
  st: string;
  regData: Form;
  regFormDoc?: KPFormDocument;
  regSubmittedAt?: string;
  assignedDosen?: string;
  company?: string;
  nim?: string;
  name?: string;
}) {
  const { user } = useAuth();
  const isApproved = st === 'APPROVED' || st === 'COMPLETED';
  const [preview, setPreview] = useState<PreviewTarget | null>(null);
  const { popup, showError, closePopup } = useActionPopup();

  const resolvedName = user?.name || name || regFormDoc?.nama || '-';
  const resolvedNim = user?.nim || nim || regFormDoc?.nim || '-';

  const infoRows: [string, string][] = [
    ['Nama / NPM', `${resolvedName} (${resolvedNim})`],
    ['Jalur KP', regData.jalurKp || 'Magang'],
    ['Semester / IPK', `${regData.semester || '-'} / ${regData.ipk || '-'}`],
    ['Email', regData.email || '-'],
    ['Judul KP', regData.judul || '-'],
    ['Usulan Pembimbing 1', regData.dosen || '-'],
    ['Usulan Pembimbing 2', regData.dosen2 || '-'],
    ['Instansi', regData.company || company || '-'],
    ['Bidang / Kota', `${regData.field || '-'} / ${regData.city || '-'}`],
    ['Alamat Instansi', regData.companyAddress || '-'],
    ['Pembimbing Lapangan', regData.fieldSupervisor || '-'],
  ];

  const handleView = async (key: string, label: string, fileName: string) => {
    const docId = regData[`${key}DocId`];
    if (docId) {
      try {
        const url = await kpApi.fetchDocumentBlobUrl(docId);
        setPreview({ label, fileName, url });
        return;
      } catch {
        showError('Pratinjau Gagal', `Berkas "${label}" tidak dapat dimuat dari server.`);
        return;
      }
    }
    const target = await resolveFilePreview(key, label, fileName, regData);
    if (!target) {
      showError('Pratinjau Gagal', `Berkas "${label}" tidak dapat dimuat.`);
      return;
    }
    setPreview(target);
  };

  const statusMessage =
    st === 'COMPLETED'
      ? 'Seluruh rangkaian Kerja Praktek Anda telah selesai dan tercatat di sistem.'
      : st === 'APPROVED'
        ? 'Pendaftaran Kerja Praktek Anda telah disetujui.'
        : 'Permohonan pendaftaran Kerja Praktek Anda sudah terkirim ke Staff dan sedang menunggu verifikasi.';

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <Card className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex items-center gap-3">
            <span
              className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
              style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
            >
              <FilePlus2 className="w-5 h-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
            </span>
            <h2 className="font-bold text-base sm:text-lg text-[#0038BC]">
              Pendaftaran Kerja Praktek
            </h2>
          </div>
          <Badge s={st as Parameters<typeof Badge>[0]['s']} />
        </div>

        <Notice tone={isApproved ? 'ok' : 'info'}>
          {isApproved ? (
            <span className="inline-flex items-center gap-2 text-[#157347] font-medium">
              <CheckCircle className="w-4 h-4 shrink-0 text-[#157347]" strokeWidth={1.85} />
              <span>{statusMessage}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0 text-[#EF8F00]" />
              <span>{statusMessage}</span>
            </span>
          )}
        </Notice>

        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#0038BC]">
              Ringkasan Pendaftaran Kerja Praktek
            </p>
            {regSubmittedAt && (
              <span className="text-[11px] text-slate-500">
                Dikirim: {new Date(regSubmittedAt).toLocaleString('id-ID')}
              </span>
            )}
          </div>

          <div className="divide-y divide-slate-200">
            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-sm">
              {infoRows.map(([k, v]) => (
                <div key={k} className="border-b border-slate-100 pb-2">
                  <span className="block text-xs font-medium text-slate-500">{k}</span>
                  <span className="font-semibold text-slate-800 wrap-break-word">{v}</span>
                </div>
              ))}
            </div>

            {DOC_FIELDS.map(([key, label]) => {
              const cleanName = (regData[key] || '').trim();
              const hasFile = Boolean(cleanName);

              return (
                <button
                  key={key}
                  type="button"
                  disabled={!hasFile}
                  onClick={() => void handleView(key, label, cleanName)}
                  className={`w-full px-4 py-3 text-left flex items-start gap-3 transition ${
                    hasFile
                      ? 'bg-white hover:bg-[#EEEEEE]/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0038BC]/30 cursor-pointer'
                      : 'bg-slate-50/70 cursor-not-allowed'
                  }`}
                >
                  <FileCheck2
                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                      hasFile ? 'text-[#EF8F00]' : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-medium text-slate-500">{label}</p>
                    <p
                      className={`mt-0.5 text-sm font-semibold ${
                        hasFile ? 'text-[#0038BC] break-all sm:truncate' : 'text-slate-400'
                      }`}
                      title={cleanName || 'Belum ada berkas'}
                    >
                      {cleanName || 'Belum ada berkas'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      {isApproved && <TemplateKP />}
      <FileReaderModal preview={preview} onClose={() => setPreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
