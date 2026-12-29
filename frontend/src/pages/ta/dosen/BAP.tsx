import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  Gavel,
  Lock,
  RotateCcw,
  Save,
  Search,
  Send,
} from 'lucide-react';
import { useAuth } from '../../../Auth';
import { ActionPopup, useActionPopup } from '../../../components/ActionPopup';
import { DsSectionCard } from '../../../components/DesignSystem';
import { AutoTextarea } from '../../../components/ui';
import {
  BAP_RUBRIC_GROUPS,
  computeFinalScore,
  mapScoresFromBackend,
  openBapPackagePdf,
  taDosenApi,
  type BAP as BAPType,
  type Examinee,
  type RubricItem,
  type SuratTugasMengujiMeta,
} from './api';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  LoadError,
  Page,
  PageLoader,
  fmtDateTime,
  fmtDayDate,
  useSnapshot,
} from './shared';

const bapFieldCls =
  'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 hover:border-[#0038BC]/50 focus:border-[#0038BC] focus:outline-none focus:ring-2 focus:ring-[#0038BC]/15 transition';

type ScoreKey = keyof BAPType['scores'];
type BapListFilter = 'ALL' | 'NOT_FILLED' | 'FILLED';

interface ScaleCardItem {
  val: number;
  text: string;
}

interface WizardStep {
  id: string;
  title: string;
  cardTitle: string;
  guideCards: ScaleCardItem[];
  items: RubricItem[];
  isDecision?: boolean;
}

const EMPTY_SCORES: BAPType['scores'] = {
  rumusanMasalah: 0,
  tujuanPenelitian: 0,
  kontribusiPenelitian: 0,
  relevansiTopik: 0,
  kemutakhiranPustaka: 0,
  pengacuanPustaka: 0,
  kesesuaianMetode: 0,
  ketepatanRancangan: 0,
  ketepatanInstrumen: 0,
  ketajamanAnalisis: 0,
  manfaatPenelitian: 0,
  kesesuaianTujuan: 0,
  kedalamanPembahasan: 0,
  keaslianTulisan: 0,
  wawasanBidangIlmu: 0,
  kemampuanPresentasi: 0,
  ketepatanJawaban: 0,
  kelancaranJawaban: 0,
};

const DEFAULT_SCALE_CARDS: ScaleCardItem[] = [
  { val: 1, text: 'Sangat tidak jelas dan terarah' },
  { val: 2, text: 'Kurang jelas dan terarah' },
  { val: 3, text: 'Cukup jelas dan terarah' },
  { val: 4, text: 'Jelas dan terarah' },
  { val: 5, text: 'Sangat jelas dan terarah' },
];

const KAJIAN_TEORETIS_CARDS: ScaleCardItem[] = [
  { val: 1, text: 'Sangat tidak relevan' },
  { val: 2, text: 'Kurang relevan' },
  { val: 3, text: 'Cukup relevan' },
  { val: 4, text: 'Relevan' },
  { val: 5, text: 'Sangat relevan' },
];

const ITEM_SPECIAL_CARDS: Partial<Record<ScoreKey, ScaleCardItem[]>> = {
  kemutakhiranPustaka: [
    { val: 1, text: 'Sangat tidak mutakhir (>50% lebih dari 10 tahun)' },
    { val: 2, text: 'Kurang mutakhir (<40% lebih dari 10 tahun)' },
    { val: 3, text: 'Cukup mutakhir (<30% lebih dari 10 tahun)' },
    { val: 4, text: 'Mutakhir (<20% lebih dari 10 tahun)' },
    { val: 5, text: 'Sangat mutakhir (<10% lebih dari 10 tahun)' },
  ],
};

function ScaleGuideCards({
  cards,
  tone = 'blue',
}: {
  cards: ScaleCardItem[];
  tone?: 'blue' | 'orange';
}) {
  const wrapCls =
    tone === 'orange'
      ? 'border-orange-200 bg-orange-50/70'
      : 'border-blue-200 bg-blue-50/70';
  const numCls = tone === 'orange' ? 'text-[#c66010]' : 'text-[#0038BC]';

  return (
    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
      {cards.map((c) => (
        <div
          key={c.val}
          className={`rounded-xl border px-2.5 py-2 text-center shadow-xs ${wrapCls}`}
        >
          <span className={`block text-xs font-extrabold ${numCls}`}>{c.val}</span>
          <span className="mt-0.5 block text-[11px] font-medium leading-snug text-slate-700">
            {c.text}
          </span>
        </div>
      ))}
    </div>
  );
}

