<?php

namespace App\Support;

use App\Models\PendaftaranKP;
use App\Models\PendaftaranTA;
use App\Models\User;
use Illuminate\Support\Carbon;

/**
 * Data formulir permohonan (surat permohonan izin) yang dicetak dari data pendaftaran:
 *  - Form KP           : Permohonan Izin Penyusunan dan Bimbingan Laporan Kerja Praktek
 *  - Form TA Skripsi   : Permohonan Izin Bimbingan TA dan Penyusunan Tugas Akhir (jalur skripsi)
 *  - Form Jurnal Mandiri: Permohonan Izin Bimbingan Jurnal (jalur jurnal)
 *
 * Bagian "Menyetujui" (tanggal, Kaprodi, dosen pembimbing) baru terisi setelah pendaftaran
 * disetujui dan pembimbing ditetapkan; sebelum itu dibiarkan kosong untuk diisi tangan.
 */
final class FormulirPermohonan
{
    public const VIEW = 'pdf.formulir-permohonan';

    private const LAMPIRAN_TA = [
        'Fotocopy bukti pembayaran semester berjalan, Bimbingan, dan FRS (yang mencantumkan Tugas Akhir).',
        'Fotocopy Transkrip Nilai Akademik terbaru yang sudah di Verifikasi Nilai oleh petugas Akademik',
        'Proposal Tugas Akhir',
        'Surat Keterangan ikut Karya Ilmiah (Khusus Reguler A)',
        'Fotocopy Sertifikat TOEFL (Score Minimal 450)',
    ];

    /**
     * @return array{view: string, data: array<string, mixed>, kode: string, nama_file: string}
     */
    public static function kp(PendaftaranKP $kp): array
    {
        $kp->loadMissing(['mahasiswa.user', 'dosenUsulan1.user', 'dosenUsulan2.user', 'pembimbing.dosen.user']);

        $user = $kp->mahasiswa?->user;
        $disetujui = $kp->status === 'APPROVED' && $kp->pembimbing;
        $semester = self::semester($kp->angkatan, $kp->submitted_at ?? $kp->created_at);

        $data = self::dasar() + [
            'jenis' => 'kp',
            'kopLengkap' => true,
            'perihal' => ['Permohonan Izin Penyusunan dan', 'Bimbingan Laporan Kerja Praktek'],
            'kepada' => ['Ketua Program Studi Informatika', 'Fakultas Teknik-Universitas Widyatama', 'Di Bandung'],
            'salam' => 'Dengan Hormat,',
            'identitas' => [
                ['label' => 'N a m a', 'nilai' => $user?->name],
                ['label' => 'NIM/NIRM/Semester', 'nilai' => self::gabung($user?->nomor_induk, $semester)],
                ['label' => 'Alamat / Telp.', 'nilai' => $kp->alamat],
                ['label' => '', 'nilai' => $kp->kota, 'label2' => 'Telp', 'nilai2' => $kp->nomor_telepon],
                ['label' => 'E-mail', 'nilai' => $kp->email_widyatama],
            ],
            'pengantarTopik' => 'Dengan ini mengajukan permohonan izin untuk menyusun laporan hasil kerja praktek, dengan topik :',
            'topik' => $kp->judul_kp,
            'labelUsulan' => 'Usulan Pembimbing Kampus',
            'usulan' => [$kp->dosenUsulan1?->user?->name, $kp->dosenUsulan2?->user?->name],
            'tempatKerja' => [
                ['label' => 'Nama Perusahaan/Instansi', 'nilai' => $kp->nama_perusahaan],
                ['label' => 'Alamat', 'nilai' => $kp->alamat_perusahaan],
                ['label' => '', 'nilai' => $kp->kota, 'label2' => 'Telp.', 'nilai2' => $kp->kontak_perusahaan],
            ],
            'pembimbingPerusahaan' => $kp->pembimbing_lapangan,
            'lampiran' => [
                'Foto copy Bukti Pembayaran Kuliah dan FRS (yang mencantumkan kerja Praktek)',
                'Daftar nilai (transkrip akademik terbaru)',
            ],
            'tanggalPemohon' => self::tanggal($kp->submitted_at ?? $kp->created_at),
            'namaPemohon' => $user?->name,
            'menyetujui' => 'Penyusunan dan Bimbingan Laporan Kerja Praktek',
            'jabatanPenyetuju' => 'Ketua Program Studi Informatika',
            'tanggalSetuju' => $disetujui ? self::tanggal($kp->pembimbing->created_at) : null,
            'namaKaprodi' => $disetujui ? self::namaKaprodi() : null,
            'pembimbing' => [
                ['label' => 'DOSEN PEMBIMBING', 'nama' => $disetujui ? $kp->pembimbing->dosen?->user?->name : null],
            ],
            'catatanJurusan' => '*) diisi oleh Jurusan',
        ];

        return [
            'view' => self::VIEW,
            'data' => $data,
            'kode' => 'form-kp',
            'nama_file' => 'Form_KP_' . ($user?->nomor_induk ?? $kp->id) . '.pdf',
        ];
    }

