import { type Status } from '../../../types';
import { API, getAuthToken, http } from '../../../lib/http';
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
  namaPic?: string;
  fotoName?: string;
  fotoFile?: File | null;
}

export interface KpGradeInfo {
  pendaftaranKpId?: number;
  score?: string | number;
  gradeLetter?: string;
  status?: string;
  formNilaiStatus?: string;
  signedByKaprodi?: string;
  kaprodiSignedAt?: string;
  komponen?: Array<{
    kode: string;
    nama: string;
    bobot: number;
    nilai: number | null;
  }>;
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

export interface DosenOption {
  id: number;
  nomor_induk?: string;
  name: string;
  email?: string;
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
  extData?: Record<string, string>;
  extSubmittedAt?: string;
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

interface BackendDosenRef {
  id: number;
  nomor_induk?: string | null;
  name?: string | null;
  email?: string | null;
}

interface BackendDokumenItem {
  id: number;
  jenis: string;
  nama_file: string;
  ukuran?: number;
  mime_type?: string;
}

interface BackendPendaftaranKP {
  id: number;
  status: string;
  catatan?: string | null;
  submitted_at?: string | null;
  mahasiswa?: {
    id: number;
    nomor_induk?: string | null;
    name?: string | null;
    email?: string | null;
  } | null;
  data_pribadi?: {
    alamat?: string | null;
    tempat_lahir?: string | null;
    tanggal_lahir?: string | null;
    email_widyatama?: string | null;
    nomor_telepon?: string | null;
    ipk?: string | number | null;
  } | null;
  data_kp?: {
    judul_kp?: string | null;
    jenis_kp?: string | null;
    angkatan?: number | null;
  } | null;
  perusahaan?: {
    nama?: string | null;
    bidang_usaha?: string | null;
    alamat?: string | null;
    kota?: string | null;
    kontak?: string | null;
    pembimbing_lapangan?: string | null;
  } | null;
  dosen_usulan?: {
    dosen_1?: BackendDosenRef | null;
    dosen_2?: BackendDosenRef | null;
  } | null;
  dosen_pembimbing?: BackendDosenRef | null;
  dokumen?: BackendDokumenItem[];
  penyelesaian?: BackendPenyelesaianItem[];
  perpanjangan?: BackendPerpanjanganItem[];
}

interface BackendPenilaianResponse {
  pendaftaran_kp_id?: number;
  jenis_kp?: string | null;
  pembimbing?: { id: number; nomor_induk?: string | null; name?: string | null } | null;
  skema?: { kode?: string | null; nama?: string | null } | null;
  status?: string;
  nilai_tersedia?: boolean;
  penilaian?: {
    nilai_akhir?: number | string | null;
    huruf?: string | null;
    status_khusus?: string | null;
    catatan?: string | null;
  } | null;
}

const SNAPSHOT_CACHE_TTL_MS = 20_000;
const snapshotCache = new Map<string, { data: Snapshot; fetchedAt: number }>();
const snapshotInFlight = new Map<string, Promise<Snapshot>>();

function invalidateSnapshotCache(nim?: string): void {
  if (nim) {
    snapshotCache.delete(nim);
    snapshotInFlight.delete(nim);
    return;
  }
  snapshotCache.clear();
  snapshotInFlight.clear();
}

if (typeof window !== 'undefined') {
  window.addEventListener('kp:logbook-mutated', () => {
    invalidateSnapshotCache();
  });
}

function deriveAngkatan(nim: string): number {
  const currentYear = new Date().getFullYear();
  const match = nim.trim().match(/^(\d{2})/);
  if (match) {
    const year = 2000 + Number(match[1]);
    if (year >= 2000 && year <= currentYear + 1) return year;
  }
  return currentYear;
}

interface BackendPenyelesaianItem {
  id: number;
  tahap: number;
  status: string;
  catatan?: string | null;
  submitted_at?: string | null;
  dokumen?: BackendDokumenItem[];
}

interface BackendPenyelesaianResponse {
  tahap_1?: BackendPenyelesaianItem | null;
  tahap_2?: BackendPenyelesaianItem | null;
  kp_selesai?: boolean;
}

interface BackendPerpanjanganItem {
  id: number;
  alasan?: string | null;
  durasi_bulan?: number | null;
  status: string;
  catatan?: string | null;
  submitted_at?: string | null;
  created_at?: string | null;
  dokumen?: BackendDokumenItem[];
}

function mapDokumenToRecord(
  dokumen: BackendDokumenItem[] | undefined,
  keyMap: Record<string, string>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const doc of dokumen ?? []) {
    const mappedKey = keyMap[doc.jenis] ?? doc.jenis;
    if (mappedKey) {
      out[mappedKey] = doc.nama_file;
      out[`${mappedKey}DocId`] = String(doc.id);
    }
  }
  return out;
}

interface BackendLogbookRow {
  id: number | string;
  pendaftaran_kp_id?: number;
  tanggal?: string;
  bidang_kerja?: string;
  deskripsi_kegiatan?: string;
  proses_penyelesaian?: string | null;
  luaran_hasil?: string;
  nama_pic?: string;
  status?: Status;
  catatan?: string | null;
}

function mapBackendLogbookRow(
  row: BackendLogbookRow,
  nim: string,
  studentName: string,
): { entry: LogbookEntry; detail: LogbookDetailItem } {
  const id = String(row.id);
  const entry: LogbookEntry = {
    id,
    tanggal: row.tanggal ?? '',
    aktivitas: row.deskripsi_kegiatan ?? '',
    status: row.status ?? 'PENDING',
    catatanPembimbing: row.catatan ?? undefined,
    accMahasiswa: false,
  };
  const detail: LogbookDetailItem = {
    ...entry,
    namaMahasiswa: studentName,
    nimMahasiswa: nim,
    bidangKerja: row.bidang_kerja ?? '',
    prosesPenyelesaian: row.proses_penyelesaian ?? '',
    luaranHasil: row.luaran_hasil ?? '',
  };
  return { entry, detail };
}

function mapBackendPendaftaranToSnapshot(
  nim: string,
  p: BackendPendaftaranKP | null,
  notifications: KpNotification[],
  announcements: { id: string; title: string; body: string; at: string }[],
  penilaianRes?: BackendPenilaianResponse | null,
  logbookRows?: BackendLogbookRow[],
): Snapshot {
  if (!p) {
    return {
      nim,
      name: '',
      email: '',
      company: '',
      fieldSupervisor: '',
      regStatus: 'NONE',
      regData: {},
      logbookEntries: [],
      logbookDetails: {},
      notifications,
      announcements,
    };
  }

  const mhsName = p.mahasiswa?.name || '';
  const mhsNim = p.mahasiswa?.nomor_induk || nim;
  const email = p.data_pribadi?.email_widyatama || p.mahasiswa?.email || '';
  const company = p.perusahaan?.nama || '';
  const fieldSupervisor = p.perusahaan?.pembimbing_lapangan || '';
  const dosen1 = p.dosen_usulan?.dosen_1?.name || '';
  const dosen2 = p.dosen_usulan?.dosen_2?.name || '';

  const regData: Record<string, string> = {
    jalurKp: p.data_kp?.jenis_kp === 'rekognisi' ? 'Magang Rekognisi' : 'Magang',
    ipk: p.data_pribadi?.ipk != null ? String(p.data_pribadi.ipk) : '',
    ttl: p.data_pribadi?.tempat_lahir || '',
    tgl: p.data_pribadi?.tanggal_lahir || '',
    email,
    telp: p.data_pribadi?.nomor_telepon || '',
    alamat: p.data_pribadi?.alamat || '',
    judul: p.data_kp?.judul_kp || '',
    dosen: dosen1,
    dosen2,
    company,
    field: p.perusahaan?.bidang_usaha || '',
    companyAddress: p.perusahaan?.alamat || '',
    city: p.perusahaan?.kota || '',
    companyContact: p.perusahaan?.kontak || '',
    fieldSupervisor,
  };

  for (const doc of p.dokumen ?? []) {
    if (doc.jenis) {
      regData[doc.jenis] = doc.nama_file;
      regData[`${doc.jenis}DocId`] = String(doc.id);
    }
  }

  const regFormDoc: KPFormDocument = {
    nama: mhsName,
    nim: mhsNim,
    semester: '',
    alamat: p.data_pribadi?.alamat || '',
    telp: p.data_pribadi?.nomor_telepon || '',
    email,
    topik: p.data_kp?.judul_kp || '',
    dosen1,
    dosen2: dosen2 || '-',
    company,
    companyAddress: p.perusahaan?.alamat || '',
    city: p.perusahaan?.kota || '',
    companyContact: p.perusahaan?.kontak || '',
    fieldSupervisor,
    tanggalPengajuan: p.submitted_at ? p.submitted_at.slice(0, 10) : '',
  };

  const latestExt = (p.perpanjangan ?? []).reduce<BackendPerpanjanganItem | undefined>(
    (best, cur) => (!best || cur.id > best.id ? cur : best),
    undefined,
  );
  const extStatus = latestExt?.status as Status | undefined;
  const extNote = latestExt?.catatan ?? undefined;
  const extData: Record<string, string> | undefined = latestExt
    ? {
        alasan: latestExt.alasan || '',
        durasi_bulan: String(latestExt.durasi_bulan ?? 1),
        ...mapDokumenToRecord(latestExt.dokumen, {
          scan_perpanjangan: 'kartuBimbingan',
          kartuBimbingan: 'kartuBimbingan',
          frsSemesterDepan: 'frsSemesterDepan',
          buktiPembayaran: 'buktiPembayaran',
        }),
      }
    : undefined;

  const tahap1 = (p.penyelesaian ?? []).find((item) => Number(item.tahap) === 1) ?? null;
  const tahap2 = (p.penyelesaian ?? []).find((item) => Number(item.tahap) === 2) ?? null;
  const c1Data = tahap1
    ? mapDokumenToRecord(tahap1.dokumen, {
        laporan_kp: 'laporanFile',
        scan_kartu_bimbingan: 'kartuBimbinganBolakBalik',
        scan_kuesioner: 'kuesionerPembimbingLapangan',
      })
    : undefined;
  const c2Data = tahap2
    ? mapDokumenToRecord(tahap2.dokumen, {
        scan_tanda_terima: 'suratTandaTerimaPerpus',
        laporan_final: 'fileScanPerpus',
      })
    : undefined;

  const grade: KpGradeInfo | undefined =
    penilaianRes?.nilai_tersedia && penilaianRes.penilaian
      ? {
          score:
            penilaianRes.penilaian.nilai_akhir ??
            penilaianRes.penilaian.status_khusus ??
            '',
          gradeLetter: penilaianRes.penilaian.huruf ?? undefined,
          curriculum: penilaianRes.skema?.kode?.includes('2019') ? '2019' : '2024',
          trackType:
            (penilaianRes.jenis_kp ?? p.data_kp?.jenis_kp) === 'rekognisi'
              ? 'REKOGNISI'
              : 'NON_REKOGNISI',
          note: penilaianRes.penilaian.catatan ?? undefined,
          gradedBy:
            penilaianRes.pembimbing?.name ??
            p.dosen_pembimbing?.name ??
            undefined,
        }
      : undefined;

  const localLogbookDetails = loadKpLogbookDetails(mhsNim);
  const logbookEntries: LogbookEntry[] = [];
  const logbookDetails: Record<string, LogbookDetailItem> = { ...localLogbookDetails };

  for (const row of logbookRows ?? []) {
    const mapped = mapBackendLogbookRow(row, mhsNim, mhsName);
    logbookEntries.push(mapped.entry);
    logbookDetails[mapped.entry.id] = {
      ...(localLogbookDetails[mapped.entry.id] || {}),
      ...mapped.detail,
    };
  }

  return {
    nim: mhsNim,
    name: mhsName,
    email,
    company,
    fieldSupervisor,
    regStatus: (p.status as Status) || 'NONE',
    regData,
    regFormDoc,
    regSubmittedAt: p.submitted_at ?? undefined,
    regNote: p.catatan ?? undefined,
    prodiApprovalStatus: p.dosen_pembimbing ? 'APPROVED' : 'NONE',
    assignedDosen: p.dosen_pembimbing?.name ?? undefined,
    c1Status: (tahap1?.status as Status | undefined) ?? undefined,
    c1Data,
    c1SubmittedAt: tahap1?.submitted_at ?? undefined,
    c1Note: tahap1?.catatan ?? undefined,
    c2Status: (tahap2?.status as Status | undefined) ?? undefined,
    c2Data,
    c2SubmittedAt: tahap2?.submitted_at ?? undefined,
    c2Note: tahap2?.catatan ?? undefined,
    extStatus,
    extData,
    extSubmittedAt: latestExt?.submitted_at ?? latestExt?.created_at ?? undefined,
    extNote,
    logbookEntries,
    logbookDetails,
    grade,
    notifications,
    announcements,
  };
}

export const kpApi = {
  async getDosenOptions(): Promise<DosenOption[]> {
    const res = await http<{ success: boolean; data: DosenOption[] }>('/dosen');
    return Array.isArray(res.data) ? res.data : [];
  },

  async getCityOptions(query: string): Promise<string[]> {
    const q = query.trim();
    if (!q) return CITY_OPTIONS;
    const res = await http<{ success: boolean; data: string[] }>(
      `/kota?q=${encodeURIComponent(q)}&limit=15`,
    );
    return Array.isArray(res.data) ? res.data : [];
  },

  async fetchDocumentBlobUrl(docId: string | number): Promise<string> {
    const token = getAuthToken();
    const res = await fetch(`${API}/kp/dokumen/${docId}/download`, {
      headers: {
        Accept: 'application/pdf,application/octet-stream,*/*',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    if (!res.ok) {
      throw new Error(`Gagal mengunduh dokumen (${res.status}).`);
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  getCachedSnapshot(nim?: string): Snapshot | null {
    if (!nim) return null;
    return snapshotCache.get(nim)?.data ?? null;
  },

  invalidateSnapshot(nim?: string): void {
    invalidateSnapshotCache(nim);
  },

  async getSnapshot(nim: string, opts?: { force?: boolean }): Promise<Snapshot> {
    const force = Boolean(opts?.force);
    const cached = snapshotCache.get(nim);
    if (!force && cached && Date.now() - cached.fetchedAt < SNAPSHOT_CACHE_TTL_MS) {
      return cached.data;
    }

    if (force) {
      snapshotInFlight.delete(nim);
    } else {
      const existing = snapshotInFlight.get(nim);
      if (existing) return existing;
    }

    const promise = (async () => {
      const notifications = loadKpNotifications().filter(
        (n) => n.target === 'mahasiswa' && (!n.nim || n.nim === nim),
      );
      const announcements = safeReadStorage(
        ANNOUNCEMENTS_KEY,
        DEFAULT_ANNOUNCEMENTS,
        isAnnouncementList,
      );

      const [pendaftaranRes, penilaianRes, logbookRes] = await Promise.all([
        http<{ success: boolean; data: BackendPendaftaranKP | null }>('/kp/pendaftaran'),
        http<{ success: boolean; data: BackendPenilaianResponse | null }>('/kp/penilaian').catch(
          () => ({ success: false, data: null }),
        ),
        http<{ success: boolean; data: BackendLogbookRow[] }>('/kp/logbook').catch(() => ({
          success: false,
          data: [],
        })),
      ]);

      const snap = mapBackendPendaftaranToSnapshot(
        nim,
        pendaftaranRes.data ?? null,
        notifications,
        announcements,
        penilaianRes.data ?? null,
        Array.isArray(logbookRes.data) ? logbookRes.data : [],
      );
      snapshotCache.set(nim, { data: snap, fetchedAt: Date.now() });
      return snap;
    })().finally(() => {
      snapshotInFlight.delete(nim);
    });

    snapshotInFlight.set(nim, promise);
    return promise;
  },

  async submitRegistration(
    nim: string,
    data: Record<string, string>,
    files?: Record<string, File>,
    dosenOptions?: DosenOption[],
  ) {
    const list = dosenOptions && dosenOptions.length > 0
      ? dosenOptions
      : await kpApi.getDosenOptions();

    const findDosenId = (name?: string): number | null => {
      const target = (name || '').trim().toLowerCase();
      if (!target) return null;
      const found = list.find((d) => d.name.trim().toLowerCase() === target);
      return found ? found.id : null;
    };

    const dosen1Id = findDosenId(data.dosen);
    if (!dosen1Id) {
      throw new Error('Usulan Dosen Pembimbing 1 tidak ditemukan di daftar dosen.');
    }
    const dosen2Id = findDosenId(data.dosen2);

    const jenisKp = (data.jalurKp || '').toLowerCase().includes('rekognisi')
      ? 'rekognisi'
      : 'non_rekognisi';

    const created = await http<{ success: boolean; data: { id: number } }>(
      '/kp/pendaftaran',
      {
        method: 'POST',
        body: JSON.stringify({
          alamat: data.alamat || '',
          tempat_lahir: data.ttl || '',
          tanggal_lahir: data.tgl || '',
          email_widyatama: data.email || '',
          nomor_telepon: data.telp || '',
          ipk: Number(data.ipk),
          judul_kp: data.judul || '',
          jenis_kp: jenisKp,
          angkatan: deriveAngkatan(nim),
          dosen_usulan_1_id: dosen1Id,
          dosen_usulan_2_id: dosen2Id && dosen2Id !== dosen1Id ? dosen2Id : null,
          nama_perusahaan: data.company || '',
          bidang_usaha: data.field || '',
          alamat_perusahaan: data.companyAddress || '',
          kota: data.city || '',
          kontak_perusahaan: data.companyContact || '',
          pembimbing_lapangan: data.fieldSupervisor || '',
        }),
      },
    );

    const pendaftaranId = created.data?.id;
    if (pendaftaranId && files) {
      for (const jenis of ['transkrip', 'krs', 'bayar'] as const) {
        const file = files[jenis];
        if (!file) continue;
        const formData = new FormData();
        formData.append('jenis', jenis);
        formData.append('file', file);
        await http(`/kp/pendaftaran/${pendaftaranId}/dokumen`, {
          method: 'POST',
          body: formData,
        });
      }
    }
    invalidateSnapshotCache(nim);
  },

  async submitCompletionStage1(
    _nim: string,
    _data: Record<string, string>,
    files?: Record<string, File>,
  ) {
    const formData = new FormData();
    if (files?.laporanFile) formData.append('laporan', files.laporanFile);
    if (files?.kartuBimbinganBolakBalik) {
      formData.append('kartu_bimbingan', files.kartuBimbinganBolakBalik);
    }
    if (files?.kuesionerPembimbingLapangan) {
      formData.append('kuesioner', files.kuesionerPembimbingLapangan);
    }

    await http('/kp/penyelesaian/tahap-1', {
      method: 'POST',
      body: formData,
    });
    invalidateSnapshotCache(_nim);
  },

  async submitCompletionStage2(
    _nim: string,
    _data: Record<string, string>,
    files?: Record<string, File>,
  ) {
    const formData = new FormData();
    if (files?.suratTandaTerimaPerpus) {
      formData.append('tanda_terima', files.suratTandaTerimaPerpus);
    }
    if (files?.fileScanPerpus) {
      formData.append('laporan_final', files.fileScanPerpus);
    }

    await http('/kp/penyelesaian/tahap-2', {
      method: 'POST',
      body: formData,
    });
    invalidateSnapshotCache(_nim);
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

  async submitExtension(
    _nim: string,
    data: Record<string, string>,
    files?: Record<string, File>,
  ) {
    const created = await http<{ success: boolean; data: { id: number } }>(
      '/kp/perpanjangan',
      {
        method: 'POST',
        body: JSON.stringify({
          alasan: data.alasan || '',
          durasi_bulan: data.durasi_bulan ? Number(data.durasi_bulan) : 1,
        }),
      },
    );

    const perpanjanganId = created.data?.id;
    if (perpanjanganId && files) {
      for (const jenis of ['kartuBimbingan', 'frsSemesterDepan', 'buktiPembayaran'] as const) {
        const file = files[jenis];
        if (!file) continue;
        const formData = new FormData();
        formData.append('jenis', jenis);
        formData.append('file', file);
        await http(`/kp/perpanjangan/${perpanjanganId}/dokumen`, {
          method: 'POST',
          body: formData,
        });
      }
    }
    invalidateSnapshotCache(_nim);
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

  async fetchLogbookPdfUrl(): Promise<string> {
    const token = getAuthToken();
    const res = await fetch(`${API}/kp/logbook/pdf`, {
      headers: {
        Accept: 'application/pdf,application/octet-stream,*/*',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    if (!res.ok) {
      let msg = `Gagal mengunduh PDF logbook (${res.status}).`;
      try {
        const json = (await res.json()) as { message?: string };
        if (json?.message) msg = json.message;
      } catch {
        // ignore non-JSON body
      }
      throw new Error(msg);
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  async submitLogbookEntry(nim: string, entry: SubmitLogbookInput): Promise<LogbookEntry> {
    const res = await http<{ success?: boolean; data?: BackendLogbookRow }>('/kp/logbook', {
      method: 'POST',
      body: JSON.stringify({
        tanggal: entry.tanggal,
        bidang_kerja: entry.bidangKerja || '',
        deskripsi_kegiatan: entry.aktivitas,
        proses_penyelesaian: entry.prosesPenyelesaian || null,
        luaran_hasil: entry.luaranHasil || '',
        ...(entry.namaPic ? { nama_pic: entry.namaPic } : {}),
      }),
    });

    const row = res?.data;
    if (!row || typeof row.id === 'undefined') {
      throw new Error('Respons logbook dari server tidak valid.');
    }

    const mapped = mapBackendLogbookRow(row, nim, entry.namaMahasiswa || '');
    const nextEntry = mapped.entry;

    let fotoStorageKey: string | undefined;
    if (entry.fotoFile) {
      const candidateKey = `kp-lb-photo-${nim}-${nextEntry.id}`;
      const saved = await saveLogbookPhotoBlob(candidateKey, entry.fotoFile);
      if (saved) fotoStorageKey = candidateKey;
    }

    if (entry.fotoName || entry.fotoFile) {
      saveKpLogbookDetailItem(nim, {
        ...mapped.detail,
        fotoName: entry.fotoName || entry.fotoFile?.name,
        fotoStorageKey,
      });
    }

    invalidateSnapshotCache(nim);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('kp:logbook-mutated'));
    }

    return nextEntry;
  },
};