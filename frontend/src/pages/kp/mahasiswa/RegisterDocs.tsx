import { useState } from 'react';
import { FileCheck2 } from 'lucide-react';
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

export function StatusCard({
  st,
  regData,
  regFormDoc,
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
    ['Bidang / Kota', `${regData.field || '-'} • ${regData.city || '-'}`],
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

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <Card className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <h2 className="font-bold text-lg text-[#1d399c]">Status Pendaftaran</h2>
            <p className="text-sm text-slate-600 mt-1">
              {isApproved
                ? 'Pendaftaran disetujui.'
                : 'Permohonan Anda sudah terkirim ke Staff dan sedang menunggu verifikasi.'}
            </p>
          </div>
          <Badge s={st as Parameters<typeof Badge>[0]['s']} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-sm">
          {infoRows.map(([k, v]) => (
            <div key={k} className="border-b border-slate-100 pb-2">
              <span className="block text-xs font-medium text-slate-500">{k}</span>
              <span className="font-semibold text-slate-800 wrap-break-word">{v}</span>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#1d399c]">
            Berkas Persyaratan
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {DOC_FIELDS.map(([key, label]) => {
              const fileName = regData[key] || '-';
              const hasFile = Boolean(regData[key]);

              return (
                <button
                  key={key}
                  type="button"
                  disabled={!hasFile}
                  onClick={() => void handleView(key, label, fileName)}
                  className={`rounded-lg border px-3 py-2.5 text-left text-xs transition ${
                    hasFile
                      ? 'border-blue-200 bg-blue-50/50 hover:border-blue-500 hover:bg-blue-50 active:bg-blue-100/60 cursor-pointer'
                      : 'border-slate-200 bg-slate-50 cursor-not-allowed'
                  }`}
                >
                  <p className="font-medium text-slate-600 truncate" title={label}>
                    {label}
                  </p>
                  <p
                    className={`mt-1 font-semibold inline-flex items-center gap-1 truncate max-w-full ${
                      hasFile ? 'text-[#1d399c]' : 'text-slate-400'
                    }`}
                    title={fileName}
                  >
                    <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{fileName}</span>
                  </p>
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