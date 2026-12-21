<?php

namespace App\Support;

/**
 * Konversi nilai angka ke huruf sesuai formulir nilai KP:
 * 85-100 A, 80-84.99 A-, 75-79.99 B+, 70-74.99 B, 60-69.99 C+, 55-59.99 C.
 *
 * Di bawah 55 belum diatur pada formulir, sehingga hurufnya null.
 */
final class KonversiNilai
{
    /** @var array<int, array{0: float, 1: string}> batas bawah => huruf, dari yang tertinggi */
    public const SKALA = [
        [85.0, 'A'],
        [80.0, 'A-'],
        [75.0, 'B+'],
        [70.0, 'B'],
        [60.0, 'C+'],
        [55.0, 'C'],
    ];

    public static function huruf(float $nilai): ?string
    {
        foreach (self::SKALA as [$batas, $huruf]) {
            if ($nilai >= $batas) {
                return $huruf;
            }
        }

        return null;
    }

    /**
     * Rata-rata berbobot, dibulatkan dua desimal.
     *
     * @param  array<string, float>  $nilai  kode => nilai
     * @param  array<string, float>  $bobot  kode => bobot
     */
    public static function rataBerbobot(array $nilai, array $bobot): float
    {
        $total = 0.0;
        $jumlahBobot = 0.0;

        foreach ($bobot as $kode => $b) {
            $total += ((float) ($nilai[$kode] ?? 0)) * $b;
            $jumlahBobot += $b;
        }

        return $jumlahBobot > 0 ? round($total / $jumlahBobot, 2) : 0.0;
    }
}