const WIZARD_STEPS: WizardStep[] = (() => {
  const isiItems = BAP_RUBRIC_GROUPS[0].items;
  const sikapItems = BAP_RUBRIC_GROUPS[1].items;

  return [
    {
      id: 'section-1',
      title: '1. Pendahuluan',
      cardTitle: '1. PENDAHULUAN',
      guideCards: DEFAULT_SCALE_CARDS,
      items: isiItems.filter((item) => item.section === '1. Pendahuluan'),
    },
    {
      id: 'section-2',
      title: '2. Kajian Teoretis',
      cardTitle: '2. KAJIAN TEORETIS',
      guideCards: KAJIAN_TEORETIS_CARDS,
      items: isiItems.filter((item) => item.section === '2. Kajian Teoretis'),
    },
    {
      id: 'section-3',
      title: '3. Metode Penelitian',
      cardTitle: '3. METODE PENELITIAN',
      guideCards: DEFAULT_SCALE_CARDS,
      items: isiItems.filter((item) => item.section === '3. Metode Penelitian'),
    },
    {
      id: 'section-4',
      title: '4. Hasil Penelitian',
      cardTitle: '4. HASIL PENELITIAN',
      guideCards: DEFAULT_SCALE_CARDS,
      items: isiItems.filter((item) => item.section === '4. Hasil Penelitian'),
    },
    {
      id: 'section-5',
      title: '5. Sikap Ilmiah',
      cardTitle: '5. SIKAP ILMIAH',
      guideCards: DEFAULT_SCALE_CARDS,
      items: sikapItems,
    },
    {
      id: 'section-6',
      title: '6. Keputusan & Catatan',
      cardTitle: '6. KEPUTUSAN & CATATAN',
      guideCards: [],
      items: [],
      isDecision: true,
    },
  ];
})();

/* ═══════════ Panel Pemisahan Penguji (1 & 2) dan Pembimbing ═══════════ */

