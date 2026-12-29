<?php

namespace App\Support;

use App\Models\PendaftaranKP;
use App\Models\PendaftaranTA;
use App\Models\PeriodeBimbingan;

/** Data pendaftaran untuk mengisi penanda ${...} pada template Word. */
final class DataTemplate
{
    private const UMUM = [
        'nama' => ['Nama mahasiswa', 'Budi Santoso'],
        'nim' => ['NPM mahasiswa', '40622100000'],
        'semester' => ['Semester berjalan', '7'],
        'alamat' => ['Alamat mahasiswa', 'Jl. Contoh No. 1, Bandung'],
        'telepon' => ['Nomor telepon mahasiswa', '081234567890'],
        'email' => ['Email Widyatama', 'budi@widyatama.ac.id'],
        'tempat_lahir' => ['Tempat lahir', 'Bandung'],
        'tanggal_lahir' => ['Tanggal lahir', '10 Mei 2004'],
        'ipk' => ['IPK', '3.50'],
        'judul' => ['Judul KP/TA', 'Contoh Judul Penelitian'],
        'dosen_usulan_1' => ['Dosen usulan pertama', 'Dosen Usulan Satu'],
        'dosen_usulan_2' => ['Dosen usulan kedua', 'Dosen Usulan Dua'],
        'pembimbing' => ['Dosen pembimbing (utama)', 'Dosen Pembimbing'],
        'nid_pembimbing' => ['Nomor induk dosen pembimbing', '0400000001'],
        'tanggal_pengajuan' => ['Tanggal pendaftaran dikirim', '1 Desember 2026'],
        'tanggal_setuju' => ['Tanggal pembimbing ditetapkan', '7 Desember 2026'],
        'tanggal_mulai_bimbingan' => ['Awal periode kartu bimbingan', '1 Desember 2026'],
        'tanggal_selesai_bimbingan' => ['Akhir periode kartu bimbingan', '30 Mei 2027'],
        'batas_waktu' => ['Batas waktu bimbingan', '1 Desember 2026 s/d 30 Mei 2027'],
        'kaprodi' => ['Nama Kaprodi (setelah disetujui)', 'Ketua Program Studi'],
        'prodi' => ['Nama program studi', 'Teknik Informatika'],
        'universitas' => ['Nama universitas', 'Universitas Widyatama'],
        'kota' => ['Kota kampus', 'Bandung'],
        'tanggal_cetak' => ['Tanggal dokumen dicetak', '24 Desember 2026'],
    ];

    private const KP = [
        'jenis_kp' => ['Jenis KP', 'Rekognisi'],
        'perusahaan' => ['Nama perusahaan', 'PT Contoh'],
        'bidang_usaha' => ['Bidang usaha perusahaan', 'Teknologi Informasi'],
        'alamat_perusahaan' => ['Alamat perusahaan', 'Jl. Perusahaan No. 2'],
        'kota_perusahaan' => ['Kota perusahaan', 'Bandung'],
        'kontak_perusahaan' => ['Kontak perusahaan', '022123456'],
        'pembimbing_lapangan' => ['Pembimbing di perusahaan', 'Pembimbing Lapangan'],
    ];

    private const TA = [
        'jalur' => ['Jalur TA', 'Skripsi'],
        'skor_toefl' => ['Skor TOEFL', '480'],
        'co_pembimbing' => ['Co-pembimbing', 'Dosen Co Pembimbing'],
        'nid_co_pembimbing' => ['Nomor induk co-pembimbing', '0400000002'],
    ];

    /** @return array<string, string> penanda => keterangan */
    public static function daftar(string $modul): array
    {
        return array_map(fn ($v) => $v[0], self::definisi($modul));
    }

    /** @return array<string, string> data contoh untuk pratinjau */
    public static function contoh(string $modul): array
    {
        return array_map(fn ($v) => $v[1], self::definisi($modul));
    }

    /** @return array<string, string> semua penanda dikosongkan */
    public static function kosong(string $modul): array
    {
        return array_fill_keys(array_keys(self::definisi($modul)), '');
    }

