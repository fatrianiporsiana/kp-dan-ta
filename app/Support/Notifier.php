<?php

namespace App\Support;

use App\Models\Dosen;
use App\Models\Mahasiswa;
use App\Models\User;
use App\Notifications\StatusNotification;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Notification;
use Throwable;

/**
 * Pengirim notifikasi dalam aplikasi.
 *
 * Kegagalan mengirim notifikasi hanya dicatat di log dan tidak pernah
 * dilempar ke pemanggil, sehingga aksi utama tidak ikut gagal.
 */
final class Notifier
{
    /** Role yang dianggap "staff" (akses penuh). */
    public const ROLE_STAFF = ['staff', 'sekprodi', 'kaprodi'];

    /**
     * @param  User|iterable<User|null>|null  $penerima
     */
    public static function kirim(
        mixed $penerima,
        string $aksi,
        string $judul,
        string $pesan,
        string $modul,
        string $rujukanTipe,
        int $rujukanId
    ): void {
        try {
            $users = collect(Arr::flatten([$penerima]))
                ->filter(fn ($item) => $item instanceof User && $item->is_active)
                ->unique('id')
                ->values();

            if ($users->isEmpty()) {
                return;
            }

            Notification::send(
                $users,
                new StatusNotification($aksi, $judul, $pesan, $modul, $rujukanTipe, $rujukanId)
            );
        } catch (Throwable $e) {
            report($e);
        }
    }

    /**
     * Semua akun aktif dengan role staff, sekprodi, atau kaprodi (tanpa duplikat).
     *
     * @return Collection<int, User>
     */
    public static function staff(): Collection
    {
        return User::query()
            ->where('is_active', true)
            ->whereHas('roles', fn ($query) => $query->whereIn('name', self::ROLE_STAFF))
            ->get();
    }

    public static function mahasiswaUser(?int $mahasiswaId): ?User
    {
        return $mahasiswaId ? Mahasiswa::with('user')->find($mahasiswaId)?->user : null;
    }

    public static function dosenUser(?int $dosenId): ?User
    {
        return $dosenId ? Dosen::with('user')->find($dosenId)?->user : null;
    }

    public static function namaMahasiswa(?int $mahasiswaId): string
    {
        return self::mahasiswaUser($mahasiswaId)?->name ?? 'Mahasiswa';
    }

    /**
     * Menambahkan catatan penolakan pada pesan, jika ada.
     */
    public static function catatan(?string $catatan): string
    {
        $catatan = trim((string) $catatan);

        return $catatan === '' ? '' : " Catatan: {$catatan}";
    }
}
