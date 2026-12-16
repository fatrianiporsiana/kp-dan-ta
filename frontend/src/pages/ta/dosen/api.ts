/**
 * Layer data modul Tugas Akhir (role Dosen — Pembimbing & Penguji).
 * Terintegrasi dengan penyimpanan bersama TA Staff/Prodi (`ta_staff_students_v1`)
 * serta data KP (`kp_students`) dengan fallback mock ADVISEES/EXAMINEES.
 */

import { loadKpStudents, type StudentKP } from '../../kp/mahasiswa/api';
import {
  TA_DOC_SETTINGS_UPDATED_EVENT,
  TA_LECTURERS,
  TA_NOTIFICATIONS_UPDATED_EVENT,
  TA_STUDENTS_STORAGE_KEY,
  TA_STUDENTS_UPDATED_EVENT,
  isTaActivationAllowedForStudent,
  loadTaStaffStudents,
  pushTaNotification,
  saveTaStaffStudents,
  type StudentTA,
} from '../staff/api';

/* ───────────────────────── Types ───────────────────────── */

export type ReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface Lecturer {
  id: string;
  name: string;
  nidn: string;
}

export interface UploadedFile {
  name: string;
  size: number;
}

export type BapRole = 'PENGUJI_1' | 'PENGUJI_2' | 'PENGUJI_3' | 'PEMBIMBING';

export interface SuratTugasMengujiMeta {
  nomorSurat?: string;
  digitalSigned: boolean;
  prodiSignerName?: string;
  issuedAt?: string;
  fallbackPdf?: {
    name: string;
    size: number;
    dataUrl?: string;
  };
}

export interface KpHistoryInfo {
  hasKpRecord: boolean;
  kpCompleted: boolean;
  kpTitle?: string;
  kpStatusLabel: string;
}

export interface TaActivationInfo {
  allowed: boolean;
  kpCompleted: boolean;
  allowOverride: boolean;
  statusLabel: string;
}

export interface RoleBapEntry {
  filled: boolean;
  lecturerName?: string;
  bap?: BAP;
}

export interface RoleBapStatus {
  penguji1: RoleBapEntry;
  penguji2: RoleBapEntry & { required: boolean };
  pembimbing: RoleBapEntry & { unlocked: boolean };
}

/** Mahasiswa yang dibimbing dosen */
export interface Advisee {
  nim: string;
  name: string;
  email: string;
  phone: string;
  track: 'SKRIPSI' | 'JURNAL';
  regular: 'A' | 'B';
  title: string;
  /** Tahap TA saat ini */
  stage: 'PENDAFTARAN' | 'BIMBINGAN' | 'SIDANG' | 'REVISI' | 'SELESAI';
  /** Status sidang */
  defenseStatus?: ReviewStatus;
  schedule?: { date: string; time: string; room: string };
  examiners?: Lecturer[];
  /** Ringkasan status BAP per peran (Penguji 1, Penguji 2, Pembimbing) */
  roleBap?: RoleBapStatus;
  /** Riwayat KP mahasiswa */
  kpHistory?: KpHistoryInfo;
  /** Status aktivasi TA terkait kelulusan KP */
  taActivation?: TaActivationInfo;
}

/** Mahasiswa yang diuji atau didampingi dosen pada sidang */
export interface Examinee {
  nim: string;
  name: string;
  title: string;
  track: 'SKRIPSI' | 'JURNAL';
  /** Dosen pembimbing mahasiswa */
  supervisor: Lecturer;
  coSupervisor?: Lecturer;
  /** Dosen penguji (termasuk dosen login) */
  examiners: Lecturer[];
  /** Posisi dosen login (Penguji 1, 2, 3, atau Pembimbing) */
  myRole: BapRole;
  schedule: { date: string; time: string; room: string };
  /** Status BAP untuk peran dosen login */
  bapStatus: 'NOT_FILLED' | 'FILLED';
  bap?: BAP;
  /** Status BAP terpisah untuk Penguji 1, Penguji 2, dan Dosen Pembimbing */
  roleBap: RoleBapStatus;
  /** Metadata Surat Tugas / Permohonan Menguji dari Prodi */
  suratTugas?: SuratTugasMengujiMeta;
  /** Data tambahan peserta untuk Data Peserta Ujian Sidang */
  ttl?: string;
  address?: string;
  ipk?: string;
  /** Status aktivasi TA terkait KP */
  taActivation?: TaActivationInfo;
}

/** Berita Acara Sidang + Penilaian */
export interface BAP {
  /** Nilai per aspek (1-5) */
  scores: {
    // Aspek Isi (bobot total 60%)
    rumusanMasalah: number;
    tujuanPenelitian: number;
    kontribusiPenelitian: number;
    relevansiTopik: number;
    kemutakhiranPustaka: number;
    pengacuanPustaka: number;
    kesesuaianMetode: number;
    ketepatanRancangan: number;
    ketepatanInstrumen: number;
    ketajamanAnalisis: number;
    manfaatPenelitian: number;
    kesesuaianTujuan: number;
    kedalamanPembahasan: number;
    keaslianTulisan: number;
    // Aspek Sikap Ilmiah (bobot total 40%)
    wawasanBidangIlmu: number;
    kemampuanPresentasi: number;
    ketepatanJawaban: number;
    kelancaranJawaban: number;
  };
  /** Nilai akhir yang dihitung sistem */
  finalScore: number;
  /** Nilai huruf */
  grade: 'A' | 'A-' | 'B+' | 'B' | 'C+' | 'C' | '-';
  /** Keputusan sidang */
  decision: 'LULUS_TANPA_REVISI' | 'LULUS_DENGAN_REVISI' | 'TIDAK_LULUS';
  /** Catatan jalannya sidang */
  notes?: string;
  /** Batas revisi */
  revisionDeadline?: string;
  submittedAt: string;
}

export interface SessionDosenInput {
  name?: string;
  email?: string;
  roles?: string[];
}

export interface Snapshot {
  dosen: {
    id: string;
    name: string;
    email: string;
    nidn: string;
    /** Role dosen di TA */
    isPembimbing: boolean;
    isPenguji: boolean;
  };
  advisees: Advisee[];
  examinees: Examinee[];
  stats: {
    totalAdvisees: number;
    pendingDefense: number;
    totalExaminees: number;
    pendingBAP: number;
  };
}

/* ───────────────────────── Fallback Mock Data ───────────────────────── */

const LECTURERS: Lecturer[] = TA_LECTURERS.map((l) => ({
  id: l.id,
  name: l.name,
  nidn: l.nidn,
}));

const ME = LECTURERS[0]; // Fallback dosen (Dr. Ratna Wulandari)

const makeEmptyRoleBap = (
  supervisorName?: string,
  examiners: Lecturer[] = [],
): RoleBapStatus => ({
  penguji1: {
    filled: false,
    lecturerName: examiners[0]?.name,
  },
  penguji2: {
    filled: false,
    required: examiners.length >= 2,
    lecturerName: examiners[1]?.name,
  },
  pembimbing: {
    filled: false,
    unlocked: false,
    lecturerName: supervisorName,
  },
});

const ADVISEES: Advisee[] = [
  {
    nim: '2210001',
    name: 'Budi Santoso',
    email: 'budi@student.widyatama.ac.id',
    phone: '081234567890',
    track: 'SKRIPSI',
    regular: 'A',
    title: 'Sistem Rekomendasi Wisata Berbasis Machine Learning',
    stage: 'SIDANG',
    defenseStatus: 'APPROVED',
    schedule: { date: '2026-12-20', time: '09:00', room: 'Ruang 3.1' },
    examiners: [LECTURERS[2], LECTURERS[4]],
    roleBap: makeEmptyRoleBap(ME.name, [LECTURERS[2], LECTURERS[4]]),
  },
  {
    nim: '2210002',
    name: 'Siti Nurhaliza',
    email: 'siti@student.widyatama.ac.id',
    phone: '081234567891',
    track: 'JURNAL',
    regular: 'B',
    title: 'Analisis Sentimen Media Sosial dengan Deep Learning',
    stage: 'BIMBINGAN',
  },
  {
    nim: '2210003',
    name: 'Andi Wijaya',
    email: 'andi@student.widyatama.ac.id',
    phone: '081234567892',
    track: 'SKRIPSI',
    regular: 'A',
    title: 'Pengembangan Aplikasi Mobile untuk Monitoring Kesehatan',
    stage: 'REVISI',
    defenseStatus: 'APPROVED',
    schedule: { date: '2026-12-15', time: '13:00', room: 'Ruang 2.3' },
    examiners: [LECTURERS[1], LECTURERS[3]],
    roleBap: makeEmptyRoleBap(ME.name, [LECTURERS[1], LECTURERS[3]]),
  },
];

const SAMPLE_BAP: BAP = {
  scores: {
    rumusanMasalah: 4,
    tujuanPenelitian: 4,
    kontribusiPenelitian: 4,
    relevansiTopik: 5,
    kemutakhiranPustaka: 4,
    pengacuanPustaka: 4,
    kesesuaianMetode: 4,
    ketepatanRancangan: 4,
    ketepatanInstrumen: 4,
    ketajamanAnalisis: 4,
    manfaatPenelitian: 5,
    kesesuaianTujuan: 4,
    kedalamanPembahasan: 4,
    keaslianTulisan: 5,
    wawasanBidangIlmu: 5,
    kemampuanPresentasi: 4,
    ketepatanJawaban: 4,
    kelancaranJawaban: 4,
  },
  finalScore: 85,
  grade: 'A',
  decision: 'LULUS_TANPA_REVISI',
  notes: 'Presentasi baik, jawaban tajam, metode tepat.',
  submittedAt: '2026-12-10T11:30:00.000Z',
};

