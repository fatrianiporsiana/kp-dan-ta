import type { StudentKP } from '../mahasiswa/api';

export type KpCurriculum = '2019' | '2024';
export type KpTrackType = 'NON_REKOGNISI' | 'REKOGNISI';

export interface KpRubricScores {
  // Kurikulum 2019
  bimbinganTataTulis?: number;
  presentasiHasil?: number;
  // Kurikulum 2024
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
      bimbinganTataTulis: 0.4,
      presentasiHasil: 0.6,
    },
  },
  '2024': {
    NON_REKOGNISI: {
      komunikasi: 0.15,
      problemSolving: 0.2,
      adaptasi: 0.15,
      berfikirKritis: 0.2,
      kerjasamaTim: 0.15,
      kreativitas: 0.15,
    },
    REKOGNISI: {
      komunikasi: 0.15,
      problemSolving: 0.25,
      adaptasi: 0.2,
      berfikirKritis: 0.15,
      kerjasamaTim: 0.15,
      kreativitas: 0.1,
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
    const total =
      clamp(rubric.bimbinganTataTulis) * w.bimbinganTataTulis +
      clamp(rubric.presentasiHasil) * w.presentasiHasil;
    return Number(total.toFixed(2));
  }

  const w = KP_GRADING_WEIGHTS['2024'][trackType];
  const total =
    clamp(rubric.komunikasi) * w.komunikasi +
    clamp(rubric.problemSolving) * w.problemSolving +
    clamp(rubric.adaptasi) * w.adaptasi +
    clamp(rubric.berfikirKritis) * w.berfikirKritis +
    clamp(rubric.kerjasamaTim) * w.kerjasamaTim +
    clamp(rubric.kreativitas) * w.kreativitas;
  return Number(total.toFixed(2));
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
      throw new Error(
        'Penyimpanan browser penuh (kuota localStorage terlampaui). Nilai tidak dapat disimpan.',
      );
    }
    throw new Error(
      err instanceof Error && err.message
        ? `Gagal menyimpan data nilai ke localStorage: ${err.message}`
        : 'Gagal menyimpan data nilai ke localStorage.',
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
  const map = readGradeMap();
  return map[nim] || null;
}

