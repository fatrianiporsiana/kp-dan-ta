import type { StudentKP } from '../mahasiswa/api';

export type KpCurriculum = '2019' | '2024';
export type KpTrackType = 'NON_REKOGNISI' | 'REKOGNISI';

export interface KpRubricScores {
  bimbinganTataTulis?: number;
  presentasiHasil?: number;
  komunikasi?: number;
  problemSolving?: number;
  adaptasi?: number;
  berfikirKritis?: number;
  kerjasamaTim?: number;
  kreativitas?: number;
}

export interface StoredKpGradePayload {
  curriculum: KpCurriculum;
  trackType: KpTrackType;
  jalurKp: string;
  score: number;
  gradeLetter: string;
  rubric: KpRubricScores;
  note?: string;
  gradedBy?: string;
  gradedAt?: string;
  kaprodiName?: string;
  formNilaiStatus?: 'DRAFT_DOSEN' | 'MENUNGGU_TTD_KAPRODI' | 'TERKIRIM_STAF';
  batasWaktuBimbingan?: string | null;
  dosenSignatureDataUri?: string | null;
  kaprodiSignatureDataUri?: string | null;
  autoData: {
    nama: string;
    nim: string;
    alamat: string;
    telp: string;
    email: string;
    topik: string;
    instansi: string;
    pembimbingKampus: string;
    pembimbingLapangan: string;
  };
}

export const KP_GRADING_WEIGHTS = {
  '2019': {
    NON_REKOGNISI: {
      bimbinganTataTulis: 0.6,
      presentasiHasil: 0.4,
    },
    REKOGNISI: {
      bimbinganTataTulis: 0.6,
      presentasiHasil: 0.4,
    },
  },
  '2024': {
    NON_REKOGNISI: {
      komunikasi: 1 / 6,
      problemSolving: 1 / 6,
      adaptasi: 1 / 6,
      berfikirKritis: 1 / 6,
      kerjasamaTim: 1 / 6,
      kreativitas: 1 / 6,
    },
    REKOGNISI: {
      komunikasi: 1 / 6,
      problemSolving: 1 / 6,
      adaptasi: 1 / 6,
      berfikirKritis: 1 / 6,
      kerjasamaTim: 1 / 6,
      kreativitas: 1 / 6,
    },
  },
} as const;

export const GRADE_STORAGE_KEY = 'kp_grade_details';

export function resolveKpTrackType(
  student: Pick<StudentKP, 'regData'>,
): KpTrackType {
  const combined = [
    student.regData?.jalurKp,
    student.regData?.jalur,
    student.regData?.jenisKp,
    student.regData?.program,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  return combined.includes('rekognisi') || combined.includes('pengakuan')
    ? 'REKOGNISI'
    : 'NON_REKOGNISI';
}

export function resolveKpTrackLabel(trackType: KpTrackType): string {
  return trackType === 'REKOGNISI' ? 'Magang Rekognisi' : 'Magang (Non-Rekognisi)';
}

export function computeWeightedKpScore(
  curriculum: KpCurriculum,
  trackType: KpTrackType,
  rubric: KpRubricScores,
): number {
  const clamp = (val?: number) => Math.min(100, Math.max(0, Number(val) || 0));

  if (curriculum === '2019') {
    const w = KP_GRADING_WEIGHTS['2019'][trackType];
    return Number(
      (
        clamp(rubric.bimbinganTataTulis) * w.bimbinganTataTulis +
        clamp(rubric.presentasiHasil) * w.presentasiHasil
      ).toFixed(2),
    );
  }

  const sum2024 =
    clamp(rubric.komunikasi) +
    clamp(rubric.problemSolving) +
    clamp(rubric.adaptasi) +
    clamp(rubric.berfikirKritis) +
    clamp(rubric.kerjasamaTim) +
    clamp(rubric.kreativitas);

  return Number((sum2024 / 6).toFixed(2));
}

export function computeGradeLetter(score: number): string {
  if (score >= 85) return 'A';
  if (score >= 80) return 'A-';
  if (score >= 75) return 'B+';
  if (score >= 70) return 'B';
  if (score >= 60) return 'C+';
  if (score >= 55) return 'C';
  return 'E';
}

export function buildAutoStudentData(student: StudentKP) {
  const reg = student.regData || {};
  return {
    nama: student.name || reg.nama || '-',
    nim: student.nim,
    alamat: reg.alamat || '-',
    telp: student.phone || reg.telp || '-',
    email: student.email || reg.email || '-',
    topik: reg.judul || student.field || '-',
    instansi: student.company || reg.company || '-',
    pembimbingKampus: student.assignedDosen || reg.dosen || '-',
    pembimbingLapangan: student.fieldSupervisor || reg.fieldSupervisor || '-',
  };
}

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

function readGradeMap(): Record<string, StoredKpGradePayload> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(GRADE_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, StoredKpGradePayload>;
  } catch {
    return {};
  }
}

function writeGradeMap(map: Record<string, StoredKpGradePayload>): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    throw new Error('Penyimpanan browser (localStorage) tidak tersedia.');
  }
  try {
    window.localStorage.setItem(GRADE_STORAGE_KEY, JSON.stringify(map));
  } catch (err) {
    if (isQuotaExceededError(err)) {
      throw new Error('Penyimpanan browser penuh (kuota localStorage terlampaui).');
    }
    throw new Error(
      err instanceof Error && err.message
        ? `Gagal menyimpan data nilai: ${err.message}`
        : 'Gagal menyimpan data nilai.',
    );
  }
}

export function saveDetailedKpGrade(nim: string, payload: StoredKpGradePayload): void {
  const map = readGradeMap();
  map[nim] = payload;
  writeGradeMap(map);
}

export function deleteDetailedKpGrade(nim: string): void {
  const map = readGradeMap();
  if (!(nim in map)) return;
  delete map[nim];
  writeGradeMap(map);
}

export function getDetailedKpGrade(nim: string): StoredKpGradePayload | null {
  return readGradeMap()[nim] || null;
}

export function resolveKpGradeDocument(student: StudentKP): StoredKpGradePayload | null {
  const isCompletionApproved =
    student.c1Status === 'APPROVED' &&
    (student.c2Status === 'APPROVED' ||
      student.c2Status === 'COMPLETED' ||
      student.regStatus === 'COMPLETED');
  const hasFinalGrade =
    Boolean(student.grade) && (!student.grade?.status || student.grade.status === 'FINAL');

  if (!isCompletionApproved || !hasFinalGrade || !student.grade) return null;
  if (student.grade.score === undefined && !student.grade.gradeLetter) return null;

  const trackType = student.grade.trackType || resolveKpTrackType(student);
  const numericScore = Number(student.grade.score) || 0;
  return {
    curriculum: student.grade.curriculum || '2024',
    trackType,
    jalurKp: student.grade.jalurKp || resolveKpTrackLabel(trackType),
    score: numericScore,
    gradeLetter: student.grade.gradeLetter || computeGradeLetter(numericScore),
    rubric: {},
    note: student.grade.note,
    gradedBy: student.grade.gradedBy || student.assignedDosen || '-',
    autoData: buildAutoStudentData(student),
  };
}
