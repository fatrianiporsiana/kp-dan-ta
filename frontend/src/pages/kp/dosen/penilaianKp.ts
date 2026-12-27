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
    return Number(
      (
        clamp(rubric.bimbinganTataTulis) * w.bimbinganTataTulis +
        clamp(rubric.presentasiHasil) * w.presentasiHasil
      ).toFixed(2),
    );
  }

  const w = KP_GRADING_WEIGHTS['2024'][trackType];
  return Number(
    (
      clamp(rubric.komunikasi) * w.komunikasi +
      clamp(rubric.problemSolving) * w.problemSolving +
      clamp(rubric.adaptasi) * w.adaptasi +
      clamp(rubric.berfikirKritis) * w.berfikirKritis +
      clamp(rubric.kerjasamaTim) * w.kerjasamaTim +
      clamp(rubric.kreativitas) * w.kreativitas
    ).toFixed(2),
  );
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
    typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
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

  const penyerahanText = detail.gradedAt ? formattedDate : 'di isi otomatis';
  const kaprodiName = detail.kaprodiName || 'He Tian, S.Kom., M.Kom.';
  const pembimbingName = detail.gradedBy || detail.autoData.pembimbingKampus;

  let rowsHtml = '';
  let rowSpan = 0;
  let formulaLabel = '';

  if (detail.curriculum === '2019') {
    const w = KP_GRADING_WEIGHTS['2019'][trackType];
    rowSpan = 3;
    formulaLabel = '(60% Komponen a + 40% Komponen b)';
    rowsHtml = `
      <tr>
        <td class="bg-soft" rowspan="${rowSpan}" style="width:34%; vertical-align:top;">
          <div style="text-align:center; font-size:11.5px;">NILAI KERJA PRAKTEK<br>(dalam angka)</div>
          <br>:<br><br>${esc(formulaLabel)}<br>:
        </td>
        <td>A. Bimbingan &amp; Tata Tulis (${pct(w.bimbinganTataTulis)})</td>
        <td class="num">${esc(detail.rubric.bimbinganTataTulis ?? '-')}</td>
      </tr>
      <tr>
        <td>B. Presentasi Hasil KP (${pct(w.presentasiHasil)})</td>
        <td class="num">${esc(detail.rubric.presentasiHasil ?? '-')}</td>
      </tr>
      <tr>
        <td class="bg-soft"><b>60% Komponen A + 40% Komponen B</b></td>
        <td class="num">${esc(detail.score)}</td>
      </tr>
    `;
  } else {
    const w = KP_GRADING_WEIGHTS['2024'][trackType];
    rowSpan = 7;
    formulaLabel = '(Rata-rata 6 Komponen)';
    rowsHtml = `
      <tr>
        <td class="bg-soft" rowspan="${rowSpan}" style="width:34%; vertical-align:top;">
          <div style="text-align:center; font-size:11.5px;">NILAI KERJA PRAKTEK<br>(dalam angka)</div>
          <br>:<br><br>${esc(formulaLabel)}<br>:
        </td>
        <td>A. Komunikasi (${pct(w.komunikasi)})</td>
        <td class="num">${esc(detail.rubric.komunikasi ?? '-')}</td>
      </tr>
      <tr>
        <td>B. Problem Solving (${pct(w.problemSolving)})</td>
        <td class="num">${esc(detail.rubric.problemSolving ?? '-')}</td>
      </tr>
      <tr>
        <td>C. Adaptasi (${pct(w.adaptasi)})</td>
        <td class="num">${esc(detail.rubric.adaptasi ?? '-')}</td>
      </tr>
      <tr>
        <td>D. Berfikir Kritis (${pct(w.berfikirKritis)})</td>
        <td class="num">${esc(detail.rubric.berfikirKritis ?? '-')}</td>
      </tr>
      <tr>
        <td>E. Kerjasama Tim (${pct(w.kerjasamaTim)})</td>
        <td class="num">${esc(detail.rubric.kerjasamaTim ?? '-')}</td>
      </tr>
      <tr>
        <td>F. Kreativitas (${pct(w.kreativitas)})</td>
        <td class="num">${esc(detail.rubric.kreativitas ?? '-')}</td>
      </tr>
      <tr>
        <td class="bg-soft"><b>Nilai Akhir Kerja Praktek</b></td>
        <td class="num">${esc(detail.score)}</td>
      </tr>
    `;
  }

  const sigImgHtml = detail.dosenSignatureDataUri
    ? `<img src="${esc(detail.dosenSignatureDataUri)}" alt="Tanda Tangan Dosen" style="max-height:46px;max-width:140px;display:block;margin:2px 0;" />`
    : `<div class="sign-space"></div>`;
  const kaprodiSigHtml = detail.kaprodiSignatureDataUri
    ? `<img src="${esc(detail.kaprodiSignatureDataUri)}" alt="Tanda Tangan Kaprodi" style="max-height:46px;max-width:140px;display:block;margin:2px 0;" />`
    : `<div class="kaprodi-space"></div>`;
  const batasWaktuText = detail.batasWaktuBimbingan
    ? new Date(detail.batasWaktuBimbingan).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : 'Di isi otomatis';

  const printScript = autoPrint
    ? `<script>window.onload = function(){ setTimeout(function(){ window.print(); }, 150); };</script>`
    : '';

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  ${baseTag}
  <title>Formulir Nilai Laporan Kerja Praktek - ${esc(detail.autoData.nim)}</title>
  <style>
    @page { size: A4 portrait; margin: 16mm 18mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, sans-serif; margin: 20px; color: #111; font-size: 11px; line-height: 1.4; }
    h1 { font-size: 15px; text-align: center; margin: 0 0 12px 0; color: #002060; letter-spacing: 0.3px; }
    table { width: 100%; border-collapse: collapse; }
    .info td { border: 1px solid #111; padding: 5px 8px; vertical-align: middle; }
    .info td.label { width: 28%; }
    .info td.sublabel { width: 14%; }
    .kaprodi-wrap { margin-top: 12px; width: 48%; }
    .kaprodi-space { height: 48px; }
    .diisi-note { text-align: right; color: #1f4e79; font-size: 10px; margin: 8px 0 3px 0; }
    .nilai td, .nilai th { border: 1px solid #111; padding: 5px 7px; vertical-align: middle; }
    .bg-soft { background: #e8f1fa; }
    td.num { text-align: center; font-weight: bold; width: 18%; }
    .te-table td, .skala td, .skala th { border: 1px solid #111; padding: 2px 5px; font-size: 9.5px; }
    .te-table td.kode { width: 22px; text-align: center; font-weight: bold; }
    .skala td, .skala th { text-align: center; }
    .sign-wrap { margin-top: 14px; display: flex; justify-content: flex-end; }
    .sign-box { width: 42%; text-align: left; }
    .sign-space { height: 48px; }
    .footer-note { margin-top: 16px; font-size: 9.5px; color: #1f4e79; }
  </style>
</head>
<body>
  <h1>FORMULIR NILAI LAPORAN KERJA PRAKTEK</h1>
  <table class="info">
    <tr><td class="label" colspan="2">Nama Mahasiswa / NIM</td><td>${esc(detail.autoData.nama)}/${esc(detail.autoData.nim)}</td></tr>
    <tr><td class="label" colspan="2">Alamat Mahasiswa</td><td>${esc(detail.autoData.alamat)}<br><b>Telp.</b> ${esc(detail.autoData.telp)}<br><b>e-mail:</b> ${esc(detail.autoData.email)}</td></tr>
    <tr><td class="label" colspan="2">Topik / Judul KP</td><td><i>${esc(detail.autoData.topik)}</i></td></tr>
    <tr><td class="label" colspan="2">Tempat KP</td><td>${esc(detail.autoData.instansi)}</td></tr>
    <tr><td class="label" rowspan="2">Pembimbing</td><td class="sublabel">Kampus</td><td>${esc(detail.autoData.pembimbingKampus)}</td></tr>
    <tr><td class="sublabel">Lapangan</td><td>${esc(detail.autoData.pembimbingLapangan)}</td></tr>
    <tr><td class="label" colspan="2">Batas Waktu Bimbingan</td><td>${esc(batasWaktuText)}</td></tr>
  </table>
  <div class="kaprodi-wrap">
    <p style="margin:0;">Bandung, ${esc(formattedDate)}</p>
    <p style="margin:2px 0 0 0;">Ka. Prodi. Informatika,</p>
    ${kaprodiSigHtml}
    <p style="margin:0; text-decoration:underline;">${esc(kaprodiName)}</p>
  </div>
  <div class="diisi-note">Diisi oleh pembimbing kampus</div>
  <table class="nilai">
    ${rowsHtml}
    <tr>
      <td class="bg-soft" style="vertical-align:top;">
        <div style="text-align:center; font-size:11.5px; margin-bottom:6px;">NILAI KERJA PRAKTEK<br><span style="font-size:10px;">(dalam huruf)</span></div>
        <table class="te-table">
          <tr><td class="kode">T</td><td>jika pelaksanaan KP <u>belum selesai</u> &amp; batas waktu bimbingan telah terlampaui.</td></tr>
          <tr><td class="kode">E</td><td>Jika proses bimbingan <u>tdk terjadi</u> selama batas waktu bimbingan.</td></tr>
        </table>
      </td>
      <td colspan="2" style="vertical-align:top;">
        <table style="width:100%; border-collapse:collapse;">
          <tr>
            <td style="border:none; padding:0; width:64%;">
              <table class="skala">
                <tr><th style="background:#f5f5f5;">NILAI ANGKA</th><th style="background:#f5f5f5;">NILAI HURUF</th></tr>
                <tr><td>85–100</td><td><b>A</b></td></tr>
                <tr><td>80–84,99</td><td><b>A-</b></td></tr>
                <tr><td>75–79,99</td><td><b>B+</b></td></tr>
                <tr><td>70–74,99</td><td><b>B</b></td></tr>
                <tr><td>60–69,99</td><td><b>C+</b></td></tr>
                <tr><td>55–59,99</td><td><b>C</b></td></tr>
              </table>
            </td>
            <td style="border:none; text-align:center; vertical-align:middle; font-size:22px; font-weight:bold;">${esc(detail.gradeLetter)}</td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td>Tgl. Penyerahan Laporan</td>
      <td colspan="2">${esc(penyerahanText)}</td>
    </tr>
    ${detail.note ? `<tr><td colspan="3"><b>Catatan:</b> ${esc(detail.note)}</td></tr>` : ''}
  </table>
  <div class="sign-wrap">
    <div class="sign-box">
      <p style="margin:0;">Bandung, ${esc(formattedDate)}</p>
      <p style="margin:10px 0 0 0;">Menyetujui,</p>
      <p style="margin:2px 0 0 0;">Pembimbing Kampus,</p>
      ${sigImgHtml}
      <p style="margin:0; text-decoration:underline;">${esc(pembimbingName)}</p>
    </div>
  </div>
  <p class="footer-note">Formulir ini (yang telah diisi oleh pembimbing) diserahkan kembali ke jurusan setelah pelaksanaan KP <u>dinyatakan selesai</u> atau jika sudah melewati batas waktu bimbingan. (${esc(trackLabel)})</p>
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