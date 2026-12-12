# Notifikasi dalam aplikasi

Notifikasi dibuat otomatis dari perubahan data (observer model), disimpan di tabel `notifications`, dan dibaca lewat endpoint berikut (semua pengguna login, hanya milik sendiri):

| Method | Path | Keterangan |
|---|---|---|
| GET | `/api/notifications` | Daftar, terbaru dulu. Query: `?status=unread\|read`, `?per_page=` (1-100, default 20), `?page=` |
| GET | `/api/notifications/unread-count` | Jumlah belum dibaca (untuk badge lonceng) |
| PATCH | `/api/notifications/{id}/read` | Tandai satu notifikasi sudah dibaca |
| POST | `/api/notifications/read-all` | Tandai semua sudah dibaca |
| DELETE | `/api/notifications/{id}` | Hapus satu notifikasi |

`{id}` berupa UUID. Notifikasi milik pengguna lain mendapat **404**.

## Bentuk data

```json
{
  "id": "9b2f...-uuid",
  "aksi": "pengajuan_sidang.disetujui",
  "judul": "Pengajuan sidang disetujui",
  "pesan": "Kamu siap diuji. Dosen penguji dan jadwal sidang akan ditetapkan oleh staff.",
  "modul": "ta",
  "rujukan": { "tipe": "pengajuan_sidang_ta", "id": 12 },
  "dibaca": false,
  "read_at": null,
  "created_at": "2026-11-16T09:30:00.000000Z"
}
```

Respons daftar juga memuat `meta`: `current_page`, `per_page`, `total`, `last_page`, dan `unread_count`.

- `aksi` adalah kode tetap untuk memilih ikon atau halaman tujuan di frontend (daftar di bawah).
- `rujukan.tipe` dan `rujukan.id` menunjuk data terkait. Untuk semua event sidang (pengajuan, jadwal, revisi), `rujukan` selalu berupa `pengajuan_sidang_ta` dengan id pengajuan sidang.

## Daftar event

"Staff" berarti semua akun aktif dengan role staff, sekprodi, atau kaprodi (satu notifikasi per akun walau punya beberapa role). Pelaku aksi tidak menerima notifikasi atas aksinya sendiri kecuali ia memang termasuk penerima.

### KP

| Aksi | Penerima | Pemicu | Rujukan |
|---|---|---|---|
| `pendaftaran_kp.dikirim` | staff | Pendaftaran KP dibuat | `pendaftaran_kp` |
| `pendaftaran_kp.disetujui` | mahasiswa | Staff menyetujui | `pendaftaran_kp` |
| `pendaftaran_kp.ditolak` | mahasiswa | Staff menolak (memuat catatan) | `pendaftaran_kp` |
| `pembimbing_kp.ditetapkan` | mahasiswa | Pembimbing ditetapkan | `pendaftaran_kp` |
| `pembimbing_kp.ditugaskan` | dosen pembimbing | Pembimbing ditetapkan | `pendaftaran_kp` |
| `logbook_kp.dikirim` | pembimbing | Logbook baru | `logbook_kp` |
| `logbook_kp.dikirim_ulang` | pembimbing | Logbook ditolak lalu diubah | `logbook_kp` |
| `logbook_kp.disetujui` | mahasiswa | Pembimbing menyetujui | `logbook_kp` |
| `logbook_kp.ditolak` | mahasiswa | Pembimbing menolak (memuat catatan) | `logbook_kp` |
| `perpanjangan_kp.dikirim` | staff | Scan perpanjangan diunggah (status PENDING) | `perpanjangan_kp` |
| `perpanjangan_kp.disetujui` / `.ditolak` | mahasiswa | Keputusan staff | `perpanjangan_kp` |
| `penyelesaian_kp.tahap1_dikirim` | pembimbing | Tahap 1 dikirim atau dikirim ulang | `penyelesaian_kp` |
| `penyelesaian_kp.dikonfirmasi_dosen` | staff | Pembimbing mengonfirmasi tahap 1 | `penyelesaian_kp` |
| `penyelesaian_kp.tahap1_disetujui` | mahasiswa | Staff menyetujui tahap 1 (pesan "Silakan dicetak...") | `penyelesaian_kp` |
| `penyelesaian_kp.dikembalikan` | mahasiswa | Dosen atau staff meminta revisi (memuat catatan) | `penyelesaian_kp` |
| `penyelesaian_kp.tahap2_dikirim` | staff | Tahap 2 dikirim atau dikirim ulang | `penyelesaian_kp` |
| `penyelesaian_kp.selesai` | mahasiswa | Staff menyelesaikan proses KP | `penyelesaian_kp` |
| `penilaian_kp.final` | mahasiswa | Dosen pembimbing memfinalkan nilai KP | `pendaftaran_kp` |

