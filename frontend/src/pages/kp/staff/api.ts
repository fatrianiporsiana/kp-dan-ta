import { API, getAuthToken, http } from '../../../lib/http';
import {
  DOSEN_QUOTAS,
  countAssignedDosenStudents,
  loadKpLogbookDetails,
  loadKpNotifications,
  loadKpStudents,
  pushKpNotification,
  saveKpStudents,
  type KartuBimbinganPeriod,
  type KpNotification,
  type LogbookDetailItem,
  type ReviewStatus,
  type StudentKP,
  type UploadedFile,
} from '../mahasiswa/api';

export type {
  KartuBimbinganPeriod,
  KpNotification,
  LogbookDetailItem,
  ReviewStatus,
  StudentKP,
  UploadedFile,
};
export { DOSEN_QUOTAS, countAssignedDosenStudents, loadKpNotifications };
export {
  buildPenilaianDocumentHtml,
  downloadPenilaianPdf,
  resolveKpGradeDocument,
  type StoredKpGradePayload,
} from '../dosen/penilaianKp';

/* ───────────────────────── Konstanta Storage & Event ───────────────────────── */

export const KP_DOC_SETTINGS_STORAGE_KEY = 'kp_document_settings_v1';
export const KP_DOC_SETTINGS_UPDATED_EVENT = 'kp-doc-settings-updated';

export const KP_ANNOUNCEMENTS_STORAGE_KEY = 'kp_announcements_v1';
export const KP_ANNOUNCEMENTS_UPDATED_EVENT = 'kp-announcements-updated';

export const MAX_WORD_TEMPLATE_MB = 2;

/* ───────────────────────── Tipe Data Staff ───────────────────────── */

export interface UploadedTemplateMeta {
  name: string;
  size: number;
  type: string;
  dataUrl: string;
  updatedAt: string;
}

export interface KpDocumentSettings {
  tanggalMulaiBimbingan: string;
  tanggalSelesaiBimbingan: string;
  tanggalMulaiPenyelesaian: string;
  tanggalSelesaiPenyelesaian: string;
  /** Alias tanggal akhir untuk kompatibilitas pembaca lama */
  batasWaktuBimbingan: string;
  /** Alias tanggal akhir untuk kompatibilitas pembaca lama */
  batasWaktuPenyelesaian: string;
  templateFormKp?: UploadedTemplateMeta;
  templateKuesioner?: UploadedTemplateMeta;
}

export interface KpAnnouncement {
  id: string;
  title: string;
  body: string;
  at: string;
}

export type CompletionStage =
  | 'NONE'
  | 'STAGE_1_PENDING'
  | 'STAGE_1_REJECTED'
  | 'WAITING_STAGE_2'
  | 'STAGE_2_PENDING'
  | 'STAGE_2_REJECTED'
  | 'COMPLETED';

export interface StaffSnapshot {
  staff: {
    name: string;
  };
  stats: {
    pendingRegistration: number;
    pendingCompletion: number;
    pendingExtension: number;
    completedKP: number;
  };
  students: StudentKP[];
  notifications: KpNotification[];
  documentSettings: KpDocumentSettings;
  announcements: KpAnnouncement[];
}

export const DEFAULT_KP_DOC_SETTINGS: KpDocumentSettings = {
  tanggalMulaiBimbingan: '2026-12-01',
  tanggalSelesaiBimbingan: '2027-05-30',
  tanggalMulaiPenyelesaian: '2027-06-01',
  tanggalSelesaiPenyelesaian: '2027-06-30',
  batasWaktuBimbingan: '2027-05-30',
  batasWaktuPenyelesaian: '2027-06-30',
};

export const DEFAULT_KP_ANNOUNCEMENTS: KpAnnouncement[] = [
  {
    id: 'kp-a1',
    title: 'Batas pengumpulan laporan KP',
    body: 'Laporan KP hardcover diterima paling lambat 20 Desember 2026.',
    at: '2026-09-28',
  },
];

/* ───────────────────────── Helper Storage Aman & Validasi ───────────────────────── */

const VALID_STATUSES: ReadonlySet<ReviewStatus> = new Set([
  'NONE',
  'PENDING',
  'IN_REVIEW',
  'REJECTED',
  'APPROVED',
  'COMPLETED',
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidStatus(value: unknown): value is ReviewStatus {
  return typeof value === 'string' && VALID_STATUSES.has(value as ReviewStatus);
}

type StorageWriteResult = { ok: true } | { ok: false; error: string };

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

function dispatchBrowserEvent(eventName: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(eventName));
    }
  } catch {
    // Abaikan jika event dispatch gagal
  }
}