const EXAMINEES: Examinee[] = [
  {
    nim: '2210004',
    name: 'Dewi Lestari',
    title: 'Deteksi Anomali Jaringan Menggunakan Algoritma Random Forest',
    track: 'SKRIPSI',
    supervisor: LECTURERS[2], // Agus
    coSupervisor: LECTURERS[3], // Siti
    examiners: [ME, LECTURERS[4]], // Ratna (penguji 1), Dedi (penguji 2)
    myRole: 'PENGUJI_1',
    schedule: { date: '2026-12-18', time: '09:00', room: 'Ruang Sidang 2.3' },
    bapStatus: 'NOT_FILLED',
    roleBap: makeEmptyRoleBap(LECTURERS[2].name, [ME, LECTURERS[4]]),
  },
  {
    nim: '2210005',
    name: 'Rudi Hartono',
    title: 'Sistem Pakar Diagnosa Penyakit Menggunakan Certainty Factor',
    track: 'SKRIPSI',
    supervisor: LECTURERS[1],
    coSupervisor: LECTURERS[3],
    examiners: [ME, LECTURERS[2]], // Ratna (penguji 1)
    myRole: 'PENGUJI_1',
    schedule: { date: '2026-12-10', time: '10:00', room: 'Ruang 3.1' },
    bapStatus: 'FILLED',
    bap: SAMPLE_BAP,
    roleBap: {
      penguji1: { filled: true, lecturerName: ME.name, bap: SAMPLE_BAP },
      penguji2: { filled: false, required: true, lecturerName: LECTURERS[2].name },
      pembimbing: { filled: false, unlocked: false, lecturerName: LECTURERS[1].name },
    },
  },
];

const FALLBACK_BAP_MAP = new Map<string, RoleBapStatus>();

export const TA_BAP_SURAT_TUGAS_STORAGE_KEY = 'ta_bap_surat_tugas_v1';

/* ───────────────────────── Helpers ───────────────────────── */

const delay = (ms = 250) => new Promise<void>((r) => setTimeout(r, ms));

function safeReadStorage<T>(
  key: string,
  fallback: T,
  isValid?: (value: unknown) => value is T,
): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (isValid && !isValid(parsed)) return fallback;
    return parsed as T;
  } catch {
    return fallback;
  }
}

function safeWriteStorage(key: string, value: unknown): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Abaikan error quota penuh atau mode privasi browser
  }
}

function isSuratTugasRecordMap(value: unknown): value is Record<string, SuratTugasMengujiMeta> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

export function generateAutoNomorSurat(nim: string, dateIso?: string): string {
  const d = dateIso ? new Date(dateIso) : new Date();
  const year = Number.isNaN(d.getTime()) ? new Date().getFullYear() : d.getFullYear();
  const monthIdx = Number.isNaN(d.getTime()) ? new Date().getMonth() : d.getMonth();
  const romans = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  const seq = nim.slice(-3).padStart(3, '0');
  return `${seq}/ST-TA/IF-FT/${romans[monthIdx] || 'XII'}/${year}`;
}

export function loadSuratTugasByNim(nim: string, dateIso?: string): SuratTugasMengujiMeta {
  const map = safeReadStorage<Record<string, SuratTugasMengujiMeta>>(
    TA_BAP_SURAT_TUGAS_STORAGE_KEY,
    {},
    isSuratTugasRecordMap,
  );
  const existing = map[nim];
  if (existing) {
    return {
      digitalSigned: Boolean(existing.digitalSigned),
      nomorSurat: existing.nomorSurat || generateAutoNomorSurat(nim, dateIso),
      prodiSignerName: existing.prodiSignerName || 'Ketua Program Studi Teknik Informatika',
      issuedAt: existing.issuedAt,
      fallbackPdf: existing.fallbackPdf,
    };
  }
  return {
    nomorSurat: generateAutoNomorSurat(nim, dateIso),
    digitalSigned: true,
    prodiSignerName: 'Ketua Program Studi Teknik Informatika',
    issuedAt: dateIso || new Date().toISOString().slice(0, 10),
  };
}

export function saveSuratTugasByNim(nim: string, meta: SuratTugasMengujiMeta): void {
  const map = safeReadStorage<Record<string, SuratTugasMengujiMeta>>(
    TA_BAP_SURAT_TUGAS_STORAGE_KEY,
    {},
    isSuratTugasRecordMap,
  );
  map[nim] = {
    ...meta,
    issuedAt: meta.issuedAt || new Date().toISOString().slice(0, 10),
  };
  safeWriteStorage(TA_BAP_SURAT_TUGAS_STORAGE_KEY, map);
}
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const now = () => new Date().toISOString();

function readSessionUserFromStorage(): SessionDosenInput | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem('session');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { user?: SessionDosenInput };
    return parsed?.user ?? null;
  } catch {
    return null;
  }
}

function resolveDosenIdentity(sessionUser?: SessionDosenInput | null): Snapshot['dosen'] {
  const user = sessionUser ?? readSessionUserFromStorage();
  const normalizedName = user?.name?.trim().toLowerCase() || '';
  const matched = normalizedName
    ? LECTURERS.find((l) => l.name.toLowerCase() === normalizedName)
    : undefined;

  const roles = Array.isArray(user?.roles) ? user.roles : [];
  const hasExplicitDosenRole =
    roles.includes('dosen_pembimbing') || roles.includes('dosen_penguji');

  return {
    id: matched?.id || ME.id,
    name: matched?.name || user?.name?.trim() || ME.name,
    email: user?.email?.trim() || 'ratna@widyatama.ac.id',
    nidn: matched?.nidn || ME.nidn,
    isPembimbing: hasExplicitDosenRole ? roles.includes('dosen_pembimbing') : true,
    isPenguji: hasExplicitDosenRole ? roles.includes('dosen_penguji') : true,
  };
}

function isSameLecturer(a?: Lecturer, b?: { id?: string; nidn?: string }): boolean {
  if (!a || !b) return false;
  return Boolean((b.id && a.id === b.id) || (b.nidn && a.nidn === b.nidn));
}

function buildKpHistoryInfo(kp?: StudentKP): KpHistoryInfo {
  if (!kp) {
    return {
      hasKpRecord: false,
      kpCompleted: false,
      kpStatusLabel: 'Belum ada riwayat KP',
    };
  }
  const kpCompleted = kp.regStatus === 'COMPLETED' || kp.c2Status === 'COMPLETED';
  const kpTitle = kp.regData?.judul || kp.regData?.topik || kp.regData?.title;
  return {
    hasKpRecord: true,
    kpCompleted,
    kpTitle,
    kpStatusLabel: kpCompleted ? 'KP Selesai' : 'KP Belum Selesai',
  };
}

function buildTaActivationInfo(nim: string): TaActivationInfo {
  const res = isTaActivationAllowedForStudent(nim);
  let statusLabel = 'KP Belum Selesai (TA Belum Diaktifkan)';
  if (res.kpCompleted) {
    statusLabel = 'KP Selesai (TA Aktif)';
  } else if (res.allowOverride) {
    statusLabel = 'KP Belum Selesai (TA Diaktifkan Staff/Prodi)';
  }
  return {
    ...res,
    statusLabel,
  };
}

function toBapGrade(score: number): BAP['grade'] {
  if (score >= 85) return 'A';
  if (score >= 80) return 'A-';
  if (score >= 75) return 'B+';
  if (score >= 70) return 'B';
  if (score >= 60) return 'C+';
  if (score >= 55) return 'C';
  return '-';
}

function normalizeRoleRecord(
  rec: NonNullable<StudentTA['bapAssessments']>['penguji1'],
): BAP | undefined {
  if (!rec) return undefined;
  return {
    scores: rec.scores as unknown as BAP['scores'],
    finalScore: rec.finalScore,
    grade: (rec.grade as BAP['grade']) || toBapGrade(rec.finalScore),
    decision: rec.decision,
    notes: rec.notes,
    revisionDeadline: rec.revisionDeadline,
    submittedAt: rec.submittedAt,
  };
}

function buildRoleBapStatus(student: StudentTA): RoleBapStatus {
  const examiners = student.examiners || [];
  const p1Rec = normalizeRoleRecord(student.bapAssessments?.penguji1);
  const p2Rec = normalizeRoleRecord(student.bapAssessments?.penguji2);
  const pemRec = normalizeRoleRecord(student.bapAssessments?.pembimbing);

  const p1Filled = Boolean(p1Rec);
  const p2Required = examiners.length >= 2;
  const p2Filled = Boolean(p2Rec);
  const pembimbingUnlocked = p1Filled && (!p2Required || p2Filled);

  return {
    penguji1: {
      filled: p1Filled,
      lecturerName: student.bapAssessments?.penguji1?.lecturerName || examiners[0]?.name,
      bap: p1Rec,
    },
    penguji2: {
      filled: p2Filled,
      required: p2Required,
      lecturerName: student.bapAssessments?.penguji2?.lecturerName || examiners[1]?.name,
      bap: p2Rec,
    },
    pembimbing: {
      filled: Boolean(pemRec),
      unlocked: pembimbingUnlocked,
      lecturerName:
        student.bapAssessments?.pembimbing?.lecturerName || student.mainSupervisor?.name,
      bap: pemRec,
    },
  };
}

function deriveAdviseeStage(student: StudentTA, roleBap: RoleBapStatus): Advisee['stage'] {
  if (student.c2Status === 'APPROVED' || student.c2Status === 'COMPLETED') return 'SELESAI';
  if (
    student.c1Status === 'PENDING' ||
    student.c1Status === 'APPROVED' ||
    roleBap.pembimbing.filled
  ) {
    return 'REVISI';
  }
  if (student.schedule && student.defenseStatus === 'APPROVED') return 'SIDANG';
  if (student.prodiApprovalStatus === 'APPROVED' || student.mainSupervisor) return 'BIMBINGAN';
  return 'PENDAFTARAN';
}

