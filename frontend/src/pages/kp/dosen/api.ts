import { API, getAuthToken, http } from '../../../lib/http';
import { type Status } from '../../../types';
import {
  type KartuBimbinganPeriod,
  type KpGradeInfo,
  type LogbookEntry,
  type StudentKP,
} from '../mahasiswa/api';
import {
  buildAutoStudentData,
  deleteDetailedKpGrade,
  getDetailedKpGrade,
  saveDetailedKpGrade,
  type KpTrackType,
  type StoredKpGradePayload,
} from './penilaianKp';

export interface AdviseeKP {
  pendaftaranKpId?: number;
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
  title: string;
  jalurKp: string;
  trackType: KpTrackType;
  assignedDosen?: string;
  regStatus: string;
  extStatus?: string;
  extSubmittedAt?: string;
  extData?: Record<string, string>;
  kartuBimbinganPeriod?: KartuBimbinganPeriod;
  c1Status?: string;
  c2Status?: string;
  c1Data?: Record<string, string>;
  c2Data?: Record<string, string | number | null | undefined>;
  grade?: KpGradeInfo & {
    curriculum?: '2019' | '2024';
    formNilaiStatus?: 'DRAFT_DOSEN' | 'MENUNGGU_TTD_KAPRODI' | 'TERKIRIM_STAF';
    rubric?: StoredKpGradePayload['rubric'];
    batasWaktuBimbingan?: string | null;
    gradedAt?: string;
    signedByKaprodi?: string;
    kaprodiSignedAt?: string;
    dosenSignatureDataUri?: string | null;
    kaprodiSignatureDataUri?: string | null;
    kaprodiSignaturePath?: string | null;
    pdfUrl?: string | null;
  };
  autoData: ReturnType<typeof buildAutoStudentData>;
  canGrade: boolean;
  gradeLockReason?: string;
}

export interface DosenLogbookItem extends LogbookEntry {
  pendaftaranKpId?: number;
  nim: string;
  studentName: string;
  company: string;
  parafApplied?: boolean;
  namaMahasiswa?: string;
  nimMahasiswa?: string;
  bidangKerja?: string;
  prosesPenyelesaian?: string;
  luaranHasil?: string;
  fotoName?: string;
  fotoStorageKey?: string;
  fotoDataUrl?: string;
}

export interface AnnouncementItem {
  id: string | number;
  title: string;
  body: string;
  at?: string;
}

export interface DosenKpSnapshot {
  advisees: AdviseeKP[];
  nilaiAdvisees: AdviseeKP[];
  logbooks: DosenLogbookItem[];
  announcements?: AnnouncementItem[];
}

interface BackendAdviseeItem {
  pendaftaran_kp_id?: number;
  nim?: string;
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  company?: string;
  field?: string;
  company_address?: string;
  city?: string;
  company_contact?: string;
  field_supervisor?: string;
  title?: string;
  jenis_kp?: string;
  jalur_kp?: string;
  track_type?: KpTrackType;
  assigned_dosen?: string | null;
  reg_status?: string;
  ext_status?: string;
  ext_submitted_at?: string | null;
  ext_data?: Record<string, string> | null;
  kartu_bimbingan_period?: KartuBimbinganPeriod | null;
  c1_status?: string | null;
  c2_status?: string | null;
  c1_data?: Record<string, string> | null;
  c2_data?: Record<string, string | number | null> | null;
  grade?: {
    curriculum?: '2019' | '2024' | null;
    score?: number | string | null;
    gradeLetter?: string | null;
    status?: string | null;
    formNilaiStatus?: 'DRAFT_DOSEN' | 'MENUNGGU_TTD_KAPRODI' | 'TERKIRIM_STAF' | null;
    rubric?: StoredKpGradePayload['rubric'] | null;
    note?: string | null;
    batasWaktuBimbingan?: string | null;
    gradedBy?: string | null;
    gradedAt?: string | null;
    signedByKaprodi?: string | null;
    kaprodiSignedAt?: string | null;
    dosenSignatureDataUri?: string | null;
    kaprodi_signature_data_url?: string | null;
    kaprodi_signature_path?: string | null;
    kaprodiSignatureDataUri?: string | null;
    pdf_url?: string | null;
  } | null;
  can_grade?: boolean;
  grade_lock_reason?: string | null;
}

