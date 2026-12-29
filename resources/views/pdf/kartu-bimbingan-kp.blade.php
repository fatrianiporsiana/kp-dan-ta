<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Kartu Bimbingan {{ $singkatan }}</title>
    <style>
        @page { margin: 16mm 18mm; }
        body { font-family: "DejaVu Sans", sans-serif; font-size: 10pt; color: #111; }
        .kop { text-align: center; margin-bottom: 18px; }
        .kop .univ { font-family: "DejaVu Serif", serif; font-size: 12.5pt; letter-spacing: .5px; }
        .kop .prodi { font-size: 11.5pt; }
        h1 { text-align: center; font-size: 14pt; color: #1f3b57; margin: 0 0 14px; }
        table { width: 100%; border-collapse: collapse; }
        .data td { border: 1.2px solid #222; padding: 9px 10px; vertical-align: middle; }
        .data td.label { width: 36%; background: #c9d3c3; }
        .kotak { width: 78%; margin: 18px auto 0; }
        .kotak td, .kotak th { border: 1.2px solid #222; text-align: center; }
        .kotak th { background: #c9d3c3; font-weight: normal; padding: 6px; }
        .kotak th.oranye { background: #f0c46e; font-size: 9pt; }
        .kotak .isi { height: 60px; vertical-align: middle; }
        .kotak .isi-besar { height: 85px; }
        .judul-kotak { font-weight: bold !important; font-size: 10.5pt; }
        .catatan-kotak { text-align: justify !important; font-size: 8.8pt; font-style: italic; padding: 7px 9px; }
        .versi { text-align: right; font-size: 8pt; font-style: italic; margin-top: 26px; }
        .halaman-baru { page-break-before: always; }
        .catatan td, .catatan th { border: 1.2px solid #222; padding: 0 6px; height: 27px; }
        .catatan th { background: #c9d3c3; height: 34px; font-family: "DejaVu Serif", serif; }
        .catatan td.no { width: 8%; text-align: center; font-family: "DejaVu Serif", serif; }
        .catatan td.tgl { width: 12%; }
        .catatan td.paraf { width: 22%; }
        .persetujuan { text-align: center; font-weight: bold; margin: 14px 0 6px; }
        .ttd td { width: 50%; vertical-align: top; padding-top: 4px; }
        .garis { margin-top: 58px; border-top: 1px solid #222; width: 80%; }
        .kanan .garis { margin-left: 20%; }
        .kecil { font-size: 9pt; }
    </style>
</head>
<body>
    {{-- ================= HALAMAN 1: KARTU ================= --}}
    <div class="kop">
        @if ($logo)
            <img src="{{ $logo }}" alt="Logo" style="width: 62px; height: 62px; margin-bottom: 4px;"><br>
        @endif
        <div class="univ">{{ strtoupper($universitas) }}</div>
        <div class="prodi">Program Studi {{ $prodiLengkap }}</div>
    </div>

    <h1>KARTU BIMBINGAN {{ $kegiatan }}</h1>

    <table class="data">
        <tr><td class="label">Nama Mahasiswa</td><td>{{ $mahasiswa?->name }}</td></tr>
        <tr><td class="label">N I M</td><td>{{ $mahasiswa?->nomor_induk }}</td></tr>
        <tr>
            <td class="label" style="height: 70px;">Alamat Mahasiswa</td>
            <td>
                {{ $pendaftaran->alamat }}<br>
                <span class="kecil">Telp. {{ $pendaftaran->nomor_telepon }}<br>e-mail {{ $pendaftaran->email_widyatama }}</span>
            </td>
        </tr>
        <tr><td class="label" style="height: 48px;">Topik / Judul {{ $singkatan }}</td><td>{{ $judul }}</td></tr>
        <tr>
            <td class="label">Pembimbing Kampus / NID</td>
            <td>@if ($pembimbing){{ $pembimbing->name }} / {{ $pembimbing->nomor_induk }}@endif</td>
        </tr>
        @if ($coPembimbing)
            <tr><td class="label">Co. Pembimbing / NID</td><td>{{ $coPembimbing->name }} / {{ $coPembimbing->nomor_induk }}</td></tr>
        @endif
    </table>

    <table class="kotak">
        <tr>
            <th style="width: 50%">BATAS WAKTU BIMBINGAN</th>
            <th>PENGESAHAN PROGRAM STUDI</th>
        </tr>
        <tr>
            <td class="isi">{{ $batasWaktu }}</td>
            <td class="isi"></td>
        </tr>
    </table>

    <table class="kotak">
        <tr><th colspan="2" class="judul-kotak">MELANJUTKAN BIMBINGAN</th></tr>
        <tr>
            <th class="oranye" style="width: 50%">REKOMENDASI DOSEN<br>PEMBIMBING KAMPUS</th>
            <th class="oranye">PERSETUJUAN<br>PEMBIMBING KAMPUS</th>
        </tr>
        <tr>
            <td class="isi isi-besar"></td>
            <td class="isi isi-besar"></td>
        </tr>
        <tr>
            <td colspan="2" class="catatan-kotak">
                <b>Untuk perpanjangan bimbingan</b>, mahasiswa harus mengajukan perpanjangan ke pembimbing dan
                meminta persetujuan/acc pada kolom diatas. Selanjutnya mengirimkan <b>scan kartu bimbingan bolak balik,
                FRS semester berjalan (mencantumkan tugas akhir), dan histori pembayaran</b> ke email Prodi. Setelah itu
                akan dibuatkan kartu bimbingan ke 2. Kartu bimbingan harap selalu dijaga <b>(jangan rusak/hilang)</b>
                karena nanti dikumpulkan kembali setelah sidang.
            </td>
        </tr>
    </table>

    @if ($singkatan === 'KP')
        <div class="versi">Versi/Revisi : 1/3<br>Tanggal : 7/9/26</div>
    @endif

    {{-- ================= HALAMAN 2: CATATAN BIMBINGAN ================= --}}
    <div class="halaman-baru">
        <h1>CATATAN BIMBINGAN {{ $kegiatan }}</h1>

        <table class="catatan">
            <tr>
                <th>NO.</th>
                <th>T G L</th>
                <th>POKOK BAHASAN</th>
                <th class="kecil">PARAF<br>PEMBIMBING<br>KAMPUS</th>
            </tr>
            @for ($i = 1; $i <= $jumlahBaris; $i++)
                <tr>
                    <td class="no">{{ str_pad((string) $i, 2, '0', STR_PAD_LEFT) }}.</td>
                    <td class="tgl"></td>
                    <td></td>
                    <td class="paraf"></td>
                </tr>
            @endfor
        </table>

        <div class="persetujuan">PERSETUJUAN PENYELESAIAN BIMBINGAN {{ $singkatan }}</div>

        <table class="ttd">
            <tr>
                <td></td>
                <td style="padding-left: 30px;">{{ $kota }}, ______________________</td>
            </tr>
            <tr>
                <td>Menyetujui :<br>Sek.Prodi {{ $prodi }},<div class="garis"></div></td>
                <td class="kanan" style="text-align: center;">Dosen Pembimbing Kampus,<div class="garis"></div></td>
            </tr>
        </table>

        <p class="kecil" style="margin-top: 26px;">
            <u>Catatan :</u><br>
            Kartu Bimbingan ini diserahkan kembali ke jurusan setelah pelaksanaan {{ $singkatan }} <b>dinyatakan selesai</b> oleh
            pembimbing dan laporan sudah dijilid, disertai dengan <b>CD berisi program dan laporan {{ $singkatan }}</b> dgn label yang
            berisi: nim, nama, judul {{ $singkatan }}, dan nama pembimbing kampus (ditandatangan)
        </p>
    </div>
</body>
</html>
