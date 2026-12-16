import type { KPFormDocument, LogbookDetailItem } from './api';

const SAFE_IMAGE_DATA_URL_RE =
  /^data:image\/(png|jpe?g|webp|gif)(?:;charset=[a-z0-9-]+)?;base64,[A-Za-z0-9+/=]+$/i;

const esc = (v: unknown = ''): string =>
  String(v ?? '').replace(/[&<>"']/g, (c) => {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return map[c] || c;
  });

const escBr = (v: unknown = ''): string => esc(v).replace(/\r?\n/g, '<br/>');

export function sanitizeImageDataUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  return SAFE_IMAGE_DATA_URL_RE.test(trimmed) ? trimmed : null;
}

function formatPrintedAt(date = new Date()): string {
  return date.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function resolveLogbookApprover(
  assignedDosen?: string,
  catatanPembimbing?: string,
): string {
  const cleanAssigned = (assignedDosen || '').trim();
  if (cleanAssigned) return cleanAssigned;
  const match = (catatanPembimbing || '').match(/Di-ACC oleh\s+(.+)/i);
  if (match?.[1]?.trim()) return match[1].trim();
  return 'Dosen Pembimbing KP';
}

function openPrintableHtmlDoc(html: string): boolean {
  if (typeof window === 'undefined') return false;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const blobUrl = URL.createObjectURL(blob);
  const cleanup = () => URL.revokeObjectURL(blobUrl);

  try {
    window.open(blobUrl, '_blank', 'noopener,noreferrer');
    window.addEventListener('beforeunload', cleanup, { once: true });
    window.setTimeout(cleanup, 60_000);
    return true;
  } catch {
    cleanup();
    return false;
  }
}

function buildDocLayout({
  title,
  heading,
  subtitle,
  docId,
  printedAt,
  bodyHtml,
  authBadgeHtml,
}: {
  title: string;
  heading: string;
  subtitle: string;
  docId: string;
  printedAt: string;
  bodyHtml: string;
  authBadgeHtml: string;
}): string {
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>${esc(title)}</title>
  <style>
    @page { size: A4 portrait; margin: 16mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; margin: 0; padding: 24px; color: #1e293b; font-size: 13px; line-height: 1.45; }
    .header { border-bottom: 2px solid #1d399c; padding-bottom: 10px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; }
    .header h1 { font-size: 17px; margin: 0 0 4px; color: #1d399c; }
    .header p.sub { margin: 0; font-size: 12px; color: #475569; }
    .meta-id { text-align: right; font-size: 11px; color: #475569; white-space: nowrap; }
    .meta-id b { color: #0f172a; font-family: monospace; }
    table { width: 100%; border-collapse: collapse; margin-top: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; vertical-align: top; }
    th { width: 210px; background: #f8fafc; color: #0f172a; }
    .auth-box { margin-top: 20px; padding: 12px 14px; border: 1px solid #16a34a; background: #f0fdf4; color: #166534; border-radius: 6px; font-size: 12px; }
    .auth-box.pending { border-color: #d97706; background: #fffbeb; color: #92400e; }
    .auth-title { font-weight: bold; font-size: 13px; margin-bottom: 4px; }
    .auth-meta { display: flex; flex-wrap: wrap; gap: 16px; margin-top: 6px; font-size: 11px; }
    img.doc-photo { max-width: 280px; max-height: 220px; object-fit: contain; margin-top: 6px; border: 1px solid #cbd5e1; border-radius: 4px; }
    .footer-note { margin-top: 20px; font-size: 11px; color: #64748b; border-top: 1px dashed #cbd5e1; padding-top: 8px; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${esc(heading)}</h1>
      <p class="sub">${esc(subtitle)}</p>
    </div>
    <div class="meta-id">
      <div>ID Dokumen: <b>${esc(docId)}</b></div>
      <div>Dicetak: ${esc(printedAt)}</div>
    </div>
  </div>
  ${bodyHtml}
  ${authBadgeHtml}
  <div class="footer-note">
    Dokumen ini dihasilkan secara otomatis oleh Sistem Informasi Kerja Praktek &amp; Tugas Akhir — Teknik Informatika Universitas Widyatama.
  </div>
  <script>
    window.onload = function () {
      var imgs = Array.prototype.slice.call(document.images || []);
      Promise.all(imgs.map(function (img) {
        return img.complete ? Promise.resolve() : new Promise(function (res) {
          img.onload = res;
          img.onerror = res;
        });
      })).then(function () {
        setTimeout(function () { window.print(); }, 100);
      });
    };
  </script>
</body>
</html>`;
}

export interface LogbookDocResult {
  opened: boolean;
  docId: string;
}

export function generateLogbookPrintDoc({
  nim,
  name,
  item,
  assignedDosen,
  fotoDataUrl,
}: {
  nim: string;
  name: string;
  item: LogbookDetailItem;
  assignedDosen?: string;
  fotoDataUrl?: string | null;
}): LogbookDocResult {
  const safeNim = (item.nimMahasiswa || nim).trim();
  const docId = `KP-LB-${safeNim}-${item.id}`;
  const printedAt = formatPrintedAt();
  const approverName = resolveLogbookApprover(assignedDosen, item.catatanPembimbing);
  const safeImgSrc = sanitizeImageDataUrl(fotoDataUrl);

  const bodyHtml = `
    <table>
      <tr><th>Nama Mahasiswa</th><td>${esc(item.namaMahasiswa || name)}</td></tr>
      <tr><th>NIM / NPM</th><td>${esc(safeNim)}</td></tr>
      <tr><th>Tanggal Kegiatan</th><td>${esc(item.tanggal)}</td></tr>
      <tr><th>Bidang Kerja</th><td>${esc(item.bidangKerja || '-')}</td></tr>
      <tr><th>Deskripsi Kegiatan / Masalah</th><td>${escBr(item.aktivitas)}</td></tr>
      <tr><th>Proses Penyelesaian</th><td>${escBr(item.prosesPenyelesaian || '-')}</td></tr>
      <tr><th>Luaran / Hasil</th><td>${escBr(item.luaranHasil || '-')}</td></tr>
      <tr><th>Catatan Pembimbing</th><td>${escBr(item.catatanPembimbing || '-')}</td></tr>
      <tr><th>Dokumentasi Foto</th><td>${
        safeImgSrc
          ? `<div>${esc(item.fotoName || 'Lampiran Foto')}</div><img class="doc-photo" src="${esc(safeImgSrc)}" alt="Dokumentasi Logbook" />`
          : esc(item.fotoName || '-')
      }</td></tr>
    </table>`;

  const authBadgeHtml = `
    <div class="auth-box">
      <div class="auth-title">PENANDA KEASLIAN: DI-ACC OLEH DOSEN PEMBIMBING</div>
      <div class="auth-meta">
        <span><b>Penyetujui:</b> ${esc(approverName)}</span>
        <span><b>Tanggal Kegiatan:</b> ${esc(item.tanggal)}</span>
        <span><b>ID Verifikasi:</b> ${esc(docId)}</span>
      </div>
    </div>`;

  const html = buildDocLayout({
    title: `Logbook KP - ${safeNim} (${docId})`,
    heading: 'LOGBOOK KEGIATAN HARIAN KERJA PRAKTEK',
    subtitle: 'Program Studi Teknik Informatika — Universitas Widyatama',
    docId,
    printedAt,
    bodyHtml,
    authBadgeHtml,
  });

  return { opened: openPrintableHtmlDoc(html), docId };
}

export function generateCompletionProofDoc({
  nim,
  name,
  company,
  title,
  assignedDosen,
  c1Data,
  c1Note,
  c1SubmittedAt,
  c2Status,
}: {
  nim: string;
  name: string;
  company?: string;
  title?: string;
  assignedDosen?: string;
  c1Data?: Record<string, string>;
  c1Note?: string;
  c1SubmittedAt?: string;
  c2Status?: string;
}): LogbookDocResult {
  const cleanDate = (c1SubmittedAt || '').slice(0, 10) || new Date().toISOString().slice(0, 10);
  const docId = `KP-COMP1-${nim}-${cleanDate}`;
  const printedAt = formatPrintedAt();

  const bodyHtml = `
    <table>
      <tr><th>Nama Mahasiswa</th><td>${esc(name)}</td></tr>
      <tr><th>NIM / NPM</th><td>${esc(nim)}</td></tr>
      <tr><th>Instansi / Perusahaan</th><td>${esc(company || '-')}</td></tr>
      <tr><th>Topik / Judul KP</th><td>${escBr(title || '-')}</td></tr>
      <tr><th>Dosen Pembimbing</th><td>${esc(assignedDosen || '-')}</td></tr>
      <tr><th>Softfile Laporan KP</th><td>${esc(c1Data?.laporanFile || '-')}</td></tr>
      <tr><th>Kartu Bimbingan (Bolak-Balik)</th><td>${esc(c1Data?.kartuBimbinganBolakBalik || '-')}</td></tr>
      <tr><th>Kuesioner Pembimbing Lapangan</th><td>${esc(c1Data?.kuesionerPembimbingLapangan || '-')}</td></tr>
      <tr><th>Catatan Staff</th><td>${escBr(c1Note || 'Disetujui tanpa catatan revisi.')}</td></tr>
      <tr><th>Status Tahap 2</th><td>${esc(c2Status || 'Belum selesai')}</td></tr>
    </table>`;

  const authBadgeHtml = `
    <div class="auth-box">
      <div class="auth-title">PENANDA KEASLIAN: PENYELESAIAN KP TAHAP 1 DISETUJUI</div>
      <div class="auth-meta">
        <span><b>Penyetujui:</b> Staff Akademik KP Informatika</span>
        <span><b>Tanggal Pengajuan:</b> ${esc(cleanDate)}</span>
        <span><b>ID Verifikasi:</b> ${esc(docId)}</span>
      </div>
    </div>`;

  const html = buildDocLayout({
    title: `Bukti Penyelesaian KP Tahap 1 - ${nim}`,
    heading: 'BUKTI PERSETUJUAN PENYELESAIAN KP TAHAP 1',
    subtitle: 'Program Studi Teknik Informatika — Universitas Widyatama',
    docId,
    printedAt,
    bodyHtml,
    authBadgeHtml,
  });

  return { opened: openPrintableHtmlDoc(html), docId };
}

export function generateRegistrationSummaryDoc({
  nim,
  name,
  status,
  regData,
  regFormDoc,
  company,
  assignedDosen,
  regSubmittedAt,
}: {
  nim: string;
  name: string;
  status: string;
  regData: Record<string, string>;
  regFormDoc?: KPFormDocument;
  company?: string;
  assignedDosen?: string;
  regSubmittedAt?: string;
}): LogbookDocResult {
  const cleanDate = (regSubmittedAt || '').slice(0, 10) || regData.tanggalPengajuan || '-';
  const docId = `KP-REG-${nim}-${cleanDate.replace(/[^A-Za-z0-9-]/g, '') || 'DRAFT'}`;
  const printedAt = formatPrintedAt();
  const isApproved = status === 'APPROVED' || status === 'COMPLETED';
  const pembimbing1 = assignedDosen || regFormDoc?.dosen1 || regData.dosen || '-';

  const bodyHtml = `
    <table>
      <tr><th>Nama Mahasiswa</th><td>${esc(regFormDoc?.nama || name)}</td></tr>
      <tr><th>NIM / NPM</th><td>${esc(nim)}</td></tr>
      <tr><th>Jalur Kerja Praktek</th><td>${esc(regData.jalurKp || 'Magang')}</td></tr>
      <tr><th>Semester / IPK</th><td>${esc(regFormDoc?.semester || regData.semester || '-')} / ${esc(regData.ipk || '-')}</td></tr>
      <tr><th>Email</th><td>${esc(regFormDoc?.email || regData.email || '-')}</td></tr>
      <tr><th>Topik / Judul KP</th><td>${escBr(regFormDoc?.topik || regData.judul || '-')}</td></tr>
      <tr><th>Pembimbing Kampus</th><td>${esc(pembimbing1)}</td></tr>
      <tr><th>Instansi / Perusahaan</th><td>${esc(regFormDoc?.company || regData.company || company || '-')}</td></tr>
      <tr><th>Kota / Kabupaten</th><td>${esc(regFormDoc?.city || regData.city || '-')}</td></tr>
      <tr><th>Alamat Perusahaan</th><td>${escBr(regFormDoc?.companyAddress || regData.companyAddress || '-')}</td></tr>
      <tr><th>Pembimbing Lapangan</th><td>${esc(regFormDoc?.fieldSupervisor || regData.fieldSupervisor || '-')}</td></tr>
    </table>`;

  const authBadgeHtml = `
    <div class="auth-box ${isApproved ? '' : 'pending'}">
      <div class="auth-title">${
        isApproved
          ? 'PENANDA KEASLIAN: PENDAFTARAN KP DISETUJUI'
          : `STATUS PENDAFTARAN: ${esc(status)}`
      }</div>
      <div class="auth-meta">
        <span><b>Penyetujui:</b> ${
          isApproved ? 'Staff KP & Program Studi Informatika' : 'Menunggu Verifikasi Staff / Prodi'
        }</span>
        <span><b>Tanggal Pengajuan:</b> ${esc(cleanDate)}</span>
        <span><b>ID Verifikasi:</b> ${esc(docId)}</span>
      </div>
    </div>`;

  const html = buildDocLayout({
    title: `Bukti Pendaftaran KP - ${nim}`,
    heading: 'RINGKASAN PENDAFTARAN KERJA PRAKTEK',
    subtitle: 'Program Studi Teknik Informatika — Universitas Widyatama',
    docId,
    printedAt,
    bodyHtml,
    authBadgeHtml,
  });

  return { opened: openPrintableHtmlDoc(html), docId };
}
