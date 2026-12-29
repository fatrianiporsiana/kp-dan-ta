/**
 * Layer data modul Tugas Akhir (role Dosen — Pembimbing & Penguji).
 * Terhubung langsung ke endpoint Laravel (`/api/ta/dosen/*`, `/api/ta/penguji/*`)
 * dengan SWR cache & inflight deduplication.
 */

import { http, invalidateHttpCache } from '../../../lib/http';

/* ───────────────────────── Types ───────────────────────── */

export type ReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface Lecturer {
  id: string;
  name: string;
  nidn: string;
}

export interface UploadedFile {
  name: string;
  size: number;
}

export type BapRole = 'PENGUJI_1' | 'PENGUJI_2' | 'PENGUJI_3' | 'PEMBIMBING';

export interface SuratTugasMengujiMeta {
  nomorSurat?: string;
  digitalSigned: boolean;
  prodiSignerName?: string;
  issuedAt?: string;
}

export interface KpHistoryInfo {
  hasKpRecord: boolean;
  kpCompleted: boolean;
  kpTitle?: string;
  kpStatusLabel: string;
}

export interface TaActivationInfo {
  allowed: boolean;
  kpCompleted: boolean;
  allowOverride: boolean;
  statusLabel: string;
}

export interface RoleBapEntry {
  filled: boolean;
  lecturerName?: string;
  bap?: BAP;
}

export interface RoleBapStatus {
  penguji1: RoleBapEntry;
  penguji2: RoleBapEntry & { required: boolean };
  pembimbing: RoleBapEntry & { unlocked: boolean };
}

/** Mahasiswa yang dibimbing dosen */
export interface Advisee {
  pendaftaranId?: string;
  nim: string;
  name: string;
  email: string;
  phone: string;
  track: 'SKRIPSI' | 'JURNAL';
  regular: 'A' | 'B';
  title: string;
  mySupervisorRole?: 'utama' | 'co';
  /** Tahap TA saat ini */
  stage: 'PENDAFTARAN' | 'BIMBINGAN' | 'SIDANG' | 'REVISI' | 'SELESAI';
  /** Status sidang */
  defenseId?: string | null;
  defenseStatus?: ReviewStatus;
  defenseNeedsConfirmation?: boolean;
  extStatus?: string;
  revisiStatus?: string;
  completionStatus?: string;
  schedule?: { date: string; time: string; room: string };
  examiners?: Lecturer[];
  /** Ringkasan status BAP per peran (Penguji 1, Penguji 2, Pembimbing) */
  roleBap?: RoleBapStatus;
  /** Riwayat KP mahasiswa */
  kpHistory?: KpHistoryInfo;
  /** Status aktivasi TA terkait kelulusan KP */
  taActivation?: TaActivationInfo;
}

/** Mahasiswa yang diuji atau didampingi dosen pada sidang */
export interface Examinee {
  pengajuanSidangId?: string;
  jadwalId?: string;
  nim: string;
  name: string;
  title: string;
  track: 'SKRIPSI' | 'JURNAL';
  /** Dosen pembimbing mahasiswa */
  supervisor: Lecturer;
  coSupervisor?: Lecturer;
  /** Dosen penguji (termasuk dosen login) */
  examiners: Lecturer[];
  /** Posisi dosen login (Penguji 1, 2, 3, atau Pembimbing) */
  myRole: BapRole;
  schedule: { date: string; time: string; endTime?: string; room: string };
  /** Status BAP untuk peran dosen login */
  bapStatus: 'NOT_FILLED' | 'FILLED';
  bap?: BAP;
  /** Status BAP terpisah untuk Penguji 1, Penguji 2, dan Dosen Pembimbing */
  roleBap: RoleBapStatus;
  /** Status revisi pasca sidang */
  revisiStatus?: string | null;
  /** Metadata Surat Tugas / Permohonan Menguji dari Prodi */
  suratTugas?: SuratTugasMengujiMeta;
  /** Data tambahan peserta untuk Data Peserta Ujian Sidang */
  ttl?: string;
  address?: string;
  ipk?: string;
  /** Status aktivasi TA terkait KP */
  taActivation?: TaActivationInfo;
}

export interface JadwalPengujiDokumen {
  id: number;
  jenis: string;
  nama_file: string;
  ukuran: number;
  mime_type?: string | null;
}

export interface JadwalPengujiDetail {
  id: number;
  pengajuan_sidang_id: number;
  tanggal: string;
  waktu_mulai: string;
  waktu_selesai: string;
  ruang: string;
  urutan_saya?: number | null;
  judul_ta?: string;
  jalur?: string;
  dokumen?: JadwalPengujiDokumen[];
}

export interface CatatanRevisiItem {
  peran: string;
  dosen?: {
    id: number;
    nomor_induk: string;
    name: string;
  } | null;
  catatan?: string | null;
  per_bab?: Record<string, string> | null;
  updated_at?: string | null;
}

export interface RevisiItem {
  pengajuan_sidang_id: number;
  judul_ta: string;
  jalur: string;
  peran_saya?: string | null;
  mahasiswa?: {
    id: number;
    nomor_induk: string;
    name: string;
  } | null;
  sidang: {
    tanggal: string;
    waktu_mulai: string;
    waktu_selesai: string;
    ruang: string;
  };
  batas_revisi: string;
  sisa_hari: number;
  terlambat: boolean;
  status_naskah: 'BELUM' | 'PENDING' | 'APPROVED' | 'REJECTED';
  catatan_persetujuan?: string | null;
  naskah?: {
    id: number;
    nama_file: string;
    ukuran: number;
    mime_type?: string | null;
    created_at?: string | null;
  } | null;
  catatan_revisi: CatatanRevisiItem[];
}

export interface RevisiDetail extends RevisiItem {
  catatan_saya?: {
    catatan?: string | null;
    per_bab?: Record<string, string> | null;
    updated_at?: string | null;
  } | null;
}

export interface PenilaianSidangDetail {
  penilaian_saya?: {
    status?: 'DRAFT' | 'SUBMITTED' | string;
    nilai?: Record<string, number>;
    nilai_total?: number;
  } | null;
}

/** Berita Acara Sidang + Penilaian */
export interface BAP {
  /** Nilai per aspek (1-5) */
  scores: {
    // Aspek Isi (bobot total 60%)
    rumusanMasalah: number;
    tujuanPenelitian: number;
    kontribusiPenelitian: number;
    relevansiTopik: number;
    kemutakhiranPustaka: number;
    pengacuanPustaka: number;
    kesesuaianMetode: number;
    ketepatanRancangan: number;
    ketepatanInstrumen: number;
    ketajamanAnalisis: number;
    manfaatPenelitian: number;
    kesesuaianTujuan: number;
    kedalamanPembahasan: number;
    keaslianTulisan: number;
    // Aspek Sikap Ilmiah (bobot total 40%)
    wawasanBidangIlmu: number;
    kemampuanPresentasi: number;
    ketepatanJawaban: number;
    kelancaranJawaban: number;
  };
  /** Nilai akhir yang dihitung sistem */
  finalScore: number;
  /** Nilai huruf */
  grade: 'A' | 'A-' | 'B+' | 'B' | 'C+' | 'C' | '-';
  /** Keputusan sidang */
  decision: 'LULUS_TANPA_REVISI' | 'LULUS_DENGAN_REVISI' | 'TIDAK_LULUS';
  /** Catatan jalannya sidang */
  notes?: string;
  /** Batas revisi */
  revisionDeadline?: string;
  submittedAt: string;
}

export interface SessionDosenInput {
  name?: string;
  email?: string;
  roles?: string[];
}

export interface AdviseeDetail {
  id: number;
  status: string;
  catatan?: string | null;
  peran_saya?: 'utama' | 'co' | null;
  submitted_at?: string | null;
  created_at?: string | null;
  mahasiswa?: {
    id: number;
    nomor_induk: string;
    name: string;
    email: string;
  } | null;
  data_pribadi?: {
    alamat?: string | null;
    tempat_lahir?: string | null;
    tanggal_lahir?: string | null;
    email_widyatama?: string | null;
    nomor_telepon?: string | null;
    ipk?: string | number | null;
    skor_toefl?: number | null;
  };
  data_ta?: {
    jalur?: string;
    konsentrasi?: string;
    judul_ta?: string | null;
  };
  dosen_pembimbing?: {
    utama?: { id: number; nomor_induk: string; name: string; email: string } | null;
    co?: { id: number; nomor_induk: string; name: string; email: string } | null;
  };
  dokumen?: Array<{
    id: number;
    jenis: string;
    nama_file: string;
    ukuran: number;
    mime_type?: string | null;
  }>;
}

export interface TaAnnouncementItem {
  id: string | number;
  title: string;
  body: string;
  at?: string;
}

export interface TaDosenDocumentSettings {
  tanggalMulaiBimbingan?: string;
  tanggalSelesaiBimbingan?: string;
  tanggalMulaiPenyelesaian?: string;
  tanggalSelesaiPenyelesaian?: string;
  batasWaktuBimbingan?: string;
  batasWaktuPenyelesaian?: string;
}

