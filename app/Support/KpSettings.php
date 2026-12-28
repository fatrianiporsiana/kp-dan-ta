<?php

namespace App\Support;

use Illuminate\Support\Facades\File;

/**
 * Pengaturan default KP (periode default Kartu Bimbingan dan pengumuman KP)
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
     * @return array<string, mixed>
     */
    private static function readRaw(): array
    {
        $path = self::path();
        if (!File::exists($path)) {
            return [];
        }

        $decoded = json_decode((string) File::get($path), true);

        return is_array($decoded) ? $decoded : [];
    }

    /**
     * @param array<string, mixed> $payload
     */
    private static function writeRaw(array $payload): void
    {
        $path = self::path();
        File::ensureDirectoryExists(dirname($path));
        File::put($path, json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES));
    }

    private static function validDate(mixed $val, string $fallback): string
    {
        return is_string($val) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $val) ? $val : $fallback;
    }

    /**
     * @return array{tanggalMulai: string, tanggalSelesai: string}
     */
    public static function getPeriodeBimbingan(): array
    {
        $decoded = self::readRaw();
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
        $payload = self::readRaw();
        $payload['tanggalMulai'] = $mulai;
        $payload['tanggalSelesai'] = $selesai;
        $payload['updatedAt'] = now()->toIso8601String();
        self::writeRaw($payload);

        return [
            'tanggalMulai' => $mulai,
            'tanggalSelesai' => $selesai,
        ];
    }

    /**
     * @return array<int, array{id: string, title: string, body: string, at: string}>
     */
    public static function getAnnouncements(): array
    {
        $raw = self::readRaw();
        $list = $raw['announcements'] ?? null;
        if (!is_array($list)) {
            return [];
        }

        return collect($list)
            ->filter(fn ($item) => is_array($item) && !empty($item['id']) && !empty($item['title']))
            ->map(fn ($item) => [
                'id' => (string) $item['id'],
                'title' => (string) $item['title'],
                'body' => (string) ($item['body'] ?? ''),
                'at' => (string) ($item['at'] ?? now()->format('Y-m-d')),
            ])
            ->values()
            ->all();
    }

    /**
     * @return array{id: string, title: string, body: string, at: string}
     */
    public static function createAnnouncement(string $title, string $body, ?string $at = null): array
    {
        $raw = self::readRaw();
        $list = self::getAnnouncements();
        $created = [
            'id' => 'kp-a-' . now()->format('Uv'),
            'title' => trim($title),
            'body' => trim($body),
            'at' => self::validDate($at, now()->format('Y-m-d')),
        ];
        array_unshift($list, $created);
        $raw['announcements'] = $list;
        $raw['updatedAt'] = now()->toIso8601String();
        self::writeRaw($raw);

        return $created;
    }

    /**
     * @return array{id: string, title: string, body: string, at: string}|null
     */
    public static function updateAnnouncement(string $id, string $title, string $body, ?string $at = null): ?array
    {
        $raw = self::readRaw();
        $list = self::getAnnouncements();
        $updated = null;

        foreach ($list as $idx => $item) {
            if ($item['id'] === $id) {
                $updated = [
                    'id' => $item['id'],
                    'title' => trim($title),
                    'body' => trim($body),
                    'at' => self::validDate($at, $item['at']),
                ];
                $list[$idx] = $updated;
                break;
            }
        }

        if ($updated === null) {
            return null;
        }

        $raw['announcements'] = array_values($list);
        $raw['updatedAt'] = now()->toIso8601String();
        self::writeRaw($raw);

        return $updated;
    }

    public static function deleteAnnouncement(string $id): bool
    {
        $raw = self::readRaw();
        $list = self::getAnnouncements();
        $filtered = array_values(array_filter($list, fn ($item) => $item['id'] !== $id));

        if (count($filtered) === count($list)) {
            return false;
        }

        $raw['announcements'] = $filtered;
        $raw['updatedAt'] = now()->toIso8601String();
        self::writeRaw($raw);

        return true;
    }
}
