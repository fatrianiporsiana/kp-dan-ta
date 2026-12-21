@php
    $isi = fn ($v) => ($v === null || trim((string) $v) === '') ? "\u{00A0}" : $v;
@endphp
<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Formulir Permohonan</title>
    <style>
        @page { margin: 14mm 20mm 14mm 22mm; }
        body { font-family: "DejaVu Sans", sans-serif; font-size: 9.6pt; color: #111; line-height: 1.3; }
        table { border-collapse: collapse; }
        .kop { width: 100%; margin-bottom: 8px; }
        .kop td { vertical-align: top; }
        .kop .prodi { font-weight: bold; font-style: italic; }
        .kop .alamat { font-size: 7.6pt; padding-top: 2px; border-bottom: 1.5px solid #6a8bb5; }
        .kop img.logo-panjang { height: 40px; }
        .logo-tengah { text-align: center; margin-bottom: 6px; }
        .logo-tengah img { height: 42px; }
        .perihal td { vertical-align: top; padding: 0; }
        .blok { margin-top: 7px; }
        .form { width: 100%; margin-top: 4px; }
        .form td { padding: 4px 0 0; vertical-align: bottom; }
        .form td.label { width: 31%; }
        .form td.titik { width: 3%; }
        .garis { border-bottom: 1px solid #333; padding-left: 3px !important; }
        .dalam { width: 100%; }
        .dalam td { padding: 0; vertical-align: bottom; }
        .dalam td.lbl { white-space: nowrap; padding: 0 4px 0 6px; width: 1%; }
        .dalam td.lbl-awal { padding-left: 0; }
        .topik { border-bottom: 1px solid #333; min-height: 14px; margin-top: 4px; padding-left: 3px; }
        ol { margin: 3px 0 0; padding-left: 20px; }
        .ttd-garis { width: 58mm; border-bottom: 1px solid #333; margin-top: 34px; padding-left: 3px; }
        .pemisah { border-top: 1px dotted #333; margin: 8px 0 6px; }
        .kecil { font-size: 8.4pt; }
    </style>
</head>
<body>
    @if ($kopLengkap)
        <table class="kop">
            <tr>
                <td style="width: 60%;">
                    <div class="prodi">PRODI INFORMATIKA</div>
                    <div>FAKULTAS TEKNIK</div>
                    <div>{{ $universitas }}</div>
                </td>
                <td style="text-align: right;">
                    @if ($logoPanjang)<img class="logo-panjang" src="{{ $logoPanjang }}" alt="Logo">@endif
                </td>
            </tr>
            <tr><td colspan="2" class="alamat">{{ $alamatKop }}</td></tr>
        </table>
    @elseif ($logo)
        <div class="logo-tengah"><img src="{{ $logo }}" alt="Logo"></div>
    @endif

    <table class="perihal">
        <tr>
            <td style="width: {{ $kopLengkap ? '13mm' : '36mm' }};">Perihal</td>
            <td style="width: 4mm;">:</td>
            <td>@foreach ($perihal as $baris){{ $baris }}@if (!$loop->last)<br>@endif @endforeach</td>
        </tr>
    </table>

    <div class="blok">
        Kepada Yth.<br>
        @foreach ($kepada as $baris){{ $baris }}<br>@endforeach
    </div>

    <div class="blok">{{ $salam }}<br>Yang bertandatangan di bawah ini :</div>

    <table class="form">
        @foreach ($identitas as $baris)
            <tr>
                <td class="label">{{ $baris['label'] }}</td>
                <td class="titik">{{ $baris['label'] !== '' || !isset($baris['label1']) ? ':' : '' }}</td>
                @if (isset($baris['label2']))
                    <td>
                        <table class="dalam"><tr>
                            @isset($baris['label1'])<td class="lbl lbl-awal">{{ $baris['label1'] }}</td>@endisset
                            <td class="garis" style="width: 48%;">{{ $isi($baris['nilai'] ?? null) }}</td>
                            <td class="lbl">{{ $baris['label2'] }}</td>
                            <td class="garis">{{ $isi($baris['nilai2'] ?? null) }}</td>
                        </tr></table>
                    </td>
                @else
                    <td class="garis">{{ $isi($baris['nilai']) }}</td>
                @endif
            </tr>
        @endforeach
    </table>

    <div class="blok">
        {{ $pengantarTopik }}
        <div class="topik">{{ $isi($topik) }}</div>
    </div>

    <table class="form">
        @foreach ($usulan as $i => $nama)
            <tr>
                <td class="label">{{ $i === 0 ? $labelUsulan . ' :' : '' }}</td>
                <td class="titik">{{ $i + 1 }}.</td>
                <td class="garis">{{ $isi($nama) }}</td>
            </tr>
        @endforeach
    </table>

    @if ($tempatKerja)
        <div class="blok">Tempat Kerja Praktek</div>
        <table class="form">
            @foreach ($tempatKerja as $baris)
                <tr>
                    <td class="label" style="padding-left: 12px;">{{ $baris['label'] }}</td>
                    <td class="titik">:</td>
                    @if (isset($baris['label2']))
                        <td>
                            <table class="dalam"><tr>
                                <td class="garis" style="width: 55%;">{{ $isi($baris['nilai']) }}</td>
                                <td class="lbl">{{ $baris['label2'] }}</td>
                                <td class="garis">{{ $isi($baris['nilai2']) }}</td>
                            </tr></table>
                        </td>
                    @else
                        <td class="garis">{{ $isi($baris['nilai']) }}</td>
                    @endif
                </tr>
            @endforeach
            <tr>
                <td class="label">Pembimbing di Perusahaan</td>
                <td class="titik">:</td>
                <td class="garis">{{ $isi($pembimbingPerusahaan) }}</td>
            </tr>
        </table>
    @endif

    <div class="blok">
        Sebagai bahan pertimbangan bersama ini saya lampirkan persyaratan sebagai berikut :
        <ol>
            @foreach ($lampiran as $item)<li>{{ $item }}</li>@endforeach
        </ol>
    </div>

    <div class="blok">
        Demikian surat permohonan ini saya buat, atas perhatian dan pertimbangan Bapak/Ibu, saya ucapkan terima kasih.
    </div>

    <div class="blok">
        {{ $kota }}, {{ $isi($tanggalPemohon) }}<br>
        Pemohon,
        <div class="ttd-garis">{{ $isi($namaPemohon) }}</div>
    </div>

    <div class="pemisah"></div>

    <div>
        {{ $kota }}, {{ $isi($tanggalSetuju) }}<br>
        Menyetujui : {{ $menyetujui }}<br>
        {{ $jabatanPenyetuju }}
        <div class="ttd-garis">{{ $isi($namaKaprodi) }}</div>
    </div>

    <table class="form" style="margin-top: 8px;">
        @foreach ($pembimbing as $baris)
            <tr>
                <td class="label">{{ $baris['label'] }}</td>
                <td class="titik">:</td>
                <td class="garis">{{ $isi($baris['nama']) }}</td>
            </tr>
        @endforeach
    </table>

    @if ($catatanJurusan)
        <div class="kecil" style="margin-top: 3px;">{{ $catatanJurusan }}</div>
    @endif
</body>
</html>