export interface Snapshot {
  dosen: {
    id: string;
    name: string;
    email: string;
    nidn: string;
    /** Role dosen di TA */
    isPembimbing: boolean;
    isPenguji: boolean;
  };
  advisees: Advisee[];
  examinees: Examinee[];
  stats: {
    totalAdvisees: number;
    inGuidance?: number;
    pendingDefense: number;
    inRevision?: number;
    completed?: number;
    totalExaminees: number;
    pendingBAP: number;
    pendingDefenseApprovals?: number;
  };
  announcements?: TaAnnouncementItem[];
  documentSettings?: TaDosenDocumentSettings;
}

/* ───────────────────────── Helpers ───────────────────────── */

function toBapGrade(score: number): BAP['grade'] {
  if (score >= 85) return 'A';
  if (score >= 80) return 'A-';
  if (score >= 75) return 'B+';
  if (score >= 70) return 'B';
  if (score >= 60) return 'C+';
  if (score >= 55) return 'C';
  return '-';
}

function computeCombinedGrade(roleBap: RoleBapStatus): {
  score: number;
  gradeLetter: string;
  decision?: BAP['decision'];
} | null {
  const pem = roleBap.pembimbing.bap;
  const p1 = roleBap.penguji1.bap;
  const p2 = roleBap.penguji2.bap;

  if (!pem || !p1) return null;
  if (roleBap.penguji2.required && !p2) return null;

  const weighted = roleBap.penguji2.required && p2
    ? pem.finalScore * 0.5 + p1.finalScore * 0.25 + p2.finalScore * 0.25
    : pem.finalScore * 0.5 + p1.finalScore * 0.5;

  const avgScore = Math.round(weighted * 100) / 100;
  return {
    score: avgScore,
    gradeLetter: toBapGrade(avgScore),
    decision: pem.decision || p1.decision,
  };
}

/** Hitung nilai akhir dari 18 komponen (14 isi + 4 sikap) */
export function computeFinalScore(s: BAP['scores']): { score: number; grade: BAP['grade'] } {
  // Isi: 14 komponen, max 70 (karena 14 × 5 = 70)
  const isiTotal =
    s.rumusanMasalah +
    s.tujuanPenelitian +
    s.kontribusiPenelitian +
    s.relevansiTopik +
    s.kemutakhiranPustaka +
    s.pengacuanPustaka +
    s.kesesuaianMetode +
    s.ketepatanRancangan +
    s.ketepatanInstrumen +
    s.ketajamanAnalisis +
    s.manfaatPenelitian +
    s.kesesuaianTujuan +
    s.kedalamanPembahasan +
    s.keaslianTulisan;
  // Sikap: 4 komponen, max 20
  const sikapTotal =
    s.wawasanBidangIlmu + s.kemampuanPresentasi + s.ketepatanJawaban + s.kelancaranJawaban;

  // Nilai = (Isi/70 × 60%) + (Sikap/20 × 40%) × 100
  const score = Math.round(((isiTotal / 70) * 0.6 + (sikapTotal / 20) * 0.4) * 100 * 100) / 100;

  return { score, grade: toBapGrade(score) };
}

/* ───────────────────────── SWR Snapshot Cache ───────────────────────── */

const SCORE_KEY_TO_BACKEND: Record<keyof BAP['scores'], string> = {
  rumusanMasalah: 'pendahuluan_rumusan',
  tujuanPenelitian: 'pendahuluan_tujuan',
  kontribusiPenelitian: 'pendahuluan_kontribusi',
  relevansiTopik: 'kajian_relevansi',
  kemutakhiranPustaka: 'kajian_kemutakhiran',
  pengacuanPustaka: 'kajian_pengacuan',
  kesesuaianMetode: 'metode_kesesuaian',
  ketepatanRancangan: 'metode_rancangan',
  ketepatanInstrumen: 'metode_instrumen',
  ketajamanAnalisis: 'metode_analisis',
  manfaatPenelitian: 'hasil_manfaat',
  kesesuaianTujuan: 'hasil_kesesuaian',
  kedalamanPembahasan: 'hasil_kedalaman',
  keaslianTulisan: 'hasil_keaslian',
  wawasanBidangIlmu: 'sikap_wawasan',
  kemampuanPresentasi: 'sikap_presentasi',
  ketepatanJawaban: 'sikap_ketepatan',
  kelancaranJawaban: 'sikap_kelancaran',
};

const DECISION_TO_BACKEND: Record<BAP['decision'], string> = {
  LULUS_TANPA_REVISI: 'lulus_tanpa_revisi',
  LULUS_DENGAN_REVISI: 'lulus_dengan_revisi',
  TIDAK_LULUS: 'tidak_lulus',
};

function mapScoresToBackend(scores: BAP['scores']): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [feKey, beKey] of Object.entries(SCORE_KEY_TO_BACKEND)) {
    out[beKey] = Number(scores[feKey as keyof BAP['scores']] ?? 0);
  }
  return out;
}

export function mapScoresFromBackend(
  raw: Record<string, number> | undefined | null,
): Partial<BAP['scores']> {
  if (!raw) return {};
  const out: Partial<BAP['scores']> = {};
  for (const [feKey, beKey] of Object.entries(SCORE_KEY_TO_BACKEND)) {
    const val = raw[beKey] ?? raw[feKey];
    if (typeof val === 'number' && val >= 1 && val <= 5) {
      out[feKey as keyof BAP['scores']] = val;
    }
  }
  return out;
}

const snapshotCache = new Map<string, Snapshot>();
const inflightSnapshot = new Map<string, Promise<Snapshot>>();
const adviseeDetailCache = new Map<string, AdviseeDetail>();
const inflightAdviseeDetail = new Map<string, Promise<AdviseeDetail>>();
const penilaianDetailCache = new Map<string, PenilaianSidangDetail>();
const inflightPenilaianDetail = new Map<string, Promise<PenilaianSidangDetail>>();
const jadwalPengujiCache = new Map<string, JadwalPengujiDetail>();
const inflightJadwalPenguji = new Map<string, Promise<JadwalPengujiDetail>>();
const revisiListCache = new Map<string, RevisiItem[]>();
const inflightRevisiList = new Map<string, Promise<RevisiItem[]>>();
const revisiDetailCache = new Map<string, RevisiDetail>();
const inflightRevisiDetail = new Map<string, Promise<RevisiDetail>>();

function resolveSnapshotCacheKey(
  userKey?: string | number | null,
  role?: string | null,
): string {
  return `${userKey ?? 'anon'}::${role ?? 'dosen'}`;
}

export interface GetTaDosenSnapshotOptions {
  force?: boolean;
  role?: string | null;
  userKey?: string | number | null;
}

/* ───────────────────────── API ───────────────────────── */

