import type { StudentKP } from './api';
import { formatRentangTanggalIndo, getKpDocumentSettings } from './api';

const LOGO_UTAMA_PATH = '/images/logo.png';
const LOGO_KARTU_PATH = '/images/logowidit.jpg';

const PAGE_W = 595.44;
const PAGE_H = 841.68;

const esc = (v: unknown = ''): string =>
  String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

const escBr = (v: unknown = ''): string => esc(v).replace(/\r?\n/g, '<br/>');

const fitFont = (text: string, widthPt: number, basePt: number, avgEm = 0.5, minPt = 6.5): number => {
  const est = String(text || '').length * basePt * avgEm;
  return est <= widthPt ? basePt : Math.max(minPt, +(basePt * (widthPt / est)).toFixed(2));
};

function resolveAssetOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return '';
}

function buildA4HtmlDocument(
  title: string,
  extraCss: string,
  bodyHtml: string,
  autoPrint: boolean,
): string {
  const origin = resolveAssetOrigin();
  const baseTag = origin ? `<base href="${esc(origin)}/"/>` : '';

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

  return `<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"/>${baseTag}<title>${esc(title)}</title><style>
    @page{size:A4 portrait;margin:0}*{box-sizing:border-box}
    html,body{margin:0;padding:0;background:#fff;color:#000;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .page{position:relative;width:${PAGE_W}pt;height:${PAGE_H}pt;margin:0 auto;overflow:hidden;background:#fff}
    .page+.page{break-before:page;page-break-before:always}
    .abs{position:absolute;white-space:nowrap}
    @media screen{body{background:#e5e7eb;padding:12px 0}.page{box-shadow:0 2px 10px rgba(0,0,0,.18);margin-bottom:12px}}
    ${extraCss}
  </style></head><body>${bodyHtml}${printScript}</body></html>`;
}

function openA4PdfWindow(title: string, html: string) {
  const win = window.open('', '_blank', 'width=940,height=800');
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
}

function getStudentKpFields(student: StudentKP) {
  const reg = student.regData || {};
  const doc = student.regFormDoc;
  const nama = doc?.nama || student.name || reg.nama || '';
  const nim = doc?.nim || student.nim || '';
  const semester = doc?.semester || reg.semester || '';
  const alamat = doc?.alamat || reg.alamat || '';
  const telp = doc?.telp || student.phone || reg.telp || '';
  const email = doc?.email || student.email || reg.email || '';
  const topik = doc?.topik || reg.judul || student.field || '';
  const dosen1 = doc?.dosen1 || reg.dosen || student.assignedDosen || '';
  const dosen2 = doc?.dosen2 || reg.dosen2 || '';
  const company = doc?.company || student.company || reg.company || '';
  const companyAddress = doc?.companyAddress || student.companyAddress || reg.companyAddress || '';
  const companyContact = doc?.companyContact || student.companyContact || reg.companyContact || '';
  const fieldSupervisor = doc?.fieldSupervisor || student.fieldSupervisor || reg.fieldSupervisor || '';
  const tglAjuan =
    doc?.tanggalPengajuan ||
    new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const dosenDisetujui = student.assignedDosen || '';

  return {
    nama,
    nim,
    alamat,
    telp,
    email,
    topik,
    dosen1,
    dosen2,
    company,
    fieldSupervisor,
    tglAjuan,
    dosenDisetujui,
    pembimbingKampus: student.assignedDosen || reg.dosen || '',
    nimSem: [nim, semester].filter(Boolean).join('/'),
    alamatTelp: [alamat, telp ? `/Telp. ${telp}` : ''].filter(Boolean).join(' '),
    alamatKantor: [companyAddress, companyContact ? `Telp ${companyContact}` : ''].filter(Boolean).join(' '),
  };
}

function resolveDefaultKartuPeriodDisplay(student: StudentKP): string {
  if (student.kartuBimbinganPeriod) {
    return formatRentangTanggalIndo(
      student.kartuBimbinganPeriod.tanggalMulai,
      student.kartuBimbinganPeriod.tanggalSelesai,
    );
  }
  const settings = getKpDocumentSettings();
  return formatRentangTanggalIndo(
    settings.tanggalMulaiBimbingan,
    settings.tanggalSelesaiBimbingan,
  );
}

