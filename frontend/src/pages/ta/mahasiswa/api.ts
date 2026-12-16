/**
 * Layer data modul Tugas Akhir (role Mahasiswa).
 * Saat ini pakai in-memory mock. Ganti isi fungsi `taApi.*` dengan
 * pemanggilan backend (fetch + FormData) tanpa mengubah signature.
 */

/* ───────────────────────── Types ───────────────────────── */

import { DOSEN_QUOTAS, loadKpStudents } from '../../kp/mahasiswa/api';
import type { TaFormDocData } from '../taDocumentsPdf';

export type Track = 'SKRIPSI' | 'JURNAL';
export type Regular = 'A' | 'B';
export type ReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface Lecturer {
  id: string;
  name: string;
  nidn: string;
}

export interface StudentProfile {
  name: string;
  npm: string;
}

export interface UploadedFile {
  name: string;
  size: number;
}

export interface RegistrationInput {
  track: Track;
  regular: Regular;
  semester?: string;
  address: string;
  birthPlace: string;
  birthDate: string;
  phone: string;
  email: string;
  title: string;
  proposedSupervisors: [string, string];
  gpa: string;
  toeflScore: string;
}

export interface Registration extends RegistrationInput {
  files: Record<string, UploadedFile>;
  status: ReviewStatus;
  staffNote?: string;
  submittedAt: string;
  mainSupervisor?: Lecturer;
  coSupervisor?: Lecturer;
  prodiApprovedAt?: string;
  prodiApprovedBy?: string;
  templateFile?: UploadedFile;
  formDoc?: TaFormDocData;
}

export interface Extension {
  id: string;
  reason: string;
  months: number;
  file: UploadedFile;
  status: ReviewStatus;
  note?: string;
  submittedAt: string;
}

export interface DefenseData {
  address: string;
  birthPlace: string;
  birthDate: string;
  phone: string;
  email: string;
  title: string;
  gpa: string;
  toeflScore: string;
}

export interface Defense {
  data: DefenseData;
  files: Record<string, UploadedFile>;
  status: ReviewStatus;
  staffNote?: string;
  submittedAt: string;
  examiners: Lecturer[];
  schedule?: { date: string; time: string; room: string };
}

export interface CompletionStage1 {
  files: Record<string, UploadedFile>;
  status: ReviewStatus;
  note?: string;
  submittedAt: string;
}

export interface CompletionStage2 {
  files: Record<string, UploadedFile>;
  submittedAt: string;
}

export interface Completion {
  stage1?: CompletionStage1;
  stage2?: CompletionStage2;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  at: string;
}

export interface TaGrade {
  score: number;
  gradeLetter: string;
  gradedBy?: string;
  gradedAt?: string;
  note?: string;
}

export interface Snapshot {
  profile: StudentProfile;
  registration?: Registration;
  extensions: Extension[];
  defense?: Defense;
  completion: Completion;
  grade?: TaGrade;
  announcements: Announcement[];
}

/* ───────────────────────── Konstanta ───────────────────────── */

export const PORTAL_AKADEMIK_URL = 'https://portal.widyatama.ac.id';

export const TA_TEMPLATES: Record<Track, { label: string; url: string }> = {
  SKRIPSI: {
    label: 'Bimbingan TA & Penyusunan TA',
    url: '/templates/ta/bimbingan-ta-penyusunan-ta.docx',
  },
  JURNAL: {
    label: 'Permohonan Izin Bimbingan Jurnal',
    url: '/templates/ta/permohonan-izin-bimbingan-jurnal.docx',
  },
};

/* ───────────────────────── Mock store ───────────────────────── */

const LECTURERS: Lecturer[] = DOSEN_QUOTAS.map((d, idx) => ({
  id: d.name,
  name: d.name,
  nidn: `04${String(idx + 1).padStart(2, '0')}00${String(idx + 10)}`,
}));

const db: Snapshot = {
  profile: { name: '', npm: '' },
  extensions: [],
  completion: {},
  announcements: [
    {
      id: 'a1',
      title: 'Batas pendaftaran sidang periode Desember',
      body: 'Dokumen sidang diterima paling lambat 15 Desember 2026 pukul 16.00 WIB.',
      at: '2026-09-28',
    },
    {
      id: 'a2',
      title: 'Template Poster A4 diperbarui',
      body: 'Gunakan template terbaru untuk poster pasca sidang jalur Skripsi.',
      at: '2026-09-20',
    },
  ],
};