export const taDosenApi = {
  getCachedSnapshot(
    role?: string | null,
    userKey?: string | number | null,
  ): Snapshot | null {
    return snapshotCache.get(resolveSnapshotCacheKey(userKey, role)) ?? null;
  },

  invalidateSnapshot(): void {
    snapshotCache.clear();
    inflightSnapshot.clear();
    adviseeDetailCache.clear();
    inflightAdviseeDetail.clear();
    penilaianDetailCache.clear();
    inflightPenilaianDetail.clear();
    jadwalPengujiCache.clear();
    inflightJadwalPenguji.clear();
    revisiListCache.clear();
    inflightRevisiList.clear();
    revisiDetailCache.clear();
    inflightRevisiDetail.clear();
    invalidateHttpCache('/ta/dosen');
    invalidateHttpCache('/ta/penguji');
  },

  getCachedJadwalPengujiDetail(jadwalId: string): JadwalPengujiDetail | null {
    return jadwalPengujiCache.get(jadwalId) ?? null;
  },

  async getJadwalPengujiDetail(
    jadwalId: string,
    options: { force?: boolean } = {},
  ): Promise<JadwalPengujiDetail> {
    const { force = false } = options;
    if (!force && jadwalPengujiCache.has(jadwalId)) {
      return jadwalPengujiCache.get(jadwalId)!;
    }
    if (!force) {
      const existing = inflightJadwalPenguji.get(jadwalId);
      if (existing) return existing;
    }

    const req = (async () => {
      const res = await http<{ success?: boolean; data?: JadwalPengujiDetail }>(
        `/ta/penguji/jadwal/${encodeURIComponent(jadwalId)}`,
        force ? { cache: 'no-store' } : undefined,
      );
      if (!res?.data) {
        throw new Error('Detail jadwal penguji tidak ditemukan.');
      }
      jadwalPengujiCache.set(jadwalId, res.data);
      return res.data;
    })();

    inflightJadwalPenguji.set(jadwalId, req);
    try {
      return await req;
    } finally {
      if (inflightJadwalPenguji.get(jadwalId) === req) {
        inflightJadwalPenguji.delete(jadwalId);
      }
    }
  },

  getCachedRevisiList(status = 'ALL'): RevisiItem[] | null {
    return revisiListCache.get(status) ?? null;
  },

  async getRevisiList(
    status = 'ALL',
    options: { force?: boolean } = {},
  ): Promise<RevisiItem[]> {
    const { force = false } = options;
    if (!force && revisiListCache.has(status)) {
      return revisiListCache.get(status)!;
    }
    if (!force) {
      const existing = inflightRevisiList.get(status);
      if (existing) return existing;
    }

    const query =
      status && status !== 'ALL' ? `?status=${encodeURIComponent(status)}` : '';
    const req = (async () => {
      const res = await http<{ success?: boolean; data?: RevisiItem[] }>(
        `/ta/dosen/revisi${query}`,
        force ? { cache: 'no-store' } : undefined,
      );
      const list = Array.isArray(res?.data) ? res.data : [];
      revisiListCache.set(status, list);
      return list;
    })();

    inflightRevisiList.set(status, req);
    try {
      return await req;
    } finally {
      if (inflightRevisiList.get(status) === req) {
        inflightRevisiList.delete(status);
      }
    }
  },

  getCachedRevisiDetail(sidangId: string): RevisiDetail | null {
    return revisiDetailCache.get(sidangId) ?? null;
  },

  async getRevisiDetail(
    sidangId: string,
    options: { force?: boolean } = {},
  ): Promise<RevisiDetail> {
    const { force = false } = options;
    if (!force && revisiDetailCache.has(sidangId)) {
      return revisiDetailCache.get(sidangId)!;
    }
    if (!force) {
      const existing = inflightRevisiDetail.get(sidangId);
      if (existing) return existing;
    }

    const req = (async () => {
      const res = await http<{ success?: boolean; data?: RevisiDetail }>(
        `/ta/dosen/revisi/${encodeURIComponent(sidangId)}`,
        force ? { cache: 'no-store' } : undefined,
      );
      if (!res?.data) {
        throw new Error('Detail revisi sidang tidak ditemukan.');
      }
      revisiDetailCache.set(sidangId, res.data);
      return res.data;
    })();

    inflightRevisiDetail.set(sidangId, req);
    try {
      return await req;
    } finally {
      if (inflightRevisiDetail.get(sidangId) === req) {
        inflightRevisiDetail.delete(sidangId);
      }
    }
  },

  async simpanCatatanRevisi(
    sidangId: string,
    payload: { catatan?: string; bab?: Record<string, string> },
  ): Promise<RevisiDetail> {
    const res = await http<{ success?: boolean; data?: RevisiDetail }>(
      `/ta/dosen/revisi/${encodeURIComponent(sidangId)}/catatan`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
    );
    this.invalidateSnapshot();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('ta:snapshot-updated'));
    }
    if (!res?.data) {
      throw new Error('Gagal menyimpan catatan revisi.');
    }
    return res.data;
  },

  async approveRevisi(sidangId: string): Promise<string> {
    const res = await http<{ message?: string }>(
      `/ta/dosen/revisi/${encodeURIComponent(sidangId)}/approve`,
      { method: 'PATCH' },
    );
    this.invalidateSnapshot();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('ta:snapshot-updated'));
    }
    return res?.message || 'Naskah revisi disetujui.';
  },

  async rejectRevisi(sidangId: string, catatan: string): Promise<string> {
    const res = await http<{ message?: string }>(
      `/ta/dosen/revisi/${encodeURIComponent(sidangId)}/reject`,
      {
        method: 'PATCH',
        body: JSON.stringify({ catatan: catatan.trim() }),
      },
    );
    this.invalidateSnapshot();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('ta:snapshot-updated'));
    }
    return res?.message || 'Naskah revisi dikembalikan kepada mahasiswa.';
  },

  async getPenilaianSidangDetail(
    sidangId: string,
    options: { force?: boolean } = {},
  ): Promise<PenilaianSidangDetail> {
    const { force = false } = options;
    if (!force && penilaianDetailCache.has(sidangId)) {
      return penilaianDetailCache.get(sidangId)!;
    }
    if (!force) {
      const existing = inflightPenilaianDetail.get(sidangId);
      if (existing) return existing;
    }

    const req = (async () => {
      const res = await http<{ success?: boolean; data?: PenilaianSidangDetail }>(
        `/ta/dosen/penilaian-sidang/${encodeURIComponent(sidangId)}`,
        force ? { cache: 'no-store' } : undefined,
      );
      if (!res?.data) {
        throw new Error('Detail penilaian sidang tidak ditemukan.');
      }
      penilaianDetailCache.set(sidangId, res.data);
      return res.data;
    })();

    inflightPenilaianDetail.set(sidangId, req);
    try {
      return await req;
    } finally {
      if (inflightPenilaianDetail.get(sidangId) === req) {
        inflightPenilaianDetail.delete(sidangId);
      }
    }
  },

  getCachedAdviseeDetail(pendaftaranId: string): AdviseeDetail | null {
    return adviseeDetailCache.get(pendaftaranId) ?? null;
  },

  async getAdviseeDetail(
    pendaftaranId: string,
    options: { force?: boolean } = {},
  ): Promise<AdviseeDetail> {
    const { force = false } = options;
    if (!force) {
      const existing = inflightAdviseeDetail.get(pendaftaranId);
      if (existing) return existing;
    }

    const req = (async () => {
      const res = await http<{ success?: boolean; data?: AdviseeDetail }>(
        `/ta/dosen/mahasiswa/${encodeURIComponent(pendaftaranId)}`,
        force ? { cache: 'no-store' } : undefined,
      );
      if (!res?.data) {
        throw new Error('Detail mahasiswa bimbingan tidak ditemukan.');
      }
      adviseeDetailCache.set(pendaftaranId, res.data);
      return res.data;
    })();

    inflightAdviseeDetail.set(pendaftaranId, req);
    try {
      return await req;
    } finally {
      if (inflightAdviseeDetail.get(pendaftaranId) === req) {
        inflightAdviseeDetail.delete(pendaftaranId);
      }
    }
  },

  async confirmDefenseReadiness(sidangId: string): Promise<string> {
    const res = await http<{ message?: string }>(
      `/ta/dosen/sidang/${encodeURIComponent(sidangId)}/approve`,
      { method: 'PATCH' },
    );
    this.invalidateSnapshot();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('ta:snapshot-updated'));
    }
    return res?.message || 'Kesiapan sidang dikonfirmasi dan diteruskan ke staff.';
  },

  async rejectDefenseReadiness(sidangId: string, catatan: string): Promise<string> {
    const res = await http<{ message?: string }>(
      `/ta/dosen/sidang/${encodeURIComponent(sidangId)}/reject`,
      {
        method: 'PATCH',
        body: JSON.stringify({ catatan: catatan.trim() }),
      },
    );
    this.invalidateSnapshot();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('ta:snapshot-updated'));
    }
    return res?.message || 'Pengajuan sidang dikembalikan kepada mahasiswa.';
  },

  async getSnapshot(
    sessionUser?: SessionDosenInput | null,
    options: GetTaDosenSnapshotOptions = {},
  ): Promise<Snapshot> {
    const cacheKey = resolveSnapshotCacheKey(
      options.userKey ?? sessionUser?.email ?? sessionUser?.name,
      options.role,
    );
    const { force = false } = options;

    if (!force) {
      const existing = inflightSnapshot.get(cacheKey);
      if (existing) return existing;
    }

    const req = (async () => {
      const res = await http<{ success?: boolean; data?: Snapshot }>(
        '/ta/dosen/snapshot',
        force ? { cache: 'no-store' } : undefined,
      );
      const payload = res?.data;
      if (
        !payload ||
        !payload.dosen ||
        !Array.isArray(payload.advisees) ||
        !Array.isArray(payload.examinees) ||
        !payload.stats
      ) {
        throw new Error('Format snapshot dashboard dosen TA tidak valid.');
      }
      snapshotCache.set(cacheKey, payload);
      return payload;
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

  /** Simpan draft penilaian sidang */
  async saveDraftBAP(
    pengajuanSidangId: string,
    scores: BAP['scores'],
  ): Promise<void> {
    await http(`/ta/dosen/penilaian-sidang/${encodeURIComponent(pengajuanSidangId)}`, {
      method: 'PUT',
      body: JSON.stringify({ nilai: mapScoresToBackend(scores) }),
    });
    this.invalidateSnapshot();
  },

  /** Submit BAP + Penilaian sesuai peran (Penguji 1, Penguji 2, atau Dosen Pembimbing) */
  async submitBAP(
    nim: string,
    bap: Omit<BAP, 'submittedAt'>,
    options?: {
      pengajuanSidangId?: string;
      role?: BapRole;
      sessionUser?: SessionDosenInput | null;
      suratTugas?: SuratTugasMengujiMeta;
    },
  ): Promise<void> {
    let sidangId = options?.pengajuanSidangId;
    if (!sidangId) {
      for (const snap of snapshotCache.values()) {
        const match = snap.examinees.find((e) => e.nim === nim);
        if (match?.pengajuanSidangId) {
          sidangId = match.pengajuanSidangId;
          break;
        }
      }
    }
    if (!sidangId) {
      throw new Error('ID pengajuan sidang tidak ditemukan.');
    }

    const encodedId = encodeURIComponent(sidangId);

    await http(`/ta/dosen/penilaian-sidang/${encodedId}`, {
      method: 'PUT',
      body: JSON.stringify({ nilai: mapScoresToBackend(bap.scores) }),
    });

    await http(`/ta/dosen/penilaian-sidang/${encodedId}/kirim`, {
      method: 'POST',
    });

    if (options?.role === 'PEMBIMBING') {
      await http(`/ta/dosen/penilaian-sidang/${encodedId}/hasil`, {
        method: 'POST',
        body: JSON.stringify({
          keputusan: DECISION_TO_BACKEND[bap.decision],
          batas_revisi:
            bap.decision === 'LULUS_DENGAN_REVISI' ? bap.revisionDeadline : undefined,
          catatan: bap.notes?.trim() || undefined,
        }),
      });
    }

    this.invalidateSnapshot();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('ta:snapshot-updated'));
    }
  },
};