interface BackendLogbookItem {
  id: string | number;
  pendaftaran_kp_id?: number;
  nim?: string;
  student_name?: string;
  company?: string;
  tanggal?: string;
  aktivitas?: string;
  bidang_kerja?: string;
  proses_penyelesaian?: string;
  luaran_hasil?: string;
  status?: Status;
  paraf_applied?: boolean;
  catatan_pembimbing?: string | null;
}

interface BackendSnapshotResponse {
  success?: boolean;
  message?: string;
  data?: {
    advisees?: BackendAdviseeItem[];
    nilai_advisees?: BackendAdviseeItem[];
    logbooks?: BackendLogbookItem[];
    announcements?: AnnouncementItem[];
  };
}

function normalizeName(val?: string): string {
  return (val || '')
    .toLowerCase()
    .replace(/\b(prof|dr|ir|s\.t|s\.kom|s\.si|m\.t|m\.kom|m\.si|ph\.d)\b\.?/gi, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isStudentAssignedToDosen(
  s: StudentKP,
  dosenName?: string,
  role?: string | null,
): boolean {
  if (role === 'kaprodi' || role === 'sekprodi') return true;

  const target = normalizeName(dosenName);
  if (!target) return false;

  const assigned = normalizeName(
    s.assignedDosen || s.regData?.dosen || s.regData?.dosen1 || s.regFormDoc?.dosen1 || '',
  );

  if (!assigned) return false;
  return assigned === target || assigned.includes(target) || target.includes(assigned);
}

function resolveScope(role?: string | null): 'all' | 'self' {
  return role === 'kaprodi' || role === 'sekprodi' ? 'all' : 'self';
}

function resolveCacheKey(userKey?: string | number | null, role?: string | null): string {
  const scope = resolveScope(role);
  const uid = userKey != null && String(userKey).trim() !== '' ? String(userKey).trim() : 'anon';
  return `${uid}:${scope}`;
}

function mapAdvisee(raw: BackendAdviseeItem): AdviseeKP {
  const nim = raw.nim ?? '';
  const name = raw.name ?? '-';
  const email = raw.email ?? '-';
  const phone = raw.phone ?? '-';
  const company = raw.company ?? '-';
  const title = raw.title ?? '-';
  const fieldSupervisor = raw.field_supervisor ?? '-';
  const assignedDosen = raw.assigned_dosen ?? undefined;
  const trackType: KpTrackType =
    raw.track_type ?? (raw.jenis_kp === 'rekognisi' ? 'REKOGNISI' : 'NON_REKOGNISI');
  const jalurKp =
    raw.jalur_kp || (trackType === 'REKOGNISI' ? 'Magang Rekognisi' : 'Magang (Non-Rekognisi)');

  const grade: AdviseeKP['grade'] = raw.grade
    ? {
        curriculum: raw.grade.curriculum ?? undefined,
        score: raw.grade.score ?? undefined,
        gradeLetter: raw.grade.gradeLetter ?? undefined,
        status: raw.grade.status ?? undefined,
        formNilaiStatus: raw.grade.formNilaiStatus ?? undefined,
        rubric: raw.grade.rubric ?? undefined,
        note: raw.grade.note ?? undefined,
        batasWaktuBimbingan: raw.grade.batasWaktuBimbingan ?? undefined,
        gradedBy: raw.grade.gradedBy ?? undefined,
        gradedAt: raw.grade.gradedAt ?? undefined,
        signedByKaprodi: raw.grade.signedByKaprodi ?? undefined,
        kaprodiSignedAt: raw.grade.kaprodiSignedAt ?? undefined,
        dosenSignatureDataUri: raw.grade.dosenSignatureDataUri ?? null,
        kaprodiSignatureDataUri:
          raw.grade.kaprodi_signature_data_url ?? raw.grade.kaprodiSignatureDataUri ?? null,
        kaprodiSignaturePath: raw.grade.kaprodi_signature_path ?? null,
        pdfUrl: raw.grade.pdf_url ?? null,
      }
    : undefined;

  return {
    pendaftaranKpId: raw.pendaftaran_kp_id,
    nim,
    name,
    email,
    phone,
    company,
    field: raw.field ?? '-',
    companyAddress: raw.company_address ?? '-',
    city: raw.city ?? '-',
    companyContact: raw.company_contact ?? '-',
    fieldSupervisor,
    title,
    jalurKp,
    trackType,
    assignedDosen,
    regStatus: raw.reg_status ?? 'APPROVED',
    extStatus: raw.ext_status ?? 'NONE',
    extSubmittedAt: raw.ext_submitted_at ?? undefined,
    extData: raw.ext_data ?? undefined,
    kartuBimbinganPeriod: raw.kartu_bimbingan_period ?? undefined,
    c1Status: raw.c1_status ?? undefined,
    c2Status: raw.c2_status ?? undefined,
    c1Data: raw.c1_data ?? undefined,
    c2Data: raw.c2_data ?? undefined,
    grade,
    autoData: {
      nama: name,
      nim,
      alamat: raw.address ?? '-',
      telp: phone,
      email,
      topik: title,
      instansi: company,
      pembimbingKampus: assignedDosen || '-',
      pembimbingLapangan: fieldSupervisor,
    },
    canGrade: Boolean(raw.can_grade),
    gradeLockReason: raw.grade_lock_reason ?? undefined,
  };
}

function mapLogbook(raw: BackendLogbookItem): DosenLogbookItem {
  return {
    id: String(raw.id),
    pendaftaranKpId: raw.pendaftaran_kp_id,
    nim: raw.nim ?? '',
    studentName: raw.student_name ?? '-',
    company: raw.company ?? '-',
    tanggal: raw.tanggal ?? '',
    aktivitas: raw.aktivitas ?? '',
    bidangKerja: raw.bidang_kerja ?? '',
    prosesPenyelesaian: raw.proses_penyelesaian ?? '',
    luaranHasil: raw.luaran_hasil ?? '',
    status: raw.status ?? 'PENDING',
    parafApplied: Boolean(raw.paraf_applied),
    catatanPembimbing: raw.catatan_pembimbing ?? undefined,
  };
}

const snapshotCache = new Map<string, DosenKpSnapshot>();
const inflightSnapshot = new Map<string, Promise<DosenKpSnapshot>>();

if (typeof window !== 'undefined') {
  const clearCache = () => {
    snapshotCache.clear();
    inflightSnapshot.clear();
  };
  window.addEventListener('kp:logbook-mutated', clearCache);
  window.addEventListener('kp:grade-finalized', clearCache);
  window.addEventListener('kp:settings-updated', clearCache);
}

export interface GetSnapshotOptions {
  force?: boolean;
  userKey?: string | number | null;
}

export interface DosenSignatureSettings {
  has_signature: boolean;
  signature_url: string | null;
  signature_data_url: string | null;
  has_paraf: boolean;
  paraf_url: string | null;
  paraf_data_url: string | null;
  use_signature_form_nilai: boolean;
  auto_paraf_logbook: boolean;
}

const settingsCache = new Map<string, DosenSignatureSettings>();
const inflightSettings = new Map<string, Promise<DosenSignatureSettings>>();

function resolveSettingsKey(userKey?: string | number | null): string {
  return userKey != null && String(userKey).trim() !== '' ? String(userKey).trim() : 'anon';
}

function notifySettingsChanged(
  updated?: DosenSignatureSettings,
  userKey?: string | number | null,
): void {
  snapshotCache.clear();
  inflightSnapshot.clear();
  settingsCache.clear();
  inflightSettings.clear();
  if (updated) {
    settingsCache.set(resolveSettingsKey(userKey), updated);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('kp:settings-updated'));
  }
}

export interface GetSettingsOptions {
  force?: boolean;
  userKey?: string | number | null;
}

export const dosenSettingsApi = {
  getCachedSettings(userKey?: string | number | null): DosenSignatureSettings | null {
    return settingsCache.get(resolveSettingsKey(userKey)) ?? null;
  },

  invalidateSettings(userKey?: string | number | null): void {
    if (userKey !== undefined) {
      const key = resolveSettingsKey(userKey);
      settingsCache.delete(key);
      inflightSettings.delete(key);
    } else {
      settingsCache.clear();
      inflightSettings.clear();
    }
  },

  async getSettings(options: GetSettingsOptions = {}): Promise<DosenSignatureSettings> {
    const key = resolveSettingsKey(options.userKey);
    const { force = false } = options;

    if (!force) {
      const existing = inflightSettings.get(key);
      if (existing) return existing;
    }

    const req = (async () => {
      const res = await http<{ success: boolean; data: DosenSignatureSettings }>(
        '/dosen/pengaturan',
      );
      settingsCache.set(key, res.data);
      return res.data;
    })();

    inflightSettings.set(key, req);
    try {
      return await req;
    } finally {
      if (inflightSettings.get(key) === req) {
        inflightSettings.delete(key);
      }
    }
  },

  async updateSettings(
    payload: {
      use_signature_form_nilai?: boolean;
      auto_paraf_logbook?: boolean;
    },
    userKey?: string | number | null,
  ): Promise<DosenSignatureSettings> {
    const res = await http<{ success: boolean; data: DosenSignatureSettings }>(
      '/dosen/pengaturan',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
    );
    notifySettingsChanged(res.data, userKey);
    return res.data;
  },

  async uploadSignature(
    file: File,
    userKey?: string | number | null,
  ): Promise<DosenSignatureSettings> {
    const formData = new FormData();
    formData.append('signature', file);
    const res = await http<{ success: boolean; data: DosenSignatureSettings }>(
      '/dosen/pengaturan/signature',
      {
        method: 'POST',
        body: formData,
      },
    );
    notifySettingsChanged(res.data, userKey);
    return res.data;
  },

  async deleteSignature(
    userKey?: string | number | null,
  ): Promise<DosenSignatureSettings> {
    const res = await http<{ success: boolean; data: DosenSignatureSettings }>(
      '/dosen/pengaturan/signature',
      {
        method: 'DELETE',
      },
    );
    notifySettingsChanged(res.data, userKey);
    return res.data;
  },

  async uploadParaf(
    file: File,
    userKey?: string | number | null,
  ): Promise<DosenSignatureSettings> {
    const formData = new FormData();
    formData.append('paraf', file);
    const res = await http<{ success: boolean; data: DosenSignatureSettings }>(
      '/dosen/pengaturan/paraf',
      {
        method: 'POST',
        body: formData,
      },
    );
    notifySettingsChanged(res.data, userKey);
    return res.data;
  },

  async deleteParaf(
    userKey?: string | number | null,
  ): Promise<DosenSignatureSettings> {
    const res = await http<{ success: boolean; data: DosenSignatureSettings }>(
      '/dosen/pengaturan/paraf',
      {
        method: 'DELETE',
      },
    );
    notifySettingsChanged(res.data, userKey);
    return res.data;
  },
};

export const dosenKpApi = {
  getCachedSnapshot(
    role?: string | null,
    userKey?: string | number | null,
  ): DosenKpSnapshot | null {
    return snapshotCache.get(resolveCacheKey(userKey, role)) ?? null;
  },

  invalidateSnapshot(): void {
    snapshotCache.clear();
    inflightSnapshot.clear();
  },

  async getSnapshot(
    dosenName?: string,
    role?: string | null,
    options: GetSnapshotOptions = {},
  ): Promise<DosenKpSnapshot> {
    const scope = resolveScope(role);
    const cacheKey = resolveCacheKey(options.userKey ?? dosenName, role);
    const { force = false } = options;

    if (!force) {
      const existing = inflightSnapshot.get(cacheKey);
      if (existing) return existing;
    }

    const req = (async () => {
      const res = await http<BackendSnapshotResponse>(
        `/kp/dosen/snapshot?scope=${scope}`,
      );

      const payload = res?.data;
      if (!payload || !Array.isArray(payload.advisees) || !Array.isArray(payload.logbooks)) {
        throw new Error('Format snapshot dashboard dosen KP tidak valid.');
      }

      const mappedAdvisees = payload.advisees.map(mapAdvisee);
      const mappedNilaiAdvisees = Array.isArray(payload.nilai_advisees)
        ? payload.nilai_advisees.map(mapAdvisee)
        : mappedAdvisees.filter((m) => m.canGrade || Boolean(m.grade?.gradeLetter));

      const snapshot: DosenKpSnapshot = {
        advisees: mappedAdvisees,
        nilaiAdvisees: mappedNilaiAdvisees,
        logbooks: payload.logbooks.map(mapLogbook),
        announcements: Array.isArray(payload.announcements) ? payload.announcements : [],
      };

      snapshotCache.set(cacheKey, snapshot);
      return snapshot;
    })();

    inflightSnapshot.set(cacheKey, req);
    try {
      return await req;
    } finally {
      if (inflightSnapshot.get(cacheKey) === req) {
        inflightSnapshot.delete(cacheKey);
      }
    }
  },

  async reviewLogbook(
    _nim: string,
    logbookId: string,
    _tanggal: string,
    decision: 'APPROVED' | 'REJECTED',
    _reviewerName: string,
    note?: string,
  ): Promise<void> {
    const cleanNote = (note || '').trim();
    if (decision === 'APPROVED') {
      await http(`/kp/dosen/logbook/${encodeURIComponent(logbookId)}/approve`, {
        method: 'PATCH',
      });
    } else {
      await http(`/kp/dosen/logbook/${encodeURIComponent(logbookId)}/reject`, {
        method: 'PATCH',
        body: JSON.stringify({
          catatan: cleanNote || 'Perlu revisi catatan logbook.',
        }),
      });
    }

    this.invalidateSnapshot();
  },

  async saveGrade(
    nim: string,
    payload: StoredKpGradePayload,
    _isUpdate = false,
    useSignature?: boolean,
  ): Promise<void> {
    const previousDetail = getDetailedKpGrade(nim);
    saveDetailedKpGrade(nim, payload);

    try {
      await http(`/kp/dosen/nilai/${encodeURIComponent(nim)}`, {
        method: 'PUT',
        body: JSON.stringify({
          curriculum: payload.curriculum,
          track_type: payload.trackType,
          jalur_kp: payload.jalurKp,
          score: payload.score,
          grade_letter: payload.gradeLetter,
          rubric: payload.rubric,
          catatan: payload.note ?? '',
          batas_waktu_bimbingan: payload.batasWaktuBimbingan || undefined,
          use_signature: useSignature,
          graded_by: payload.gradedBy,
          graded_at: payload.gradedAt,
        }),
      });
      this.invalidateSnapshot();
    } catch (err) {
      if (previousDetail) {
        saveDetailedKpGrade(nim, previousDetail);
      } else {
        try {
          deleteDetailedKpGrade(nim);
        } catch {
          // Abaikan error rollback
        }
      }
      throw err;
    }
  },

  async kirimKaprodi(nim: string, useSignature: boolean): Promise<void> {
    await http(`/kp/dosen/nilai/${encodeURIComponent(nim)}/kirim-kaprodi`, {
      method: 'POST',
      body: JSON.stringify({ use_signature: useSignature }),
    });
    const current = getDetailedKpGrade(nim);
    if (current) {
      saveDetailedKpGrade(nim, {
        ...current,
        formNilaiStatus: 'MENUNGGU_TTD_KAPRODI',
      });
    }
    this.invalidateSnapshot();
  },

  async fetchFormNilaiPdfUrl(
    pendaftaranId: string | number,
    cacheBust?: string | number,
  ): Promise<string> {
    const token = getAuthToken();
    const v = encodeURIComponent(String(cacheBust ?? Date.now()));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const res = await fetch(`${API}/kp/dosen/penilaian/${pendaftaranId}/pdf?v=${v}`, {
        cache: 'no-store',
        signal: controller.signal,
        headers: {
          Accept: 'application/pdf,*/*',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (!res.ok) {
        let msg = `Gagal memuat Form Nilai KP PDF (${res.status})`;
        try {
          const json = (await res.json()) as { message?: string };
          if (json?.message) msg = json.message;
        } catch {
          // Abaikan bila respon bukan JSON
        }
        throw new Error(msg);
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

  async deleteGrade(nim: string): Promise<void> {
    const previousDetail = getDetailedKpGrade(nim);
    deleteDetailedKpGrade(nim);

    try {
      await http(`/kp/dosen/nilai/${encodeURIComponent(nim)}`, {
        method: 'DELETE',
      });
      this.invalidateSnapshot();
    } catch (err) {
      if (previousDetail) {
        try {
          saveDetailedKpGrade(nim, previousDetail);
        } catch {
          // Abaikan error rollback
        }
      }
      throw err;
    }
  },
};