const delay = (ms = 500) => new Promise<void>((r) => setTimeout(r, ms));
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const now = () => new Date().toISOString();
const meta = (f: File): UploadedFile => ({ name: f.name, size: f.size });
const metaMap = (files: Record<string, File>) =>
  Object.fromEntries(Object.entries(files).map(([k, f]) => [k, meta(f)]));
const byId = (id: string) =>
  LECTURERS.find((l) => l.id === id) || LECTURERS.find((l) => l.name === id);

export interface TaKpPrefill {
  address: string;
  birthPlace: string;
  birthDate: string;
  phone: string;
  email: string;
  gpa: string;
}

export function getKpPrefillForTa(nim?: string): TaKpPrefill {
  const students = loadKpStudents();
  const matched =
    (nim ? students.find((s) => s.nim === nim) : undefined) || students[0];
  if (!matched) {
    return {
      address: '',
      birthPlace: '',
      birthDate: '',
      phone: '',
      email: '',
      gpa: '',
    };
  }
  const reg = matched.regData || {};
  return {
    address: reg.alamat || reg.address || '',
    birthPlace: reg.ttl || reg.tempatLahir || reg.birthPlace || '',
    birthDate: reg.tgl || reg.tanggalLahir || reg.birthDate || '',
    phone: matched.phone || reg.telp || reg.phone || '',
    email: matched.email || reg.email || '',
    gpa: reg.ipk || reg.gpa || '',
  };
}

export const TA_REG_STORAGE_KEY = 'ta_registrations_v1';
const TA_STAFF_STUDENTS_KEY = 'ta_staff_students_v1';
const TA_NOTIF_KEY = 'ta_notifications_v1';
const TA_ANNOUNCEMENTS_KEY = 'ta_announcements_v1';

export interface StoredTaRegistrationRecord {
  nim: string;
  name: string;
  registration: Registration;
}

interface SharedStudentTA {
  nim: string;
  name: string;
  email: string;
  phone: string;
  track: Track;
  regular: Regular;
  title: string;
  regStatus: string;
  regData: Record<string, string>;
  regFiles: Record<string, UploadedFile>;
  regSubmittedAt: string;
  regNote?: string;
  proposedSupervisors: [string, string];
  templateFile?: UploadedFile;
  formDoc?: TaFormDocData;
  prodiApprovalStatus?: string;
  prodiApprovedAt?: string;
  prodiApprovedBy?: string;
  mainSupervisor?: Lecturer;
  coSupervisor?: Lecturer;
  kartuBimbinganPeriod?: { tanggalMulai: string; tanggalSelesai: string; updatedAt: string };
  extStatus?: string;
  extData?: { alasan?: string; months?: number; [key: string]: unknown };
  extFiles?: Record<string, UploadedFile>;
  extSubmittedAt?: string;
  extNote?: string;
  defenseStatus?: string;
  defenseData?: Record<string, string>;
  defenseFiles?: Record<string, UploadedFile>;
  defenseSubmittedAt?: string;
  defenseNote?: string;
  examiners?: Lecturer[];
  schedule?: { date: string; time: string; room: string };
  c1Status?: string;
  c1Files?: Record<string, UploadedFile>;
  c1Note?: string;
  c1SubmittedAt?: string;
  c2Status?: string;
  c2Files?: Record<string, UploadedFile>;
  c2Note?: string;
  c2SubmittedAt?: string;
  grade?: TaGrade;
}

function loadSharedTaStudents(): SharedStudentTA[] {
  try {
    if (typeof window === 'undefined') return [];
    const raw = window.localStorage.getItem(TA_STAFF_STUDENTS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SharedStudentTA[]) : [];
  } catch {
    return [];
  }
}

function saveSharedTaStudents(list: SharedStudentTA[]): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(TA_STAFF_STUDENTS_KEY, JSON.stringify(list));
    window.dispatchEvent(new CustomEvent('ta-students-updated'));
  } catch {
    // Abaikan error kuota/storage pada mode mock
  }
}

