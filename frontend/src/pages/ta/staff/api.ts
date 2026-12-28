/**
 * Layer data modul Tugas Akhir (role Staff).
 * Seluruh state TA dipersistensikan ke localStorage dengan safe read/write
 * sehingga siap dimigrasi ke backend Laravel tanpa mengubah komponen UI.
 */

import { API, getAuthToken, http, invalidateHttpCache } from '../../../lib/http';
import { DOSEN_QUOTAS, loadKpStudents } from '../../kp/mahasiswa/api';
import {
  buildTaFormDocFromRegistration,
  loadTaRegistrationsFromStorage,
  saveTaRegistrationToStorage,
} from '../mahasiswa/api';
import type {
  TaFormDocData,
  TaGradeDocData,
  TaKartuBimbinganData,
} from '../taDocumentsPdf';

/* ───────────────────────── Konstanta Storage & Event ───────────────────────── */

export const TA_STUDENTS_STORAGE_KEY = 'ta_staff_students_v1';
export const TA_STUDENTS_UPDATED_EVENT = 'ta-students-updated';
export const TA_NOTIFICATIONS_STORAGE_KEY = 'ta_notifications_v1';
export const TA_NOTIFICATIONS_UPDATED_EVENT = 'ta-notifications-updated';

export const TA_DOC_SETTINGS_STORAGE_KEY = 'ta_document_settings_v1';
export const TA_DOC_SETTINGS_UPDATED_EVENT = 'ta-doc-settings-updated';

export const TA_ANNOUNCEMENTS_STORAGE_KEY = 'ta_announcements_v1';
export const TA_ANNOUNCEMENTS_UPDATED_EVENT = 'ta-announcements-updated';

export const MAX_WORD_TEMPLATE_MB = 2;
export const MAX_TA_SUPERVISOR_QUOTA = 15;

/* ───────────────────────── Types ───────────────────────── */

export type Track = 'SKRIPSI' | 'JURNAL';
export type Regular = 'A' | 'B';
export type ReviewStatus = 'NONE' | 'PENDING' | 'IN_REVIEW' | 'APPROVED' | 'REJECTED' | 'COMPLETED';

export type TaCompletionStage =
  | 'NONE'
  | 'STAGE_1_PENDING'
  | 'STAGE_1_REJECTED'
  | 'WAITING_STAGE_2'
  | 'STAGE_2_PENDING'
  | 'STAGE_2_REJECTED'
  | 'COMPLETED';

export interface Lecturer {
  id: string;
  name: string;
  nidn: string;
  maxQuota?: number;
}

export interface UploadedFile {
  docId?: string | number;
  name: string;
  size: number;
}

export interface KartuBimbinganPeriod {
  tanggalMulai: string;
  tanggalSelesai: string;
  updatedAt: string;
}

export interface UploadedTemplateMeta {
  id?: number;
  kode?: string;
  name: string;
  size: number;
  type: string;
  dataUrl: string;
  updatedAt: string;
}

export interface TaDocumentSettings {
  tanggalMulaiBimbingan: string;
  tanggalSelesaiBimbingan: string;
  tanggalMulaiPenyelesaian: string;
  tanggalSelesaiPenyelesaian: string;
  batasWaktuBimbingan: string;
  batasWaktuPenyelesaian: string;
  templateFormTa?: UploadedTemplateMeta;
  templateFormJurnal?: UploadedTemplateMeta;
  izinkanTaTanpaKpSelesai?: boolean;
}

export interface TaAnnouncement {
  id: string;
  title: string;
  body: string;
  at: string;
}

export interface TaNotification {
  id: string;
  target: 'staff' | 'mahasiswa' | 'prodi' | 'dosen';
  nim?: string;
  title: string;
  body: string;
  to?: string;
  at: string;
  read: boolean;
}

export interface TaGradeComponent {
  label: string;
  assessorName: string;
  weight: number;
  score: number;
  weightedScore: number;
}

export interface TaGradeRecord {
  score: number;
  gradeLetter: string;
  decision?: 'LULUS_TANPA_REVISI' | 'LULUS_DENGAN_REVISI' | 'TIDAK_LULUS' | string;
  decisionLabel?: string;
  approvalStatus?: string;
  gradedBy?: string;
  gradedAt?: string;
  note?: string;
  components?: TaGradeComponent[];
}

export interface StudentTA {
  pendaftaranId?: string;
  nim: string;
  name: string;
  email: string;
  phone: string;
  track: Track;
  regular: Regular;
  title: string;

  // ─── Pendaftaran ───
  regStatus: ReviewStatus;
  regData: Record<string, string>;
  regFiles: Record<string, UploadedFile>;
  regSubmittedAt: string;
  regNote?: string;
  proposedSupervisors: [string, string];
  proposedSupervisorNames?: [string, string];
  templateFile?: UploadedFile;
  formDoc?: TaFormDocData;

  // ─── Penetapan Dospem (oleh Prodi) ───
  prodiApprovalStatus?: ReviewStatus;
  prodiApprovedAt?: string;
  prodiApprovedBy?: string;
  prodiDraftSupervisors?: {
    mainId?: string;
    coId?: string;
    draftedBy?: string;
    draftedAt?: string;
  };
  mainSupervisor?: Lecturer;
  coSupervisor?: Lecturer;
  kartuBimbinganPeriod?: KartuBimbinganPeriod;

  // ─── Perpanjangan TA ───
  extStatus?: ReviewStatus;
  extData?: {
    extId?: string;
    alasan?: string;
    months?: number;
    kartuBimbingan?: string;
    frsSemesterDepan?: string;
    buktiPembayaran?: string;
    [key: string]: unknown;
  };
  extFiles?: Record<string, UploadedFile>;
  extSubmittedAt?: string;
  extNote?: string;

  // ─── Sidang ───
  defenseId?: string;
  defenseStatus?: ReviewStatus;
  defenseData?: Record<string, string>;
  defenseFiles?: Record<string, UploadedFile>;
  defenseSubmittedAt?: string;
  defenseNote?: string;
  examiners?: Lecturer[];
  schedule?: { date: string; time: string; endTime?: string; room: string };
  prodiDefenseDraft?: {
    examinerIds: string[];
    schedule: { date: string; time: string; room: string };
    nomorSurat?: string;
    draftedBy?: string;
    draftedAt?: string;
  };
  suratPermohonan?: {
    nomorSurat?: string;
    issuedAt?: string;
    prodiSignerName?: string;
    isDraft?: boolean;
    draftedBy?: string;
    draftedAt?: string;
    finalizedBy?: string;
    finalizedAt?: string;
  };

  // ─── Penyelesaian 2 Tahap ───
  c1Id?: string;
  c1Status?: ReviewStatus;
  c1Files?: Record<string, UploadedFile>;
  c1Note?: string;
  c1SubmittedAt?: string;

  c2Id?: string;
  c2Status?: ReviewStatus;
  c2Files?: Record<string, UploadedFile>;
  c2Note?: string;
  c2SubmittedAt?: string;

  // ─── Nilai TA ───
  grade?: TaGradeRecord;
  bapAssessments?: {
    penguji1?: {
      scores: Record<string, number>;
      finalScore: number;
      grade: string;
      decision: 'LULUS_TANPA_REVISI' | 'LULUS_DENGAN_REVISI' | 'TIDAK_LULUS';
      notes?: string;
      revisionDeadline?: string;
      submittedAt: string;
      lecturerName?: string;
    };
    penguji2?: {
      scores: Record<string, number>;
      finalScore: number;
      grade: string;
      decision: 'LULUS_TANPA_REVISI' | 'LULUS_DENGAN_REVISI' | 'TIDAK_LULUS';
      notes?: string;
      revisionDeadline?: string;
      submittedAt: string;
      lecturerName?: string;
    };
    pembimbing?: {
      scores: Record<string, number>;
      finalScore: number;
      grade: string;
      decision: 'LULUS_TANPA_REVISI' | 'LULUS_DENGAN_REVISI' | 'TIDAK_LULUS';
      notes?: string;
      revisionDeadline?: string;
      submittedAt: string;
      lecturerName?: string;
    };
  };
}

export interface StaffStats {
  pendingRegistration: number;
  pendingExtension: number;
  pendingDefense: number;
  scheduledDefense: number;
  pendingCompletion: number;
  completedTA: number;
}

export interface Snapshot {
  staff: { name: string; email: string };
  students: StudentTA[];
  lecturers: Lecturer[];
  stats: StaffStats;
  notifications: TaNotification[];
  documentSettings: TaDocumentSettings;
  announcements: TaAnnouncement[];
}

/* ───────────────────────── Daftar Dosen (Disamakan dengan KP/Prodi) ───────────────────────── */

const NIDN_BASE = 411038201;

export const TA_LECTURERS: Lecturer[] = DOSEN_QUOTAS.map((d, idx) => ({
  id: `d${idx + 1}`,
  name: d.name,
  nidn: String(NIDN_BASE + idx * 101).padStart(10, '0'),
  maxQuota: d.maxQuota,
}));

const byId = (id: string): Lecturer | undefined => TA_LECTURERS.find((l) => l.id === id);

/* ───────────────────────── Default Seed Data ───────────────────────── */

