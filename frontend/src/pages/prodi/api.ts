import { http, invalidateHttpCache } from '../../lib/http';
import {
  type DosenOption,
  type StudentKP,
} from '../kp/mahasiswa/api';
import {
  kpStaffApi,
  mapStaffPendaftaranToStudent,
  type BackendStaffPendaftaran,
  type KpAnnouncement,
  type KpDocumentSettings,
} from '../kp/staff/api';
import {
  findDefenseScheduleConflicts,
  getTaLecturerQuotas,
  getTaLecturerWorkloads,
  taStaffApi,
  type Lecturer as TaLecturer,
  type StudentTA,
  type TaAnnouncement,
  type TaDocumentSettings,
} from '../ta/staff/api';
import { openSuratPermohonanPreviewPdf, type Examinee } from '../ta/dosen/api';

/**
 * Layer data modul Prodi (Kaprodi + Sekprodi).
 */

export type ReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface Lecturer {
  id: string;
  name: string;
  nidn: string;
}

export interface RekapKP {
  nim: string;
  name: string;
  company: string;
  field: string;
  supervisor?: Lecturer;
  fieldSupervisor?: string;
  stage: 'PENDAFTARAN' | 'BIMBINGAN' | 'PENYELESAIAN' | 'SELESAI';
  finalScore?: number;
  grade?: 'A' | 'A-' | 'B+' | 'B' | 'C+' | 'C' | '-';
  submittedAt: string;
}

export interface PendingKpSupervisorAcc {
  nim: string;
  name: string;
  jalurKp: string;
  company: string;
  title: string;
  proposedDosen: string;
  proposedDosen2: string;
  assignedDosen?: string;
  prodiApprovalStatus: 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';
  student: StudentKP;
}

export interface PendingTaSupervisorAcc {
  nim: string;
  name: string;
  track: StudentTA['track'];
  regular: StudentTA['regular'];
  title: string;
  proposed1: string;
  proposed2: string;
  student: StudentTA;
}

export interface TaLecturerQuotaSummary {
  lecturer: TaLecturer;
  used: number;
  maxQuota: number;
  isFull: boolean;
}

export interface TaLecturerWorkloadSummary {
  lecturer: TaLecturer;
  adviseeCount: number;
  maxQuota: number;
  isFull: boolean;
  examinerCount: number;
}

export interface TaProdiStats {
  totalRegistered: number;
  pendingSupervisor: number;
  pendingDefense: number;
  scheduledDefense: number;
}

export interface DosenQuotaSummary {
  id?: number;
  name: string;
  nomorInduk?: string | null;
  used: number;
  maxQuota: number;
  isFull: boolean;
}

export interface KpPlottingListResult {
  items: PendingKpSupervisorAcc[];
  dosenQuotas: DosenQuotaSummary[];
}

export interface KpPlottingDetailResult {
  item: PendingKpSupervisorAcc;
  dosenQuotas: DosenQuotaSummary[];
}

export interface KaprodiNilaiSummary {
  nim: string;
  nama: string;
  formNilaiStatus: 'MENUNGGU_TTD_KAPRODI' | 'TERKIRIM_STAF';
}

export interface Stats {
  totalKP: number;
  kpSelesai: number;
  kpBerjalan: number;
  menungguAcc: number;
  menungguPlotting: number;
  menungguPengesahanNilai: number;
}