/* ==========================================================================
 *  1) FORM KP (1 lembar A4)
 * ========================================================================== */
export function buildFormKpDocumentHtml(student: StudentKP, autoPrint = false): string {
  const f = getStudentKpFields(student);
  const X0 = 58.6;

  const css = `
    .fp{font-family:Calibri,Carlito,"Segoe UI",Arial,sans-serif;font-size:11pt;color:#000}
    .fp .t{position:absolute;white-space:nowrap;font-size:12pt;line-height:12pt;height:12pt}
    .fp .s10{font-size:10pt;line-height:10pt;height:10pt}
    .fp .logo{position:absolute;left:332pt;top:28pt;width:190pt;height:auto}
    .fp svg.rule{position:absolute;left:0;top:0;width:${PAGE_W}pt;height:120pt}
    .fp .flow{position:absolute;left:${X0}pt;top:102.9pt;width:470pt;line-height:13.45pt}
    .fp .r{position:relative;min-height:17.5pt}.fp .r13{min-height:13.45pt}
    .fp .a{position:absolute;top:0;white-space:nowrap}
    .fp .v,.fp .p{text-align:justify;text-justify:inter-word}.fp .v{overflow-wrap:anywhere}
    .fp .nw{white-space:nowrap}
    .fp .blank{display:inline-block;height:10.2pt;border-bottom:.6pt solid #000;vertical-align:-1.3pt}
  `;

  const T = (x: number, y: number, html: string, cls = '') =>
    `<div class="t ${cls}" style="left:${x}pt;top:${y}pt">${html}</div>`;
  const row = (label: string, lx: number, cx: number | null, vx: number, vw: number, valueHtml: string, cls = '') =>
    `<div class="r ${cls}"><span class="a" style="left:${lx - X0}pt">${label}</span>${cx !== null ? `<span class="a" style="left:${cx - X0}pt">:</span>` : ''}<div class="v" style="margin-left:${vx - X0}pt;width:${vw}pt">${valueHtml}</div></div>`;
  const blank = (w: number) => `<span class="blank" style="width:${w}pt"></span>`;

  const body = `
  <div class="page fp">
    <img class="logo" src="${LOGO_UTAMA_PATH}" alt="Universitas Widyatama"/>
    <svg class="rule" viewBox="0 0 ${PAGE_W} 120" xmlns="http://www.w3.org/2000/svg">
      <line x1="131.2" y1="80.2" x2="523.5" y2="81.2" stroke="#5b9bd5" stroke-width="0.75"/>
    </svg>
    ${T(59.7, 36.5, '<b><i>PRODI INFORMATIKA</i></b>')}
    ${T(58.6, 51.0, 'FAKULTAS TEKNIK')}
    ${T(58.6, 65.5, 'Universitas Widyatama')}
    ${T(58.6, 83.5, 'Jln. Cikutra 204 Bandung 40125 Telp. /Fax. 062-022-7278860 INDONESIA', 's10')}

    <div class="flow">
      ${row('Perihal', 58.6, 94.6, 102.5, 360, 'Permohonan Izin Penyusunan dan<br/>Bimbingan Laporan Kerja Praktek', 'r13')}
      <div style="margin-top:9.7pt">Kepada Yth.<br/>Ketua Program Studi Informatika<br/>Fakultas Teknik-Universitas Widyatama<br/>Di Bandung</div>
      <div style="margin-top:9.65pt">Dengan Hormat,<br/>Yang bertandatangan di bawah ini :</div>

      ${row('N a m a', 58.6, 166.6, 172.1, 339.7, esc(f.nama))}
      ${row('NIM/NIRM/Semester', 58.6, 166.6, 172.1, 339.7, esc(f.nimSem))}
      ${row('Alamat / Telp.', 58.6, 166.6, 172.1, 339.7, esc(f.alamatTelp))}
      ${row('E-mail', 58.6, 166.6, 172.1, 339.7, esc(f.email))}

      <div class="nw" style="margin-top:14.5pt;line-height:17.5pt;position:relative;top:-2pt">Dengan ini mengajukan permohonan izin untuk menyusun laporan hasil kerja praktek, dengan topik :</div>
      <div class="p" style="width:449.3pt;line-height:17.5pt;position:relative;top:-2pt">${esc(f.topik)}</div>

      ${row('Usulan Pembimbing Kampus:<span class="a" style="left:144.4pt">1.</span>', 58.6, null, 212.4, 296, esc(f.dosen1))}
      ${row('2.', 203.0, null, 213.9, 295, esc(f.dosen2))}

      <div class="r">Tempat Kerja Praktek</div>
      ${row('Nama Perusahaan/Instansi', 68.7, 203.5, 208.9, 301, esc(f.company))}
      ${row('Alamat', 68.7, 202.4, 207.8, 310, esc(f.alamatKantor))}
      ${row('Pembimbing di Perusahaan', 58.6, 202.6, 208.1, 303, esc(f.fieldSupervisor))}

      <div style="margin-top:9.6pt">Sebagai bahan pertimbangan bersama ini saya lampirkan persyaratan sebagai berikut :</div>
      ${row('1.', 63.1, null, 81.1, 420, 'Foto copy Bukti Pembayaran Kuliah dan FRS (yang mencantumkan kerja Praktek)', 'r13')}
      ${row('2.', 63.1, null, 81.1, 420, 'Daftar nilai (transkrip akademik terbaru)', 'r13')}

      <div class="p" style="margin-top:9.65pt;width:457.2pt">Demikian surat permohonan ini saya buat, atas perhatian dan pertimbangan Bapak/ Ibu, saya ucapkan terima kasih.</div>

      <div style="margin-top:9.85pt">Bandung, ${esc(f.tglAjuan)}<br/>Pemohon,</div>
      <div style="margin-top:26.85pt">${esc(f.nama.toUpperCase())}</div>
      <div>Catatan : harap diisi dengan huruf Cetak</div>
      <div class="nw">………………………………………………………………………………………………………………………………………………………..….</div>

      <div>Bandung, ${blank(120.5)}</div>
      <div>Menyetujui : Penyusunan dan Bimbingan Laporan Kerja Praktek</div>
      <div>Ketua Program Studi Informatika</div>
      <div style="margin-top:26.75pt">${blank(175.3)}</div>
      <div>DOSEN PEMBIMBING : ${f.dosenDisetujui ? esc(f.dosenDisetujui) : blank(219)}</div>
      <div>*) diisi oleh Jurusan</div>
    </div>
  </div>`;

  return buildA4HtmlDocument(`Form KP - ${f.nim}`, css, body, autoPrint);
}