    /**
     * Jalur skripsi memakai Form TA Skripsi, jalur jurnal memakai Form Jurnal Mandiri.
     *
     * @return array{view: string, data: array<string, mixed>, kode: string, nama_file: string}
     */
    public static function ta(PendaftaranTA $ta): array
    {
        $ta->loadMissing(['mahasiswa.user', 'dosenUsulan1.user', 'dosenUsulan2.user', 'pembimbing.dosen.user']);

        $user = $ta->mahasiswa?->user;
        $jurnal = $ta->jalur === 'jurnal';
        $utama = $ta->pembimbing->firstWhere('peran', 'utama');
        $co = $ta->pembimbing->firstWhere('peran', 'co');
        $disetujui = $ta->status === 'APPROVED' && $utama;

        // Semester dihitung dari angkatan pada pendaftaran KP terbaru mahasiswa (jika ada).
        $semester = self::semester(self::angkatan($ta->mahasiswa_id), $ta->submitted_at ?? $ta->created_at);
        $tanggalLahir = $ta->tanggal_lahir ? self::tanggal($ta->tanggal_lahir) : null;

        $identitas = $jurnal
            ? [
                ['label' => 'N a m a', 'nilai' => $user?->name],
                ['label' => 'Tempat, Tgl lahir', 'nilai' => self::gabung($ta->tempat_lahir, $tanggalLahir, ', ')],
                ['label' => 'N P M / Semester', 'nilai' => self::gabung($user?->nomor_induk, $semester)],
            ]
            : [
                ['label' => 'N a m a / Tgl Lahir', 'nilai' => self::gabung($user?->name, $tanggalLahir)],
                ['label' => 'N P M / Semester', 'nilai' => self::gabung($user?->nomor_induk, $semester)],
            ];

        $identitas[] = ['label' => 'Alamat', 'nilai' => $ta->alamat];
        $identitas[] = ['label' => '', 'label1' => 'Telp.', 'nilai' => null, 'label2' => 'Hp.', 'nilai2' => $ta->nomor_telepon];
        $identitas[] = ['label' => 'Email', 'nilai' => $ta->email_widyatama];

        $data = self::dasar() + [
            'jenis' => $jurnal ? 'jurnal' : 'ta',
            'kopLengkap' => false,
            'perihal' => $jurnal
                ? ['Permohonan Izin Bimbingan Jurnal']
                : ['Permohonan Izin Bimbingan Tugas Akhir (TA)', 'Dan Penyusunan Tugas Akhir'],
            'kepada' => ['Ketua Program Studi Teknik Informatika', 'di Tempat'],
            'salam' => 'Dengan hormat,',
            'identitas' => $identitas,
            'pengantarTopik' => $jurnal
                ? 'Dengan ini mengajukan permohonan izin Jurnal, dengan topik :'
                : 'Dengan ini mengajukan permohonan izin TA dan menyusun Tugas Akhir, dengan topik :',
            'topik' => $ta->judul_ta,
            'labelUsulan' => 'Usulan Pembimbing',
            'usulan' => [$ta->dosenUsulan1?->user?->name, $ta->dosenUsulan2?->user?->name],
            'tempatKerja' => [],
            'pembimbingPerusahaan' => null,
            'lampiran' => self::LAMPIRAN_TA,
            'tanggalPemohon' => self::tanggal($ta->submitted_at ?? $ta->created_at),
            'namaPemohon' => $user?->name,
            'menyetujui' => $jurnal ? 'Bimbingan Jurnal' : 'Bimbingan TA & Penyusunan Tugas Akhir',
            'jabatanPenyetuju' => $jurnal ? 'Ketua Jurusan Informatika' : 'Ketua Jurusan Teknik Informatika',
            'tanggalSetuju' => $disetujui ? self::tanggal($utama->created_at) : null,
            'namaKaprodi' => $disetujui ? self::namaKaprodi() : null,
            'pembimbing' => [
                ['label' => 'Dosen Pembimbing', 'nama' => $disetujui ? $utama->dosen?->user?->name : null],
                ['label' => 'Co. Dosen Pembimbing', 'nama' => $disetujui ? $co?->dosen?->user?->name : null],
            ],
            'catatanJurusan' => null,
        ];

        return [
            'view' => self::VIEW,
            'data' => $data,
            'kode' => $jurnal ? 'form-jurnal-mandiri' : 'form-ta-skripsi',
            'nama_file' => ($jurnal ? 'Form_Jurnal_Mandiri_' : 'Form_TA_Skripsi_') . ($user?->nomor_induk ?? $ta->id) . '.pdf',
        ];
    }

