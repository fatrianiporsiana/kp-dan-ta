import { API, getAuthToken, http } from '../../../lib/http';
import {
  DOSEN_QUOTAS,
  countAssignedDosenStudents,
  kpApi,
  type KartuBimbinganPeriod,
  type KpNotification,
  type LogbookDetailItem,
  type LogbookEntry,
  type ReviewStatus,
  type StudentKP,
  type UploadedFile,
} from '../mahasiswa/api';

export type {
  KartuBimbinganPeriod,
  KpNotification,
  LogbookDetailItem,
  LogbookEntry,
  ReviewStatus,
  StudentKP,
  UploadedFile,
};
export { DOSEN_QUOTAS, countAssignedDosenStudents };
export {
  resolveKpGradeDocument,
  type StoredKpGradePayload,
} from '../dosen/penilaianKp';

/* ───────────────────────── Konstanta Pengaturan & Event ───────────────────────── */

export const KP_DOC_SETTINGS_STORAGE_KEY = 'kp_document_settings_v1';
export const KP_DOC_SETTINGS_UPDATED_EVENT = 'kp-doc-settings-updated';

export const KP_ANNOUNCEMENTS_STORAGE_KEY = 'kp_announcements_v1';
export const KP_ANNOUNCEMENTS_UPDATED_EVENT = 'kp-announcements-updated';

export const MAX_WORD_TEMPLATE_MB = 2;

/* ───────────────────────── Tipe Data Staff ───────────────────────── */

export interface UploadedTemplateMeta {
  id?: number;
  kode?: string;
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

/* ───────────────────────── Helper Validasi & Normalisasi ───────────────────────── */

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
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
  return {
    ...DEFAULT_KP_DOC_SETTINGS,
    ...(kpTemplatesCache?.data ?? {}),
  };
}

export function saveKpDocumentSettings(next: KpDocumentSettings): KpDocumentSettings {
  return normalizeKpDocumentSettings({
    ...next,
    batasWaktuBimbingan: next.tanggalSelesaiBimbingan || next.batasWaktuBimbingan,
    batasWaktuPenyelesaian: next.tanggalSelesaiPenyelesaian || next.batasWaktuPenyelesaian,
  });
}

export function resetKpDocumentSettings(): KpDocumentSettings {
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
  return [];
}

export function saveKpAnnouncements(items: KpAnnouncement[]): KpAnnouncement[] {
  return items
    .filter(isKpAnnouncement)
    .map((item) => ({
      id: item.id.trim(),
      title: item.title.trim(),
      body: item.body.trim(),
      at: item.at.trim(),
    }));
}

export function resetKpAnnouncements(): KpAnnouncement[] {
  return [];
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
  return (student.logbookEntries || []).map((entry) => ({
    ...entry,
    status: entry.status,
    catatanPembimbing: entry.catatanPembimbing,
  }));
}

/* ───────────────────────── Layer API Async Staff KP ───────────────────────── */

async function throwBlobResponseError(res: Response, fallbackLabel: string): Promise<never> {
  try {
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const body = (await res.json()) as { message?: string };
      if (body?.message) throw new Error(body.message);
    }
  } catch (err) {
    if (err instanceof Error && err.message && !err.message.includes('JSON')) {
      throw err;
    }
  }
  if (res.status === 401) throw new Error('Sesi berakhir. Silakan masuk kembali.');
  if (res.status === 403) throw new Error('Anda tidak memiliki akses ke dokumen ini.');
  if (res.status === 422) throw new Error(`${fallbackLabel} tidak valid.`);
  if (res.status >= 500) throw new Error('Terjadi gangguan pada server. Coba lagi.');
  throw new Error(`${fallbackLabel} (${res.status}).`);
}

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

export interface BackendStaffPendaftaran {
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
  kartu_bimbingan_period?: {
    tanggalMulai?: string | null;
    tanggalSelesai?: string | null;
    updatedAt?: string | null;
  } | null;
}