/* ───────────────────────── Rubrik Penilaian (Nama.pdf) ───────────────────────── */

export interface RubricItem {
  key: keyof BAP['scores'];
  section: string;
  code: string;
  label: string;
  levels: [string, string, string, string, string];
}

export interface RubricGroup {
  id: 'ISI' | 'SIKAP';
  title: string;
  weightLabel: string;
  items: RubricItem[];
}

export const BAP_RUBRIC_GROUPS: RubricGroup[] = [
  {
    id: 'ISI',
    title: 'Isi',
    weightLabel: '60%',
    items: [
      {
        key: 'rumusanMasalah',
        section: '1. Pendahuluan',
        code: 'a',
        label: 'Rumusan masalah',
        levels: [
          'Sangat tidak jelas dan terarah',
          'Kurang jelas dan terarah',
          'Cukup jelas dan terarah',
          'Jelas dan terarah',
          'Sangat jelas dan terarah',
        ],
      },
      {
        key: 'tujuanPenelitian',
        section: '1. Pendahuluan',
        code: 'b',
        label: 'Tujuan penelitian',
        levels: [
          'Sangat kurang dijabarkan dengan jelas.',
          'Kurang dijabarkan dengan jelas.',
          'Cukup dijabarkan dengan jelas.',
          'Dijabarkan dengan jelas.',
          'Sangat dijabarkan dengan jelas.',
        ],
      },
      {
        key: 'kontribusiPenelitian',
        section: '1. Pendahuluan',
        code: 'c',
        label: 'Kontribusi penelitian',
        levels: [
          'Sangat kurang dijabarkan dengan jelas.',
          'Kurang dijabarkan dengan jelas.',
          'Cukup dijabarkan dengan jelas.',
          'Dijabarkan dengan jelas.',
          'Sangat dijabarkan dengan jelas.',
        ],
      },
      {
        key: 'relevansiTopik',
        section: '2. Kajian Teoretis',
        code: 'a',
        label: 'Adanya relevansi dengan topik yang diteliti',
        levels: [
          'Sangat tidak relevan',
          'Kurang relevan',
          'Cukup Relevan',
          'Relevan',
          'Sangat Relevan',
        ],
      },
      {
        key: 'kemutakhiranPustaka',
        section: '2. Kajian Teoretis',
        code: 'b',
        label: 'Kemutakhiran daftar pustaka',
        levels: [
          'Sangat tidak mutakhir (> 50% lebih dari 10 tahun)',
          'Kurang mutakhir (< 40% lebih dari 10 tahun)',
          'Cukup mutakhir (< 30% lebih dari 10 tahun)',
          'Mutakhir (< 20% lebih dari 10 tahun)',
          'Sangat mutakhir (< 10% lebih dari 10 tahun)',
        ],
      },
      {
        key: 'pengacuanPustaka',
        section: '2. Kajian Teoretis',
        code: 'c',
        label: 'Pengacuan daftar pustaka yang relevan',
        levels: [
          'Sangat tidak sesuai',
          'Kurang sesuai',
          'Cukup sesuai',
          'Sesuai',
          'Sangat sesuai',
        ],
      },
      {
        key: 'kesesuaianMetode',
        section: '3. Metode Penelitian',
        code: 'a',
        label: 'Kesesuaian dengan masalah',
        levels: [
          'Sangat tidak sesuai',
          'Kurang sesuai',
          'Cukup sesuai',
          'Sesuai',
          'Sangat sesuai',
        ],
      },
      {
        key: 'ketepatanRancangan',
        section: '3. Metode Penelitian',
        code: 'b',
        label: 'Ketepatan rancangan atau model penelitian',
        levels: [
          'Sangat tidak sesuai',
          'Kurang sesuai',
          'Cukup sesuai',
          'Sesuai',
          'Sangat sesuai',
        ],
      },
      {
        key: 'ketepatanInstrumen',
        section: '3. Metode Penelitian',
        code: 'c',
        label: 'Ketepatan instrumen',
        levels: [
          'Sangat tidak sesuai',
          'Kurang sesuai',
          'Cukup sesuai',
          'Sesuai',
          'Sangat sesuai',
        ],
      },
      {
        key: 'ketajamanAnalisis',
        section: '3. Metode Penelitian',
        code: 'd',
        label: 'Ketepatan dan ketajaman analisis',
        levels: [
          'Sangat tidak tajam',
          'Kurang tajam',
          'Cukup tajam',
          'Tajam',
          'Sangat Tajam',
        ],
      },
      {
        key: 'manfaatPenelitian',
        section: '4. Hasil Penelitian',
        code: 'a',
        label: 'Manfaat dan kontribusi bagi pengembangan ilmu',
        levels: [
          'Sangat tidak bermanfaat dan berkontribusi',
          'Kurang bermanfaat dan berkontribusi',
          'Cukup Bermanfaat dan berkontribusi',
          'Bermanfaat dan berkontribusi',
          'Sangat Bermanfaat dan berkontribusi',
        ],
      },
      {
        key: 'kesesuaianTujuan',
        section: '4. Hasil Penelitian',
        code: 'b',
        label: 'Sesuai dengan tujuan penelitian',
        levels: [
          'Sangat tidak sesuai',
          'Kurang sesuai',
          'Cukup sesuai',
          'Sesuai',
          'Sangat sesuai',
        ],
      },
      {
        key: 'kedalamanPembahasan',
        section: '4. Hasil Penelitian',
        code: 'c',
        label: 'Kedalaman pembahasan',
        levels: [
          'Sangat dangkal',
          'Kurang dalam',
          'Cukup dalam',
          'Dalam',
          'Sangat Dalam',
        ],
      },
      {
        key: 'keaslianTulisan',
        section: '4. Hasil Penelitian',
        code: 'd',
        label: 'Kadar keaslian tulisan',
        levels: [
          'Ada penelitian sejenis dan jumlahnya banyak sekali',
          'Ada penelitian sejenis dan jumlahnya banyak',
          'Ada penelitian sejenis dan jumlahnya cukup banyak',
          'Ada penelitian sejenis dan jumlahnya sedikit',
          'Belum ada penelitian sejenis',
        ],
      },
    ],
  },
  {
    id: 'SIKAP',
    title: 'Sikap Ilmiah',
    weightLabel: '40%',
    items: [
      {
        key: 'wawasanBidangIlmu',
        section: 'Sikap Ilmiah',
        code: '1',
        label: 'Wawasan bidang ilmu (sesuai prodi)',
        levels: [
          'Sangat terbatas',
          'Kurang luas',
          'Cukup luas',
          'Luas',
          'Sangat luas',
        ],
      },
      {
        key: 'kemampuanPresentasi',
        section: 'Sikap Ilmiah',
        code: '2',
        label: 'Kemampuan presentasi',
        levels: [
          'Sangat tidak baik',
          'Kurang baik',
          'Cukup baik',
          'Baik',
          'Sangat Baik',
        ],
      },
      {
        key: 'ketepatanJawaban',
        section: 'Sikap Ilmiah',
        code: '3',
        label: 'Ketepatan jawaban',
        levels: [
          'Sangat tidak baik',
          'Kurang baik',
          'Cukup baik',
          'Baik',
          'Sangat Baik',
        ],
      },
      {
        key: 'kelancaranJawaban',
        section: 'Sikap Ilmiah',
        code: '4',
        label: 'Kelancaran jawaban',
        levels: [
          'Sangat tidak baik',
          'Kurang baik',
          'Cukup baik',
          'Baik',
          'Sangat Baik',
        ],
      },
    ],
  },
];

/* ───────────────────────── Paket PDF BAP & Surat Permohonan ───────────────────────── */

const escHtml = (v: unknown = ''): string =>
  String(v ?? '').replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!),
  );

const escHtmlBr = (v: unknown = ''): string => escHtml(v).replace(/\r?\n/g, '<br/>');

