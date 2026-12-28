<?php

namespace App\Support;

use Illuminate\Support\Facades\File;

/**
 * Pengaturan modul Tugas Akhir (periode bimbingan/penyelesaian,
 * izin aktivasi TA tanpa KP selesai, dan pengumuman TA).
 */
final class TaSettings
{
    public const DEFAULT_BIMBINGAN_MULAI = '2026-12-01';
    public const DEFAULT_BIMBINGAN_SELESAI = '2027-05-30';
    public const DEFAULT_PENYELESAIAN_MULAI = '2026-12-01';
    public const DEFAULT_PENYELESAIAN_SELESAI = '2027-05-30';

    private static function path(): string
    {
        return storage_path('app/ta_document_settings.json');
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
     * @return array{
     *   tanggalMulaiBimbingan: string,
     *   tanggalSelesaiBimbingan: string,
     *   tanggalMulaiPenyelesaian: string,
     *   tanggalSelesaiPenyelesaian: string,
     *   batasWaktuBimbingan: string,
     *   batasWaktuPenyelesaian: string,
     *   izinkanTaTanpaKpSelesai: bool
     * }
     */
    public static function getSettings(): array
    {
        $raw = self::readRaw();

        $mulaiBimbingan = self::validDate($raw['tanggalMulaiBimbingan'] ?? null, self::DEFAULT_BIMBINGAN_MULAI);
        $selesaiBimbingan = self::validDate($raw['tanggalSelesaiBimbingan'] ?? null, self::DEFAULT_BIMBINGAN_SELESAI);
        if ($selesaiBimbingan < $mulaiBimbingan) {
            $selesaiBimbingan = $mulaiBimbingan;
        }

        $mulaiPenyelesaian = self::validDate($raw['tanggalMulaiPenyelesaian'] ?? null, self::DEFAULT_PENYELESAIAN_MULAI);
        $selesaiPenyelesaian = self::validDate($raw['tanggalSelesaiPenyelesaian'] ?? null, self::DEFAULT_PENYELESAIAN_SELESAI);
        if ($selesaiPenyelesaian < $mulaiPenyelesaian) {
            $selesaiPenyelesaian = $mulaiPenyelesaian;
        }

        return [
            'tanggalMulaiBimbingan' => $mulaiBimbingan,
            'tanggalSelesaiBimbingan' => $selesaiBimbingan,
            'tanggalMulaiPenyelesaian' => $mulaiPenyelesaian,
            'tanggalSelesaiPenyelesaian' => $selesaiPenyelesaian,
            'batasWaktuBimbingan' => $selesaiBimbingan,
            'batasWaktuPenyelesaian' => $selesaiPenyelesaian,
            'izinkanTaTanpaKpSelesai' => (bool) ($raw['izinkanTaTanpaKpSelesai'] ?? false),
        ];
    }

    /**
     * @param array<string, mixed> $input
     * @return array{
     *   tanggalMulaiBimbingan: string,
     *   tanggalSelesaiBimbingan: string,
     *   tanggalMulaiPenyelesaian: string,
     *   tanggalSelesaiPenyelesaian: string,
     *   batasWaktuBimbingan: string,
     *   batasWaktuPenyelesaian: string,
     *   izinkanTaTanpaKpSelesai: bool
     * }
     */
    public static function saveSettings(array $input): array
    {
        $raw = self::readRaw();
        $current = self::getSettings();

        $mulaiBimbingan = self::validDate($input['tanggalMulaiBimbingan'] ?? null, $current['tanggalMulaiBimbingan']);
        $selesaiBimbingan = self::validDate($input['tanggalSelesaiBimbingan'] ?? null, $current['tanggalSelesaiBimbingan']);
        $mulaiPenyelesaian = self::validDate($input['tanggalMulaiPenyelesaian'] ?? null, $current['tanggalMulaiPenyelesaian']);
        $selesaiPenyelesaian = self::validDate($input['tanggalSelesaiPenyelesaian'] ?? null, $current['tanggalSelesaiPenyelesaian']);
        $izinkan = array_key_exists('izinkanTaTanpaKpSelesai', $input)
            ? (bool) $input['izinkanTaTanpaKpSelesai']
            : $current['izinkanTaTanpaKpSelesai'];

        $raw['tanggalMulaiBimbingan'] = $mulaiBimbingan;
        $raw['tanggalSelesaiBimbingan'] = $selesaiBimbingan;
        $raw['tanggalMulaiPenyelesaian'] = $mulaiPenyelesaian;
        $raw['tanggalSelesaiPenyelesaian'] = $selesaiPenyelesaian;
        $raw['batasWaktuBimbingan'] = $selesaiBimbingan;
        $raw['batasWaktuPenyelesaian'] = $selesaiPenyelesaian;
        $raw['izinkanTaTanpaKpSelesai'] = $izinkan;
        $raw['updatedAt'] = now()->toIso8601String();

        self::writeRaw($raw);

        return self::getSettings();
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
            'id' => 'ta-a-' . now()->format('Uv'),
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