function mapReviewStatus(status?: StudentTA['defenseStatus']): ReviewStatus | undefined {
  if (status === 'PENDING' || status === 'APPROVED' || status === 'REJECTED') {
    return status;
  }
  if (status === 'COMPLETED') return 'APPROVED';
  return undefined;
}

function buildExamineeFromStudent(
  student: StudentTA,
  dosen: Snapshot['dosen'],
  kpMap: Map<string, StudentKP>,
): Examinee | null {
  if (!student.schedule) return null;
  const examiners = student.examiners || [];
  const isExaminer1 = isSameLecturer(examiners[0], dosen);
  const isExaminer2 = isSameLecturer(examiners[1], dosen);
  const isSupervisor =
    isSameLecturer(student.mainSupervisor, dosen) || isSameLecturer(student.coSupervisor, dosen);

  if (!isExaminer1 && !isExaminer2 && !isSupervisor) return null;

  const myRole: BapRole = isExaminer1
    ? 'PENGUJI_1'
    : isExaminer2
    ? 'PENGUJI_2'
    : 'PEMBIMBING';

  const roleBap = buildRoleBapStatus(student);
  const myEntry =
    myRole === 'PENGUJI_1'
      ? roleBap.penguji1
      : myRole === 'PENGUJI_2'
      ? roleBap.penguji2
      : roleBap.pembimbing;

  const kp = kpMap.get(student.nim);
  const title =
    student.title || kp?.regData?.judul || kp?.regData?.topik || kp?.regData?.title || '-';

  return {
    nim: student.nim,
    name: student.name || kp?.name || '-',
    title,
    track: student.track,
    supervisor: student.mainSupervisor || ME,
    coSupervisor: student.coSupervisor,
    examiners,
    myRole,
    schedule: student.schedule,
    bapStatus: myEntry.filled ? 'FILLED' : 'NOT_FILLED',
    bap: myEntry.bap,
    roleBap,
    ttl: student.formDoc?.ttl || student.regData?.ttl || kp?.regData?.ttl,
    address: student.formDoc?.alamat || student.regData?.alamat || kp?.regData?.alamat,
    ipk: student.regData?.ipk || kp?.regData?.ipk,
    taActivation: buildTaActivationInfo(student.nim),
  };
}

function computeCombinedGrade(roleBap: RoleBapStatus): {
  score: number;
  gradeLetter: string;
  decision?: BAP['decision'];
} | null {
  const pem = roleBap.pembimbing.bap;
  const p1 = roleBap.penguji1.bap;
  const p2 = roleBap.penguji2.bap;

  if (!pem || !p1) return null;
  if (roleBap.penguji2.required && !p2) return null;

  const weighted = roleBap.penguji2.required && p2
    ? pem.finalScore * 0.5 + p1.finalScore * 0.25 + p2.finalScore * 0.25
    : pem.finalScore * 0.5 + p1.finalScore * 0.5;

  const avgScore = Math.round(weighted * 100) / 100;
  return {
    score: avgScore,
    gradeLetter: toBapGrade(avgScore),
    decision: pem.decision || p1.decision,
  };
}

/** Hitung nilai akhir dari 18 komponen (14 isi + 4 sikap) */
export function computeFinalScore(s: BAP['scores']): { score: number; grade: BAP['grade'] } {
  // Isi: 14 komponen, max 70 (karena 14 × 5 = 70)
  const isiTotal =
    s.rumusanMasalah +
    s.tujuanPenelitian +
    s.kontribusiPenelitian +
    s.relevansiTopik +
    s.kemutakhiranPustaka +
    s.pengacuanPustaka +
    s.kesesuaianMetode +
    s.ketepatanRancangan +
    s.ketepatanInstrumen +
    s.ketajamanAnalisis +
    s.manfaatPenelitian +
    s.kesesuaianTujuan +
    s.kedalamanPembahasan +
    s.keaslianTulisan;
  // Sikap: 4 komponen, max 20
  const sikapTotal =
    s.wawasanBidangIlmu + s.kemampuanPresentasi + s.ketepatanJawaban + s.kelancaranJawaban;

  // Nilai = (Isi/70 × 60%) + (Sikap/20 × 40%) × 100
  const score = Math.round(((isiTotal / 70) * 0.6 + (sikapTotal / 20) * 0.4) * 100 * 100) / 100;

  return { score, grade: toBapGrade(score) };
}

/* ───────────────────────── Storage Sync Listener ───────────────────────── */

const SYNC_EVENTS = [
  TA_STUDENTS_UPDATED_EVENT,
  TA_DOC_SETTINGS_UPDATED_EVENT,
  TA_NOTIFICATIONS_UPDATED_EVENT,
] as const;

export function subscribeTaDosenSync(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => undefined;

  const handleStorage = (e: StorageEvent) => {
    if (
      !e.key ||
      e.key === TA_STUDENTS_STORAGE_KEY ||
      e.key === 'kp_students' ||
      e.key === 'ta_document_settings_v1' ||
      e.key === 'session'
    ) {
      onChange();
    }
  };

  for (const ev of SYNC_EVENTS) {
    window.addEventListener(ev, onChange);
  }
  window.addEventListener('storage', handleStorage);

  return () => {
    for (const ev of SYNC_EVENTS) {
      window.removeEventListener(ev, onChange);
    }
    window.removeEventListener('storage', handleStorage);
  };
}

/* ───────────────────────── API ───────────────────────── */

export const taDosenApi = {
  async getSnapshot(sessionUser?: SessionDosenInput | null): Promise<Snapshot> {
    await delay(200);
    const dosen = resolveDosenIdentity(sessionUser);
    const staffStudents = loadTaStaffStudents();
    const kpList = loadKpStudents();
    const kpMap = new Map(kpList.map((k) => [k.nim, k]));

    // 1. Advisees dari ta_staff_students_v1
    const staffAdvisees: Advisee[] = staffStudents
      .filter(
        (s) =>
          isSameLecturer(s.mainSupervisor, dosen) || isSameLecturer(s.coSupervisor, dosen),
      )
      .map((s) => {
        const kp = kpMap.get(s.nim);
        const roleBap = buildRoleBapStatus(s);
        return {
          nim: s.nim,
          name: s.name || kp?.name || '-',
          email: s.email || kp?.email || '-',
          phone: s.phone || kp?.phone || '-',
          track: s.track,
          regular: s.regular,
          title:
            s.title || kp?.regData?.judul || kp?.regData?.topik || kp?.regData?.title || '-',
          stage: deriveAdviseeStage(s, roleBap),
          defenseStatus: mapReviewStatus(s.defenseStatus),
          schedule: s.schedule,
          examiners: s.examiners,
          roleBap,
          kpHistory: buildKpHistoryInfo(kp),
          taActivation: buildTaActivationInfo(s.nim),
        };
      });

    // Fallback ADVISEES jika belum ada di storage untuk dosen terkait
    const seenAdviseeNims = new Set(staffAdvisees.map((a) => a.nim));
    const fallbackAdvisees: Advisee[] =
      staffAdvisees.length > 0
        ? []
        : ADVISEES.filter((a) => !seenAdviseeNims.has(a.nim)).map((a) => {
            const kp = kpMap.get(a.nim);
            return {
              ...a,
              kpHistory: buildKpHistoryInfo(kp),
              taActivation: buildTaActivationInfo(a.nim),
            };
          });
    const advisees = [...staffAdvisees, ...fallbackAdvisees];

    // 2. Examinees (Penguji & Pembimbing dengan jadwal sidang) dari ta_staff_students_v1
    const staffExaminees = staffStudents
      .map((s) => buildExamineeFromStudent(s, dosen, kpMap))
      .filter((x): x is Examinee => Boolean(x));

    const seenExamineeNims = new Set(staffExaminees.map((e) => e.nim));
    const fallbackExaminees: Examinee[] =
      staffExaminees.length > 0
        ? []
        : EXAMINEES.filter((e) => !seenExamineeNims.has(e.nim)).map((e) => {
            const storedRoleBap = FALLBACK_BAP_MAP.get(e.nim) || e.roleBap;
            const myEntry =
              e.myRole === 'PENGUJI_1'
                ? storedRoleBap.penguji1
                : e.myRole === 'PENGUJI_2'
                ? storedRoleBap.penguji2
                : storedRoleBap.pembimbing;
            return {
              ...e,
              roleBap: storedRoleBap,
              bapStatus: myEntry.filled ? 'FILLED' : 'NOT_FILLED',
              bap: myEntry.bap,
              taActivation: buildTaActivationInfo(e.nim),
            };
          });

    const examinees = [...staffExaminees, ...fallbackExaminees].map((e) => ({
      ...e,
      suratTugas: loadSuratTugasByNim(e.nim, e.schedule.date),
    }));

    return clone({
      dosen,
      advisees,
      examinees,
      stats: {
        totalAdvisees: advisees.length,
        pendingDefense: advisees.filter((a) => a.stage === 'SIDANG').length,
        totalExaminees: examinees.length,
        pendingBAP: examinees.filter((e) => e.bapStatus === 'NOT_FILLED').length,
      },
    });
  },

  /** Submit BAP + Penilaian sesuai peran (Penguji 1, Penguji 2, atau Dosen Pembimbing) */
  async submitBAP(
    nim: string,
    bap: Omit<BAP, 'submittedAt'>,
    options?: {
      role?: BapRole;
      sessionUser?: SessionDosenInput | null;
      suratTugas?: SuratTugasMengujiMeta;
    },
  ): Promise<void> {
    await delay(250);
    const dosen = resolveDosenIdentity(options?.sessionUser);
    const submittedRecord: BAP = { ...bap, submittedAt: now() };

    if (options?.suratTugas) {
      saveSuratTugasByNim(nim, options.suratTugas);
    }

    const students = loadTaStaffStudents();
    const idx = students.findIndex((s) => s.nim === nim);

    if (idx >= 0) {
      const target = students[idx];
      const examiners = target.examiners || [];
      const role: BapRole =
        options?.role ||
        (isSameLecturer(examiners[0], dosen)
          ? 'PENGUJI_1'
          : isSameLecturer(examiners[1], dosen)
          ? 'PENGUJI_2'
          : 'PEMBIMBING');

      const currentRoleBap = buildRoleBapStatus(target);
      if (role === 'PEMBIMBING' && !currentRoleBap.pembimbing.unlocked) {
        throw new Error(
          'Penilaian Dosen Pembimbing terkunci. Nilai Penguji 1 dan Penguji 2 harus diisi terlebih dahulu.',
        );
      }

      const assessments = { ...(target.bapAssessments || {}) };
      const recordPayload = {
        scores: submittedRecord.scores as unknown as Record<string, number>,
        finalScore: submittedRecord.finalScore,
        grade: submittedRecord.grade,
        decision: submittedRecord.decision,
        notes: submittedRecord.notes,
        revisionDeadline: submittedRecord.revisionDeadline,
        submittedAt: submittedRecord.submittedAt,
        lecturerName: dosen.name,
      };

      if (role === 'PENGUJI_1') assessments.penguji1 = recordPayload;
      else if (role === 'PENGUJI_2') assessments.penguji2 = recordPayload;
      else if (role === 'PEMBIMBING') assessments.pembimbing = recordPayload;

      const nextStudent: StudentTA = {
        ...target,
        bapAssessments: assessments,
      };

      const nextRoleBap = buildRoleBapStatus(nextStudent);
      const combined = computeCombinedGrade(nextRoleBap);
      if (combined) {
        nextStudent.grade = {
          score: combined.score,
          gradeLetter: combined.gradeLetter,
          decision: combined.decision,
          gradedBy: dosen.name,
          gradedAt: submittedRecord.submittedAt,
          note: submittedRecord.notes,
        };
      }

      students[idx] = nextStudent;
      saveTaStaffStudents(students);

      pushTaNotification({
        target: 'staff',
        nim: target.nim,
        title: `BAP Sidang TA Diisi (${role.replace('_', ' ')})`,
        body: `${dosen.name} telah mengisi BAP & nilai untuk ${target.name} (${target.nim}).`,
        to: '/app/ta/nilai',
      });
      return;
    }

    // Fallback untuk data mock EXAMINEES
    const fallbackEx = EXAMINEES.find((x) => x.nim === nim);
    if (!fallbackEx) return;

    const currentRoleBap = clone(FALLBACK_BAP_MAP.get(nim) || fallbackEx.roleBap);
    const role = options?.role || fallbackEx.myRole;
    if (role === 'PEMBIMBING' && !currentRoleBap.pembimbing.unlocked) {
      throw new Error(
        'Penilaian Dosen Pembimbing terkunci. Nilai Penguji 1 dan Penguji 2 harus diisi terlebih dahulu.',
      );
    }

    if (role === 'PENGUJI_1') {
      currentRoleBap.penguji1 = {
        filled: true,
        lecturerName: dosen.name,
        bap: submittedRecord,
      };
    } else if (role === 'PENGUJI_2') {
      currentRoleBap.penguji2 = {
        ...currentRoleBap.penguji2,
        filled: true,
        lecturerName: dosen.name,
        bap: submittedRecord,
      };
    } else if (role === 'PEMBIMBING') {
      currentRoleBap.pembimbing = {
        ...currentRoleBap.pembimbing,
        filled: true,
        lecturerName: dosen.name,
        bap: submittedRecord,
      };
    }

    currentRoleBap.pembimbing.unlocked =
      currentRoleBap.penguji1.filled &&
      (!currentRoleBap.penguji2.required || currentRoleBap.penguji2.filled);

    FALLBACK_BAP_MAP.set(nim, currentRoleBap);
    if (role === fallbackEx.myRole) {
      fallbackEx.bap = submittedRecord;
      fallbackEx.bapStatus = 'FILLED';
      fallbackEx.roleBap = currentRoleBap;
    }
  },

  saveSuratTugas(nim: string, meta: SuratTugasMengujiMeta): void {
    saveSuratTugasByNim(nim, meta);
  },
};

