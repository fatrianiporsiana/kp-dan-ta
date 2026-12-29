import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Award, FileText, Loader2, Printer, ShieldCheck } from 'lucide-react';
import {
  openSuratPermohonanPreviewPdf,
  taDosenApi,
  type JadwalPengujiDetail,
  type SuratTugasMengujiMeta,
} from './api';
import {
  Button,
  Card,
  EmptyState,
  LoadError,
  Page,
  PageHeader,
  PageLoader,
  RoleBapStatusRow,
  fmtDate,
  fmtDayDate,
  taDosenPath,
  useSnapshot,
} from './shared';

export default function ScheduleDetail() {
  const { nim = '' } = useParams<{ nim: string }>();
  const { data, loading, error, reload } = useSnapshot();

  const examinee = data?.examinees.find((e) => e.nim === decodeURIComponent(nim));
  const jadwalId = examinee?.jadwalId;
  const [jadwalDetail, setJadwalDetail] = useState<JadwalPengujiDetail | null>(() =>
    jadwalId ? taDosenApi.getCachedJadwalPengujiDetail(jadwalId) : null,
  );
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    if (!jadwalId) {
      setJadwalDetail(null);
      setDetailLoading(false);
      return;
    }
    let cancelled = false;
    const cached = taDosenApi.getCachedJadwalPengujiDetail(jadwalId);
    if (cached) {
      setJadwalDetail(cached);
      setDetailLoading(false);
    } else {
      setDetailLoading(true);
    }
    taDosenApi
      .getJadwalPengujiDetail(jadwalId)
      .then((res) => {
        if (!cancelled) {
          setJadwalDetail(res);
          setDetailLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setDetailLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [jadwalId]);

  if (loading) return <PageLoader />;
  if (error || !data) {
    return (
      <Page>
        <LoadError message={error ?? 'Data kosong.'} onRetry={reload} />
      </Page>
    );
  }

  if (!examinee) {
    return (
      <Page>
        <PageHeader
          title="Detail Jadwal Sidang"
          action={
            <Link
              to={taDosenPath('jadwal-menguji')}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Kembali
            </Link>
          }
        />
        <EmptyState title="Jadwal sidang tidak ditemukan" />
      </Page>
    );
  }

  const suratMeta: SuratTugasMengujiMeta = examinee.suratTugas ?? {
    digitalSigned: true,
  };

  const pembimbingName = examinee.supervisor?.name?.trim() || '';
  const penguji1Name = examinee.examiners[0]?.name?.trim() || '';
  const penguji2Name = examinee.examiners[1]?.name?.trim() || '';

  return (
    <Page>
      <PageHeader
        title="Detail Jadwal Sidang"
        subtitle={`${examinee.name} · ${examinee.nim}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={taDosenPath('jadwal-menguji')}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#EF8F00] px-3.5 py-2 text-xs font-bold text-white hover:bg-orange-600 transition"
            >
              <ArrowLeft className="h-4 w-4" />
              Kembali
            </Link>
            <Link
              to={`${taDosenPath('bap-sidang')}?nim=${encodeURIComponent(examinee.nim)}`}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#0038BC] px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-900 transition"
            >
              <Award className="h-4 w-4" />
              {examinee.bapStatus === 'FILLED' ? 'Buka BAP' : 'Isi BAP'}
            </Link>
          </div>
        }
      />

      <div className="space-y-5">
        {/* ─── Ringkasan Mahasiswa ─── */}
        <Card title="Ringkasan Mahasiswa & Sidang">
          <div className="space-y-4 text-sm">
            <div>
              <p className="text-xs font-semibold text-slate-500">Judul Skripsi</p>
              <p className="mt-0.5 font-semibold text-slate-900">{examinee.title}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl border border-slate-300 bg-slate-50/80 p-3 shadow-sm">
                <p className="font-bold text-[#0038BC] mb-1">Waktu &amp; Ruangan</p>
                <p className="font-medium text-slate-800">{fmtDayDate(examinee.schedule.date)}</p>
                <p className="text-slate-600">
                  {examinee.schedule.time} WIB · {examinee.schedule.room}
                </p>
              </div>

              <div className="rounded-xl border border-slate-300 bg-slate-50/80 p-3 shadow-sm">
                <p className="font-bold text-[#0038BC] mb-1">Pembimbing</p>
                <p className="font-medium text-slate-900">{pembimbingName || '-'}</p>
                {examinee.coSupervisor?.name && (
                  <p className="text-slate-500 mt-0.5">Co: {examinee.coSupervisor.name}</p>
                )}
              </div>

              <div className="rounded-xl border border-slate-300 bg-slate-50/80 p-3 shadow-sm">
                <p className="font-bold text-[#0038BC] mb-1">Penguji</p>
                {examinee.examiners.length === 0 ? (
                  <p className="text-slate-500">-</p>
                ) : (
                  examinee.examiners.map((ex, idx) => (
                    <p key={ex.id} className="text-slate-900">
                      {idx + 1}. {ex.name}
                    </p>
                  ))
                )}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-slate-700 mb-1.5">Status Pengisian BAP</p>
              <RoleBapStatusRow roleBap={examinee.roleBap} />
            </div>
          </div>
        </Card>

        {/* ─── Dokumen Draft Skripsi untuk Penguji ─── */}
        <Card title="Dokumen Draft Skripsi">
          {detailLoading ? (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-[#0038BC]" />
              <span>Memuat dokumen draft skripsi…</span>
            </div>
          ) : !jadwalDetail?.dokumen || jadwalDetail.dokumen.length === 0 ? (
            <p className="text-xs text-slate-500">
              Belum ada dokumen draft skripsi yang tersedia untuk penguji.
            </p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {jadwalDetail.dokumen.map((doc) => (
                <li
                  key={doc.id}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 bg-[#EEEEEE]/50 px-3.5 py-2.5 text-xs"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0038BC]/10 text-[#0038BC]">
                    <FileText className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-slate-900">{doc.nama_file}</p>
                    <p className="text-[11px] text-slate-500">
                      {doc.jenis.replace(/_/g, ' ')} · {Math.max(1, Math.round(doc.ukuran / 1024))} KB
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* ─── Surat Permohonan Menguji Sidang Skripsi (Read-Only Prodi) ─── */}
        <Card
          title="Surat Permohonan Menguji Sidang Skripsi"
          aside={
            <Button
              variant="primary"
              icon={<Printer className="h-4 w-4" />}
              onClick={() => openSuratPermohonanPreviewPdf(examinee, suratMeta)}
              className="px-3 py-1.5 text-xs"
            >
              Cetak / PDF
            </Button>
          }
        >
          <div className="mx-auto max-w-3xl rounded-xl border border-slate-300 bg-white p-6 sm:p-8 shadow-sm font-serif text-slate-900 text-xs sm:text-sm space-y-4">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3">
              <img
                src="/images/logo.png"
                alt="UTama"
                className="h-11 w-auto object-contain"
              />
              <div className="text-right font-sans text-[11px] leading-snug text-[#0038BC]">
                <p className="font-bold text-xs">PRODI. INFORMATIKA</p>
                <p>Graha Widyatama lt 2</p>
                <p>Jl. Cikutra 204 Bandung 40125 Indonesia</p>
                <p>Tlp. +62 22 7278860 Fax.+62 22 7278860</p>
                <p>http://if.widyatama.ac.id</p>
              </div>
            </div>

            <table className="w-full text-xs sm:text-sm">
              <tbody>
                <tr>
                  <td className="w-24 py-0.5">Tanggal</td>
                  <td>: {fmtDate(suratMeta.issuedAt)}</td>
                </tr>
                <tr>
                  <td className="py-0.5">Nomor</td>
                  <td>: {suratMeta.nomorSurat || '-'}</td>
                </tr>
                <tr>
                  <td className="py-0.5">Lampiran</td>
                  <td>: Surat Tugas dan Draft Skripsi</td>
                </tr>
                <tr>
                  <td className="py-0.5">Perihal</td>
                  <td>
                    : <b>Permohonan Menguji Sidang Skripsi</b>
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="leading-relaxed">
              <p>Kepada Yth. Bapak/Ibu</p>
              {pembimbingName && <p className="font-bold">{pembimbingName}</p>}
              {penguji1Name && <p className="font-bold">{penguji1Name}</p>}
              {penguji2Name && <p className="font-bold">{penguji2Name}</p>}
              <p>Universitas Widyatama</p>
              <p>Bandung</p>
            </div>

            <p>Sehubungan dengan rencana Sidang Skripsi mahasiswa Prodi Informatika:</p>

            <table className="w-full text-xs sm:text-sm ml-4">
              <tbody>
                <tr>
                  <td className="w-24 py-0.5 font-semibold">Nama/NIM</td>
                  <td>
                    : <b>{examinee.name}</b> / {examinee.nim}
                  </td>
                </tr>
                <tr>
                  <td className="py-0.5 font-semibold align-top">Judul</td>
                  <td>: {examinee.title}</td>
                </tr>
              </tbody>
            </table>

            <p>
              kami <i>mohon kesediaan</i> Bapak/Ibu untuk menjadi penguji.
            </p>
            <p>Sidang Skripsi tersebut akan diselenggarakan pada:</p>

            <table className="w-full text-xs sm:text-sm ml-4">
              <tbody>
                <tr>
                  <td className="w-28 py-0.5 font-semibold">Hari, tanggal</td>
                  <td>: {fmtDayDate(examinee.schedule.date)}</td>
                </tr>
                <tr>
                  <td className="py-0.5 font-semibold">Waktu</td>
                  <td>: {examinee.schedule.time} WIB</td>
                </tr>
                <tr>
                  <td className="py-0.5 font-semibold">Tempat</td>
                  <td>: {examinee.schedule.room}</td>
                </tr>
              </tbody>
            </table>

            <p className="leading-relaxed">
              Bersama surat ini kami lampirkan <i>draft</i> skripsi mahasiswa yang bersangkutan.
              <br />
              Atas perhatian, kami ucapkan terima kasih.
            </p>

            <div className="pt-2 space-y-2">
              <p className="font-bold">Ka. Prodi Informatika,</p>
              <div
                className={`inline-flex items-center gap-1.5 rounded border border-dashed px-3 py-1.5 font-sans text-[11px] font-bold ${
                  suratMeta.digitalSigned
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                    : 'border-amber-500 bg-amber-50 text-amber-800'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {suratMeta.digitalSigned
                  ? 'TTD DIGITAL TERVERIFIKASI · Aset Prodi'
                  : 'MENUNGGU TTD DIGITAL PRODI'}
              </div>
              <p className="font-bold">{suratMeta.prodiSignerName}</p>
              <p className="text-xs italic pt-1">
                Tembusan:
                <br />
                Arsip
              </p>
            </div>
          </div>
        </Card>
      </div>
    </Page>
  );
}