export function generateFormKpPdf(student: StudentKP, autoPrint = false) {
  const html = buildFormKpDocumentHtml(student, autoPrint);
  openA4PdfWindow(`Form KP - ${student.nim}`, html);
}

/* ==========================================================================
 *  2) KARTU BIMBINGAN KP (2 lembar A4)
 * ========================================================================== */
export function buildKartuBimbinganDocumentHtml(
  student: StudentKP,
  autoPrint = false,
  batasWaktuDisplay = resolveDefaultKartuPeriodDisplay(student),
): string {
  const f = getStudentKpFields(student);

  const INK = '#1f1f1f';
  const LABEL_BG = '#e4e8ef';
  const ORANGE_BG = '#fbd9a0';
  const TITLE = '#44527f';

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

  const alamatFs = fitFont(f.alamat, (X2 - XM - VAL_PAD - 6) * 2.4, 10, 0.5, 8);
  const batasFs = fitFont(batasWaktuDisplay, 155 * 2, 8.8, 0.5, 7.2);

  const sheet1 = `
  <div class="page kb">
    <img class="abs" src="${LOGO_KARTU_PATH}" alt="Universitas Widyatama" style="left:272pt;top:64pt;width:62pt;height:auto"/>
    <div class="abs inst-title" style="left:3.5pt;width:600pt;top:131.5pt;text-align:center">UNIVERSITAS WIDYATAMA</div>
    <div class="abs inst-title" style="left:3.5pt;width:600pt;top:145.5pt;text-align:center">Program Studi Informatika S1</div>
    <div class="abs" style="left:0;width:597pt;top:190.5pt;text-align:center;font-size:13.8pt;line-height:15pt;font-weight:bold;color:${TITLE}">KARTU BIMBINGAN KERJA PRAKTEK</div>

    ${svg(
      idGrid +
        R(133.3, 461.4, 167.5, 23.2, LABEL_BG) + R(300.8, 461.4, 168.0, 23.2, LABEL_BG) +
        R(133.3, 484.6, 167.5, 43.8) + R(300.8, 484.6, 168.0, 43.8) +
        R(133.3, 562.2, 335.5, 23.8, LABEL_BG) +
        R(133.3, 586.0, 167.5, 23.2, ORANGE_BG) + R(300.8, 586.0, 168.0, 23.2, ORANGE_BG) +
        R(133.3, 609.2, 167.5, 65.7) + R(300.8, 609.2, 168.0, 65.7) +
        R(133.3, 674.9, 335.5, 57.3),
    )}

    ${lbl(0, 'Nama Mahasiswa')}${lbl(1, 'N I M')}${lbl(2, 'Alamat Mahasiswa')}${lbl(3, 'Topik / Judul KP')}${lbl(4, 'Pembimbing Kampus /<br/>NID')}
    ${val(0, esc(f.nama))}${val(1, esc(f.nim))}
    <div class="abs wrap" style="left:${XM + VAL_PAD}pt;top:${Y[2] + 6}pt;width:${X2 - XM - VAL_PAD - 6}pt;height:36pt;overflow:hidden;font-size:${alamatFs}pt;line-height:12pt">${escBr(f.alamat)}</div>
    <div class="abs" style="left:${XM + VAL_PAD}pt;top:318pt;font-size:10pt;line-height:12pt"><b>Telp.</b> : ${esc(f.telp)}</div>
    <div class="abs" style="left:${XM + VAL_PAD}pt;top:329.5pt;font-size:10pt;line-height:12pt"><b>e-mail</b> : ${esc(f.email)}</div>
    <div class="abs wrap clamp2" style="left:${XM + VAL_PAD}pt;top:${Y[3] + 4}pt;width:${X2 - XM - VAL_PAD - 6}pt;height:37pt;font-size:10pt;line-height:12.3pt;font-style:italic">${esc(f.topik)}</div>
    ${val(4, esc(f.pembimbingKampus))}

    ${B(133.3, 461.4, 167.5, 23.2, 'BATAS WAKTU BIMBINGAN', 'ctr', 'font-size:9.5pt')}
    ${B(300.8, 461.4, 168.0, 23.2, 'PENGESAHAN PROGRAM STUDI', 'ctr', 'font-size:9.5pt')}
    ${B(133.3, 484.6, 167.5, 43.8, esc(batasWaktuDisplay), 'ctr wrap', `font-size:${batasFs}pt;line-height:11.5pt;padding:0 6pt`)}
    ${B(133.3, 562.2, 335.5, 23.8, 'MELANJUTKAN BIMBINGAN', 'ctr', 'font-size:10.5pt;font-weight:bold')}
    ${B(133.3, 586.0, 167.5, 23.2, 'REKOMENDASI DOSEN<br/>PEMBIMBING KAMPUS', 'ctr', 'font-size:8.5pt;line-height:10pt')}
    ${B(300.8, 586.0, 168.0, 23.2, 'PERSETUJUAN<br/>PEMBIMBING KAMPUS', 'ctr', 'font-size:8.5pt;line-height:10pt')}
    ${B(133.3, 674.9, 335.5, 57.3, 'Untuk melanjutkan bimbingan yang telah melewati batas waktu bimbingan, mahasiswa harus mengembalikan kartu ini ke jurusan sambil membawa foto kopi FRS ( yg mencantumkan kembali KP ) beserta bukti pembayaran registrasi dan KP. Kemudian kartu ini akan diganti dengan kartu&nbsp; bimbingan KP yang baru.', 'serif top wrap', 'font-size:9pt;font-style:italic;line-height:10.6pt;padding:4pt 10pt 0 4.5pt')}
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
    const entry = (student.logbookEntries || [])[idx];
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

  const sheet2 = `
  <div class="page kb">
    <div class="abs" style="left:6pt;width:608pt;top:70pt;text-align:center;font-size:14.2pt;line-height:14pt;font-weight:bold;color:${TITLE}">CATATAN BIMBINGAN KERJA PRAKTEK</div>
    ${svg(rowsGrid)}
    ${B(C[0], TY0, C[1] - C[0], TYH - TY0, 'NO.', 'ctr', 'font-size:10pt;font-weight:bold')}
    ${B(C[1], TY0, C[2] - C[1], TYH - TY0, 'T G L', 'ctr', 'font-size:10pt;font-weight:bold')}
    ${B(C[2], TY0, C[3] - C[2], TYH - TY0, 'POKOK BAHASAN', 'ctr', 'font-size:10.5pt;font-weight:bold')}
    ${B(C[3], TY0, C[4] - C[3], TYH - TY0, 'PARAF<br/>PEMBIMBING<br/>KAMPUS', 'ctr', 'font-size:8.5pt;line-height:10pt;font-weight:bold')}
    ${rowsHtml}

    <div class="abs" style="left:0;width:612pt;top:578.5pt;text-align:center;font-size:10.5pt;line-height:12pt;font-weight:bold">PERSETUJUAN PENYELESAIAN BIMBINGAN KP</div>
    <div class="abs" style="left:337pt;top:604pt;font-size:10pt;line-height:12pt">Bandung,</div>
    <div class="abs" style="left:82.5pt;top:630.5pt;font-size:10pt;line-height:12pt">Menyetujui :</div>
    <div class="abs" style="left:82.5pt;top:641.5pt;font-size:10pt;line-height:12pt">Sek.Prodi Informatika,</div>
    <div class="abs" style="left:375.7pt;top:640pt;font-size:10pt;line-height:12pt">Dosen Pembimbing Kampus,</div>
    <div class="abs wrap" style="left:367pt;top:696pt;width:153pt;height:15pt;font-size:${fitFont(f.pembimbingKampus, 150, 10, 0.52, 7)}pt;line-height:15pt;text-align:center">${esc(f.pembimbingKampus)}</div>

    <div class="abs serif" style="left:87.5pt;top:722.4pt;font-size:9.3pt;line-height:10pt;text-decoration:underline">Catatan :</div>
    <div class="abs serif wrap" style="left:87.5pt;top:735.9pt;width:422pt;font-size:9.3pt;line-height:10pt">Formulir ini diserahkan kembali ke jurusan setelah pelaksanaan KP <b>dinyatakan selesai</b> oleh pembimbing disertai dengan :</div>
    <div class="abs serif wrap" style="left:95pt;top:756.9pt;width:470pt;font-size:9.3pt;line-height:10pt">
      <div style="padding-left:15.7pt;text-indent:-15.7pt;margin-bottom:2pt">-&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;<b>2 buah laporan KP</b> yang telah ditanda tangan oleh pembimbing kampus dan pembimbing lapangan</div>
      <div style="padding-left:15.7pt;text-indent:-15.7pt;margin-bottom:2pt">-&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;Quesioner yang telah diisi oleh instansi tempat KP.</div>
      <div style="padding-left:15.7pt;text-indent:-15.7pt;max-width:425pt">-&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;CD berisi program dan laporan KP dgn label yang berisi : nim, nama, judul KP, dan nama pembimbing kampus ( ditandatangan )</div>
    </div>
  </div>`;

  return buildA4HtmlDocument(`Kartu Bimbingan KP - ${f.nim}`, css, sheet1 + sheet2, autoPrint);
}

export function generateKartuBimbinganPdf(
  student: StudentKP,
  autoPrint = false,
  batasWaktuDisplay = resolveDefaultKartuPeriodDisplay(student),
) {
  const html = buildKartuBimbinganDocumentHtml(student, autoPrint, batasWaktuDisplay);
  openA4PdfWindow(`Kartu Bimbingan KP - ${student.nim}`, html);
}
