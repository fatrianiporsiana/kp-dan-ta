import { type Status } from '../../../types';
import {
  getDetailedKpGrade,
  type StoredKpGradePayload,
} from '../dosen/penilaianKp';

export type ReviewStatus = Status;

export interface UploadedFile {
  name: string;
  size: number;
}

export interface KPFormDocument {
  nama: string;
  nim: string;
  semester: string;
  alamat: string;
  telp: string;
  email: string;
  topik: string;
  dosen1: string;
  dosen2: string;
  company: string;
  companyAddress: string;
  city: string;
  companyContact: string;
  fieldSupervisor: string;
  tanggalPengajuan: string;
}

export interface LogbookEntry {
  id: string;
  tanggal: string;
  aktivitas: string;
  status: Status;
  catatanPembimbing?: string;
  accMahasiswa?: boolean;
}

export interface LogbookDetailItem extends LogbookEntry {
  namaMahasiswa?: string;
  nimMahasiswa?: string;
  bidangKerja?: string;
  prosesPenyelesaian?: string;
  luaranHasil?: string;
  fotoName?: string;
  fotoStorageKey?: string;
  fotoDataUrl?: string;
}

export type LogbookDetailMap = Record<string, Record<string, LogbookDetailItem>>;

export interface SubmitLogbookInput {
  tanggal: string;
  aktivitas: string;
  namaMahasiswa?: string;
  bidangKerja?: string;
  prosesPenyelesaian?: string;
  luaranHasil?: string;
  fotoName?: string;
  fotoFile?: File | null;
}

export interface KpGradeInfo {
  score?: string | number;
  gradeLetter?: string;
  curriculum?: '2019' | '2024';
  trackType?: 'NON_REKOGNISI' | 'REKOGNISI';
  jalurKp?: string;
  note?: string;
  gradedBy?: string;
}

export interface KartuBimbinganPeriod {
  tanggalMulai: string;
  tanggalSelesai: string;
  updatedAt?: string;
}

export interface LecturerQuotaInfo {
  name: string;
  maxQuota: number;
}

export interface StudentKP {
  nim: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  field: string;
  companyAddress: string;
  city: string;
  companyContact: string;
  fieldSupervisor: string;

  regStatus: Status;
  regData: Record<string, string>;
  regFormDoc?: KPFormDocument;
  regFiles: Record<string, UploadedFile>;
  regSubmittedAt?: string;
  regNote?: string;
  prodiApprovalStatus?: 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';
  assignedDosen?: string;
  kartuBimbinganPeriod?: KartuBimbinganPeriod;

  c1Status?: Status;
  c1Data?: Record<string, string>;
  c1Files?: Record<string, UploadedFile>;
  c1SubmittedAt?: string;
  c1Note?: string;

  c2Status?: Status;
  c2Data?: Record<string, string>;
  c2Files?: Record<string, UploadedFile>;
  c2SubmittedAt?: string;
  c2Note?: string;

  extStatus?: Status;
  extData?: Record<string, string>;
  extFiles?: Record<string, UploadedFile>;
  extSubmittedAt?: string;
  extNote?: string;

  logbookEntries?: LogbookEntry[];
  grade?: KpGradeInfo;
}

export interface KpNotification {
  id: string;
  target: 'staff' | 'mahasiswa' | 'prodi' | 'dosen';
  nim?: string;
  title: string;
  body: string;
  to?: string;
  at: string;
  read: boolean;
}

