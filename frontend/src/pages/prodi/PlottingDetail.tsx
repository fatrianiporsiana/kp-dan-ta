import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Check, Download, ExternalLink, FileText, X } from 'lucide-react';
import { useAuth } from '../../Auth';
import { ActionPopup, useActionPopup } from '../../components/ActionPopup';
import { AutoTextarea } from '../../components/ui';
import { DsSectionCard } from '../../components/DesignSystem';
import {
  buildFormKpDocumentHtml,
  generateFormKpPdf,
} from '../kp/staff/kpDocumentsPdf';
import {
  prodiApi,
  type DosenQuotaSummary,
  type PendingKpSupervisorAcc,
} from './api';
import { Alert, LoadError, PageLoader } from './shared';

function InfoRow({
  label,
  value,
  mono = false,
  highlight = false,
}: {
  label: string;
  value?: string | null;
  mono?: boolean;
  highlight?: boolean;
}) {
  return (
    <div className="border-b border-slate-100 py-2.5 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 text-xs sm:text-sm">
      <span className="sm:col-span-4 text-slate-500 font-medium">{label}</span>
      <span
        className={`sm:col-span-8 font-semibold text-left wrap-break-words ${
          highlight ? 'text-[#0038BC]' : 'text-slate-800'
        } ${mono ? 'font-mono tabular-nums' : ''}`}
      >
        {value || '-'}
      </span>
    </div>
  );
}

