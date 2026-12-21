@php
    $angka = fn ($n) => $n === null ? '' : rtrim(rtrim(number_format((float) $n, 2, ',', '.'), '0'), ',');
    $hurufAkhir = $penilaian->status_khusus ?: $penilaian->huruf;
@endphp
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Formulir Nilai KP</title>
    <style>
        @page { margin: 22mm 18mm; }
        body { font-family: "DejaVu Sans", sans-serif; font-size: 10.5pt; color: #111; }
        h1 { font-size: 13pt; text-align: center; margin: 0 0 14px; letter-spacing: .5px; }
        .draft { text-align: center; color: #b00020; font-weight: bold; margin: -8px 0 10px; }
        table { width: 100%; border-collapse: collapse; }
        td, th { vertical-align: top; padding: 5px 6px; }
        .info td { border-bottom: 1px solid #ccc; }
        .info td.label { width: 32%; font-weight: bold; }
        .nilai td, .nilai th { border: 1px solid #333; }
        .nilai th { background: #eee; text-align: left; }
        .angka { width: 22%; text-align: center; }
        .skala td { border: none; padding: 1px 6px; font-size: 9.5pt; }
        .ttd { margin-top: 18px; width: 45%; }
        .ttd.kanan { margin-left: 55%; }
        .ttd .ruang { height: 55px; }
        .kecil { font-size: 9pt; color: #333; }
        .catatan { margin-top: 16px; font-size: 9pt; font-style: italic; }
    </style>
</head>
<body>
    <h1>FORMULIR NILAI LAPORAN KERJA PRAKTEK</h1>
    @if ($draft)
        <div class="draft">DRAFT (nilai belum final)</div>
    @endif

    <table class="info">
        <tr>
            <td class="label">Nama Mahasiswa / NIM</td>
            <td>{{ $mahasiswa?->name }} / {{ $mahasiswa?->nomor_induk }}</td>
        </tr>
        <tr>
            <td class="label">Alamat Mahasiswa</td>
            <td>
                {{ $pendaftaran->alamat }}<br>
                <span class="kecil"><b>Telp.</b> {{ $pendaftaran->nomor_telepon }} &nbsp; <b>e-mail</b> {{ $pendaftaran->email_widyatama }}</span>
            </td>
        </tr>
        <tr>
            <td class="label">Topik / Judul KP</td>
            <td><i>{{ $pendaftaran->judul_kp }}</i></td>
        </tr>
        <tr>
            <td class="label">Tempat KP</td>
            <td>{{ $pendaftaran->nama_perusahaan }}@if ($pendaftaran->kota), {{ $pendaftaran->kota }}@endif</td>
        </tr>
        <tr>
            <td class="label">Pembimbing Kampus</td>
            <td>{{ $pembimbingKampus }}</td>
        </tr>
        <tr>
            <td class="label">Pembimbing Lapangan</td>
            <td>{{ $pendaftaran->pembimbing_lapangan }}</td>
        </tr>
        <tr>
            <td class="label">Batas Waktu Bimbingan</td>
            <td>{{ $tanggal($penilaian->batas_waktu_bimbingan) }}</td>
        </tr>
    </table>

    <div class="ttd kanan">
        {{ $kota }},<br>
        Ka. Prodi. {{ $prodi }},
        <div class="ruang"></div>
        <b>{{ $namaKaprodi }}</b>
    </div>

    <p class="kecil" style="margin-top: 18px;"><i>Diisi oleh pembimbing kampus</i></p>

    <table class="nilai">
        <tr>
            <th colspan="2">NILAI KERJA PRAKTEK (dalam angka) &mdash; {{ $skema->nama }}</th>
        </tr>
        @foreach ($komponen as $item)
            <tr>
                <td>{{ $item['nama'] }}@if ($formatKurikulum2019) <span class="kecil">({{ $angka($item['bobot']) }}%)</span>@endif</td>
                <td class="angka">{{ $angka($item['nilai']) }}</td>
            </tr>
        @endforeach
        <tr>
            <td><b>
                @if ($formatKurikulum2019)
                    60 % Komponen A + 40 % Komponen B
                @else
                    Rata-rata seluruh komponen
                @endif
            </b></td>
            <td class="angka"><b>{{ $angka($penilaian->nilai_akhir) }}</b></td>
        </tr>
        <tr>
            <td>
                <b>NILAI KERJA PRAKTEK (dalam huruf)</b><br>
                <span class="kecil">
                    <b>T</b> jika pelaksanaan KP belum selesai dan batas waktu bimbingan telah terlampaui.<br>
                    <b>E</b> jika proses bimbingan tidak terjadi selama batas waktu bimbingan.
                </span>
                <table class="skala" style="margin-top: 6px;">
                    @foreach ($skala as $i => [$batas, $huruf])
                        <tr>
                            <td>{{ $i === 0 ? '85 – 100' : number_format($batas, 0) . ' – ' . number_format($skala[$i - 1][0] - 0.01, 2, ',', '') }}</td>
                            <td><b>{{ $huruf }}</b></td>
                        </tr>
                    @endforeach
                </table>
            </td>
            <td class="angka" style="font-size: 16pt; vertical-align: middle;"><b>{{ $hurufAkhir }}</b></td>
        </tr>
        <tr>
            <td>Tgl. Penyerahan Laporan</td>
            <td class="angka">{{ $tanggal($penilaian->tanggal_penyerahan_laporan) }}</td>
        </tr>
        @if ($penilaian->catatan)
            <tr>
                <td colspan="2"><b>Catatan:</b> {{ $penilaian->catatan }}</td>
            </tr>
        @endif
    </table>

    <div class="ttd kanan">
        {{ $kota }}, {{ $tanggalCetak }}<br>
        Menyetujui,<br>
        Pembimbing Kampus,
        <div class="ruang"></div>
        <b>{{ $pembimbingKampus }}</b>
    </div>

    <p class="catatan">
        Formulir ini (yang telah diisi oleh pembimbing) diserahkan kembali ke jurusan setelah pelaksanaan KP
        dinyatakan selesai atau jika sudah melewati batas waktu bimbingan.
    </p>
</body>
</html>
