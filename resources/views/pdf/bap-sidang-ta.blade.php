@php
    $angka = fn ($n) => $n === null ? '' : rtrim(rtrim(number_format((float) $n, 2, ',', '.'), '0'), ',');
    $judulUjian = 'UJIAN SIDANG ' . strtoupper($ta->jalur === 'jurnal' ? 'Jurnal' : 'Skripsi');
    $subjudul = 'Prodi ' . $prodi . ' - ' . $universitas;
    $komponen = $skema->komponen;
@endphp
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Berita Acara Sidang</title>
    <style>
        @page { margin: 16mm 16mm 16mm; }
        body { font-family: "DejaVu Sans", sans-serif; font-size: 9.5pt; color: #111; }
        .kop { width: 100%; border-bottom: 2px solid #222; margin-bottom: 12px; }
        .kop td { vertical-align: middle; }
        .kop .prodi { font-weight: bold; font-size: 12pt; }
        .kop .alamat { font-size: 8.5pt; }
        .judul { text-align: center; font-weight: bold; margin: 6px 0 12px; line-height: 1.45; }
        .draft { text-align: center; color: #b00020; font-weight: bold; margin-bottom: 8px; }
        .baru { page-break-before: always; }
        table { width: 100%; border-collapse: collapse; }
        .data td { padding: 3px 4px; vertical-align: top; }
        .data td.label { width: 30%; }
        .data td.titik { width: 2%; }
        .grid th, .grid td { border: 1px solid #222; padding: 4px 5px; vertical-align: top; }
        .grid th { background: #e8e8e8; text-align: center; }
        .tengah { text-align: center; }
        .kecil { font-size: 8pt; }
        .coret { text-decoration: line-through; color: #777; }
        .pilih { font-weight: bold; text-decoration: underline; }
        .ttd td { width: 50%; text-align: center; vertical-align: top; padding-top: 8px; }
        .ruang { height: 52px; }
        .kelompok td { font-weight: bold; background: #f4f4f4; }
    </style>
</head>
<body>

{{-- ===================== HALAMAN 1: DATA PESERTA ===================== --}}
<table class="kop">
    <tr>
        <td style="width: 70px;">@if ($logo)<img src="{{ $logo }}" style="width: 60px; height: 60px;">@endif</td>
        <td>
            <div class="prodi">PRODI. {{ strtoupper($prodi) }}</div>
            <div class="alamat">{{ $alamatProdi }}<br>Tlp. {{ $teleponProdi }} &nbsp; {{ $websiteProdi }}</div>
        </td>
    </tr>
</table>

@if ($draft)<div class="draft">DRAFT (hasil sidang belum ditetapkan)</div>@endif

<div class="judul">DATA PESERTA<br>{{ $judulUjian }}<br>{{ $subjudul }}<br>Smt. {{ $semester }}</div>

<p><b>DATA PRIBADI</b></p>
<table class="data">
    <tr><td class="label">NPM</td><td class="titik">:</td><td>{{ $mahasiswa?->nomor_induk }}</td></tr>
    <tr><td class="label">Nama</td><td class="titik">:</td><td>{{ $mahasiswa?->name }}</td></tr>
    <tr><td class="label">Tempat, Tgl. Lahir</td><td class="titik">:</td><td>{{ $ta->tempat_lahir }}, {{ $tanggalLahir }}</td></tr>
    <tr><td class="label">Alamat di {{ $kota }}</td><td class="titik">:</td><td>{{ $sidang->alamat ?? $ta->alamat }}</td></tr>
    <tr><td class="label">Judul Tugas Akhir</td><td class="titik">:</td><td>{{ $sidang->judul_ta }}</td></tr>
    <tr><td class="label">Pembimbing I</td><td class="titik">:</td><td>{{ $pembimbing1 }}</td></tr>
    <tr><td class="label">Pembimbing II</td><td class="titik">:</td><td>{{ $pembimbing2 }}</td></tr>
    <tr><td class="label">IPK Pra Sidang</td><td class="titik">:</td><td>{{ $sidang->ipk ?? $ta->ipk }}</td></tr>
</table>
<p style="margin-top: 18px;">{{ $kota }}, {{ $tanggalSidang }}</p>

{{-- ===================== HALAMAN 2: BERITA ACARA ===================== --}}
<div class="baru">
    <div class="judul">BERITA ACARA &amp; REKAPITULASI PENILAIAN<br>{{ $judulUjian }}<br>{{ $subjudul }}<br>Smt. {{ $semester }}</div>

    <p>Pada hari <b>{{ $hari }}</b> ini, tanggal <b>{{ $tanggalSidang }}</b> telah berlangsung {{ ucwords(strtolower($judulUjian)) }}:</p>

    <table class="data">
        <tr><td class="label">Nama / NIM</td><td class="titik">:</td><td><b>{{ $mahasiswa?->name }}</b> / {{ $mahasiswa?->nomor_induk }}</td></tr>
        <tr><td class="label">Pembimbing I</td><td class="titik">:</td><td>{{ $pembimbing1 }}</td></tr>
        <tr><td class="label">Pembimbing II</td><td class="titik">:</td><td>{{ $pembimbing2 }}</td></tr>
        @foreach ([0, 1, 2] as $i)
            <tr><td class="label">Penguji {{ ['I', 'II', 'III'][$i] }}</td><td class="titik">:</td><td>{{ $penguji[$i] ?? '' }}</td></tr>
        @endforeach
    </table>

    <p>Dengan mempertimbangkan aspek-aspek penilaian: (1) Presentasi, (2) Nilai Logika Menjawab Pertanyaan,
        (3) Substansi Tugas Akhir, dan (4) Sikap, dan dengan rekapitulasi penilaian sebagai berikut:</p>

    <table class="grid">
        <tr><th>PENILAI</th><th>NILAI</th><th>BOBOT</th><th>NILAI x BOBOT</th></tr>
        @foreach ($rekap as $baris)
            <tr>
                <td>{{ $baris['label'] }} <span class="kecil">({{ $baris['nama'] }})</span></td>
                <td class="tengah">{{ $angka($baris['nilai']) }}</td>
                <td class="tengah">{{ $angka($baris['bobot']) }}%</td>
                <td class="tengah">{{ $angka($baris['nilai_x_bobot']) }}</td>
            </tr>
        @endforeach
        <tr>
            <td><b>Nilai Akhir</b></td><td></td><td></td>
            <td class="tengah"><b>{{ $angka($nilaiAkhir) }}</b></td>
        </tr>
    </table>

    <p>maka yang bersangkutan dinyatakan:</p>
    <p class="tengah">
        @foreach ($keputusan as $kode => $label)
            <span class="{{ $hasil ? ($hasil->keputusan === $kode ? 'pilih' : 'coret') : '' }}">{{ $label }}</span>@if (!$loop->last) / @endif
        @endforeach
    </p>
    <p class="tengah">dengan nilai :
        @foreach ($skala as [$batas, $huruf])
            <span class="{{ $hasil ? ($hasil->huruf === $huruf ? 'pilih' : 'coret') : '' }}">{{ $huruf }}</span>@if (!$loop->last) / @endif
        @endforeach
    </p>
    <p>Revisi diselesaikan paling lambat tanggal <b>{{ $batasRevisi ?? '______________' }}</b><br>
        Apabila Revisi tidak dapat diselesaikan pada tanggal tersebut, maka dinyatakan Tidak Lulus</p>

    <table class="ttd">
        <tr>
            <td><b>Ketua Sidang,</b><div class="ruang"></div><b>{{ $pembimbing1 }}</b></td>
            <td><b>Sekretaris Sidang,</b><div class="ruang"></div>______________________</td>
        </tr>
        <tr>
            <td colspan="2"><b>Mengetahui:<br>Ketua Prodi,</b><div class="ruang"></div><b>{{ $namaKaprodi }}</b></td>
        </tr>
    </table>

    <p class="kecil"><i>Catatan: Skala Penilaian</i></p>
    <table class="grid kecil" style="width: 50%;">
        <tr><th>INTERVAL PENILAIAN</th><th>HURUF</th></tr>
        @foreach ($skala as $i => [$batas, $huruf])
            <tr>
                <td>Nilai {{ $i === 0 ? '85 - 100' : number_format($batas, 0) . ' - ' . number_format($skala[$i - 1][0] - 0.01, 2) }}</td>
                <td class="tengah">{{ $huruf }}</td>
            </tr>
        @endforeach
        <tr><td>Nilai &lt; 55</td><td class="tengah">-</td></tr>
    </table>
</div>

{{-- ===================== LEMBAR PENILAIAN PER PENILAI ===================== --}}
@foreach ($lembar as $penilai)
    @php
        $isi = $penilai['lembar'];
        $nilai = $isi?->nilai_komponen ?? [];
        $kelompokSebelumnya = null;
    @endphp
    <div class="baru">
        <div class="judul">LEMBAR PENILAIAN<br>{{ $judulUjian }}<br>{{ $subjudul }}<br>Smt. {{ $semester }}</div>

        <table class="data">
            <tr><td class="label">Nama Mahasiswa</td><td class="titik">:</td><td>{{ $mahasiswa?->name }}</td></tr>
            <tr><td class="label">NIM</td><td class="titik">:</td><td>{{ $mahasiswa?->nomor_induk }}</td></tr>
            <tr><td class="label">Pembimbing I</td><td class="titik">:</td><td>{{ $pembimbing1 }}</td></tr>
            <tr><td class="label">Penilai</td><td class="titik">:</td><td>{{ $penilai['nama'] }}</td></tr>
            <tr><td class="label">Posisi</td><td class="titik">:</td><td>{{ $penilai['label'] }}</td></tr>
        </table>

        <table class="grid" style="margin-top: 8px;">
            <tr><th style="width: 14%;">Aspek</th><th>Komponen Penilaian</th><th style="width: 12%;">Nilai (1-5)</th></tr>
            @foreach (['isi' => 'Isi', 'sikap' => 'Sikap Ilmiah'] as $aspek => $labelAspek)
                @php $daftar = $komponen->where('aspek', $aspek)->values(); @endphp
                @foreach ($daftar as $i => $k)
                    @if ($k->kelompok && $k->kelompok !== $kelompokSebelumnya)
                        @php $kelompokSebelumnya = $k->kelompok; @endphp
                        <tr class="kelompok">
                            <td>{{ $i === 0 ? $labelAspek : '' }}</td>
                            <td colspan="2">{{ $k->kelompok }}:</td>
                        </tr>
                    @endif
                    <tr>
                        <td><b>{{ (!$k->kelompok && $i === 0) ? $labelAspek : '' }}</b></td>
                        <td>{{ $k->nama }}</td>
                        <td class="tengah">{{ $nilai[$k->kode] ?? '' }}</td>
                    </tr>
                @endforeach
                <tr>
                    <td></td>
                    <td><b>Sub Total Nilai Aspek {{ $labelAspek }}</b></td>
                    <td class="tengah"><b>{{ $isi ? ($aspek === 'isi' ? $isi->subtotal_isi : $isi->subtotal_sikap) : '' }}</b></td>
                </tr>
            @endforeach
        </table>

        <table class="grid" style="margin-top: 10px; width: 70%;">
            <tr><th>Aspek</th><th>Nilai</th><th>Bobot</th><th>Nilai x Bobot</th></tr>
            <tr>
                <td>Isi <span class="kecil">(100/70 x subtotal)</span></td>
                <td class="tengah">{{ $isi ? $angka($isi->nilai_isi) : '' }}</td>
                <td class="tengah">60%</td>
                <td class="tengah">{{ $isi ? $angka($isi->nilai_isi * 0.6) : '' }}</td>
            </tr>
            <tr>
                <td>Sikap Ilmiah <span class="kecil">(100/20 x subtotal)</span></td>
                <td class="tengah">{{ $isi ? $angka($isi->nilai_sikap) : '' }}</td>
                <td class="tengah">40%</td>
                <td class="tengah">{{ $isi ? $angka($isi->nilai_sikap * 0.4) : '' }}</td>
            </tr>
            <tr>
                <td colspan="3"><b>Total</b></td>
                <td class="tengah"><b>{{ $isi ? $angka($isi->nilai_total) : '' }}</b></td>
            </tr>
        </table>

        <table class="ttd" style="width: 45%; margin-left: 55%;">
            <tr><td>Penilai,<div class="ruang"></div><b>{{ $penilai['nama'] }}</b></td></tr>
        </table>
    </div>
@endforeach

{{-- ===================== REKAP PERBAIKAN PER PENGUJI ===================== --}}
@foreach ($perbaikan as $penguji)
    <div class="baru">
        <div class="judul">REKAPITULASI PERBAIKAN {{ $judulUjian }}<br>PRODI {{ strtoupper($prodi) }} - {{ strtoupper($universitas) }}<br>Semester {{ $semester }}</div>

        <table class="data">
            <tr><td class="label"><b>Nama</b></td><td class="titik">:</td><td>{{ $mahasiswa?->name }}</td></tr>
            <tr><td class="label"><b>NIM</b></td><td class="titik">:</td><td>{{ $mahasiswa?->nomor_induk }}</td></tr>
            <tr><td class="label"><b>Judul</b></td><td class="titik">:</td><td>{{ $sidang->judul_ta }}</td></tr>
            <tr><td class="label"><b>Tgl. Sidang</b></td><td class="titik">:</td><td>{{ $tanggalSidang }}</td></tr>
        </table>

        <table class="grid" style="margin-top: 10px;">
            <tr><th style="width: 20%;">BAB/BAGIAN</th><th>KEBUTUHAN PERBAIKAN</th></tr>
            @foreach ($bab as $kode => $label)
                <tr>
                    <td style="height: 46px;"><b>{{ $label }}</b></td>
                    <td>{!! nl2br(e(trim($penguji['per_bab'][$kode] ?? ''))) !!}</td>
                </tr>
            @endforeach
        </table>

        <table class="ttd" style="width: 45%; margin-left: 55%;">
            <tr><td>{{ $kota }},<br><b>{{ $penguji['label'] }},</b><div class="ruang"></div><b>{{ $penguji['nama'] }}</b></td></tr>
        </table>
    </div>
@endforeach

</body>
</html>