export interface Snapshot {
  nim: string;
  name: string;
  email: string;
  company: string;
  fieldSupervisor: string;
  regStatus: Status;
  regData: Record<string, string>;
  regFormDoc?: KPFormDocument;
  regSubmittedAt?: string;
  regNote?: string;
  prodiApprovalStatus?: 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';
  assignedDosen?: string;
  c1Status?: Status;
  c1Data?: Record<string, string>;
  c1SubmittedAt?: string;
  c1Note?: string;
  c2Status?: Status;
  c2Data?: Record<string, string>;
  c2SubmittedAt?: string;
  c2Note?: string;
  extStatus?: Status;
  extNote?: string;
  logbookEntries: LogbookEntry[];
  logbookDetails: Record<string, LogbookDetailItem>;
  grade?: KpGradeInfo;
  gradeDetail?: StoredKpGradePayload | null;
  notifications: KpNotification[];
  announcements: { id: string; title: string; body: string; at: string }[];
}

export const CITY_OPTIONS = [
  'Kota Bandung',
  'Kabupaten Bandung',
  'Kabupaten Bandung Barat',
  'Kota Cimahi',
  'Kota Bekasi',
  'Kabupaten Bekasi',
  'Kota Bogor',
  'Kabupaten Bogor',
  'Kota Depok',
  'Kota Sukabumi',
  'Kabupaten Sukabumi',
  'Kota Cirebon',
  'Kabupaten Cirebon',
  'Kabupaten Garut',
  'Kota Tasikmalaya',
  'Kabupaten Tasikmalaya',
  'Kabupaten Sumedang',
  'Kabupaten Karawang',
  'Kabupaten Purwakarta',
  'DKI Jakarta',
  'Kota Tangerang',
  'Kota Tangerang Selatan',
  'Kota Semarang',
  'Kota Yogyakarta',
  'Kota Surabaya',
  'Kota Malang',
  'Kota Denpasar',
];

export const DOSEN_QUOTAS: LecturerQuotaInfo[] = [
  { name: 'Rudi Hartono, M.T.', maxQuota: 4 },
  { name: 'Dr. Andi Wijaya, M.T.', maxQuota: 4 },
  { name: 'Ir. Dewi Lestari, M.Kom.', maxQuota: 4 },
  { name: 'Dr. Eng. Hannie, S.T., M.T.', maxQuota: 4 },
  { name: 'Dr. Widi Dewanto, S.T., M.Kom.', maxQuota: 4 },
  { name: 'Sri Widaningsih, S.T., M.T.', maxQuota: 3 },
  { name: 'Rizki B. Pratama, S.Kom., M.Kom.', maxQuota: 4 },
  { name: 'Nadia Kusuma Wardani, S.T., M.Kom.', maxQuota: 3 },
  { name: 'Fajar Nugraha, S.Kom., M.T.', maxQuota: 3 },
  { name: 'Dina Marlina, S.Si., M.T.', maxQuota: 3 },
  { name: 'Hendra Wijaya, S.T., M.Kom.', maxQuota: 3 },
];

export const DOSEN_OPTIONS = DOSEN_QUOTAS.map((d) => d.name);

const STORAGE_KEY = 'kp_students';
const NOTIF_KEY = 'kp_notifications';
const ANNOUNCEMENTS_KEY = 'kp_announcements_v1';
const LOGBOOK_DETAIL_KEY = 'kp_logbook_details';
const DRAFT_KEY = 'kp_draft';
const LOGBOOK_PHOTO_DB_NAME = 'kp_logbook_media_db';
const LOGBOOK_PHOTO_STORE = 'photos';

const delay = (ms = 300) => new Promise<void>((r) => setTimeout(r, ms));
const now = () => new Date().toISOString();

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

function safeWriteStorage(key: string, value: unknown): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Abaikan jika storage penuh atau tidak tersedia
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isStudentArray(value: unknown): value is StudentKP[] {
  return (
    Array.isArray(value) &&
    value.every((item) => isPlainObject(item) && typeof item.nim === 'string')
  );
}

function isNotificationArray(value: unknown): value is KpNotification[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        isPlainObject(item) &&
        typeof item.id === 'string' &&
        typeof item.target === 'string',
    )
  );
}

function isLogbookDetailMap(value: unknown): value is LogbookDetailMap {
  return isPlainObject(value);
}

