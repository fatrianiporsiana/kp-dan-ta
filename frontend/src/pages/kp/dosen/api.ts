import { http } from '../../../lib/http';
import { type Status } from '../../../types';
import {
  kpApi,
  loadKpStudents,
  saveKpStudents,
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
  c2Data?: Record<string, string>;
  grade?: KpGradeInfo;
  autoData: ReturnType<typeof buildAutoStudentData>;
  canGrade: boolean;
  gradeLockReason?: string;
}

export interface DosenLogbookItem extends LogbookEntry {
  pendaftaranKpId?: number;
  nim: string;
  studentName: string;
  company: string;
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
  c2_data?: Record<string, string> | null;
  grade?: {
    score?: number | string | null;
    gradeLetter?: string | null;
    status?: string | null;
    note?: string | null;
    gradedBy?: string | null;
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
  catatan_pembimbing?: string | null;
}

interface BackendSnapshotResponse {
  success?: boolean;
  message?: string;
  data?: {
    advisees?: BackendAdviseeItem[];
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

  const grade: KpGradeInfo | undefined = raw.grade
    ? {
        score: raw.grade.score ?? undefined,
        gradeLetter: raw.grade.gradeLetter ?? undefined,
        status: raw.grade.status ?? undefined,
        note: raw.grade.note ?? undefined,
        gradedBy: raw.grade.gradedBy ?? undefined,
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
    catatanPembimbing: raw.catatan_pembimbing ?? undefined,
  };
}

const snapshotCache = new Map<string, DosenKpSnapshot>();
const inflightSnapshot = new Map<string, Promise<DosenKpSnapshot>>();

if (typeof window !== 'undefined') {
  window.addEventListener('kp:logbook-mutated', () => {
    snapshotCache.clear();
    inflightSnapshot.clear();
  });
}

export interface GetSnapshotOptions {
  force?: boolean;
  userKey?: string | number | null;
}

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

      const snapshot: DosenKpSnapshot = {
        advisees: payload.advisees.map(mapAdvisee),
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
  ): Promise<void> {
    const previousDetail = getDetailedKpGrade(nim);
    saveDetailedKpGrade(nim, payload);

    try {
      await kpApi.saveKpGrade(nim, {
        score: payload.score,
        gradeLetter: payload.gradeLetter,
        curriculum: payload.curriculum,
        trackType: payload.trackType,
        jalurKp: payload.jalurKp,
        note: payload.note,
        gradedBy: payload.gradedBy,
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

  async deleteGrade(nim: string): Promise<void> {
    const previousDetail = getDetailedKpGrade(nim);
    deleteDetailedKpGrade(nim);

    try {
      const students = loadKpStudents();
      const idx = students.findIndex((s) => s.nim === nim);
      if (idx === -1) throw new Error('Mahasiswa tidak ditemukan.');

      const { grade: _removed, ...rest } = students[idx];
      students[idx] = rest;
      saveKpStudents(students);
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