function SplitRoleStatusPanels({ examinee }: { examinee: Examinee }) {
  const { penguji1, penguji2, pembimbing } = examinee.roleBap;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      <div className="rounded-xl border border-slate-300 bg-slate-50/80 p-3.5 shadow-sm space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wide text-[#0038BC]">
            Penguji 1 &amp; 2
          </span>
          <span className="text-[11px] font-semibold text-slate-500">
            {penguji1.filled && (!penguji2.required || penguji2.filled) ? 'Lengkap' : 'Proses'}
          </span>
        </div>

        <div className="space-y-1.5 text-xs">
          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
            <div className="min-w-0">
              <p className="font-semibold text-slate-800">Penguji 1</p>
              <p className="truncate text-[11px] text-slate-500">{penguji1.lecturerName || '-'}</p>
            </div>
            {penguji1.filled ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-200">
                <CheckCircle2 className="h-3 w-3" />
                {penguji1.bap?.finalScore} ({penguji1.bap?.grade})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
                <Clock className="h-3 w-3" />
                Belum
              </span>
            )}
          </div>

          {penguji2.required && (
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5">
              <div className="min-w-0">
                <p className="font-semibold text-slate-800">Penguji 2</p>
                <p className="truncate text-[11px] text-slate-500">{penguji2.lecturerName || '-'}</p>
              </div>
              {penguji2.filled ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-200">
                  <CheckCircle2 className="h-3 w-3" />
                  {penguji2.bap?.finalScore} ({penguji2.bap?.grade})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
                  <Clock className="h-3 w-3" />
                  Belum
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-300 bg-slate-50/80 p-3.5 shadow-sm space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wide text-[#0038BC]">
            Pembimbing
          </span>
          <span className="text-[11px] font-semibold text-slate-500">
            {pembimbing.filled ? 'Terisi' : pembimbing.unlocked ? 'Siap' : 'Terkunci'}
          </span>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs">
          <div className="min-w-0">
            <p className="font-semibold text-slate-800">Pembimbing Utama</p>
            <p className="truncate text-[11px] text-slate-500">{pembimbing.lecturerName || '-'}</p>
          </div>
          {pembimbing.filled ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-200">
              <CheckCircle2 className="h-3 w-3" />
              {pembimbing.bap?.finalScore} ({pembimbing.bap?.grade})
            </span>
          ) : !pembimbing.unlocked ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200">
              <Lock className="h-3 w-3" />
              Terkunci
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
              <Clock className="h-3 w-3" />
              Belum
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/* ═══════════ Halaman Utama ═══════════ */

export default function BAP() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialNim = searchParams.get('nim') || '';
  const { data, loading, error, reload } = useSnapshot();
  const { popup, showSuccess, closePopup } = useActionPopup();

  const [activeNim, setActiveNim] = useState<string>(initialNim);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<BapListFilter>('ALL');

  useEffect(() => {
    if (initialNim) setActiveNim(initialNim);
  }, [initialNim]);

  const examinees = useMemo(() => data?.examinees ?? [], [data]);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return examinees.filter((e) => {
      if (
        q &&
        !e.name.toLowerCase().includes(q) &&
        !e.nim.toLowerCase().includes(q) &&
        !e.title.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (statusFilter !== 'ALL' && e.bapStatus !== statusFilter) return false;
      return true;
    });
  }, [examinees, search, statusFilter]);

  if (loading) return <PageLoader />;
  if (error || !data) {
    return (
      <Page>
        <LoadError message={error ?? 'Data kosong.'} onRetry={reload} />
      </Page>
    );
  }

  const { dosen } = data;
  const activeExaminee = activeNim ? examinees.find((e) => e.nim === activeNim) : undefined;

  const openForm = (nim: string) => {
    setActiveNim(nim);
    setSearchParams({ nim });
  };

  const closeForm = () => {
    setActiveNim('');
    setSearchParams({});
  };

  if (activeExaminee) {
    return (
      <Page>
        <ActionPopup popup={popup} onClose={closePopup} />
        <BAPFormView
          examinee={activeExaminee}
          dosenName={dosen.name}
          onBack={closeForm}
          onSaved={() => {
            closeForm();
            void reload();
            showSuccess('BAP Tersimpan', `Penilaian sidang untuk ${activeExaminee.name} berhasil dikirim.`);
          }}
        />
      </Page>
    );
  }

  const hasActiveFilter = search.trim() !== '' || statusFilter !== 'ALL';

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
  };

  return (
    <Page>
      <ActionPopup popup={popup} onClose={closePopup} />
      <DsSectionCard className="p-5 sm:p-6 space-y-5 border border-slate-200 bg-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.12)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <span
              className="rounded-xl p-2.5 shrink-0 inline-flex items-center justify-center"
              style={{ backgroundColor: '#FDF5EC', color: '#EF8F00' }}
            >
              <Gavel className="h-5 w-5" strokeWidth={2} style={{ color: '#EF8F00' }} />
            </span>
            <div>
              <h1 className="font-bold text-xl text-[#0038BC] leading-tight">
                BAP &amp; Penilaian Sidang TA
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Pengisian berita acara dan penilaian ujian sidang tugas akhir.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-[#eef2fa] border border-[#0038BC]/20 px-3 py-1 text-xs font-bold text-[#0038BC] tabular-nums">
            Total: {filteredList.length}
          </span>
        </div>

        <div className="space-y-2.5">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-8 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, NIM, atau judul TA..."
                className={`${bapFieldCls} pl-10`}
              />
            </div>

            <div className="md:col-span-4">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as BapListFilter)}
                aria-label="Filter status BAP"
                className={bapFieldCls}
              >
                <option value="ALL">Semua Status</option>
                <option value="NOT_FILLED">Belum Diisi</option>
                <option value="FILLED">Sudah Diisi</option>
              </select>
            </div>
          </div>

          {hasActiveFilter && (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-600">
                Menampilkan <b className="text-[#0038BC]">{filteredList.length}</b> dari{' '}
                <b className="text-slate-800">{examinees.length}</b> data
              </span>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 font-semibold text-[#EF8F00] hover:text-[#d97e00] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Filter
              </button>
            </div>
          )}
        </div>

        {examinees.length === 0 ? (
          <EmptyState title="Belum ada data BAP sidang" />
        ) : filteredList.length === 0 ? (
          <EmptyState title="Tidak ada data sesuai filter" />
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[920px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#EEEEEE]/70 text-xs font-bold uppercase text-[#0038BC]">
                  <th className="w-10 px-3 py-3 text-center">No</th>
                  <th className="px-3 py-3">Mahasiswa</th>
                  <th className="px-3 py-3">Judul Skripsi</th>
                  <th className="px-3 py-3">Jadwal</th>
                  <th className="px-3 py-3">Status Tim</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="w-44 px-3 py-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 bg-white">
                  {filteredList.map((e, idx) => {
                    const surat: SuratTugasMengujiMeta = e.suratTugas ?? {
                      digitalSigned: true,
                    };
                    const isFilled = e.bapStatus === 'FILLED' && Boolean(e.bap);
                    const isLocked =
                      !isFilled && e.myRole === 'PEMBIMBING' && !e.roleBap.pembimbing.unlocked;

                    return (
                      <tr key={e.nim} className="hover:bg-slate-50/70 align-top">
                        <td className="px-3 py-3 text-center text-xs font-semibold text-slate-500">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <p className="font-semibold text-slate-900">{e.name}</p>
                          <p className="text-xs text-slate-500">{e.nim}</p>
                        </td>
                        <td className="px-3 py-3 max-w-[240px]">
                          <p className="line-clamp-2 text-xs text-slate-800">{e.title}</p>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-xs text-slate-700">
                          <p className="font-medium">{fmtDayDate(e.schedule.date)}</p>
                          <p className="text-slate-500">
                            {e.schedule.time} WIB · {e.schedule.room}
                          </p>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap text-[11px] space-y-1">
                          <div>
                            <span className="font-semibold text-slate-600">P1: </span>
                            <span
                              className={
                                e.roleBap.penguji1.filled
                                  ? 'text-emerald-700 font-semibold'
                                  : 'text-amber-700'
                              }
                            >
                              {e.roleBap.penguji1.filled ? 'Terisi' : 'Belum'}
                            </span>
                            {e.roleBap.penguji2.required && (
                              <>
                                <span className="text-slate-400"> · </span>
                                <span className="font-semibold text-slate-600">P2: </span>
                                <span
                                  className={
                                    e.roleBap.penguji2.filled
                                      ? 'text-emerald-700 font-semibold'
                                      : 'text-amber-700'
                                  }
                                >
                                  {e.roleBap.penguji2.filled ? 'Terisi' : 'Belum'}
                                </span>
                              </>
                            )}
                          </div>
                          <div>
                            <span className="font-semibold text-slate-600">Pembimbing: </span>
                            <span
                              className={
                                e.roleBap.pembimbing.filled
                                  ? 'text-emerald-700 font-semibold'
                                  : e.roleBap.pembimbing.unlocked
                                  ? 'text-amber-700'
                                  : 'text-slate-500'
                              }
                            >
                              {e.roleBap.pembimbing.filled
                                ? 'Terisi'
                                : e.roleBap.pembimbing.unlocked
                                ? 'Siap'
                                : 'Terkunci'}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          {isFilled ? (
                            <div className="space-y-0.5">
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-200">
                                <CheckCircle2 className="h-3 w-3" />
                                {e.bap?.finalScore} ({e.bap?.grade})
                              </span>
                              <p className="text-[11px] text-slate-500">
                                {e.bap && fmtDateTime(e.bap.submittedAt)}
                              </p>
                            </div>
                          ) : isLocked ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-inset ring-slate-200">
                              <Lock className="h-3 w-3" />
                              Terkunci
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
                              <Clock className="h-3 w-3" />
                              Belum Diisi
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-center whitespace-nowrap">
                          {isFilled && e.bap ? (
                            <div className="flex items-center justify-center gap-1.5">
                              <Button
                                variant="primary"
                                icon={<Eye className="h-3.5 w-3.5" />}
                                onClick={() => openBapPackagePdf(e, e.bap!, surat, dosen.name)}
                                className="px-2.5 py-1.5 text-xs"
                              >
                                Lihat PDF
                              </Button>
                              <Button
                                variant="action"
                                icon={<Edit3 className="h-3.5 w-3.5" />}
                                onClick={() => openForm(e.nim)}
                                className="px-2.5 py-1.5 text-xs"
                              >
                                Edit
                              </Button>
                            </div>
                          ) : (
                            <Button
                              variant="action"
                              onClick={() => openForm(e.nim)}
                              className="px-3 py-1.5 text-xs"
                            >
                              Isi BAP
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}
      </DsSectionCard>
    </Page>
  );
}

/* ═══════════ Form Isi BAP: Wizard per Bagian/Card ═══════════ */

function BAPFormView({
  examinee,
  dosenName,
  onBack,
  onSaved,
}: {
  examinee: Examinee;
  dosenName: string;
  onBack: () => void;
  onSaved: () => void;
}) {
  const { user } = useAuth();
  const [stepIdx, setStepIdx] = useState(0);
  const [scores, setScores] = useState<BAPType['scores']>(
    () => examinee.bap?.scores ?? EMPTY_SCORES,
  );
  const [decision, setDecision] = useState<BAPType['decision'] | ''>(
    () => examinee.bap?.decision ?? '',
  );
  const [notes, setNotes] = useState(() => examinee.bap?.notes ?? '');
  const [revisionDeadline, setRevisionDeadline] = useState(
    () => examinee.bap?.revisionDeadline ?? '',
  );

  const [saving, setSaving] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [draftNotice, setDraftNotice] = useState('');
  const [stepErr, setStepErr] = useState('');

  useEffect(() => {
    const sidangId = examinee.pengajuanSidangId;
    if (!sidangId || examinee.bap) return;

    let cancelled = false;
    taDosenApi
      .getPenilaianSidangDetail(sidangId)
      .then((res) => {
        if (cancelled) return;
        const ps = res.penilaian_saya;
        if (ps?.status === 'DRAFT' && ps.nilai) {
          const prefilled = mapScoresFromBackend(ps.nilai);
          if (Object.keys(prefilled).length > 0) {
            setScores((prev) => ({ ...prev, ...prefilled }));
            setDraftNotice('Draft penilaian sebelumnya telah dimuat.');
          }
        }
      })
      .catch(() => {
        // Abaikan jika belum ada draft penilaian
      });

    return () => {
      cancelled = true;
    };
  }, [examinee.pengajuanSidangId, examinee.bap]);

  const isLockedForPembimbing =
    examinee.myRole === 'PEMBIMBING' && !examinee.roleBap.pembimbing.unlocked;

  const { score, grade } = computeFinalScore(scores);
  const filledCount = Object.values(scores).filter((v) => v > 0).length;
  const totalCount = Object.keys(scores).length;
  const progress = Math.round((filledCount / totalCount) * 100);

  const activeStep = WIZARD_STEPS[stepIdx];

  const currentSuratMeta: SuratTugasMengujiMeta = examinee.suratTugas ?? {
    digitalSigned: true,
  };

  const setScore = (key: ScoreKey, val: number) => {
    setScores((prev) => ({ ...prev, [key]: val }));
    setStepErr('');
  };

  const validateCurrentStep = (): boolean => {
    if (activeStep.isDecision) return true;
    const missing = activeStep.items.some((item) => scores[item.key] <= 0);
    if (missing) {
      setStepErr('Lengkapi semua poin.');
      return false;
    }
    setStepErr('');
    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;
    setStepIdx((prev) => Math.min(WIZARD_STEPS.length - 1, prev + 1));
  };

  const handlePrev = () => {
    setStepErr('');
    setStepIdx((prev) => Math.max(0, prev - 1));
  };

  const saveDraft = async () => {
    if (!examinee.pengajuanSidangId) {
      setStepErr('ID pengajuan sidang tidak ditemukan.');
      return;
    }
    if (filledCount < totalCount) {
      setStepErr('Lengkapi seluruh 18 poin penilaian sebelum menyimpan draft.');
      return;
    }
    setSavingDraft(true);
    setStepErr('');
    setDraftNotice('');
    try {
      await taDosenApi.saveDraftBAP(examinee.pengajuanSidangId, scores);
      setDraftNotice('Draft penilaian berhasil disimpan.');
    } catch (e) {
      setStepErr(e instanceof Error ? e.message : 'Gagal menyimpan draft.');
    } finally {
      setSavingDraft(false);
    }
  };

  const submit = async () => {
    if (isLockedForPembimbing) {
      setStepErr('Menunggu Penguji 1 & 2.');
      return;
    }
    if (filledCount < totalCount) {
      setStepErr('Lengkapi seluruh poin.');
      return;
    }
    if (!decision) {
      setStepErr('Pilih keputusan sidang.');
      return;
    }
    if (decision === 'LULUS_DENGAN_REVISI' && !revisionDeadline) {
      setStepErr('Isi batas tanggal revisi.');
      return;
    }

    setSaving(true);
    setStepErr('');
    try {
      const payload = {
        scores,
        finalScore: score,
        grade,
        decision,
        notes,
        revisionDeadline: decision === 'LULUS_DENGAN_REVISI' ? revisionDeadline : undefined,
      };
      await taDosenApi.submitBAP(examinee.nim, payload, {
        pengajuanSidangId: examinee.pengajuanSidangId,
        role: examinee.myRole,
        sessionUser: user,
        suratTugas: currentSuratMeta,
      });
      openBapPackagePdf(
        examinee,
        { ...payload, submittedAt: new Date().toISOString() },
        currentSuratMeta,
        dosenName,
      );
      onSaved();
    } catch (e) {
      setStepErr(e instanceof Error ? e.message : 'Gagal menyimpan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Button
          variant="action"
          onClick={onBack}
          icon={<ArrowLeft className="h-4 w-4" />}
          className="text-xs"
        >
          Kembali
        </Button>
        <span className="rounded-full bg-[#0038BC] px-3 py-1 text-xs font-bold text-white">
          Bagian {stepIdx + 1} / {WIZARD_STEPS.length}
        </span>
      </div>

      {/* ─── Header Mahasiswa & Pemisahan Penguji / Pembimbing ─── */}
      <Card>
        <div className="space-y-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              {examinee.name} · <span className="font-medium text-slate-600">{examinee.nim}</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-700 mt-0.5">{examinee.title}</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-slate-600">
            <div>
              <span className="font-semibold">Jadwal: </span>
              {fmtDayDate(examinee.schedule.date)} · {examinee.schedule.time} WIB
            </div>
            <div>
              <span className="font-semibold">Ruangan: </span>
              {examinee.schedule.room}
            </div>
            <div>
              <span className="font-semibold">Pembimbing: </span>
              {examinee.supervisor.name}
            </div>
          </div>
          <SplitRoleStatusPanels examinee={examinee} />
        </div>
      </Card>

      {/* ─── Sticky Progress & Nilai/Grade ─── */}
      <div className="sticky top-2 z-20 rounded-2xl border border-slate-300 bg-white/95 backdrop-blur px-4 py-3 shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex-1 min-w-[180px]">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>
                {filledCount}/{totalCount} poin ({activeStep.title})
              </span>
              <span>{progress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-[#EF8F00] transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-center">
              <span className="block text-[10px] font-semibold text-[#0038BC]">Nilai</span>
              <span className="text-sm font-extrabold text-[#0038BC]">{score.toFixed(2)}</span>
            </div>
            <div className="rounded-xl border border-orange-200 bg-orange-50 px-3 py-1.5 text-center">
              <span className="block text-[10px] font-semibold text-[#c66010]">Grade</span>
              <span className="text-sm font-extrabold text-[#EF8F00]">{grade}</span>
            </div>
          </div>
        </div>
      </div>

      {isLockedForPembimbing ? (
        <Alert tone="warning" title="Terkunci">
          <p className="flex items-center gap-1.5 text-xs">
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden />
            Menunggu Penguji 1{examinee.roleBap.penguji2.required ? ' & 2' : ''} selesai menilai.
          </p>
        </Alert>
      ) : (
        <Card title={activeStep.cardTitle}>
          <div className="space-y-4">
            {!activeStep.isDecision ? (
              <>
                {/* 5 mini-card panduan skala sejajar di atas bagian */}
                <ScaleGuideCards cards={activeStep.guideCards} tone="blue" />

                {/* Daftar item urut a, b, c, dst. dengan radio button 1-5 menyatu */}
                <div className="space-y-3">
                  {activeStep.items.map((item) => {
                    const currentVal = scores[item.key];
                    const isMissing = Boolean(stepErr) && currentVal <= 0;
                    const specialCards = ITEM_SPECIAL_CARDS[item.key];

                    return (
                      <div
                        key={item.key}
                        className={`rounded-xl border p-3.5 space-y-2.5 ${
                          isMissing
                            ? 'border-red-400 bg-red-50/40'
                            : 'border-slate-300 bg-slate-50/70'
                        }`}
                      >
                        <p className="text-xs sm:text-sm font-bold text-slate-900">
                          {item.code}. {item.label}
                        </p>

                        {specialCards && (
                          <ScaleGuideCards cards={specialCards} tone="orange" />
                        )}

                        {/* Satu container menyatu tanpa kotak/border terpisah per angka; angka di atas, radio di bawah */}
                        <div className="rounded-xl border border-slate-300 bg-white px-3 py-2.5">
                          <div className="grid grid-cols-5">
                            {[1, 2, 3, 4, 5].map((v) => {
                              const active = currentVal === v;
                              return (
                                <label
                                  key={v}
                                  className="flex cursor-pointer flex-col items-center gap-1.5 py-1 select-none"
                                >
                                  <span
                                    className={`text-xs font-extrabold uppercase ${
                                      active ? 'text-[#0038BC]' : 'text-slate-700'
                                    }`}
                                  >
                                    {v}
                                  </span>
                                  <input
                                    type="radio"
                                    name={`score-${examinee.nim}-${item.key}`}
                                    value={v}
                                    checked={active}
                                    onChange={() => setScore(item.key, v)}
                                    className="h-4 w-4 cursor-pointer accent-[#0038BC]"
                                  />
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="space-y-4">
                <div>
                  <p className="mb-2 text-xs font-bold text-slate-700">Keputusan Sidang</p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {[
                      { v: 'LULUS_TANPA_REVISI' as const, label: 'Lulus tanpa revisi' },
                      { v: 'LULUS_DENGAN_REVISI' as const, label: 'Lulus dengan revisi' },
                      { v: 'TIDAK_LULUS' as const, label: 'Tidak lulus' },
                    ].map((o) => (
                      <label
                        key={o.v}
                        className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                          decision === o.v
                            ? 'border-[#0038BC] bg-blue-50 text-[#0038BC]'
                            : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`decision-${examinee.nim}`}
                          checked={decision === o.v}
                          onChange={() => {
                            setDecision(o.v);
                            if (o.v === 'LULUS_DENGAN_REVISI' && !revisionDeadline) {
                              const base = examinee.schedule?.date
                                ? new Date(examinee.schedule.date)
                                : new Date();
                              if (!Number.isNaN(base.getTime())) {
                                base.setDate(base.getDate() + 14);
                                setRevisionDeadline(base.toISOString().slice(0, 10));
                              }
                            }
                            setStepErr('');
                          }}
                          className="h-3.5 w-3.5 accent-[#0038BC]"
                        />
                        <span>{o.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {decision === 'LULUS_DENGAN_REVISI' && (
                  <label className="block text-xs">
                    <span className="mb-1 block font-bold text-slate-700">
                      Batas Tanggal Revisi (+14 hari dari jadwal sidang)
                    </span>
                    <input
                      type="date"
                      value={revisionDeadline}
                      onChange={(e) => {
                        setRevisionDeadline(e.target.value);
                        setStepErr('');
                      }}
                      className="block w-full sm:w-64 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0038BC] focus:outline-none"
                    />
                  </label>
                )}

                <label className="block text-xs">
                  <span className="mb-1 block font-bold text-slate-700">
                    Catatan Perbaikan / Umum
                  </span>
                  <AutoTextarea
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Catatan perbaikan umum..."
                    className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0038BC] focus:outline-none"
                  />
                </label>
              </div>
            )}

            {draftNotice && <Alert tone="info">{draftNotice}</Alert>}
            {stepErr && <Alert tone="danger">{stepErr}</Alert>}

            {/* Navigasi Wizard: Sebelumnya (#EF8F00) & Simpan Draft / Selanjutnya / Simpan (#0038BC) */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3">
              <Button
                variant="action"
                onClick={handlePrev}
                disabled={stepIdx === 0}
                icon={<ArrowLeft className="h-4 w-4" />}
                className="text-xs"
              >
                Sebelumnya
              </Button>

              <div className="flex flex-wrap items-center gap-2">
                {examinee.pengajuanSidangId && examinee.bapStatus !== 'FILLED' && (
                  <Button
                    variant="outline"
                    onClick={saveDraft}
                    loading={savingDraft}
                    disabled={isLockedForPembimbing}
                    icon={<Save className="h-4 w-4" />}
                    className="text-xs border-[#0038BC]/30 text-[#0038BC] hover:bg-[#0038BC]/10"
                  >
                    Simpan Draft
                  </Button>
                )}

                {!activeStep.isDecision ? (
                  <Button variant="primary" onClick={handleNext} className="text-xs">
                    <span>Selanjutnya</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    onClick={submit}
                    loading={saving}
                    icon={<Send className="h-4 w-4" />}
                    className="text-xs"
                  >
                    Simpan BAP &amp; PDF
                  </Button>
                )}
              </div>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
