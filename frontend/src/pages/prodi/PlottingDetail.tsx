import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Check, Download, FileText, X } from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../components/ActionPopup';
import {
  buildFormKpDocumentHtml,
  generateFormKpPdf,
} from '../kp/staff/kpDocumentsPdf';
import { prodiApi } from './api';
import { Alert, Card, LoadError, Page, PageHeader, PageLoader, useSnapshot } from './shared';

export default function PlottingDetail() {
  const { nim } = useParams<{ nim: string }>();
  const [searchParams] = useSearchParams();
  const isEditMode = searchParams.get('mode') === 'edit';
  const nav = useNavigate();

  const { data, loading, error, reload } = useSnapshot();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();

  const [selectedDosen, setSelectedDosen] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const item = useMemo(
    () => data?.pendingKpAcc.find((p) => p.nim === nim),
    [data?.pendingKpAcc, nim],
  );

  useEffect(() => {
    if (!item) return;
    setSelectedDosen(item.assignedDosen || item.proposedDosen || '');
    setNote(item.student.regNote || '');
  }, [item]);

  const formHtml = useMemo(() => {
    if (!item) return '';
    return buildFormKpDocumentHtml(item.student, false);
  }, [item]);

  if (loading) return <PageLoader />;
  if (error || !data) {
    return (
      <Page>
        <LoadError message={error ?? 'Data kosong.'} onRetry={reload} />
      </Page>
    );
  }

  if (!item) {
    return (
      <Page>
        <Card className="space-y-3">
          <Alert tone="danger">Data pendaftaran KP mahasiswa tidak ditemukan.</Alert>
          <button
            type="button"
            onClick={() => nav('/app/prodi/penetapan-dosen')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#0038BC]/30 bg-white px-3.5 py-2 text-xs font-bold text-[#0038BC] hover:bg-[#0038BC]/5 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Daftar Plotting
          </button>
        </Card>
      </Page>
    );
  }

  const { dosenQuotas, user } = data;
  const roleLabel = user.isKaprodi ? 'Ketua Program Studi' : 'Sekretaris Program Studi';
  const approverLabel = `${user.name} (${roleLabel})`;
  const isDecided =
    item.prodiApprovalStatus === 'APPROVED' || item.prodiApprovalStatus === 'REJECTED';

  const statusBadge =
    item.prodiApprovalStatus === 'APPROVED'
      ? { label: 'Disetujui', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
      : item.prodiApprovalStatus === 'REJECTED'
      ? { label: 'Ditolak', cls: 'bg-red-50 text-red-700 border-red-200' }
      : { label: 'Menunggu Penetapan', cls: 'bg-amber-50 text-amber-700 border-amber-200' };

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
      await prodiApi.approveKpSupervisor(item.nim, dosen, approverLabel);
      await reload();
      showSuccess(
        isEditMode || isDecided
          ? 'Penetapan Dosen Diperbarui'
          : 'Penetapan Dosen Disetujui',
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
      await prodiApi.rejectKpSupervisor(item.nim, cleanNote);
      await reload();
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
    <Page>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => nav('/app/prodi/penetapan-dosen')}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#0038BC]/30 bg-white px-3.5 py-2 text-xs font-bold text-[#0038BC] hover:bg-[#0038BC]/5 transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Plotting
        </button>
        <span
          className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${statusBadge.cls}`}
        >
          {statusBadge.label}
        </span>
      </div>

      <PageHeader
        title={`Detail Plotting — ${item.name} (${item.nim})`}
        subtitle={`Jalur KP: ${item.jalurKp} • Instansi: ${item.company}`}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 space-y-4">
          <Card title="Ringkasan & Usulan Pembimbing">
            <div className="space-y-2 text-xs text-slate-700">
              <p>
                <b>Nama Mahasiswa:</b> {item.name}
              </p>
              <p>
                <b>NPM:</b> {item.nim}
              </p>
              <p>
                <b>Jalur KP:</b> {item.jalurKp}
              </p>
              <p>
                <b>Topik / Judul KP:</b> {item.title}
              </p>
              <p>
                <b>Instansi:</b> {item.company}
              </p>
              <p>
                <b>Pembimbing Lapangan:</b> {item.student.fieldSupervisor || '-'}
              </p>
              <p>
                <b>Usulan Pembimbing 1:</b> {item.proposedDosen || '-'}
              </p>
              <p>
                <b>Usulan Pembimbing 2:</b> {item.proposedDosen2 || '-'}
              </p>
              {item.assignedDosen && (
                <p>
                  <b>Pembimbing Ditetapkan:</b>{' '}
                  <span className="font-bold text-[#0038BC]">{item.assignedDosen}</span>
                </p>
              )}
            </div>
          </Card>

          <Card title={isEditMode ? 'Edit Penetapan Dosen Pembimbing' : 'Penetapan Dosen Pembimbing'}>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Pilih Dosen Pembimbing KP
                </label>
                <select
                  value={selectedDosen}
                  onChange={(e) => setSelectedDosen(e.target.value)}
                  disabled={submitting}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 focus:border-[#0038BC] focus:outline-none"
                >
                  <option value="">-- Pilih Dosen Pembimbing --</option>
                  {dosenQuotas.map((q) => {
                    const isCurrent =
                      item.assignedDosen?.toLowerCase() === q.name.toLowerCase();
                    const disabled = q.isFull && !isCurrent;
                    return (
                      <option key={q.name} value={q.name} disabled={disabled}>
                        {q.name} (Kuota: {q.used}/{q.maxQuota}
                        {disabled ? ' - Penuh' : ''})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Catatan (wajib jika menolak)
                </label>
                <textarea
                  rows={3}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  disabled={submitting}
                  placeholder="Tuliskan catatan atau alasan penolakan..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#0038BC] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleApprove()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0038BC] hover:bg-[#002a8f] disabled:opacity-50 px-4 py-2.5 text-xs sm:text-sm font-bold text-white transition cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{isEditMode || isDecided ? 'Simpan & Setujui' : 'Setujui'}</span>
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleReject()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-50 px-4 py-2.5 text-xs sm:text-sm font-bold text-red-700 transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>Tolak</span>
                </button>
              </div>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-7">
          <Card
            title="Pratinjau Form Pendaftaran KP (PDF)"
            aside={
              <button
                type="button"
                onClick={() => generateFormKpPdf(item.student)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#0038BC]/30 bg-white px-3 py-1.5 text-xs font-bold text-[#0038BC] hover:bg-[#0038BC]/5 transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh / Cetak PDF
              </button>
            }
          >
            <div className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
              <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
                <FileText className="w-4 h-4 text-[#EF8F00]" />
                <span>Formulir Permohonan Kerja Praktek — {item.name}</span>
              </div>
              <iframe
                title={`Form KP ${item.nim}`}
                srcDoc={formHtml}
                className="h-[680px] w-full bg-white"
              />
            </div>
          </Card>
        </div>
      </div>

      <ActionPopup popup={popup} onClose={closePopup} />
    </Page>
  );
}
