/**
 * Layer data modul Tugas Akhir (role Mahasiswa).
 * Saat ini pakai in-memory mock. Ganti isi fungsi `taApi.*` dengan
 * pemanggilan backend (fetch + FormData) tanpa mengubah signature.
 */

/* ───────────────────────── Types ───────────────────────── */

import { http, invalidateHttpCache } from '../../../lib/http';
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
  id?: number;
  rawStatus?: string;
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
  months?: number;
  file: UploadedFile;
  files?: Record<string, UploadedFile>;
  rawStatus?: string;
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
  id?: number;
  rawStatus?: string;
  jurnalBerbayar?: boolean;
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

export interface TaGradeComponent {
  label: string;
  assessorName: string;
  weight: number;
  score: number;
  weightedScore: number;
}

export interface TaGrade {
  score: number;
  gradeLetter: string;
  passed?: boolean;
  decision?: string;
  decisionLabel?: string;
  approvalStatus?: string;
  gradedBy?: string;
  gradedAt?: string;
  finalizedAt?: string;
  note?: string;
  components?: TaGradeComponent[];
}

export interface Snapshot {
  profile: StudentProfile;
  kpCompleted: boolean;
  canRegisterTa: boolean;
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
  kpCompleted: false,
  canRegisterTa: false,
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

interface BackendTaDosen {
  id: number;
  nomor_induk?: string | null;
  name: string;
}

interface BackendTaDokumen {
  jenis: string;
  nama_file: string;
  ukuran: number;
  mime_type?: string;
}

interface BackendTaRegistration {
  id: number;
  status: string;
  catatan?: string | null;
  submitted_at?: string | null;
  created_at?: string | null;
  data_pribadi: {
    alamat: string;
    tempat_lahir: string;
    tanggal_lahir?: string | null;
    email_widyatama: string;
    nomor_telepon: string;
    ipk: string | number;
    skor_toefl: string | number;
  };
  data_ta: {
    jalur: 'skripsi' | 'jurnal';
    konsentrasi: 'reg_a' | 'reg_b';
    judul_ta: string;
  };
  dosen_usulan?: {
    dosen_1?: BackendTaDosen | null;
    dosen_2?: BackendTaDosen | null;
  };
  dosen_pembimbing?: {
    utama?: BackendTaDosen | null;
    co?: BackendTaDosen | null;
  };
  dokumen?: BackendTaDokumen[];
}

interface BackendTaSnapshot {
  profile: { npm: string; name: string };
  kp_completed?: boolean;
  can_register_ta?: boolean;
  registration: BackendTaRegistration | null;
  extensions: Snapshot['extensions'];
  defense: Defense | null;
  completion?: Completion;
  grade: Snapshot['grade'] | null;
  announcements: Announcement[];
}

function mapBackendDosen(d?: BackendTaDosen | null): Lecturer | undefined {
  if (!d) return undefined;
  return {
    id: String(d.id),
    name: d.name,
    nidn: d.nomor_induk ?? '-',
  };
}

function mapBackendRegistration(
  raw: BackendTaRegistration,
  profile: StudentProfile,
): Registration {
  const files: Record<string, UploadedFile> = {};
  for (const doc of raw.dokumen ?? []) {
    files[doc.jenis] = { name: doc.nama_file, size: doc.ukuran };
  }
  const reg: Registration = {
    id: raw.id,
    rawStatus: raw.status,
    track: raw.data_ta.jalur === 'jurnal' ? 'JURNAL' : 'SKRIPSI',
    regular: raw.data_ta.konsentrasi === 'reg_b' ? 'B' : 'A',
    semester: '7',
    address: raw.data_pribadi.alamat || '-',
    birthPlace: raw.data_pribadi.tempat_lahir || '',
    birthDate: raw.data_pribadi.tanggal_lahir || '',
    phone: raw.data_pribadi.nomor_telepon || '',
    email: raw.data_pribadi.email_widyatama || '',
    title: raw.data_ta.judul_ta || '',
    proposedSupervisors: [
      String(raw.dosen_usulan?.dosen_1?.id ?? ''),
      String(raw.dosen_usulan?.dosen_2?.id ?? ''),
    ],
    gpa: String(raw.data_pribadi.ipk ?? ''),
    toeflScore: String(raw.data_pribadi.skor_toefl ?? ''),
    files,
    status: raw.status === 'DRAFT' ? 'PENDING' : toReviewStatus(raw.status),
    staffNote: raw.catatan ?? undefined,
    submittedAt: raw.submitted_at || raw.created_at || now(),
    mainSupervisor: mapBackendDosen(raw.dosen_pembimbing?.utama),
    coSupervisor: mapBackendDosen(raw.dosen_pembimbing?.co),
  };
  reg.formDoc = buildTaFormDocFromRegistration(profile, reg);
  return reg;
}

const DEFENSE_DOC_TYPE_MAP: Record<string, string> = {
  pasFoto: 'pas_foto',
  nilaiAkhir: 'verifikasi_nilai_akhir',
  pembayaran: 'histori_pembayaran',
  akteLahir: 'akte_kelahiran',
  toefl: 'sertifikat_toefl',
  draf: 'draf_laporan',
  kartuBimbingan: 'kartu_bimbingan',
  lsp: 'sertifikat_lsp',
  pkm: 'sertifikat_pkm',
  ilmiah: 'sertifikat_kegiatan_ilmiah',
  jurnal: 'jurnal',
  loa: 'loa',
  plagiasi: 'bukti_non_plagiarisme',
  buktiBayarJurnal: 'bukti_bayar_jurnal',
  korespondensi: 'bukti_korespondensi_publisher',
  indexSinta: 'bukti_index_publisher',
};

const REVERSE_DEFENSE_DOC_TYPE_MAP: Record<string, string> = Object.fromEntries(
  Object.entries(DEFENSE_DOC_TYPE_MAP).map(([fe, be]) => [be, fe]),
);

function mapBackendDefense(raw: Defense): Defense {
  const mappedFiles: Record<string, UploadedFile> = {};
  for (const [k, v] of Object.entries(raw.files ?? {})) {
    const feKey = REVERSE_DEFENSE_DOC_TYPE_MAP[k] ?? k;
    mappedFiles[feKey] = v;
  }
  return {
    ...raw,
    files: mappedFiles,
  };
}

export const taApi = {
  invalidateSnapshot(): void {
    invalidateHttpCache('/ta/mahasiswa/snapshot');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('ta:mutated'));
    }
  },

  async getSnapshot(profile?: { nim?: string; name?: string }): Promise<Snapshot> {
    const res = await http<{ success: boolean; data: BackendTaSnapshot }>(
      '/ta/mahasiswa/snapshot',
    );
    const payload = res.data;
    const resolvedProfile: StudentProfile = {
      npm: payload.profile?.npm || profile?.nim || '',
      name: payload.profile?.name || profile?.name || 'Mahasiswa',
    };

    const kpCompleted = Boolean(payload.kp_completed);
    const canRegisterTa = Boolean(payload.can_register_ta ?? payload.kp_completed);

    db.profile = resolvedProfile;
    db.kpCompleted = kpCompleted;
    db.canRegisterTa = canRegisterTa;
    db.registration = payload.registration
      ? mapBackendRegistration(payload.registration, resolvedProfile)
      : undefined;
    db.extensions = Array.isArray(payload.extensions) ? payload.extensions : [];
    db.defense = payload.defense ? mapBackendDefense(payload.defense) : undefined;
    db.completion = payload.completion ?? {};
    db.grade = payload.grade ?? undefined;
    db.announcements = Array.isArray(payload.announcements) ? payload.announcements : [];

    return clone(db);
  },

  async getLecturers(): Promise<Lecturer[]> {
    const res = await http<{
      success: boolean;
      data: Array<{ id: number; name: string; nomor_induk?: string | null }>;
    }>('/dosen');
    return (Array.isArray(res.data) ? res.data : []).map((d) => ({
      id: String(d.id),
      name: d.name,
      nidn: d.nomor_induk ?? '-',
    }));
  },

  async getInitialPrefill(): Promise<{
    address: string;
    birthPlace: string;
    birthDate: string;
    phone: string;
    email: string;
    gpa: string;
  }> {
    try {
      const res = await http<{
        success: boolean;
        data: {
          alamat?: string;
          tempat_lahir?: string;
          tanggal_lahir?: string;
          email_widyatama?: string;
          nomor_telepon?: string;
          ipk?: string | number;
        } | null;
      }>('/ta/pendaftaran/isian-awal');
      const d = res.data;
      if (!d) {
        return { address: '', birthPlace: '', birthDate: '', phone: '', email: '', gpa: '' };
      }
      return {
        address: d.alamat || '',
        birthPlace: d.tempat_lahir || '',
        birthDate: d.tanggal_lahir || '',
        phone: d.nomor_telepon || '',
        email: d.email_widyatama || '',
        gpa: d.ipk != null ? String(d.ipk) : '',
      };
    } catch {
      return { address: '', birthPlace: '', birthDate: '', phone: '', email: '', gpa: '' };
    }
  },

  async submitRegistration(
    input: RegistrationInput,
    files: Record<string, File>,
    existingId?: number,
  ) {
    const docTypeMap: Record<string, string> = {
      proposal: 'proposal',
      nilaiBimbingan: 'verifikasi_nilai',
      pembayaran: 'histori_pembayaran',
      frs: 'frs',
      toefl: 'sertifikat_toefl',
      lsp: 'sertifikat_lsp',
      pkm: 'sertifikat_pkm',
      ilmiah: 'sertifikat_kegiatan_ilmiah',
    };

    const payload = {
      jalur: input.track === 'JURNAL' ? 'jurnal' : 'skripsi',
      konsentrasi: input.regular === 'B' ? 'reg_b' : 'reg_a',
      alamat: input.address,
      tempat_lahir: input.birthPlace,
      tanggal_lahir: input.birthDate,
      email_widyatama: input.email,
      nomor_telepon: input.phone,
      ipk: Number(input.gpa),
      skor_toefl: Number.parseInt(input.toeflScore || '0', 10),
      judul_ta: input.title,
      dosen_usulan_1_id: Number(input.proposedSupervisors[0]),
      dosen_usulan_2_id: Number(input.proposedSupervisors[1]),
    };

    const saved = existingId
      ? await http<{ success: boolean; data: BackendTaRegistration }>(
          `/ta/pendaftaran/${existingId}`,
          {
            method: 'PUT',
            body: JSON.stringify(payload),
          },
        )
      : await http<{ success: boolean; data: BackendTaRegistration }>(
          '/ta/pendaftaran',
          {
            method: 'POST',
            body: JSON.stringify(payload),
          },
        );

    const pendaftaranId = saved.data.id;

    for (const [key, file] of Object.entries(files)) {
      if (!file) continue;
      const jenis = docTypeMap[key] ?? key;
      const formData = new FormData();
      formData.append('jenis', jenis);
      formData.append('file', file);
      await http(`/ta/pendaftaran/${pendaftaranId}/dokumen`, {
        method: 'POST',
        body: formData,
      });
    }

    await http(`/ta/pendaftaran/${pendaftaranId}/submit`, {
      method: 'POST',
    });

    this.invalidateSnapshot();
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

  async submitExtension(
    input: { reason: string; months?: number },
    files: Record<string, File>,
    existingId?: string,
  ) {
    const payload = {
      alasan: input.reason,
      durasi_bulan: input.months ?? 1,
    };

    const saved = existingId
      ? await http<{ success: boolean; data: { id: number } }>(
          `/ta/perpanjangan/${encodeURIComponent(existingId)}`,
          {
            method: 'PUT',
            body: JSON.stringify(payload),
          },
        )
      : await http<{ success: boolean; data: { id: number } }>(
          '/ta/perpanjangan',
          {
            method: 'POST',
            body: JSON.stringify(payload),
          },
        );

    const perpanjanganId = saved.data.id;
    for (const jenis of ['kartuBimbingan', 'frsSemesterDepan', 'buktiPembayaran'] as const) {
      const file = files[jenis];
      if (!file) continue;
      const formData = new FormData();
      formData.append('jenis', jenis);
      formData.append('file', file);
      await http(`/ta/perpanjangan/${perpanjanganId}/dokumen`, {
        method: 'POST',
        body: formData,
      });
    }

    this.invalidateSnapshot();
  },

  async submitDefense(
    data: DefenseData & { jurnalBerbayar?: boolean },
    files: Record<string, File>,
    existingId?: number,
  ) {
    const payload = {
      alamat: data.address,
      tempat_lahir: data.birthPlace,
      tanggal_lahir: data.birthDate,
      email_widyatama: data.email,
      nomor_telepon: data.phone,
      ipk: Number(data.gpa),
      skor_toefl: Number.parseInt(data.toeflScore || '0', 10),
      judul_ta: data.title,
      jurnal_berbayar: Boolean(data.jurnalBerbayar),
    };

    const saved = existingId
      ? await http<{ success: boolean; data: { id: number } }>(
          `/ta/sidang/${existingId}`,
          {
            method: 'PUT',
            body: JSON.stringify(payload),
          },
        )
      : await http<{ success: boolean; data: { id: number } }>(
          '/ta/sidang',
          {
            method: 'POST',
            body: JSON.stringify(payload),
          },
        );

    const sidangId = saved.data.id;

    for (const [key, file] of Object.entries(files)) {
      if (!file) continue;
      const jenis = DEFENSE_DOC_TYPE_MAP[key] ?? key;
      const formData = new FormData();
      formData.append('jenis', jenis);
      formData.append('file', file);
      await http(`/ta/sidang/${sidangId}/dokumen`, {
        method: 'POST',
        body: formData,
      });
    }

    await http(`/ta/sidang/${sidangId}/submit`, {
      method: 'POST',
    });

    this.invalidateSnapshot();
  },

  async submitCompletionStage1(files: Record<string, File>) {
    const formData = new FormData();
    for (const [key, file] of Object.entries(files)) {
      if (file) formData.append(key, file);
    }
    await http('/ta/penyelesaian/tahap-1', {
      method: 'POST',
      body: formData,
    });
    this.invalidateSnapshot();
  },

  async submitCompletionStage2(files: Record<string, File>) {
    const formData = new FormData();
    for (const [key, file] of Object.entries(files)) {
      if (file) formData.append(key, file);
    }
    await http('/ta/penyelesaian/tahap-2', {
      method: 'POST',
      body: formData,
    });
    this.invalidateSnapshot();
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