import { http } from '../../lib/http';
import {
  DOSEN_QUOTAS,
  type DosenOption,
  type StudentKP,
} from '../kp/mahasiswa/api';
import { kpStaffApi } from '../kp/staff/api';
import {
  TA_LECTURERS,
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
  name: string;
  used: number;
  maxQuota: number;
  isFull: boolean;
}

export interface Stats {
  totalKP: number;
  kpSelesai: number;
  kpBerjalan: number;
  menungguAcc: number;
}

export interface Snapshot {
  user: { name: string; email: string; isKaprodi: boolean; isSekprodi: boolean; activeRole: 'kaprodi' | 'sekprodi' };
  stats: Stats;
  taStats: TaProdiStats;
  rekapKP: RekapKP[];
  pendingKpAcc: PendingKpSupervisorAcc[];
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

const LECTURERS: Lecturer[] = [
  { id: 'd1', name: 'Dr. Ratna Wulandari, S.T., M.T.', nidn: '0411038201' },
  { id: 'd2', name: 'Ir. Hendra Gunawan, M.Kom.', nidn: '0415067502' },
  { id: 'd3', name: 'Dr. Agus Prasetyo, S.Kom., M.Sc.', nidn: '0421098003' },
  { id: 'd4', name: 'Siti Nurhaliza, S.T., M.Cs.', nidn: '0403128804' },
  { id: 'd5', name: 'Prof. Dedi Kurniawan, Ph.D.', nidn: '0409077005' },
];

const byId = (id: string) => LECTURERS.find((l) => l.id === id);

const BASE_REKAP_KP: RekapKP[] = [
  { nim: '2210001', name: 'Budi Santoso', company: 'PT Teknologi Nusantara', field: 'Pengembangan Perangkat Lunak', supervisor: byId('d1'), fieldSupervisor: 'Bapak Andi Pratama, S.T.', stage: 'SELESAI', finalScore: 87, grade: 'A', submittedAt: '2026-07-10T10:00:00.000Z' },
  { nim: '2210002', name: 'Siti Nurhaliza', company: 'CV Digital Kreatif', field: 'Desain & Multimedia', supervisor: byId('d2'), fieldSupervisor: 'Ibu Rina Marlina', stage: 'PENYELESAIAN', submittedAt: '2026-09-15T09:00:00.000Z' },
  { nim: '2210003', name: 'Andi Wijaya', company: 'PT Bank Mandiri', field: 'Perbankan', supervisor: byId('d3'), fieldSupervisor: 'Bapak Surya Wijaya', stage: 'SELESAI', finalScore: 90, grade: 'A', submittedAt: '2026-08-20T14:00:00.000Z' },
  { nim: '2210004', name: 'Dewi Lestari', company: 'RSUD Kota Bandung', field: 'Kesehatan', supervisor: byId('d4'), fieldSupervisor: 'Ibu Kartika Sari, S.Kep.', stage: 'BIMBINGAN', submittedAt: '2026-09-25T11:00:00.000Z' },
];

const delay = (ms = 300) => new Promise<void>((r) => setTimeout(r, ms));
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function buildMergedRekapKP(students: StudentKP[]): RekapKP[] {
  const registeredFromStorage: RekapKP[] = students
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

  const byNim = new Map<string, RekapKP>();
  for (const row of BASE_REKAP_KP) byNim.set(row.nim, row);
  for (const row of registeredFromStorage) byNim.set(row.nim, row);
  return Array.from(byNim.values());
}

function computeStats(rekapKP: RekapKP[], menungguAcc: number): Stats {
  const kpSelesai = rekapKP.filter((r) => r.stage === 'SELESAI').length;
  return {
    totalKP: rekapKP.length,
    kpSelesai,
    kpBerjalan: rekapKP.length - kpSelesai,
    menungguAcc,
  };
}

export const prodiApi = {
  async getSnapshot(
    role?: string | null,
    authUser?: { name?: string | null; email?: string | null } | null,
  ): Promise<Snapshot> {
    let students: StudentKP[] = [];
    try {
      const kpSnap = await kpStaffApi.getSnapshot();
      students = kpSnap.students;
    } catch {
      students = [];
    }

    const rekapKP = buildMergedRekapKP(students);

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

    const taSnapshot = await taStaffApi.getSnapshot();
    const taStudents = taSnapshot.students;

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
    const taLecturerQuotas = getTaLecturerQuotas(taStudents, TA_LECTURERS);
    const taLecturerWorkloads = getTaLecturerWorkloads(taStudents, TA_LECTURERS);
    const taStats: TaProdiStats = {
      totalRegistered: taStudents.filter((s) => s.regStatus && s.regStatus !== 'NONE').length,
      pendingSupervisor: pendingTaAcc.length,
      pendingDefense: pendingTaSidang.length,
      scheduledDefense: scheduledTaSidang.length,
    };

    let backendDosens: Array<DosenOption & { jumlah_bimbingan_kp?: number }> = [];
    try {
      const res = await http<{
        success: boolean;
        data: Array<DosenOption & { jumlah_bimbingan_kp?: number }>;
      }>('/dosen');
      if (Array.isArray(res.data)) backendDosens = res.data;
    } catch {
      backendDosens = [];
    }

    const dosenQuotas: DosenQuotaSummary[] =
      backendDosens.length > 0
        ? backendDosens.map((d) => {
            const used = Number(d.jumlah_bimbingan_kp ?? 0);
            const maxQuota = 4;
            return {
              name: d.name,
              used,
              maxQuota,
              isFull: used >= maxQuota,
            };
          })
        : DOSEN_QUOTAS.map((q) => ({
            name: q.name,
            used: 0,
            maxQuota: q.maxQuota,
            isFull: false,
          }));

    return clone({
      user: {
        name:
          authUser?.name?.trim() ||
          (isSekprodi ? 'Ir. Dewi Lestari, M.Kom.' : 'Dr. Andi Wijaya, M.T.'),
        email:
          authUser?.email?.trim() ||
          (isSekprodi ? 'sekprodi@widyatama.ac.id' : 'kaprodi@widyatama.ac.id'),
        isKaprodi,
        isSekprodi,
        activeRole: isSekprodi ? 'sekprodi' : 'kaprodi',
      },
      stats: computeStats(rekapKP, pendingKpAcc.length + pendingTaAcc.length),
      taStats,
      rekapKP,
      pendingKpAcc,
      pendingTaAcc,
      taStudents,
      pendingTaSidang,
      scheduledTaSidang,
      taAnnouncements: taSnapshot.announcements,
      taDocumentSettings: taSnapshot.documentSettings,
      dosenQuotas,
      taLecturerQuotas,
      taLecturerWorkloads,
      taLecturers: TA_LECTURERS,
    });
  },

  async approveKpSupervisor(nim: string, dosenName: string, _approverName: string): Promise<void> {
    const trimmedDosen = dosenName.trim();
    if (!trimmedDosen) {
      throw new Error('Pilih dosen pembimbing terlebih dahulu.');
    }

    const [kpSnap, dosenRes] = await Promise.all([
      kpStaffApi.getSnapshot(),
      http<{
        success: boolean;
        data: Array<DosenOption & { jumlah_bimbingan_kp?: number }>;
      }>('/dosen'),
    ]);

    const student = kpSnap.students.find((s) => s.nim === nim);
    const pendaftaranId = student?.regData?.pendaftaranId;
    if (!pendaftaranId) {
      throw new Error('Data pendaftaran KP mahasiswa tidak ditemukan.');
    }

    const targetDosen = (dosenRes.data ?? []).find(
      (d) => d.name.trim().toLowerCase() === trimmedDosen.toLowerCase(),
    );
    if (!targetDosen) {
      throw new Error(`Dosen "${trimmedDosen}" tidak ditemukan di server.`);
    }

    const isAlreadyAssignedSameDosen =
      student.assignedDosen?.trim().toLowerCase() === trimmedDosen.toLowerCase();
    const used = Number(targetDosen.jumlah_bimbingan_kp ?? 0);
    if (!isAlreadyAssignedSameDosen && used >= 4) {
      throw new Error(`Kuota ${trimmedDosen} sudah penuh (${used}/4).`);
    }

    await http(`/kp/staff/pendaftaran/${pendaftaranId}/pembimbing`, {
      method: 'POST',
      body: JSON.stringify({ dosen_id: targetDosen.id }),
    });
  },

  async rejectKpSupervisor(nim: string, note: string): Promise<void> {
    const cleanNote = note.trim();
    if (!cleanNote) {
      throw new Error('Tuliskan alasan penolakan terlebih dahulu.');
    }
    const kpSnap = await kpStaffApi.getSnapshot();
    const student = kpSnap.students.find((s) => s.nim === nim);
    const pendaftaranId = student?.regData?.pendaftaranId;
    if (!pendaftaranId) {
      throw new Error('Data pendaftaran KP mahasiswa tidak ditemukan.');
    }
    await http(`/kp/staff/pendaftaran/${pendaftaranId}/pembimbing/reject`, {
      method: 'PATCH',
      body: JSON.stringify({ catatan: cleanNote }),
    });
  },

  async saveTaSupervisorDraft(
    nim: string,
    mainId: string,
    coId: string | undefined,
    draftedBy: string,
  ): Promise<void> {
    await taStaffApi.saveSupervisorDraftByProdi(nim, mainId, coId, draftedBy);
  },

  async approveTaSupervisor(
    nim: string,
    mainId: string,
    coId: string | undefined,
    approverName: string,
    actorRole: 'kaprodi' | 'sekprodi' = 'kaprodi',
  ): Promise<void> {
    await taStaffApi.assignSupervisorsByProdi(nim, mainId, coId, approverName, actorRole);
  },

  async saveTaDefenseDraft(
    nim: string,
    examinerIds: string[],
    schedule: { date: string; time: string; room: string },
    nomorSurat: string | undefined,
    draftedBy: string,
  ): Promise<void> {
    await taStaffApi.saveDefenseDraftByProdi(nim, examinerIds, schedule, nomorSurat, draftedBy);
  },

  async scheduleTaDefense(
    nim: string,
    examinerIds: string[],
    schedule: { date: string; time: string; room: string },
    options?: {
      nomorSurat?: string;
      prodiSignerName?: string;
      actorRole?: 'kaprodi' | 'sekprodi';
    },
  ): Promise<void> {
    await taStaffApi.scheduleDefense(nim, examinerIds, schedule, options);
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