export interface Snapshot {
  user: { name: string; email: string; isKaprodi: boolean; isSekprodi: boolean; activeRole: 'kaprodi' | 'sekprodi' };
  stats: Stats;
  taStats: TaProdiStats;
  rekapKP: RekapKP[];
  pendingKpAcc: PendingKpSupervisorAcc[];
  kaprodiNilai: KaprodiNilaiSummary[];
  kpAnnouncements: KpAnnouncement[];
  kpDocumentSettings: KpDocumentSettings;
  pendingTaAcc: PendingTaSupervisorAcc[];
  taStudents: StudentTA[];
  pendingTaSidang: StudentTA[];
  scheduledTaSidang: StudentTA[];
  taAnnouncements: TaAnnouncement[];
  taDocumentSettings: TaDocumentSettings;
  dosenQuotas: DosenQuotaSummary[];
  taLecturerQuotas: TaLecturerQuotaSummary[];
  taLecturerWorkloads: TaLecturerWorkloadSummary[];
  taLecturers: TaLecturer[];
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function buildRekapKP(students: StudentKP[]): RekapKP[] {
  return students
    .filter((s) => s.regStatus && s.regStatus !== 'NONE')
    .map((s) => {
      const dosenName = s.assignedDosen || s.regData?.dosen;
      const stage: RekapKP['stage'] =
        s.regStatus === 'COMPLETED' || s.c2Status === 'COMPLETED'
          ? 'SELESAI'
          : s.c1Status === 'PENDING' || s.c2Status === 'PENDING'
          ? 'PENYELESAIAN'
          : s.prodiApprovalStatus === 'APPROVED' || s.regStatus === 'APPROVED'
          ? 'BIMBINGAN'
          : 'PENDAFTARAN';

      return {
        nim: s.nim,
        name: s.name,
        company: s.company || '-',
        field: s.field || 'Umum',
        supervisor: dosenName ? { id: dosenName, name: dosenName, nidn: '-' } : undefined,
        fieldSupervisor: s.fieldSupervisor || undefined,
        stage,
        finalScore: s.grade?.score != null ? Number(s.grade.score) : undefined,
        grade: (s.grade?.gradeLetter as RekapKP['grade']) ?? '-',
        submittedAt: s.regSubmittedAt || new Date().toISOString(),
      };
    });
}

function computeStats(
  rekapKP: RekapKP[],
  menungguPlotting: number,
  menungguPengesahanNilai: number,
): Stats {
  const kpSelesai = rekapKP.filter((r) => r.stage === 'SELESAI').length;
  return {
    totalKP: rekapKP.length,
    kpSelesai,
    kpBerjalan: rekapKP.length - kpSelesai,
    menungguAcc: menungguPlotting,
    menungguPlotting,
    menungguPengesahanNilai,
  };
}

interface BackendPlottingQuota {
  id: number;
  name: string;
  nomor_induk?: string | null;
  used: number;
  max_quota: number;
  is_full: boolean;
}

function mapPlottingStudent(raw: BackendStaffPendaftaran): PendingKpSupervisorAcc {
  const s = mapStaffPendaftaranToStudent(raw);
  return {
    nim: s.nim,
    name: s.name,
    jalurKp:
      (s.regData?.jalurKp || '').toLowerCase().includes('rekognisi')
        ? 'Rekognisi'
        : 'Non-Rekognisi',
    company: s.company || '-',
    title: s.regData?.judul || '-',
    proposedDosen: s.regData?.dosen || '',
    proposedDosen2: s.regData?.dosen2 || '',
    assignedDosen: s.assignedDosen,
    prodiApprovalStatus: s.prodiApprovalStatus || 'PENDING',
    student: s,
  };
}

function mapPlottingQuotas(raw: BackendPlottingQuota[] | undefined): DosenQuotaSummary[] {
  return (Array.isArray(raw) ? raw : []).map((q) => ({
    id: q.id,
    name: q.name,
    nomorInduk: q.nomor_induk ?? null,
    used: Number(q.used ?? 0),
    maxQuota: Number(q.max_quota ?? 4),
    isFull: Boolean(q.is_full),
  }));
}

export type ProdiSnapshotScope = 'all' | 'kp' | 'ta';

const PRODI_SNAPSHOT_FRESH_TTL_MS = 20_000;
const PRODI_PLOTTING_CACHE_TTL_MS = 15_000;

interface CachedProdiSnapshot {
  key: string;
  data: Snapshot;
  fetchedAt: number;
}

const prodiSnapshotCache = new Map<string, CachedProdiSnapshot>();
const prodiSnapshotInFlight = new Map<string, Promise<Snapshot>>();

const plottingListCache = new Map<string, { data: KpPlottingListResult; fetchedAt: number }>();
const plottingListInFlight = new Map<string, Promise<KpPlottingListResult>>();

const plottingDetailCache = new Map<string, { data: KpPlottingDetailResult; fetchedAt: number }>();
const plottingDetailInFlight = new Map<string, Promise<KpPlottingDetailResult>>();

const EMPTY_KP_SETTINGS: KpDocumentSettings = {
  tanggalMulaiBimbingan: '',
  tanggalSelesaiBimbingan: '',
  tanggalMulaiPenyelesaian: '',
  tanggalSelesaiPenyelesaian: '',
  batasWaktuBimbingan: '',
  batasWaktuPenyelesaian: '',
};

const EMPTY_TA_SETTINGS: TaDocumentSettings = {
  tanggalMulaiBimbingan: '',
  tanggalSelesaiBimbingan: '',
  tanggalMulaiPenyelesaian: '',
  tanggalSelesaiPenyelesaian: '',
  batasWaktuBimbingan: '',
  batasWaktuPenyelesaian: '',
};

function getProdiUserKey(
  role?: string | null,
  authUser?: { name?: string | null; email?: string | null } | null,
  scope: ProdiSnapshotScope = 'all',
): string {
  const activeRole = role === 'sekprodi' ? 'sekprodi' : 'kaprodi';
  const email = authUser?.email?.trim().toLowerCase() || '';
  return `${activeRole}:${email}:${scope}`;
}

function computeDefenseEndTime(startTime: string, explicitEnd?: string): string {
  const toMins = (t: string): number | null => {
    const m = /^(\d{2}):(\d{2})$/.exec(t.trim());
    if (!m) return null;
    const hh = Number(m[1]);
    const mm = Number(m[2]);
    if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
    return hh * 60 + mm;
  };
  const startMins = toMins(startTime);
  if (startMins === null) return startTime;
  const endMins = explicitEnd ? toMins(explicitEnd) : null;
  if (endMins !== null && endMins > startMins) {
    return explicitEnd!.trim();
  }
  const target = Math.min(23 * 60 + 59, startMins + 90);
  if (target <= startMins) {
    return '23:59';
  }
  const hh = String(Math.floor(target / 60)).padStart(2, '0');
  const mm = String(target % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export const prodiApi = {
  getCachedSnapshot(
    role?: string | null,
    authUser?: { name?: string | null; email?: string | null } | null,
    scope: ProdiSnapshotScope = 'all',
  ): Snapshot | null {
    const key = getProdiUserKey(role, authUser, scope);
    const cached = prodiSnapshotCache.get(key);
    if (cached) {
      return clone(cached.data);
    }
    if (scope !== 'all') {
      const allCached = prodiSnapshotCache.get(getProdiUserKey(role, authUser, 'all'));
      if (allCached) {
        return clone(allCached.data);
      }
    }
    return null;
  },

  getCachedKpPlottingList(params?: {
    q?: string;
    status?: 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';
    jalur?: 'ALL' | 'rekognisi' | 'non_rekognisi';
  }): KpPlottingListResult | null {
    const query = new URLSearchParams();
    if (params?.q?.trim()) query.set('q', params.q.trim());
    if (params?.status && params.status !== 'ALL') query.set('status', params.status);
    if (params?.jalur && params.jalur !== 'ALL') query.set('jalur', params.jalur);
    const cacheKey = query.toString() || '__ALL__';
    const cached = plottingListCache.get(cacheKey);
    return cached ? clone(cached.data) : null;
  },

  getCachedKpPlottingDetail(nim: string): KpPlottingDetailResult | null {
    const cached = plottingDetailCache.get(nim.trim());
    return cached ? clone(cached.data) : null;
  },

  invalidateSnapshot(): void {
    prodiSnapshotCache.clear();
    prodiSnapshotInFlight.clear();
    plottingListCache.clear();
    plottingListInFlight.clear();
    plottingDetailCache.clear();
    plottingDetailInFlight.clear();
    kpStaffApi.invalidateSnapshot();
    taStaffApi.invalidateSnapshot();
    invalidateHttpCache();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('kp:prodi-mutated'));
    }
  },

  async getSnapshot(
    role?: string | null,
    authUser?: { name?: string | null; email?: string | null } | null,
    opts?: { force?: boolean; scope?: ProdiSnapshotScope },
  ): Promise<Snapshot> {
    const force = Boolean(opts?.force);
    const scope: ProdiSnapshotScope = opts?.scope ?? 'all';
    const userKey = getProdiUserKey(role, authUser, scope);

    const cached = prodiSnapshotCache.get(userKey);
    if (
      !force &&
      cached &&
      Date.now() - cached.fetchedAt < PRODI_SNAPSHOT_FRESH_TTL_MS
    ) {
      return clone(cached.data);
    }

    if (!force) {
      const existing = prodiSnapshotInFlight.get(userKey);
      if (existing) {
        return existing.then((snap) => clone(snap));
      }
    }

    const needKp = scope === 'all' || scope === 'kp';
    const needTa = scope === 'all' || scope === 'ta';

    const promise = (async (): Promise<Snapshot> => {
      const [kpResult, taSnapshot] = await Promise.all([
        needKp
          ? Promise.all([
              kpStaffApi.getSnapshot({ force }),
              http<{
                success: boolean;
                data: Array<DosenOption & { jumlah_bimbingan_kp?: number }>;
              }>('/dosen'),
              http<{
                success: boolean;
                data: KaprodiNilaiSummary[];
              }>('/kp/prodi/nilai'),
              http<{
                success: boolean;
                data: {
                  tanggalMulaiBimbingan?: string;
                  tanggalSelesaiBimbingan?: string;
                  tanggal_mulai?: string;
                  tanggal_selesai?: string;
                };
              }>('/kp/staff/pengaturan/periode-bimbingan').catch(() => null),
              http<{
                success: boolean;
                data: KpAnnouncement[];
              }>('/kp/staff/pengaturan/pengumuman').catch(() => null),
            ])
          : Promise.resolve(null),
        needTa ? taStaffApi.getSnapshot({ force }) : Promise.resolve(null),
      ]);

      const kpSnap = kpResult?.[0] ?? null;
      const dosenRes = kpResult?.[1] ?? { success: false, data: [] as Array<DosenOption & { jumlah_bimbingan_kp?: number }> };
      const nilaiRes = kpResult?.[2] ?? { success: false, data: [] as KaprodiNilaiSummary[] };
      const periodeRes = kpResult?.[3]?.data ?? null;
      const kpAnnRes = Array.isArray(kpResult?.[4]?.data) ? kpResult[4]!.data : null;

      const students = kpSnap?.students ?? [];
      const rekapKP = buildRekapKP(students);

      const isSekprodi = role === 'sekprodi';
      const isKaprodi = !isSekprodi;

      const pendingKpAcc: PendingKpSupervisorAcc[] = students
        .filter((s) => s.regStatus && s.regStatus !== 'NONE' && s.regStatus !== 'PENDING')
        .map((s) => ({
          nim: s.nim,
          name: s.name,
          jalurKp:
            (s.regData?.jalurKp || '').toLowerCase().includes('rekognisi')
              ? 'Rekognisi'
              : 'Non-Rekognisi',
          company: s.company || '-',
          title: s.regData?.judul || '-',
          proposedDosen: s.regData?.dosen || '',
          proposedDosen2: s.regData?.dosen2 || '',
          assignedDosen: s.assignedDosen,
          prodiApprovalStatus: s.prodiApprovalStatus || 'PENDING',
          student: s,
        }));

      const waitingPlottingCount = pendingKpAcc.filter(
        (item) =>
          item.prodiApprovalStatus !== 'APPROVED' &&
          item.prodiApprovalStatus !== 'REJECTED',
      ).length;

      const kaprodiNilai = Array.isArray(nilaiRes.data) ? nilaiRes.data : [];
      const waitingNilaiCount = kaprodiNilai.filter(
        (item) => item.formNilaiStatus === 'MENUNGGU_TTD_KAPRODI',
      ).length;

      const taStudents = taSnapshot?.students ?? [];
      const taLecturers: TaLecturer[] = Array.isArray(taSnapshot?.lecturers)
        ? taSnapshot.lecturers
        : [];

      const pendingTaAcc: PendingTaSupervisorAcc[] = taStudents
        .filter(
          (s) =>
            s.regStatus === 'APPROVED' &&
            s.prodiApprovalStatus === 'PENDING',
        )
        .map((s) => ({
          nim: s.nim,
          name: s.name,
          track: s.track,
          regular: s.regular,
          title: s.title || '-',
          proposed1: s.proposedSupervisors?.[0] || '',
          proposed2: s.proposedSupervisors?.[1] || '',
          student: s,
        }));

      const pendingTaSidang = taStudents.filter(
        (s) => s.defenseStatus === 'APPROVED' && !s.schedule,
      );
      const scheduledTaSidang = taStudents.filter((s) => Boolean(s.schedule));
      const taLecturerQuotas = getTaLecturerQuotas(taStudents, taLecturers);
      const taLecturerWorkloads = getTaLecturerWorkloads(taStudents, taLecturers);
      const taStats: TaProdiStats = {
        totalRegistered: taStudents.filter((s) => s.regStatus && s.regStatus !== 'NONE').length,
        pendingSupervisor: pendingTaAcc.length,
        pendingDefense: pendingTaSidang.length,
        scheduledDefense: scheduledTaSidang.length,
      };

      const backendDosens = Array.isArray(dosenRes.data) ? dosenRes.data : [];
      const dosenQuotas: DosenQuotaSummary[] = backendDosens.map((d) => {
        const used = Number(d.jumlah_bimbingan_kp ?? 0);
        const maxQuota = 4;
        return {
          id: d.id,
          name: d.name,
          nomorInduk: d.nomor_induk ?? null,
          used,
          maxQuota,
          isFull: used >= maxQuota,
        };
      });

      const kpDocumentSettings: KpDocumentSettings = {
        ...(kpSnap?.documentSettings ?? EMPTY_KP_SETTINGS),
        ...(periodeRes
          ? {
              tanggalMulaiBimbingan:
                periodeRes.tanggalMulaiBimbingan ??
                periodeRes.tanggal_mulai ??
                kpSnap?.documentSettings?.tanggalMulaiBimbingan ??
                '',
              tanggalSelesaiBimbingan:
                periodeRes.tanggalSelesaiBimbingan ??
                periodeRes.tanggal_selesai ??
                kpSnap?.documentSettings?.tanggalSelesaiBimbingan ??
                '',
            }
          : {}),
      };

      const snapshot: Snapshot = {
        user: {
          name:
            authUser?.name?.trim() ||
            (isSekprodi ? 'Sekretaris Program Studi' : 'Ketua Program Studi'),
          email: authUser?.email?.trim() || '',
          isKaprodi,
          isSekprodi,
          activeRole: isSekprodi ? 'sekprodi' : 'kaprodi',
        },
        stats: computeStats(rekapKP, waitingPlottingCount, waitingNilaiCount),
        taStats,
        rekapKP,
        pendingKpAcc,
        kaprodiNilai,
        kpAnnouncements: kpAnnRes ?? kpSnap?.announcements ?? [],
        kpDocumentSettings,
        pendingTaAcc,
        taStudents,
        pendingTaSidang,
        scheduledTaSidang,
        taAnnouncements: taSnapshot?.announcements ?? [],
        taDocumentSettings: taSnapshot?.documentSettings ?? EMPTY_TA_SETTINGS,
        dosenQuotas,
        taLecturerQuotas,
        taLecturerWorkloads,
        taLecturers,
      };

      prodiSnapshotCache.set(userKey, {
        key: userKey,
        data: snapshot,
        fetchedAt: Date.now(),
      });

      return clone(snapshot);
    })().finally(() => {
      prodiSnapshotInFlight.delete(userKey);
    });

    prodiSnapshotInFlight.set(userKey, promise);
    return promise.then((snap) => clone(snap));
  },

  async getKpPlottingList(
    params?: {
      q?: string;
      status?: 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';
      jalur?: 'ALL' | 'rekognisi' | 'non_rekognisi';
    },
    opts?: { force?: boolean },
  ): Promise<KpPlottingListResult> {
    const query = new URLSearchParams();
    if (params?.q?.trim()) query.set('q', params.q.trim());
    if (params?.status && params.status !== 'ALL') query.set('status', params.status);
    if (params?.jalur && params.jalur !== 'ALL') query.set('jalur', params.jalur);
    const qs = query.toString();
    const cacheKey = qs || '__ALL__';
    const force = Boolean(opts?.force);

    if (!force) {
      const cached = plottingListCache.get(cacheKey);
      if (cached && Date.now() - cached.fetchedAt < PRODI_PLOTTING_CACHE_TTL_MS) {
        return clone(cached.data);
      }
      const inFlight = plottingListInFlight.get(cacheKey);
      if (inFlight) {
        return inFlight.then((res) => clone(res));
      }
    }

    const promise = (async (): Promise<KpPlottingListResult> => {
      const res = await http<{
        success: boolean;
        data: {
          items: BackendStaffPendaftaran[];
          dosen_quotas: BackendPlottingQuota[];
        };
      }>(`/kp/prodi/plotting${qs ? `?${qs}` : ''}`);

      const result: KpPlottingListResult = {
        items: (Array.isArray(res.data?.items) ? res.data.items : []).map(mapPlottingStudent),
        dosenQuotas: mapPlottingQuotas(res.data?.dosen_quotas),
      };
      plottingListCache.set(cacheKey, { data: result, fetchedAt: Date.now() });
      return clone(result);
    })().finally(() => {
      plottingListInFlight.delete(cacheKey);
    });

    plottingListInFlight.set(cacheKey, promise);
    return promise.then((res) => clone(res));
  },

  async getKpPlottingDetail(
    nim: string,
    opts?: { force?: boolean },
  ): Promise<KpPlottingDetailResult> {
    const cacheKey = nim.trim();
    const force = Boolean(opts?.force);

    if (!force) {
      const cached = plottingDetailCache.get(cacheKey);
      if (cached && Date.now() - cached.fetchedAt < PRODI_PLOTTING_CACHE_TTL_MS) {
        return clone(cached.data);
      }
      const inFlight = plottingDetailInFlight.get(cacheKey);
      if (inFlight) {
        return inFlight.then((res) => clone(res));
      }
    }

    const promise = (async (): Promise<KpPlottingDetailResult> => {
      const res = await http<{
        success: boolean;
        data: {
          item: BackendStaffPendaftaran;
          dosen_quotas: BackendPlottingQuota[];
        };
      }>(`/kp/prodi/plotting/${encodeURIComponent(nim)}`);

      const result: KpPlottingDetailResult = {
        item: mapPlottingStudent(res.data.item),
        dosenQuotas: mapPlottingQuotas(res.data?.dosen_quotas),
      };
      plottingDetailCache.set(cacheKey, { data: result, fetchedAt: Date.now() });
      return clone(result);
    })().finally(() => {
      plottingDetailInFlight.delete(cacheKey);
    });

    plottingDetailInFlight.set(cacheKey, promise);
    return promise.then((res) => clone(res));
  },

  async approveKpSupervisor(
    nim: string,
    dosenIdOrName: string | number,
    _approverName: string,
  ): Promise<KpPlottingDetailResult> {
    let dosenId: number | undefined;
    if (typeof dosenIdOrName === 'number' && Number.isFinite(dosenIdOrName)) {
      dosenId = dosenIdOrName;
    } else {
      const trimmed = String(dosenIdOrName).trim();
      if (!trimmed) {
        throw new Error('Pilih dosen pembimbing terlebih dahulu.');
      }
      if (/^\d+$/.test(trimmed)) {
        dosenId = Number(trimmed);
      } else {
        const dosenRes = await http<{
          success: boolean;
          data: Array<DosenOption & { jumlah_bimbingan_kp?: number }>;
        }>('/dosen');
        const target = (dosenRes.data ?? []).find(
          (d) => d.name.trim().toLowerCase() === trimmed.toLowerCase(),
        );
        if (!target) {
          throw new Error(`Dosen "${trimmed}" tidak ditemukan di server.`);
        }
        dosenId = target.id;
      }
    }

    const res = await http<{
      success: boolean;
      data: {
        item: BackendStaffPendaftaran;
        dosen_quotas: BackendPlottingQuota[];
      };
    }>(`/kp/prodi/plotting/${encodeURIComponent(nim)}`, {
      method: 'PUT',
      body: JSON.stringify({ dosen_id: dosenId }),
    });
    this.invalidateSnapshot();

    return {
      item: mapPlottingStudent(res.data.item),
      dosenQuotas: mapPlottingQuotas(res.data?.dosen_quotas),
    };
  },

  async rejectKpSupervisor(nim: string, note: string): Promise<KpPlottingDetailResult> {
    const cleanNote = note.trim();
    if (!cleanNote) {
      throw new Error('Tuliskan alasan penolakan terlebih dahulu.');
    }
    const res = await http<{
      success: boolean;
      data: {
        item: BackendStaffPendaftaran;
        dosen_quotas: BackendPlottingQuota[];
      };
    }>(`/kp/prodi/plotting/${encodeURIComponent(nim)}/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ catatan: cleanNote }),
    });
    this.invalidateSnapshot();

    return {
      item: mapPlottingStudent(res.data.item),
      dosenQuotas: mapPlottingQuotas(res.data?.dosen_quotas),
    };
  },

  async approveTaSupervisor(params: {
    pendaftaranId?: string;
    nim: string;
    mainId: string;
    coId?: string;
  }): Promise<string> {
    let id = params.pendaftaranId?.trim();
    if (!id) {
      const snap = await taStaffApi.getSnapshot();
      id = snap.students.find((s) => s.nim === params.nim)?.pendaftaranId;
    }
    if (!id) {
      throw new Error('ID pendaftaran TA mahasiswa tidak ditemukan.');
    }

    const dosenUtamaId = Number(params.mainId);
    if (!Number.isFinite(dosenUtamaId) || dosenUtamaId <= 0) {
      throw new Error('Pilih Dosen Pembimbing Utama terlebih dahulu.');
    }

    const dosenCoId = params.coId ? Number(params.coId) : null;
    if (dosenCoId !== null && (!Number.isFinite(dosenCoId) || dosenCoId === dosenUtamaId)) {
      throw new Error('Co-Pembimbing harus berbeda dengan Pembimbing Utama.');
    }

    const res = await http<{ success?: boolean; message?: string }>(
      `/ta/staff/pendaftaran/${encodeURIComponent(id)}/pembimbing`,
      {
        method: 'POST',
        body: JSON.stringify({
          dosen_utama_id: dosenUtamaId,
          dosen_co_id: dosenCoId,
        }),
      },
    );

    this.invalidateSnapshot();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('ta:snapshot-updated'));
    }
    return res?.message || 'Dosen pembimbing TA berhasil ditetapkan.';
  },

  async rejectTaSupervisor(params: {
    pendaftaranId?: string;
    nim: string;
    catatan: string;
  }): Promise<string> {
    const cleanNote = params.catatan.trim();
    if (!cleanNote) {
      throw new Error('Tuliskan alasan penolakan terlebih dahulu.');
    }

    let id = params.pendaftaranId?.trim();
    if (!id) {
      const snap = await taStaffApi.getSnapshot();
      id = snap.students.find((s) => s.nim === params.nim)?.pendaftaranId;
    }
    if (!id) {
      throw new Error('ID pendaftaran TA mahasiswa tidak ditemukan.');
    }

    const res = await http<{ success?: boolean; message?: string }>(
      `/ta/staff/pendaftaran/${encodeURIComponent(id)}/pembimbing/reject`,
      {
        method: 'PATCH',
        body: JSON.stringify({ catatan: cleanNote }),
      },
    );

    this.invalidateSnapshot();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('ta:snapshot-updated'));
    }
    return res?.message || 'Pendaftaran TA ditolak oleh Prodi.';
  },

  async scheduleTaDefense(params: {
    defenseId?: string;
    nim: string;
    examinerIds: string[];
    schedule: { date: string; time: string; endTime?: string; room: string };
  }): Promise<string> {
    let id = params.defenseId?.trim();
    if (!id) {
      const snap = await taStaffApi.getSnapshot();
      id = snap.students.find((s) => s.nim === params.nim)?.defenseId ?? undefined;
    }
    if (!id) {
      throw new Error('ID pengajuan sidang mahasiswa tidak ditemukan.');
    }

    const dosenPengujiIds = Array.from(
      new Set(
        params.examinerIds
          .map((v) => Number(v))
          .filter((n) => Number.isFinite(n) && n > 0),
      ),
    );
    if (dosenPengujiIds.length < 1 || dosenPengujiIds.length > 3) {
      throw new Error('Pilih 1 hingga 3 dosen penguji.');
    }
    if (!params.schedule.date || !params.schedule.time || !params.schedule.room.trim()) {
      throw new Error('Lengkapi tanggal, jam, dan ruangan sidang.');
    }

    const endTime = computeDefenseEndTime(params.schedule.time, params.schedule.endTime);

    const res = await http<{ success?: boolean; message?: string }>(
      `/ta/staff/sidang/${encodeURIComponent(id)}/jadwal`,
      {
        method: 'PUT',
        body: JSON.stringify({
          tanggal: params.schedule.date,
          waktu_mulai: params.schedule.time,
          waktu_selesai: endTime,
          ruang: params.schedule.room.trim(),
          dosen_penguji_ids: dosenPengujiIds,
        }),
      },
    );

    this.invalidateSnapshot();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('ta:snapshot-updated'));
    }
    return res?.message || 'Jadwal sidang dan dosen penguji berhasil ditetapkan.';
  },

  async cancelTaDefenseSchedule(params: {
    defenseId?: string;
    nim: string;
  }): Promise<string> {
    let id = params.defenseId?.trim();
    if (!id) {
      const snap = await taStaffApi.getSnapshot();
      id = snap.students.find((s) => s.nim === params.nim)?.defenseId ?? undefined;
    }
    if (!id) {
      throw new Error('ID pengajuan sidang mahasiswa tidak ditemukan.');
    }

    const res = await http<{ success?: boolean; message?: string }>(
      `/ta/staff/sidang/${encodeURIComponent(id)}/jadwal`,
      { method: 'DELETE' },
    );

    this.invalidateSnapshot();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('ta:snapshot-updated'));
    }
    return res?.message || 'Jadwal sidang berhasil dibatalkan.';
  },

  getDefenseConflicts(
    students: StudentTA[],
    targetNim: string,
    date?: string,
    time?: string,
  ): Map<string, string> {
    return findDefenseScheduleConflicts(students, targetNim, date, time);
  },

  openSuratPermohonanPreview(
    student: StudentTA,
    opts: {
      examiners: TaLecturer[];
      schedule: { date: string; time: string; room: string };
      nomorSurat?: string;
      signerName: string;
      isDraft: boolean;
    },
  ): boolean {
    const emptyBapRole = { filled: false };
    const examinee: Examinee = {
      nim: student.nim,
      name: student.name,
      title: student.title,
      track: student.track,
      supervisor: student.mainSupervisor ?? { id: '-', name: '-', nidn: '-' },
      coSupervisor: student.coSupervisor,
      examiners: opts.examiners,
      myRole: 'PENGUJI_1',
      schedule: opts.schedule,
      bapStatus: 'NOT_FILLED',
      roleBap: {
        penguji1: emptyBapRole,
        penguji2: { required: opts.examiners.length > 1, filled: false },
        pembimbing: { unlocked: false, filled: false },
      },
    };
    const signer = opts.isDraft
      ? `[DRAF — Menunggu Otorisasi Kaprodi] (${opts.signerName})`
      : opts.signerName;
    return openSuratPermohonanPreviewPdf(examinee, {
      nomorSurat: opts.nomorSurat?.trim() || (opts.isDraft ? 'DRAF / Belum Diterbitkan' : ''),
      digitalSigned: !opts.isDraft,
      issuedAt: opts.schedule.date || new Date().toISOString().slice(0, 10),
      prodiSignerName: signer,
    });
  },
};

export interface ProdiSignatureSettings {
  has_signature: boolean;
  signature_url: string | null;
  signature_data_url: string | null;
  use_signature_form_nilai: boolean;
}

export interface GetProdiSettingsOptions {
  force?: boolean;
  userKey?: string | number | null;
}

const prodiSettingsCache = new Map<string, ProdiSignatureSettings>();
const inflightProdiSettings = new Map<string, Promise<ProdiSignatureSettings>>();

function resolveProdiSettingsKey(userKey?: string | number | null): string {
  return userKey != null && String(userKey).trim() !== '' ? String(userKey).trim() : 'anon';
}

function notifyProdiSettingsChanged(
  updated?: ProdiSignatureSettings,
  userKey?: string | number | null,
): void {
  prodiSettingsCache.clear();
  inflightProdiSettings.clear();
  if (updated) {
    prodiSettingsCache.set(resolveProdiSettingsKey(userKey), updated);
  }
  prodiApi.invalidateSnapshot();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('kp:settings-updated'));
  }
}

export const prodiSettingsApi = {
  getCachedSettings(userKey?: string | number | null): ProdiSignatureSettings | null {
    return prodiSettingsCache.get(resolveProdiSettingsKey(userKey)) ?? null;
  },

  invalidateSettings(userKey?: string | number | null): void {
    if (userKey !== undefined) {
      const key = resolveProdiSettingsKey(userKey);
      prodiSettingsCache.delete(key);
      inflightProdiSettings.delete(key);
    } else {
      prodiSettingsCache.clear();
      inflightProdiSettings.clear();
    }
  },

  async getSettings(options: GetProdiSettingsOptions = {}): Promise<ProdiSignatureSettings> {
    const key = resolveProdiSettingsKey(options.userKey);
    const { force = false } = options;

    if (!force) {
      const existing = inflightProdiSettings.get(key);
      if (existing) return existing;
    }

    const req = (async () => {
      const res = await http<{ success: boolean; data: ProdiSignatureSettings }>(
        '/kp/prodi/pengaturan',
      );
      prodiSettingsCache.set(key, res.data);
      return res.data;
    })();

    inflightProdiSettings.set(key, req);
    try {
      return await req;
    } finally {
      if (inflightProdiSettings.get(key) === req) {
        inflightProdiSettings.delete(key);
      }
    }
  },

  async updateSettings(
    payload: { use_signature_form_nilai?: boolean },
    userKey?: string | number | null,
  ): Promise<ProdiSignatureSettings> {
    const res = await http<{ success: boolean; data: ProdiSignatureSettings }>(
      '/kp/prodi/pengaturan',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
    );
    notifyProdiSettingsChanged(res.data, userKey);
    return res.data;
  },

  async uploadSignature(
    file: File,
    userKey?: string | number | null,
  ): Promise<ProdiSignatureSettings> {
    const formData = new FormData();
    formData.append('signature', file);
    const res = await http<{ success: boolean; data: ProdiSignatureSettings }>(
      '/kp/prodi/pengaturan/signature',
      {
        method: 'POST',
        body: formData,
      },
    );
    notifyProdiSettingsChanged(res.data, userKey);
    return res.data;
  },

  async deleteSignature(
    userKey?: string | number | null,
  ): Promise<ProdiSignatureSettings> {
    const res = await http<{ success: boolean; data: ProdiSignatureSettings }>(
      '/kp/prodi/pengaturan/signature',
      {
        method: 'DELETE',
      },
    );
    notifyProdiSettingsChanged(res.data, userKey);
    return res.data;
  },
};