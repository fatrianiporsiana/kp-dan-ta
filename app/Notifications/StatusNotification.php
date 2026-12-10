<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

/**
 * Notifikasi dalam aplikasi untuk perubahan status (disimpan di tabel notifications).
 *
 * Sengaja tidak di-queue, sehingga tidak memerlukan queue worker.
 */
class StatusNotification extends Notification
{
    public function __construct(
        public string $aksi,
        public string $judul,
        public string $pesan,
        public string $modul,
        public string $rujukanTipe,
        public int $rujukanId,
    ) {
    }

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        return [
            'aksi' => $this->aksi,
            'judul' => $this->judul,
            'pesan' => $this->pesan,
            'modul' => $this->modul,
            'rujukan' => [
                'tipe' => $this->rujukanTipe,
                'id' => $this->rujukanId,
            ],
        ];
    }
}