export const DEFAULT_TA_DOC_SETTINGS: TaDocumentSettings = {
  tanggalMulaiBimbingan: '2026-12-01',
  tanggalSelesaiBimbingan: '2027-05-30',
  tanggalMulaiPenyelesaian: '2027-06-01',
  tanggalSelesaiPenyelesaian: '2027-06-30',
  batasWaktuBimbingan: '2027-05-30',
  batasWaktuPenyelesaian: '2027-06-30',
};

export const DEFAULT_TA_ANNOUNCEMENTS: TaAnnouncement[] = [
  {
    id: 'ta-a1',
    title: 'Batas Akhir Pendaftaran Sidang Tugas Akhir',
    body: 'Mahasiswa yang telah menyelesaikan minimal 8x bimbingan dapat mendaftar sidang TA periode semester ganjil paling lambat 15 Desember 2026.',
    at: '2026-10-01',
  },
];

const SEED_STUDENTS: StudentTA[] = [
  {
    nim: '2210001',
    name: 'Budi Santoso',
    email: 'budi@student.widyatama.ac.id',
    phone: '081234567890',
    track: 'SKRIPSI',
    regular: 'A',
    title: 'Sistem Rekomendasi Wisata Berbasis Machine Learning',
    regStatus: 'PENDING',
    regData: {
      alamat: 'Jl. Dipatiukur No. 112, Bandung',
      tempatLahir: 'Bandung',
      tanggalLahir: '2003-05-12',
      semester: '7',
      ipk: '3.45',
      toefl: '500',
    },
    regFiles: {
      proposal: { name: 'proposal-budi.pdf', size: 2456789 },
      nilaiBimbingan: { name: 'nilai-bimbingan.pdf', size: 456789 },
      pembayaran: { name: 'bukti-bayar.pdf', size: 234567 },
      frs: { name: 'frs-semester.pdf', size: 189012 },
      toefl: { name: 'sertifikat-toefl.pdf', size: 345678 },
      formTA: { name: 'form-ta-skripsi.pdf', size: 234567 },
      lsp: { name: 'sertifikat-lsp.pdf', size: 234567 },
      pkm: { name: 'sertifikat-pkm.pdf', size: 234567 },
    },
    regSubmittedAt: '2026-10-01T08:30:00.000Z',
    proposedSupervisors: ['d1', 'd3'],
  },
  {
    nim: '2210002',
    name: 'Siti Nurhaliza',
    email: 'siti@student.widyatama.ac.id',
    phone: '081234567891',
    track: 'JURNAL',
    regular: 'B',
    title: 'Analisis Sentimen Media Sosial dengan Deep Learning',
    regStatus: 'APPROVED',
    prodiApprovalStatus: 'APPROVED',
    mainSupervisor: byId('d2'),
    coSupervisor: byId('d4'),
    regData: {
      alamat: 'Jl. Sukajadi No. 45, Bandung',
      tempatLahir: 'Cimahi',
      tanggalLahir: '2003-03-20',
      semester: '7',
      ipk: '3.72',
      toefl: '520',
    },
    regFiles: {
      proposal: { name: 'proposal-siti.pdf', size: 2456789 },
      formTA: { name: 'form-jurnal-mandiri.pdf', size: 234567 },
    },
    regSubmittedAt: '2026-09-28T10:15:00.000Z',
    proposedSupervisors: ['d2', 'd4'],
    extStatus: 'PENDING',
    extData: {
      alasan: 'Menambah validasi dataset dan revisi bab metodologi bersama pembimbing.',
      months: 2,
      kartuBimbingan: 'kartu-bimbingan-siti.pdf',
      frsSemesterDepan: 'frs-semester-8-siti.pdf',
      buktiPembayaran: 'bukti-bayar-siti.pdf',
    },
    extFiles: {
      kartuBimbingan: { name: 'kartu-bimbingan-siti.pdf', size: 312000 },
      frsSemesterDepan: { name: 'frs-semester-8-siti.pdf', size: 224000 },
      buktiPembayaran: { name: 'bukti-bayar-siti.pdf', size: 198000 },
    },
    extSubmittedAt: '2026-10-05T09:30:00.000Z',
  },
  {
    nim: '2210003',
    name: 'Andi Wijaya',
    email: 'andi@student.widyatama.ac.id',
    phone: '081234567892',
    track: 'SKRIPSI',
    regular: 'A',
    title: 'Pengembangan Aplikasi Mobile untuk Monitoring Kesehatan',
    regStatus: 'APPROVED',
    prodiApprovalStatus: 'APPROVED',
    regData: {
      alamat: 'Jl. Pasteur No. 20, Bandung',
      tempatLahir: 'Bandung',
      tanggalLahir: '2003-01-14',
      semester: '8',
      ipk: '3.55',
      toefl: '510',
    },
    regFiles: {
      proposal: { name: 'proposal-andi.pdf', size: 1987000 },
    },
    regSubmittedAt: '2026-09-25T14:00:00.000Z',
    proposedSupervisors: ['d1', 'd5'],
    mainSupervisor: byId('d1'),
    coSupervisor: byId('d5'),
    defenseStatus: 'PENDING',
    defenseData: {
      judul: 'Pengembangan Aplikasi Mobile untuk Monitoring Kesehatan',
      dospem: byId('d1')?.name || '-',
      ipk: '3.55',
      toefl: '510',
    },
    defenseFiles: {
      pasFoto: { name: 'foto-andi.jpg', size: 123456 },
      draf: { name: 'draf-laporan-andi.pdf', size: 5678901 },
      kartuBimbingan: { name: 'kartu-bimbingan-andi.pdf', size: 345678 },
    },
    defenseSubmittedAt: '2026-10-02T09:00:00.000Z',
  },
  {
    nim: '2210004',
    name: 'Dewi Lestari',
    email: 'dewi@student.widyatama.ac.id',
    phone: '081234567893',
    track: 'SKRIPSI',
    regular: 'A',
    title: 'Deteksi Anomali Jaringan Menggunakan Algoritma Random Forest',
    regStatus: 'APPROVED',
    prodiApprovalStatus: 'APPROVED',
    regData: {
      alamat: 'Jl. Setiabudi No. 100, Bandung',
      tempatLahir: 'Jakarta',
      tanggalLahir: '2002-11-08',
      semester: '8',
      ipk: '3.80',
      toefl: '530',
    },
    regFiles: {
      proposal: { name: 'proposal-dewi.pdf', size: 2150000 },
    },
    regSubmittedAt: '2026-09-20T11:30:00.000Z',
    proposedSupervisors: ['d3', 'd6'],
    mainSupervisor: byId('d3'),
    coSupervisor: byId('d6'),
    defenseStatus: 'APPROVED',
    defenseData: {
      judul: 'Deteksi Anomali Jaringan Menggunakan Algoritma Random Forest',
      dospem: byId('d3')?.name || '-',
      ipk: '3.80',
      toefl: '530',
    },
    defenseFiles: {
      draf: { name: 'draf-laporan-dewi.pdf', size: 4210000 },
    },
    defenseSubmittedAt: '2026-09-30T13:00:00.000Z',
    examiners: [],
  },
  {
    nim: '2210005',
    name: 'Rudi Hartono',
    email: 'rudi@student.widyatama.ac.id',
    phone: '081234567894',
    track: 'SKRIPSI',
    regular: 'A',
    title: 'Sistem Pakar Diagnosa Penyakit Menggunakan Certainty Factor',
    regStatus: 'APPROVED',
    prodiApprovalStatus: 'APPROVED',
    regData: {
      alamat: 'Jl. Buah Batu No. 50, Bandung',
      tempatLahir: 'Garut',
      tanggalLahir: '2002-08-19',
      semester: '8',
      ipk: '3.60',
      toefl: '495',
    },
    regFiles: {},
    regSubmittedAt: '2026-09-15T09:00:00.000Z',
    proposedSupervisors: ['d1', 'd4'],
    mainSupervisor: byId('d1'),
    coSupervisor: byId('d4'),
    defenseStatus: 'APPROVED',
    defenseData: {
      judul: 'Sistem Pakar Diagnosa Penyakit Menggunakan Certainty Factor',
      dospem: byId('d1')?.name || '-',
      ipk: '3.60',
      toefl: '495',
    },
    defenseFiles: {},
    defenseSubmittedAt: '2026-09-22T10:00:00.000Z',
    examiners: [TA_LECTURERS[2], TA_LECTURERS[4]],
    schedule: { date: '2026-12-20', time: '10:00', room: 'Ruang 3.1' },
    c1Status: 'PENDING',
    c1Files: {
      laporanFinal: { name: 'laporan-final-rudi.pdf', size: 4850000 },
      lembarPengesahan: { name: 'lembar-pengesahan-rudi.pdf', size: 420000 },
      beritaAcara: { name: 'berita-acara-rudi.pdf', size: 310000 },
    },
    c1SubmittedAt: '2026-10-08T14:20:00.000Z',
    grade: {
      score: 86.5,
      gradeLetter: 'A',
      decision: 'LULUS_TANPA_REVISI',
      gradedBy: TA_LECTURERS[2].name,
      gradedAt: '2026-10-06T16:00:00.000Z',
      note: 'Presentasi sangat baik dan implementasi sistem berjalan lengkap.',
    },
  },
];

