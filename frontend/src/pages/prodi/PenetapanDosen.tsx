import { useState } from 'react';
import {
  Calendar,
  CalendarClock,
  Clock,
  Eye,
  FileText,
  MapPin,
  Printer,
  UserCheck,
  X,
} from 'lucide-react';
import {
  Alert,
  Button,
  Card,
  LoadError,
  Page,
  PageHeader,
  PageLoader,
  useSnapshot,
} from './shared';
import {
  prodiApi,
  type PendingKpSupervisorAcc,
  type PendingTaSupervisorAcc,
} from './api';
import type { StudentKP } from '../kp/mahasiswa/api';
import {
  buildTaFormDocForStudent,
  TA_LECTURERS,
  type StudentTA,
} from '../ta/staff/api';
import { generateTaFormPdf } from '../ta/taDocumentsPdf';
import { TaFormPreviewModal } from '../ta/TaFormPreviewModal';
import { type TaFormDocData } from '../ta/taDocumentsPdf';

type TabId = 'kp' | 'ta' | 'sidang';
type DetailModalState =
  | { kind: 'kp'; item: PendingKpSupervisorAcc }
  | { kind: 'ta'; student: StudentTA }
  | null;

export default function PenetapanDosen() {
  const { data, loading, error, reload } = useSnapshot();
  const [tab, setTab] = useState<TabId>('kp');

  // KP state
  const [chosenDosen, setChosenDosen] = useState<Record<string, string>>({});
  const [submittingNim, setSubmittingNim] = useState<string | null>(null);

  // TA supervisor plotting state
  const [taMainChoice, setTaMainChoice] = useState<Record<string, string>>({});
  const [taCoChoice, setTaCoChoice] = useState<Record<string, string>>({});

  // TA defense plotting state
  const [sidangExaminers, setSidangExaminers] = useState<Record<string, string[]>>({});
  const [sidangSchedule, setSidangSchedule] = useState<
    Record<string, { date: string; time: string; room: string }>
  >({});

  // Detail & Form preview modals
  const [detailModal, setDetailModal] = useState<DetailModalState>(null);
  const [taFormPreview, setTaFormPreview] = useState<TaFormDocData | null>(null);

  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  if (loading) return <PageLoader />;
  if (error || !data) {
    return (
      <Page>
        <LoadError message={error ?? 'Data kosong.'} onRetry={reload} />
      </Page>
    );
  }

  const {
    pendingKpAcc,
    pendingTaAcc,
    pendingTaSidang,
    scheduledTaSidang,
    dosenQuotas,
    taLecturerQuotas,
    user,
  } = data;
  const roleLabel = user.isKaprodi ? 'Ketua Program Studi' : 'Sekretaris Program Studi';
  const approverLabel = `${user.name} (${roleLabel})`;

  const handleAssignKp = async (nim: string, defaultDosen: string) => {
    setActionError('');
    setActionSuccess('');
    const selected = (chosenDosen[nim] ?? defaultDosen).trim();
    if (!selected) {
      setActionError('Pilih dosen pembimbing KP terlebih dahulu.');
      return;
    }

    const qInfo = dosenQuotas.find(
      (q) => q.name.toLowerCase() === selected.toLowerCase(),
    );
    if (qInfo?.isFull) {
      setActionError(
        `Kuota dosen pembimbing (${selected}) sudah penuh (${qInfo.used}/${qInfo.maxQuota}).`,
      );
      return;
    }

    setSubmittingNim(nim);
    try {
      await prodiApi.approveKpSupervisor(nim, selected, approverLabel);
      setActionSuccess(`Dosen pembimbing KP ${selected} untuk NIM ${nim} berhasil ditetapkan.`);
      await reload();
    } catch (e) {
      setActionError(
        e instanceof Error ? e.message : 'Gagal menetapkan dosen pembimbing KP.',
      );
    } finally {
      setSubmittingNim(null);
    }
  };

  const handleAssignTa = async (item: PendingTaSupervisorAcc) => {
    setActionError('');
    setActionSuccess('');
    const mainId = (taMainChoice[item.nim] ?? item.proposed1 ?? '').trim();
    const coId = (taCoChoice[item.nim] ?? item.proposed2 ?? '').trim();
    if (!mainId) {
      setActionError('Pilih Dosen Pembimbing Utama TA terlebih dahulu.');
      return;
    }
    if (coId && coId === mainId) {
      setActionError('Co-Pembimbing harus berbeda dengan Pembimbing Utama.');
      return;
    }

    setSubmittingNim(item.nim);
    try {
      await prodiApi.approveTaSupervisor(item.nim, mainId, coId || undefined, approverLabel);
      setActionSuccess(`Dosen pembimbing TA untuk ${item.name} (${item.nim}) berhasil ditetapkan.`);
      await reload();
    } catch (e) {
      setActionError(
        e instanceof Error ? e.message : 'Gagal menetapkan dosen pembimbing TA.',
      );
    } finally {
      setSubmittingNim(null);
    }
  };

  const toggleSidangExaminer = (nim: string, lecturerId: string) => {
    setSidangExaminers((prev) => {
      const current = prev[nim] ?? [];
      if (current.includes(lecturerId)) {
        return { ...prev, [nim]: current.filter((id) => id !== lecturerId) };
      }
      if (current.length >= 2) {
        setActionError('Maksimal 2 dosen penguji untuk setiap sidang TA.');
        return prev;
      }
      setActionError('');
      return { ...prev, [nim]: [...current, lecturerId] };
    });
  };

  const handleScheduleSidang = async (student: StudentTA) => {
    setActionError('');
    setActionSuccess('');
    const examiners = sidangExaminers[student.nim] ?? [];
    const sched = sidangSchedule[student.nim] ?? { date: '', time: '', room: '' };
    if (examiners.length < 1 || examiners.length > 2) {
      setActionError('Pilih minimal 1 dan maksimal 2 dosen penguji.');
      return;
    }
    if (!sched.date || !sched.time || !sched.room.trim()) {
      setActionError('Lengkapi tanggal, waktu, dan ruangan sidang.');
      return;
    }
    setSubmittingNim(student.nim);
    try {
      await prodiApi.scheduleTaDefense(student.nim, examiners, {
        date: sched.date,
        time: sched.time,
        room: sched.room.trim(),
      });
      setActionSuccess(`Jadwal & penguji sidang ${student.name} (${student.nim}) berhasil ditetapkan.`);
      await reload();
    } catch (e) {
      setActionError(
        e instanceof Error ? e.message : 'Gagal menyimpan jadwal sidang TA.',
      );
    } finally {
      setSubmittingNim(null);
    }
  };

  const tabs: Array<{ id: TabId; label: string; count: number }> = [
    { id: 'kp', label: 'Plotting Pembimbing KP', count: pendingKpAcc.length },
    { id: 'ta', label: 'Plotting Pembimbing TA', count: pendingTaAcc.length },
    { id: 'sidang', label: 'Plotting Sidang TA', count: pendingTaSidang.length },
  ];

  return (
    <Page>
      <PageHeader
        title="Plotting Pembimbing"
        subtitle="Tetapkan dosen pembimbing KP & TA dari pendaftaran yang lolos verifikasi Staff, serta plotting penguji & jadwal sidang TA."
      />

      {actionError && <Alert tone="danger">{actionError}</Alert>}
      {actionSuccess && <Alert tone="success">{actionSuccess}</Alert>}

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTab(t.id);
              setActionError('');
            }}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
              tab === t.id
                ? 'bg-[#1d399c] text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-blue-50 hover:text-[#1d399c]'
            }`}
          >
            <span>{t.label}</span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] ${
                tab === t.id ? 'bg-white/20 text-white' : 'bg-orange-50 text-[#c66010]'
              }`}
            >
              {t.count}
            </span>
          </button>
        ))}
      </div>

      {/* ─── TAB 1: PLOTTING PEMBIMBING KP ─── */}
      {tab === 'kp' && (
        <Card
          title="Antrean Plotting Pembimbing KP"
          aside={
            <span className="rounded-full bg-orange-50 border border-orange-200 px-2.5 py-0.5 text-xs font-bold text-[#c66010]">
              Menunggu: {pendingKpAcc.length}
            </span>
          }
        >
          {pendingKpAcc.length === 0 ? (
            <p className="text-sm text-slate-500">
              Tidak ada mahasiswa KP yang menunggu plotting pembimbing.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white overflow-hidden">
              {pendingKpAcc.map((item) => {
                const currentChoice = chosenDosen[item.nim] ?? item.proposedDosen;
                const qInfo = dosenQuotas.find(
                  (q) => q.name.toLowerCase() === currentChoice.trim().toLowerCase(),
                );
                const isFull = Boolean(qInfo?.isFull);

                return (
                  <div
                    key={item.nim}
                    className="p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-blue-50/40 transition-colors"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <p className="text-sm font-bold text-[#1d399c]">{item.name}</p>
                        <span className="font-mono text-xs text-slate-500">({item.nim})</span>
                        <span className="text-xs font-semibold text-slate-700">
                          • {item.company}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 truncate" title={item.title}>
                        Topik: {item.title}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Usulan awal: <b>{item.proposedDosen || '-'}</b>
                      </p>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 shrink-0">
                      <Button
                        variant="outline"
                        icon={<Eye className="h-4 w-4" />}
                        onClick={() => setDetailModal({ kind: 'kp', item })}
                      >
                        Detail
                      </Button>

                      <select
                        value={currentChoice}
                        onChange={(e) =>
                          setChosenDosen((prev) => ({ ...prev, [item.nim]: e.target.value }))
                        }
                        aria-label={`Pilih dosen pembimbing untuk ${item.name}`}
                        className={`rounded-xl border bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 ${
                          isFull
                            ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                            : 'border-slate-300 focus:border-blue-600 focus:ring-blue-100'
                        }`}
                      >
                        <option value="">-- Pilih Dosen Pembimbing --</option>
                        {dosenQuotas.map((dq) => (
                          <option key={dq.name} value={dq.name} disabled={dq.isFull}>
                            {dq.name} ({dq.used}/{dq.maxQuota}
                            {dq.isFull ? ' • Penuh' : ''})
                          </option>
                        ))}
                      </select>

                      <Button
                        variant="primary"
                        loading={submittingNim === item.nim}
                        disabled={!currentChoice || isFull}
                        icon={<UserCheck className="h-4 w-4" />}
                        onClick={() => void handleAssignKp(item.nim, item.proposedDosen)}
                      >
                        Tetapkan
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* ─── TAB 2: PLOTTING PEMBIMBING TA ─── */}
      {tab === 'ta' && (
        <Card
          title="Antrean Plotting Pembimbing TA"
          aside={
            <span className="rounded-full bg-orange-50 border border-orange-200 px-2.5 py-0.5 text-xs font-bold text-[#c66010]">
              Menunggu: {pendingTaAcc.length}
            </span>
          }
        >
          {pendingTaAcc.length === 0 ? (
            <p className="text-sm text-slate-500">
              Tidak ada mahasiswa TA yang menunggu plotting pembimbing.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white overflow-hidden">
              {pendingTaAcc.map((item) => {
                const mainVal = taMainChoice[item.nim] ?? item.proposed1;
                const coVal = taCoChoice[item.nim] ?? item.proposed2;
                const formDoc =
                  item.student.formDoc || buildTaFormDocForStudent(item.student, TA_LECTURERS);

                return (
                  <div
                    key={item.nim}
                    className="p-4 space-y-3 hover:bg-blue-50/30 transition-colors"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-bold text-[#1d399c]">{item.name}</p>
                          <span className="font-mono text-xs text-slate-500">({item.nim})</span>
                          <span className="rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[11px] font-bold text-[#1d399c]">
                            {item.track === 'JURNAL' ? 'Jurnal Mandiri' : 'TA Skripsi'} • Reg{' '}
                            {item.regular}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700">Topik: {item.title}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          variant="outline"
                          icon={<Eye className="h-4 w-4" />}
                          onClick={() => setDetailModal({ kind: 'ta', student: item.student })}
                        >
                          Detail
                        </Button>
                        <Button
                          variant="outline"
                          icon={<FileText className="h-4 w-4" />}
                          onClick={() => setTaFormPreview(formDoc)}
                        >
                          Form TA
                        </Button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                      <div className="sm:col-span-5">
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Pembimbing Utama
                        </label>
                        <select
                          value={mainVal}
                          onChange={(e) => {
                            const val = e.target.value;
                            setTaMainChoice((prev) => ({ ...prev, [item.nim]: val }));
                            if (coVal === val) {
                              setTaCoChoice((prev) => ({ ...prev, [item.nim]: '' }));
                            }
                          }}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-600"
                        >
                          <option value="">-- Pilih Pembimbing Utama --</option>
                          {taLecturerQuotas.map((q) => (
                            <option
                              key={q.lecturer.id}
                              value={q.lecturer.id}
                              disabled={q.isFull}
                            >
                              {q.lecturer.name} ({q.used}/{q.maxQuota}
                              {q.isFull ? ' • Penuh' : ''})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-4">
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Co-Pembimbing (Opsional)
                        </label>
                        <select
                          value={coVal}
                          onChange={(e) =>
                            setTaCoChoice((prev) => ({ ...prev, [item.nim]: e.target.value }))
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-100 focus:border-blue-600"
                        >
                          <option value="">-- Tanpa Co-Pembimbing --</option>
                          {taLecturerQuotas
                            .filter((q) => q.lecturer.id !== mainVal)
                            .map((q) => (
                              <option key={q.lecturer.id} value={q.lecturer.id}>
                                {q.lecturer.name}
                              </option>
                            ))}
                        </select>
                      </div>

                      <div className="sm:col-span-3 flex justify-end">
                        <Button
                          variant="primary"
                          loading={submittingNim === item.nim}
                          disabled={!mainVal}
                          icon={<UserCheck className="h-4 w-4" />}
                          onClick={() => void handleAssignTa(item)}
                        >
                          Tetapkan
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* ─── TAB 3: PLOTTING SIDANG TA ─── */}
      {tab === 'sidang' && (
        <div className="space-y-4">
          <Card
            title="Antrean Plotting Sidang TA"
            aside={
              <span className="rounded-full bg-orange-50 border border-orange-200 px-2.5 py-0.5 text-xs font-bold text-[#c66010]">
                Menunggu: {pendingTaSidang.length}
              </span>
            }
          >
            {pendingTaSidang.length === 0 ? (
              <p className="text-sm text-slate-500">
                Tidak ada pengajuan sidang TA yang menunggu plotting penguji &amp; jadwal.
              </p>
            ) : (
              <div className="space-y-4">
                {pendingTaSidang.map((s) => {
                  const blockedIds = [s.mainSupervisor?.id, s.coSupervisor?.id].filter(Boolean);
                  const candidates = TA_LECTURERS.filter((l) => !blockedIds.includes(l.id));
                  const picked = sidangExaminers[s.nim] ?? [];
                  const sched = sidangSchedule[s.nim] ?? { date: '', time: '', room: '' };

                  return (
                    <div
                      key={s.nim}
                      className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-[#1d399c]">{s.name}</p>
                            <span className="font-mono text-xs text-slate-500">({s.nim})</span>
                            <span className="rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 text-[11px] font-bold text-[#1d399c]">
                              {s.track}
                            </span>
                          </div>
                          <p className="text-xs text-slate-700 mt-0.5">{s.title}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Pembimbing: <b>{s.mainSupervisor?.name || '-'}</b>
                          </p>
                        </div>

                        <Button
                          variant="outline"
                          icon={<Eye className="h-4 w-4" />}
                          onClick={() => setDetailModal({ kind: 'ta', student: s })}
                        >
                          Detail
                        </Button>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-slate-700 mb-1.5">
                          Pilih Dosen Penguji (1–2 dosen, selain pembimbing):
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {candidates.map((l) => {
                            const active = picked.includes(l.id);
                            return (
                              <button
                                key={l.id}
                                type="button"
                                onClick={() => toggleSidangExaminer(s.nim, l.id)}
                                className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                                  active
                                    ? 'border-[#1d399c] bg-[#1d399c] text-white'
                                    : 'border-slate-300 bg-white text-slate-700 hover:border-blue-400'
                                }`}
                              >
                                {l.name}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                        <div className="sm:col-span-3">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Tanggal Sidang
                          </label>
                          <input
                            type="date"
                            value={sched.date}
                            onChange={(e) =>
                              setSidangSchedule((prev) => ({
                                ...prev,
                                [s.nim]: { ...sched, date: e.target.value },
                              }))
                            }
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Waktu (WIB)
                          </label>
                          <input
                            type="time"
                            value={sched.time}
                            onChange={(e) =>
                              setSidangSchedule((prev) => ({
                                ...prev,
                                [s.nim]: { ...sched, time: e.target.value },
                              }))
                            }
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Ruangan
                          </label>
                          <input
                            type="text"
                            placeholder="Contoh: R. Sidang 201"
                            value={sched.room}
                            onChange={(e) =>
                              setSidangSchedule((prev) => ({
                                ...prev,
                                [s.nim]: { ...sched, room: e.target.value },
                              }))
                            }
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                          />
                        </div>
                        <div className="sm:col-span-3 flex justify-end">
                          <Button
                            variant="primary"
                            loading={submittingNim === s.nim}
                            icon={<CalendarClock className="h-4 w-4" />}
                            onClick={() => void handleScheduleSidang(s)}
                          >
                            Plot Sidang
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {scheduledTaSidang.length > 0 && (
            <Card title={`Sidang TA Terjadwal (${scheduledTaSidang.length})`}>
              <div className="space-y-2.5">
                {scheduledTaSidang.map((s) => (
                  <div
                    key={s.nim}
                    className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <p className="font-bold text-[#1d399c]">
                        {s.name} ({s.nim})
                      </p>
                      <p className="text-slate-700">{s.title}</p>
                      <div className="flex flex-wrap items-center gap-3 text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-[#e07016]" />
                          {s.schedule?.date}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-[#e07016]" />
                          {s.schedule?.time} WIB
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#e07016]" />
                          {s.schedule?.room}
                        </span>
                      </div>
                      <p className="text-slate-600">
                        Penguji: <b>{(s.examiners ?? []).map((e) => e.name).join(' • ') || '-'}</b>
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      icon={<Eye className="h-4 w-4" />}
                      onClick={() => setDetailModal({ kind: 'ta', student: s })}
                    >
                      Detail
                    </Button>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* ─── MODAL DETAIL PENDAFTARAN MAHASISWA ─── */}
      {detailModal && (
        <StudentDetailModal
          detail={detailModal}
          onClose={() => setDetailModal(null)}
          onOpenTaForm={(doc) => setTaFormPreview(doc)}
        />
      )}

      <TaFormPreviewModal doc={taFormPreview} onClose={() => setTaFormPreview(null)} />
    </Page>
  );
}

function StudentDetailModal({
  detail,
  onClose,
  onOpenTaForm,
}: {
  detail: NonNullable<DetailModalState>;
  onClose: () => void;
  onOpenTaForm: (doc: TaFormDocData) => void;
}) {
  if (detail.kind === 'kp') {
    const s: StudentKP = detail.item.student;
    const reg = s.regData || {};
    const files = s.regFiles || {};
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
        role="dialog"
        aria-modal="true"
        onClick={onClose}
      >
        <div
          className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4 max-h-[88vh] overflow-y-auto"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-base font-bold text-[#1d399c]">
                Detail Pendaftaran KP — {s.name} ({s.nim})
              </h3>
              <p className="text-xs text-slate-500">
                Jalur: {reg.jalurKp || 'Magang'} • Semester {reg.semester || '-'} • IPK {reg.ipk || '-'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
              aria-label="Tutup detail"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
              <p className="font-bold text-[#1d399c]">Biodata Mahasiswa</p>
              <p><b>Email:</b> {s.email || reg.email || '-'}</p>
              <p><b>Telp/WA:</b> {s.phone || reg.telp || '-'}</p>
              <p><b>Alamat:</b> {reg.alamat || '-'}</p>
              <p><b>Topik KP:</b> {reg.judul || '-'}</p>
              <p><b>Usulan Pembimbing 1:</b> {reg.dosen || '-'}</p>
              <p><b>Usulan Pembimbing 2:</b> {reg.dosen2 || '-'}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
              <p className="font-bold text-[#1d399c]">Instansi / Perusahaan</p>
              <p><b>Instansi:</b> {s.company || reg.company || '-'}</p>
              <p><b>Bidang:</b> {s.field || reg.field || '-'}</p>
              <p><b>Kota:</b> {s.city || reg.city || '-'}</p>
              <p><b>Alamat:</b> {s.companyAddress || reg.companyAddress || '-'}</p>
              <p><b>Pembimbing Lapangan:</b> {s.fieldSupervisor || reg.fieldSupervisor || '-'}</p>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-3 space-y-1.5 text-xs">
            <p className="font-bold text-[#1d399c]">Berkas Persyaratan Terunggah</p>
            {Object.keys(files).length === 0 && !reg.transkrip && !reg.krs && !reg.bayar ? (
              <p className="text-slate-500">Belum ada metadata berkas.</p>
            ) : (
              <ul className="list-disc pl-5 space-y-1 text-slate-700">
                {reg.transkrip && <li>Transkrip Nilai: <b>{reg.transkrip}</b></li>}
                {reg.krs && <li>KRS Berjalan: <b>{reg.krs}</b></li>}
                {reg.bayar && <li>Bukti Pembayaran: <b>{reg.bayar}</b></li>}
                {Object.entries(files).map(([k, f]) => (
                  <li key={k}>
                    {k}: <b>{f.name}</b>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    );
  }

  const s = detail.student;
  const formDoc = s.formDoc || buildTaFormDocForStudent(s, TA_LECTURERS);
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4 max-h-[88vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <h3 className="text-base font-bold text-[#1d399c]">
              Detail Pendaftaran TA — {s.name} ({s.nim})
            </h3>
            <p className="text-xs text-slate-500">
              {s.track === 'JURNAL' ? 'Jurnal Mandiri' : 'TA Skripsi'} • Reguler {s.regular} • IPK{' '}
              {s.regData?.ipk || '-'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
            aria-label="Tutup detail"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1.5">
          <p><b>Judul / Topik:</b> {s.title}</p>
          <p><b>Email / Telp:</b> {s.email} • {s.phone}</p>
          <p><b>Alamat:</b> {s.regData?.alamat || '-'}</p>
          <p><b>Skor TOEFL:</b> {s.regData?.toefl || '-'}</p>
          <p><b>Pembimbing Utama:</b> {s.mainSupervisor?.name || 'Belum ditetapkan'}</p>
          <p><b>Co-Pembimbing:</b> {s.coSupervisor?.name || '-'}</p>
        </div>

        <div className="rounded-xl border border-slate-200 p-3.5 text-xs space-y-2">
          <p className="font-bold text-[#1d399c]">
            Berkas Persyaratan ({Object.keys(s.regFiles || {}).length})
          </p>
          {Object.keys(s.regFiles || {}).length === 0 ? (
            <p className="text-slate-500">Belum ada berkas terunggah.</p>
          ) : (
            <ul className="list-disc pl-5 space-y-1 text-slate-700">
              {Object.entries(s.regFiles).map(([k, f]) => (
                <li key={k}>
                  {k}: <b>{f.name}</b>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <Button
            variant="outline"
            icon={<Eye className="h-4 w-4" />}
            onClick={() => onOpenTaForm(formDoc)}
          >
            Pratinjau Form TA
          </Button>
          <Button
            variant="primary"
            icon={<Printer className="h-4 w-4" />}
            onClick={() => generateTaFormPdf(formDoc, true)}
          >
            Cetak Form TA
          </Button>
        </div>
      </div>
    </div>
  );
}