/* ───────────────────────── Rubrik Penilaian (Nama.pdf) ───────────────────────── */

export interface RubricItem {
  key: keyof BAP['scores'];
  section: string;
  code: string;
  label: string;
  levels: [string, string, string, string, string];
}

export interface RubricGroup {
  id: 'ISI' | 'SIKAP';
  title: string;
  weightLabel: string;
  items: RubricItem[];
}

export const BAP_RUBRIC_GROUPS: RubricGroup[] = [
  {
    id: 'ISI',
    title: 'Isi',
    weightLabel: '60%',
    items: [
      {
        key: 'rumusanMasalah',
        section: '1. Pendahuluan',
        code: 'a',
        label: 'Rumusan masalah',
        levels: [
          'Sangat tidak jelas dan terarah',
          'Kurang jelas dan terarah',
          'Cukup jelas dan terarah',
          'Jelas dan terarah',
          'Sangat jelas dan terarah',
        ],
      },
      {
        key: 'tujuanPenelitian',
        section: '1. Pendahuluan',
        code: 'b',
        label: 'Tujuan penelitian',
        levels: [
          'Sangat kurang dijabarkan dengan jelas.',
          'Kurang dijabarkan dengan jelas.',
          'Cukup dijabarkan dengan jelas.',
          'Dijabarkan dengan jelas.',
          'Sangat dijabarkan dengan jelas.',
        ],
      },
      {
        key: 'kontribusiPenelitian',
        section: '1. Pendahuluan',
        code: 'c',
        label: 'Kontribusi penelitian',
        levels: [
          'Sangat kurang dijabarkan dengan jelas.',
          'Kurang dijabarkan dengan jelas.',
          'Cukup dijabarkan dengan jelas.',
          'Dijabarkan dengan jelas.',
          'Sangat dijabarkan dengan jelas.',
        ],
      },
      {
        key: 'relevansiTopik',
        section: '2. Kajian Teoretis',
        code: 'a',
        label: 'Adanya relevansi dengan topik yang diteliti',
        levels: [
          'Sangat tidak relevan',
          'Kurang relevan',
          'Cukup Relevan',
          'Relevan',
          'Sangat Relevan',
        ],
      },
      {
        key: 'kemutakhiranPustaka',
        section: '2. Kajian Teoretis',
        code: 'b',
        label: 'Kemutakhiran daftar pustaka',
        levels: [
          'Sangat tidak mutakhir (> 50% lebih dari 10 tahun)',
          'Kurang mutakhir (< 40% lebih dari 10 tahun)',
          'Cukup mutakhir (< 30% lebih dari 10 tahun)',
          'Mutakhir (< 20% lebih dari 10 tahun)',
          'Sangat mutakhir (< 10% lebih dari 10 tahun)',
        ],
      },
      {
        key: 'pengacuanPustaka',
        section: '2. Kajian Teoretis',
        code: 'c',
        label: 'Pengacuan daftar pustaka yang relevan',
        levels: [
          'Sangat tidak sesuai',
          'Kurang sesuai',
          'Cukup sesuai',
          'Sesuai',
          'Sangat sesuai',
        ],
      },
      {
        key: 'kesesuaianMetode',
        section: '3. Metode Penelitian',
        code: 'a',
        label: 'Kesesuaian dengan masalah',
        levels: [
          'Sangat tidak sesuai',
          'Kurang sesuai',
          'Cukup sesuai',
          'Sesuai',
          'Sangat sesuai',
        ],
      },
      {
        key: 'ketepatanRancangan',
        section: '3. Metode Penelitian',
        code: 'b',
        label: 'Ketepatan rancangan atau model penelitian',
        levels: [
          'Sangat tidak sesuai',
          'Kurang sesuai',
          'Cukup sesuai',
          'Sesuai',
          'Sangat sesuai',
        ],
      },
      {
        key: 'ketepatanInstrumen',
        section: '3. Metode Penelitian',
        code: 'c',
        label: 'Ketepatan instrumen',
        levels: [
          'Sangat tidak sesuai',
          'Kurang sesuai',
          'Cukup sesuai',
          'Sesuai',
          'Sangat sesuai',
        ],
      },
      {
        key: 'ketajamanAnalisis',
        section: '3. Metode Penelitian',
        code: 'd',
        label: 'Ketepatan dan ketajaman analisis',
        levels: [
          'Sangat tidak tajam',
          'Kurang tajam',
          'Cukup tajam',
          'Tajam',
          'Sangat Tajam',
        ],
      },
      {
        key: 'manfaatPenelitian',
        section: '4. Hasil Penelitian',
        code: 'a',
        label: 'Manfaat dan kontribusi bagi pengembangan ilmu',
        levels: [
          'Sangat tidak bermanfaat dan berkontribusi',
          'Kurang bermanfaat dan berkontribusi',
          'Cukup Bermanfaat dan berkontribusi',
          'Bermanfaat dan berkontribusi',
          'Sangat Bermanfaat dan berkontribusi',
        ],
      },
      {
        key: 'kesesuaianTujuan',
        section: '4. Hasil Penelitian',
        code: 'b',
        label: 'Sesuai dengan tujuan penelitian',
        levels: [
          'Sangat tidak sesuai',
          'Kurang sesuai',
          'Cukup sesuai',
          'Sesuai',
          'Sangat sesuai',
        ],
      },
      {
        key: 'kedalamanPembahasan',
        section: '4. Hasil Penelitian',
        code: 'c',
        label: 'Kedalaman pembahasan',
        levels: [
          'Sangat dangkal',
          'Kurang dalam',
          'Cukup dalam',
          'Dalam',
          'Sangat Dalam',
        ],
      },
      {
        key: 'keaslianTulisan',
        section: '4. Hasil Penelitian',
        code: 'd',
        label: 'Kadar keaslian tulisan',
        levels: [
          'Ada penelitian sejenis dan jumlahnya banyak sekali',
          'Ada penelitian sejenis dan jumlahnya banyak',
          'Ada penelitian sejenis dan jumlahnya cukup banyak',
          'Ada penelitian sejenis dan jumlahnya sedikit',
          'Belum ada penelitian sejenis',
        ],
      },
    ],
  },
  {
    id: 'SIKAP',
    title: 'Sikap Ilmiah',
    weightLabel: '40%',
    items: [
      {
        key: 'wawasanBidangIlmu',
        section: 'Sikap Ilmiah',
        code: '1',
        label: 'Wawasan bidang ilmu (sesuai prodi)',
        levels: [
          'Sangat terbatas',
          'Kurang luas',
          'Cukup luas',
          'Luas',
          'Sangat luas',
        ],
      },
      {
        key: 'kemampuanPresentasi',
        section: 'Sikap Ilmiah',
        code: '2',
        label: 'Kemampuan presentasi',
        levels: [
          'Sangat tidak baik',
          'Kurang baik',
          'Cukup baik',
          'Baik',
          'Sangat Baik',
        ],
      },
      {
        key: 'ketepatanJawaban',
        section: 'Sikap Ilmiah',
        code: '3',
        label: 'Ketepatan jawaban',
        levels: [
          'Sangat tidak baik',
          'Kurang baik',
          'Cukup baik',
          'Baik',
          'Sangat Baik',
        ],
      },
      {
        key: 'kelancaranJawaban',
        section: 'Sikap Ilmiah',
        code: '4',
        label: 'Kelancaran jawaban',
        levels: [
          'Sangat tidak baik',
          'Kurang baik',
          'Cukup baik',
          'Baik',
          'Sangat Baik',
        ],
      },
    ],
  },
];