/* ───────────────────────── Helper Storage Aman & Validasi ───────────────────────── */

type StorageWriteResult = { ok: true } | { ok: false; error: string };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isQuotaExceededError(err: unknown): boolean {
  if (typeof DOMException !== 'undefined' && err instanceof DOMException) {
    return (
      err.name === 'QuotaExceededError' ||
      err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      err.code === 22 ||
      err.code === 1014
    );
  }
  return err instanceof Error && /quota/i.test(err.message);
}

function safeReadStorage<T>(
  key: string,
  fallback: T,
  validator?: (value: unknown) => value is T,
): T {
  try {
    if (typeof window === 'undefined') return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    if (validator && !validator(parsed)) return fallback;
    return parsed as T;
  } catch {
    return fallback;
  }
}

function safeWriteStorage(key: string, value: unknown): StorageWriteResult {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return {
        ok: false,
        error: 'Penyimpanan browser (localStorage) tidak tersedia.',
      };
    }
    window.localStorage.setItem(key, JSON.stringify(value));
    return { ok: true };
  } catch (err) {
    if (isQuotaExceededError(err)) {
      return {
        ok: false,
        error:
          'Penyimpanan browser penuh (kuota localStorage terlampaui). Hapus template lama atau gunakan berkas yang lebih kecil.',
      };
    }
    return {
      ok: false,
      error:
        err instanceof Error && err.message
          ? `Gagal menyimpan data ke localStorage: ${err.message}`
          : 'Gagal menyimpan data ke localStorage.',
    };
  }
}

function safeRemoveStorage(key: string): StorageWriteResult {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return {
        ok: false,
        error: 'Penyimpanan browser (localStorage) tidak tersedia.',
      };
    }
    window.localStorage.removeItem(key);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error && err.message
          ? `Gagal menghapus data dari localStorage: ${err.message}`
          : 'Gagal menghapus data dari localStorage.',
    };
  }
}

const delay = (ms = 250) => new Promise<void>((r) => setTimeout(r, ms));
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const nowIso = () => new Date().toISOString();
const now = nowIso;

/* ───────────────────────── Notifikasi Lintas Peran TA ───────────────────────── */

export function loadTaNotifications(): TaNotification[] {
  const list = safeReadStorage<TaNotification[]>(
    TA_NOTIFICATIONS_STORAGE_KEY,
    [],
    (v): v is TaNotification[] => Array.isArray(v),
  );
  return list;
}

export function saveTaNotifications(list: TaNotification[]): void {
  safeWriteStorage(TA_NOTIFICATIONS_STORAGE_KEY, list);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(TA_NOTIFICATIONS_UPDATED_EVENT));
  }
}

