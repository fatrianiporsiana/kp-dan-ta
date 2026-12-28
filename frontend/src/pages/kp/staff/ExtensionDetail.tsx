import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, FileCheck2, X } from 'lucide-react';
import { Alert, Badge } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { kpStaffApi, type StudentKP } from './api';
import {
  LoadError,
  StaffFileReaderModal,
  StaffLoadingCard,
  resolveStaffFilePreview,
  staffBtnCls,
  useSnapshot,
  type StaffPreviewTarget,
} from './shared';

const EXT_DOC_FIELDS: Array<{
  key: 'kartuBimbingan' | 'frsSemesterDepan' | 'buktiPembayaran';
  label: string;
}> = [
  { key: 'kartuBimbingan', label: 'Scan Kartu Bimbingan (Bolak-Balik)' },
  { key: 'frsSemesterDepan', label: 'FRS Semester Berjalan' },
  { key: 'buktiPembayaran', label: 'Bukti Pembayaran Kuliah' },
];

function InfoRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: React.ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="grid grid-cols-[140px_1fr] sm:grid-cols-[175px_1fr] gap-3 py-2 border-b border-slate-100 last:border-b-0 items-baseline">
      <span className="text-xs font-semibold text-slate-500">{label}</span>
      <span
        className={`text-xs sm:text-sm font-semibold text-slate-900 wrap-break-words ${
          mono ? 'font-mono tabular-nums' : ''
        }`}
      >
        {value || <span className="text-slate-400 font-normal">-</span>}
      </span>
    </div>
  );
}