export function resolveKpGradeDocument(student: StudentKP): StoredKpGradePayload | null {
  const isCompletionApproved =
    student.c1Status === 'APPROVED' &&
    (student.c2Status === 'APPROVED' ||
      student.c2Status === 'COMPLETED' ||
      student.regStatus === 'COMPLETED');
  const hasFinalGrade =
    Boolean(student.grade) &&
    (!student.grade?.status || student.grade.status === 'FINAL');

  if (!isCompletionApproved || !hasFinalGrade || !student.grade) {
    return null;
  }

  if (
    student.grade.score === undefined &&
    !student.grade.gradeLetter
  ) {
    return null;
  }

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

export function buildPenilaianDocumentHtml(
  detail: StoredKpGradePayload,
  autoPrint = false,
): string {
  const esc = (v: unknown = '') =>
    String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : '';
  const baseTag = origin ? `<base href="${esc(origin)}/"/>` : '';

  const trackType: KpTrackType = detail.trackType || 'NON_REKOGNISI';
  const trackLabel = detail.jalurKp || resolveKpTrackLabel(trackType);
  const pct = (val: number) => `${Math.round(val * 100)}%`;

  const formattedDate = detail.gradedAt
    ? new Date(detail.gradedAt).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });

  let rowsHtml = '';
  if (detail.curriculum === '2019') {
    const w = KP_GRADING_WEIGHTS['2019'][trackType];
    rowsHtml = `
      <tr>
        <th>1. Bimbingan &amp; Tata Tulis (${pct(w.bimbinganTataTulis)})</th>
        <td class="num">${esc(detail.rubric.bimbinganTataTulis ?? '-')}</td>
      </tr>
      <tr>
        <th>2. Presentasi Hasil KP (${pct(w.presentasiHasil)})</th>
        <td class="num">${esc(detail.rubric.presentasiHasil ?? '-')}</td>
      </tr>
    `;
  } else {
    const w = KP_GRADING_WEIGHTS['2024'][trackType];
    rowsHtml = `
      <tr><th>1. Komunikasi (${pct(w.komunikasi)})</th><td class="num">${esc(detail.rubric.komunikasi ?? '-')}</td></tr>
      <tr><th>2. Problem Solving (${pct(w.problemSolving)})</th><td class="num">${esc(detail.rubric.problemSolving ?? '-')}</td></tr>
      <tr><th>3. Adaptasi (${pct(w.adaptasi)})</th><td class="num">${esc(detail.rubric.adaptasi ?? '-')}</td></tr>
      <tr><th>4. Berfikir Kritis (${pct(w.berfikirKritis)})</th><td class="num">${esc(detail.rubric.berfikirKritis ?? '-')}</td></tr>
      <tr><th>5. Kerjasama Tim (${pct(w.kerjasamaTim)})</th><td class="num">${esc(detail.rubric.kerjasamaTim ?? '-')}</td></tr>
      <tr><th>6. Kreativitas (${pct(w.kreativitas)})</th><td class="num">${esc(detail.rubric.kreativitas ?? '-')}</td></tr>
    `;
  }

  const printScript = autoPrint
    ? `<script>window.onload = function(){ setTimeout(function(){ window.print(); }, 150); };</script>`
    : '';

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  ${baseTag}
  <title>Formulir Penilaian KP - ${esc(detail.autoData.nim)}</title>
  <style>
    @page { size: A4 portrait; margin: 18mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, sans-serif; margin: 24px; color: #0f172a; font-size: 12px; line-height: 1.45; }
    .header { display: flex; align-items: center; gap: 14px; border-bottom: 2px solid #1d399c; padding-bottom: 10px; margin-bottom: 16px; }
    .header img { height: 50px; width: auto; object-fit: contain; }
    .header-text h1 { font-size: 15px; margin: 0 0 2px 0; color: #1d399c; text-transform: uppercase; }
    .header-text p { font-size: 11px; color: #475569; margin: 0; }
    .section-title { font-size: 12px; font-weight: bold; color: #1d399c; margin: 14px 0 6px 0; text-transform: uppercase; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 10px; text-align: left; vertical-align: top; }
    th { width: 250px; background: #f8fafc; color: #1e293b; font-weight: 600; }
    td.num { font-weight: bold; width: 110px; }
    .nilai-box { padding: 12px 14px; border: 1.5px solid #1d399c; border-radius: 6px; background: #eff6ff; font-weight: bold; color: #1d399c; display: flex; justify-content: space-between; align-items: center; margin-top: 10px; }
    .note-box { margin-top: 10px; padding: 9px 12px; border: 1px solid #e2e8f0; border-radius: 6px; background: #f8fafc; }
    .sign-wrap { margin-top: 28px; display: flex; justify-content: flex-end; }
    .sign-box { width: 240px; text-align: left; }
    .sign-space { height: 54px; }
  </style>
</head>
<body>
  <div class="header">
    <img src="/images/logo.png" alt="Universitas Widyatama" onerror="this.style.display='none'" />
    <div class="header-text">
      <h1>Formulir Penilaian Kerja Praktek (Kurikulum ${esc(detail.curriculum)})</h1>
      <p>Program Studi Teknik Informatika — Fakultas Teknik Universitas Widyatama</p>
    </div>
  </div>

  <div class="section-title">A. Identitas Mahasiswa &amp; Kerja Praktek</div>
  <table>
    <tr><th>Nama / NIM</th><td>${esc(detail.autoData.nama)} / ${esc(detail.autoData.nim)}</td></tr>
    <tr><th>Jalur KP</th><td>${esc(trackLabel)}</td></tr>
    <tr><th>Topik / Judul KP</th><td>${esc(detail.autoData.topik)}</td></tr>
    <tr><th>Instansi / Perusahaan</th><td>${esc(detail.autoData.instansi)}</td></tr>
    <tr><th>Pembimbing Kampus</th><td>${esc(detail.autoData.pembimbingKampus)}</td></tr>
    <tr><th>Pembimbing Lapangan</th><td>${esc(detail.autoData.pembimbingLapangan)}</td></tr>
  </table>

  <div class="section-title">B. Komponen Penilaian</div>
  <table>
    <tr><th>Komponen &amp; Bobot</th><th>Nilai (0–100)</th></tr>
    ${rowsHtml}
  </table>

  <div class="nilai-box">
    <span>NILAI AKHIR KERJA PRAKTEK</span>
    <span>Nilai Angka: ${esc(detail.score)} &nbsp;|&nbsp; Nilai Huruf: ${esc(detail.gradeLetter)}</span>
  </div>

  ${detail.note ? `<div class="note-box"><b>Catatan Dosen Pembimbing:</b> ${esc(detail.note)}</div>` : ''}

  <div class="sign-wrap">
    <div class="sign-box">
      <p style="margin:0;">Bandung, ${esc(formattedDate)}</p>
      <p style="margin:2px 0 0 0;">Dosen Pembimbing KP,</p>
      <div class="sign-space"></div>
      <p style="margin:0; font-weight:bold; text-decoration:underline;">${esc(detail.gradedBy || detail.autoData.pembimbingKampus)}</p>
    </div>
  </div>

  ${printScript}
</body>
</html>`;
}

export function downloadPenilaianPdf(detail: StoredKpGradePayload): void {
  const html = buildPenilaianDocumentHtml(detail, true);
  const win = window.open('', '_blank', 'width=860,height=760');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  }
}