/* ───────────────────────── Paket PDF BAP & Surat Permohonan ───────────────────────── */

const escHtml = (v: unknown = ''): string =>
  String(v ?? '').replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!),
  );

const escHtmlBr = (v: unknown = ''): string => escHtml(v).replace(/\r?\n/g, '<br/>');

const fmtIndoDate = (iso?: string): string => {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

const fmtIndoDayName = (iso?: string): string => {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', { weekday: 'long' });
};

const resolveSemesterLabel = (iso?: string): string => {
  const d = iso ? new Date(iso) : new Date();
  const m = Number.isNaN(d.getTime()) ? new Date().getMonth() : d.getMonth();
  return m >= 7 || m === 0 ? 'Smt. Ganjil' : 'Smt. Genap';
};

const resolveLogoUrl = (): string => {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/images/logo.png`;
  }
  return '/images/logo.png';
};

const DECISION_LABEL: Record<BAP['decision'], string> = {
  LULUS_TANPA_REVISI: 'Lulus tanpa Revisi Skripsi',
  LULUS_DENGAN_REVISI: 'Lulus dengan Revisi Skripsi',
  TIDAK_LULUS: 'Tidak Lulus',
};

function cleanLecturerDisplay(name?: string): string {
  const trimmed = name?.trim();
  if (!trimmed || trimmed === '-') return '';
  const lower = trimmed.toLowerCase();
  if (lower.includes('belum ditetapkan') || lower.includes('belum ditentukan')) {
    return '';
  }
  return trimmed;
}

function buildLogoHeaderHtml(rightHtml = ''): string {
  const logo = escHtml(resolveLogoUrl());
  return `
  <div class="kop-row">
    <img src="${logo}" alt="UTama" class="kop-logo" />
    ${rightHtml ? `<div class="kop-right">${rightHtml}</div>` : ''}
  </div>`;
}

function buildSuratPermohonanSheet(
  examinee: Examinee,
  surat: SuratTugasMengujiMeta,
  isLast: boolean,
): string {
  const nomor = surat.nomorSurat?.trim() || '';
  const signer = surat.prodiSignerName || 'Ketua Prodi Informatika';
  const pembimbing1 = cleanLecturerDisplay(examinee.supervisor?.name);
  const penguji1 = cleanLecturerDisplay(examinee.examiners[0]?.name);
  const penguji2 = cleanLecturerDisplay(examinee.examiners[1]?.name);

  return `
  <section class="sheet sheet-portrait ${isLast ? 'sheet-last' : ''}">
    ${buildLogoHeaderHtml(`
      <div class="prodi-head">PRODI. INFORMATIKA</div>
      <div>Graha Widyatama lt 2</div>
      <div>Jl. Cikutra 204 Bandung 40125 Indonesia</div>
      <div>Tlp. +62 22 7278860 Fax.+62 22 7278860</div>
      <div>http://if.widyatama.ac.id</div>
    `)}

    <table class="surat-meta">
      <tr><td class="lbl">Tanggal</td><td>: ${escHtml(fmtIndoDate(surat.issuedAt || examinee.schedule.date))}</td></tr>
      <tr><td class="lbl">Nomor</td><td>: ${nomor ? escHtml(nomor) : ''}</td></tr>
      <tr><td class="lbl">Lampiran</td><td>: Surat Tugas dan Draft Skripsi</td></tr>
      <tr><td class="lbl">Perihal</td><td>: <b>Permohonan Menguji Sidang Skripsi</b></td></tr>
    </table>

    <div class="para" style="margin-top:10pt;">
      Kepada Yth. Bapak/Ibu<br/>
      <b>${pembimbing1 ? escHtml(pembimbing1) : '&nbsp;'}</b><br/>
      <b>${penguji1 ? escHtml(penguji1) : '&nbsp;'}</b><br/>
      ${penguji2 ? `<b>${escHtml(penguji2)}</b><br/>` : ''}
      Universitas Widyatama<br/>
      Bandung
    </div>

    <p class="para" style="margin-top:10pt;">
      Sehubungan dengan rencana Sidang Skripsi mahasiswa Prodi Informatika:
    </p>

    <table class="surat-meta" style="margin-left:18pt;">
      <tr><td class="lbl">Nama/NIM</td><td>: <b>${escHtml(examinee.name)}</b> / ${escHtml(examinee.nim)}</td></tr>
      <tr><td class="lbl">Judul</td><td>: ${escHtml(examinee.title)}</td></tr>
    </table>

    <p class="para">kami <b>mohon kesediaan</b> Bapak/Ibu untuk menjadi penguji.</p>
    <p class="para">Sidang Skripsi tersebut akan diselenggarakan pada:</p>

    <table class="surat-meta" style="margin-left:18pt;">
      <tr><td class="lbl">Hari, tanggal</td><td>: <b>${escHtml(fmtIndoDayName(examinee.schedule.date))}, ${escHtml(fmtIndoDate(examinee.schedule.date))}</b></td></tr>
      <tr><td class="lbl">Waktu</td><td>: ${escHtml(examinee.schedule.time)} WIB</td></tr>
      <tr><td class="lbl">Tempat</td><td>: ${escHtml(examinee.schedule.room)}</td></tr>
    </table>

    <p class="para" style="margin-top:10pt;">
      Bersama surat ini kami lampirkan <i>draft</i> skripsi mahasiswa yang bersangkutan.<br/>
      Atas perhatian, kami ucapkan terima kasih.
    </p>

    <div class="sig-left avoid-break" style="margin-top:18pt;">
      <p><b>Ka. Prodi Informatika,</b></p>
      <div class="sig-space">${escHtml(signer)}</div>
      <p class="tembusan"><i>Tembusan:<br/>Arsip</i></p>
    </div>
  </section>`;
}

function buildBeritaAcaraSheet(examinee: Examinee, currentBap: BAP): string {
  const smt = resolveSemesterLabel(examinee.schedule.date);
  const pembimbing1 = cleanLecturerDisplay(examinee.supervisor?.name);
  const pembimbing2 = cleanLecturerDisplay(examinee.coSupervisor?.name);
  const penguji1Name = cleanLecturerDisplay(examinee.examiners[0]?.name);
  const penguji2Name = cleanLecturerDisplay(examinee.examiners[1]?.name);
  const penguji3Name = cleanLecturerDisplay(examinee.examiners[2]?.name);

  const pemBap = examinee.myRole === 'PEMBIMBING' ? currentBap : examinee.roleBap.pembimbing.bap;
  const p1Bap = examinee.myRole === 'PENGUJI_1' ? currentBap : examinee.roleBap.penguji1.bap;
  const p2Bap = examinee.myRole === 'PENGUJI_2' ? currentBap : examinee.roleBap.penguji2.bap;

  const pemVal = pemBap ? pemBap.finalScore : undefined;
  const p1Val = p1Bap ? p1Bap.finalScore : undefined;
  const p2Val = p2Bap ? p2Bap.finalScore : undefined;

  const weightedTotal =
    pemVal !== undefined && p1Val !== undefined && p2Val !== undefined
      ? (pemVal * 0.5 + p1Val * 0.25 + p2Val * 0.25).toFixed(2)
      : '';

  return `
  <section class="sheet sheet-portrait sheet-ba">
    ${buildLogoHeaderHtml()}

    <div class="doc-title-center" style="margin-bottom:6pt;">
      <div>BERITA ACARA &amp; REKAPITULASI PENILAIAN</div>
      <div>UJIAN SIDANG SKRIPSI</div>
      <div>Prodi Informatika - Universitas Widyatama</div>
      <div>${escHtml(smt)}</div>
    </div>

    <p class="para">
      Pada hari <b>${escHtml(fmtIndoDayName(examinee.schedule.date))}</b> ini, tanggal
      <b>${escHtml(fmtIndoDate(examinee.schedule.date))}</b> telah berlangsung Ujian Sidang Skripsi:
    </p>

    <table class="surat-meta" style="margin-left:14pt;">
      <tr><td class="lbl">Nama / NIM</td><td>: <b>${escHtml(examinee.name)}</b> / ${escHtml(examinee.nim)}</td></tr>
      <tr><td class="lbl">Pembimbing I</td><td>: ${pembimbing1 ? escHtml(pembimbing1) : ''}</td></tr>
      <tr><td class="lbl">Pembimbing II</td><td>: ${pembimbing2 ? escHtml(pembimbing2) : ''}</td></tr>
      <tr><td class="lbl">Penguji I</td><td>: ${penguji1Name ? escHtml(penguji1Name) : ''}</td></tr>
      <tr><td class="lbl">Penguji II</td><td>: ${penguji2Name ? escHtml(penguji2Name) : ''}</td></tr>
      <tr><td class="lbl">Penguji III</td><td>: ${penguji3Name ? escHtml(penguji3Name) : ''}</td></tr>
    </table>

    <p class="para">
      Dengan mempertimbangkan aspek-aspek penilaian: (1) Presentasi, (2) Nilai Logika Menjawab
      Pertanyaan, (3) Substansi Tugas Akhir, dan (4) Sikap, dan dengan rekapitulasi penilaian sebagai berikut:
    </p>

    <table class="grid-table" style="width:78%;margin:5pt auto;">
      <thead>
        <tr>
          <th>PENILAI</th>
          <th style="width:65pt;text-align:center;">NILAI</th>
          <th style="width:60pt;text-align:center;">BOBOT</th>
          <th style="width:85pt;text-align:center;">NILAI x BOBOT</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Pembimbing</td>
          <td style="text-align:center;">${pemVal !== undefined ? pemVal.toFixed(2) : ''}</td>
          <td style="text-align:center;">50%</td>
          <td style="text-align:center;">${pemVal !== undefined ? (pemVal * 0.5).toFixed(2) : ''}</td>
        </tr>
        <tr>
          <td>Penguji I</td>
          <td style="text-align:center;">${p1Val !== undefined ? p1Val.toFixed(2) : ''}</td>
          <td style="text-align:center;">25%</td>
          <td style="text-align:center;">${p1Val !== undefined ? (p1Val * 0.25).toFixed(2) : ''}</td>
        </tr>
        <tr>
          <td>Penguji II</td>
          <td style="text-align:center;">${p2Val !== undefined ? p2Val.toFixed(2) : ''}</td>
          <td style="text-align:center;">25%</td>
          <td style="text-align:center;">${p2Val !== undefined ? (p2Val * 0.25).toFixed(2) : ''}</td>
        </tr>
        <tr>
          <td colspan="3" style="text-align:center;"><b>Nilai Akhir</b></td>
          <td style="text-align:center;"><b>${weightedTotal}</b></td>
        </tr>
      </tbody>
    </table>

    <p class="para">maka yang bersangkutan dinyatakan:</p>
    <p class="para" style="text-align:center;font-weight:bold;">
      ${escHtml(DECISION_LABEL[currentBap.decision])}
    </p>
    <p class="para">dengan nilai : <b>${escHtml(currentBap.grade)}</b> (${currentBap.finalScore.toFixed(2)})</p>
    <p class="para">
      Revisi diselesaikan paling lambat tanggal ${
        currentBap.revisionDeadline ? `<b>${escHtml(fmtIndoDate(currentBap.revisionDeadline))}</b>` : '______________'
      }<br/>
      Apabila Revisi tidak dapat diselesaikan pada tanggal tersebut, maka dinyatakan Tidak Lulus
    </p>

    <div class="bap-sigs avoid-break">
      <div>
        <p><b>Ketua Sidang,</b></p>
        <div class="sig-space-sm">${penguji1Name ? escHtml(penguji1Name) : ''}</div>
      </div>
      <div>
        <p><b>Sekretaris Sidang,</b></p>
        <div class="sig-space-sm">${pembimbing1 ? escHtml(pembimbing1) : ''}</div>
      </div>
    </div>

    <div class="bap-kaprodi avoid-break">
      <p><b>Mengetahui:<br/>Ketua Prodi,</b></p>
      <div class="sig-space-sm">Ketua Prodi Informatika</div>
    </div>

    <div class="avoid-break" style="margin-top:4pt;">
      <p class="para" style="margin:1pt 0;font-size:8pt;"><i>Catatan: Skala Penilaian:</i></p>
      <table class="grid-table interval-table">
        <thead><tr><th>INTERVAL PENILAIAN</th><th style="width:45pt;text-align:center;">HURUF</th></tr></thead>
        <tbody>
          <tr><td>Nilai 85 - 100</td><td style="text-align:center;">A</td></tr>
          <tr><td>Nilai 80 - 84.99</td><td style="text-align:center;">A-</td></tr>
          <tr><td>Nilai 75 - 79.99</td><td style="text-align:center;">B+</td></tr>
          <tr><td>Nilai 70 - 74.99</td><td style="text-align:center;">B</td></tr>
          <tr><td>Nilai 60 - 69.99</td><td style="text-align:center;">C+</td></tr>
          <tr><td>Nilai 55 - 59.99</td><td style="text-align:center;">C</td></tr>
          <tr><td>Nilai &lt; 59.99</td><td style="text-align:center;">-</td></tr>
        </tbody>
      </table>
      <p class="para" style="font-size:7.5pt;margin:2pt 0 0;"><i>* Lembar perbaikan terlampir.</i></p>
    </div>
  </section>`;
}

function buildDataPesertaSheet(examinee: Examinee): string {
  const smt = resolveSemesterLabel(examinee.schedule.date);
  const pembimbing1 = cleanLecturerDisplay(examinee.supervisor?.name);
  const pembimbing2 = cleanLecturerDisplay(examinee.coSupervisor?.name);

  return `
  <section class="sheet sheet-portrait">
    ${buildLogoHeaderHtml()}

    <div class="doc-title-center">
      <div>DATA PESERTA</div>
      <div>UJIAN SIDANG SKRIPSI</div>
      <div>Prodi Informatika - Universitas Widyatama</div>
      <div>${escHtml(smt)}</div>
    </div>

    <p class="para" style="font-weight:bold;margin-top:12pt;">DATA PRIBADI</p>

    <table class="surat-meta" style="margin-top:6pt;">
      <tr><td class="lbl" style="width:120pt;">NPM</td><td>: ${escHtml(examinee.nim)}</td></tr>
      <tr><td class="lbl">Nama</td><td>: <b>${escHtml(examinee.name)}</b></td></tr>
      <tr><td class="lbl">Tempat, Tgl. Lahir</td><td>: ${examinee.ttl ? escHtml(examinee.ttl) : ''}</td></tr>
      <tr><td class="lbl">Alamat di Bandung</td><td>: ${examinee.address ? escHtml(examinee.address) : ''}</td></tr>
      <tr><td class="lbl">Judul Tugas Akhir</td><td>: ${escHtml(examinee.title)}</td></tr>
      <tr><td class="lbl">Pembimbing I</td><td>: ${pembimbing1 ? escHtml(pembimbing1) : ''}</td></tr>
      <tr><td class="lbl">Pembimbing II</td><td>: ${pembimbing2 ? escHtml(pembimbing2) : ''}</td></tr>
      <tr><td class="lbl">IPK Pra Sidang</td><td>: ${examinee.ipk ? escHtml(examinee.ipk) : ''}</td></tr>
    </table>

    <p class="para" style="margin-top:24pt;">Bandung, ${escHtml(fmtIndoDate(examinee.schedule.date))}</p>
  </section>`;
}

function buildRubricLandscapeSheet(
  examinee: Examinee,
  bap: BAP | undefined,
  penilaiName: string,
  posisiLabel: 'Pembimbing' | 'Penguji I' | 'Penguji II',
): string {
  const smt = resolveSemesterLabel(examinee.schedule.date);
  const pembimbing1 = cleanLecturerDisplay(examinee.supervisor?.name);

  const isiItems = BAP_RUBRIC_GROUPS[0].items;
  const sikapItems = BAP_RUBRIC_GROUPS[1].items;

  let isiSum = 0;
  let sikapSum = 0;
  isiItems.forEach((item) => {
    isiSum += bap?.scores[item.key] ?? 0;
  });
  sikapItems.forEach((item) => {
    sikapSum += bap?.scores[item.key] ?? 0;
  });

  const isiNorm = (isiSum / 70) * 100;
  const sikapNorm = (sikapSum / 20) * 100;

  const renderItemRow = (
    item: RubricItem,
    aspekCellHtml: string,
    sectionHeader?: string,
  ): string => {
    const val = bap?.scores[item.key] ?? 0;
    const secRow = sectionHeader
      ? `<tr class="group-row"><td colspan="6"><b>${escHtml(sectionHeader)}</b></td><td></td></tr>`
      : '';
    return `${secRow}
      <tr>
        ${aspekCellHtml}
        <td style="padding-left:10pt;">${escHtml(item.code)}. ${escHtml(item.label)}</td>
        <td>${escHtml(item.levels[0])}</td>
        <td>${escHtml(item.levels[1])}</td>
        <td>${escHtml(item.levels[2])}</td>
        <td>${escHtml(item.levels[3])}</td>
        <td>${escHtml(item.levels[4])}</td>
        <td style="text-align:center;"><b>${val > 0 ? val : ''}</b></td>
      </tr>`;
  };

  const tableHead = `
    <thead>
      <tr>
        <th style="width:46pt;">Aspek</th>
        <th style="width:140pt;">Komponen Penilaian</th>
        <th>1</th>
        <th>2</th>
        <th>3</th>
        <th>4</th>
        <th>5</th>
        <th style="width:42pt;">Nilai<br/>(1-5)</th>
      </tr>
    </thead>`;

  // Halaman 1 penilai: Header + Pendahuluan (a,b,c) + Kajian Teoretis (a,b)
  const p1Rows = [
    `<tr class="group-row"><td rowspan="7" style="background:#fff;text-align:center;font-weight:bold;vertical-align:top;">Isi</td><td colspan="7"><b>1. Pendahuluan:</b></td></tr>`,
    renderItemRow(isiItems[0], ''),
    renderItemRow(isiItems[1], ''),
    renderItemRow(isiItems[2], ''),
    `<tr class="group-row"><td colspan="7"><b>2. Kajian Teoretis:</b></td></tr>`,
    renderItemRow(isiItems[3], ''),
    renderItemRow(isiItems[4], ''),
  ].join('');

  // Halaman 2 penilai: Kajian Teoretis (c) + Metode (a-d) + Hasil (a-d) + Sub Total Isi + Sikap Ilmiah (1,2)
  const p2Rows = [
    renderItemRow(isiItems[5], `<td rowspan="12" style="background:#fff;"></td>`),
    `<tr class="group-row"><td colspan="7"><b>3. Metode Penelitian:</b></td></tr>`,
    renderItemRow(isiItems[6], ''),
    renderItemRow(isiItems[7], ''),
    renderItemRow(isiItems[8], ''),
    renderItemRow(isiItems[9], ''),
    `<tr class="group-row"><td colspan="7"><b>4. Hasil Penelitian:</b></td></tr>`,
    renderItemRow(isiItems[10], ''),
    renderItemRow(isiItems[11], ''),
    renderItemRow(isiItems[12], ''),
    renderItemRow(isiItems[13], ''),
    `<tr class="sub-row"><td colspan="6" style="text-align:right;">Sub Total Nilai Aspek Isi</td><td style="text-align:center;"><b>${bap ? `${isiSum} / 70` : ''}</b></td></tr>`,
    renderItemRow(
      sikapItems[0],
      `<td rowspan="2" style="background:#fff;text-align:center;font-weight:bold;vertical-align:top;">Sikap<br/>Ilmiah</td>`,
    ),
    renderItemRow(sikapItems[1], ''),
  ].join('');

  // Halaman 3 penilai: Sikap Ilmiah (3,4) + Sub Total Sikap + Tabel Rumus + Penilai
  const p3Rows = [
    renderItemRow(sikapItems[2], `<td rowspan="3" style="background:#fff;"></td>`),
    renderItemRow(sikapItems[3], ''),
    `<tr class="sub-row"><td colspan="6" style="text-align:right;">Sub Total Nilai Aspek Sikap Ilmiah</td><td style="text-align:center;"><b>${bap ? `${sikapSum} / 20` : ''}</b></td></tr>`,
  ].join('');

  const page1 = `
  <section class="sheet sheet-landscape">
    ${buildLogoHeaderHtml()}

    <div class="doc-title-center" style="margin-bottom:6pt;">
      <div>LEMBAR PENILAIAN</div>
      <div>UJIAN SIDANG SKRIPSI</div>
      <div>Prodi Informatika - Universitas Widyatama</div>
      <div>${escHtml(smt)}</div>
    </div>

    <table class="surat-meta" style="margin-bottom:6pt;">
      <tr><td class="lbl" style="width:90pt;">Mahasiswa:</td><td></td></tr>
      <tr><td class="lbl" style="padding-left:18pt;">Nama</td><td>: ${escHtml(examinee.name)}</td></tr>
      <tr><td class="lbl" style="padding-left:18pt;">NIM</td><td>: ${escHtml(examinee.nim)}</td></tr>
      <tr><td class="lbl" style="padding-left:18pt;">Pembimbing I</td><td>: ${pembimbing1 ? escHtml(pembimbing1) : ''}</td></tr>
      <tr><td class="lbl" style="padding-top:4pt;">Penilai:</td><td></td></tr>
      <tr><td class="lbl" style="padding-left:18pt;">Nama</td><td>: ${penilaiName ? escHtml(penilaiName) : ''}</td></tr>
      <tr><td class="lbl" style="padding-left:18pt;">Posisi</td><td>: ${escHtml(posisiLabel)}</td></tr>
    </table>

    <p class="para" style="margin-bottom:4pt;">Penilaian:</p>
    <table class="rubric-table">
      ${tableHead}
      <tbody>${p1Rows}</tbody>
    </table>
  </section>`;

  const page2 = `
  <section class="sheet sheet-landscape">
    ${buildLogoHeaderHtml()}
    <table class="rubric-table">
      ${tableHead}
      <tbody>${p2Rows}</tbody>
    </table>
  </section>`;

  const page3 = `
  <section class="sheet sheet-landscape">
    ${buildLogoHeaderHtml()}
    <table class="rubric-table">
      ${tableHead}
      <tbody>${p3Rows}</tbody>
    </table>

    <div class="rubric-footer avoid-break" style="margin-top:12pt;">
      <table class="grid-table" style="width:310pt;margin:0 auto;">
        <thead><tr><th>Aspek</th><th style="width:85pt;text-align:center;">Nilai</th><th style="width:55pt;text-align:center;">Bobot</th><th style="width:85pt;text-align:center;">Nilai x Bobot</th></tr></thead>
        <tbody>
          <tr><td>Isi</td><td style="text-align:center;">100/70 &times; ${bap ? isiSum : 'x'}${bap ? ` = ${isiNorm.toFixed(2)}` : ''}</td><td style="text-align:center;">60%</td><td style="text-align:center;">${bap ? (isiNorm * 0.6).toFixed(2) : ''}</td></tr>
          <tr><td>Sikap Ilmiah</td><td style="text-align:center;">100/20 &times; ${bap ? sikapSum : 'x'}${bap ? ` = ${sikapNorm.toFixed(2)}` : ''}</td><td style="text-align:center;">40%</td><td style="text-align:center;">${bap ? (sikapNorm * 0.4).toFixed(2) : ''}</td></tr>
          <tr><td colspan="3" style="text-align:right;"><b>Total</b></td><td style="text-align:center;"><b>${bap ? `${bap.finalScore.toFixed(2)} (${escHtml(bap.grade)})` : ''}</b></td></tr>
        </tbody>
      </table>
    </div>

    <div class="penilai-sign avoid-break" style="margin-top:16pt;">
      <p>Penilai,</p>
      <div class="sig-space">${penilaiName ? escHtml(penilaiName) : ''}</div>
    </div>
  </section>`;

  return `${page1}${page2}${page3}`;
}

function buildRekapHasilSheet(examinee: Examinee, currentBap: BAP, surat: SuratTugasMengujiMeta): string {
  const smt = resolveSemesterLabel(examinee.schedule.date);
  const combined = computeCombinedGrade(examinee.roleBap);
  const nilaiDisplay = combined
    ? `${combined.score.toFixed(2)} (${combined.gradeLetter})`
    : `${currentBap.finalScore.toFixed(2)} (${currentBap.grade})`;
  const kaprodi = surat.prodiSignerName || 'Ketua Prodi Informatika';

  return `
  <section class="sheet sheet-portrait">
    ${buildLogoHeaderHtml()}

    <div class="doc-title-center">
      <div>REKAPITULASI HASIL SIDANG SKRIPSI</div>
      <div>PRODI INFORMATIKA - UNIVERSITAS WIDYATAMA</div>
      <div>${escHtml(smt)}</div>
    </div>

    <table class="grid-table" style="margin-top:10pt;">
      <thead>
        <tr>
          <th style="width:28pt;text-align:center;">NO.</th>
          <th style="width:72pt;text-align:center;">NIM</th>
          <th style="width:110pt;text-align:center;">NAMA</th>
          <th style="text-align:center;">JUDUL SKRIPSI</th>
          <th style="width:82pt;text-align:center;">TANGGAL SIDANG</th>
          <th style="width:65pt;text-align:center;">NILAI</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="text-align:center;">1</td>
          <td style="text-align:center;">${escHtml(examinee.nim)}</td>
          <td>${escHtml(examinee.name)}</td>
          <td>${escHtml(examinee.title)}</td>
          <td style="text-align:center;">${escHtml(fmtIndoDate(examinee.schedule.date))}</td>
          <td style="text-align:center;"><b>${escHtml(nilaiDisplay)}</b></td>
        </tr>
      </tbody>
    </table>

    <div class="sig-left avoid-break" style="margin-top:24pt;">
      <p>Bandung, ${escHtml(fmtIndoDate(examinee.schedule.date))}<br/><b>Ketua Prodi,</b></p>
      <div class="sig-space">${escHtml(kaprodi)}</div>
    </div>
  </section>`;
}

function buildPerbaikanSheet(
  examinee: Examinee,
  umumNotes: string,
  roleLabel: 'Penguji I' | 'Penguji II' | 'Pembimbing',
  signerName: string,
): string {
  const smt = resolveSemesterLabel(examinee.schedule.date);
  const babList = ['Umum', 'Bab I', 'Bab II', 'Bab III', 'Bab IV', 'Bab V', 'Bab VI'];

  return `
  <section class="sheet sheet-portrait">
    ${buildLogoHeaderHtml()}

    <div class="doc-title-center">
      <div>REKAPITULASI PERBAIKAN UJIAN SIDANG SKRIPSI</div>
      <div>PRODI INFORMATIKA - UNIVERSITAS WIDYATAMA</div>
      <div>${escHtml(smt)}</div>
    </div>

    <table class="surat-meta">
      <tr><td class="lbl">Nama</td><td>: <b>${escHtml(examinee.name)}</b></td></tr>
      <tr><td class="lbl">NIM</td><td>: ${escHtml(examinee.nim)}</td></tr>
      <tr><td class="lbl">Judul Skripsi</td><td>: ${escHtml(examinee.title)}</td></tr>
      <tr><td class="lbl">Tgl. Sidang</td><td>: ${escHtml(fmtIndoDate(examinee.schedule.date))}</td></tr>
    </table>

    <table class="grid-table" style="margin-top:8pt;">
      <thead>
        <tr>
          <th style="width:90pt;text-align:center;">BAB/BAGIAN</th>
          <th style="text-align:center;">KEBUTUHAN PERBAIKAN</th>
        </tr>
      </thead>
      <tbody>
        ${babList
          .map(
            (bab, i) => `
          <tr>
            <td style="text-align:center;font-weight:bold;height:36pt;">${escHtml(bab)}</td>
            <td>${i === 0 && umumNotes ? escHtmlBr(umumNotes) : ''}</td>
          </tr>`,
          )
          .join('')}
      </tbody>
    </table>

    <div class="sig-left avoid-break" style="margin-top:16pt;">
      <p>Bandung, ${escHtml(fmtIndoDate(examinee.schedule.date))}<br/><b>${escHtml(roleLabel)},</b></p>
      <div class="sig-space">${signerName ? escHtml(signerName) : ''}</div>
    </div>
  </section>`;
}

function openPrintDocumentHtml(title: string, sheetsHtml: string): boolean {
  const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8"/>
<title>${escHtml(title)}</title>
<style>
  @page { size: A4 portrait; margin: 0; }
  @page pagePortrait { size: A4 portrait; margin: 0; }
  @page pageLandscape { size: A4 landscape; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; font-family: "Times New Roman", Georgia, serif; color: #0f172a; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .sheet { width: 100%; max-width: 100%; overflow: visible; }
  .sheet-portrait { page: pagePortrait; padding: 14mm 16mm; break-after: page; page-break-after: always; }
  .sheet-ba { padding: 9mm 15mm; }
  .sheet-ba .para { font-size: 8.8pt; line-height: 1.28; margin: 3pt 0; }
  .sheet-ba .surat-meta { font-size: 8.8pt; }
  .sheet-ba .grid-table { font-size: 8pt; }
  .sheet-ba .grid-table th, .sheet-ba .grid-table td { padding: 2.5pt 4pt; }
  .sheet-ba .bap-sigs { margin-top: 8pt; font-size: 8.8pt; }
  .sheet-ba .bap-kaprodi { margin-top: 6pt; font-size: 8.8pt; }
  .sig-space-sm { margin-top: 16pt; font-weight: bold; }
  .interval-table { width: 200pt; margin: 2pt auto; font-size: 7pt !important; }
  .interval-table th, .interval-table td { padding: 1.5pt 4pt !important; }
  .sheet-landscape { page: pageLandscape; padding: 10mm 13mm; break-after: page; page-break-after: always; font-family: Arial, Helvetica, sans-serif; }
  .sheet-last { break-after: auto; page-break-after: auto; }
  .avoid-break { break-inside: avoid; page-break-inside: avoid; }
  .kop-row { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10pt; }
  .kop-logo { height: 42pt; width: auto; object-fit: contain; }
  .kop-right { text-align: right; font-family: Arial, Helvetica, sans-serif; font-size: 7.8pt; color: #1d399c; line-height: 1.35; }
  .kop-right .prodi-head { font-weight: bold; font-size: 9.5pt; }
  .doc-title-center { text-align: center; font-weight: bold; font-size: 10.5pt; line-height: 1.35; margin-bottom: 10pt; }
  .para { font-size: 9.8pt; line-height: 1.45; margin: 5pt 0; }
  .surat-meta { width: 100%; border-collapse: collapse; font-size: 9.5pt; table-layout: fixed; }
  .surat-meta td { padding: 1.5pt 3pt; vertical-align: top; word-break: break-word; overflow-wrap: anywhere; }
  .surat-meta td.lbl { width: 92pt; }
  .grid-table { width: 100%; border-collapse: collapse; font-size: 8.5pt; table-layout: fixed; }
  .grid-table th, .grid-table td { border: 0.75pt solid #1e293b; padding: 3.5pt 5pt; vertical-align: top; text-align: left; word-break: break-word; overflow-wrap: anywhere; }
  .grid-table th { background: #e2e8f0; font-weight: bold; }
  .grid-table tr { break-inside: avoid; page-break-inside: avoid; }
  .rubric-table { width: 100%; border-collapse: collapse; font-size: 7pt; table-layout: fixed; }
  .rubric-table th, .rubric-table td { border: 0.6pt solid #334155; padding: 2.5pt 3.5pt; vertical-align: top; text-align: left; word-break: break-word; overflow-wrap: anywhere; }
  .rubric-table th { background: #93c5fd; color: #0f172a; font-weight: bold; text-align: center; }
  .rubric-table tr.group-row td { background: #e2e8f0; font-weight: bold; }
  .rubric-table tr.sub-row td { background: #f8fafc; font-weight: bold; }
  .rubric-table tr { break-inside: avoid; page-break-inside: avoid; }
  .rubric-footer { display: flex; justify-content: space-between; align-items: flex-end; gap: 12pt; margin-top: 8pt; }
  .penilai-sign { width: 180pt; font-size: 8.8pt; }
  .bap-sigs { display: flex; justify-content: space-between; margin-top: 16pt; font-size: 9.5pt; }
  .bap-kaprodi { text-align: center; margin-top: 10pt; font-size: 9.5pt; }
  .sig-space { margin-top: 28pt; font-weight: bold; }
  .sig-left { font-size: 9.8pt; }
  .tembusan { margin-top: 12pt; font-size: 8.8pt; }
  .note-box { margin-top: 8pt; padding: 6pt 8pt; border: 0.75pt solid #cbd5e1; border-radius: 4pt; background: #f8fafc; font-size: 8.5pt; }
  .ttd-badge { display: inline-block; margin: 6pt 0; padding: 5pt 8pt; border-radius: 4pt; font-size: 7.8pt; font-weight: bold; border: 1pt dashed #94a3b8; font-family: Arial, Helvetica, sans-serif; }
  .ttd-badge span { font-weight: normal; font-size: 7.2pt; }
  .ttd-ok { background: #ecfdf5; border-color: #10b981; color: #065f46; }
  .ttd-wait { background: #fffbeb; border-color: #f59e0b; color: #92400e; }
  @media screen {
    body { background: #e2e8f0; padding: 16px; }
    .sheet { background: #fff; margin: 0 auto 18px; box-shadow: 0 4px 16px rgba(15,23,42,0.12); max-width: 210mm; }
    .sheet-landscape { max-width: 297mm; }
  }
</style>
</head>
<body>
  ${sheetsHtml}
  <script>
    window.onload = function () { setTimeout(function () { window.print(); }, 180); };
  </script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const win = window.open(blobUrl, '_blank', 'width=1024,height=800');
  if (!win) {
    URL.revokeObjectURL(blobUrl);
    return false;
  }
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
  return true;
}

export function openSuratPermohonanPreviewPdf(
  examinee: Examinee,
  surat: SuratTugasMengujiMeta,
): boolean {
  const sheet = buildSuratPermohonanSheet(examinee, surat, true);
  return openPrintDocumentHtml(`Surat Permohonan Menguji - ${examinee.nim}`, sheet);
}

export function openBapPackagePdf(
  examinee: Examinee,
  bap: BAP,
  surat: SuratTugasMengujiMeta,
  dosenName: string,
): boolean {
  const pemBap =
    examinee.myRole === 'PEMBIMBING' ? bap : examinee.roleBap.pembimbing.bap;
  const p1Bap =
    examinee.myRole === 'PENGUJI_1' ? bap : examinee.roleBap.penguji1.bap;
  const p2Bap =
    examinee.myRole === 'PENGUJI_2' ? bap : examinee.roleBap.penguji2.bap;

  const pemName =
    cleanLecturerDisplay(examinee.supervisor?.name) ||
    (examinee.myRole === 'PEMBIMBING' ? dosenName : '');
  const p1Name =
    cleanLecturerDisplay(examinee.examiners[0]?.name) ||
    (examinee.myRole === 'PENGUJI_1' ? dosenName : '');
  const p2Name =
    cleanLecturerDisplay(examinee.examiners[1]?.name) ||
    (examinee.myRole === 'PENGUJI_2' ? dosenName : '');

  const dataPesertaSheet = buildDataPesertaSheet(examinee);
  const beritaAcaraSheet = buildBeritaAcaraSheet(examinee, bap);
  const rubricPemSheet = buildRubricLandscapeSheet(examinee, pemBap, pemName, 'Pembimbing');
  const rubricP1Sheet = buildRubricLandscapeSheet(examinee, p1Bap, p1Name, 'Penguji I');
  const rubricP2Sheet = buildRubricLandscapeSheet(examinee, p2Bap, p2Name, 'Penguji II');
  const rekapHasilSheet = buildRekapHasilSheet(examinee, bap, surat);
  const perbaikanP1Sheet = buildPerbaikanSheet(
    examinee,
    p1Bap?.notes ?? '',
    'Penguji I',
    p1Name,
  );
  const perbaikanP2Sheet = buildPerbaikanSheet(
    examinee,
    p2Bap?.notes ?? '',
    'Penguji II',
    p2Name,
  );
  const perbaikanPemSheet = buildPerbaikanSheet(
    examinee,
    pemBap?.notes ?? '',
    'Pembimbing',
    pemName,
  );
  const suratSheet = buildSuratPermohonanSheet(examinee, surat, true);

  return openPrintDocumentHtml(
    `Paket BAP & Surat Menguji - ${examinee.name} (${examinee.nim})`,
    `${dataPesertaSheet}${beritaAcaraSheet}${rubricPemSheet}${rubricP1Sheet}${rubricP2Sheet}${rekapHasilSheet}${perbaikanP1Sheet}${perbaikanP2Sheet}${perbaikanPemSheet}${suratSheet}`,
  );
}