export default function PlottingDetail() {
  const { nim } = useParams<{ nim: string }>();
  const { role, user } = useAuth();

  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  const initialCached = nim ? prodiApi.getCachedKpPlottingDetail(nim) : null;
  const [item, setItem] = useState<PendingKpSupervisorAcc | null>(
    initialCached?.item ?? null,
  );
  const [dosenQuotas, setDosenQuotas] = useState<DosenQuotaSummary[]>(
    initialCached?.dosenQuotas ?? [],
  );
  const [loading, setLoading] = useState(!initialCached);
  const [error, setError] = useState<string | null>(null);

  const [selectedDosen, setSelectedDosen] = useState(
    initialCached?.item.assignedDosen || initialCached?.item.proposedDosen || '',
  );
  const [note, setNote] = useState(initialCached?.item.student.regNote || '');
  const [submitting, setSubmitting] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const loadDetail = useCallback(
    async (force = false) => {
      if (!nim) {
        setError('NPM mahasiswa tidak valid.');
        setLoading(false);
        return;
      }
      try {
        setError(null);
        const res = await prodiApi.getKpPlottingDetail(nim, { force });
        setItem(res.item);
        setDosenQuotas(res.dosenQuotas);
        setSelectedDosen(res.item.assignedDosen || res.item.proposedDosen || '');
        setNote(res.item.student.regNote || '');
      } catch (e) {
        setError(
          e instanceof Error
            ? e.message
            : 'Data pendaftaran KP mahasiswa tidak dapat dimuat dari server.',
        );
      } finally {
        setLoading(false);
      }
    },
    [nim],
  );

  useEffect(() => {
    void loadDetail(false);
  }, [loadDetail]);

  const formHtml = useMemo(() => {
    if (!item) return '';
    return buildFormKpDocumentHtml(item.student, false);
  }, [item]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  useEffect(() => {
    if (!previewUrl) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewUrl(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewUrl]);

  const openPreviewModal = () => {
    if (!formHtml) return;
    const blob = new Blob([formHtml], { type: 'text/html;charset=utf-8' });
    const nextUrl = URL.createObjectURL(blob);
    setPreviewUrl(nextUrl);
  };

  const closePreviewModal = () => {
    setPreviewUrl(null);
  };

  if (loading) return <PageLoader label="Memuat detail plotting…" />;
  if (error) {
    return <LoadError message={error} onRetry={() => void loadDetail(true)} />;
  }

  if (!item) {
    return (
      <DsSectionCard className="p-5 sm:p-6 border border-slate-200 bg-white">
        <Alert tone="danger">Data pendaftaran KP mahasiswa tidak ditemukan.</Alert>
      </DsSectionCard>
    );
  }

  const isSekprodi = role === 'sekprodi';
  const roleLabel = isSekprodi ? 'Sekretaris Program Studi' : 'Ketua Program Studi';
  const approverLabel = `${user?.name?.trim() || roleLabel} (${roleLabel})`;
  const isDecided =
    item.prodiApprovalStatus === 'APPROVED' || item.prodiApprovalStatus === 'REJECTED';

  const statusBadge =
    item.prodiApprovalStatus === 'APPROVED'
      ? { label: 'Disetujui', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
      : item.prodiApprovalStatus === 'REJECTED'
      ? { label: 'Ditolak', cls: 'bg-red-50 text-red-700 border-red-200' }
      : { label: 'Menunggu Penetapan', cls: 'bg-amber-50 text-amber-700 border-amber-200' };

  const proposed1Name = item.proposedDosen.trim();
  const proposed2Name = item.proposedDosen2.trim();
  const showProposed2 =
    Boolean(proposed2Name) &&
    proposed2Name.toLowerCase() !== proposed1Name.toLowerCase();
  const proposed2Quota = showProposed2
    ? dosenQuotas.find((q) => q.name.toLowerCase() === proposed2Name.toLowerCase())
    : undefined;
  const isProposed2Current =
    showProposed2 &&
    item.assignedDosen?.toLowerCase() === proposed2Name.toLowerCase();
  const isProposed2Full = Boolean(proposed2Quota?.isFull) && !isProposed2Current;

  const handleApprove = async () => {
    const dosen = selectedDosen.trim();
    if (!dosen) {
      showError('Dosen Belum Dipilih', 'Pilih dosen pembimbing KP terlebih dahulu.');
      return;
    }

    const quota = dosenQuotas.find((q) => q.name.toLowerCase() === dosen.toLowerCase());
    const isSameAssigned = item.assignedDosen?.toLowerCase() === dosen.toLowerCase();
    if (!isSameAssigned && quota?.isFull) {
      showError(
        'Kuota Penuh',
        `Kuota dosen pembimbing (${dosen}) sudah penuh (${quota.used}/${quota.maxQuota}).`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const updated = await prodiApi.approveKpSupervisor(
        item.nim,
        quota?.id ?? dosen,
        approverLabel,
      );
      setItem(updated.item);
      setDosenQuotas(updated.dosenQuotas);
      setSelectedDosen(updated.item.assignedDosen || dosen);
      setNote(updated.item.student.regNote || '');
      showSuccess(
        isDecided ? 'Penetapan Dosen Diperbarui' : 'Penetapan Dosen Disetujui',
        `Dosen pembimbing ${dosen} untuk ${item.name} (${item.nim}) berhasil ditetapkan.`,
      );
    } catch (e) {
      showError(
        'Gagal Menetapkan Dosen',
        e instanceof Error ? e.message : 'Terjadi kendala saat menetapkan dosen pembimbing.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReject = async () => {
    const cleanNote = note.trim();
    if (!cleanNote) {
      showError(
        'Catatan Penolakan Wajib Diisi',
        'Tuliskan alasan penolakan pada kolom catatan terlebih dahulu.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const updated = await prodiApi.rejectKpSupervisor(item.nim, cleanNote);
      setItem(updated.item);
      setDosenQuotas(updated.dosenQuotas);
      setNote(updated.item.student.regNote || cleanNote);
      showSuccess(
        'Pendaftaran KP Ditolak',
        `Penolakan untuk ${item.name} (${item.nim}) berhasil disimpan.`,
      );
    } catch (e) {
      showError(
        'Gagal Menolak Pendaftaran',
        e instanceof Error ? e.message : 'Terjadi kendala saat menolak pendaftaran.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <DsSectionCard className="p-5 sm:p-6 border border-slate-200 bg-white space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-[#0038BC] leading-tight">
              Plotting Pembimbing — {item.name}
            </h2>
            <p className="text-xs text-slate-500 font-mono tabular-nums mt-1">
              NIM: {item.nim} • {item.jalurKp} • {item.company}
            </p>
          </div>
          <span
            className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${statusBadge.cls}`}
          >
            {statusBadge.label}
          </span>
        </div>

        <section className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] border-b border-slate-200 pb-2">
            Data Mahasiswa &amp; Usulan Pembimbing
          </h3>
          <div>
            <InfoRow label="NIM" value={item.nim} mono />
            <InfoRow label="Nama" value={item.name} />
            <InfoRow label="Jalur KP" value={item.jalurKp} />
            <InfoRow label="Instansi" value={item.company} />
            <InfoRow label="Topik KP" value={item.title} />
            <InfoRow label="Pembimbing Lapangan" value={item.student.fieldSupervisor} />
            <InfoRow label="Usulan Pembimbing 1" value={item.proposedDosen} />
            <InfoRow label="Usulan Pembimbing 2" value={item.proposedDosen2} />
            {item.assignedDosen && (
              <InfoRow label="Pembimbing Ditetapkan" value={item.assignedDosen} highlight />
            )}
          </div>
        </section>

        <section className="space-y-3 border-t border-slate-200 pt-5">
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <button
              type="button"
              onClick={openPreviewModal}
              className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-[#eef2fa]/55 transition cursor-pointer"
            >
              <FileText className="w-4 h-4 text-[#EF8F00] shrink-0" />
              <span className="text-xs font-bold uppercase tracking-wider text-[#0038BC]">
                FORM PENDAFTARAN KERJA PRAKTEK
              </span>
            </button>
          </div>
        </section>

        <section className="space-y-4 border-t border-slate-200 pt-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#0038BC] border-b border-slate-200 pb-2">
            Penetapan Dosen Pembimbing
          </h3>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6 space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Usulan Dosen Pembimbing 1
              </label>
              <select
                value={selectedDosen}
                onChange={(e) => setSelectedDosen(e.target.value)}
                disabled={submitting}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15"
              >
                <option value="">-- Pilih Dosen Pembimbing --</option>
                {dosenQuotas.map((q) => {
                  const isCurrent =
                    item.assignedDosen?.toLowerCase() === q.name.toLowerCase();
                  const disabled = q.isFull && !isCurrent;
                  return (
                    <option key={q.id ?? q.name} value={q.name} disabled={disabled}>
                      {q.name} (Kuota: {q.used}/{q.maxQuota}
                      {disabled ? ' - Penuh' : ''})
                    </option>
                  );
                })}
              </select>

              {showProposed2 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                  <span className="text-slate-600">
                    Usulan 2: <b className="text-slate-800">{proposed2Name}</b>
                    {proposed2Quota && (
                      <span className="text-slate-500">
                        {' '}
                        ({proposed2Quota.used}/{proposed2Quota.maxQuota}
                        {isProposed2Full ? ' - Penuh' : ''})
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    disabled={submitting || isProposed2Full}
                    onClick={() => setSelectedDosen(proposed2Name)}
                    className="rounded-lg border border-[#0038BC]/30 bg-white px-2.5 py-1 text-xs font-bold text-[#0038BC] hover:bg-[#0038BC] hover:text-white disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
                  >
                    Pakai
                  </button>
                </div>
              )}
            </div>

            <div className="lg:col-span-6 space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Catatan (wajib jika menolak)
              </label>
              <AutoTextarea
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                disabled={submitting}
                placeholder="Tuliskan catatan atau alasan penolakan..."
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleApprove()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0038BC] hover:bg-[#002a8f] disabled:opacity-50 px-4 py-2.5 text-xs sm:text-sm font-bold text-white transition cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>Tetapkan</span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleReject()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 px-4 py-2.5 text-xs sm:text-sm font-bold text-white transition cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Tolak</span>
            </button>
          </div>
        </section>
      </DsSectionCard>

      {previewUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau Form Pendaftaran KP"
          onClick={closePreviewModal}
        >
          <div
            className="w-full max-w-4xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#0038BC] truncate">
                  Pratinjau Form Pendaftaran KP
                </p>
                <p className="text-xs text-slate-500 truncate">
                  {item.name} ({item.nim}) • {item.company}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => generateFormKpPdf(item.student, true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0038BC] hover:bg-[#002a8f] px-3 py-1.5 text-xs font-semibold text-white transition cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh</span>
                </button>
                <a
                  href={previewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 px-2.5 py-1.5 text-xs font-semibold text-[#0038BC] transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Tab</span>
                </a>
                <button
                  type="button"
                  onClick={closePreviewModal}
                  aria-label="Tutup"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Tutup</span>
                </button>
              </div>
            </div>

            <div className="p-4 bg-slate-50">
              <iframe
                title={`Pratinjau Form KP ${item.nim}`}
                src={previewUrl}
                className="h-[70vh] w-full rounded-xl border border-slate-200 bg-white"
              />
            </div>
          </div>
        </div>
      )}

      <ActionPopup popup={popup} onClose={closePopup} />
    </div>
  );
}