function normalizeStringRecord(value: unknown): Record<string, string> {
  if (!isPlainObject(value)) return {};
  const result: Record<string, string> = {};
  for (const [k, v] of Object.entries(value)) {
    if (typeof v === 'string') result[k] = v;
  }
  return result;
}

function normalizeKartuPeriod(value: unknown): KartuBimbinganPeriod | undefined {
  if (!isPlainObject(value)) return undefined;
  if (!isNonEmptyString(value.tanggalMulai) || !isNonEmptyString(value.tanggalSelesai)) {
    return undefined;
  }
  return {
    tanggalMulai: value.tanggalMulai.trim(),
    tanggalSelesai: value.tanggalSelesai.trim(),
    updatedAt: isNonEmptyString(value.updatedAt) ? value.updatedAt.trim() : undefined,
  };
}

function normalizeStudentRecord(student: StudentKP): StudentKP {
  return {
    ...student,
    regStatus: isValidStatus(student.regStatus) ? student.regStatus : 'NONE',
    regData: normalizeStringRecord(student.regData),
    regFiles: isPlainObject(student.regFiles) ? student.regFiles : {},
    kartuBimbinganPeriod: normalizeKartuPeriod(student.kartuBimbinganPeriod),
    c1Status: isValidStatus(student.c1Status) ? student.c1Status : undefined,
    c1Data: isPlainObject(student.c1Data) ? normalizeStringRecord(student.c1Data) : undefined,
    c2Status: isValidStatus(student.c2Status) ? student.c2Status : undefined,
    c2Data: isPlainObject(student.c2Data) ? normalizeStringRecord(student.c2Data) : undefined,
    extStatus: isValidStatus(student.extStatus) ? student.extStatus : undefined,
    extData: isPlainObject(student.extData) ? normalizeStringRecord(student.extData) : undefined,
  };
}

function readStudents(): StudentKP[] {
  return loadKpStudents()
    .filter((item): item is StudentKP => isPlainObject(item) && isNonEmptyString(item.nim))
    .map(normalizeStudentRecord);
}

function writeStudents(students: StudentKP[]): void {
  saveKpStudents(students.map(normalizeStudentRecord));
}

function isUploadedTemplateMeta(value: unknown): value is UploadedTemplateMeta {
  if (!isPlainObject(value)) return false;
  return (
    isNonEmptyString(value.name) &&
    typeof value.size === 'number' &&
    Number.isFinite(value.size) &&
    value.size >= 0 &&
    typeof value.type === 'string' &&
    typeof value.dataUrl === 'string' &&
    typeof value.updatedAt === 'string'
  );
}

export function isValidDateRange(startIso?: string, endIso?: string): boolean {
  const start = (startIso || '').trim();
  const end = (endIso || '').trim();
  if (!start || !end) return false;
  const startDate = new Date(`${start}T00:00:00`);
  const endDate = new Date(`${end}T00:00:00`);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return false;
  }
  return endDate.getTime() >= startDate.getTime();
}

function normalizeKpDocumentSettings(raw: unknown): KpDocumentSettings {
  if (!isPlainObject(raw)) {
    return { ...DEFAULT_KP_DOC_SETTINGS };
  }

  const tanggalMulaiBimbingan = isNonEmptyString(raw.tanggalMulaiBimbingan)
    ? raw.tanggalMulaiBimbingan.trim()
    : DEFAULT_KP_DOC_SETTINGS.tanggalMulaiBimbingan;

  const tanggalSelesaiBimbingan = isNonEmptyString(raw.tanggalSelesaiBimbingan)
    ? raw.tanggalSelesaiBimbingan.trim()
    : isNonEmptyString(raw.batasWaktuBimbingan)
    ? raw.batasWaktuBimbingan.trim()
    : DEFAULT_KP_DOC_SETTINGS.tanggalSelesaiBimbingan;

  const tanggalMulaiPenyelesaian = isNonEmptyString(raw.tanggalMulaiPenyelesaian)
    ? raw.tanggalMulaiPenyelesaian.trim()
    : DEFAULT_KP_DOC_SETTINGS.tanggalMulaiPenyelesaian;

  const tanggalSelesaiPenyelesaian = isNonEmptyString(raw.tanggalSelesaiPenyelesaian)
    ? raw.tanggalSelesaiPenyelesaian.trim()
    : isNonEmptyString(raw.batasWaktuPenyelesaian)
    ? raw.batasWaktuPenyelesaian.trim()
    : DEFAULT_KP_DOC_SETTINGS.tanggalSelesaiPenyelesaian;

  return {
    tanggalMulaiBimbingan,
    tanggalSelesaiBimbingan,
    tanggalMulaiPenyelesaian,
    tanggalSelesaiPenyelesaian,
    batasWaktuBimbingan: tanggalSelesaiBimbingan,
    batasWaktuPenyelesaian: tanggalSelesaiPenyelesaian,
    templateFormKp: isUploadedTemplateMeta(raw.templateFormKp)
      ? raw.templateFormKp
      : undefined,
    templateKuesioner: isUploadedTemplateMeta(raw.templateKuesioner)
      ? raw.templateKuesioner
      : undefined,
  };
}