    /**
     * Semester berjalan dari angkatan: Agustus-Januari = semester ganjil, Februari-Juli = genap.
     * Contoh: angkatan 2022, Desember 2026 = semester 9.
     */
    public static function semester(?int $angkatan, mixed $pada): ?int
    {
        if (!$angkatan) {
            return null;
        }

        $tanggal = Carbon::parse($pada ?? now());
        $tahunAkademik = $tanggal->month >= 8 ? $tanggal->year : $tanggal->year - 1;
        $semester = ($tahunAkademik - $angkatan) * 2 + ($tanggal->month >= 8 || $tanggal->month === 1 ? 1 : 2);

        return $semester >= 1 ? $semester : null;
    }

    /** Angkatan pada pendaftaran KP terbaru mahasiswa (pendaftaran TA tidak menyimpannya). */
    public static function angkatan(int $mahasiswaId): ?int
    {
        return PendaftaranKP::where('mahasiswa_id', $mahasiswaId)
            ->whereNotNull('angkatan')
            ->latest('id')
            ->value('angkatan');
    }

    /** @return array<string, mixed> */
    private static function dasar(): array
    {
        return [
            'logo' => LogoKampus::dataUri(),
            'logoPanjang' => LogoKampus::dataUriPanjang(),
            'universitas' => config('prodi.universitas'),
            'alamatKop' => 'Jln. Cikutra 204 Bandung 40125 Telp. /Fax. 062-022-7278860 INDONESIA',
            'kota' => config('prodi.kota'),
        ];
    }

    private static function gabung(mixed $kiri, mixed $kanan, string $pemisah = ' / '): ?string
    {
        $bagian = array_filter([(string) $kiri, (string) $kanan], fn ($v) => trim($v) !== '');

        return $bagian ? implode($pemisah, $bagian) : null;
    }

    public static function tanggal(mixed $tanggal): ?string
    {
        return $tanggal ? Carbon::parse($tanggal)->locale('id')->translatedFormat('j F Y') : null;
    }

    public static function namaKaprodi(): string
    {
        return (string) (config('prodi.nama_kaprodi') ?: User::query()
            ->where('is_active', true)
            ->whereHas('roles', fn ($q) => $q->where('name', 'kaprodi'))
            ->orderBy('id')
            ->value('name'));
    }
}
