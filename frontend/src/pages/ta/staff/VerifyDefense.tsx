import { useState } from 'react';
import { Check, Eye, FileCheck2, X } from 'lucide-react';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { Alert, Badge } from '../../../components/ui';
import { DsSectionCard } from '../../../components/DesignSystem';
import { taStaffApi, type StudentTA } from './api';
import {
  LoadError,
  StaffFileReaderModal,
  StaffLoadingCard,
  fmtDate,
  fmtSize,
  resolveStaffFilePreview,
  staffBtnCls,
  staffInputCls,
  useSnapshot,
  type StaffPreviewTarget,
} from './shared';

const DEFENSE_DOC_LABELS: Record<string, string> = {
  pasFoto: 'Pas Foto',
  draf: 'Draf Laporan Tugas Akhir',
  kartuBimbingan: 'Scan Kartu Bimbingan (Bolak-Balik)',
  transkrip: 'Transkrip Nilai Terbaru',
  toefl: 'Sertifikat TOEFL',
};

export default function VerifyDefense() {
  const { data, loading, error, reload } = useSnapshot();
  const { popup, showSuccess, showError, closePopup } = useActionPopup();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyNim, setBusyNim] = useState<string | null>(null);
  const [preview, setPreview] = useState<StaffPreviewTarget | null>(null);

  if (loading) {
    return <StaffLoadingCard text="Memuat data pengajuan sidang TA…" />;
  }

  if (error || !data) {
    return <LoadError message={error || 'Data tidak tersedia.'} onRetry={() => void reload()} />;
  }

  const applicants = data.students.filter(
    (s) => s.defenseStatus && s.defenseStatus !== 'NONE',
  );
  const pendingCount = applicants.filter((s) => s.defenseStatus === 'PENDING').length;

  const decide = async (student: StudentTA, approved: boolean) => {
    const note = notes[student.nim]?.trim() || '';
    if (!approved && !note) {
      showError('Catatan Diperlukan', 'Isi catatan revisi sebelum menolak berkas sidang.');
      return;
    }

    setBusyNim(student.nim);
    try {
      if (approved) {
        await taStaffApi.approveDefense(student.nim);
        showSuccess(
          'Berkas Sidang Disetujui',
          `Pengajuan sidang ${student.name} (${student.nim}) disetujui. Silakan jadwalkan sidang di menu Jadwal Sidang.`,
        );
      } else {
        await taStaffApi.rejectDefense(student.nim, note);
        showSuccess(
          'Berkas Sidang Ditolak / Revisi',
          `Pengajuan sidang ${student.name} (${student.nim}) dikembalikan dengan catatan revisi.`,
        );
      }
      await reload();
    } catch (err) {
      showError(
        'Gagal Memproses',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses berkas sidang.',
      );
    } finally {
      setBusyNim(null);
    }
  };

  return (
    <DsSectionCard className="p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-orange-50 text-[#e07016] p-2.5">
            <FileCheck2 className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-bold text-lg text-[#1d399c]">Sidang Tugas Akhir</h2>
            <p className="text-xs text-slate-500">
              Verifikasi kelengkapan berkas pengajuan sidang Tugas Akhir mahasiswa sebelum penjadwalan.
            </p>
          </div>
        </div>
        <span className="text-xs font-bold text-[#1d399c]">
          Menunggu: {pendingCount} • Total: {applicants.length}
        </span>
      </div>

      {applicants.length === 0 ? (
        <Alert t="info">Belum ada pengajuan sidang Tugas Akhir dari mahasiswa.</Alert>
      ) : (
        <div className="space-y-3">
          {applicants.map((s) => {
            const busy = busyNim === s.nim;
            return (
              <div
                key={s.nim}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-[#1d399c]">{s.name}</span>
                      <span className="font-mono text-xs text-slate-500">({s.nim})</span>
                      <Badge s={s.defenseStatus || 'PENDING'} />
                    </div>
                    <p className="text-xs text-slate-700 font-medium">{s.title}</p>
                    <p className="text-[11px] text-slate-500">
                      Pembimbing: <b>{s.mainSupervisor?.name || '-'}</b>
                      {s.coSupervisor ? ` • Co: ${s.coSupervisor.name}` : ''} • Tgl Ajuan:{' '}
                      {fmtDate(s.defenseSubmittedAt)}
                    </p>
                  </div>
                </div>

                {s.defenseFiles && Object.keys(s.defenseFiles).length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {Object.entries(s.defenseFiles).map(([key, file]) => {
                      const label = DEFENSE_DOC_LABELS[key] || key;
                      return (
                        <div
                          key={key}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800 truncate">{label}</p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {file.name} · {fmtSize(file.size)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={async () =>
                              setPreview(
                                await resolveStaffFilePreview(
                                  key,
                                  label,
                                  file.name,
                                  s.defenseData,
                                  { size: file.size },
                                ),
                              )
                            }
                            className={staffBtnCls.outlineBlueSm}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Lihat
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {s.defenseStatus === 'PENDING' && (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-2 border-t border-slate-200">
                    <input
                      type="text"
                      value={notes[s.nim] ?? ''}
                      onChange={(e) => setNotes((prev) => ({ ...prev, [s.nim]: e.target.value }))}
                      placeholder="Catatan revisi (wajib jika menolak)..."
                      className={`${staffInputCls} flex-1`}
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void decide(s, false)}
                        className={staffBtnCls.danger}
                      >
                        <X className="w-4 h-4" />
                        Tolak
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void decide(s, true)}
                        className={staffBtnCls.save}
                      >
                        <Check className="w-4 h-4" />
                        Setujui
                      </button>
                    </div>
                  </div>
                )}

                {s.defenseStatus === 'REJECTED' && s.defenseNote && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    Catatan Revisi: {s.defenseNote}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      <StaffFileReaderModal preview={preview} onClose={() => setPreview(null)} />
      <ActionPopup popup={popup} onClose={closePopup} />
    </DsSectionCard>
  );
}