function isKpAnnouncement(value: unknown): value is KpAnnouncement {
  if (!isPlainObject(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.title) &&
    isNonEmptyString(value.body) &&
    isNonEmptyString(value.at)
  );
}

function isKpAnnouncementArray(value: unknown): value is KpAnnouncement[] {
  return Array.isArray(value) && value.every(isKpAnnouncement);
}

/* ───────────────────────── Pengaturan Dokumen & Pengumuman KP ───────────────────────── */

export function formatTanggalIndo(isoDate?: string): string {
  const clean = (isoDate || '').trim();
  if (!clean) return '-';
  const parsed = new Date(`${clean}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return clean;
  return parsed.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatRentangTanggalIndo(startIso?: string, endIso?: string): string {
  const start = (startIso || '').trim();
  const end = (endIso || '').trim();
  if (start && end) {
    return `${formatTanggalIndo(start)} s/d ${formatTanggalIndo(end)}`;
  }
  if (start) return formatTanggalIndo(start);
  if (end) return formatTanggalIndo(end);
  return '-';
}

export function getKpDocumentSettings(): KpDocumentSettings {
  const raw = safeReadStorage<unknown>(KP_DOC_SETTINGS_STORAGE_KEY, null);
  return normalizeKpDocumentSettings(raw);
}

export function saveKpDocumentSettings(next: KpDocumentSettings): KpDocumentSettings {
  const normalized = normalizeKpDocumentSettings({
    ...next,
    batasWaktuBimbingan: next.tanggalSelesaiBimbingan || next.batasWaktuBimbingan,
    batasWaktuPenyelesaian: next.tanggalSelesaiPenyelesaian || next.batasWaktuPenyelesaian,
  });
  const writeResult = safeWriteStorage(KP_DOC_SETTINGS_STORAGE_KEY, normalized);
  if (!writeResult.ok) {
    throw new Error(writeResult.error);
  }
  dispatchBrowserEvent(KP_DOC_SETTINGS_UPDATED_EVENT);
  return normalized;
}

export function resetKpDocumentSettings(): KpDocumentSettings {
  const removeResult = safeRemoveStorage(KP_DOC_SETTINGS_STORAGE_KEY);
  if (!removeResult.ok) {
    throw new Error(removeResult.error);
  }
  dispatchBrowserEvent(KP_DOC_SETTINGS_UPDATED_EVENT);
  return { ...DEFAULT_KP_DOC_SETTINGS };
}

const DOC_MIME = 'application/msword';
const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const OLE_CFB_MAGIC = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1] as const;

function hasZipPkMagic(bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false;
  return (
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    ((bytes[2] === 0x03 && bytes[3] === 0x04) ||
      (bytes[2] === 0x05 && bytes[3] === 0x06) ||
      (bytes[2] === 0x07 && bytes[3] === 0x08))
  );
}

function hasOleCfbMagic(bytes: Uint8Array): boolean {
  if (bytes.length < OLE_CFB_MAGIC.length) return false;
  return OLE_CFB_MAGIC.every((byte, idx) => bytes[idx] === byte);
}

export async function isWordTemplateFile(file: File): Promise<boolean> {
  const lowerName = file.name.trim().toLowerCase();
  const isDocxCandidate =
    lowerName.endsWith('.docx') || (!lowerName.endsWith('.doc') && file.type === DOCX_MIME);
  const isDocCandidate =
    lowerName.endsWith('.doc') || (!lowerName.endsWith('.docx') && file.type === DOC_MIME);

  if (!isDocxCandidate && !isDocCandidate) return false;

  try {
    const buffer = await file.slice(0, 8).arrayBuffer();
    const bytes = new Uint8Array(buffer);
    if (isDocxCandidate && hasZipPkMagic(bytes)) return true;
    if (isDocCandidate && hasOleCfbMagic(bytes)) return true;
    return false;
  } catch {
    return false;
  }
}

export function readFileAsTemplateMeta(file: File): Promise<UploadedTemplateMeta> {
  if (file.size > MAX_WORD_TEMPLATE_MB * 1024 * 1024) {
    return Promise.reject(
      new Error(`Ukuran file template maksimal ${MAX_WORD_TEMPLATE_MB} MB.`),
    );
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve({
        name: file.name,
        size: file.size,
        type: file.type || 'application/octet-stream',
        dataUrl: String(reader.result || ''),
        updatedAt: new Date().toISOString(),
      });
    };
    reader.onerror = () => reject(new Error('Gagal membaca file template.'));
    reader.readAsDataURL(file);
  });
}

export function getKpAnnouncements(): KpAnnouncement[] {
  const stored = safeReadStorage<KpAnnouncement[] | null>(
    KP_ANNOUNCEMENTS_STORAGE_KEY,
    null,
    isKpAnnouncementArray,
  );
  if (!stored) {
    safeWriteStorage(KP_ANNOUNCEMENTS_STORAGE_KEY, DEFAULT_KP_ANNOUNCEMENTS);
    return [...DEFAULT_KP_ANNOUNCEMENTS];
  }
  return stored.map((item) => ({
    id: item.id.trim(),
    title: item.title.trim(),
    body: item.body.trim(),
    at: item.at.trim(),
  }));
}

export function saveKpAnnouncements(items: KpAnnouncement[]): KpAnnouncement[] {
  const sanitized = items
    .filter(isKpAnnouncement)
    .map((item) => ({
      id: item.id.trim(),
      title: item.title.trim(),
      body: item.body.trim(),
      at: item.at.trim(),
    }));
  const writeResult = safeWriteStorage(KP_ANNOUNCEMENTS_STORAGE_KEY, sanitized);
  if (!writeResult.ok) {
    throw new Error(writeResult.error);
  }
  dispatchBrowserEvent(KP_ANNOUNCEMENTS_UPDATED_EVENT);
  return sanitized;
}

export function resetKpAnnouncements(): KpAnnouncement[] {
  const defaults = [...DEFAULT_KP_ANNOUNCEMENTS];
  const writeResult = safeWriteStorage(KP_ANNOUNCEMENTS_STORAGE_KEY, defaults);
  if (!writeResult.ok) {
    throw new Error(writeResult.error);
  }
  dispatchBrowserEvent(KP_ANNOUNCEMENTS_UPDATED_EVENT);
  return defaults;
}

/* ───────────────────────── Status Penyelesaian 2 Tahap ───────────────────────── */

export function getCompletionStage(student: StudentKP): CompletionStage {
  if (student.regStatus === 'COMPLETED' || student.c2Status === 'COMPLETED') {
    return 'COMPLETED';
  }
  if (student.c2Status === 'PENDING' || student.c2Status === 'IN_REVIEW') {
    return 'STAGE_2_PENDING';
  }
  if (student.c2Status === 'REJECTED') {
    return 'STAGE_2_REJECTED';
  }
  if (student.c1Status === 'APPROVED') {
    return 'WAITING_STAGE_2';
  }
  if (student.c1Status === 'PENDING' || student.c1Status === 'IN_REVIEW') {
    return 'STAGE_1_PENDING';
  }
  if (student.c1Status === 'REJECTED') {
    return 'STAGE_1_REJECTED';
  }
  return 'NONE';
}

export function isRekognisiKpStudent(student: StudentKP): boolean {
  const combined = [
    student.regData?.jalurKp,
    student.regData?.jalur,
    student.regData?.jenisKp,
    student.regData?.program,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return combined.includes('rekognisi') || combined.includes('pengakuan');
}

export function getStudentLogbooksForStaff(student: StudentKP): LogbookDetailItem[] {
  const entries = student.logbookEntries || [];
  const detailMap = loadKpLogbookDetails(student.nim);
  return entries.map((entry) => {
    const extra = detailMap[entry.id] || {};
    return {
      ...entry,
      ...extra,
      status: entry.status,
      catatanPembimbing: entry.catatanPembimbing ?? extra.catatanPembimbing,
    };
  });
}

/* ───────────────────────── Layer API Async Staff KP ───────────────────────── */

const delay = (ms = 200) => new Promise<void>((resolve) => setTimeout(resolve, ms));

interface BackendStaffDosen {
  id: number;
  nomor_induk?: string | null;
  name?: string | null;
  email?: string | null;
}

interface BackendStaffDokumen {
  id: number;
  jenis: string;
  nama_file: string;
  ukuran?: number;
  mime_type?: string;
}

interface BackendStaffPendaftaran {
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
    dosen_1?: BackendStaffDosen | null;
    dosen_2?: BackendStaffDosen | null;
  } | null;
  dosen_pembimbing?: BackendStaffDosen | null;
  dokumen?: BackendStaffDokumen[];
  penyelesaian?: Array<{
    id: number;
    tahap: number;
    status: string;
    catatan?: string | null;
    submitted_at?: string | null;
    dokumen?: BackendStaffDokumen[];
  }>;
  perpanjangan?: Array<{
    id: number;
    alasan?: string | null;
    durasi_bulan?: number | null;
    status: string;
    catatan?: string | null;
    submitted_at?: string | null;
    dokumen?: BackendStaffDokumen[];
  }>;
}

function mapStaffPendaftaranToStudent(item: BackendStaffPendaftaran): StudentKP {
  const nim = item.mahasiswa?.nomor_induk || '';
  const name = item.mahasiswa?.name || '';
  const email = item.data_pribadi?.email_widyatama || item.mahasiswa?.email || '';
  const phone = item.data_pribadi?.nomor_telepon || '';
  const company = item.perusahaan?.nama || '';
  const field = item.perusahaan?.bidang_usaha || '';
  const companyAddress = item.perusahaan?.alamat || '';
  const city = item.perusahaan?.kota || '';
  const companyContact = item.perusahaan?.kontak || '';
  const fieldSupervisor = item.perusahaan?.pembimbing_lapangan || '';
  const dosen1 = item.dosen_usulan?.dosen_1?.name || '';
  const dosen2 = item.dosen_usulan?.dosen_2?.name || '';
  const jalurKp = item.data_kp?.jenis_kp === 'rekognisi' ? 'Magang Rekognisi' : 'Magang';

  const regData: Record<string, string> = {
    pendaftaranId: String(item.id),
    nama: name,
    jalurKp,
    ipk: item.data_pribadi?.ipk != null ? String(item.data_pribadi.ipk) : '',
    ttl: item.data_pribadi?.tempat_lahir || '',
    tgl: item.data_pribadi?.tanggal_lahir || '',
    alamat: item.data_pribadi?.alamat || '',
    telp: phone,
    email,
    judul: item.data_kp?.judul_kp || '',
    dosen: dosen1,
    dosen2,
    company,
    field,
    companyAddress,
    city,
    companyContact,
    fieldSupervisor,
  };

  const regFiles: Record<string, UploadedFile> = {};
  for (const doc of item.dokumen ?? []) {
    if (doc.jenis) {
      regData[doc.jenis] = doc.nama_file;
      regData[`${doc.jenis}DocId`] = String(doc.id);
      regFiles[doc.jenis] = { name: doc.nama_file, size: doc.ukuran ?? 0 };
    }
  }

  const c1 = item.penyelesaian?.find((p) => p.tahap === 1);
  const c2 = item.penyelesaian?.find((p) => p.tahap === 2);
  const ext = item.perpanjangan?.[item.perpanjangan.length - 1];

  const c1Data: Record<string, string> = {};
  const c1Files: Record<string, UploadedFile> = {};
  for (const doc of c1?.dokumen ?? []) {
    if (doc.jenis) {
      c1Data[doc.jenis] = doc.nama_file;
      c1Data[`${doc.jenis}DocId`] = String(doc.id);
      c1Files[doc.jenis] = { name: doc.nama_file, size: doc.ukuran ?? 0 };
    }
  }

  const c2Data: Record<string, string> = {};
  const c2Files: Record<string, UploadedFile> = {};
  for (const doc of c2?.dokumen ?? []) {
    if (doc.jenis) {
      c2Data[doc.jenis] = doc.nama_file;
      c2Data[`${doc.jenis}DocId`] = String(doc.id);
      c2Files[doc.jenis] = { name: doc.nama_file, size: doc.ukuran ?? 0 };
    }
  }

  const extData: Record<string, string> = ext
    ? {
        extId: String(ext.id),
        alasan: ext.alasan || '',
        durasi: ext.durasi_bulan != null ? String(ext.durasi_bulan) : '',
      }
    : {};
  const extFiles: Record<string, UploadedFile> = {};
  for (const doc of ext?.dokumen ?? []) {
    if (doc.jenis) {
      extData[doc.jenis] = doc.nama_file;
      extData[`${doc.jenis}DocId`] = String(doc.id);
      extFiles[doc.jenis] = { name: doc.nama_file, size: doc.ukuran ?? 0 };
    }
  }

  const rawStatus = item.status || 'NONE';
  const regStatus = (rawStatus === 'STAFF_APPROVED' ? 'APPROVED' : rawStatus) as ReviewStatus;

  return {
    nim,
    name,
    email,
    phone,
    company,
    field,
    companyAddress,
    city,
    companyContact,
    fieldSupervisor,
    regStatus,
    regData,
    regFormDoc: {
      nama: name,
      nim,
      semester: '',
      alamat: item.data_pribadi?.alamat || '',
      telp: phone,
      email,
      topik: item.data_kp?.judul_kp || '',
      dosen1,
      dosen2: dosen2 || '-',
      company,
      companyAddress,
      city,
      companyContact,
      fieldSupervisor,
      tanggalPengajuan: item.submitted_at ? item.submitted_at.slice(0, 10) : '',
    },
    regFiles,
    regSubmittedAt: item.submitted_at ?? undefined,
    regNote: item.catatan ?? undefined,
    prodiApprovalStatus:
      rawStatus === 'REJECTED'
        ? 'REJECTED'
        : item.dosen_pembimbing && rawStatus === 'APPROVED'
        ? 'APPROVED'
        : rawStatus === 'STAFF_APPROVED' || rawStatus === 'APPROVED'
        ? 'PENDING'
        : 'NONE',
    assignedDosen: item.dosen_pembimbing?.name ?? undefined,
    c1Status: c1?.status as ReviewStatus | undefined,
    c1Data: c1 ? c1Data : undefined,
    c1Files: c1 ? c1Files : undefined,
    c1SubmittedAt: c1?.submitted_at ?? undefined,
    c1Note: c1?.catatan ?? undefined,
    c2Status: c2?.status as ReviewStatus | undefined,
    c2Data: c2 ? c2Data : undefined,
    c2Files: c2 ? c2Files : undefined,
    c2SubmittedAt: c2?.submitted_at ?? undefined,
    c2Note: c2?.catatan ?? undefined,
    extStatus: ext?.status as ReviewStatus | undefined,
    extData: ext ? extData : undefined,
    extFiles: ext ? extFiles : undefined,
    extSubmittedAt: ext?.submitted_at ?? undefined,
    extNote: ext?.catatan ?? undefined,
    logbookEntries: [],
  };
}

async function resolvePendaftaranIdByNim(nim: string, explicitId?: string): Promise<string> {
  if (explicitId) return explicitId;
  const res = await http<{ success: boolean; data: BackendStaffPendaftaran[] }>(
    '/kp/staff/pendaftaran',
  );
  const found = (res.data ?? []).find((item) => item.mahasiswa?.nomor_induk === nim);
  if (!found) throw new Error('Pendaftaran KP mahasiswa tidak ditemukan.');
  return String(found.id);
}

export const kpStaffApi = {
  async fetchDocumentBlobUrl(docId: string | number): Promise<string> {
    const token = getAuthToken();
    const res = await fetch(`${API}/kp/dokumen/${docId}/download`, {
      headers: {
        Accept: 'application/pdf,image/jpeg,image/png,application/octet-stream,*/*',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    if (!res.ok) {
      throw new Error(`Gagal mengunduh dokumen (${res.status}).`);
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  async getSnapshot(): Promise<StaffSnapshot> {
    const res = await http<{ success: boolean; data: BackendStaffPendaftaran[] }>(
      '/kp/staff/pendaftaran',
    );
    const students = Array.isArray(res.data)
      ? res.data.map(mapStaffPendaftaranToStudent)
      : [];
    const notifications = loadKpNotifications().filter((n) => n.target === 'staff');

    return {
      staff: { name: 'Staff KP' },
      stats: {
        pendingRegistration: students.filter(
          (s) => s.regStatus === 'PENDING' || s.regStatus === 'IN_REVIEW',
        ).length,
        pendingCompletion: students.filter((s) => {
          const stage = getCompletionStage(s);
          return stage === 'STAGE_1_PENDING' || stage === 'STAGE_2_PENDING';
        }).length,
        pendingExtension: students.filter(
          (s) => s.extStatus === 'PENDING' || s.extStatus === 'IN_REVIEW',
        ).length,
        completedKP: students.filter((s) => getCompletionStage(s) === 'COMPLETED').length,
      },
      students,
      notifications,
      documentSettings: getKpDocumentSettings(),
      announcements: getKpAnnouncements(),
    };
  },

  async approveRegistration(nim: string, pendaftaranId?: string): Promise<void> {
    const id = await resolvePendaftaranIdByNim(nim, pendaftaranId);
    await http(`/kp/staff/pendaftaran/${id}/approve`, {
      method: 'PATCH',
    });
  },

  async rejectRegistration(nim: string, note: string, pendaftaranId?: string): Promise<void> {
    const id = await resolvePendaftaranIdByNim(nim, pendaftaranId);
    const cleanNote = note.trim() || 'Pendaftaran KP memerlukan perbaikan.';
    await http(`/kp/staff/pendaftaran/${id}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ catatan: cleanNote }),
    });
  },

  async saveKartuBimbinganPeriod(
    nim: string,
    period: { tanggalMulai: string; tanggalSelesai: string },
  ): Promise<KartuBimbinganPeriod> {
    await delay(150);
    if (!isValidDateRange(period.tanggalMulai, period.tanggalSelesai)) {
      throw new Error('Tanggal selesai bimbingan tidak boleh lebih awal dari tanggal mulai.');
    }

    const students = readStudents();
    const idx = students.findIndex((s) => s.nim === nim);
    if (idx === -1) throw new Error('Mahasiswa tidak ditemukan.');

    const savedPeriod: KartuBimbinganPeriod = {
      tanggalMulai: period.tanggalMulai.trim(),
      tanggalSelesai: period.tanggalSelesai.trim(),
      updatedAt: new Date().toISOString(),
    };

    students[idx] = {
      ...students[idx],
      kartuBimbinganPeriod: savedPeriod,
    };
    writeStudents(students);

    return savedPeriod;
  },

  async approveExtension(nim: string, extId?: string): Promise<void> {
    let targetId = extId;
    if (!targetId) {
      const res = await http<{ success: boolean; data: BackendStaffPendaftaran[] }>(
        '/kp/staff/pendaftaran',
      );
      const found = (res.data ?? []).find((item) => item.mahasiswa?.nomor_induk === nim);
      const latestExt = found?.perpanjangan?.[found.perpanjangan.length - 1];
      targetId = latestExt ? String(latestExt.id) : undefined;
    }
    if (!targetId) throw new Error('Pengajuan perpanjangan tidak ditemukan.');
    await http(`/kp/staff/perpanjangan/${targetId}/approve`, {
      method: 'PATCH',
    });
  },

  async rejectExtension(nim: string, note: string, extId?: string): Promise<void> {
    let targetId = extId;
    if (!targetId) {
      const res = await http<{ success: boolean; data: BackendStaffPendaftaran[] }>(
        '/kp/staff/pendaftaran',
      );
      const found = (res.data ?? []).find((item) => item.mahasiswa?.nomor_induk === nim);
      const latestExt = found?.perpanjangan?.[found.perpanjangan.length - 1];
      targetId = latestExt ? String(latestExt.id) : undefined;
    }
    if (!targetId) throw new Error('Pengajuan perpanjangan tidak ditemukan.');
    const cleanNote = note.trim() || 'Pengajuan perpanjangan KP ditolak.';
    await http(`/kp/staff/perpanjangan/${targetId}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ catatan: cleanNote }),
    });
  },

  async approveCompletionStage1(nim: string, note?: string): Promise<void> {
    await delay();
    const students = readStudents();
    const idx = students.findIndex((s) => s.nim === nim);
    if (idx === -1) throw new Error('Mahasiswa tidak ditemukan.');

    const cleanNote = (note || '').trim();
    students[idx] = {
      ...students[idx],
      c1Status: 'APPROVED',
      c1Note: cleanNote || undefined,
    };
    writeStudents(students);

    pushKpNotification({
      target: 'mahasiswa',
      nim,
      title: 'Penyelesaian KP Tahap 1 Disetujui',
      body: 'Berkas penyelesaian Tahap 1 telah disetujui Staff. Silakan cetak dokumen dan lanjutkan ke Tahap 2.',
      to: '/app/penyelesaian',
    });
  },

  async rejectCompletionStage1(nim: string, note: string): Promise<void> {
    await delay();
    const students = readStudents();
    const idx = students.findIndex((s) => s.nim === nim);
    if (idx === -1) throw new Error('Mahasiswa tidak ditemukan.');

    const cleanNote = note.trim() || 'Berkas penyelesaian Tahap 1 perlu diperbaiki.';
    students[idx] = {
      ...students[idx],
      c1Status: 'REJECTED',
      c1Note: cleanNote,
    };
    writeStudents(students);

    pushKpNotification({
      target: 'mahasiswa',
      nim,
      title: 'Penyelesaian KP Tahap 1 Perlu Revisi',
      body: cleanNote,
      to: '/app/penyelesaian',
    });
  },

  async approveCompletionStage2(nim: string, note?: string): Promise<void> {
    await delay();
    const students = readStudents();
    const idx = students.findIndex((s) => s.nim === nim);
    if (idx === -1) throw new Error('Mahasiswa tidak ditemukan.');

    const current = students[idx];
    const hasStage2Files = Boolean(
      current.c2Data?.suratTandaTerimaPerpus?.trim() && current.c2Data?.fileScanPerpus?.trim(),
    );
    if (current.c1Status !== 'APPROVED' || !hasStage2Files) {
      throw new Error('Berkas penyelesaian Tahap 2 belum diunggah mahasiswa.');
    }

    const cleanNote = (note || '').trim();
    students[idx] = {
      ...current,
      c2Status: 'COMPLETED',
      regStatus: 'COMPLETED',
      c2Note: cleanNote || undefined,
    };
    writeStudents(students);

    pushKpNotification({
      target: 'mahasiswa',
      nim,
      title: 'Penyelesaian KP Selesai',
      body: 'Penyelesaian Kerja Praktek Tahap 2 Anda telah diverifikasi dan dinyatakan selesai.',
      to: '/app/penyelesaian',
    });

    if (current.assignedDosen || current.regData?.dosen) {
      const jalurLabel = current.regData?.jalurKp || current.regData?.jalur || 'Magang';
      pushKpNotification({
        target: 'dosen',
        nim,
        title: 'Penilaian KP Mahasiswa Dibuka',
        body: `Penyelesaian KP ${current.name} (${nim}) jalur ${jalurLabel} telah selesai diverifikasi Staff. Nilai KP sudah dapat diinput.`,
        to: '/app/nilai-kp',
      });
    }
  },

  async rejectCompletionStage2(nim: string, note: string): Promise<void> {
    await delay();
    const students = readStudents();
    const idx = students.findIndex((s) => s.nim === nim);
    if (idx === -1) throw new Error('Mahasiswa tidak ditemukan.');

    const cleanNote = note.trim() || 'Berkas penyelesaian Tahap 2 perlu diperbaiki.';
    students[idx] = {
      ...students[idx],
      c2Status: 'REJECTED',
      c2Note: cleanNote,
      c1Note: cleanNote,
    };
    writeStudents(students);

    pushKpNotification({
      target: 'mahasiswa',
      nim,
      title: 'Penyelesaian KP Tahap 2 Perlu Revisi',
      body: cleanNote,
      to: '/app/penyelesaian',
    });
  },

  async completeKP(nim: string, note?: string): Promise<void> {
    const students = readStudents();
    const target = students.find((s) => s.nim === nim);
    if (!target) throw new Error('Mahasiswa tidak ditemukan.');

    const stage = getCompletionStage(target);
    if (stage === 'STAGE_1_PENDING') {
      await kpStaffApi.approveCompletionStage1(nim, note);
      return;
    }
    if (stage === 'STAGE_2_PENDING') {
      await kpStaffApi.approveCompletionStage2(nim, note);
      return;
    }
    throw new Error('Mahasiswa belum berada pada tahap verifikasi penyelesaian yang aktif.');
  },

  async getDocumentSettings(): Promise<KpDocumentSettings> {
    await delay(100);
    return getKpDocumentSettings();
  },

  async saveDocumentSettings(next: KpDocumentSettings): Promise<KpDocumentSettings> {
    await delay(120);
    if (!isValidDateRange(next.tanggalMulaiBimbingan, next.tanggalSelesaiBimbingan)) {
      throw new Error('Tanggal selesai bimbingan tidak boleh lebih awal dari tanggal mulai.');
    }
    if (!isValidDateRange(next.tanggalMulaiPenyelesaian, next.tanggalSelesaiPenyelesaian)) {
      throw new Error('Tanggal selesai penyelesaian tidak boleh lebih awal dari tanggal mulai.');
    }
    return saveKpDocumentSettings(next);
  },

  async resetDocumentSettings(): Promise<KpDocumentSettings> {
    await delay(120);
    return resetKpDocumentSettings();
  },

  async getAnnouncements(): Promise<KpAnnouncement[]> {
    await delay(100);
    return getKpAnnouncements();
  },

  async createAnnouncement(input: { title: string; body: string }): Promise<KpAnnouncement[]> {
    await delay(120);
    const title = input.title.trim();
    const body = input.body.trim();
    if (!title || !body) {
      throw new Error('Judul dan isi pengumuman wajib diisi.');
    }

    const current = getKpAnnouncements();
    const nextItem: KpAnnouncement = {
      id: `kp-ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      body,
      at: new Date().toISOString().slice(0, 10),
    };
    return saveKpAnnouncements([nextItem, ...current]);
  },

  async updateAnnouncement(
    id: string,
    input: { title: string; body: string },
  ): Promise<KpAnnouncement[]> {
    await delay(120);
    const title = input.title.trim();
    const body = input.body.trim();
    if (!title || !body) {
      throw new Error('Judul dan isi pengumuman wajib diisi.');
    }

    const current = getKpAnnouncements();
    const idx = current.findIndex((item) => item.id === id);
    if (idx === -1) {
      throw new Error('Pengumuman tidak ditemukan.');
    }

    const next = [...current];
    next[idx] = {
      ...next[idx],
      title,
      body,
      at: new Date().toISOString().slice(0, 10),
    };
    return saveKpAnnouncements(next);
  },

  async deleteAnnouncement(id: string): Promise<KpAnnouncement[]> {
    await delay(100);
    const current = getKpAnnouncements();
    return saveKpAnnouncements(current.filter((item) => item.id !== id));
  },

  async resetAnnouncements(): Promise<KpAnnouncement[]> {
    await delay(100);
    return resetKpAnnouncements();
  },
};
