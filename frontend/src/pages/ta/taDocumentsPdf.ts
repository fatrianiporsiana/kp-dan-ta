export type TaTrack = 'SKRIPSI' | 'JURNAL';
export type TaRegular = 'A' | 'B';

export interface TaFormDocData {
  track: TaTrack;
  regular: TaRegular;
  nama: string;
  ttl: string;
  npm: string;
  semester: string;
  alamat: string;
  telp: string;
  email: string;
  judul: string;
  usulan1: string;
  usulan2: string;
  pembimbingUtama?: string;
  coPembimbing?: string;
  tanggalPersetujuan?: string;
  ketuaProdiNama?: string;
  tanggalPengajuan: string;
}

export interface TaBimbinganEntry {
  tanggal?: string;
  aktivitas?: string;
  status?: string;
}

export interface TaKartuBimbinganData {
  nim: string;
  nama: string;
  alamat: string;
  telp: string;
  email: string;
  topik: string;
  pembimbingUtama?: string;
  coPembimbing?: string;
  nid?: string;
  batasWaktuDisplay?: string;
  entries?: TaBimbinganEntry[];
}

export interface TaGradeDocData {
  nim: string;
  nama: string;
  judul: string;
  track: TaTrack;
  pembimbingUtama?: string;
  coPembimbing?: string;
  penguji1?: string;
  penguji2?: string;
  score: number;
  gradeLetter: string;
  decision?: 'LULUS_TANPA_REVISI' | 'LULUS_DENGAN_REVISI' | 'TIDAK_LULUS';
  note?: string;
  gradedBy?: string;
  gradedAt?: string;
}

const LOGO_UTAMA_PATH = '/images/logowidit.png';
const LOGO_UTAMA_FALLBACK_PATH = '/images/logowidit.jpg';
const LOGO_KARTU_PATH = '/images/logowidit.jpg';
const PAGE_W = 595.44;
const PAGE_H = 841.68;

const esc = (v: unknown = ''): string =>
  String(v ?? '').replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!),
  );

const escBr = (v: unknown = ''): string => esc(v).replace(/\r?\n/g, '<br/>');

function resolveAssetOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return '';
}

function fitFont(
  text: string,
  maxWidth: number,
  base: number,
  charFactor = 0.52,
  min = 7.0,
): number {
  const len = (text || '').length;
  if (!len) return base;
  const est = len * base * charFactor;
  if (est <= maxWidth) return base;
  return Math.max(min, Math.floor((base * maxWidth / est) * 10) / 10);
}