export default function ExtensionDetail({
  backTo = '/app/perpanjangan-kp',
  backLabel = 'Kembali ke Daftar Perpanjangan',
  headerTabs,
}: {
  backTo?: string;
  backLabel?: string;
  headerTabs?: React.ReactNode;
} = {}) {
  const { nim = '' } = useParams<{ nim: string }>();
  const nav = useNavigate();
  const { data, loading, error, reload } = useSnapshot();

  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; msg: string } | null>(null);
  const [preview, setPreview] = useState<StaffPreviewTarget | null>(null);
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  if (loading) {
    return <StaffLoadingCard text="Memuat detail pengajuan perpanjangan…" />;
  }

  if (error || !data) {
    return <LoadError message={error || 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  const student: StudentKP | null =
    data.students.find((s) => s.nim === nim && s.extStatus && s.extStatus !== 'NONE') ?? null;

  if (!student) {
    return (
      <DsSectionCard className="p-5 sm:p-6 space-y-4 border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => nav(backTo)}
          className={staffBtnCls.outlineBlueSm}
        >
          <ArrowLeft className="w-4 h-4" />
          {backLabel}
        </button>
        <Alert t="error">
          Pengajuan perpanjangan KP untuk NIM {nim || '-'} tidak ditemukan.
        </Alert>
      </DsSectionCard>
    );
  }

  const handlePreviewFile = async (
    key: 'kartuBimbingan' | 'frsSemesterDepan' | 'buktiPembayaran',
    label: string,
  ) => {
    const fileName = student.extData?.[key] || student.extFiles?.[key]?.name || '';
    if (!fileName) return;
    const docId = student.extData?.[`${key}DocId`];
    if (docId) {
      try {
        const url = await kpStaffApi.fetchDocumentBlobUrl(docId);
        const kind = /\.(png|jpe?g|webp|gif)$/i.test(fileName) ? 'image' : 'pdf';
        setPreview({
          label,
          fileName,
          url,
          kind,
          size: student.extFiles?.[key]?.size,
        });
        return;
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : `Berkas "${label}" gagal dimuat dari server.`;
        setFeedback({ type: 'error', msg });
        showError('Pratinjau Gagal', msg);
        return;
      }
    }

    const localPreview = await resolveStaffFilePreview(key, label, fileName, student.extData, {
      size: student.extFiles?.[key]?.size,
    });
    if (localPreview) {
      setPreview(localPreview);
    } else {
      const msg = `Berkas "${label}" belum tersedia di server.`;
      setFeedback({ type: 'error', msg });
      showError('Pratinjau Gagal', msg);
    }
  };

  const decide = async (approved: boolean) => {
    setFeedback(null);
    setBusy(true);
    const extId = student.extData?.extId;
    try {
      if (approved) {
        await kpStaffApi.approveExtension(student.nim, extId);
        const msg = `Perpanjangan KP untuk NIM ${student.nim} telah disetujui.`;
        setFeedback({ type: 'ok', msg });
        showSuccess('Perpanjangan KP Disetujui', msg);
      } else {
        await kpStaffApi.rejectExtension(
          student.nim,
          note.trim() || 'Perlu dilengkapi',
          extId,
        );
        const msg = `Pengajuan perpanjangan KP untuk NIM ${student.nim} ditolak.`;
        setFeedback({ type: 'ok', msg });
        showSuccess('Perpanjangan KP Ditolak', msg);
      }
      await reload();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memproses perpanjangan KP.';
      setFeedback({ type: 'error', msg });
      showError('Proses Perpanjangan Gagal', msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">

      {feedback && <Alert t={feedback.type}>{feedback.msg}</Alert>}

      <DsSectionCard className="p-5 sm:p-6 border border-slate-200 bg-white space-y-6">
        <div className="border-b border-slate-200">
          <div className={`flex flex-wrap items-start justify-between gap-3 ${headerTabs ? 'pb-3' : 'pb-4'}`}>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-[#0038BC] leading-tight">
                Detail Perpanjangan KP — {student.name}
              </h2>
              <p className="text-xs text-slate-500 font-mono tabular-nums mt-1">
                NPM: {student.nim} • Jalur: {student.regData?.jalurKp || 'Magang'}
              </p>
            </div>
            {student.extStatus && <Badge s={student.extStatus} />}
          </div>
          {headerTabs}
        </div>

        <section className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] border-b border-slate-200 pb-2">
            Data Mahasiswa &amp; Instansi
          </h3>
          <div>
            <InfoRow label="NIM / NPM" value={student.nim} mono />
            <InfoRow label="Nama Lengkap" value={student.name} />
            <InfoRow label="Instansi" value={student.company || '-'} />
            <InfoRow label="Pembimbing Lapangan" value={student.fieldSupervisor || '-'} />
            <InfoRow label="Judul / Topik KP" value={student.regData?.judul || '-'} />
            {student.extSubmittedAt && (
              <InfoRow
                label="Tanggal Pengajuan"
                value={new Date(student.extSubmittedAt).toLocaleString('id-ID')}
              />
            )}
          </div>
        </section>

        <section className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] border-b border-slate-200 pb-2">
            Alasan Perpanjangan
          </h3>
          <p className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-xs sm:text-sm text-slate-800 whitespace-pre-line leading-relaxed">
            {student.extData?.alasan || '-'}
          </p>
        </section>

        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC]">
              Berkas Persyaratan Perpanjangan
            </h3>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white divide-y divide-slate-100 overflow-hidden">
            {EXT_DOC_FIELDS.map(({ key, label }) => {
              const fileName = student.extData?.[key] || student.extFiles?.[key]?.name || '';
              const hasFile = Boolean(fileName);
              return (
                <button
                  key={key}
                  type="button"
                  disabled={!hasFile}
                  onClick={() => void handlePreviewFile(key, label)}
                  className={`w-full text-left px-4 py-3.5 flex items-start gap-3 transition ${
                    hasFile
                      ? 'hover:bg-[#eef2fa]/55 cursor-pointer'
                      : 'opacity-65 cursor-not-allowed bg-slate-50/50'
                  }`}
                >
                  <FileCheck2 className="w-4 h-4 text-[#EF8F00] shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-slate-500 font-medium">{label}</p>
                    <p
                      className={`text-xs sm:text-sm font-bold truncate mt-0.5 ${
                        hasFile ? 'text-[#0038BC]' : 'text-slate-400'
                      }`}
                    >
                      {fileName || 'Belum diunggah'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {student.extStatus === 'PENDING' ? (
          <div className="space-y-3 border-t border-slate-200 pt-4">
            <label className="text-xs font-bold text-[#0038BC] block">
              Catatan Verifikasi Perpanjangan
            </label>
            <input
              type="text"
              placeholder="Catatan penolakan (opsional jika ditolak)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void decide(false)}
                className={staffBtnCls.danger}
              >
                <X className="w-4 h-4" />
                Tolak
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void decide(true)}
                className={staffBtnCls.save}
              >
                <Check className="w-4 h-4" />
                {busy ? 'Memproses…' : 'Setujui'}
              </button>
            </div>
          </div>
        ) : (
          student.extNote && (
            <Alert t={student.extStatus === 'REJECTED' ? 'error' : 'info'}>
              Catatan: {student.extNote}
            </Alert>
          )
        )}
      </DsSectionCard>

      <StaffFileReaderModal preview={preview} onClose={() => setPreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