### TA

| Aksi | Penerima | Pemicu | Rujukan |
|---|---|---|---|
| `pendaftaran_ta.dikirim` | staff | Mahasiswa mengirim pendaftaran | `pendaftaran_ta` |
| `pendaftaran_ta.disetujui` / `.ditolak` | mahasiswa | Keputusan staff (tolak memuat catatan) | `pendaftaran_ta` |
| `pembimbing_ta.ditugaskan` | pembimbing utama dan co | Pembimbing ditetapkan | `pendaftaran_ta` |
| `pembimbing_ta.ditetapkan` | mahasiswa | Setelah utama dan co lengkap (sekali) | `pendaftaran_ta` |
| `perpanjangan_ta.dikirim` | staff | Scan perpanjangan diunggah | `perpanjangan_ta` |
| `perpanjangan_ta.disetujui` / `.ditolak` | mahasiswa | Keputusan staff | `perpanjangan_ta` |
| `pengajuan_sidang.dikirim` | pembimbing utama | Pengajuan sidang dikirim | `pengajuan_sidang_ta` |
| `pengajuan_sidang.dikonfirmasi_dosen` | staff | Pembimbing utama mengonfirmasi | `pengajuan_sidang_ta` |
| `pengajuan_sidang.dikembalikan` | mahasiswa | Dosen atau staff mengembalikan (memuat catatan) | `pengajuan_sidang_ta` |
| `pengajuan_sidang.disetujui` | mahasiswa | Staff menyetujui (siap diuji) | `pengajuan_sidang_ta` |
| `jadwal_sidang.ditetapkan` | mahasiswa, pembimbing utama dan co | Jadwal ditetapkan | `pengajuan_sidang_ta` |
| `jadwal_sidang.diubah` | mahasiswa, pembimbing utama dan co | Tanggal, jam, atau ruang berubah | `pengajuan_sidang_ta` |
| `jadwal_sidang.penguji_ditugaskan` | dosen penguji | Ditugaskan (juga dikirim ulang saat jadwal disimpan ulang) | `pengajuan_sidang_ta` |
| `jadwal_sidang.dibatalkan` | mahasiswa, pembimbing, penguji | Jadwal dibatalkan | `pengajuan_sidang_ta` |
| `revisi.catatan_baru` / `revisi.catatan_diperbarui` | mahasiswa | Dosen menulis atau memperbarui catatan revisi | `pengajuan_sidang_ta` |
| `penilaian_sidang.lengkap` | pembimbing utama (ketua sidang) | Semua penilai sudah mengirim lembar penilaian | `pengajuan_sidang_ta` |
| `hasil_sidang.ditetapkan` | mahasiswa | Ketua sidang menetapkan hasil (keputusan, huruf, batas revisi) | `pengajuan_sidang_ta` |
| `revisi.naskah_dikirim` | pembimbing utama | Naskah revisi dikirim atau dikirim ulang | `pengajuan_sidang_ta` |
| `revisi.disetujui` / `revisi.ditolak` | mahasiswa | Keputusan pembimbing utama | `pengajuan_sidang_ta` |

## Catatan

- Notifikasi **tidak di-queue** (langsung ditulis ke database), jadi tidak butuh queue worker.
- Kegagalan membuat notifikasi hanya dicatat di log dan tidak pernah menggagalkan aksi utama.
- Belum ada: email, pengingat berbasis waktu (misalnya H-3 batas revisi), dan preferensi notifikasi per pengguna.
