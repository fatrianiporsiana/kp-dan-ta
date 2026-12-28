<?php

namespace App\Support;

use Illuminate\Support\Facades\File;

/**
 * Pengaturan default KP (termasuk periode default Kartu Bimbingan)
 * yang diatur melalui menu Pengaturan KP.
 */
final class KpSettings
{
    public const DEFAULT_BIMBINGAN_MULAI = '2026-12-01';
    public const DEFAULT_BIMBINGAN_SELESAI = '2027-05-30';

    private static function path(): string
    {
        return storage_path('app/kp_document_settings.json');
    }

    /**
     * @return array{tanggalMulai: string, tanggalSelesai: string}
     */
    public static function getPeriodeBimbingan(): array
    {
        $path = self::path();
        if (File::exists($path)) {
            $decoded = json_decode((string) File::get($path), true);
            if (is_array($decoded)) {
                $mulai = $decoded['tanggalMulai'] ?? null;
                $selesai = $decoded['tanggalSelesai'] ?? null;
                if (
                    is_string($mulai)
                    && is_string($selesai)
                    && preg_match('/^\d{4}-\d{2}-\d{2}$/', $mulai)
                    && preg_match('/^\d{4}-\d{2}-\d{2}$/', $selesai)
                    && $selesai >= $mulai
                ) {
                    return [
                        'tanggalMulai' => $mulai,
                        'tanggalSelesai' => $selesai,
                    ];
                }
            }
        }

        return [
            'tanggalMulai' => self::DEFAULT_BIMBINGAN_MULAI,
            'tanggalSelesai' => self::DEFAULT_BIMBINGAN_SELESAI,
        ];
    }

    /**
     * @return array{tanggalMulai: string, tanggalSelesai: string}
     */
    public static function savePeriodeBimbingan(string $mulai, string $selesai): array
    {
        $path = self::path();
        File::ensureDirectoryExists(dirname($path));
        $payload = [
            'tanggalMulai' => $mulai,
            'tanggalSelesai' => $selesai,
            'updatedAt' => now()->toIso8601String(),
        ];
        File::put($path, json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));

        return [
            'tanggalMulai' => $mulai,
            'tanggalSelesai' => $selesai,
        ];
    }
}