    /** @return array<string, mixed> */
    public static function kp(PendaftaranKP $kp, ?string $batasWaktu = null): array
    {
        $kp->loadMissing(['mahasiswa.user', 'dosenUsulan1.user', 'dosenUsulan2.user', 'pembimbing.dosen.user', 'penilaian']);
        $setuju = $kp->status === 'APPROVED' ? $kp->pembimbing : null;

        return [
            ...self::dasar($kp, 'kp', $setuju, $batasWaktu ?? $kp->penilaian?->batas_waktu_bimbingan),
            'semester' => FormulirPermohonan::semester($kp->angkatan, $kp->submitted_at ?? $kp->created_at),
            'judul' => $kp->judul_kp,
            'jenis_kp' => $kp->jenis_kp === 'non_rekognisi' ? 'Non-Rekognisi' : 'Rekognisi',
            'perusahaan' => $kp->nama_perusahaan,
            'bidang_usaha' => $kp->bidang_usaha,
            'alamat_perusahaan' => $kp->alamat_perusahaan,
            'kota_perusahaan' => $kp->kota,
            'kontak_perusahaan' => $kp->kontak_perusahaan,
            'pembimbing_lapangan' => $kp->pembimbing_lapangan,
        ];
    }

    /** @return array<string, mixed> */
    public static function ta(PendaftaranTA $ta, ?string $batasWaktu = null): array
    {
        $ta->loadMissing(['mahasiswa.user', 'dosenUsulan1.user', 'dosenUsulan2.user', 'pembimbing.dosen.user']);
        $setuju = $ta->status === 'APPROVED';
        $co = $setuju ? $ta->pembimbing->firstWhere('peran', 'co')?->dosen?->user : null;

        return [
            ...self::dasar($ta, 'ta', $setuju ? $ta->pembimbing->firstWhere('peran', 'utama') : null, $batasWaktu),
            'semester' => FormulirPermohonan::semester(
                FormulirPermohonan::angkatan($ta->mahasiswa_id),
                $ta->submitted_at ?? $ta->created_at
            ),
            'judul' => $ta->judul_ta,
            'jalur' => ucfirst((string) $ta->jalur),
            'skor_toefl' => $ta->skor_toefl,
            'co_pembimbing' => $co?->name,
            'nid_co_pembimbing' => $co?->nomor_induk,
        ];
    }

    /**
     * Batas waktu yang dicetak di kartu: tanggal khusus mahasiswa jika ada,
     * selain itu periode yang diatur staff.
     */
    public static function batasWaktu(string $modul, mixed $khusus = null): string
    {
        if ($khusus) {
            return (string) FormulirPermohonan::tanggal($khusus);
        }

        $periode = PeriodeBimbingan::untuk($modul);

        return $periode
            ? FormulirPermohonan::tanggal($periode->tanggal_mulai) . ' s/d ' . FormulirPermohonan::tanggal($periode->tanggal_selesai)
            : '';
    }

    /** @return array<string, mixed> */
    private static function dasar(PendaftaranKP|PendaftaranTA $p, string $modul, mixed $pembimbing, mixed $batasKhusus): array
    {
        $user = $p->mahasiswa?->user;
        $periode = PeriodeBimbingan::untuk($modul);
        $tanggal = fn (mixed $t) => FormulirPermohonan::tanggal($t);

        return [
            'nama' => $user?->name,
            'nim' => $user?->nomor_induk,
            'alamat' => $p->alamat,
            'telepon' => $p->nomor_telepon,
            'email' => $p->email_widyatama,
            'tempat_lahir' => $p->tempat_lahir,
            'tanggal_lahir' => $tanggal($p->tanggal_lahir),
            'ipk' => $p->ipk,
            'dosen_usulan_1' => $p->dosenUsulan1?->user?->name,
            'dosen_usulan_2' => $p->dosenUsulan2?->user?->name,
            'pembimbing' => $pembimbing?->dosen?->user?->name,
            'nid_pembimbing' => $pembimbing?->dosen?->user?->nomor_induk,
            'tanggal_pengajuan' => $tanggal($p->submitted_at ?? $p->created_at),
            'tanggal_setuju' => $tanggal($pembimbing?->created_at),
            'tanggal_mulai_bimbingan' => $tanggal($periode?->tanggal_mulai),
            'tanggal_selesai_bimbingan' => $tanggal($batasKhusus ?: $periode?->tanggal_selesai),
            'batas_waktu' => self::batasWaktu($modul, $batasKhusus),
            'kaprodi' => $pembimbing ? FormulirPermohonan::namaKaprodi() : '',
            'prodi' => config('prodi.nama_lengkap'),
            'universitas' => config('prodi.universitas'),
            'kota' => config('prodi.kota'),
            'tanggal_cetak' => $tanggal(now()),
        ];
    }

    /** @return array<string, array{0: string, 1: string}> */
    private static function definisi(string $modul): array
    {
        return self::UMUM + ($modul === 'kp' ? self::KP : self::TA);
    }
}
