<?php

namespace App\Support;

use App\Models\CatatanRevisiTA;
use App\Models\Dosen;
use App\Models\PengajuanSidangTA;

/**
 * Menyusun data revisi pasca sidang untuk semua peran.
 *
 * Relasi yang harus sudah dimuat pada $sidang:
 * jadwal, revisi, catatanRevisi.dosen.user, dokumen, pendaftaranTA.mahasiswa.user
 */
final class RevisiSidangPresenter
{
    /** Batas revisi: 2 minggu sejak tanggal sidang. */
    public const BATAS_HARI = 14;

    public const PENGINGAT_ELEARNING_SKRIPSI = 'Buat jurnal Bahasa Inggris (maks 10 halaman) dan poster A4, lalu submit ke eLearning.';

    private const URUTAN_PERAN = [
        CatatanRevisiTA::PERAN_PEMBIMBING_UTAMA => 1,
        CatatanRevisiTA::PERAN_PEMBIMBING_CO => 2,
        CatatanRevisiTA::PERAN_PENGUJI => 3,
    ];

    /**
     * @return array<string, mixed>
     */
    public static function data(PengajuanSidangTA $sidang): array
    {
        $jadwal = $sidang->jadwal;
        $revisi = $sidang->revisi;
        $ta = $sidang->pendaftaranTA;

        // Batas dari berita acara sidang (jika ditetapkan), selain itu 14 hari sejak sidang.
        $batasBap = $sidang->hasilSidang?->batas_revisi;
        $batas = $batasBap
            ? $batasBap->copy()->startOfDay()
            : $jadwal->tanggal->copy()->addDays(self::BATAS_HARI)->startOfDay();
        $hariIni = now()->startOfDay();

        $status = $revisi?->status ?? 'BELUM';

        // Naskah yang sudah dikirim dinilai dari waktu kirimnya;
        // selain itu dinilai dari hari ini.
        $terlambat = $revisi?->submitted_at && in_array($status, ['PENDING', 'APPROVED'], true)
            ? $revisi->submitted_at->copy()->startOfDay()->greaterThan($batas)
            : $hariIni->greaterThan($batas);

        $naskah = $sidang->dokumen->firstWhere('jenis', 'naskah_revisi');
        $user = $ta->mahasiswa?->user;

        return [
            'pengajuan_sidang_id' => $sidang->id,
            'judul_ta' => $sidang->judul_ta,
            'jalur' => $ta->jalur,
            'mahasiswa' => $user ? [
                'id' => $ta->mahasiswa->id,
                'nomor_induk' => $user->nomor_induk,
                'name' => $user->name,
            ] : null,
            'sidang' => [
                'tanggal' => $jadwal->tanggal->format('Y-m-d'),
                'waktu_mulai' => substr((string) $jadwal->waktu_mulai, 0, 5),
                'waktu_selesai' => substr((string) $jadwal->waktu_selesai, 0, 5),
                'ruang' => $jadwal->ruang,
            ],
            'batas_revisi' => $batas->format('Y-m-d'),
            'sisa_hari' => (int) floor(($batas->getTimestamp() - $hariIni->getTimestamp()) / 86400),
            'terlambat' => $terlambat,
            'status_naskah' => $status,
            'catatan_persetujuan' => $revisi?->catatan,
            'naskah' => $naskah ? [
                'id' => $naskah->id,
                'nama_file' => $naskah->nama_file,
                'ukuran' => $naskah->ukuran,
                'mime_type' => $naskah->mime_type,
                'created_at' => $naskah->created_at,
            ] : null,
            'catatan_revisi' => $sidang->catatanRevisi
                ->sortBy(fn (CatatanRevisiTA $catatan) => self::URUTAN_PERAN[$catatan->peran] ?? 9)
                ->map(fn (CatatanRevisiTA $catatan) => [
                    'peran' => $catatan->peran,
                    'dosen' => self::dosen($catatan->dosen),
                    'catatan' => $catatan->catatan,
                    'per_bab' => $catatan->per_bab,
                    'updated_at' => $catatan->updated_at,
                ])
                ->values()
                ->all(),
            // Informasional saja; tugas eLearning tidak diunggah lewat sistem ini.
            'pengingat_elearning' => $ta->jalur === 'skripsi'
                ? [self::PENGINGAT_ELEARNING_SKRIPSI]
                : [],
        ];
    }

    private static function dosen(?Dosen $dosen): ?array
    {
        $user = $dosen?->user;

        return $user ? [
            'id' => $dosen->id,
            'nomor_induk' => $user->nomor_induk,
            'name' => $user->name,
        ] : null;
    }
}
