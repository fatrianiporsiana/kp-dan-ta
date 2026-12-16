import {
  kpApi,
  loadKpLogbookDetails,
  loadKpStudents,
  pushKpNotification,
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
  resolveKpTrackLabel,
  resolveKpTrackType,
  saveDetailedKpGrade,
  type KpTrackType,
  type StoredKpGradePayload,
} from './penilaianKp';

export interface AdviseeKP {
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

export interface DosenKpSnapshot {
  advisees: AdviseeKP[];
  logbooks: DosenLogbookItem[];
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

function evaluateGradingEligibility(s: StudentKP): {
  canGrade: boolean;
  gradeLockReason?: string;
} {
  const stage1Approved =
    s.c1Status === 'APPROVED' ||
    s.c2Status === 'PENDING' ||
    s.c2Status === 'APPROVED' ||
    s.c2Status === 'COMPLETED' ||
    s.regStatus === 'COMPLETED';

  if (!stage1Approved) {
    return {
      canGrade: false,
      gradeLockReason:
        'Mahasiswa belum mengajukan atau belum di-ACC Staf untuk Penyelesaian Tahap 1.',
    };
  }

  const stage2Submitted = Boolean(
    s.c2Data?.suratTandaTerimaPerpus?.trim() && s.c2Data?.fileScanPerpus?.trim(),
  );
  const stage2ApprovedByStaff =
    s.c2Status === 'APPROVED' ||
    s.c2Status === 'COMPLETED' ||
    s.regStatus === 'COMPLETED';

  if (!stage2Submitted) {
    return {
      canGrade: false,
      gradeLockReason:
        'Mahasiswa belum mengumpulkan berkas Penyelesaian Tahap 2 untuk dikirim ke dosen pembimbing.',
    };
  }

  if (!stage2ApprovedByStaff) {
    return {
      canGrade: false,
      gradeLockReason: 'Penyelesaian Tahap 2 belum di-ACC oleh Staf.',
    };
  }

  return { canGrade: true };
}

export const dosenKpApi = {
  async getSnapshot(dosenName?: string, role?: string | null): Promise<DosenKpSnapshot> {
    const students = loadKpStudents();

    const filteredStudents = students.filter((s) =>
      isStudentAssignedToDosen(s, dosenName, role),
    );

    const advisees: AdviseeKP[] = filteredStudents
      .filter(
        (s) =>
          s.regStatus === 'APPROVED' ||
          s.regStatus === 'COMPLETED' ||
          s.prodiApprovalStatus === 'APPROVED',
      )
      .map((s) => {
        const eligibility = evaluateGradingEligibility(s);
        const trackType = resolveKpTrackType(s);
        const jalurKp =
          s.regData?.jalurKp || s.regData?.jalur || resolveKpTrackLabel(trackType);
        return {
          nim: s.nim,
          name: s.name,
          email: s.email || s.regData?.email || '-',
          phone: s.phone || s.regData?.telp || '-',
          company: s.company || '-',
          field: s.field || '-',
          companyAddress: s.companyAddress || s.regData?.companyAddress || '-',
          city: s.city || s.regData?.city || '-',
          companyContact: s.companyContact || s.regData?.companyContact || '-',
          fieldSupervisor: s.fieldSupervisor || s.regData?.fieldSupervisor || '-',
          title: s.regData?.judul || '-',
          jalurKp,
          trackType,
          assignedDosen: s.assignedDosen || s.regData?.dosen || s.regData?.dosen1,
          regStatus: s.regStatus,
          extStatus: s.extStatus,
          extSubmittedAt: s.extSubmittedAt,
          extData: s.extData,
          kartuBimbinganPeriod: s.kartuBimbinganPeriod,
          c1Status: s.c1Status,
          c2Status: s.c2Status,
          c1Data: s.c1Data,
          c2Data: s.c2Data,
          grade: s.grade,
          autoData: buildAutoStudentData(s),
          canGrade: eligibility.canGrade,
          gradeLockReason: eligibility.gradeLockReason,
        };
      });

    const logbooks: DosenLogbookItem[] = [];
    for (const s of filteredStudents) {
      const entries = s.logbookEntries || [];
      const detailMap = loadKpLogbookDetails(s.nim);
      for (const entry of entries) {
        const extra = detailMap[entry.id] || {};
        logbooks.push({
          ...entry,
          ...extra,
          status: entry.status,
          catatanPembimbing: entry.catatanPembimbing ?? extra.catatanPembimbing,
          nim: s.nim,
          studentName: s.name,
          company: s.company || '-',
        });
      }
    }

    logbooks.sort((a, b) => (a.status === 'PENDING' ? -1 : b.status === 'PENDING' ? 1 : 0));

    return { advisees, logbooks };
  },

  async reviewLogbook(
    nim: string,
    logbookId: string,
    tanggal: string,
    decision: 'APPROVED' | 'REJECTED',
    reviewerName: string,
    note?: string,
  ): Promise<void> {
    const cleanNote = (note || '').trim();
    const students = loadKpStudents();
    const idx = students.findIndex((s) => s.nim === nim);
    if (idx === -1) throw new Error('Mahasiswa tidak ditemukan.');

    const currentLogs = students[idx].logbookEntries || [];
    const targetLog = currentLogs.find((l) => l.id === logbookId);
    if (!targetLog) throw new Error('Entri logbook tidak ditemukan.');

    students[idx] = {
      ...students[idx],
      logbookEntries: currentLogs.map((l) =>
        l.id === logbookId
          ? {
              ...l,
              status: decision,
              catatanPembimbing:
                cleanNote ||
                (decision === 'APPROVED'
                  ? `Di-ACC oleh ${reviewerName}`
                  : 'Perlu revisi catatan logbook'),
            }
          : l,
      ),
    };
    saveKpStudents(students);

    pushKpNotification({
      target: 'mahasiswa',
      nim,
      title: decision === 'APPROVED' ? 'Logbook KP Di-ACC' : 'Logbook KP Perlu Revisi',
      body:
        decision === 'APPROVED'
          ? `Logbook tanggal ${tanggal} telah di-ACC oleh dosen pembimbing. Anda sudah dapat mengunduh PDF.`
          : `Logbook tanggal ${tanggal} perlu revisi${cleanNote ? `: ${cleanNote}` : ''}.`,
      to: '/app/logbook',
    });
  },

  async saveGrade(
    nim: string,
    payload: StoredKpGradePayload,
    isUpdate = false,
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

    pushKpNotification({
      target: 'staff',
      nim,
      title: isUpdate ? 'Formulir Nilai KP Diperbarui' : 'Formulir Nilai KP Diterima',
      body: `Dosen pembimbing (${payload.gradedBy || 'Dosen'}) telah ${
        isUpdate ? 'memperbarui' : 'mengirim'
      } formulir penilaian KP ${payload.autoData.nama} (${nim}) dengan nilai ${payload.score} (${payload.gradeLetter}).`,
      to: `/app/penyelesaian-kp?nim=${encodeURIComponent(nim)}`,
    });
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