export function loadKpDraft(): Record<string, string> {
  try {
    if (typeof window === 'undefined') return {};
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return {};
    const draft: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string') draft[k] = v;
    }
    return draft;
  } catch {
    return {};
  }
}

export function saveKpDraft(draft: Record<string, string>): void {
  try {
    if (typeof window === 'undefined') return;
    window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Abaikan jika sessionStorage penuh atau tidak tersedia
  }
}

export function isKpRekognisi(
  regData?: Record<string, string>,
  regStatus?: string,
  nim?: string,
): boolean {
  const regFields = regData
    ? [
        regData.jalurKp,
        regData.jenisKp,
        regData.jalur,
        regData.tipe,
        regData.program,
      ]
    : [];
  const draft = !regStatus || regStatus === 'NONE' ? loadKpDraft() : {};
  const draftMatches = !nim || !draft.nim || draft.nim === nim;
  const draftFields = draftMatches
    ? [draft.jalurKp, draft.jenisKp, draft.jalur, draft.tipe, draft.program]
    : [];
  const combined = [...regFields, ...draftFields]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return combined.includes('rekognisi') || combined.includes('pengakuan');
}

export function clearKpDraft(): void {
  try {
    if (typeof window === 'undefined') return;
    window.sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // Abaikan jika sessionStorage tidak tersedia
  }
}

function openLogbookPhotoDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia'));
      return;
    }
    const req = indexedDB.open(LOGBOOK_PHOTO_DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(LOGBOOK_PHOTO_STORE)) {
        req.result.createObjectStore(LOGBOOK_PHOTO_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveLogbookPhotoBlob(key: string, file: Blob): Promise<boolean> {
  try {
    const db = await openLogbookPhotoDb();
    return await new Promise<boolean>((resolve) => {
      const tx = db.transaction(LOGBOOK_PHOTO_STORE, 'readwrite');
      tx.objectStore(LOGBOOK_PHOTO_STORE).put(file, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    });
  } catch {
    return false;
  }
}

async function getLogbookPhotoBlob(key: string): Promise<Blob | null> {
  try {
    const db = await openLogbookPhotoDb();
    return await new Promise<Blob | null>((resolve) => {
      const tx = db.transaction(LOGBOOK_PHOTO_STORE, 'readonly');
      const req = tx.objectStore(LOGBOOK_PHOTO_STORE).get(key);
      req.onsuccess = () => resolve((req.result as Blob) || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

function blobToSafeImageDataUrl(blob: Blob): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onload = () => {
        const res = typeof reader.result === 'string' ? reader.result : '';
        resolve(res.startsWith('data:image/') ? res : null);
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    } catch {
      resolve(null);
    }
  });
}

export function loadKpLogbookDetails(nim: string): Record<string, LogbookDetailItem> {
  const all = safeReadStorage<LogbookDetailMap>(LOGBOOK_DETAIL_KEY, {}, isLogbookDetailMap);
  const perStudent = all[nim];
  return isPlainObject(perStudent) ? perStudent : {};
}

function saveKpLogbookDetailItem(nim: string, item: LogbookDetailItem): void {
  const all = safeReadStorage<LogbookDetailMap>(LOGBOOK_DETAIL_KEY, {}, isLogbookDetailMap);
  const { fotoDataUrl: _legacyDataUrl, ...lightweightItem } = item;
  const currentForNim = isPlainObject(all[nim]) ? all[nim] : {};
  all[nim] = {
    ...currentForNim,
    [item.id]: lightweightItem,
  };
  safeWriteStorage(LOGBOOK_DETAIL_KEY, all);
}

function makeStudent(nim: string, name: string, phoneSuffix: string): StudentKP {
  const localPart = name.trim().split(/\s+/)[0].toLowerCase();
  return {
    nim,
    name,
    email: `${localPart}@student.widyatama.ac.id`,
    phone: `0812345678${phoneSuffix}`,
    company: '',
    field: '',
    companyAddress: '',
    city: '',
    companyContact: '',
    fieldSupervisor: '',
    regStatus: 'NONE',
    regData: {},
    regFiles: {},
    prodiApprovalStatus: 'NONE',
    logbookEntries: [],
  };
}

const SEED_STUDENTS: StudentKP[] = [
  makeStudent('2210001', 'Budi Santoso', '90'),
  makeStudent('2210002', 'Siti Nurhaliza', '91'),
  makeStudent('2210003', 'Andi Wijaya', '92'),
  makeStudent('2210004', 'Dewi Lestari', '93'),
  makeStudent('2210005', 'Rudi Hartono', '94'),
];

export function loadKpStudents(): StudentKP[] {
  const existing = safeReadStorage<StudentKP[] | null>(
    STORAGE_KEY,
    null,
    (value): value is StudentKP[] => isStudentArray(value) && value.length > 0,
  );
  if (!existing) {
    safeWriteStorage(STORAGE_KEY, SEED_STUDENTS);
    return SEED_STUDENTS;
  }
  return existing;
}

export function saveKpStudents(students: StudentKP[]): void {
  safeWriteStorage(STORAGE_KEY, students);
}

function findOrCreateStudentIndex(students: StudentKP[], nim: string, fallbackName?: string): number {
  const idx = students.findIndex((s) => s.nim === nim);
  if (idx !== -1) return idx;
  students.push(makeStudent(nim, fallbackName || `Mahasiswa ${nim}`, '99'));
  return students.length - 1;
}

export function loadKpNotifications(): KpNotification[] {
  return safeReadStorage<KpNotification[]>(NOTIF_KEY, [], isNotificationArray);
}

export function saveKpNotifications(items: KpNotification[]): void {
  safeWriteStorage(NOTIF_KEY, items);
}

export function pushKpNotification(
  item: Omit<KpNotification, 'id' | 'at' | 'read'>,
): KpNotification {
  const list = loadKpNotifications();
  const next: KpNotification = {
    ...item,
    id: `kp-notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    at: now(),
    read: false,
  };
  saveKpNotifications([next, ...list]);
  return next;
}

export function markKpNotificationsRead(
  target: KpNotification['target'],
  nim?: string,
): void {
  const list = loadKpNotifications();
  const updated = list.map((n) => {
    if (n.target !== target) return n;
    if (target === 'mahasiswa' && nim && n.nim && n.nim !== nim) return n;
    return { ...n, read: true };
  });
  saveKpNotifications(updated);
}

export function markKpNotificationReadById(id: string): void {
  const list = loadKpNotifications();
  let changed = false;
  const updated = list.map((n) => {
    if (n.id === id && !n.read) {
      changed = true;
      return { ...n, read: true };
    }
    return n;
  });
  if (changed) saveKpNotifications(updated);
}

export function countAssignedDosenStudents(students: StudentKP[], dosenName: string): number {
  if (!dosenName) return 0;
  return students.filter((s) => {
    const chosen = s.assignedDosen || s.regData?.dosen || '';
    const isActiveOrApproved =
      s.prodiApprovalStatus === 'APPROVED' ||
      s.regStatus === 'APPROVED' ||
      s.regStatus === 'COMPLETED';
    return isActiveOrApproved && chosen.trim().toLowerCase() === dosenName.trim().toLowerCase();
  }).length;
}

const DEFAULT_ANNOUNCEMENTS = [
  {
    id: 'kp-a1',
    title: 'Batas pengumpulan laporan KP',
    body: 'Laporan KP hardcover diterima paling lambat 20 Desember 2026.',
    at: '2026-09-28',
  },
];

function isAnnouncementList(
  value: unknown,
): value is { id: string; title: string; body: string; at: string }[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        isPlainObject(item) &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        typeof item.body === 'string' &&
        typeof item.at === 'string',
    )
  );
}

export const kpApi = {
  async getSnapshot(nim: string): Promise<Snapshot> {
    await delay(200);
    const students = loadKpStudents();
    const me = students.find((s) => s.nim === nim);
    const notifications = loadKpNotifications().filter(
      (n) => n.target === 'mahasiswa' && (!n.nim || n.nim === nim),
    );
    const announcements = safeReadStorage(
      ANNOUNCEMENTS_KEY,
      DEFAULT_ANNOUNCEMENTS,
      isAnnouncementList,
    );

    return {
      nim,
      name: me?.name ?? 'Mahasiswa',
      email: me?.email ?? '',
      company: me?.company ?? '',
      fieldSupervisor: me?.fieldSupervisor ?? '',
      regStatus: me?.regStatus ?? 'NONE',
      regData: me?.regData ?? {},
      regFormDoc: me?.regFormDoc,
      regSubmittedAt: me?.regSubmittedAt,
      regNote: me?.regNote,
      prodiApprovalStatus: me?.prodiApprovalStatus ?? 'NONE',
      assignedDosen: me?.assignedDosen,
      c1Status: me?.c1Status,
      c1Data: me?.c1Data,
      c1SubmittedAt: me?.c1SubmittedAt,
      c1Note: me?.c1Note,
      c2Status: me?.c2Status,
      c2Data: me?.c2Data,
      c2SubmittedAt: me?.c2SubmittedAt,
      c2Note: me?.c2Note,
      extStatus: me?.extStatus,
      extNote: me?.extNote,
      logbookEntries: me?.logbookEntries ?? [],
      logbookDetails: loadKpLogbookDetails(nim),
      grade: me?.grade,
      gradeDetail: me ? getDetailedKpGrade(me.nim) : null,
      notifications,
      announcements,
    };
  },

  async submitRegistration(nim: string, data: Record<string, string>) {
    await delay();
    const students = loadKpStudents();
    const idx = findOrCreateStudentIndex(students, nim, data.nama);

    const {
      company = '',
      field = '',
      companyAddress = '',
      city = '',
      companyContact = '',
      fieldSupervisor = '',
      ...regData
    } = data;

    const regFormDoc: KPFormDocument = {
      nama: students[idx].name,
      nim: students[idx].nim,
      semester: regData.semester || '',
      alamat: regData.alamat || '',
      telp: regData.telp || '',
      email: regData.email || students[idx].email,
      topik: regData.judul || '',
      dosen1: regData.dosen || '',
      dosen2: regData.dosen2 || '-',
      company,
      companyAddress,
      city,
      companyContact,
      fieldSupervisor,
      tanggalPengajuan:
        regData.tanggalPengajuan ||
        new Date().toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }),
    };

    students[idx] = {
      ...students[idx],
      company,
      field,
      companyAddress,
      city,
      companyContact,
      fieldSupervisor,
      regStatus: 'PENDING',
      prodiApprovalStatus: 'NONE',
      regData: { ...regData, company, field, companyAddress, city, companyContact, fieldSupervisor },
      regFormDoc,
      regSubmittedAt: now(),
      regNote: undefined,
    };
    saveKpStudents(students);

    pushKpNotification({
      target: 'staff',
      nim,
      title: 'Pengajuan Pendaftaran KP',
      body: `${students[idx].name} (${nim}) mengajukan pendaftaran KP${
        company ? ` di ${company}` : ''
      }.`,
      to: `/app/verifikasi?nim=${encodeURIComponent(nim)}`,
    });
  },

  async submitCompletionStage1(nim: string, data: Record<string, string>) {
    await delay();
    const students = loadKpStudents();
    const idx = findOrCreateStudentIndex(students, nim);

    students[idx] = {
      ...students[idx],
      c1Status: 'PENDING',
      c1Data: data,
      c1SubmittedAt: now(),
      c1Note: undefined,
    };
    saveKpStudents(students);

    pushKpNotification({
      target: 'staff',
      nim,
      title: 'Pengajuan Penyelesaian KP Tahap 1',
      body: `${students[idx].name} (${nim}) mengunggah berkas penyelesaian Tahap 1.`,
      to: `/app/penyelesaian-kp?nim=${encodeURIComponent(nim)}`,
    });
  },

  async submitCompletionStage2(nim: string, data: Record<string, string>) {
    await delay();
    const students = loadKpStudents();
    const idx = findOrCreateStudentIndex(students, nim);

    students[idx] = {
      ...students[idx],
      c2Status: 'PENDING',
      c2Data: data,
      c2SubmittedAt: now(),
      c2Note: undefined,
    };
    saveKpStudents(students);

    pushKpNotification({
      target: 'staff',
      nim,
      title: 'Pengajuan Penyelesaian KP Tahap 2',
      body: `${students[idx].name} (${nim}) mengunggah berkas penyelesaian Tahap 2.`,
      to: `/app/penyelesaian-kp?nim=${encodeURIComponent(nim)}`,
    });
  },

  async saveKpGrade(
    nim: string,
    grade: KpGradeInfo,
  ): Promise<void> {
    await delay(200);
    const students = loadKpStudents();
    const idx = students.findIndex((s) => s.nim === nim);
    if (idx === -1) throw new Error('Mahasiswa tidak ditemukan.');

    students[idx] = {
      ...students[idx],
      grade: {
        ...students[idx].grade,
        ...grade,
      },
    };
    saveKpStudents(students);

    pushKpNotification({
      target: 'mahasiswa',
      nim,
      title: 'Nilai Kerja Praktek Tersedia',
      body: `Dosen pembimbing telah menginput nilai KP Anda (${grade.gradeLetter || '-'}${
        grade.score !== undefined && grade.score !== '' ? ` / ${grade.score}` : ''
      }).`,
      to: '/app/nilai',
    });
  },

  async decideCompletionByStaff(nim: string, approved: boolean) {
    await delay(250);
    const students = loadKpStudents();
    const idx = students.findIndex((s) => s.nim === nim);
    if (idx === -1) return;

    const current = students[idx];
    if (current.c2Status === 'PENDING') {
      students[idx] = {
        ...current,
        c2Status: approved ? 'COMPLETED' : 'REJECTED',
        regStatus: approved ? 'COMPLETED' : current.regStatus,
      };
    } else if (current.c1Status === 'PENDING') {
      students[idx] = {
        ...current,
        c1Status: approved ? 'APPROVED' : 'REJECTED',
      };
    }
    saveKpStudents(students);

    pushKpNotification({
      target: 'mahasiswa',
      nim,
      title: approved ? 'Penyelesaian KP Disetujui' : 'Penyelesaian KP Ditolak',
      body: approved
        ? 'Berkas penyelesaian KP Anda telah disetujui Staff.'
        : 'Berkas penyelesaian KP Anda ditolak, silakan periksa dan unggah ulang.',
      to: '/app/penyelesaian',
    });
  },

  async submitExtension(nim: string, data: Record<string, string>) {
    await delay();
    const students = loadKpStudents();
    const idx = findOrCreateStudentIndex(students, nim);

    students[idx] = {
      ...students[idx],
      extStatus: 'PENDING',
      extData: data,
      extSubmittedAt: now(),
      extNote: undefined,
    };
    saveKpStudents(students);

    pushKpNotification({
      target: 'staff',
      nim,
      title: 'Pengajuan Perpanjangan KP',
      body: `${students[idx].name} (${nim}) mengajukan perpanjangan KP: ${data.alasan || '-'}`,
      to: `/app/perpanjangan-kp?nim=${encodeURIComponent(nim)}`,
    });
  },

  async decideExtensionByStaff(nim: string, approved: boolean, note = '') {
    await delay(250);
    const students = loadKpStudents();
    const idx = students.findIndex((s) => s.nim === nim);
    if (idx === -1) return;

    students[idx] = {
      ...students[idx],
      extStatus: approved ? 'APPROVED' : 'REJECTED',
      extNote: approved ? undefined : note || 'Perlu dilengkapi',
    };
    saveKpStudents(students);

    pushKpNotification({
      target: 'mahasiswa',
      nim,
      title: approved ? 'Perpanjangan KP Disetujui' : 'Perpanjangan KP Ditolak',
      body: approved
        ? 'Pengajuan perpanjangan KP Anda telah disetujui.'
        : `Pengajuan perpanjangan KP Anda ditolak${note ? `: ${note}` : '.'}`,
      to: '/app/perpanjangan',
    });
  },

  async getLogbookPhotoDataUrl(detail: Pick<LogbookDetailItem, 'fotoStorageKey' | 'fotoDataUrl'>): Promise<string | null> {
    if (detail.fotoStorageKey) {
      const blob = await getLogbookPhotoBlob(detail.fotoStorageKey);
      if (blob) {
        const dataUrl = await blobToSafeImageDataUrl(blob);
        if (dataUrl) return dataUrl;
      }
    }
    if (detail.fotoDataUrl && detail.fotoDataUrl.startsWith('data:image/')) {
      return detail.fotoDataUrl;
    }
    return null;
  },

  async submitLogbookEntry(nim: string, entry: SubmitLogbookInput): Promise<LogbookEntry> {
    await delay(250);
    const students = loadKpStudents();
    const idx = findOrCreateStudentIndex(students, nim, entry.namaMahasiswa);
    const current = students[idx].logbookEntries ?? [];

    const nextEntry: LogbookEntry = {
      id: `lb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tanggal: entry.tanggal,
      aktivitas: entry.aktivitas,
      status: 'PENDING',
      accMahasiswa: false,
    };

    students[idx] = {
      ...students[idx],
      logbookEntries: [nextEntry, ...current],
    };
    saveKpStudents(students);

    let fotoStorageKey: string | undefined;
    if (entry.fotoFile) {
      const candidateKey = `kp-lb-photo-${nim}-${nextEntry.id}`;
      const saved = await saveLogbookPhotoBlob(candidateKey, entry.fotoFile);
      if (saved) fotoStorageKey = candidateKey;
    }

    const hasDetail = Boolean(
      entry.bidangKerja ||
        entry.prosesPenyelesaian ||
        entry.luaranHasil ||
        entry.fotoName ||
        entry.fotoFile ||
        entry.namaMahasiswa,
    );

    if (hasDetail) {
      saveKpLogbookDetailItem(nim, {
        ...nextEntry,
        namaMahasiswa: entry.namaMahasiswa || students[idx].name,
        nimMahasiswa: nim,
        bidangKerja: entry.bidangKerja,
        prosesPenyelesaian: entry.prosesPenyelesaian,
        luaranHasil: entry.luaranHasil,
        fotoName: entry.fotoName || entry.fotoFile?.name,
        fotoStorageKey,
      });
    }

    pushKpNotification({
      target: 'dosen',
      nim,
      title: 'Logbook KP Baru',
      body: `${students[idx].name} (${nim}) mengirim logbook tanggal ${entry.tanggal}.`,
      to: '/app/bimbingan',
    });

    return nextEntry;
  },

  async confirmLogbookByStudent(nim: string, entryId: string) {
    await delay(200);
    const students = loadKpStudents();
    const idx = findOrCreateStudentIndex(students, nim);
    const current = students[idx].logbookEntries ?? [];

    students[idx] = {
      ...students[idx],
      logbookEntries: current.map((item) =>
        item.id === entryId ? { ...item, accMahasiswa: true } : item,
      ),
    };
    saveKpStudents(students);
  },
};