const fmtIndoDate = (iso?: string): string => {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

const fmtIndoDayName = (iso?: string): string => {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', { weekday: 'long' });
};

const resolveSemesterLabel = (iso?: string): string => {
  const d = iso ? new Date(iso) : new Date();
  const m = Number.isNaN(d.getTime()) ? new Date().getMonth() : d.getMonth();
  return m >= 7 || m === 0 ? 'Smt. Ganjil' : 'Smt. Genap';
};

const resolveLogoUrl = (): string => {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/images/logo.png`;
  }
  return '/images/logo.png';
};

const DECISION_LABEL: Record<BAP['decision'], string> = {
  LULUS_TANPA_REVISI: 'Lulus tanpa Revisi Skripsi',
  LULUS_DENGAN_REVISI: 'Lulus dengan Revisi Skripsi',
  TIDAK_LULUS: 'Tidak Lulus',
};

function cleanLecturerDisplay(name?: string): string {
  const trimmed = name?.trim();
  if (!trimmed || trimmed === '-') return '';
  const lower = trimmed.toLowerCase();
  if (lower.includes('belum ditetapkan') || lower.includes('belum ditentukan')) {
    return '';
  }
  return trimmed;
}

function buildLogoHeaderHtml(rightHtml = ''): string {
  const logo = escHtml(resolveLogoUrl());
  return `
  <div class="kop-row">
    <img src="${logo}" alt="UTama" class="kop-logo" />
    ${rightHtml ? `<div class="kop-right">${rightHtml}</div>` : ''}
  </div>`;
}

function buildSuratPermohonanSheet(
  examinee: Examinee,
  surat: SuratTugasMengujiMeta,
  isLast: boolean,
): string {
  const nomor = surat.nomorSurat?.trim() || '';
  const signer = surat.prodiSignerName || 'Ketua Prodi Informatika';
  const pembimbing1 = cleanLecturerDisplay(examinee.supervisor?.name);
  const penguji1 = cleanLecturerDisplay(examinee.examiners[0]?.name);
  const penguji2 = cleanLecturerDisplay(examinee.examiners[1]?.name);

  return `
  <section class="sheet sheet-portrait ${isLast ? 'sheet-last' : ''}">
    ${buildLogoHeaderHtml(`
      <div class="prodi-head">PRODI. INFORMATIKA</div>
      <div>Graha Widyatama lt 2</div>
      <div>Jl. Cikutra 204 Bandung 40125 Indonesia</div>
      <div>Tlp. +62 22 7278860 Fax.+62 22 7278860</div>
      <div>http://if.widyatama.ac.id</div>
    `)}

    <table class="surat-meta">
      <tr><td class="lbl">Tanggal</td><td>: ${escHtml(fmtIndoDate(surat.issuedAt || examinee.schedule.date))}</td></tr>
      <tr><td class="lbl">Nomor</td><td>: ${nomor ? escHtml(nomor) : ''}</td></tr>
      <tr><td class="lbl">Lampiran</td><td>: Surat Tugas dan Draft Skripsi</td></tr>
      <tr><td class="lbl">Perihal</td><td>: <b>Permohonan Menguji Sidang Skripsi</b></td></tr>
    </table>

    <div class="para" style="margin-top:10pt;">
      Kepada Yth. Bapak/Ibu<br/>
      <b>${pembimbing1 ? escHtml(pembimbing1) : '&nbsp;'}</b><br/>
      <b>${penguji1 ? escHtml(penguji1) : '&nbsp;'}</b><br/>
      ${penguji2 ? `<b>${escHtml(penguji2)}</b><br/>` : ''}
      Universitas Widyatama<br/>
      Bandung
    </div>

    <p class="para" style="margin-top:10pt;">
      Sehubungan dengan rencana Sidang Skripsi mahasiswa Prodi Informatika:
    </p>

    <table class="surat-meta" style="margin-left:18pt;">
      <tr><td class="lbl">Nama/NIM</td><td>: <b>${escHtml(examinee.name)}</b> / ${escHtml(examinee.nim)}</td></tr>
      <tr><td class="lbl">Judul</td><td>: ${escHtml(examinee.title)}</td></tr>
    </table>

    <p class="para">kami <b>mohon kesediaan</b> Bapak/Ibu untuk menjadi penguji.</p>
    <p class="para">Sidang Skripsi tersebut akan diselenggarakan pada:</p>

    <table class="surat-meta" style="margin-left:18pt;">
      <tr><td class="lbl">Hari, tanggal</td><td>: <b>${escHtml(fmtIndoDayName(examinee.schedule.date))}, ${escHtml(fmtIndoDate(examinee.schedule.date))}</b></td></tr>
      <tr><td class="lbl">Waktu</td><td>: ${escHtml(examinee.schedule.time)} WIB</td></tr>
      <tr><td class="lbl">Tempat</td><td>: ${escHtml(examinee.schedule.room)}</td></tr>
    </table>

    <p class="para" style="margin-top:10pt;">
      Bersama surat ini kami lampirkan <i>draft</i> skripsi mahasiswa yang bersangkutan.<br/>
      Atas perhatian, kami ucapkan terima kasih.
    </p>

    <div class="sig-left avoid-break" style="margin-top:18pt;">
      <p><b>Ka. Prodi Informatika,</b></p>
      <div class="sig-space">${escHtml(signer)}</div>
      <p class="tembusan"><i>Tembusan:<br/>Arsip</i></p>
    </div>
  </section>`;
}

function buildBeritaAcaraSheet(examinee: Examinee, currentBap: BAP): string {
  const smt = resolveSemesterLabel(examinee.schedule.date);
  const pembimbing1 = cleanLecturerDisplay(examinee.supervisor?.name);
  const pembimbing2 = cleanLecturerDisplay(examinee.coSupervisor?.name);
  const penguji1Name = cleanLecturerDisplay(examinee.examiners[0]?.name);
  const penguji2Name = cleanLecturerDisplay(examinee.examiners[1]?.name);
  const penguji3Name = cleanLecturerDisplay(examinee.examiners[2]?.name);

  const pemBap = examinee.myRole === 'PEMBIMBING' ? currentBap : examinee.roleBap.pembimbing.bap;
  const p1Bap = examinee.myRole === 'PENGUJI_1' ? currentBap : examinee.roleBap.penguji1.bap;
  const p2Bap = examinee.myRole === 'PENGUJI_2' ? currentBap : examinee.roleBap.penguji2.bap;

  const pemVal = pemBap ? pemBap.finalScore : undefined;
  const p1Val = p1Bap ? p1Bap.finalScore : undefined;
  const p2Val = p2Bap ? p2Bap.finalScore : undefined;

  const weightedTotal =
    pemVal !== undefined && p1Val !== undefined && p2Val !== undefined
      ? (pemVal * 0.5 + p1Val * 0.25 + p2Val * 0.25).toFixed(2)
      : '';

  return `
  <section class="sheet sheet-portrait sheet-ba">
    ${buildLogoHeaderHtml()}

    <div class="doc-title-center" style="margin-bottom:6pt;">
      <div>BERITA ACARA &amp; REKAPITULASI PENILAIAN</div>
      <div>UJIAN SIDANG SKRIPSI</div>
      <div>Prodi Informatika - Universitas Widyatama</div>
      <div>${escHtml(smt)}</div>
    </div>

    <p class="para">
      Pada hari <b>${escHtml(fmtIndoDayName(examinee.schedule.date))}</b> ini, tanggal
      <b>${escHtml(fmtIndoDate(examinee.schedule.date))}</b> telah berlangsung Ujian Sidang Skripsi:
    </p>

    <table class="surat-meta" style="margin-left:14pt;">
      <tr><td class="lbl">Nama / NIM</td><td>: <b>${escHtml(examinee.name)}</b> / ${escHtml(examinee.nim)}</td></tr>
      <tr><td class="lbl">Pembimbing I</td><td>: ${pembimbing1 ? escHtml(pembimbing1) : ''}</td></tr>
      <tr><td class="lbl">Pembimbing II</td><td>: ${pembimbing2 ? escHtml(pembimbing2) : ''}</td></tr>
      <tr><td class="lbl">Penguji I</td><td>: ${penguji1Name ? escHtml(penguji1Name) : ''}</td></tr>
      <tr><td class="lbl">Penguji II</td><td>: ${penguji2Name ? escHtml(penguji2Name) : ''}</td></tr>
      <tr><td class="lbl">Penguji III</td><td>: ${penguji3Name ? escHtml(penguji3Name) : ''}</td></tr>
    </table>

    <p class="para">
      Dengan mempertimbangkan aspek-aspek penilaian: (1) Presentasi, (2) Nilai Logika Menjawab
      Pertanyaan, (3) Substansi Tugas Akhir, dan (4) Sikap, dan dengan rekapitulasi penilaian sebagai berikut:
    </p>

    <table class="grid-table" style="width:78%;margin:5pt auto;">
      <thead>
        <tr>
          <th>PENILAI</th>
          <th style="width:65pt;text-align:center;">NILAI</th>
          <th style="width:60pt;text-align:center;">BOBOT</th>
          <th style="width:85pt;text-align:center;">NILAI x BOBOT</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>Pembimbing</td>
          <td style="text-align:center;">${pemVal !== undefined ? pemVal.toFixed(2) : ''}</td>
          <td style="text-align:center;">50%</td>
          <td style="text-align:center;">${pemVal !== undefined ? (pemVal * 0.5).toFixed(2) : ''}</td>
        </tr>
        <tr>
          <td>Penguji I</td>
          <td style="text-align:center;">${p1Val !== undefined ? p1Val.toFixed(2) : ''}</td>
          <td style="text-align:center;">25%</td>
          <td style="text-align:center;">${p1Val !== undefined ? (p1Val * 0.25).toFixed(2) : ''}</td>
        </tr>
        <tr>
          <td>Penguji II</td>
          <td style="text-align:center;">${p2Val !== undefined ? p2Val.toFixed(2) : ''}</td>
          <td style="text-align:center;">25%</td>
          <td style="text-align:center;">${p2Val !== undefined ? (p2Val * 0.25).toFixed(2) : ''}</td>
        </tr>
        <tr>
          <td colspan="3" style="text-align:center;"><b>Nilai Akhir</b></td>
          <td style="text-align:center;"><b>${weightedTotal}</b></td>
        </tr>
      </tbody>
    </table>

    <p class="para">maka yang bersangkutan dinyatakan:</p>
    <p class="para" style="text-align:center;font-weight:bold;">
      ${escHtml(DECISION_LABEL[currentBap.decision])}
    </p>
    <p class="para">dengan nilai : <b>${escHtml(currentBap.grade)}</b> (${currentBap.finalScore.toFixed(2)})</p>
    <p class="para">
      Revisi diselesaikan paling lambat tanggal ${
        currentBap.revisionDeadline ? `<b>${escHtml(fmtIndoDate(currentBap.revisionDeadline))}</b>` : '______________'
      }<br/>
      Apabila Revisi tidak dapat diselesaikan pada tanggal tersebut, maka dinyatakan Tidak Lulus
    </p>

    <div class="bap-sigs avoid-break">
      <div>
        <p><b>Ketua Sidang,</b></p>
        <div class="sig-space-sm">${penguji1Name ? escHtml(penguji1Name) : ''}</div>
      </div>
      <div>
        <p><b>Sekretaris Sidang,</b></p>
        <div class="sig-space-sm">${pembimbing1 ? escHtml(pembimbing1) : ''}</div>
      </div>
    </div>

    <div class="bap-kaprodi avoid-break">
      <p><b>Mengetahui:<br/>Ketua Prodi,</b></p>
      <div class="sig-space-sm">Ketua Prodi Informatika</div>
    </div>

    <div class="avoid-break" style="margin-top:4pt;">
      <p class="para" style="margin:1pt 0;font-size:8pt;"><i>Catatan: Skala Penilaian:</i></p>
      <table class="grid-table interval-table">
        <thead><tr><th>INTERVAL PENILAIAN</th><th style="width:45pt;text-align:center;">HURUF</th></tr></thead>
        <tbody>
          <tr><td>Nilai 85 - 100</td><td style="text-align:center;">A</td></tr>
          <tr><td>Nilai 80 - 84.99</td><td style="text-align:center;">A-</td></tr>
          <tr><td>Nilai 75 - 79.99</td><td style="text-align:center;">B+</td></tr>
          <tr><td>Nilai 70 - 74.99</td><td style="text-align:center;">B</td></tr>
          <tr><td>Nilai 60 - 69.99</td><td style="text-align:center;">C+</td></tr>
          <tr><td>Nilai 55 - 59.99</td><td style="text-align:center;">C</td></tr>
          <tr><td>Nilai &lt; 59.99</td><td style="text-align:center;">-</td></tr>
        </tbody>
      </table>
      <p class="para" style="font-size:7.5pt;margin:2pt 0 0;"><i>* Lembar perbaikan terlampir.</i></p>
    </div>
  </section>`;
}

function buildDataPesertaSheet(examinee: Examinee): string {
  const smt = resolveSemesterLabel(examinee.schedule.date);
  const pembimbing1 = cleanLecturerDisplay(examinee.supervisor?.name);
  const pembimbing2 = cleanLecturerDisplay(examinee.coSupervisor?.name);

  return `
  <section class="sheet sheet-portrait">
    ${buildLogoHeaderHtml()}

    <div class="doc-title-center">
      <div>DATA PESERTA</div>
      <div>UJIAN SIDANG SKRIPSI</div>
      <div>Prodi Informatika - Universitas Widyatama</div>
      <div>${escHtml(smt)}</div>
    </div>

    <p class="para" style="font-weight:bold;margin-top:12pt;">DATA PRIBADI</p>

    <table class="surat-meta" style="margin-top:6pt;">
      <tr><td class="lbl" style="width:120pt;">NPM</td><td>: ${escHtml(examinee.nim)}</td></tr>
      <tr><td class="lbl">Nama</td><td>: <b>${escHtml(examinee.name)}</b></td></tr>
      <tr><td class="lbl">Tempat, Tgl. Lahir</td><td>: ${examinee.ttl ? escHtml(examinee.ttl) : ''}</td></tr>
      <tr><td class="lbl">Alamat di Bandung</td><td>: ${examinee.address ? escHtml(examinee.address) : ''}</td></tr>
      <tr><td class="lbl">Judul Tugas Akhir</td><td>: ${escHtml(examinee.title)}</td></tr>
      <tr><td class="lbl">Pembimbing I</td><td>: ${pembimbing1 ? escHtml(pembimbing1) : ''}</td></tr>
      <tr><td class="lbl">Pembimbing II</td><td>: ${pembimbing2 ? escHtml(pembimbing2) : ''}</td></tr>
      <tr><td class="lbl">IPK Pra Sidang</td><td>: ${examinee.ipk ? escHtml(examinee.ipk) : ''}</td></tr>
    </table>

    <p class="para" style="margin-top:24pt;">Bandung, ${escHtml(fmtIndoDate(examinee.schedule.date))}</p>
  </section>`;
}

function buildRubricLandscapeSheet(
  examinee: Examinee,
  bap: BAP | undefined,
  penilaiName: string,
  posisiLabel: 'Pembimbing' | 'Penguji I' | 'Penguji II',
): string {
  const smt = resolveSemesterLabel(examinee.schedule.date);
  const pembimbing1 = cleanLecturerDisplay(examinee.supervisor?.name);

  const isiItems = BAP_RUBRIC_GROUPS[0].items;
  const sikapItems = BAP_RUBRIC_GROUPS[1].items;

  let isiSum = 0;
  let sikapSum = 0;
  isiItems.forEach((item) => {
    isiSum += bap?.scores[item.key] ?? 0;
  });
  sikapItems.forEach((item) => {
    sikapSum += bap?.scores[item.key] ?? 0;
  });

  const isiNorm = (isiSum / 70) * 100;
  const sikapNorm = (sikapSum / 20) * 100;

  const renderItemRow = (
    item: RubricItem,
    aspekCellHtml: string,
    sectionHeader?: string,
  ): string => {
    const val = bap?.scores[item.key] ?? 0;
    const secRow = sectionHeader
      ? `<tr class="group-row"><td colspan="6"><b>${escHtml(sectionHeader)}</b></td><td></td></tr>`
      : '';
    return `${secRow}
      <tr>
        ${aspekCellHtml}
        <td style="padding-left:10pt;">${escHtml(item.code)}. ${escHtml(item.label)}</td>
        <td>${escHtml(item.levels[0])}</td>
        <td>${escHtml(item.levels[1])}</td>
        <td>${escHtml(item.levels[2])}</td>
        <td>${escHtml(item.levels[3])}</td>
        <td>${escHtml(item.levels[4])}</td>
        <td style="text-align:center;"><b>${val > 0 ? val : ''}</b></td>
      </tr>`;
  };

  const tableHead = `
    <thead>
      <tr>
        <th style="width:46pt;">Aspek</th>
        <th style="width:140pt;">Komponen Penilaian</th>
        <th>1</th>
        <th>2</th>
        <th>3</th>
        <th>4</th>
        <th>5</th>
        <th style="width:42pt;">Nilai<br/>(1-5)</th>
      </tr>
    </thead>`;

  // Halaman 1 penilai: Header + Pendahuluan (a,b,c) + Kajian Teoretis (a,b)
  const p1Rows = [
    `<tr class="group-row"><td rowspan="7" style="background:#fff;text-align:center;font-weight:bold;vertical-align:top;">Isi</td><td colspan="7"><b>1. Pendahuluan:</b></td></tr>`,
    renderItemRow(isiItems[0], ''),
    renderItemRow(isiItems[1], ''),
    renderItemRow(isiItems[2], ''),
    `<tr class="group-row"><td colspan="7"><b>2. Kajian Teoretis:</b></td></tr>`,
    renderItemRow(isiItems[3], ''),
    renderItemRow(isiItems[4], ''),
  ].join('');

  // Halaman 2 penilai: Kajian Teoretis (c) + Metode (a-d) + Hasil (a-d) + Sub Total Isi + Sikap Ilmiah (1,2)
  const p2Rows = [
    renderItemRow(isiItems[5], `<td rowspan="12" style="background:#fff;"></td>`),
    `<tr class="group-row"><td colspan="7"><b>3. Metode Penelitian:</b></td></tr>`,
    renderItemRow(isiItems[6], ''),
    renderItemRow(isiItems[7], ''),
    renderItemRow(isiItems[8], ''),
    renderItemRow(isiItems[9], ''),
    `<tr class="group-row"><td colspan="7"><b>4. Hasil Penelitian:</b></td></tr>`,
    renderItemRow(isiItems[10], ''),
    renderItemRow(isiItems[11], ''),
    renderItemRow(isiItems[12], ''),
    renderItemRow(isiItems[13], ''),
    `<tr class="sub-row"><td colspan="6" style="text-align:right;">Sub Total Nilai Aspek Isi</td><td style="text-align:center;"><b>${bap ? `${isiSum} / 70` : ''}</b></td></tr>`,
    renderItemRow(
      sikapItems[0],
      `<td rowspan="2" style="background:#fff;text-align:center;font-weight:bold;vertical-align:top;">Sikap<br/>Ilmiah</td>`,
    ),
    renderItemRow(sikapItems[1], ''),
  ].join('');

  // Halaman 3 penilai: Sikap Ilmiah (3,4) + Sub Total Sikap + Tabel Rumus + Penilai
  const p3Rows = [
    renderItemRow(sikapItems[2], `<td rowspan="3" style="background:#fff;"></td>`),
    renderItemRow(sikapItems[3], ''),
    `<tr class="sub-row"><td colspan="6" style="text-align:right;">Sub Total Nilai Aspek Sikap Ilmiah</td><td style="text-align:center;"><b>${bap ? `${sikapSum} / 20` : ''}</b></td></tr>`,
  ].join('');

  const page1 = `
  <section class="sheet sheet-landscape">
    ${buildLogoHeaderHtml()}

    <div class="doc-title-center" style="margin-bottom:6pt;">
      <div>LEMBAR PENILAIAN</div>
      <div>UJIAN SIDANG SKRIPSI</div>
      <div>Prodi Informatika - Universitas Widyatama</div>
      <div>${escHtml(smt)}</div>
    </div>

    <table class="surat-meta" style="margin-bottom:6pt;">
      <tr><td class="lbl" style="width:90pt;">Mahasiswa:</td><td></td></tr>
      <tr><td class="lbl" style="padding-left:18pt;">Nama</td><td>: ${escHtml(examinee.name)}</td></tr>
      <tr><td class="lbl" style="padding-left:18pt;">NIM</td><td>: ${escHtml(examinee.nim)}</td></tr>
      <tr><td class="lbl" style="padding-left:18pt;">Pembimbing I</td><td>: ${pembimbing1 ? escHtml(pembimbing1) : ''}</td></tr>
      <tr><td class="lbl" style="padding-top:4pt;">Penilai:</td><td></td></tr>
      <tr><td class="lbl" style="padding-left:18pt;">Nama</td><td>: ${penilaiName ? escHtml(penilaiName) : ''}</td></tr>
      <tr><td class="lbl" style="padding-left:18pt;">Posisi</td><td>: ${escHtml(posisiLabel)}</td></tr>
    </table>

    <p class="para" style="margin-bottom:4pt;">Penilaian:</p>
    <table class="rubric-table">
      ${tableHead}
      <tbody>${p1Rows}</tbody>
    </table>
  </section>`;

  const page2 = `
  <section class="sheet sheet-landscape">
    ${buildLogoHeaderHtml()}
    <table class="rubric-table">
      ${tableHead}
      <tbody>${p2Rows}</tbody>
    </table>
  </section>`;

  const page3 = `
  <section class="sheet sheet-landscape">
    ${buildLogoHeaderHtml()}
    <table class="rubric-table">
      ${tableHead}
      <tbody>${p3Rows}</tbody>
    </table>

    <div class="rubric-footer avoid-break" style="margin-top:12pt;">
      <table class="grid-table" style="width:310pt;margin:0 auto;">
        <thead><tr><th>Aspek</th><th style="width:85pt;text-align:center;">Nilai</th><th style="width:55pt;text-align:center;">Bobot</th><th style="width:85pt;text-align:center;">Nilai x Bobot</th></tr></thead>
        <tbody>
          <tr><td>Isi</td><td style="text-align:center;">100/70 &times; ${bap ? isiSum : 'x'}${bap ? ` = ${isiNorm.toFixed(2)}` : ''}</td><td style="text-align:center;">60%</td><td style="text-align:center;">${bap ? (isiNorm * 0.6).toFixed(2) : ''}</td></tr>
          <tr><td>Sikap Ilmiah</td><td style="text-align:center;">100/20 &times; ${bap ? sikapSum : 'x'}${bap ? ` = ${sikapNorm.toFixed(2)}` : ''}</td><td style="text-align:center;">40%</td><td style="text-align:center;">${bap ? (sikapNorm * 0.4).toFixed(2) : ''}</td></tr>
          <tr><td colspan="3" style="text-align:right;"><b>Total</b></td><td style="text-align:center;"><b>${bap ? `${bap.finalScore.toFixed(2)} (${escHtml(bap.grade)})` : ''}</b></td></tr>
        </tbody>
      </table>
    </div>

    <div class="penilai-sign avoid-break" style="margin-top:16pt;">
      <p>Penilai,</p>
      <div class="sig-space">${penilaiName ? escHtml(penilaiName) : ''}</div>
    </div>
  </section>`;

  return `${page1}${page2}${page3}`;
}

function buildRekapHasilSheet(examinee: Examinee, currentBap: BAP, surat: SuratTugasMengujiMeta): string {
  const smt = resolveSemesterLabel(examinee.schedule.date);
  const combined = computeCombinedGrade(examinee.roleBap);
  const nilaiDisplay = combined
    ? `${combined.score.toFixed(2)} (${combined.gradeLetter})`
    : `${currentBap.finalScore.toFixed(2)} (${currentBap.grade})`;
  const kaprodi = surat.prodiSignerName || 'Ketua Prodi Informatika';

  return `
  <section class="sheet sheet-portrait">
    ${buildLogoHeaderHtml()}

    <div class="doc-title-center">
      <div>REKAPITULASI HASIL SIDANG SKRIPSI</div>
      <div>PRODI INFORMATIKA - UNIVERSITAS WIDYATAMA</div>
      <div>${escHtml(smt)}</div>
    </div>

    <table class="grid-table" style="margin-top:10pt;">
      <thead>
        <tr>
          <th style="width:28pt;text-align:center;">NO.</th>
          <th style="width:72pt;text-align:center;">NIM</th>
          <th style="width:110pt;text-align:center;">NAMA</th>
          <th style="text-align:center;">JUDUL SKRIPSI</th>
          <th style="width:82pt;text-align:center;">TANGGAL SIDANG</th>
          <th style="width:65pt;text-align:center;">NILAI</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="text-align:center;">1</td>
          <td style="text-align:center;">${escHtml(examinee.nim)}</td>
          <td>${escHtml(examinee.name)}</td>
          <td>${escHtml(examinee.title)}</td>
          <td style="text-align:center;">${escHtml(fmtIndoDate(examinee.schedule.date))}</td>
          <td style="text-align:center;"><b>${escHtml(nilaiDisplay)}</b></td>
        </tr>
      </tbody>
    </table>

    <div class="sig-left avoid-break" style="margin-top:24pt;">
      <p>Bandung, ${escHtml(fmtIndoDate(examinee.schedule.date))}<br/><b>Ketua Prodi,</b></p>
      <div class="sig-space">${escHtml(kaprodi)}</div>
    </div>
  </section>`;
}

function buildPerbaikanSheet(
  examinee: Examinee,
  umumNotes: string,
  roleLabel: 'Penguji I' | 'Penguji II' | 'Pembimbing',
  signerName: string,
): string {
  const smt = resolveSemesterLabel(examinee.schedule.date);
  const babList = ['Umum', 'Bab I', 'Bab II', 'Bab III', 'Bab IV', 'Bab V', 'Bab VI'];

  return `
  <section class="sheet sheet-portrait">
    ${buildLogoHeaderHtml()}

    <div class="doc-title-center">
      <div>REKAPITULASI PERBAIKAN UJIAN SIDANG SKRIPSI</div>
      <div>PRODI INFORMATIKA - UNIVERSITAS WIDYATAMA</div>
      <div>${escHtml(smt)}</div>
    </div>

    <table class="surat-meta">
      <tr><td class="lbl">Nama</td><td>: <b>${escHtml(examinee.name)}</b></td></tr>
      <tr><td class="lbl">NIM</td><td>: ${escHtml(examinee.nim)}</td></tr>
      <tr><td class="lbl">Judul Skripsi</td><td>: ${escHtml(examinee.title)}</td></tr>
      <tr><td class="lbl">Tgl. Sidang</td><td>: ${escHtml(fmtIndoDate(examinee.schedule.date))}</td></tr>
    </table>

    <table class="grid-table" style="margin-top:8pt;">
      <thead>
        <tr>
          <th style="width:90pt;text-align:center;">BAB/BAGIAN</th>
          <th style="text-align:center;">KEBUTUHAN PERBAIKAN</th>
        </tr>
      </thead>
      <tbody>
        ${babList
          .map(
            (bab, i) => `
          <tr>
            <td style="text-align:center;font-weight:bold;height:36pt;">${escHtml(bab)}</td>
            <td>${i === 0 && umumNotes ? escHtmlBr(umumNotes) : ''}</td>
          </tr>`,
          )
          .join('')}
      </tbody>
    </table>

    <div class="sig-left avoid-break" style="margin-top:16pt;">
      <p>Bandung, ${escHtml(fmtIndoDate(examinee.schedule.date))}<br/><b>${escHtml(roleLabel)},</b></p>
      <div class="sig-space">${signerName ? escHtml(signerName) : ''}</div>
    </div>
  </section>`;
}

function openPrintDocumentHtml(title: string, sheetsHtml: string): boolean {
  const html = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8"/>
<title>${escHtml(title)}</title>
<style>
  @page { size: A4 portrait; margin: 0; }
  @page pagePortrait { size: A4 portrait; margin: 0; }
  @page pageLandscape { size: A4 landscape; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; font-family: "Times New Roman", Georgia, serif; color: #0f172a; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .sheet { width: 100%; max-width: 100%; overflow: visible; }
  .sheet-portrait { page: pagePortrait; padding: 14mm 16mm; break-after: page; page-break-after: always; }
  .sheet-ba { padding: 9mm 15mm; }
  .sheet-ba .para { font-size: 8.8pt; line-height: 1.28; margin: 3pt 0; }
  .sheet-ba .surat-meta { font-size: 8.8pt; }
  .sheet-ba .grid-table { font-size: 8pt; }
  .sheet-ba .grid-table th, .sheet-ba .grid-table td { padding: 2.5pt 4pt; }
  .sheet-ba .bap-sigs { margin-top: 8pt; font-size: 8.8pt; }
  .sheet-ba .bap-kaprodi { margin-top: 6pt; font-size: 8.8pt; }
  .sig-space-sm { margin-top: 16pt; font-weight: bold; }
  .interval-table { width: 200pt; margin: 2pt auto; font-size: 7pt !important; }
  .interval-table th, .interval-table td { padding: 1.5pt 4pt !important; }
  .sheet-landscape { page: pageLandscape; padding: 10mm 13mm; break-after: page; page-break-after: always; font-family: Arial, Helvetica, sans-serif; }
  .sheet-last { break-after: auto; page-break-after: auto; }
  .avoid-break { break-inside: avoid; page-break-inside: avoid; }
  .kop-row { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 10pt; }
  .kop-logo { height: 42pt; width: auto; object-fit: contain; }
  .kop-right { text-align: right; font-family: Arial, Helvetica, sans-serif; font-size: 7.8pt; color: #1d399c; line-height: 1.35; }
  .kop-right .prodi-head { font-weight: bold; font-size: 9.5pt; }
  .doc-title-center { text-align: center; font-weight: bold; font-size: 10.5pt; line-height: 1.35; margin-bottom: 10pt; }
  .para { font-size: 9.8pt; line-height: 1.45; margin: 5pt 0; }
  .surat-meta { width: 100%; border-collapse: collapse; font-size: 9.5pt; table-layout: fixed; }
  .surat-meta td { padding: 1.5pt 3pt; vertical-align: top; word-break: break-word; overflow-wrap: anywhere; }
  .surat-meta td.lbl { width: 92pt; }
  .grid-table { width: 100%; border-collapse: collapse; font-size: 8.5pt; table-layout: fixed; }
  .grid-table th, .grid-table td { border: 0.75pt solid #1e293b; padding: 3.5pt 5pt; vertical-align: top; text-align: left; word-break: break-word; overflow-wrap: anywhere; }
  .grid-table th { background: #e2e8f0; font-weight: bold; }
  .grid-table tr { break-inside: avoid; page-break-inside: avoid; }
  .rubric-table { width: 100%; border-collapse: collapse; font-size: 7pt; table-layout: fixed; }
  .rubric-table th, .rubric-table td { border: 0.6pt solid #334155; padding: 2.5pt 3.5pt; vertical-align: top; text-align: left; word-break: break-word; overflow-wrap: anywhere; }
  .rubric-table th { background: #93c5fd; color: #0f172a; font-weight: bold; text-align: center; }
  .rubric-table tr.group-row td { background: #e2e8f0; font-weight: bold; }
  .rubric-table tr.sub-row td { background: #f8fafc; font-weight: bold; }
  .rubric-table tr { break-inside: avoid; page-break-inside: avoid; }
  .rubric-footer { display: flex; justify-content: space-between; align-items: flex-end; gap: 12pt; margin-top: 8pt; }
  .penilai-sign { width: 180pt; font-size: 8.8pt; }
  .bap-sigs { display: flex; justify-content: space-between; margin-top: 16pt; font-size: 9.5pt; }
  .bap-kaprodi { text-align: center; margin-top: 10pt; font-size: 9.5pt; }
  .sig-space { margin-top: 28pt; font-weight: bold; }
  .sig-left { font-size: 9.8pt; }
  .tembusan { margin-top: 12pt; font-size: 8.8pt; }
  .note-box { margin-top: 8pt; padding: 6pt 8pt; border: 0.75pt solid #cbd5e1; border-radius: 4pt; background: #f8fafc; font-size: 8.5pt; }
  .ttd-badge { display: inline-block; margin: 6pt 0; padding: 5pt 8pt; border-radius: 4pt; font-size: 7.8pt; font-weight: bold; border: 1pt dashed #94a3b8; font-family: Arial, Helvetica, sans-serif; }
  .ttd-badge span { font-weight: normal; font-size: 7.2pt; }
  .ttd-ok { background: #ecfdf5; border-color: #10b981; color: #065f46; }
  .ttd-wait { background: #fffbeb; border-color: #f59e0b; color: #92400e; }
  @media screen {
    body { background: #e2e8f0; padding: 16px; }
    .sheet { background: #fff; margin: 0 auto 18px; box-shadow: 0 4px 16px rgba(15,23,42,0.12); max-width: 210mm; }
    .sheet-landscape { max-width: 297mm; }
  }
</style>
</head>
<body>
  ${sheetsHtml}
  <script>
    window.onload = function () { setTimeout(function () { window.print(); }, 180); };
  </script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const win = window.open(blobUrl, '_blank', 'width=1024,height=800');
  if (!win) {
    URL.revokeObjectURL(blobUrl);
    return false;
  }
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
  return true;
}

export function openSuratPermohonanPreviewPdf(
  examinee: Examinee,
  surat: SuratTugasMengujiMeta,
): boolean {
  const sheet = buildSuratPermohonanSheet(examinee, surat, true);
  return openPrintDocumentHtml(`Surat Permohonan Menguji - ${examinee.nim}`, sheet);
}

export function openBapPackagePdf(
  examinee: Examinee,
  bap: BAP,
  surat: SuratTugasMengujiMeta,
  dosenName: string,
): boolean {
  const pemBap =
    examinee.myRole === 'PEMBIMBING' ? bap : examinee.roleBap.pembimbing.bap;
  const p1Bap =
    examinee.myRole === 'PENGUJI_1' ? bap : examinee.roleBap.penguji1.bap;
  const p2Bap =
    examinee.myRole === 'PENGUJI_2' ? bap : examinee.roleBap.penguji2.bap;

  const pemName =
    cleanLecturerDisplay(examinee.supervisor?.name) ||
    (examinee.myRole === 'PEMBIMBING' ? dosenName : '');
  const p1Name =
    cleanLecturerDisplay(examinee.examiners[0]?.name) ||
    (examinee.myRole === 'PENGUJI_1' ? dosenName : '');
  const p2Name =
    cleanLecturerDisplay(examinee.examiners[1]?.name) ||
    (examinee.myRole === 'PENGUJI_2' ? dosenName : '');

  const dataPesertaSheet = buildDataPesertaSheet(examinee);
  const beritaAcaraSheet = buildBeritaAcaraSheet(examinee, bap);
  const rubricPemSheet = buildRubricLandscapeSheet(examinee, pemBap, pemName, 'Pembimbing');
  const rubricP1Sheet = buildRubricLandscapeSheet(examinee, p1Bap, p1Name, 'Penguji I');
  const rubricP2Sheet = buildRubricLandscapeSheet(examinee, p2Bap, p2Name, 'Penguji II');
  const rekapHasilSheet = buildRekapHasilSheet(examinee, bap, surat);
  const perbaikanP1Sheet = buildPerbaikanSheet(
    examinee,
    p1Bap?.notes ?? '',
    'Penguji I',
    p1Name,
  );
  const perbaikanP2Sheet = buildPerbaikanSheet(
    examinee,
    p2Bap?.notes ?? '',
    'Penguji II',
    p2Name,
  );
  const perbaikanPemSheet = buildPerbaikanSheet(
    examinee,
    pemBap?.notes ?? '',
    'Pembimbing',
    pemName,
  );
  const suratSheet = buildSuratPermohonanSheet(examinee, surat, true);

  return openPrintDocumentHtml(
    `Paket BAP & Surat Menguji - ${examinee.name} (${examinee.nim})`,
    `${dataPesertaSheet}${beritaAcaraSheet}${rubricPemSheet}${rubricP1Sheet}${rubricP2Sheet}${rekapHasilSheet}${perbaikanP1Sheet}${perbaikanP2Sheet}${perbaikanPemSheet}${suratSheet}`,
  );
}