function pushSharedTaNotification(item: {
  target: 'staff' | 'mahasiswa' | 'prodi' | 'dosen';
  nim?: string;
  title: string;
  body: string;
  to?: string;
}): void {
  try {
    if (typeof window === 'undefined') return;
    const raw = window.localStorage.getItem(TA_NOTIF_KEY);
    const list: unknown[] = raw ? (JSON.parse(raw) as unknown[]) : [];
    const next = [
      {
        ...item,
        id: `ta-notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        at: now(),
        read: false,
      },
      ...(Array.isArray(list) ? list : []),
    ];
    window.localStorage.setItem(TA_NOTIF_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('ta-notifications-updated'));
  } catch {
    // Abaikan error kuota/storage
  }
}

function loadSharedAnnouncements(): Announcement[] | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(TA_ANNOUNCEMENTS_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as Announcement[]) : null;
  } catch {
    return null;
  }
}

function toReviewStatus(raw?: string): ReviewStatus {
  if (raw === 'APPROVED' || raw === 'COMPLETED') return 'APPROVED';
  if (raw === 'REJECTED') return 'REJECTED';
  return 'PENDING';
}

export function loadTaRegistrationsFromStorage(): Record<string, StoredTaRegistrationRecord> {
  try {
    if (typeof window === 'undefined') return {};
    const raw = window.localStorage.getItem(TA_REG_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, StoredTaRegistrationRecord>;
  } catch {
    return {};
  }
}

export function saveTaRegistrationToStorage(
  nim: string,
  record: StoredTaRegistrationRecord,
): void {
  try {
    if (typeof window === 'undefined') return;
    const all = loadTaRegistrationsFromStorage();
    all[nim] = record;
    window.localStorage.setItem(TA_REG_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Abaikan error kuota/storage pada mode mock
  }
}

export function buildTaFormDocFromRegistration(
  profile: StudentProfile,
  reg: Pick<
    Registration,
    | 'track'
    | 'regular'
    | 'semester'
    | 'birthPlace'
    | 'birthDate'
    | 'address'
    | 'phone'
    | 'email'
    | 'title'
    | 'proposedSupervisors'
    | 'mainSupervisor'
    | 'coSupervisor'
    | 'prodiApprovedAt'
    | 'prodiApprovedBy'
    | 'submittedAt'
  >,
): TaFormDocData {
  const parsedBirthDate = reg.birthDate ? new Date(reg.birthDate) : null;
  const birthDateFormatted =
    parsedBirthDate && !Number.isNaN(parsedBirthDate.getTime())
      ? parsedBirthDate.toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : '12 Mei 2003';
  const ttl = [reg.birthPlace || 'Bandung', birthDateFormatted].filter(Boolean).join(', ');
  const tanggalPengajuan = new Date(reg.submittedAt || Date.now()).toLocaleDateString(
    'id-ID',
    { day: 'numeric', month: 'long', year: 'numeric' },
  );

  const hasProdiApproval = Boolean(reg.mainSupervisor);
  const tanggalPersetujuan =
    hasProdiApproval && reg.prodiApprovedAt
      ? new Date(reg.prodiApprovedAt).toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : hasProdiApproval
      ? new Date(reg.submittedAt || Date.now()).toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : undefined;

  return {
    track: reg.track,
    regular: reg.regular,
    nama: profile.name,
    ttl: ttl || '-',
    npm: profile.npm,
    semester: reg.semester || '7',
    alamat: reg.address,
    telp: reg.phone,
    email: reg.email,
    judul: reg.title,
    usulan1: byId(reg.proposedSupervisors[0])?.name || reg.proposedSupervisors[0] || '-',
    usulan2: byId(reg.proposedSupervisors[1])?.name || reg.proposedSupervisors[1] || '-',
    pembimbingUtama: hasProdiApproval ? reg.mainSupervisor?.name : undefined,
    coPembimbing: hasProdiApproval ? reg.coSupervisor?.name : undefined,
    tanggalPersetujuan,
    ketuaProdiNama: hasProdiApproval
      ? reg.prodiApprovedBy || 'Ketua Program Studi Teknik Informatika'
      : undefined,
    tanggalPengajuan,
  };
}

/* ───────────────────────── API ───────────────────────── */

export const taApi = {
  async getSnapshot(profile?: { nim?: string; name?: string }): Promise<Snapshot> {
    await delay(350);
    if (profile?.nim) {
      if (db.profile.npm && db.profile.npm !== profile.nim) {
        db.registration = undefined;
        db.extensions = [];
        db.defense = undefined;
        db.completion = {};
        db.grade = undefined;
      }
      db.profile = {
        npm: profile.nim,
        name: profile.name || db.profile.name || 'Mahasiswa',
      };
    }

    const sharedList = loadSharedTaStudents();
    const shared = db.profile.npm
      ? sharedList.find((s) => s.nim === db.profile.npm)
      : undefined;
    const stored = db.profile.npm
      ? loadTaRegistrationsFromStorage()[db.profile.npm]
      : undefined;

    if (shared && shared.regStatus && shared.regStatus !== 'NONE') {
      const reg: Registration = {
        track: shared.track,
        regular: shared.regular,
        semester: shared.regData?.semester || '7',
        address: shared.regData?.alamat || '-',
        birthPlace: shared.regData?.tempatLahir || '',
        birthDate: shared.regData?.tanggalLahir || '',
        phone: shared.phone || '',
        email: shared.email || '',
        title: shared.title || '',
        proposedSupervisors: shared.proposedSupervisors || ['', ''],
        gpa: shared.regData?.ipk || '',
        toeflScore: shared.regData?.toefl || '',
        files: shared.regFiles || {},
        status: toReviewStatus(shared.regStatus),
        staffNote: shared.regNote,
        submittedAt: shared.regSubmittedAt || now(),
        mainSupervisor: shared.mainSupervisor,
        coSupervisor: shared.coSupervisor,
        prodiApprovedAt: shared.prodiApprovedAt,
        prodiApprovedBy: shared.prodiApprovedBy,
        templateFile: shared.templateFile,
      };
      reg.formDoc = buildTaFormDocFromRegistration(db.profile, reg);
      db.registration = reg;

      if (shared.extStatus && shared.extStatus !== 'NONE') {
        const firstExtFile = Object.values(shared.extFiles || {})[0] || {
          name: 'berkas-perpanjangan.pdf',
          size: 0,
        };
        db.extensions = [
          {
            id: `ext-${shared.nim}`,
            reason: String(shared.extData?.alasan || '-'),
            months: Number(shared.extData?.months || 1),
            file: firstExtFile,
            status: toReviewStatus(shared.extStatus),
            note: shared.extNote,
            submittedAt: shared.extSubmittedAt || now(),
          },
        ];
      } else {
        db.extensions = [];
      }

      if (shared.defenseStatus && shared.defenseStatus !== 'NONE') {
        db.defense = {
          data: {
            address: shared.defenseData?.address || shared.regData?.alamat || '',
            birthPlace: shared.defenseData?.birthPlace || shared.regData?.tempatLahir || '',
            birthDate: shared.defenseData?.birthDate || shared.regData?.tanggalLahir || '',
            phone: shared.defenseData?.phone || shared.phone || '',
            email: shared.defenseData?.email || shared.email || '',
            title: shared.defenseData?.title || shared.defenseData?.judul || shared.title || '',
            gpa: shared.defenseData?.gpa || shared.defenseData?.ipk || shared.regData?.ipk || '',
            toeflScore: shared.defenseData?.toeflScore || shared.defenseData?.toefl || shared.regData?.toefl || '',
          },
          files: shared.defenseFiles || {},
          status: toReviewStatus(shared.defenseStatus),
          staffNote: shared.defenseNote,
          submittedAt: shared.defenseSubmittedAt || now(),
          examiners: shared.examiners || [],
          schedule: shared.schedule,
        };
      } else {
        db.defense = undefined;
      }

      db.completion = {
        stage1:
          shared.c1Status && shared.c1Status !== 'NONE'
            ? {
                files: shared.c1Files || {},
                status: toReviewStatus(shared.c1Status),
                note: shared.c1Note,
                submittedAt: shared.c1SubmittedAt || now(),
              }
            : undefined,
        stage2:
          shared.c2Status && shared.c2Status !== 'NONE'
            ? {
                files: shared.c2Files || {},
                submittedAt: shared.c2SubmittedAt || now(),
              }
            : undefined,
      };
      db.grade = shared.grade;
    } else if (stored?.registration) {
      db.registration = {
        ...stored.registration,
        formDoc: buildTaFormDocFromRegistration(db.profile, stored.registration),
      };
    }

    const sharedAnnouncements = loadSharedAnnouncements();
    if (sharedAnnouncements) {
      db.announcements = sharedAnnouncements;
    }

    return clone(db);
  },

  async getLecturers(): Promise<Lecturer[]> {
    await delay(150);
    return clone(LECTURERS);
  },

  async submitRegistration(input: RegistrationInput, files: Record<string, File>) {
    await delay();
    const submittedAt = now();
    const reg: Registration = {
      ...input,
      semester: input.semester?.trim() || '7',
      files: metaMap(files),
      status: 'PENDING',
      submittedAt,
    };
    reg.formDoc = buildTaFormDocFromRegistration(db.profile, reg);
    db.registration = reg;
    saveTaRegistrationToStorage(db.profile.npm, {
      nim: db.profile.npm,
      name: db.profile.name,
      registration: reg,
    });

    const list = loadSharedTaStudents();
    const idx = list.findIndex((s) => s.nim === db.profile.npm);
    const nextRecord: SharedStudentTA = {
      ...(idx >= 0 ? list[idx] : {}),
      nim: db.profile.npm,
      name: db.profile.name,
      email: input.email,
      phone: input.phone,
      track: input.track,
      regular: input.regular,
      title: input.title,
      regStatus: 'PENDING',
      regData: {
        alamat: input.address,
        tempatLahir: input.birthPlace,
        tanggalLahir: input.birthDate,
        semester: input.semester?.trim() || '7',
        ipk: input.gpa,
        toefl: input.toeflScore,
      },
      regFiles: reg.files,
      regSubmittedAt: submittedAt,
      regNote: undefined,
      proposedSupervisors: input.proposedSupervisors,
      prodiApprovalStatus: idx >= 0 && list[idx].mainSupervisor ? list[idx].prodiApprovalStatus : 'PENDING',
      formDoc: reg.formDoc,
    };
    if (idx >= 0) list[idx] = nextRecord;
    else list.unshift(nextRecord);
    saveSharedTaStudents(list);
    pushSharedTaNotification({
      target: 'staff',
      nim: db.profile.npm,
      title: 'Pendaftaran TA Baru',
      body: `${db.profile.name} (${db.profile.npm}) mengirim pendaftaran Tugas Akhir jalur ${input.track}.`,
      to: '/app/ta/verifikasi',
    });
  },

  async uploadRegistrationTemplate(file: File) {
    await delay();
    if (db.registration) {
      const uploaded = meta(file);
      db.registration.templateFile = uploaded;
      db.registration.formDoc = buildTaFormDocFromRegistration(db.profile, db.registration);
      saveTaRegistrationToStorage(db.profile.npm, {
        nim: db.profile.npm,
        name: db.profile.name,
        registration: db.registration,
      });
      const list = loadSharedTaStudents();
      const idx = list.findIndex((s) => s.nim === db.profile.npm);
      if (idx >= 0) {
        list[idx] = { ...list[idx], templateFile: uploaded };
        saveSharedTaStudents(list);
      }
    }
  },

  async submitExtension(input: { reason: string; months: number }, file: File) {
    await delay();
    const submittedAt = now();
    const uploaded = meta(file);
    db.extensions.unshift({
      id: `ext-${Date.now()}`,
      ...input,
      file: uploaded,
      status: 'PENDING',
      submittedAt,
    });
    const list = loadSharedTaStudents();
    const idx = list.findIndex((s) => s.nim === db.profile.npm);
    if (idx >= 0) {
      list[idx] = {
        ...list[idx],
        extStatus: 'PENDING',
        extData: { alasan: input.reason, months: input.months },
        extFiles: { kartuBimbingan: uploaded },
        extSubmittedAt: submittedAt,
        extNote: undefined,
      };
      saveSharedTaStudents(list);
    }
    pushSharedTaNotification({
      target: 'staff',
      nim: db.profile.npm,
      title: 'Pengajuan Perpanjangan TA',
      body: `${db.profile.name} (${db.profile.npm}) mengajukan perpanjangan TA selama ${input.months} bulan.`,
      to: '/app/ta/perpanjangan-ta',
    });
  },

  async submitDefense(data: DefenseData, files: Record<string, File>) {
    await delay();
    const submittedAt = now();
    const mappedFiles = metaMap(files);
    db.defense = {
      data,
      files: mappedFiles,
      status: 'PENDING',
      submittedAt,
      examiners: [],
    };
    const list = loadSharedTaStudents();
    const idx = list.findIndex((s) => s.nim === db.profile.npm);
    if (idx >= 0) {
      list[idx] = {
        ...list[idx],
        title: data.title || list[idx].title,
        defenseStatus: 'PENDING',
        defenseData: {
          ...data,
          judul: data.title,
          ipk: data.gpa,
          toefl: data.toeflScore,
        },
        defenseFiles: mappedFiles,
        defenseSubmittedAt: submittedAt,
        defenseNote: undefined,
      };
      saveSharedTaStudents(list);
    }
    pushSharedTaNotification({
      target: 'staff',
      nim: db.profile.npm,
      title: 'Pengajuan Sidang TA Baru',
      body: `${db.profile.name} (${db.profile.npm}) mengirim berkas pengajuan sidang TA.`,
      to: '/app/ta/verifikasi-sidang',
    });
  },

  async submitCompletionStage1(files: Record<string, File>) {
    await delay();
    const submittedAt = now();
    const mappedFiles = metaMap(files);
    db.completion.stage1 = {
      files: mappedFiles,
      status: 'PENDING',
      submittedAt,
    };
    const list = loadSharedTaStudents();
    const idx = list.findIndex((s) => s.nim === db.profile.npm);
    if (idx >= 0) {
      list[idx] = {
        ...list[idx],
        c1Status: 'PENDING',
        c1Files: mappedFiles,
        c1SubmittedAt: submittedAt,
        c1Note: undefined,
      };
      saveSharedTaStudents(list);
    }
    pushSharedTaNotification({
      target: 'staff',
      nim: db.profile.npm,
      title: 'Penyelesaian TA Tahap 1',
      body: `${db.profile.name} (${db.profile.npm}) mengunggah berkas penyelesaian Tahap 1.`,
      to: '/app/ta/penyelesaian-ta',
    });
  },

  async submitCompletionStage2(files: Record<string, File>) {
    await delay();
    const submittedAt = now();
    const mappedFiles = metaMap(files);
    db.completion.stage2 = { files: mappedFiles, submittedAt };
    const list = loadSharedTaStudents();
    const idx = list.findIndex((s) => s.nim === db.profile.npm);
    if (idx >= 0) {
      list[idx] = {
        ...list[idx],
        c2Status: 'PENDING',
        c2Files: mappedFiles,
        c2SubmittedAt: submittedAt,
        c2Note: undefined,
      };
      saveSharedTaStudents(list);
    }
    pushSharedTaNotification({
      target: 'staff',
      nim: db.profile.npm,
      title: 'Penyelesaian TA Tahap 2',
      body: `${db.profile.name} (${db.profile.npm}) mengunggah berkas penyelesaian Tahap 2.`,
      to: '/app/ta/penyelesaian-ta',
    });
  },
};

/* ───────────────────────── Dev helpers ───────────────────────── */

declare const process: { env: { NODE_ENV?: string } };

if (process.env.NODE_ENV !== 'production' && typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__ta = {
    approveRegistration() {
      if (!db.registration) return;
      db.registration.status = 'APPROVED';
      db.registration.mainSupervisor = byId(db.registration.proposedSupervisors[0]);
      db.registration.coSupervisor = byId(db.registration.proposedSupervisors[1]);
    },
    rejectRegistration(note = 'Dokumen belum lengkap.') {
      if (!db.registration) return;
      db.registration.status = 'REJECTED';
      db.registration.staffNote = note;
    },
    approveDefenseDocs() {
      if (db.defense) db.defense.status = 'APPROVED';
    },
    rejectDefenseDocs(note = 'Scan akte kelahiran tidak terbaca.') {
      if (!db.defense) return;
      db.defense.status = 'REJECTED';
      db.defense.staffNote = note;
    },
    scheduleDefense() {
      if (!db.defense) return;
      db.defense.examiners = [LECTURERS[2], LECTURERS[4]];
      db.defense.schedule = { date: '2026-12-18', time: '09:00', room: 'Ruang Sidang 2.3' };
    },
    approveExtension() {
      if (db.extensions[0]) db.extensions[0].status = 'APPROVED';
    },
    rejectExtension(note = 'Kartu bimbingan belum ditandatangani.') {
      if (!db.extensions[0]) return;
      db.extensions[0].status = 'REJECTED';
      db.extensions[0].note = note;
    },
    approveStage1() {
      if (db.completion.stage1) db.completion.stage1.status = 'APPROVED';
    },
    rejectStage1(note = 'Berkas belum sesuai ketentuan.') {
      if (!db.completion.stage1) return;
      db.completion.stage1.status = 'REJECTED';
      db.completion.stage1.note = note;
    },
  };
}