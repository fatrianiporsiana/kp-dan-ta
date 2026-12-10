<?php

namespace Tests\Concerns;

use App\Models\User;
use Illuminate\Notifications\DatabaseNotification;

/**
 * Helper pemeriksaan notifikasi dalam aplikasi pada test.
 */
trait MemeriksaNotifikasi
{
    /**
     * Daftar kode aksi notifikasi milik user (terurut), mis. ['logbook_kp.dikirim'].
     *
     * @return list<string>
     */
    private function aksiUntuk(User $user): array
    {
        return $user->notifications()->get()
            ->map(fn ($notifikasi) => (string) data_get($notifikasi->data, 'aksi', ''))
            ->sort()
            ->values()
            ->all();
    }

    private function pesanUntuk(User $user, string $aksi): string
    {
        $notifikasi = $user->notifications()->get()
            ->first(fn ($item) => data_get($item->data, 'aksi') === $aksi);

        return (string) data_get($notifikasi?->data, 'pesan', '');
    }

    /** Menghapus semua notifikasi (dipanggil setelah data awal dibuat, sebelum aksi yang diuji). */
    private function resetNotifikasi(): void
    {
        DatabaseNotification::query()->delete();
    }
}
