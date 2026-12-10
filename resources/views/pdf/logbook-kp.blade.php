<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Logbook KP</title>
    <style>
        @page { margin: 15mm 14mm; }
        body { font-family: "DejaVu Sans", sans-serif; font-size: 9pt; color: #111; }
        h1 { font-size: 12.5pt; text-align: center; margin: 0 0 10px; }
        table { width: 100%; border-collapse: collapse; }
        .info td { padding: 2px 6px; }
        .info td.label { width: 18%; font-weight: bold; }
        .entri { margin-top: 10px; }
        .entri th, .entri td { border: 1px solid #333; padding: 4px 5px; vertical-align: top; }
        .entri th { background: #eee; font-size: 8.5pt; }
        .tengah { text-align: center; }
        .ttd { margin-top: 18px; width: 40%; margin-left: 60%; }
        .ttd .ruang { height: 50px; }
    </style>
</head>
<body>
    <h1>LOGBOOK KERJA PRAKTEK</h1>

    <table class="info">
        <tr><td class="label">Nama / NIM</td><td>{{ $mahasiswa?->name }} / {{ $mahasiswa?->nomor_induk }}</td></tr>
        <tr><td class="label">Judul KP</td><td>{{ $pendaftaran->judul_kp }}</td></tr>
        <tr><td class="label">Tempat KP</td><td>{{ $pendaftaran->nama_perusahaan }}@if ($pendaftaran->kota), {{ $pendaftaran->kota }}@endif</td></tr>
        <tr><td class="label">Pembimbing Kampus</td><td>{{ $pembimbingKampus }}</td></tr>
        <tr><td class="label">Pembimbing Lapangan</td><td>{{ $pendaftaran->pembimbing_lapangan }}</td></tr>
    </table>

    <table class="entri">
        <thead>
            <tr>
                <th style="width: 3%">No</th>
                <th style="width: 10%">Tanggal</th>
                <th style="width: 12%">Bidang Kerja</th>
                <th>Deskripsi Kegiatan</th>
                <th>Proses Penyelesaian</th>
                <th>Luaran / Hasil</th>
                <th style="width: 10%">PIC</th>
                <th style="width: 10%">Disetujui</th>
            </tr>
        </thead>
        <tbody>
            @foreach ($entri as $i => $item)
                <tr>
                    <td class="tengah">{{ $i + 1 }}</td>
                    <td>{{ $tanggal($item->tanggal) }}</td>
                    <td>{{ $item->bidang_kerja }}</td>
                    <td>{{ $item->deskripsi_kegiatan }}</td>
                    <td>{{ $item->proses_penyelesaian }}</td>
                    <td>{{ $item->luaran_hasil }}</td>
                    <td>{{ $item->nama_pic }}</td>
                    <td>{{ $tanggal($item->verified_at) }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <div class="ttd">
        {{ $kota }}, {{ $tanggalCetak }}<br>
        Pembimbing Kampus,
        <div class="ruang"></div>
        <b>{{ $pembimbingKampus }}</b>
    </div>
</body>
</html>
