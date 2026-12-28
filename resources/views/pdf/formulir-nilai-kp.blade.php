@php
    $angka = fn ($n) => $n === null ? '' : rtrim(rtrim(number_format((float) $n, 2, ',', '.'), '0'), ',');
    $hurufAkhir = $penilaian->status_khusus ?: $penilaian->huruf;
    $jumlahKomponen = count($komponen);
@endphp
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Formulir Nilai Laporan Kerja Praktek</title>
    <style>
        @page { margin: 16mm 18mm; }
        body { font-family: "DejaVu Sans", Arial, sans-serif; font-size: 9.5pt; color: #111; line-height: 1.35; }
        h1 { font-size: 13pt; text-align: center; margin: 0 0 12px; color: #002060; letter-spacing: .3px; }
        .draft { text-align: center; color: #b00020; font-weight: bold; margin: -6px 0 10px; font-size: 9pt; }
        table { width: 100%; border-collapse: collapse; }
        .info td { border: 1px solid #111; padding: 5px 8px; vertical-align: middle; }
        .info td.label { width: 28%; }
        .info td.sublabel { width: 14%; }
        .kaprodi-wrap { margin-top: 12px; width: 48%; }
        .kaprodi-space { height: 48px; }
        .diisi-note { text-align: right; color: #1f4e79; font-size: 8.5pt; margin: 8px 0 3px; }
        .nilai td, .nilai th { border: 1px solid #111; padding: 5px 7px; vertical-align: middle; }
        .bg-soft { background: #e8f1fa; }
        .angka { width: 18%; text-align: center; font-weight: bold; }
        .te-table { width: 100%; background: #fff; border-collapse: collapse; }
        .te-table td, .skala td, .skala th { border: 1px solid #111; padding: 2px 5px; font-size: 8pt; }
        .te-table td.kode { width: 22px; text-align: center; font-weight: bold; }
        .skala td, .skala th { text-align: center; background: #fce4d6; }
        .ttd-dosen { margin-top: 14px; width: 42%; margin-left: 56%; }
        .ttd-space { height: 50px; }
        .ttd-img { max-height: 46px; max-width: 140px; display: block; margin: 2px 0; }
        .footer-note { margin-top: 16px; font-size: 8pt; color: #1f4e79; }
    </style>
</head>
<body>
    <h1>FORMULIR NILAI LAPORAN KERJA PRAKTEK</h1>
    @if ($draft)
        <div class="draft">DRAFT (nilai belum final)</div>
    @endif

    <table class="info">
        <tr>
            <td class="label" colspan="2">Nama Mahasiswa / N I M</td>
            <td>{{ $mahasiswa?->name }}/{{ $mahasiswa?->nomor_induk }}</td>
        </tr>
        <tr>
            <td class="label" colspan="2">Alamat Mahasiswa</td>
            <td>
                {{ $pendaftaran->alamat }}<br>
                <b>Telp. :</b> {{ $pendaftaran->nomor_telepon }}<br>
                <b>e-mail :</b> {{ $pendaftaran->email_widyatama }}
            </td>
        </tr>
        <tr>
            <td class="label" colspan="2">Topik / Judul KP</td>
            <td><i>{{ $pendaftaran->judul_kp }}</i></td>
        </tr>
        <tr>
            <td class="label" colspan="2">Tempat KP</td>
            <td>{{ $pendaftaran->nama_perusahaan }}@if ($pendaftaran->kota), {{ $pendaftaran->kota }}@endif</td>
        </tr>
        <tr>
            <td class="label" rowspan="2">Pembimbing</td>
            <td class="sublabel">Kampus</td>
            <td>{{ $pembimbingKampus }}</td>
        </tr>
        <tr>
            <td class="sublabel">Lapangan</td>
            <td>{{ $pendaftaran->pembimbing_lapangan }}</td>
        </tr>
        <tr>
            <td class="label" colspan="2">Batas Waktu Bimbingan</td>
            <td>{{ $tanggal($penilaian->batas_waktu_bimbingan) ?: 'Di isi otomatis' }}</td>
        </tr>
    </table>

    <div class="kaprodi-wrap">
        {{ $kota }}, {{ $tanggalCetak }}<br>
        Ka. Prodi. {{ $prodi ?: 'Informatika' }},
        @if (!empty($kaprodiSignatureDataUri))
            <img src="{{ $kaprodiSignatureDataUri }}" alt="Tanda Tangan Kaprodi" class="ttd-img" />
        @else
            <div class="kaprodi-space"></div>
        @endif
        <u>{{ $namaKaprodi }}</u>
    </div>

    <div class="diisi-note">Diisi oleh pembimbing kampus</div>

    @php
        $persenSatu = $jumlahKomponen > 0 ? $komponen[0]['persen'] ?? null : null;
    @endphp
    <table class="nilai">
        @foreach ($komponen as $idx => $item)
            <tr>
                @if ($idx === 0)
                    <td class="bg-soft" rowspan="{{ $jumlahKomponen + 1 }}" style="width: 34%; vertical-align: top;">
                        <div style="text-align: center; font-size: 10pt;">
                            NILAI KERJA PRAKTEK<br>
                            ( dalam angka )
                        </div>
                        <br>
                        :<br><br>
                        @if ($formatKurikulum2019 && $jumlahKomponen >= 2)
                            ( {{ $angka($komponen[0]['persen'] ?? 60) }} % Komponen a + {{ $angka($komponen[1]['persen'] ?? 40) }} % Komponen b )
                        @else
                            ( Rata-rata {{ $jumlahKomponen }} Komponen @ {{ $angka($persenSatu) }}% )
                        @endif
                        <br>:
                    </td>
                @endif
                <td style="width: 48%;">
                    {{ $item['nama'] }}
                    <span style="color: #475569; font-size: 8pt;">({{ $angka($item['persen'] ?? null) }}%)</span>
                </td>
                <td class="angka">{{ $angka($item['nilai']) }}</td>
            </tr>
        @endforeach
        <tr>
            <td class="bg-soft">
                <b>
                    @if ($formatKurikulum2019 && $jumlahKomponen >= 2)
                        {{ $angka($komponen[0]['persen'] ?? 60) }} % Komponen A + {{ $angka($komponen[1]['persen'] ?? 40) }} % Komponen B
                    @else
                        Nilai Akhir Kerja Praktek ({{ $jumlahKomponen }} Komponen)
                    @endif
                </b>
            </td>
            <td class="angka">{{ $angka($penilaian->nilai_akhir) }}</td>
        </tr>
        <tr>
            <td class="bg-soft" style="vertical-align: top;">
                <div style="text-align: center; font-size: 10pt; margin-bottom: 6px;">
                    NILAI KERJA PRAKTEK<br>
                    <span style="font-size: 8.5pt;">( dalam huruf )</span>
                </div>
                <table class="te-table">
                    <tr>
                        <td class="kode">T</td>
                        <td>jika pelaksanaan KP <u>belum selesai</u> &amp; batas waktu bimbingan telah terlampaui.</td>
                    </tr>
                    <tr>
                        <td class="kode">E</td>
                        <td>Jika proses bimbingan <u>tdk terjadi</u> selama batas waktu bimbingan.</td>
                    </tr>
                </table>
            </td>
            <td colspan="2" style="vertical-align: top;">
                <table style="width: 100%; border-collapse: collapse;">
                    <tr>
                        <td style="border: none; padding: 0; width: 64%;">
                            <table class="skala">
                                <tr>
                                    <th style="font-size: 8pt;">NILAI ANGKA</th>
                                    <th style="font-size: 8pt;">NILAI HURUF</th>
                                </tr>
                                @foreach ($skala as $i => [$batas, $huruf])
                                    <tr>
                                        <td>{{ $i === 0 ? '85 – 100' : number_format($batas, 0) . ' – ' . number_format($skala[$i - 1][0] - 0.01, 2, ',', '') }}</td>
                                        <td><b>{{ $huruf }}</b></td>
                                    </tr>
                                @endforeach
                            </table>
                        </td>
                        <td style="border: none; text-align: center; vertical-align: middle; font-size: 20pt; font-weight: bold;">
                            {{ $hurufAkhir }}
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
        <tr>
            <td>Tgl. Penyerahan Laporan</td>
            <td colspan="2">{{ $tanggal($penilaian->tanggal_penyerahan_laporan) ?: 'di isi otomatis' }}</td>
        </tr>
        @if ($penilaian->catatan)
            <tr>
                <td colspan="3"><b>Catatan:</b> {{ $penilaian->catatan }}</td>
            </tr>
        @endif
    </table>

    <div class="ttd-dosen">
        {{ $kota }}, {{ $tanggalCetak }}<br><br>
        Menyetujui,<br>
        Pembimbing Kampus,
        @if (!empty($dosenSignatureDataUri))
            <img src="{{ $dosenSignatureDataUri }}" alt="Tanda Tangan Dosen" class="ttd-img" />
        @else
            <div class="ttd-space"></div>
        @endif
        <u>{{ $pembimbingKampus }}</u>
    </div>

    <p class="footer-note">
        Formulir ini ( yang telah diisi oleh pembimbing ) diserahkan kembali ke jurusan setelah pelaksanaan KP
        <u>dinyatakan selesai</u> atau jika sudah melewati batas waktu bimbingan.
    </p>
</body>
</html>
