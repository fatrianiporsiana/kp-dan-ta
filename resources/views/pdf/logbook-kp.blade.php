<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Logbook Kegiatan Harian</title>
    <style>
        @page { margin: 20mm 18mm 18mm; }
        body { font-family: "DejaVu Serif", serif; font-size: 10.5pt; color: #111; }
        h1 { text-align: center; font-size: 13pt; margin: 0; }
        h1 i { font-style: italic; }
        .sub { text-align: center; font-size: 9.5pt; margin: 4px 0 16px; }
        .info td { padding: 2px 0; vertical-align: top; }
        .info td.label { width: 32%; font-weight: bold; }
        .info td.titik { width: 3%; font-weight: bold; }
        table { width: 100%; border-collapse: collapse; }
        .entri { margin-top: 12px; }
        .entri th, .entri td { border: 1px solid #222; padding: 5px 6px; vertical-align: top; }
        .entri th { font-weight: bold; text-align: center; }
        .entri td.tgl { width: 16%; white-space: nowrap; }
        .entri td.paraf { width: 11%; text-align: center; vertical-align: middle; }
        .paraf-img { max-height: 22px; max-width: 56px; display: inline-block; }
        .ttd { margin-top: 26px; width: 42%; margin-left: 58%; }
        .ttd .ruang { height: 55px; }
        .ttd-img { max-height: 48px; max-width: 140px; display: block; margin: 4px 0; }
        .footer { position: fixed; bottom: -8mm; left: 0; right: 0; font-size: 8pt; color: #555; }
    </style>
</head>
<body>
    <div class="footer">PEDOMAN MAGANG IDUKA MBKM FT-UTAMA</div>

    <h1><i>LOGBOOK</i> KEGIATAN HARIAN</h1>
    <div class="sub">
        (digabung &amp; dikirim setiap akhir minggu ke dalam sistem <i>eLearning</i><br>
        pada setiap dosen pembina mata kuliah) (Form M5)
    </div>

    <table class="info">
        <tr><td class="label">Nama mahasiswa</td><td class="titik">:</td><td><b>{{ $mahasiswa?->name }}</b></td></tr>
        <tr><td class="label">NIM</td><td class="titik">:</td><td><b>{{ $mahasiswa?->nomor_induk }}</b></td></tr>
        <tr><td class="label">Bidang Kerja</td><td class="titik">:</td><td><b>{{ $bidangKerja }}</b></td></tr>
    </table>

    <table class="entri">
        <thead>
            <tr>
                <th>Tanggal</th>
                <th>Deskripsi Kegiatan</th>
                <th>Proses penyelesaian</th>
                <th>Luaran/Hasil</th>
                <th>Paraf</th>
            </tr>
        </thead>
        <tbody>
            @foreach ($entri as $item)
                <tr>
                    <td class="tgl">{{ $tanggal($item->tanggal) }}</td>
                    <td>{{ $item->deskripsi_kegiatan }}</td>
                    <td>{{ $item->proses_penyelesaian }}</td>
                    <td>{{ $item->luaran_hasil }}</td>
                    <td class="paraf">
                        @if ($item->paraf_applied && !empty($parafDataUri))
                            <img src="{{ $parafDataUri }}" alt="Paraf" class="paraf-img" />
                        @endif
                    </td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <div class="ttd">
        Ttd/paraf,
        @if (!empty($parafDataUri))
            <img src="{{ $parafDataUri }}" alt="Tanda Tangan" class="ttd-img" />
        @else
            <div class="ruang"></div>
        @endif
        {{ $pembimbingKampus }}
    </div>
</body>
</html>