export function pushTaNotification(
  item: Omit<TaNotification, 'id' | 'at' | 'read'>,
): TaNotification {
  const list = loadTaNotifications();
  const next: TaNotification = {
    ...item,
    id: `ta-notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    at: nowIso(),
    read: false,
  };
  saveTaNotifications([next, ...list]);
  return next;
}

export function markTaNotificationsRead(
  target: TaNotification['target'],
  nim?: string,
): void {
  const list = loadTaNotifications();
  let changed = false;
  const next = list.map((n) => {
    const matchTarget = n.target === target;
    const matchNim = target !== 'mahasiswa' || !nim || !n.nim || n.nim === nim;
    if (matchTarget && matchNim && !n.read) {
      changed = true;
      return { ...n, read: true };
    }
    return n;
  });
  if (changed) saveTaNotifications(next);
}

export function markTaNotificationReadById(id: string): void {
  const list = loadTaNotifications();
  let changed = false;
  const next = list.map((n) => {
    if (n.id === id && !n.read) {
      changed = true;
      return { ...n, read: true };
    }
    return n;
  });
  if (changed) saveTaNotifications(next);
}

/* ───────────────────────── Storage Students TA ───────────────────────── */

export function loadTaStaffStudents(): StudentTA[] {
  const stored = safeReadStorage<StudentTA[]>(
    TA_STUDENTS_STORAGE_KEY,
    [],
    (v): v is StudentTA[] => Array.isArray(v),
  );
  if (stored.length > 0) return stored;
  const seeded = clone(SEED_STUDENTS);
  safeWriteStorage(TA_STUDENTS_STORAGE_KEY, seeded);
  return seeded;
}

export function saveTaStaffStudents(students: StudentTA[]): void {
  safeWriteStorage(TA_STUDENTS_STORAGE_KEY, students);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(TA_STUDENTS_UPDATED_EVENT));
  }
}

function getMergedStudents(): StudentTA[] {
  const list = loadTaStaffStudents();
  const storedMap = loadTaRegistrationsFromStorage();

  for (const record of Object.values(storedMap)) {
    const reg = record.registration;
    const mapped: StudentTA = {
      nim: record.nim,
      name: record.name,
      email: reg.email,
      phone: reg.phone,
      track: reg.track,
      regular: reg.regular,
      title: reg.title,
      regStatus: reg.status,
      regData: {
        alamat: reg.address,
        tempatLahir: reg.birthPlace,
        tanggalLahir: reg.birthDate,
        semester: reg.semester || '7',
        ipk: reg.gpa,
        toefl: reg.toeflScore,
      },
      regFiles: reg.files,
      regSubmittedAt: reg.submittedAt,
      regNote: reg.staffNote,
      proposedSupervisors: reg.proposedSupervisors,
      templateFile: reg.templateFile,
      mainSupervisor: reg.mainSupervisor,
      coSupervisor: reg.coSupervisor,
      prodiApprovalStatus: reg.mainSupervisor ? 'APPROVED' : 'PENDING',
      formDoc:
        reg.formDoc ||
        buildTaFormDocFromRegistration({ name: record.name, npm: record.nim }, reg),
    };

    const existingIdx = list.findIndex((s) => s.nim === record.nim);
    if (existingIdx < 0) {
      list.unshift(mapped);
    }
  }

  return list.map((s) => ({
    ...s,
    formDoc: buildTaFormDocForStudent(s, TA_LECTURERS),
  }));
}

function updateStudentByNim(
  nim: string,
  updater: (student: StudentTA) => StudentTA,
): StudentTA | null {
  const list = getMergedStudents();
  const idx = list.findIndex((s) => s.nim === nim);
  if (idx < 0) return null;
  const updated = updater(list[idx]);
  list[idx] = updated;
  saveTaStaffStudents(list);
  return updated;
}

function syncStoredRegistrationPatch(
  nim: string,
  updater: (reg: import('../mahasiswa/api').Registration) => import('../mahasiswa/api').Registration,
): void {
  const storedMap = loadTaRegistrationsFromStorage();
  const existing = storedMap[nim];
  if (!existing) return;
  const updatedReg = updater(existing.registration);
  updatedReg.formDoc = buildTaFormDocFromRegistration(
    { name: existing.name, npm: existing.nim },
    updatedReg,
  );
  saveTaRegistrationToStorage(nim, {
    ...existing,
    registration: updatedReg,
  });
}

/* ───────────────────────── Document Settings & Announcements ───────────────────────── */

function isUploadedTemplateMeta(value: unknown): value is UploadedTemplateMeta {
  if (!isPlainObject(value)) return false;
  return (
    isNonEmptyString(value.name) &&
    typeof value.size === 'number' &&
    typeof value.dataUrl === 'string' &&
    typeof value.updatedAt === 'string'
  );
}

function normalizeTaDocumentSettings(raw: unknown): TaDocumentSettings {
  if (!isPlainObject(raw)) return { ...DEFAULT_TA_DOC_SETTINGS };
  const tanggalMulaiBimbingan = isNonEmptyString(raw.tanggalMulaiBimbingan)
    ? raw.tanggalMulaiBimbingan
    : DEFAULT_TA_DOC_SETTINGS.tanggalMulaiBimbingan;
  const tanggalSelesaiBimbingan = isNonEmptyString(raw.tanggalSelesaiBimbingan)
    ? raw.tanggalSelesaiBimbingan
    : isNonEmptyString(raw.batasWaktuBimbingan)
    ? raw.batasWaktuBimbingan
    : DEFAULT_TA_DOC_SETTINGS.tanggalSelesaiBimbingan;
  const tanggalMulaiPenyelesaian = isNonEmptyString(raw.tanggalMulaiPenyelesaian)
    ? raw.tanggalMulaiPenyelesaian
    : DEFAULT_TA_DOC_SETTINGS.tanggalMulaiPenyelesaian;
  const tanggalSelesaiPenyelesaian = isNonEmptyString(raw.tanggalSelesaiPenyelesaian)
    ? raw.tanggalSelesaiPenyelesaian
    : isNonEmptyString(raw.batasWaktuPenyelesaian)
    ? raw.batasWaktuPenyelesaian
    : DEFAULT_TA_DOC_SETTINGS.tanggalSelesaiPenyelesaian;

  return {
    tanggalMulaiBimbingan,
    tanggalSelesaiBimbingan,
    tanggalMulaiPenyelesaian,
    tanggalSelesaiPenyelesaian,
    batasWaktuBimbingan: tanggalSelesaiBimbingan,
    batasWaktuPenyelesaian: tanggalSelesaiPenyelesaian,
    templateFormTa: isUploadedTemplateMeta(raw.templateFormTa)
      ? raw.templateFormTa
      : undefined,
    templateFormJurnal: isUploadedTemplateMeta(raw.templateFormJurnal)
      ? raw.templateFormJurnal
      : undefined,
    izinkanTaTanpaKpSelesai: Boolean(raw.izinkanTaTanpaKpSelesai),
  };
}

export function isTaActivationAllowedForStudent(nim?: string): {
  allowed: boolean;
  kpCompleted: boolean;
  allowOverride: boolean;
} {
  const settings = getTaDocumentSettings();
  const allowOverride = Boolean(settings.izinkanTaTanpaKpSelesai);
  const kpList = loadKpStudents();
  const kpStudent = nim ? kpList.find((s) => s.nim === nim) : undefined;
  const kpCompleted =
    Boolean(kpStudent) &&
    (kpStudent?.regStatus === 'COMPLETED' || kpStudent?.c2Status === 'COMPLETED');
  return {
    allowed: allowOverride || kpCompleted || !kpStudent,
    kpCompleted,
    allowOverride,
  };
}

export function getTaDocumentSettings(): TaDocumentSettings {
  const raw = safeReadStorage<unknown>(
    TA_DOC_SETTINGS_STORAGE_KEY,
    DEFAULT_TA_DOC_SETTINGS,
  );
  return normalizeTaDocumentSettings(raw);
}

export function saveTaDocumentSettings(next: TaDocumentSettings): TaDocumentSettings {
  const normalized = normalizeTaDocumentSettings(next);
  const writeResult = safeWriteStorage(TA_DOC_SETTINGS_STORAGE_KEY, normalized);
  if (!writeResult.ok) {
    throw new Error(writeResult.error);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(TA_DOC_SETTINGS_UPDATED_EVENT));
  }
  return normalized;
}

export function resetTaDocumentSettings(): TaDocumentSettings {
  const removeResult = safeRemoveStorage(TA_DOC_SETTINGS_STORAGE_KEY);
  if (!removeResult.ok) {
    throw new Error(removeResult.error);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(TA_DOC_SETTINGS_UPDATED_EVENT));
  }
  return { ...DEFAULT_TA_DOC_SETTINGS };
}

export function getTaAnnouncements(): TaAnnouncement[] {
  const list = safeReadStorage<TaAnnouncement[]>(
    TA_ANNOUNCEMENTS_STORAGE_KEY,
    DEFAULT_TA_ANNOUNCEMENTS,
    (v): v is TaAnnouncement[] => Array.isArray(v),
  );
  return list.length > 0 ? list : clone(DEFAULT_TA_ANNOUNCEMENTS);
}

function saveTaAnnouncements(list: TaAnnouncement[]): TaAnnouncement[] {
  const writeResult = safeWriteStorage(TA_ANNOUNCEMENTS_STORAGE_KEY, list);
  if (!writeResult.ok) {
    throw new Error(writeResult.error);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(TA_ANNOUNCEMENTS_UPDATED_EVENT));
  }
  return list;
}

/* ───────────────────────── Helpers Format & Validasi ───────────────────────── */

export function isValidDateRange(startIso: string, endIso: string): boolean {
  if (!startIso || !endIso) return false;
  return startIso <= endIso;
}

export function formatTanggalIndo(iso?: string): string {
  if (!iso) return '-';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export function formatRentangTanggalIndo(startIso?: string, endIso?: string): string {
  if (!startIso && !endIso) return '-';
  if (startIso && endIso) {
    return `${formatTanggalIndo(startIso)} s.d. ${formatTanggalIndo(endIso)}`;
  }
  return formatTanggalIndo(startIso || endIso);
}

export function isWordTemplateFile(file: File): boolean {
  return /\.(docx?)$/i.test(file.name.trim());
}

export function readFileAsTemplateMeta(file: File): Promise<UploadedTemplateMeta> {
  return new Promise((resolve, reject) => {
    if (!isWordTemplateFile(file)) {
      reject(new Error('Format template harus berupa dokumen Word (.doc atau .docx).'));
      return;
    }
    if (file.size > MAX_WORD_TEMPLATE_MB * 1024 * 1024) {
      reject(new Error(`Ukuran template maksimal ${MAX_WORD_TEMPLATE_MB} MB.`));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      resolve({
        name: file.name,
        size: file.size,
        type:
          file.type ||
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        dataUrl: String(reader.result || ''),
        updatedAt: nowIso(),
      });
    };
    reader.onerror = () => reject(new Error('Gagal membaca file template.'));
    reader.readAsDataURL(file);
  });
}

/* ───────────────────────── Tahapan Penyelesaian, Nilai, Form, & Kartu ───────────────────────── */

export function getTaCompletionStage(student: StudentTA): TaCompletionStage {
  const c1 = student.c1Status || 'NONE';
  const c2 = student.c2Status || 'NONE';

  if (c2 === 'APPROVED' || c2 === 'COMPLETED') return 'COMPLETED';
  if (c2 === 'PENDING' || c2 === 'IN_REVIEW') return 'STAGE_2_PENDING';
  if (c2 === 'REJECTED') return 'STAGE_2_REJECTED';

  if (c1 === 'APPROVED' || c1 === 'COMPLETED') return 'WAITING_STAGE_2';
  if (c1 === 'PENDING' || c1 === 'IN_REVIEW') return 'STAGE_1_PENDING';
  if (c1 === 'REJECTED') return 'STAGE_1_REJECTED';

  return 'NONE';
}

export function resolveTaGradeDocument(student: StudentTA): TaGradeDocData | null {
  if (!student.grade) return null;
  const rawDecision = String(student.grade.decision || '').toUpperCase();
  const decision: TaGradeDocData['decision'] =
    rawDecision === 'LULUS_TANPA_REVISI' ||
    rawDecision === 'LULUS_DENGAN_REVISI' ||
    rawDecision === 'TIDAK_LULUS'
      ? rawDecision
      : undefined;
  return {
    nim: student.nim,
    nama: student.name,
    judul: student.title,
    track: student.track,
    pembimbingUtama: student.mainSupervisor?.name,
    coPembimbing: student.coSupervisor?.name,
    penguji1: student.examiners?.[0]?.name,
    penguji2: student.examiners?.[1]?.name,
    score: student.grade.score,
    gradeLetter: student.grade.gradeLetter,
    decision,
    note: student.grade.note,
    gradedBy: student.grade.gradedBy,
    gradedAt: student.grade.gradedAt,
  };
}

export function buildTaFormDocForStudent(
  student: StudentTA,
  lecturers: Lecturer[] = TA_LECTURERS,
): TaFormDocData {
  const findLecturerName = (idOrName?: string) => {
    if (!idOrName) return '-';
    return lecturers.find((l) => l.id === idOrName)?.name || idOrName;
  };

  const isProdiApproved =
    student.prodiApprovalStatus === 'APPROVED' && Boolean(student.mainSupervisor);
  const tanggalPersetujuan =
    isProdiApproved && student.prodiApprovedAt
      ? new Date(student.prodiApprovedAt).toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : isProdiApproved
      ? new Date(student.regSubmittedAt || Date.now()).toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : undefined;

  const pembimbingUtama = isProdiApproved ? student.mainSupervisor?.name : undefined;
  const coPembimbing = isProdiApproved ? student.coSupervisor?.name : undefined;
  const ketuaProdiNama = isProdiApproved
    ? student.prodiApprovedBy ||
      student.formDoc?.ketuaProdiNama ||
      'Ketua Program Studi Teknik Informatika'
    : undefined;

  if (student.formDoc) {
    return {
      ...student.formDoc,
      pembimbingUtama,
      coPembimbing,
      tanggalPersetujuan: isProdiApproved
        ? tanggalPersetujuan || student.formDoc.tanggalPersetujuan
        : undefined,
      ketuaProdiNama,
    };
  }

  const birthDateRaw = student.regData.tanggalLahir || '';
  const parsedBirthDate = birthDateRaw ? new Date(birthDateRaw) : null;
  const birthDateFormatted =
    parsedBirthDate && !Number.isNaN(parsedBirthDate.getTime())
      ? parsedBirthDate.toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : '12 Mei 2003';
  const ttl = [student.regData.tempatLahir || 'Bandung', birthDateFormatted]
    .filter(Boolean)
    .join(', ');
  const tanggalPengajuan = new Date(student.regSubmittedAt || Date.now()).toLocaleDateString(
    'id-ID',
    { day: 'numeric', month: 'long', year: 'numeric' },
  );

  return {
    track: student.track,
    regular: student.regular,
    nama: student.name,
    ttl: ttl || '-',
    npm: student.nim,
    semester: student.regData.semester || '7',
    alamat: student.regData.alamat || '-',
    telp: student.phone || '-',
    email: student.email || '-',
    judul: student.title || '-',
    usulan1: findLecturerName(student.proposedSupervisors[0]),
    usulan2: findLecturerName(student.proposedSupervisors[1]),
    pembimbingUtama,
    coPembimbing,
    tanggalPersetujuan,
    ketuaProdiNama,
    tanggalPengajuan,
  };
}

export function buildTaKartuBimbinganData(
  student: StudentTA,
  periodDisplay?: string,
  documentSettings?: TaDocumentSettings,
): TaKartuBimbinganData {
  const resolvedPeriod =
    periodDisplay ||
    (student.kartuBimbinganPeriod
      ? formatRentangTanggalIndo(
          student.kartuBimbinganPeriod.tanggalMulai,
          student.kartuBimbinganPeriod.tanggalSelesai,
        )
      : documentSettings
      ? formatRentangTanggalIndo(
          documentSettings.tanggalMulaiBimbingan,
          documentSettings.tanggalSelesaiBimbingan,
        )
      : formatRentangTanggalIndo(
          DEFAULT_TA_DOC_SETTINGS.tanggalMulaiBimbingan,
          DEFAULT_TA_DOC_SETTINGS.tanggalSelesaiBimbingan,
        ));

  return {
    nim: student.nim,
    nama: student.name,
    alamat: student.regData?.alamat || '-',
    telp: student.phone || '-',
    email: student.email || '-',
    topik: student.title || '-',
    pembimbingUtama: undefined,
    coPembimbing: undefined,
    nid: undefined,
    batasWaktuDisplay: resolvedPeriod,
    entries: [],
  };
}

export function getTaSupervisorLoad(
  students: StudentTA[],
  lecturerId: string,
  excludeNim?: string,
): number {
  return students.filter(
    (s) =>
      s.nim !== excludeNim &&
      (s.mainSupervisor?.id === lecturerId || s.coSupervisor?.id === lecturerId),
  ).length;
}

export function getTaLecturerQuotas(
  students: StudentTA[],
  lecturers: Lecturer[] = TA_LECTURERS,
  excludeNim?: string,
): Array<{ lecturer: Lecturer; used: number; maxQuota: number; isFull: boolean }> {
  return lecturers.map((lecturer) => {
    const used = getTaSupervisorLoad(students, lecturer.id, excludeNim);
    const maxQuota = lecturer.maxQuota ?? MAX_TA_SUPERVISOR_QUOTA;
    return {
      lecturer,
      used,
      maxQuota,
      isFull: used >= maxQuota,
    };
  });
}

export function getTaExaminerLoad(
  students: StudentTA[],
  lecturerId: string,
  excludeNim?: string,
): number {
  return students.filter(
    (s) =>
      s.nim !== excludeNim &&
      Boolean(s.schedule) &&
      (s.examiners ?? []).some((e) => e.id === lecturerId),
  ).length;
}

export function getTaLecturerWorkloads(
  students: StudentTA[],
  lecturers: Lecturer[] = TA_LECTURERS,
  excludeNim?: string,
): Array<{
  lecturer: Lecturer;
  adviseeCount: number;
  maxQuota: number;
  isFull: boolean;
  examinerCount: number;
}> {
  return lecturers.map((lecturer) => {
    const adviseeCount = getTaSupervisorLoad(students, lecturer.id, excludeNim);
    const maxQuota = lecturer.maxQuota ?? MAX_TA_SUPERVISOR_QUOTA;
    const examinerCount = getTaExaminerLoad(students, lecturer.id, excludeNim);
    return {
      lecturer,
      adviseeCount,
      maxQuota,
      isFull: adviseeCount >= maxQuota,
      examinerCount,
    };
  });
}

function parseTimeToMinutes(time?: string): number | null {
  if (!time) return null;
  const match = time.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

export function isTimeSlotConflict(
  timeA?: string,
  timeB?: string,
  windowMinutes = 90,
): boolean {
  const minA = parseTimeToMinutes(timeA);
  const minB = parseTimeToMinutes(timeB);
  if (minA === null || minB === null) return false;
  return Math.abs(minA - minB) < windowMinutes;
}

/**
 * Mengembalikan Map<lecturerId, alasanBentrok> untuk semua dosen yang sudah
 * terjadwal menguji atau membimbing sidang mahasiswa lain pada tanggal & jam bentrok.
 */
export function findDefenseScheduleConflicts(
  students: StudentTA[],
  targetNim: string,
  date?: string,
  time?: string,
): Map<string, string> {
  const conflicts = new Map<string, string>();
  const cleanDate = date?.trim();
  const cleanTime = time?.trim();
  if (!cleanDate || !cleanTime) return conflicts;

  for (const s of students) {
    if (s.nim === targetNim || !s.schedule?.date || !s.schedule?.time) continue;
    if (s.schedule.date !== cleanDate) continue;
    if (!isTimeSlotConflict(s.schedule.time, cleanTime)) continue;

    const reason = `Bentrok sidang ${s.name} (${s.schedule.time} WIB • ${s.schedule.room})`;
    const busyIds = [
      s.mainSupervisor?.id,
      s.coSupervisor?.id,
      ...(s.examiners ?? []).map((e) => e.id),
    ].filter((id): id is string => Boolean(id));

    for (const id of busyIds) {
      if (!conflicts.has(id)) {
        conflicts.set(id, reason);
      }
    }
  }
  return conflicts;
}

export function findRoomScheduleConflict(
  students: StudentTA[],
  targetNim: string,
  date?: string,
  time?: string,
  room?: string,
): string | null {
  const cleanDate = date?.trim();
  const cleanTime = time?.trim();
  const cleanRoom = room?.trim().toLowerCase();
  if (!cleanDate || !cleanTime || !cleanRoom) return null;

  for (const s of students) {
    if (s.nim === targetNim || !s.schedule?.date || !s.schedule?.time || !s.schedule?.room) continue;
    if (s.schedule.date !== cleanDate) continue;
    if (s.schedule.room.trim().toLowerCase() !== cleanRoom) continue;
    if (!isTimeSlotConflict(s.schedule.time, cleanTime)) continue;
    return `Ruangan ${s.schedule.room} sudah digunakan untuk sidang ${s.name} (${s.schedule.time} WIB)`;
  }
  return null;
}

function computeStats(students: StudentTA[]): StaffStats {
  return {
    pendingRegistration: students.filter(
      (s) => s.regStatus === 'PENDING' || s.regStatus === 'IN_REVIEW',
    ).length,
    pendingExtension: students.filter(
      (s) => s.extStatus === 'PENDING' || s.extStatus === 'IN_REVIEW',
    ).length,
    pendingDefense: students.filter(
      (s) => s.defenseStatus === 'PENDING' || s.defenseStatus === 'IN_REVIEW',
    ).length,
    scheduledDefense: students.filter(
      (s) => s.defenseStatus === 'APPROVED' && Boolean(s.schedule),
    ).length,
    pendingCompletion: students.filter((s) => {
      const stage = getTaCompletionStage(s);
      return stage === 'STAGE_1_PENDING' || stage === 'STAGE_2_PENDING';
    }).length,
    completedTA: students.filter((s) => getTaCompletionStage(s) === 'COMPLETED').length,
  };
}

/* ───────────────────────── API Staff TA ───────────────────────── */

const TA_STAFF_SNAPSHOT_TTL_MS = 10_000;
let taStaffSnapshotCache: { token: string; data: Snapshot; fetchedAt: number } | null = null;
let taStaffSnapshotInFlight: { token: string; promise: Promise<Snapshot> } | null = null;

function invalidateTaStaffSnapshotCache(): void {
  taStaffSnapshotCache = null;
  taStaffSnapshotInFlight = null;
  invalidateHttpCache('/ta/staff/snapshot');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(TA_STUDENTS_UPDATED_EVENT));
  }
}

async function resolveTaPendaftaranIdByNim(
  nim: string,
  pendaftaranId?: string,
): Promise<string> {
  if (pendaftaranId) return pendaftaranId;
  const cached = taStaffApi.getCachedSnapshot();
  const fromCache = cached?.students.find((s) => s.nim === nim)?.pendaftaranId;
  if (fromCache) return fromCache;
  const fresh = await taStaffApi.getSnapshot({ force: true });
  const fromFresh = fresh.students.find((s) => s.nim === nim)?.pendaftaranId;
  if (!fromFresh) {
    throw new Error(`ID pendaftaran TA untuk NIM ${nim} tidak ditemukan.`);
  }
  return fromFresh;
}

async function fetchAuthedBlobUrl(path: string, fallbackMsg: string): Promise<string> {
  const token = getAuthToken();
  const res = await fetch(`${API}${path}`, {
    headers: {
      Accept: 'application/pdf,image/jpeg,image/png,application/octet-stream,*/*',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) {
    let msg = `${fallbackMsg} (${res.status})`;
    try {
      const json = (await res.json()) as { message?: string };
      if (json?.message) msg = json.message;
    } catch {
      // Abaikan jika respons bukan JSON
    }
    throw new Error(msg);
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

async function resolveTaSidangStudentByNim(
  nim: string,
  defenseId?: string,
): Promise<{ student?: StudentTA; defenseId: string }> {
  const cached = taStaffApi.getCachedSnapshot();
  const fromCache = cached?.students.find((s) => s.nim === nim);
  if (defenseId) {
    return { student: fromCache, defenseId };
  }
  if (fromCache?.defenseId) {
    return { student: fromCache, defenseId: fromCache.defenseId };
  }
  const fresh = await taStaffApi.getSnapshot({ force: true });
  const fromFresh = fresh.students.find((s) => s.nim === nim);
  if (!fromFresh?.defenseId) {
    throw new Error(`ID pengajuan sidang TA untuk NIM ${nim} tidak ditemukan.`);
  }
  return { student: fromFresh, defenseId: fromFresh.defenseId };
}

function addMinutesToTime(hhmm: string, minutesToAdd: number): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return '23:59';
  const total = Math.min(23 * 60 + 59, h * 60 + m + minutesToAdd);
  const outH = String(Math.floor(total / 60)).padStart(2, '0');
  const outM = String(total % 60).padStart(2, '0');
  return `${outH}:${outM}`;
}

async function resolveTaExtensionIdByNim(
  nim: string,
  extId?: string,
): Promise<string> {
  if (extId) return extId;
  const cached = taStaffApi.getCachedSnapshot();
  const fromCache = cached?.students.find((s) => s.nim === nim)?.extData?.extId;
  if (fromCache) return fromCache;
  const fresh = await taStaffApi.getSnapshot({ force: true });
  const fromFresh = fresh.students.find((s) => s.nim === nim)?.extData?.extId;
  if (!fromFresh) {
    throw new Error(`ID pengajuan perpanjangan TA untuk NIM ${nim} tidak ditemukan.`);
  }
  return fromFresh;
}

async function resolveTaCompletionIdByNim(
  nim: string,
  stage: 1 | 2,
  completionId?: string,
): Promise<string> {
  if (completionId) return completionId;
  const cached = taStaffApi.getCachedSnapshot();
  const fromCache = cached?.students.find((s) => s.nim === nim);
  const cachedId = stage === 1 ? fromCache?.c1Id : fromCache?.c2Id;
  if (cachedId) return cachedId;
  const fresh = await taStaffApi.getSnapshot({ force: true });
  const fromFresh = fresh.students.find((s) => s.nim === nim);
  const freshId = stage === 1 ? fromFresh?.c1Id : fromFresh?.c2Id;
  if (!freshId) {
    throw new Error(`ID penyelesaian TA Tahap ${stage} untuk NIM ${nim} tidak ditemukan.`);
  }
  return freshId;
}

export const taStaffApi = {
  getCachedSnapshot(): Snapshot | null {
    const token = getAuthToken() ?? 'anon';
    if (!taStaffSnapshotCache || taStaffSnapshotCache.token !== token) {
      return null;
    }
    return taStaffSnapshotCache.data;
  },

  invalidateSnapshot(): void {
    invalidateTaStaffSnapshotCache();
  },

  async fetchDocumentBlobUrl(docId: string | number): Promise<string> {
    return fetchAuthedBlobUrl(`/kp/dokumen/${docId}/download`, 'Gagal mengunduh dokumen');
  },

  async fetchFormTaPdfUrl(pendaftaranId: string | number): Promise<string> {
    return fetchAuthedBlobUrl(
      `/ta/staff/pendaftaran/${pendaftaranId}/formulir/pdf`,
      'Gagal mengunduh formulir TA',
    );
  },

  async fetchPenilaianPdfUrl(sidangId: string | number): Promise<string> {
    return fetchAuthedBlobUrl(
      `/ta/staff/penilaian-sidang/${sidangId}/pdf`,
      'Gagal mengunduh formulir penilaian TA',
    );
  },

  async getSnapshot(opts?: { force?: boolean }): Promise<Snapshot> {
    const token = getAuthToken() ?? 'anon';
    const force = Boolean(opts?.force);

    if (
      !force &&
      taStaffSnapshotCache &&
      taStaffSnapshotCache.token === token &&
      Date.now() - taStaffSnapshotCache.fetchedAt < TA_STAFF_SNAPSHOT_TTL_MS
    ) {
      return taStaffSnapshotCache.data;
    }

    if (!force && taStaffSnapshotInFlight && taStaffSnapshotInFlight.token === token) {
      return taStaffSnapshotInFlight.promise;
    }

    const promise = (async () => {
      const res = await http<{ success: boolean; data: Snapshot }>('/ta/staff/snapshot', {
        cache: force ? 'no-store' : undefined,
      });
      const payload = res.data;
      const normalized: Snapshot = {
        staff: payload.staff || { name: 'Staff', email: '' },
        students: Array.isArray(payload.students) ? payload.students : [],
        lecturers: Array.isArray(payload.lecturers) ? payload.lecturers : [],
        stats: payload.stats || {
          pendingRegistration: 0,
          pendingDefense: 0,
          pendingExtension: 0,
          pendingCompletion: 0,
          completedTA: 0,
        },
        notifications: Array.isArray(payload.notifications) ? payload.notifications : [],
        documentSettings: payload.documentSettings || {
          tanggalMulaiBimbingan: '',
          tanggalSelesaiBimbingan: '',
          tanggalMulaiPenyelesaian: '',
          tanggalSelesaiPenyelesaian: '',
          batasWaktuBimbingan: '',
          batasWaktuPenyelesaian: '',
        },
        announcements: Array.isArray(payload.announcements) ? payload.announcements : [],
      };
      taStaffSnapshotCache = { token, data: normalized, fetchedAt: Date.now() };
      return normalized;
    })();

    taStaffSnapshotInFlight = { token, promise };
    try {
      return await promise;
    } finally {
      if (taStaffSnapshotInFlight?.promise === promise) {
        taStaffSnapshotInFlight = null;
      }
    }
  },

  /* ─── Verifikasi Pendaftaran ─── */
  async approveRegistration(nim: string, pendaftaranId?: string): Promise<void> {
    const id = await resolveTaPendaftaranIdByNim(nim, pendaftaranId);
    await http(`/ta/staff/pendaftaran/${id}/approve`, {
      method: 'PATCH',
    });
    taStaffApi.invalidateSnapshot();
  },

  async rejectRegistration(nim: string, note: string, pendaftaranId?: string): Promise<void> {
    const id = await resolveTaPendaftaranIdByNim(nim, pendaftaranId);
    const cleanNote = note.trim() || 'Berkas pendaftaran perlu diperbaiki.';
    await http(`/ta/staff/pendaftaran/${id}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ catatan: cleanNote }),
    });
    taStaffApi.invalidateSnapshot();
  },

  async saveSupervisorDraftByProdi(
    nim: string,
    mainId: string,
    coId: string | undefined,
    draftedBy = 'Sekprodi',
  ): Promise<void> {
    await delay(200);
    const main = TA_LECTURERS.find((l) => l.id === mainId || l.name === mainId);
    if (!main) throw new Error('Pilih Dosen Pembimbing Utama terlebih dahulu.');
    const co = coId ? TA_LECTURERS.find((l) => l.id === coId || l.name === coId) : undefined;
    if (co && co.id === main.id) {
      throw new Error('Co-Pembimbing harus berbeda dengan Pembimbing Utama.');
    }

    const students = getMergedStudents();
    const quotas = getTaLecturerQuotas(students, TA_LECTURERS, nim);
    const mainQuota = quotas.find((q) => q.lecturer.id === main.id);
    if (mainQuota?.isFull) {
      throw new Error(`Kuota ${main.name} sudah penuh (${mainQuota.used}/${mainQuota.maxQuota}).`);
    }

    updateStudentByNim(nim, (s) => ({
      ...s,
      prodiDraftSupervisors: {
        mainId: main.id,
        coId: co?.id,
        draftedBy,
        draftedAt: nowIso(),
      },
    }));
  },

  async assignSupervisorsByProdi(
    nim: string,
    mainId: string,
    coId?: string,
    approverName = 'Kaprodi/Sekprodi',
    actorRole: 'kaprodi' | 'sekprodi' | 'staff' = 'kaprodi',
  ): Promise<void> {
    await delay(250);
    if (actorRole === 'sekprodi') {
      throw new Error('Penetapan final pembimbing membutuhkan otorisasi Kaprodi.');
    }
    const main = TA_LECTURERS.find((l) => l.id === mainId || l.name === mainId);
    if (!main) throw new Error('Pilih Dosen Pembimbing Utama terlebih dahulu.');
    const co = coId ? TA_LECTURERS.find((l) => l.id === coId || l.name === coId) : undefined;
    if (co && co.id === main.id) {
      throw new Error('Co-Pembimbing harus berbeda dengan Pembimbing Utama.');
    }

    const students = getMergedStudents();
    const quotas = getTaLecturerQuotas(students, TA_LECTURERS, nim);
    const mainQuota = quotas.find((q) => q.lecturer.id === main.id);
    if (mainQuota?.isFull) {
      throw new Error(`Kuota ${main.name} sudah penuh (${mainQuota.used}/${mainQuota.maxQuota}).`);
    }

    const approvedAt = now();
    const updated = updateStudentByNim(nim, (s) => {
      const next: StudentTA = {
        ...s,
        mainSupervisor: main,
        coSupervisor: co,
        prodiApprovalStatus: 'APPROVED',
        prodiApprovedAt: approvedAt,
        prodiApprovedBy: approverName,
        prodiDraftSupervisors: undefined,
        regStatus: 'APPROVED',
      };
      return {
        ...next,
        formDoc: buildTaFormDocForStudent(next, TA_LECTURERS),
      };
    });

    syncStoredRegistrationPatch(nim, (reg) => ({
      ...reg,
      mainSupervisor: main,
      coSupervisor: co,
      prodiApprovedAt: approvedAt,
      prodiApprovedBy: approverName,
      status: 'APPROVED',
    }));

    if (updated) {
      pushTaNotification({
        target: 'mahasiswa',
        nim,
        title: 'Pembimbing TA Ditetapkan',
        body: `Pembimbing Utama (${main.name}${co ? `, Co: ${co.name}` : ''}) telah ditetapkan oleh ${approverName}.`,
        to: '/app/ta/status-pendaftaran',
      });
      pushTaNotification({
        target: 'staff',
        nim,
        title: 'Plotting Pembimbing TA Selesai',
        body: `Pembimbing TA ${updated.name} (${nim}) sudah ditetapkan (${main.name}). Kartu Bimbingan TA kini dapat diterbitkan.`,
        to: '/app/ta/verifikasi',
      });
    }
  },

  async saveKartuBimbinganPeriod(
    nim: string,
    tanggalMulai: string,
    tanggalSelesai: string,
  ): Promise<KartuBimbinganPeriod> {
    await delay();
    if (!isValidDateRange(tanggalMulai, tanggalSelesai)) {
      throw new Error('Tanggal mulai bimbingan tidak boleh lebih besar dari tanggal selesai.');
    }
    const period: KartuBimbinganPeriod = {
      tanggalMulai,
      tanggalSelesai,
      updatedAt: nowIso(),
    };
    updateStudentByNim(nim, (s) => ({
      ...s,
      kartuBimbinganPeriod: period,
    }));
    return period;
  },

  /* ─── Perpanjangan TA ─── */
  async approveExtension(nim: string, extId?: string): Promise<void> {
    const id = await resolveTaExtensionIdByNim(nim, extId);
    await http(`/ta/staff/perpanjangan/${id}/approve`, {
      method: 'PATCH',
    });
    taStaffApi.invalidateSnapshot();
  },

  async rejectExtension(nim: string, note: string, extId?: string): Promise<void> {
    const id = await resolveTaExtensionIdByNim(nim, extId);
    const cleanNote = note.trim() || 'Berkas perpanjangan perlu dilengkapi.';
    await http(`/ta/staff/perpanjangan/${id}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ catatan: cleanNote }),
    });
    taStaffApi.invalidateSnapshot();
  },

  /* ─── Verifikasi Dokumen Sidang ─── */
  async approveDefense(nim: string, defenseId?: string): Promise<void> {
    const { defenseId: id } = await resolveTaSidangStudentByNim(nim, defenseId);
    await http(`/ta/staff/sidang/${id}/approve`, {
      method: 'PATCH',
    });
    taStaffApi.invalidateSnapshot();
  },

  async rejectDefense(nim: string, note: string, defenseId?: string): Promise<void> {
    const { defenseId: id } = await resolveTaSidangStudentByNim(nim, defenseId);
    const cleanNote = note.trim() || 'Dokumen sidang perlu diperbaiki.';
    await http(`/ta/staff/sidang/${id}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ catatan: cleanNote }),
    });
    taStaffApi.invalidateSnapshot();
  },

  async saveDefenseDraftByProdi(
    nim: string,
    examinerIds: string[],
    schedule: { date: string; time: string; room: string },
    nomorSurat: string | undefined,
    draftedBy = 'Sekprodi',
  ): Promise<void> {
    await delay(200);
    const uniqueIds = Array.from(new Set(examinerIds.filter(Boolean)));
    if (uniqueIds.length < 1 || uniqueIds.length > 2) {
      throw new Error('Pilih minimal 1 dan maksimal 2 dosen penguji.');
    }
    if (!schedule.date || !schedule.time || !schedule.room.trim()) {
      throw new Error('Lengkapi tanggal, waktu, dan ruangan sidang.');
    }

    const allStudents = getMergedStudents();
    const target = allStudents.find((s) => s.nim === nim);
    if (!target) throw new Error('Data mahasiswa tidak ditemukan.');

    const blockedIds = [target.mainSupervisor?.id, target.coSupervisor?.id].filter(Boolean);
    if (uniqueIds.some((id) => blockedIds.includes(id))) {
      throw new Error('Dosen pembimbing utama/co tidak dapat dipilih sebagai penguji.');
    }

    const conflicts = findDefenseScheduleConflicts(allStudents, nim, schedule.date, schedule.time);
    for (const exId of uniqueIds) {
      const reason = conflicts.get(exId);
      if (reason) {
        const lecName = byId(exId)?.name || exId;
        throw new Error(`Jadwal penguji ${lecName} bentrok: ${reason}`);
      }
    }
    if (target.mainSupervisor?.id && conflicts.has(target.mainSupervisor.id)) {
      throw new Error(
        `Jadwal pembimbing ${target.mainSupervisor.name} bentrok: ${conflicts.get(target.mainSupervisor.id)}`,
      );
    }
    const roomConflict = findRoomScheduleConflict(allStudents, nim, schedule.date, schedule.time, schedule.room);
    if (roomConflict) {
      throw new Error(roomConflict);
    }

    const draftedAt = nowIso();
    updateStudentByNim(nim, (s) => ({
      ...s,
      prodiDefenseDraft: {
        examinerIds: uniqueIds,
        schedule: {
          date: schedule.date,
          time: schedule.time,
          room: schedule.room.trim(),
        },
        nomorSurat: nomorSurat?.trim() || undefined,
        draftedBy,
        draftedAt,
      },
      suratPermohonan: {
        nomorSurat: nomorSurat?.trim() || s.suratPermohonan?.nomorSurat,
        issuedAt: schedule.date,
        prodiSignerName: s.suratPermohonan?.prodiSignerName || 'Dr. Andi Wijaya, M.T.',
        isDraft: true,
        draftedBy,
        draftedAt,
      },
    }));
  },

  /* ─── Plot Penguji (min 1, maks 2) & Jadwal Sidang ─── */
  async scheduleDefense(
    nim: string,
    examinerIds: string[],
    schedule: { date: string; time: string; room: string },
    options?: {
      nomorSurat?: string;
      prodiSignerName?: string;
      actorRole?: 'kaprodi' | 'sekprodi' | 'staff';
    },
  ): Promise<void> {
    await delay();
    if (options?.actorRole === 'sekprodi') {
      throw new Error('Penetapan final penguji & jadwal sidang membutuhkan otorisasi Kaprodi.');
    }
    const uniqueIds = Array.from(new Set(examinerIds.filter(Boolean)));
    if (uniqueIds.length < 1 || uniqueIds.length > 2) {
      throw new Error('Pilih minimal 1 dan maksimal 2 dosen penguji.');
    }
    if (!schedule.date || !schedule.time || !schedule.room.trim()) {
      throw new Error('Lengkapi tanggal, waktu, dan ruangan sidang.');
    }

    const allStudents = getMergedStudents();
    const target = allStudents.find((s) => s.nim === nim);
    if (!target) throw new Error('Data mahasiswa tidak ditemukan.');

    const conflicts = findDefenseScheduleConflicts(allStudents, nim, schedule.date, schedule.time);
    for (const exId of uniqueIds) {
      const reason = conflicts.get(exId);
      if (reason) {
        const lecName = byId(exId)?.name || exId;
        throw new Error(`Jadwal penguji ${lecName} bentrok: ${reason}`);
      }
    }
    if (target.mainSupervisor?.id && conflicts.has(target.mainSupervisor.id)) {
      throw new Error(
        `Jadwal pembimbing ${target.mainSupervisor.name} bentrok: ${conflicts.get(target.mainSupervisor.id)}`,
      );
    }
    const roomConflict = findRoomScheduleConflict(allStudents, nim, schedule.date, schedule.time, schedule.room);
    if (roomConflict) {
      throw new Error(roomConflict);
    }

    const finalizedAt = nowIso();
    const updated = updateStudentByNim(nim, (s) => {
      const blockedIds = [s.mainSupervisor?.id, s.coSupervisor?.id].filter(Boolean);
      if (uniqueIds.some((id) => blockedIds.includes(id))) {
        throw new Error('Dosen pembimbing utama/co tidak dapat dipilih sebagai penguji.');
      }
      const examiners = uniqueIds.map((id) => byId(id)!).filter(Boolean);
      if (examiners.length !== uniqueIds.length) {
        throw new Error('Data dosen penguji tidak valid.');
      }
      return {
        ...s,
        examiners,
        schedule: {
          date: schedule.date,
          time: schedule.time,
          room: schedule.room.trim(),
        },
        defenseStatus: 'APPROVED',
        prodiDefenseDraft: undefined,
        suratPermohonan: {
          nomorSurat: options?.nomorSurat?.trim() || s.suratPermohonan?.nomorSurat,
          issuedAt: now(),
          prodiSignerName: options?.prodiSignerName || 'Dr. Andi Wijaya, M.T.',
          isDraft: false,
          finalizedBy: options?.prodiSignerName || 'Ketua Program Studi',
          finalizedAt,
        },
      };
    });

    if (updated) {
      pushTaNotification({
        target: 'mahasiswa',
        nim: updated.nim,
        title: 'Jadwal Sidang TA Ditetapkan',
        body: `Sidang TA dijadwalkan pada ${formatTanggalIndo(schedule.date)} pukul ${schedule.time} WIB di ${schedule.room.trim()}.`,
        to: '/app/ta/status-sidang',
      });
      pushTaNotification({
        target: 'dosen',
        nim: updated.nim,
        title: 'Penugasan Menguji Sidang TA',
        body: `Anda dijadwalkan menguji ${updated.name} (${updated.nim}) pada ${formatTanggalIndo(schedule.date)} pukul ${schedule.time} WIB di ${schedule.room.trim()}.`,
        to: '/app/ta/jadwal-menguji',
      });
      pushTaNotification({
        target: 'staff',
        nim: updated.nim,
        title: 'Penguji & Jadwal Sidang TA Ditetapkan Prodi',
        body: `Sidang ${updated.name} (${updated.nim}) telah ditetapkan pada ${formatTanggalIndo(schedule.date)} pukul ${schedule.time} WIB.`,
        to: '/app/ta/jadwal-sidang',
      });
    }
  },

  async updateScheduleMetadataByStaff(
    nim: string,
    schedule: { date: string; time: string; endTime?: string; room: string },
    _nomorSurat?: string,
    defenseId?: string,
  ): Promise<void> {
    if (!schedule.date || !schedule.time || !schedule.room.trim()) {
      throw new Error('Lengkapi tanggal, waktu, dan ruangan sidang.');
    }
    const { student: target, defenseId: id } = await resolveTaSidangStudentByNim(nim, defenseId);
    const examinerIds = (target?.examiners ?? [])
      .map((ex) => Number(ex.id))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (examinerIds.length === 0) {
      throw new Error('Penguji belum ditetapkan oleh Prodi.');
    }
    const endTime =
      schedule.endTime && schedule.endTime > schedule.time
        ? schedule.endTime
        : addMinutesToTime(schedule.time, 90);

    await http(`/ta/staff/sidang/${id}/jadwal`, {
      method: 'PUT',
      body: JSON.stringify({
        tanggal: schedule.date,
        waktu_mulai: schedule.time,
        waktu_selesai: endTime,
        ruang: schedule.room.trim(),
        dosen_penguji_ids: examinerIds,
      }),
    });
    taStaffApi.invalidateSnapshot();
  },

  /* ─── Penyelesaian 2 Tahap ─── */
  async approveCompletionStage1(nim: string, c1Id?: string): Promise<void> {
    const id = await resolveTaCompletionIdByNim(nim, 1, c1Id);
    await http(`/ta/staff/penyelesaian/${id}/approve`, {
      method: 'PATCH',
    });
    taStaffApi.invalidateSnapshot();
  },

  async rejectCompletionStage1(nim: string, note: string, c1Id?: string): Promise<void> {
    const id = await resolveTaCompletionIdByNim(nim, 1, c1Id);
    const cleanNote = note.trim() || 'Berkas penyelesaian Tahap 1 perlu diperbaiki.';
    await http(`/ta/staff/penyelesaian/${id}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ catatan: cleanNote }),
    });
    taStaffApi.invalidateSnapshot();
  },

  async approveCompletionStage2(nim: string, c2Id?: string): Promise<void> {
    const id = await resolveTaCompletionIdByNim(nim, 2, c2Id);
    await http(`/ta/staff/penyelesaian/${id}/approve`, {
      method: 'PATCH',
    });
    taStaffApi.invalidateSnapshot();
  },

  async rejectCompletionStage2(nim: string, note: string, c2Id?: string): Promise<void> {
    const id = await resolveTaCompletionIdByNim(nim, 2, c2Id);
    const cleanNote = note.trim() || 'Berkas penyelesaian Tahap 2 perlu diperbaiki.';
    await http(`/ta/staff/penyelesaian/${id}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ catatan: cleanNote }),
    });
    taStaffApi.invalidateSnapshot();
  },

  /* ─── Pengaturan Dokumen & Pengumuman TA ─── */
  async fetchTemplateBlobUrl(templateKode: string): Promise<string> {
    return fetchAuthedBlobUrl(
      `/templates/${encodeURIComponent(templateKode)}/download`,
      'Gagal mengunduh template TA',
    );
  },

  async uploadTaTemplate(slot: 'ta' | 'jurnal', file: File): Promise<UploadedTemplateMeta> {
    const defaultKode = slot === 'ta' ? 'form-ta-skripsi' : 'form-jurnal-mandiri';
    const nama = slot === 'ta' ? 'Form TA Skripsi' : 'Form Jurnal Mandiri';
    const cached = taStaffApi.getCachedSnapshot() ?? (await taStaffApi.getSnapshot());
    const current =
      slot === 'ta'
        ? cached.documentSettings.templateFormTa
        : cached.documentSettings.templateFormJurnal;

    const formData = new FormData();
    formData.append('file', file);

    let res: {
      data: {
        id: number;
        kode: string;
        nama: string;
        nama_file: string;
        ukuran?: number;
        mime_type?: string;
        updated_at?: string;
      };
    };

    if (current?.kode) {
      res = await http(`/staff/templates/${encodeURIComponent(current.kode)}/file`, {
        method: 'POST',
        body: formData,
      });
    } else {
      formData.append('kode', defaultKode);
      formData.append('nama', nama);
      formData.append('modul', 'ta');
      formData.append('terlihat_mahasiswa', '1');
      res = await http('/staff/templates', {
        method: 'POST',
        body: formData,
      });
    }

    taStaffApi.invalidateSnapshot();

    return {
      id: res.data.id,
      kode: res.data.kode,
      name: res.data.nama_file || file.name,
      size: res.data.ukuran ?? file.size,
      type: res.data.mime_type ?? file.type,
      dataUrl: '',
      updatedAt: res.data.updated_at || nowIso(),
    };
  },

  async deleteTaTemplate(slot: 'ta' | 'jurnal'): Promise<void> {
    const cached = taStaffApi.getCachedSnapshot() ?? (await taStaffApi.getSnapshot());
    const current =
      slot === 'ta'
        ? cached.documentSettings.templateFormTa
        : cached.documentSettings.templateFormJurnal;
    const kode = current?.kode || (slot === 'ta' ? 'form-ta-skripsi' : 'form-jurnal-mandiri');
    await http(`/staff/templates/${encodeURIComponent(kode)}`, { method: 'DELETE' });
    taStaffApi.invalidateSnapshot();
  },

  async saveDocumentSettings(settings: TaDocumentSettings): Promise<TaDocumentSettings> {
    if (!isValidDateRange(settings.tanggalMulaiBimbingan, settings.tanggalSelesaiBimbingan)) {
      throw new Error('Rentang tanggal periode bimbingan TA tidak valid.');
    }
    if (!isValidDateRange(settings.tanggalMulaiPenyelesaian, settings.tanggalSelesaiPenyelesaian)) {
      throw new Error('Rentang tanggal periode penyelesaian TA tidak valid.');
    }
    const res = await http<{ success: boolean; data: TaDocumentSettings }>(
      '/ta/staff/pengaturan',
      {
        method: 'PUT',
        body: JSON.stringify({
          tanggal_mulai_bimbingan: settings.tanggalMulaiBimbingan,
          tanggal_selesai_bimbingan: settings.tanggalSelesaiBimbingan,
          tanggal_mulai_penyelesaian: settings.tanggalMulaiPenyelesaian,
          tanggal_selesai_penyelesaian: settings.tanggalSelesaiPenyelesaian,
          izinkan_ta_tanpa_kp_selesai: Boolean(settings.izinkanTaTanpaKpSelesai),
        }),
      },
    );
    taStaffApi.invalidateSnapshot();
    return {
      ...settings,
      ...res.data,
    };
  },

  async resetDocumentSettings(): Promise<TaDocumentSettings> {
    return taStaffApi.saveDocumentSettings(DEFAULT_TA_DOC_SETTINGS);
  },

  async createAnnouncement(input: {
    title: string;
    body: string;
    at?: string;
  }): Promise<TaAnnouncement> {
    const title = input.title.trim();
    const body = input.body.trim();
    if (!title || !body) {
      throw new Error('Judul dan isi pengumuman wajib diisi.');
    }
    const res = await http<{ success: boolean; data: TaAnnouncement }>(
      '/ta/staff/pengaturan/pengumuman',
      {
        method: 'POST',
        body: JSON.stringify({
          title,
          body,
          at: input.at || nowIso().slice(0, 10),
        }),
      },
    );
    taStaffApi.invalidateSnapshot();
    return res.data;
  },

  async updateAnnouncement(
    id: string,
    input: { title: string; body: string; at?: string },
  ): Promise<TaAnnouncement> {
    const title = input.title.trim();
    const body = input.body.trim();
    if (!title || !body) {
      throw new Error('Judul dan isi pengumuman wajib diisi.');
    }
    const res = await http<{ success: boolean; data: TaAnnouncement }>(
      `/ta/staff/pengaturan/pengumuman/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify({
          title,
          body,
          at: input.at || nowIso().slice(0, 10),
        }),
      },
    );
    taStaffApi.invalidateSnapshot();
    return res.data;
  },

  async deleteAnnouncement(id: string): Promise<void> {
    await http(`/ta/staff/pengaturan/pengumuman/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    taStaffApi.invalidateSnapshot();
  },
};