export function mapStaffPendaftaranToStudent(item: BackendStaffPendaftaran): StudentKP {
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

  const c1 = item.penyelesaian?.find((p) => Number(p.tahap) === 1);
  const c2 = item.penyelesaian?.find((p) => Number(p.tahap) === 2);
  const ext = (item.perpanjangan ?? []).reduce<NonNullable<BackendStaffPendaftaran['perpanjangan']>[number] | undefined>(
    (best, cur) => (!best || cur.id > best.id ? cur : best),
    undefined,
  );

  const c1KeyMap: Record<string, string> = {
    laporan_kp: 'laporanFile',
    scan_kartu_bimbingan: 'kartuBimbinganBolakBalik',
    scan_kuesioner: 'kuesionerPembimbingLapangan',
  };
  const c1Data: Record<string, string> = c1 ? { c1Id: String(c1.id) } : {};
  const c1Files: Record<string, UploadedFile> = {};
  for (const doc of c1?.dokumen ?? []) {
    const mappedKey = c1KeyMap[doc.jenis] ?? doc.jenis;
    if (mappedKey) {
      c1Data[mappedKey] = doc.nama_file;
      c1Data[`${mappedKey}DocId`] = String(doc.id);
      c1Files[mappedKey] = { name: doc.nama_file, size: doc.ukuran ?? 0 };
    }
  }

  const c2KeyMap: Record<string, string> = {
    scan_tanda_terima: 'suratTandaTerimaPerpus',
    laporan_final: 'fileScanPerpus',
  };
  const c2Data: Record<string, string> = c2 ? { c2Id: String(c2.id) } : {};
  const c2Files: Record<string, UploadedFile> = {};
  for (const doc of c2?.dokumen ?? []) {
    const mappedKey = c2KeyMap[doc.jenis] ?? doc.jenis;
    if (mappedKey) {
      c2Data[mappedKey] = doc.nama_file;
      c2Data[`${mappedKey}DocId`] = String(doc.id);
      c2Files[mappedKey] = { name: doc.nama_file, size: doc.ukuran ?? 0 };
    }
  }

  const extData: Record<string, string> = ext
    ? {
        extId: String(ext.id),
        alasan: ext.alasan || '',
        durasi: ext.durasi_bulan != null ? String(ext.durasi_bulan) : '',
      }
    : {};
  const extKeyMap: Record<string, string> = {
    scan_perpanjangan: 'kartuBimbingan',
  };
  const extFiles: Record<string, UploadedFile> = {};
  for (const doc of ext?.dokumen ?? []) {
    const mappedKey = extKeyMap[doc.jenis] ?? doc.jenis;
    if (mappedKey) {
      extData[mappedKey] = doc.nama_file;
      extData[`${mappedKey}DocId`] = String(doc.id);
      extFiles[mappedKey] = { name: doc.nama_file, size: doc.ukuran ?? 0 };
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
    kartuBimbinganPeriod:
      item.kartu_bimbingan_period?.tanggalMulai && item.kartu_bimbingan_period?.tanggalSelesai
        ? {
            tanggalMulai: item.kartu_bimbingan_period.tanggalMulai,
            tanggalSelesai: item.kartu_bimbingan_period.tanggalSelesai,
            updatedAt: item.kartu_bimbingan_period.updatedAt ?? undefined,
          }
        : undefined,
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

const STAFF_SNAPSHOT_CACHE_TTL_MS = 20_000;
let staffSnapshotCache: { data: StaffSnapshot; fetchedAt: number } | null = null;
let staffSnapshotInFlight: Promise<StaffSnapshot> | null = null;

type KpTemplatesResult = {
  templateFormKp?: UploadedTemplateMeta;
  templateKuesioner?: UploadedTemplateMeta;
};

const KP_TEMPLATES_CACHE_TTL_MS = 30_000;
let kpTemplatesCache: { data: KpTemplatesResult; fetchedAt: number } | null = null;
let kpTemplatesInFlight: Promise<KpTemplatesResult> | null = null;

let kpSettingsCache: { data: KpDocumentSettings; fetchedAt: number } | null = null;
let kpSettingsInFlight: Promise<KpDocumentSettings> | null = null;

let kpAnnouncementsCache: { data: KpAnnouncement[]; fetchedAt: number } | null = null;
let kpAnnouncementsInFlight: Promise<KpAnnouncement[]> | null = null;

function invalidateKpTemplatesCache(): void {
  kpTemplatesCache = null;
  kpTemplatesInFlight = null;
}

function invalidateKpSettingsCache(): void {
  kpSettingsCache = null;
  kpSettingsInFlight = null;
}

function invalidateKpAnnouncementsCache(): void {
  kpAnnouncementsCache = null;
  kpAnnouncementsInFlight = null;
}

function invalidateStaffSnapshotCache(nim?: string): void {
  staffSnapshotCache = null;
  staffSnapshotInFlight = null;
  if (nim) {
    kpApi.invalidateSnapshot(nim);
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('kp:grade-finalized', () => {
    invalidateStaffSnapshotCache();
  });
}

export const kpStaffApi = {
  getCachedSnapshot(): StaffSnapshot | null {
    return staffSnapshotCache?.data ?? null;
  },

  invalidateSnapshot(nim?: string): void {
    invalidateStaffSnapshotCache(nim);
  },

  async fetchDocumentBlobUrl(docId: string | number): Promise<string> {
    const token = getAuthToken();
    const res = await fetch(`${API}/kp/dokumen/${docId}/download`, {
      headers: {
        Accept: 'application/pdf,image/jpeg,image/png,application/octet-stream,*/*',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    if (!res.ok) {
      await throwBlobResponseError(res, 'Gagal mengunduh dokumen');
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  async fetchFormNilaiPdfUrl(
    pendaftaranId: string | number,
    cacheBust?: string | number,
    options?: { preview?: boolean; useSignature?: boolean },
  ): Promise<string> {
    const token = getAuthToken();
    const params = new URLSearchParams({
      v: String(cacheBust ?? Date.now()),
    });
    if (options?.preview) {
      params.set('preview', '1');
      if (options.useSignature !== undefined) {
        params.set('use_signature', options.useSignature ? '1' : '0');
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const res = await fetch(
        `${API}/kp/prodi/nilai/${pendaftaranId}/pdf?${params.toString()}`,
        {
          cache: 'no-store',
          signal: controller.signal,
          headers: {
            Accept: 'application/pdf,*/*',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        },
      );
      if (!res.ok) {
        await throwBlobResponseError(res, 'Gagal mengunduh Form Nilai KP PDF');
      }
      const contentType = (res.headers.get('Content-Type') || '').toLowerCase();
      if (contentType.includes('application/json') || contentType.includes('text/html')) {
        await throwBlobResponseError(res, 'Respon Form Nilai KP bukan dokumen PDF.');
      }
      const blob = await res.blob();
      if (blob.size === 0) {
        throw new Error('File PDF Form Nilai KP kosong.');
      }
      const pdfBlob =
        blob.type === 'application/pdf'
          ? blob
          : new Blob([blob], { type: 'application/pdf' });
      return URL.createObjectURL(pdfBlob);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new Error('Waktu muat Form Nilai KP PDF habis. Silakan coba lagi.');
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  },

  async fetchKartuBimbinganPdfUrl(
    pendaftaranId: string | number,
    batasWaktu?: string,
  ): Promise<string> {
    const token = getAuthToken();
    const query = batasWaktu ? `?batas_waktu=${encodeURIComponent(batasWaktu)}` : '';
    const res = await fetch(
      `${API}/kp/staff/pendaftaran/${pendaftaranId}/kartu-bimbingan/pdf${query}`,
      {
        headers: {
          Accept: 'application/pdf,*/*',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      },
    );
    if (!res.ok) {
      await throwBlobResponseError(res, 'Gagal mengunduh Kartu Bimbingan PDF');
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  async getStudentLogbooks(pendaftaranId: string | number): Promise<LogbookEntry[]> {
    const res = await http<{
      success: boolean;
      data: Array<{
        id: number;
        tanggal?: string | null;
        bidang_kerja?: string | null;
        deskripsi_kegiatan?: string | null;
        proses_penyelesaian?: string | null;
        luaran_hasil?: string | null;
        nama_pic?: string | null;
        status?: string;
        catatan?: string | null;
      }>;
    }>(`/kp/staff/pendaftaran/${pendaftaranId}/logbook`);

    return (Array.isArray(res.data) ? res.data : []).map((item) => ({
      id: String(item.id),
      tanggal: item.tanggal || '-',
      aktivitas:
        item.deskripsi_kegiatan ||
        [item.bidang_kerja, item.luaran_hasil].filter(Boolean).join(' — ') ||
        '-',
      status: (item.status as ReviewStatus) || 'PENDING',
      catatanPembimbing: item.catatan ?? undefined,
    }));
  },

  async getKpTemplates(opts?: { force?: boolean }): Promise<KpTemplatesResult> {
    const force = Boolean(opts?.force);
    if (
      !force &&
      kpTemplatesCache &&
      Date.now() - kpTemplatesCache.fetchedAt < KP_TEMPLATES_CACHE_TTL_MS
    ) {
      return kpTemplatesCache.data;
    }

    if (force) {
      kpTemplatesInFlight = null;
    } else if (kpTemplatesInFlight) {
      return kpTemplatesInFlight;
    }

    const promise = (async (): Promise<KpTemplatesResult> => {
      const res = await http<{
        success: boolean;
        data: Array<{
          id: number;
          kode: string;
          nama: string;
          nama_file: string;
          ukuran?: number;
          mime_type?: string;
          updated_at?: string;
        }>;
      }>('/templates?modul=kp');

      const list = Array.isArray(res.data) ? res.data : [];
      const toMeta = (
        t?: (typeof list)[number],
      ): UploadedTemplateMeta | undefined =>
        t
          ? {
              id: t.id,
              kode: t.kode,
              name: t.nama_file || t.nama,
              size: t.ukuran ?? 0,
              type: t.mime_type || '',
              dataUrl: '',
              updatedAt: t.updated_at || new Date().toISOString(),
            }
          : undefined;

      const kpTpl = list.find((t) => t.kode === 'laporan-kp');
      const kuesionerTpl = list.find((t) => t.kode === 'kuesioner-kp');
      const result: KpTemplatesResult = {
        templateFormKp: toMeta(kpTpl),
        templateKuesioner: toMeta(kuesionerTpl),
      };
      kpTemplatesCache = { data: result, fetchedAt: Date.now() };
      return result;
    })().finally(() => {
      kpTemplatesInFlight = null;
    });

    kpTemplatesInFlight = promise;
    return promise;
  },

  async uploadKpTemplate(slot: 'kp' | 'kuesioner', file: File): Promise<UploadedTemplateMeta> {
    const kode = slot === 'kp' ? 'laporan-kp' : 'kuesioner-kp';
    const nama = slot === 'kp' ? 'Template Laporan KP' : 'Template Kuesioner KP';
    const existing = await kpStaffApi.getKpTemplates();
    const current = slot === 'kp' ? existing.templateFormKp : existing.templateKuesioner;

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
      formData.append('kode', kode);
      formData.append('nama', nama);
      formData.append('modul', 'kp');
      formData.append('terlihat_mahasiswa', '1');
      res = await http('/staff/templates', {
        method: 'POST',
        body: formData,
      });
    }

    invalidateKpTemplatesCache();
    invalidateKpSettingsCache();
    invalidateStaffSnapshotCache();

    return {
      id: res.data.id,
      kode: res.data.kode,
      name: res.data.nama_file || file.name,
      size: res.data.ukuran ?? file.size,
      type: res.data.mime_type ?? file.type,
      dataUrl: '',
      updatedAt: res.data.updated_at || new Date().toISOString(),
    };
  },

  async deleteKpTemplate(slot: 'kp' | 'kuesioner'): Promise<void> {
    const existing = await kpStaffApi.getKpTemplates();
    const current = slot === 'kp' ? existing.templateFormKp : existing.templateKuesioner;
    if (!current?.kode) return;
    await http(`/staff/templates/${encodeURIComponent(current.kode)}`, { method: 'DELETE' });
    invalidateKpTemplatesCache();
    invalidateKpSettingsCache();
    invalidateStaffSnapshotCache();
  },

  async fetchTemplateBlobUrl(templateKode: string): Promise<string> {
    const token = getAuthToken();
    const res = await fetch(`${API}/templates/${encodeURIComponent(templateKode)}/download`, {
      headers: {
        Accept: '*/*',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
    if (!res.ok) {
      await throwBlobResponseError(res, 'Gagal mengunduh template');
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  async getSnapshot(opts?: { force?: boolean }): Promise<StaffSnapshot> {
    const force = Boolean(opts?.force);
    if (
      !force &&
      staffSnapshotCache &&
      Date.now() - staffSnapshotCache.fetchedAt < STAFF_SNAPSHOT_CACHE_TTL_MS
    ) {
      return staffSnapshotCache.data;
    }

    if (force) {
      staffSnapshotInFlight = null;
    } else if (staffSnapshotInFlight) {
      return staffSnapshotInFlight;
    }

    const promise = (async (): Promise<StaffSnapshot> => {
      const [res, penilaianRes] = await Promise.all([
        http<{ success: boolean; data: BackendStaffPendaftaran[] }>('/kp/staff/pendaftaran'),
        http<{
          success: boolean;
          data: Array<{
            pendaftaran_kp_id?: number;
            mahasiswa?: { nomor_induk?: string | null } | null;
            jenis_kp?: string | null;
            pembimbing?: { name?: string | null } | null;
            skema?: { kode?: string | null } | null;
            status?: string;
            penilaian?: {
              nilai_komponen?: Array<{
                kode: string;
                nama: string;
                bobot: number;
                nilai: number | null;
              }>;
              nilai_akhir?: number | string | null;
              huruf?: string | null;
              status_khusus?: string | null;
              catatan?: string | null;
              form_nilai_status?: string | null;
              signed_by_kaprodi?: string | null;
              kaprodi_signed_at?: string | null;
            } | null;
          }>;
        }>('/kp/staff/penilaian?status=FINAL').catch(() => ({
          success: false,
          data: [],
        })),
      ]);

      const gradeByNim = new Map<string, StudentKP['grade']>();
      for (const item of Array.isArray(penilaianRes.data) ? penilaianRes.data : []) {
        const nim = item.mahasiswa?.nomor_induk || '';
        if (!nim || item.status !== 'FINAL' || !item.penilaian) continue;
        gradeByNim.set(nim, {
          pendaftaranKpId: item.pendaftaran_kp_id,
          score: item.penilaian.nilai_akhir ?? item.penilaian.status_khusus ?? '',
          gradeLetter: item.penilaian.huruf ?? undefined,
          status: item.status,
          formNilaiStatus: item.penilaian.form_nilai_status ?? undefined,
          signedByKaprodi: item.penilaian.signed_by_kaprodi ?? undefined,
          kaprodiSignedAt: item.penilaian.kaprodi_signed_at ?? undefined,
          komponen: item.penilaian.nilai_komponen ?? undefined,
          curriculum: item.skema?.kode?.includes('2019') ? '2019' : '2024',
          trackType: item.jenis_kp === 'rekognisi' ? 'REKOGNISI' : 'NON_REKOGNISI',
          note: item.penilaian.catatan ?? undefined,
          gradedBy: item.pembimbing?.name ?? undefined,
        });
      }

      const students = Array.isArray(res.data)
        ? res.data.map((item) => {
            const student = mapStaffPendaftaranToStudent(item);
            const completionApproved =
              student.c1Status === 'APPROVED' &&
              (student.c2Status === 'APPROVED' ||
                student.c2Status === 'COMPLETED' ||
                student.regStatus === 'COMPLETED');
            const finalGrade = completionApproved ? gradeByNim.get(student.nim) : undefined;
            return finalGrade ? { ...student, grade: finalGrade } : student;
          })
        : [];

      const snap: StaffSnapshot = {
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
        notifications: [],
        documentSettings: {
          ...DEFAULT_KP_DOC_SETTINGS,
          ...(kpTemplatesCache?.data ?? {}),
        },
        announcements: [],
      };

      staffSnapshotCache = { data: snap, fetchedAt: Date.now() };
      return snap;
    })().finally(() => {
      staffSnapshotInFlight = null;
    });

    staffSnapshotInFlight = promise;
    return promise;
  },

  async approveRegistration(nim: string, pendaftaranId?: string): Promise<void> {
    const id = await resolvePendaftaranIdByNim(nim, pendaftaranId);
    await http(`/kp/staff/pendaftaran/${id}/approve`, {
      method: 'PATCH',
    });
    invalidateStaffSnapshotCache(nim);
  },

  async rejectRegistration(nim: string, note: string, pendaftaranId?: string): Promise<void> {
    const id = await resolvePendaftaranIdByNim(nim, pendaftaranId);
    const cleanNote = note.trim() || 'Pendaftaran KP memerlukan perbaikan.';
    await http(`/kp/staff/pendaftaran/${id}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ catatan: cleanNote }),
    });
    invalidateStaffSnapshotCache(nim);
  },

  async saveKartuBimbinganPeriod(
    nim: string,
    period: { tanggalMulai: string; tanggalSelesai: string },
    pendaftaranId?: string,
  ): Promise<KartuBimbinganPeriod> {
    const id = await resolvePendaftaranIdByNim(nim, pendaftaranId);
    const res = await http<{
      success: boolean;
      data: {
        tanggalMulai: string;
        tanggalSelesai: string;
        updatedAt?: string;
      };
    }>(`/kp/staff/pendaftaran/${id}/kartu-bimbingan`, {
      method: 'PATCH',
      body: JSON.stringify({
        tanggal_mulai: period.tanggalMulai,
        tanggal_selesai: period.tanggalSelesai,
      }),
    });
    invalidateStaffSnapshotCache(nim);
    return {
      tanggalMulai: res.data.tanggalMulai,
      tanggalSelesai: res.data.tanggalSelesai,
      updatedAt: res.data.updatedAt,
    };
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
    invalidateStaffSnapshotCache(nim);
  },

  async rejectExtension(nim: string, note: string, extId?: string): Promise<void> {
    let targetId = extId;
    if (!targetId) {
      const res = await http<{ success: boolean; data: BackendStaffPendaftaran[] }>(
        '/kp/staff/pendaftaran',
      );
      const found = (res.data ?? []).find((item) => item.mahasiswa?.nomor_induk === nim);
      const latestExt = (found?.perpanjangan ?? []).reduce<
        NonNullable<BackendStaffPendaftaran['perpanjangan']>[number] | undefined
      >((best, cur) => (!best || cur.id > best.id ? cur : best), undefined);
      targetId = latestExt ? String(latestExt.id) : undefined;
    }
    if (!targetId) throw new Error('Pengajuan perpanjangan tidak ditemukan.');
    const cleanNote = note.trim() || 'Pengajuan perpanjangan KP ditolak.';
    await http(`/kp/staff/perpanjangan/${targetId}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ catatan: cleanNote }),
    });
    invalidateStaffSnapshotCache(nim);
  },

  async approveCompletionStage1(
    nim: string,
    _note?: string,
    penyelesaianId?: string,
  ): Promise<void> {
    let targetId = penyelesaianId;
    if (!targetId) {
      const res = await http<{
        success: boolean;
        data: Array<{ id: number; pendaftaran?: { mahasiswa?: { nomor_induk?: string } } }>;
      }>('/kp/staff/penyelesaian?tahap=1&status=PENDING');
      const found = (res.data ?? []).find(
        (item) => item.pendaftaran?.mahasiswa?.nomor_induk === nim,
      );
      targetId = found ? String(found.id) : undefined;
    }
    if (!targetId) throw new Error('ID penyelesaian tahap 1 tidak ditemukan.');
    await http(`/kp/staff/penyelesaian/${targetId}/approve`, { method: 'PATCH' });
    invalidateStaffSnapshotCache(nim);
  },

  async rejectCompletionStage1(
    nim: string,
    note: string,
    penyelesaianId?: string,
  ): Promise<void> {
    let targetId = penyelesaianId;
    if (!targetId) {
      const res = await http<{
        success: boolean;
        data: Array<{ id: number; pendaftaran?: { mahasiswa?: { nomor_induk?: string } } }>;
      }>('/kp/staff/penyelesaian?tahap=1&status=PENDING');
      const found = (res.data ?? []).find(
        (item) => item.pendaftaran?.mahasiswa?.nomor_induk === nim,
      );
      targetId = found ? String(found.id) : undefined;
    }
    if (!targetId) throw new Error('ID penyelesaian tahap 1 tidak ditemukan.');
    const cleanNote = note.trim() || 'Berkas penyelesaian Tahap 1 perlu diperbaiki.';
    await http(`/kp/staff/penyelesaian/${targetId}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ catatan: cleanNote }),
    });
    invalidateStaffSnapshotCache(nim);
  },

  async approveCompletionStage2(
    nim: string,
    _note?: string,
    penyelesaianId?: string,
  ): Promise<void> {
    let targetId = penyelesaianId;
    if (!targetId) {
      const res = await http<{
        success: boolean;
        data: Array<{ id: number; pendaftaran?: { mahasiswa?: { nomor_induk?: string } } }>;
      }>('/kp/staff/penyelesaian?tahap=2&status=PENDING');
      const found = (res.data ?? []).find(
        (item) => item.pendaftaran?.mahasiswa?.nomor_induk === nim,
      );
      targetId = found ? String(found.id) : undefined;
    }
    if (!targetId) throw new Error('ID penyelesaian tahap 2 tidak ditemukan.');
    await http(`/kp/staff/penyelesaian/${targetId}/approve`, { method: 'PATCH' });
    invalidateStaffSnapshotCache(nim);
  },

  async rejectCompletionStage2(
    nim: string,
    note: string,
    penyelesaianId?: string,
  ): Promise<void> {
    let targetId = penyelesaianId;
    if (!targetId) {
      const res = await http<{
        success: boolean;
        data: Array<{ id: number; pendaftaran?: { mahasiswa?: { nomor_induk?: string } } }>;
      }>('/kp/staff/penyelesaian?tahap=2&status=PENDING');
      const found = (res.data ?? []).find(
        (item) => item.pendaftaran?.mahasiswa?.nomor_induk === nim,
      );
      targetId = found ? String(found.id) : undefined;
    }
    if (!targetId) throw new Error('ID penyelesaian tahap 2 tidak ditemukan.');
    const cleanNote = note.trim() || 'Berkas penyelesaian Tahap 2 perlu diperbaiki.';
    await http(`/kp/staff/penyelesaian/${targetId}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ catatan: cleanNote }),
    });
    invalidateStaffSnapshotCache(nim);
  },

  async completeKP(nim: string, note?: string): Promise<void> {
    const snap = await kpStaffApi.getSnapshot({ force: true });
    const target = snap.students.find((s) => s.nim === nim);
    if (!target) throw new Error('Mahasiswa tidak ditemukan.');

    const stage = getCompletionStage(target);
    if (stage === 'STAGE_1_PENDING') {
      await kpStaffApi.approveCompletionStage1(nim, note, target.c1Data?.c1Id);
      return;
    }
    if (stage === 'STAGE_2_PENDING') {
      await kpStaffApi.approveCompletionStage2(nim, note, target.c2Data?.c2Id);
      return;
    }
    throw new Error('Mahasiswa belum berada pada tahap verifikasi penyelesaian yang aktif.');
  },

  async getDocumentSettings(opts?: { force?: boolean }): Promise<KpDocumentSettings> {
    const force = Boolean(opts?.force);
    if (
      !force &&
      kpSettingsCache &&
      Date.now() - kpSettingsCache.fetchedAt < KP_TEMPLATES_CACHE_TTL_MS
    ) {
      return kpSettingsCache.data;
    }

    if (force) {
      kpSettingsInFlight = null;
    } else if (kpSettingsInFlight) {
      return kpSettingsInFlight;
    }

    const promise = (async (): Promise<KpDocumentSettings> => {
      const [templates, periodeRes] = await Promise.all([
        kpStaffApi.getKpTemplates({ force }),
        http<{
          success: boolean;
          data?: { tanggalMulai?: string; tanggalSelesai?: string };
        }>('/kp/staff/pengaturan/periode-bimbingan'),
      ]);
      const mulai =
        periodeRes.data?.tanggalMulai || DEFAULT_KP_DOC_SETTINGS.tanggalMulaiBimbingan;
      const selesai =
        periodeRes.data?.tanggalSelesai || DEFAULT_KP_DOC_SETTINGS.tanggalSelesaiBimbingan;
      const result: KpDocumentSettings = {
        ...DEFAULT_KP_DOC_SETTINGS,
        ...templates,
        tanggalMulaiBimbingan: mulai,
        tanggalSelesaiBimbingan: selesai,
        batasWaktuBimbingan: selesai,
      };
      kpSettingsCache = { data: result, fetchedAt: Date.now() };
      return result;
    })().finally(() => {
      kpSettingsInFlight = null;
    });

    kpSettingsInFlight = promise;
    return promise;
  },

  async saveDocumentSettings(next: KpDocumentSettings): Promise<KpDocumentSettings> {
    const res = await http<{
      success: boolean;
      data?: { tanggalMulai: string; tanggalSelesai: string };
    }>('/kp/staff/pengaturan/periode-bimbingan', {
      method: 'PUT',
      body: JSON.stringify({
        tanggal_mulai: next.tanggalMulaiBimbingan,
        tanggal_selesai: next.tanggalSelesaiBimbingan,
      }),
    });
    const mulai = res.data?.tanggalMulai || next.tanggalMulaiBimbingan;
    const selesai = res.data?.tanggalSelesai || next.tanggalSelesaiBimbingan;
    invalidateKpSettingsCache();
    invalidateStaffSnapshotCache();
    return normalizeKpDocumentSettings({
      ...next,
      tanggalMulaiBimbingan: mulai,
      tanggalSelesaiBimbingan: selesai,
      batasWaktuBimbingan: selesai,
    });
  },

  async resetDocumentSettings(): Promise<KpDocumentSettings> {
    return kpStaffApi.saveDocumentSettings(DEFAULT_KP_DOC_SETTINGS);
  },

  async bulkGenerateKartuBimbingan(period?: {
    tanggalMulai?: string;
    tanggalSelesai?: string;
  }): Promise<{ updatedCount: number; tanggalMulai: string; tanggalSelesai: string }> {
    const res = await http<{
      success: boolean;
      data: { updatedCount: number; tanggalMulai: string; tanggalSelesai: string };
    }>('/kp/staff/kartu-bimbingan/bulk-generate', {
      method: 'POST',
      body: JSON.stringify(
        period?.tanggalMulai && period?.tanggalSelesai
          ? {
              tanggal_mulai: period.tanggalMulai,
              tanggal_selesai: period.tanggalSelesai,
            }
          : {},
      ),
    });
    invalidateStaffSnapshotCache();
    return res.data;
  },

  async getAnnouncements(opts?: { force?: boolean }): Promise<KpAnnouncement[]> {
    const force = Boolean(opts?.force);
    if (
      !force &&
      kpAnnouncementsCache &&
      Date.now() - kpAnnouncementsCache.fetchedAt < KP_TEMPLATES_CACHE_TTL_MS
    ) {
      return kpAnnouncementsCache.data;
    }

    if (force) {
      kpAnnouncementsInFlight = null;
    } else if (kpAnnouncementsInFlight) {
      return kpAnnouncementsInFlight;
    }

    const promise = (async (): Promise<KpAnnouncement[]> => {
      const res = await http<{ success: boolean; data?: KpAnnouncement[] }>(
        '/kp/staff/pengaturan/pengumuman',
      );
      const list = Array.isArray(res.data) ? res.data : [];
      kpAnnouncementsCache = { data: list, fetchedAt: Date.now() };
      return list;
    })().finally(() => {
      kpAnnouncementsInFlight = null;
    });

    kpAnnouncementsInFlight = promise;
    return promise;
  },

  async createAnnouncement(input: { title: string; body: string; at?: string }): Promise<KpAnnouncement[]> {
    const title = input.title.trim();
    const body = input.body.trim();
    if (!title || !body) {
      throw new Error('Judul dan isi pengumuman wajib diisi.');
    }
    await http('/kp/staff/pengaturan/pengumuman', {
      method: 'POST',
      body: JSON.stringify({
        title,
        body,
        ...(input.at ? { at: input.at } : {}),
      }),
    });
    invalidateKpAnnouncementsCache();
    invalidateStaffSnapshotCache();
    return kpStaffApi.getAnnouncements({ force: true });
  },

  async updateAnnouncement(
    id: string,
    input: { title: string; body: string; at?: string },
  ): Promise<KpAnnouncement[]> {
    const title = input.title.trim();
    const body = input.body.trim();
    if (!title || !body) {
      throw new Error('Judul dan isi pengumuman wajib diisi.');
    }
    await http(`/kp/staff/pengaturan/pengumuman/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify({
        title,
        body,
        ...(input.at ? { at: input.at } : {}),
      }),
    });
    invalidateKpAnnouncementsCache();
    invalidateStaffSnapshotCache();
    return kpStaffApi.getAnnouncements({ force: true });
  },

  async deleteAnnouncement(id: string): Promise<KpAnnouncement[]> {
    await http(`/kp/staff/pengaturan/pengumuman/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    invalidateKpAnnouncementsCache();
    invalidateStaffSnapshotCache();
    return kpStaffApi.getAnnouncements({ force: true });
  },

  async resetAnnouncements(): Promise<KpAnnouncement[]> {
    invalidateKpAnnouncementsCache();
    return kpStaffApi.getAnnouncements({ force: true });
  },
};