function buildA4HtmlDocument(
  title: string,
  extraCss: string,
  bodyHtml: string,
  autoPrint = false,
  orientation: 'portrait' | 'landscape' = 'portrait',
): string {
  const origin = resolveAssetOrigin();
  const baseTag = origin ? `<base href="${esc(origin)}/"/>` : '';
  const pageSizeCss =
    orientation === 'landscape'
      ? `@page { size: A4 landscape; margin: 0; }
  .page { position: relative; width: ${PAGE_H}pt; min-height: ${PAGE_W}pt; margin: 0 auto; overflow: hidden; background: #fff; page-break-after: always; }`
      : `@page { size: A4 portrait; margin: 0; }
  .page { position: relative; width: ${PAGE_W}pt; height: ${PAGE_H}pt; margin: 0 auto; overflow: hidden; background: #fff; page-break-after: always; }`;
  const printScript = autoPrint
    ? `<script>
        window.onload = function () {
          const imgs = Array.from(document.images);
          Promise.all(
            imgs.map((img) =>
              img.complete
                ? Promise.resolve()
                : new Promise((res) => {
                    img.onload = res;
                    img.onerror = res;
                  }),
            ),
          ).then(() => setTimeout(() => window.print(), 120));
        };
      </script>`
    : '';

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8"/>
${baseTag}
<title>${esc(title)}</title>
<style>
  ${pageSizeCss}
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .page:last-child { page-break-after: auto; }
  .abs { position: absolute; }
  @media screen {
    body { background: #e5e7eb; padding: 14px 0; }
    .page { box-shadow: 0 2px 12px rgba(0,0,0,.18); margin-bottom: 14px; }
  }
  ${extraCss}
</style>
</head>
<body>
${bodyHtml}
${printScript}
</body>
</html>`;
}

function openA4PdfWindow(title: string, html: string): boolean {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const win = window.open(blobUrl, '_blank', 'width=940,height=820');
  if (!win) {
    URL.revokeObjectURL(blobUrl);
    return false;
  }
  setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
  try {
    win.document.title = title;
  } catch {
    // Abaikan jika cross-context
  }
  return true;
}

export function getTaFormHeading(track: TaTrack): {
  title: string;
  code: string;
  subject: string;
} {
  if (track === 'JURNAL') {
    return {
      title: 'Permohonan Izin Bimbingan Jurnal',
      code: 'Form Jurnal Mandiri',
      subject: 'Permohonan Izin Bimbingan Jurnal',
    };
  }
  return {
    title: 'Permohonan Izin Bimbingan Tugas Akhir (TA) Dan Penyusunan Tugas Akhir',
    code: 'Form TA Skripsi',
    subject: 'Permohonan Izin Bimbingan Tugas Akhir (TA) Dan Penyusunan Tugas Akhir',
  };
}

/* ==========================================================================
 *  1) FORM TA SKRIPSI & FORM JURNAL MANDIRI (Locked A4: 210mm x 297mm)
 * ========================================================================== */
export function buildTaFormDocumentHtml(
  doc: TaFormDocData,
  autoPrint = false,
): string {
  const heading = getTaFormHeading(doc.track);
  const isJurnal = doc.track === 'JURNAL';

  const normalizeOptionalField = (v?: string): string => {
    const trimmed = v?.trim() || '';
    if (!trimmed || trimmed === '-' || trimmed === '—') return '';
    return trimmed;
  };

  const pembimbingUtamaText = normalizeOptionalField(doc.pembimbingUtama);
  const coPembimbingText = normalizeOptionalField(doc.coPembimbing);
  const tanggalPersetujuanText = doc.tanggalPersetujuan?.trim() || '';
  const ketuaProdiText = doc.ketuaProdiNama?.trim() || '';

  const ttlClean = (doc.ttl || '').replace(/Invalid Date/gi, '').trim();
  const ttlParts = ttlClean.split(',').map((s) => s.trim()).filter(Boolean);
  const tglLahirText = ttlParts.length > 1 ? ttlParts.slice(1).join(', ') : ttlClean || '12 Mei 2003';
  const ttlFullText = ttlClean && ttlClean !== '-' ? ttlClean : 'Bandung, 12 Mei 2003';

  const origin = resolveAssetOrigin();
  const logoPrimary = origin ? `${origin}${LOGO_UTAMA_PATH}` : LOGO_UTAMA_PATH;
  const logoFallback = origin ? `${origin}${LOGO_UTAMA_FALLBACK_PATH}` : LOGO_UTAMA_FALLBACK_PATH;

  const css = `
    @page { size: A4 portrait; margin: 12mm 15mm; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #fff;
      font-family: 'Times New Roman', Times, serif;
      font-size: 9.8pt;
      line-height: ${isJurnal ? '1.34' : '1.3'};
      color: #111827;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .ta-sheet {
      width: 210mm;
      min-height: 297mm;
      max-height: 297mm;
      padding: 12mm 15mm;
      margin: 0 auto;
      background: #fff;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    @media print {
      body { background: #fff; padding: 0; }
      .ta-sheet {
        width: 100%;
        min-height: auto;
        max-height: none;
        padding: 0;
        margin: 0;
        box-shadow: none !important;
      }
    }
    @media screen {
      body { background: #e5e7eb; padding: 14px 0; }
      .ta-sheet { box-shadow: 0 2px 12px rgba(0,0,0,.18); }
    }
    .logo-center {
      text-align: center;
      margin-bottom: 6pt;
    }
    .logo-center img {
      display: block;
      margin: 0 auto;
      width: 48pt;
      height: auto;
      max-height: 48pt;
      object-fit: contain;
    }
    .meta-table { width: 100%; border-collapse: collapse; margin-bottom: 6pt; font-size: 9.8pt; }
    .meta-table td { vertical-align: top; padding: 1pt 2pt; }
    .meta-table td.lbl { width: 118pt; }
    .meta-table td.sep { width: 10pt; text-align: center; }
    .to-block { margin: 3pt 0 6pt; font-size: 9.8pt; line-height: 1.32; }
    .intro-line { margin: 2pt 0; font-size: 9.8pt; }
    .info-table { width: 100%; border-collapse: collapse; margin: 3pt 0 5pt; font-size: 9.8pt; }
    .info-table td { vertical-align: bottom; padding: ${isJurnal ? '2.5pt 2pt' : '2pt 2pt'}; }
    .info-table td.lbl { width: 126pt; padding-left: 18pt; white-space: nowrap; }
    .info-table td.sep { width: 10pt; text-align: center; }
    .fill-line {
      display: inline-block;
      width: 100%;
      border-bottom: 0.75pt solid #111827;
      min-height: 13pt;
      padding: 0 3pt 1pt;
    }
    .split-row {
      display: flex;
      align-items: flex-end;
      gap: 4pt;
      width: 100%;
    }
    .split-row .seg {
      flex: 1;
      border-bottom: 0.75pt solid #111827;
      min-height: 13pt;
      padding: 0 3pt 1pt;
    }
    .split-row .seg-sm {
      width: 38%;
      border-bottom: 0.75pt solid #111827;
      min-height: 13pt;
      padding: 0 3pt 1pt;
    }
    .split-row .slash {
      padding: 0 2pt;
      font-weight: normal;
    }
    .telp-row {
      display: flex;
      align-items: flex-end;
      gap: 6pt;
      width: 100%;
    }
    .telp-row .seg {
      flex: 1;
      border-bottom: 0.75pt solid #111827;
      min-height: 13pt;
      padding: 0 3pt 1pt;
    }
    .topic-wrap {
      margin: 5pt 0 5pt 18pt;
    }
    .topic-line {
      border-bottom: 0.75pt solid #111827;
      padding: 3pt 3pt 2pt;
      margin-top: 2pt;
      min-height: 16pt;
      font-weight: bold;
    }
    .usulan-row {
      display: flex;
      align-items: flex-end;
      gap: 4pt;
      margin-bottom: 2.5pt;
    }
    .usulan-row .num { width: 14pt; }
    .usulan-row .seg {
      flex: 1;
      border-bottom: 0.75pt solid #111827;
      min-height: 13pt;
      padding: 0 3pt 1pt;
    }
    .req-list { margin: 2pt 0 6pt; padding-left: 22pt; font-size: 9.2pt; line-height: 1.3; }
    .req-list li { margin-bottom: 1pt; }
    .sign-pemohon { width: 210pt; text-align: left; font-size: 9.8pt; margin-top: 3pt; }
    .sign-line {
      display: inline-block;
      min-width: 140pt;
      border-bottom: 0.75pt solid #111827;
      padding-bottom: 1pt;
    }
    .sign-space { height: ${isJurnal ? '32pt' : '28pt'}; }
    .dashed-sep {
      border: 0;
      border-top: 1pt dotted #111827;
      margin: ${isJurnal ? '9pt 0 8pt' : '7pt 0 7pt'};
    }
    .approval-box { font-size: 9.8pt; padding-bottom: ${isJurnal ? '6pt' : '2pt'}; }
    .approval-sign-space {
      height: ${isJurnal ? '46pt' : '42pt'};
    }
    .approval-sign-name {
      display: inline-block;
      min-width: 170pt;
      border-bottom: 0.75pt solid #111827;
      min-height: 13pt;
      padding-bottom: 1pt;
      font-weight: bold;
      margin-bottom: 6pt;
    }
    .approval-table { width: 100%; border-collapse: collapse; margin-top: ${isJurnal ? '6pt' : '4pt'}; font-size: 9.8pt; }
    .approval-table td { padding: ${isJurnal ? '3pt 2pt' : '2.5pt 2pt'}; vertical-align: bottom; }
    .approval-table td.lbl { width: 126pt; white-space: nowrap; }
    .approval-table td.sep { width: 10pt; text-align: center; }
    .approval-table td.val { border-bottom: none; text-decoration: none; }
  `;

  const identityRows = isJurnal
    ? `
      <tr>
        <td class="lbl">N a m a</td>
        <td class="sep">:</td>
        <td><span class="fill-line">${esc(doc.nama || '-')}</span></td>
      </tr>
      <tr>
        <td class="lbl">Tempat, Tgl lahir</td>
        <td class="sep">:</td>
        <td><span class="fill-line">${esc(ttlFullText)}</span></td>
      </tr>
      <tr>
        <td class="lbl">N P M / Semester</td>
        <td class="sep">:</td>
        <td>
          <div class="split-row">
            <span class="seg">${esc(doc.npm || '-')}</span>
            <span class="slash">/</span>
            <span class="seg-sm">${esc(doc.semester ? `Semester ${doc.semester}` : '-')}</span>
          </div>
        </td>
      </tr>
      <tr>
        <td class="lbl">Alamat</td>
        <td class="sep">:</td>
        <td><span class="fill-line">${escBr(doc.alamat || '-')}</span></td>
      </tr>
      <tr>
        <td class="lbl"></td>
        <td class="sep"></td>
        <td>
          <div class="telp-row">
            <span>Telp.</span>
            <span class="seg">${esc(doc.telp || '-')}</span>
            <span>Hp.</span>
            <span class="seg">${esc(doc.telp || '-')}</span>
          </div>
        </td>
      </tr>
      <tr>
        <td class="lbl">Email</td>
        <td class="sep">:</td>
        <td><span class="fill-line">${esc(doc.email || '-')}</span></td>
      </tr>
    `
    : `
      <tr>
        <td class="lbl">N a m a / Tgl Lahir</td>
        <td class="sep">:</td>
        <td>
          <div class="split-row">
            <span class="seg">${esc(doc.nama || '-')}</span>
            <span class="slash">/</span>
            <span class="seg-sm">${esc(tglLahirText)}</span>
          </div>
        </td>
      </tr>
      <tr>
        <td class="lbl">N P M / Semester</td>
        <td class="sep">:</td>
        <td>
          <div class="split-row">
            <span class="seg">${esc(doc.npm || '-')}</span>
            <span class="slash">/</span>
            <span class="seg-sm">${esc(doc.semester ? `Semester ${doc.semester}` : '-')}</span>
          </div>
        </td>
      </tr>
      <tr>
        <td class="lbl">Alamat</td>
        <td class="sep">:</td>
        <td><span class="fill-line">${escBr(doc.alamat || '-')}</span></td>
      </tr>
      <tr>
        <td class="lbl"></td>
        <td class="sep"></td>
        <td>
          <div class="telp-row">
            <span>Telp.</span>
            <span class="seg">${esc(doc.telp || '-')}</span>
            <span>Hp.</span>
            <span class="seg">${esc(doc.telp || '-')}</span>
          </div>
        </td>
      </tr>
      <tr>
        <td class="lbl">Email</td>
        <td class="sep">:</td>
        <td><span class="fill-line">${esc(doc.email || '-')}</span></td>
      </tr>
    `;

  const baseTag = origin ? `<base href="${esc(origin)}/"/>` : '';
  const printScript = autoPrint
    ? `<script>
        window.onload = function () {
          const imgs = Array.from(document.images);
          Promise.all(
            imgs.map((img) => {
              const ready = img.complete
                ? Promise.resolve()
                : new Promise((res) => {
                    img.onload = res;
                    img.onerror = res;
                  });
              return ready.then(() =>
                typeof img.decode === 'function' ? img.decode().catch(() => undefined) : undefined,
              );
            }),
          ).then(() => setTimeout(() => window.print(), 140));
        };
      </script>`
    : '';

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8"/>
${baseTag}
<title>${esc(`${heading.code} - ${doc.npm}`)}</title>
<style>${css}</style>
</head>
<body>
  <div class="ta-sheet">
    <div>
      <div class="logo-center">
        <img src="${esc(logoPrimary)}" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='${esc(logoFallback)}';}" alt="Logo Universitas Widyatama" />
      </div>

      <table class="meta-table">
        <tr>
          <td class="lbl">Perihal</td>
          <td class="sep">:</td>
          <td>${
            isJurnal
              ? 'Permohonan Izin Bimbingan Jurnal'
              : 'Permohonan Izin Bimbingan Tugas Akhir (TA)<br/>Dan Penyusunan Tugas Akhir'
          }</td>
        </tr>
      </table>

      <div class="to-block">
        Kepada Yth.<br/>
        Ketua Program Studi Teknik Informatika<br/>
        di Tempat
      </div>

      <p class="intro-line">Dengan hormat,</p>
      <p class="intro-line">Yang bertandatangan di bawah ini :</p>

      <table class="info-table">
        ${identityRows}
      </table>

      <div class="topic-wrap">
        <p style="margin:0;">
          ${
            isJurnal
              ? 'Dengan ini mengajukan permohonan izin Jurnal, dengan topik :'
              : 'Dengan ini mengajukan permohonan izin TA dan menyusun tugas Akhir, dengan topik :'
          }
        </p>
        <div class="topic-line">${escBr(doc.judul || '-')}</div>
      </div>

      <table class="info-table" style="margin-top:4pt;">
        <tr>
          <td class="lbl" style="vertical-align:top;padding-top:3pt;">Usulan Pembimbing</td>
          <td class="sep" style="vertical-align:top;padding-top:3pt;">:</td>
          <td>
            <div class="usulan-row"><span class="num">1.</span><span class="seg">${esc(doc.usulan1 || '-')}</span></div>
            <div class="usulan-row"><span class="num">2.</span><span class="seg">${esc(doc.usulan2 || '-')}</span></div>
          </td>
        </tr>
      </table>

      <p style="margin: 6pt 0 2pt;">Sebagai bahan pertimbangan bersama ini saya lampirkan persyaratan sebagai berikut :</p>
      <ol class="req-list">
        <li>Fotocopy bukti pembayaran semester berjalan, Bimbingan, dan FRS (yang mencantumkan Tugas Akhir).</li>
        <li>Fotocopy Transkrip Nilai Akademik terbaru yang sudah di Verifikasi Nilai oleh petugas Akademik</li>
        <li>Proposal Tugas Akhir</li>
        <li>Surat Keterangan ikut Karya Ilmiah (Khusus Reguler A)</li>
        <li>Fotocopy Sertifikat TOEFL (Score Minimal 450)</li>
      </ol>

      <p style="margin: 4pt 0 4pt;">Demikian surat permohonan ini saya buat, atas perhatian dan pertimbangan Bapak/Ibu, saya ucapkan terima kasih.</p>

      <div class="sign-pemohon">
        <p style="margin:0;">Bandung, <span class="sign-line">${esc(doc.tanggalPengajuan || '')}</span></p>
        <p style="margin:2pt 0 0;">Pemohon,</p>
        <div class="sign-space"></div>
        <p style="margin:0;font-weight:bold;"><span class="sign-line">${esc(doc.nama || '')}</span></p>
      </div>

      <hr class="dashed-sep" />

      <div class="approval-box">
        <p style="margin:0;">Bandung, <span class="sign-line">${esc(tanggalPersetujuanText)}</span></p>
        <p style="margin:2pt 0 0;">
          Menyetujui : ${isJurnal ? 'Bimbingan Jurnal' : 'Bimbingan TA &amp; Penyusunan Tugas Akhir'}
        </p>
        <p style="margin:2pt 0 0;">
          ${isJurnal ? 'Ketua Juruan Informatika' : 'Ketua Juruan Teknik Informatika'}
        </p>

        <div class="approval-sign-space"></div>
        <div class="approval-sign-name">${esc(ketuaProdiText)}</div>

        <table class="approval-table">
          <tr>
            <td class="lbl">Dosen Pembimbing</td>
            <td class="sep">:</td>
            <td class="val">${pembimbingUtamaText ? `<b>${esc(pembimbingUtamaText)}</b>` : ''}</td>
          </tr>
          <tr>
            <td class="lbl">Co. Dosen Pembimbing</td>
            <td class="sep">:</td>
            <td class="val">${coPembimbingText ? `<b>${esc(coPembimbingText)}</b>` : ''}</td>
          </tr>
        </table>
      </div>
    </div>
  </div>
  ${printScript}
</body>
</html>`;
}

export function generateTaFormPdf(doc: TaFormDocData, autoPrint = true): boolean {
  const heading = getTaFormHeading(doc.track);
  const html = buildTaFormDocumentHtml(doc, autoPrint);
  return openA4PdfWindow(`${heading.code} - ${doc.npm}`, html);
}

/* ==========================================================================
 *  2) KARTU BIMBINGAN TUGAS AKHIR (2 lembar A4 — layout SVG identik KP)
 * ========================================================================== */
export function buildTaKartuBimbinganDocumentHtml(
  data: TaKartuBimbinganData,
  autoPrint = false,
  batasWaktuDisplay = data.batasWaktuDisplay || '01 Desember 2026 s.d. 30 Mei 2027',
): string {
  const INK = '#1f1f1f';
  const LABEL_BG = '#e4e8ef';
  const ORANGE_BG = '#fbd9a0';
  const TITLE = '#44527f';

  const pembimbingCombined = '';

  const css = `
    .kb{font-family:Arial,Helvetica,"Liberation Sans",sans-serif;font-size:10pt;color:#1a1a1a}
    .kb .serif{font-family:"Times New Roman",Times,"Liberation Serif",serif}
    .kb .inst-title{font-family:Arial,Helvetica,"Liberation Sans",sans-serif;font-size:11pt;line-height:13pt;letter-spacing:.2pt;color:#1a1a1a}
    .kb .box{position:absolute;display:flex;align-items:center}
    .kb .ctr{justify-content:center;text-align:center}
    .kb .top{align-items:flex-start}
    .kb .wrap{white-space:normal}
    .kb svg.grid{position:absolute;left:0;top:0;width:${PAGE_W}pt;height:${PAGE_H}pt}
    .kb .clamp2{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
  `;

  const R = (x: number, y: number, w: number, h: number, fill = 'none') =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${INK}" stroke-width="0.9"/>`;
  const L = (x1: number, y1: number, x2: number, y2: number) =>
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${INK}" stroke-width="0.9"/>`;
  const svg = (inner: string) =>
    `<svg class="grid" viewBox="0 0 ${PAGE_W} ${PAGE_H}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
  const B = (x: number, y: number, w: number, h: number, html: string, cls = '', style = '') =>
    `<div class="box ${cls}" style="left:${x}pt;top:${y}pt;width:${w}pt;height:${h}pt;${style}">${html}</div>`;

  /* ---- Lembar 1 ---- */
  const X1 = 88.3, X2 = 514.3, XM = 243.0;
  const Y = [230.5, 254.4, 276.9, 347.7, 398.6, 425.7];
  const LBL_PAD = 20, VAL_PAD = 19;

  const idGrid = [
    R(X1, Y[0], XM - X1, Y[5] - Y[0], LABEL_BG),
    R(XM, Y[0], X2 - XM, Y[5] - Y[0], '#ffffff'),
    ...Y.slice(1, 5).map((y) => L(X1, y, X2, y)),
    R(X1, Y[0], X2 - X1, Y[5] - Y[0]),
  ].join('');

  const lbl = (i: number, html: string) =>
    B(X1 + LBL_PAD, Y[i], XM - X1 - LBL_PAD, Y[i + 1] - Y[i], html, '', 'font-size:10.5pt;line-height:12pt');
  const val = (i: number, html: string, style = '') =>
    B(XM + VAL_PAD, Y[i], X2 - XM - VAL_PAD - 6, Y[i + 1] - Y[i], html, '', `font-size:10pt;line-height:12pt;${style}`);

  const alamatFs = fitFont(data.alamat, (X2 - XM - VAL_PAD - 6) * 2.4, 10, 0.5, 8);
  const batasFs = fitFont(batasWaktuDisplay, 155 * 2, 8.8, 0.5, 7.2);
  const pembFs = fitFont(pembimbingCombined, (X2 - XM - VAL_PAD - 6) * 1.9, 9.5, 0.5, 7.2);

  const sheet1 = `
  <div class="page kb">
    <img class="abs" src="${LOGO_KARTU_PATH}" alt="Universitas Widyatama" style="left:272pt;top:64pt;width:62pt;height:auto"/>
    <div class="abs inst-title" style="left:3.5pt;width:600pt;top:131.5pt;text-align:center">UNIVERSITAS WIDYATAMA</div>
    <div class="abs inst-title" style="left:3.5pt;width:600pt;top:145.5pt;text-align:center">Program Studi Informatika S1</div>
    <div class="abs" style="left:0;width:597pt;top:190.5pt;text-align:center;font-size:13.8pt;line-height:15pt;font-weight:bold;color:${TITLE}">KARTU BIMBINGAN TUGAS AKHIR</div>

    ${svg(
      idGrid +
        R(133.3, 461.4, 167.5, 23.2, LABEL_BG) + R(300.8, 461.4, 168.0, 23.2, LABEL_BG) +
        R(133.3, 484.6, 167.5, 43.8) + R(300.8, 484.6, 168.0, 43.8) +
        R(133.3, 562.2, 335.5, 23.8, LABEL_BG) +
        R(133.3, 586.0, 167.5, 23.2, ORANGE_BG) + R(300.8, 586.0, 168.0, 23.2, ORANGE_BG) +
        R(133.3, 609.2, 167.5, 65.7) + R(300.8, 609.2, 168.0, 65.7) +
        R(133.3, 674.9, 335.5, 57.3),
    )}

    ${lbl(0, 'Nama Mahasiswa')}${lbl(1, 'N I M')}${lbl(2, 'Alamat Mahasiswa')}${lbl(3, 'Topik / Judul TA')}${lbl(4, 'Pembimbing / Co-Pembimbing / NID')}
    ${val(0, esc(data.nama))}${val(1, esc(data.nim))}
    <div class="abs wrap" style="left:${XM + VAL_PAD}pt;top:${Y[2] + 6}pt;width:${X2 - XM - VAL_PAD - 6}pt;height:36pt;overflow:hidden;font-size:${alamatFs}pt;line-height:12pt">${escBr(data.alamat || '-')}</div>
    <div class="abs" style="left:${XM + VAL_PAD}pt;top:318pt;font-size:10pt;line-height:12pt"><b>Telp.</b> : ${esc(data.telp || '-')}</div>
    <div class="abs" style="left:${XM + VAL_PAD}pt;top:329.5pt;font-size:10pt;line-height:12pt"><b>e-mail</b> : ${esc(data.email || '-')}</div>
    <div class="abs wrap clamp2" style="left:${XM + VAL_PAD}pt;top:${Y[3] + 4}pt;width:${X2 - XM - VAL_PAD - 6}pt;height:37pt;font-size:10pt;line-height:12.3pt;font-style:italic">${esc(data.topik || '-')}</div>
    <div class="abs wrap clamp2" style="left:${XM + VAL_PAD}pt;top:${Y[4] + 3}pt;width:${X2 - XM - VAL_PAD - 6}pt;height:22pt;font-size:${pembFs}pt;line-height:10.5pt">${esc(pembimbingCombined)}</div>

    ${B(133.3, 461.4, 167.5, 23.2, 'BATAS WAKTU BIMBINGAN', 'ctr', 'font-size:9.5pt')}
    ${B(300.8, 461.4, 168.0, 23.2, 'PENGESAHAN PROGRAM STUDI', 'ctr', 'font-size:9.5pt')}
    ${B(133.3, 484.6, 167.5, 43.8, esc(batasWaktuDisplay), 'ctr wrap', `font-size:${batasFs}pt;line-height:11.5pt;padding:0 6pt`)}
    ${B(133.3, 562.2, 335.5, 23.8, 'MELANJUTKAN BIMBINGAN', 'ctr', 'font-size:10.5pt;font-weight:bold')}
    ${B(133.3, 586.0, 167.5, 23.2, 'REKOMENDASI DOSEN<br/>PEMBIMBING', 'ctr', 'font-size:8.5pt;line-height:10pt')}
    ${B(300.8, 586.0, 168.0, 23.2, 'PERSETUJUAN<br/>PEMBIMBING', 'ctr', 'font-size:8.5pt;line-height:10pt')}
    ${B(133.3, 674.9, 335.5, 57.3, 'Untuk melanjutkan bimbingan yang telah melewati batas waktu bimbingan, mahasiswa harus mengembalikan kartu ini ke jurusan sambil membawa foto kopi FRS ( yg mencantumkan kembali Tugas Akhir (TA) ) beserta bukti pembayaran registrasi dan Tugas Akhir (TA). Kemudian kartu ini akan diganti dengan kartu&nbsp; bimbingan Tugas Akhir (TA) yang baru.', 'serif top wrap', 'font-size:9pt;font-style:italic;line-height:10.6pt;padding:4pt 10pt 0 4.5pt')}
    <div class="abs serif" style="left:468.5pt;top:763pt;font-size:7.5pt;line-height:10.6pt;font-style:italic">Versi/Revisi : 1/3<br/>Tanggal&nbsp; &nbsp;: 27/1/04</div>
  </div>`;

  /* ---- Lembar 2 ---- */
  const TX1 = 80.5, TX2 = 541.3;
  const C = [TX1, 117.3, 168.2, 433.0, TX2];
  const TY0 = 112.8, TYH = 150.1, TYEND = 567.0, ROWS = 15;
  const RH = (TYEND - TYH) / ROWS;

  const rowsGrid = [
    R(TX1, TY0, TX2 - TX1, TYEND - TY0),
    L(TX1, TYH, TX2, TYH),
    ...Array.from({ length: ROWS - 1 }, (_, i) => L(TX1, TYH + (i + 1) * RH, TX2, TYH + (i + 1) * RH)),
    ...[1, 2, 3].map((k) => L(C[k], TY0, C[k], TYEND)),
    L(76, 713, 235, 713), L(367, 713, 520, 713), L(395, 617, 536, 617),
  ].join('');

  const rowsHtml = Array.from({ length: ROWS }, (_, idx) => {
    const entry = (data.entries || [])[idx];
    const pokok = entry?.aktivitas || '';
    const paraf = entry?.status === 'APPROVED' || entry?.status === 'COMPLETED' ? 'ACC' : '';
    const y = TYH + idx * RH;
    return `
      ${B(C[0], y, C[1] - C[0], RH, `${String(idx + 1).padStart(2, '0')}.`, 'ctr serif', 'font-size:11pt;font-weight:bold')}
      ${B(C[1], y, C[2] - C[1], RH, esc(entry?.tanggal || ''), 'ctr', 'font-size:9pt')}
      <div class="abs wrap clamp2" style="left:${C[2] + 4}pt;top:${y + (RH - 22) / 2}pt;width:${C[3] - C[2] - 8}pt;height:22pt;font-size:9pt;line-height:11pt;display:-webkit-box;${pokok.length < 55 ? 'display:flex;align-items:center;' : ''}">${esc(pokok)}</div>
      ${B(C[3], y, C[4] - C[3], RH, esc(paraf), 'ctr', 'font-size:9pt')}
    `;
  }).join('');

  const pembimbingLabel = '';

  const sheet2 = `
  <div class="page kb">
    <div class="abs" style="left:6pt;width:608pt;top:70pt;text-align:center;font-size:14.2pt;line-height:14pt;font-weight:bold;color:${TITLE}">CATATAN BIMBINGAN TUGAS AKHIR</div>
    ${svg(rowsGrid)}
    ${B(C[0], TY0, C[1] - C[0], TYH - TY0, 'NO.', 'ctr', 'font-size:10pt;font-weight:bold')}
    ${B(C[1], TY0, C[2] - C[1], TYH - TY0, 'T G L', 'ctr', 'font-size:10pt;font-weight:bold')}
    ${B(C[2], TY0, C[3] - C[2], TYH - TY0, 'POKOK BAHASAN', 'ctr', 'font-size:10.5pt;font-weight:bold')}
    ${B(C[3], TY0, C[4] - C[3], TYH - TY0, 'PARAF<br/>PEMBIMBING', 'ctr', 'font-size:8.5pt;line-height:10pt;font-weight:bold')}
    ${rowsHtml}

    <div class="abs" style="left:0;width:612pt;top:578.5pt;text-align:center;font-size:10.5pt;line-height:12pt;font-weight:bold">PERSETUJUAN PENYELESAIAN BIMBINGAN TA</div>
    <div class="abs" style="left:337pt;top:604pt;font-size:10pt;line-height:12pt">Bandung,</div>
    <div class="abs" style="left:82.5pt;top:630.5pt;font-size:10pt;line-height:12pt">Menyetujui :</div>
    <div class="abs" style="left:82.5pt;top:641.5pt;font-size:10pt;line-height:12pt">Sek.Prodi Informatika,</div>
    <div class="abs" style="left:375.7pt;top:640pt;font-size:10pt;line-height:12pt">Dosen Pembimbing,</div>
    <div class="abs wrap" style="left:367pt;top:696pt;width:153pt;height:15pt;font-size:${fitFont(pembimbingLabel, 150, 10, 0.52, 7)}pt;line-height:15pt;text-align:center">${esc(pembimbingLabel)}</div>

    <div class="abs serif" style="left:87.5pt;top:722.4pt;font-size:9.3pt;line-height:10pt;text-decoration:underline">Catatan :</div>
    <div class="abs serif wrap" style="left:87.5pt;top:735.9pt;width:422pt;font-size:9.3pt;line-height:10pt">Formulir ini diserahkan kembali ke jurusan setelah pelaksanaan TA <b>dinyatakan selesai</b> oleh pembimbing disertai dengan :</div>
    <div class="abs serif wrap" style="left:95pt;top:756.9pt;width:470pt;font-size:9.3pt;line-height:10pt">
      <div style="padding-left:15.7pt;text-indent:-15.7pt;margin-bottom:2pt">-&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;<b>2 buah laporan TA</b> yang telah ditanda tangan oleh pembimbing dan penguji</div>
      <div style="padding-left:15.7pt;text-indent:-15.7pt;margin-bottom:2pt">-&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Lembar pengesahan &amp; berita acara sidang TA.</div>
      <div style="padding-left:15.7pt;text-indent:-15.7pt;max-width:425pt">-&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;CD berisi program dan laporan TA dgn label yang berisi : nim, nama, judul TA, dan nama dosen pembimbing ( ditandatangan )</div>
    </div>
  </div>`;

  return buildA4HtmlDocument(
    `Kartu Bimbingan TA - ${data.nim}`,
    css,
    sheet1 + sheet2,
    autoPrint,
  );
}

export function generateTaKartuBimbinganPdf(
  data: TaKartuBimbinganData,
  autoPrint = true,
  batasWaktuDisplay?: string,
): boolean {
  const html = buildTaKartuBimbinganDocumentHtml(data, autoPrint, batasWaktuDisplay);
  return openA4PdfWindow(`Kartu Bimbingan TA - ${data.nim}`, html);
}

/* ==========================================================================
 *  3) FORM PENILAIAN TUGAS AKHIR
 * ========================================================================== */
export function buildTaPenilaianDocumentHtml(
  doc: TaGradeDocData,
  autoPrint = false,
): string {
  const decisionLabel =
    doc.decision === 'LULUS_TANPA_REVISI'
      ? 'Lulus Tanpa Revisi'
      : doc.decision === 'LULUS_DENGAN_REVISI'
      ? 'Lulus Dengan Revisi'
      : doc.decision === 'TIDAK_LULUS'
      ? 'Tidak Lulus'
      : 'Lulus';

  const css = `
    .grade-page { padding: 32pt 40pt; font-family: 'Times New Roman', Times, serif; color: #111827; font-size: 10.5pt; line-height: 1.45; }
    .hdr { display: flex; align-items: center; gap: 12pt; border-bottom: 2pt solid #111827; padding-bottom: 8pt; margin-bottom: 14pt; }
    .hdr img { width: 46pt; height: 46pt; object-fit: contain; }
    .hdr-txt { flex: 1; text-align: center; }
    .hdr-txt h1 { font-size: 13pt; margin: 0; }
    .hdr-txt p { font-size: 9.5pt; margin: 2pt 0 0; }
    .title { text-align: center; font-size: 12pt; font-weight: bold; text-decoration: underline; margin: 10pt 0 14pt; }
    table.tbl { width: 100%; border-collapse: collapse; margin-bottom: 14pt; }
    table.tbl td, table.tbl th { border: 0.8pt solid #1f2937; padding: 6pt 8pt; text-align: left; vertical-align: top; }
    table.tbl th { background: #e4e8ef; width: 160pt; }
    .score-box { display: flex; justify-content: space-between; align-items: center; border: 1.2pt solid #1d399c; background: #f8fafc; padding: 12pt 16pt; margin-bottom: 16pt; }
    .sign-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20pt; margin-top: 20pt; text-align: center; }
  `;

  const bodyHtml = `
  <div class="page grade-page">
    <div class="hdr">
      <img src="${LOGO_UTAMA_PATH}" alt="Logo Universitas Widyatama" />
      <div class="hdr-txt">
        <h1>UNIVERSITAS WIDYATAMA</h1>
        <p>FAKULTAS TEKNIK — PROGRAM STUDI TEKNIK INFORMATIKA</p>
      </div>
    </div>

    <div class="title">FORMULIR NILAI TUGAS AKHIR (${esc(doc.track)})</div>

    <table class="tbl">
      <tr><th>Nama Mahasiswa</th><td>${esc(doc.nama)}</td></tr>
      <tr><th>N P M</th><td>${esc(doc.nim)}</td></tr>
      <tr><th>Judul Tugas Akhir</th><td>${escBr(doc.judul)}</td></tr>
      <tr><th>Pembimbing Utama</th><td>${esc(doc.pembimbingUtama || '-')}</td></tr>
      <tr><th>Co-Pembimbing</th><td>${esc(doc.coPembimbing || '-')}</td></tr>
      <tr><th>Penguji 1</th><td>${esc(doc.penguji1 || '-')}</td></tr>
      <tr><th>Penguji 2</th><td>${esc(doc.penguji2 || '-')}</td></tr>
      <tr><th>Keputusan Sidang</th><td><b>${esc(decisionLabel)}</b></td></tr>
      ${doc.note ? `<tr><th>Catatan</th><td>${escBr(doc.note)}</td></tr>` : ''}
    </table>

    <div class="score-box">
      <div>
        <div style="font-size:9.5pt;color:#475569;">Nilai Akhir Angka</div>
        <div style="font-size:20pt;font-weight:bold;color:#1d399c;">${esc(doc.score.toFixed(2))}</div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:9.5pt;color:#475569;">Nilai Huruf</div>
        <div style="font-size:22pt;font-weight:bold;color:#e07016;">${esc(doc.gradeLetter)}</div>
      </div>
    </div>

    <div class="sign-grid">
      <div>
        <p style="margin:0;">Mengetahui,<br/>Ketua Program Studi Informatika</p>
        <div style="height:44pt;"></div>
        <p style="margin:0;font-weight:bold;text-decoration:underline;">( ........................................ )</p>
      </div>
      <div>
        <p style="margin:0;">Bandung, ${esc(doc.gradedAt ? new Date(doc.gradedAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '....................')}<br/>Penilai / Penguji Sidang</p>
        <div style="height:44pt;"></div>
        <p style="margin:0;font-weight:bold;text-decoration:underline;">${esc(doc.gradedBy || '( ........................................ )')}</p>
      </div>
    </div>
  </div>`;

  return buildA4HtmlDocument(`Form Nilai TA - ${doc.nim}`, css, bodyHtml, autoPrint);
}

export function downloadTaPenilaianPdf(
  doc: TaGradeDocData,
  autoPrint = true,
): boolean {
  const html = buildTaPenilaianDocumentHtml(doc, autoPrint);
  return openA4PdfWindow(`Form Nilai TA - ${doc.nim}`, html);
}

/* ==========================================================================
 *  4) JADWAL SIDANG TUGAS AKHIR
 * ========================================================================== */
export interface TaJadwalSidangRow {
  nim: string;
  nama: string;
  track: TaTrack;
  judul: string;
  pembimbing?: string;
  penguji: string[];
  date: string;
  time: string;
  room: string;
}

export function buildTaJadwalSidangDocumentHtml(
  rows: TaJadwalSidangRow[],
  filterSummary = 'Semua Jadwal Sidang',
  autoPrint = false,
): string {
  const css = `
    .sched-page { padding: 28pt 32pt; font-family: 'Times New Roman', Times, serif; color: #111827; font-size: 9.5pt; line-height: 1.35; }
    .hdr { display: flex; align-items: center; gap: 12pt; border-bottom: 1.8pt solid #111827; padding-bottom: 8pt; margin-bottom: 12pt; }
    .hdr img { width: 42pt; height: 42pt; object-fit: contain; }
    .hdr-txt { flex: 1; text-align: center; }
    .hdr-txt h1 { font-size: 12.5pt; margin: 0; }
    .hdr-txt p { font-size: 9pt; margin: 2pt 0 0; }
    .title { text-align: center; font-size: 11.5pt; font-weight: bold; margin: 6pt 0 4pt; }
    .sub { text-align: center; font-size: 8.8pt; color: #4b5563; margin-bottom: 10pt; }
    table.tbl { width: 100%; border-collapse: collapse; font-size: 8.6pt; }
    table.tbl th, table.tbl td { border: 0.7pt solid #374151; padding: 5pt 6pt; text-align: left; vertical-align: top; }
    table.tbl th { background: #e4e8ef; font-weight: bold; text-align: center; }
  `;

  const bodyRows = rows
    .map(
      (r, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td><b>${esc(r.nama)}</b><br/>${esc(r.nim)} • ${esc(r.track)}</td>
        <td>${escBr(r.judul)}</td>
        <td>${esc(r.pembimbing || '-')}</td>
        <td>${r.penguji.length ? r.penguji.map((p, i) => `${i + 1}. ${esc(p)}`).join('<br/>') : '-'}</td>
        <td>${esc(r.date)}<br/>${esc(r.time)} WIB<br/><b>${esc(r.room)}</b></td>
      </tr>`,
    )
    .join('');

  const bodyHtml = `
  <div class="page sched-page">
    <div class="hdr">
      <img src="${LOGO_UTAMA_PATH}" alt="Logo Universitas Widyatama" />
      <div class="hdr-txt">
        <h1>UNIVERSITAS WIDYATAMA</h1>
        <p>FAKULTAS TEKNIK — PROGRAM STUDI TEKNIK INFORMATIKA</p>
      </div>
    </div>
    <div class="title">JADWAL SIDANG TUGAS AKHIR</div>
    <div class="sub">Filter: ${esc(filterSummary)} • Dicetak: ${esc(new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }))}</div>
    <table class="tbl">
      <thead>
        <tr>
          <th style="width:24pt;">No</th>
          <th style="width:92pt;">Mahasiswa</th>
          <th>Judul Tugas Akhir</th>
          <th style="width:86pt;">Pembimbing</th>
          <th style="width:96pt;">Penguji</th>
          <th style="width:86pt;">Jadwal &amp; Ruang</th>
        </tr>
      </thead>
      <tbody>
        ${bodyRows || '<tr><td colspan="6" style="text-align:center;">Tidak ada data jadwal sidang.</td></tr>'}
      </tbody>
    </table>
  </div>`;

  return buildA4HtmlDocument('Jadwal Sidang Tugas Akhir', css, bodyHtml, autoPrint, 'landscape');
}

export function generateTaJadwalSidangPdf(
  rows: TaJadwalSidangRow[],
  filterSummary?: string,
  autoPrint = true,
): boolean {
  const html = buildTaJadwalSidangDocumentHtml(rows, filterSummary, autoPrint);
  return openA4PdfWindow('Jadwal Sidang Tugas Akhir', html);
}
