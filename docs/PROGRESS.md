# Progres Backend: Website Pendaftaran KP dan TA

Dokumen ini merangkum posisi project, cara menjalankannya, keputusan desain yang sudah disepakati, dan pekerjaan yang tersisa. Referensi endpoint ada di [`API.md`](API.md). Panduan terkait: [`GOOGLE_LOGIN.md`](GOOGLE_LOGIN.md), [`EMAIL_DEV.md`](EMAIL_DEV.md), dan [`NOTIFIKASI.md`](NOTIFIKASI.md).

Terakhir diperbarui setelah step **4l** (menu pengaturan KP dan TA).

## 1. Ringkasan

- **Backend:** Laravel 13, PHP 8.3-fpm, MySQL, nginx, phpMyAdmin; semuanya lewat Docker.
- **Autentikasi:** token Sanctum (`Authorization: Bearer <token>`). Login dengan email atau nomor induk, atau dengan Google. Satu sesi aktif per akun.
- **Role:** `mahasiswa`, `dosen`, `staff`, `sekprodi`, `kaprodi`, dan `super_admin`. Staff, sekprodi, dan kaprodi berbagi akses yang sama (middleware `full-access`), kecuali **penetapan pembimbing dan penguji** yang hanya boleh kaprodi dan sekprodi. `super_admin` hanya mengelola role akun. Kaprodi dan sekprodi boleh merangkap role `dosen`, sehingga bisa menjadi pembimbing dan penguji sekaligus (lihat 4j). "Dosen penguji" bukan role terpisah, melainkan dosen yang ditetapkan pada jadwal sidang.
- **Frontend:** dikerjakan terpisah (folder `frontend`), saat ini masih memakai data mock dan belum memanggil API ini.
- **Pembagian kerja:** backend (API, Model, Controller) dikerjakan satu orang; frontend oleh rekan.

## 2. Menjalankan project

```bash
cp .env.example .env            # lalu isi/cek nilai DB_* (lihat catatan di file)
docker compose up -d --build
docker compose exec app composer install      # jika vendor masih kosong
docker compose exec app php artisan key:generate
docker compose exec app php artisan migrate
docker compose exec app php artisan db:seed
```

| Layanan | Alamat |
|---|---|
| API | `http://localhost:8080/api` |
| phpMyAdmin | `http://localhost:8081` |
| MySQL (dari host) | port `3307` |

**Akun contoh** (dibuat seeder, hanya di environment non-production):

| Email | Password | Role |
|---|---|---|
| `user@user.com` | `user123` | mahasiswa |
| `dosen@dosen.com` | `dosen123` | dosen |
| `admin@admin.com` | `admin123` | staff, sekprodi, kaprodi |
| `superadmin@admin.com` | `superadmin123` | super_admin |

Seeder bersifat idempotent: akun dicari berdasarkan email dan yang sudah ada tidak diubah. Tambah akun uji lain di `database/seeders/DatabaseSeeder.php` (`seedAccount(...)`), lalu jalankan `db:seed` lagi.

### Menjalankan tes

Tes memakai database MySQL terpisah, `website_kp_ta_test`, yang harus dibuat sekali (phpMyAdmin, login `root`, tab SQL):

```sql
CREATE DATABASE IF NOT EXISTS website_kp_ta_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
GRANT ALL PRIVILEGES ON website_kp_ta_test.* TO 'laravel'@'%';
FLUSH PRIVILEGES;
```

```bash
docker compose exec app php artisan test
```

`phpunit.xml` memaksa `DB_DATABASE=website_kp_ta_test`, dan `tests/TestCase.php` menghentikan tes jika nama database tidak berakhiran `_test`, supaya `RefreshDatabase` tidak pernah menghapus database development.

## 3. Status modul

| Modul | Status |
|---|---|
| Auth, role, daftar dosen | Selesai |
| Dokumen privat + unduh terautentikasi | Selesai |
| Template dokumen (kuesioner KP, logbook TA, BAP) | Selesai |
| KP: pendaftaran, pembimbing, logbook, perpanjangan, penyelesaian 2 tahap | Selesai |
| TA: pendaftaran (lampiran dinamis, 2 pembimbing) | Selesai |
| TA: perpanjangan | Selesai |
| TA: pengajuan sidang | Selesai |
| TA: jadwal sidang + dosen penguji (cek bentrok) | Selesai |
| TA: revisi pasca sidang | Selesai |
| Penilaian KP (format kurikulum 2019 dan angkatan 2024) | Selesai |
| Penilaian TA | Belum (menunggu komponen dari Pak Danang) |
| Penyelesaian TA + verifikasinya | Belum (menunggu keputusan prodi) |
| Profil (nama, email), ganti password, lupa password (email), login Google | Selesai |
| Notifikasi dalam aplikasi (daftar, badge, tandai dibaca) | Selesai |
| PDF formulir nilai KP dan logbook KP | Selesai (layout logbook sementara) |
| PDF kartu kuning (kartu bimbingan KP) | Selesai |

## 4. Alur status per modul

- **KP pendaftaran:** `PENDING` (setelah dibuat) -> staff `APPROVED` (dokumen `transkrip`, `krs`, `bayar` wajib lengkap) atau `REJECTED` (catatan). Setelah itu staff menetapkan pembimbing. Dokumen terkunci setelah `APPROVED`.
- **Logbook KP (hanya KP rekognisi):** `PENDING` -> dosen pembimbing `APPROVED`/`REJECTED`. Hanya bisa diisi setelah pendaftaran disetujui dan pembimbing ditetapkan. Entry `APPROVED` tidak bisa diubah.
- **Perpanjangan (KP dan TA):** `DRAFT` (alasan, durasi 1-12 bulan) -> unggah scan bertanda tangan -> `PENDING` -> staff `APPROVED`/`REJECTED`. Dosen hanya melihat (tanda tangan dilakukan manual).
- **Penyelesaian KP:** tahap 1 (laporan, kartu bimbingan, kuesioner): dosen mengonfirmasi lalu staff `APPROVED`. Tahap 2 (tanda terima, laporan final): staff `COMPLETED`. Revisi: kirim ulang seluruh berkas tahap tersebut.
- **TA pendaftaran:** `DRAFT` -> unggah lampiran satu per satu -> `submit` (server mengecek lampiran sesuai konsentrasi) -> `PENDING` -> staff `APPROVED`/`REJECTED` -> staff menetapkan pembimbing utama dan co.
- **Pengajuan sidang TA:** `DRAFT` -> `submit` -> `PENDING` (menunggu pembimbing utama, lalu staff) -> `APPROVED` ("siap diuji") atau `REJECTED`. Field `menunggu` pada response menunjukkan `dosen` atau `staff`.
- **Jadwal sidang:** staff menetapkan tanggal, jam mulai/selesai, ruang, dan 1-3 dosen penguji untuk pengajuan `APPROVED`; ada pengecekan bentrok (dosen dan ruang).
- **Revisi pasca sidang:** batas 14 hari sejak tanggal sidang (hanya ditandai `terlambat`). Dosen terlibat menulis satu catatan; mahasiswa mengunggah naskah revisi; pembimbing utama menyetujui/menolak; status naskah `BELUM` -> `PENDING` -> `APPROVED`/`REJECTED`.

## 4b. Akun, email, dan login Google

- **Profil:** `PUT /api/auth/profile` (nama, email). Nomor induk tidak bisa diubah sendiri.
- **Ganti password:** `PUT /api/auth/password` (`current_password`, `password`, `password_confirmation`, minimal 8 karakter). Token di perangkat lain dicabut.
- **Lupa password:** `POST /api/auth/forgot-password` mengirim email berisi tautan ke `FRONTEND_URL/reset-password?token=...&email=...`; `POST /api/auth/reset-password` mengatur password baru (token sekali pakai, semua sesi lama dicabut). Response `forgot-password` selalu sama agar email terdaftar tidak bisa ditebak.
- **Login Google:** `POST /api/auth/google` dengan `credential` (ID token dari Google Identity Services). Gratis; akun harus sudah terdaftar dan dicocokkan lewat email atau `google_id`. Setup di [`GOOGLE_LOGIN.md`](GOOGLE_LOGIN.md).
- **Email saat pengembangan:** gunakan Mailpit atau `log`; lihat [`EMAIL_DEV.md`](EMAIL_DEV.md).
- **Pembatasan:** login 10 per menit, login Google 10 per menit, lupa/reset password 5 per menit (per IP).

## 4c. Notifikasi dalam aplikasi

- Notifikasi dibuat otomatis dari perubahan data lewat **observer model** (`app/Observers/NotifikasiObserver.php`, didaftarkan di `AppServiceProvider`), sehingga controller tidak diubah. Penyimpanan memakai notifikasi database bawaan Laravel (tabel `notifications`).
- Endpoint: `GET /api/notifications`, `GET /api/notifications/unread-count`, `PATCH /api/notifications/{id}/read`, `POST /api/notifications/read-all`, `DELETE /api/notifications/{id}`.
- Penerima "staff" = semua akun aktif ber-role staff, sekprodi, atau kaprodi (tanpa duplikat). Daftar lengkap kode `aksi`, penerima, dan rujukan ada di [`NOTIFIKASI.md`](NOTIFIKASI.md).
- Notifikasi tidak di-queue dan kegagalannya hanya dicatat di log (aksi utama tidak pernah gagal karenanya).
- Belum ada: email, pengingat berbasis waktu, dan preferensi per pengguna.

## 4g. Penilaian KP

- Mahasiswa mengisi **angkatan** saat mendaftar KP. Skema dipilih otomatis: angkatan sampai 2023 memakai `kp-2019`, angkatan 2024 ke atas memakai `kp-2024`. Data KP lama yang angkatannya kosong perlu diisi dulu (dosen mendapat 409).
- `kp-2019`: Komponen A Bimbingan & Tata Tulis (bobot 60) dan Komponen B Presentasi Hasil KP (bobot 40). `kp-2024`: Komunikasi, Problem Solving, Adaptasi, Berfikir Kritis, Kerjasama Tim, Kreativitas (bobot sama, rata-rata).
- Nilai diisi manual oleh **dosen pembimbing KP** (0-100 per komponen), disimpan sebagai DRAFT, lalu difinalkan. Nilai akhir = rata-rata berbobot, dibulatkan dua desimal. Huruf: 85 A, 80 A-, 75 B+, 70 B, 60 C+, 55 C; di bawah 55 belum diatur (huruf kosong).
- Status khusus **T** (KP belum selesai dan batas waktu bimbingan terlampaui) dan **E** (tidak ada bimbingan selama batas waktu) bisa dipilih sebagai pengganti nilai.
- Mahasiswa melihat nilai setelah FINAL (notifikasi `penilaian_kp.final`). Staff melihat dan memfilter. Kaprodi/sekprodi bisa membuka kunci nilai final untuk koreksi.
- Skema dan komponen disimpan sebagai data (`skema_penilaians`, `komponen_penilaians`), sehingga skema TA nanti cukup ditambahkan barisnya. Formulir nilai dalam PDF menyusul bersama mesin PDF (4f).

## 4f. Dokumen PDF

- Memakai paket `dompdf/dompdf` lewat `App\Support\PdfRenderer` (akses berkas dibatasi ke folder project, sumber dari internet dimatikan). Layout ada di `resources/views/pdf/`.
- **Formulir nilai KP** mengikuti formulir "Nilai Laporan Kerja Praktek" (format 2019 dan 2024). Dosen pembimbing dan staff bisa mengunduh kapan saja setelah nilai diisi (draft diberi tanda DRAFT); mahasiswa setelah final.
- **Logbook KP** berisi entri yang sudah disetujui pembimbing, hanya untuk KP rekognisi. Formatnya mengikuti "Logbook Kegiatan Harian" (Form M5, Pedoman Magang IDUKA MBKM FT-UTAMA).
- Identitas prodi di PDF diatur lewat `PRODI_NAMA`, `PRODI_KOTA`, dan `PRODI_NAMA_KAPRODI` (kosong = nama akun ber-role kaprodi).
- **Kartu kuning** (kartu bimbingan KP, 2 halaman: data mahasiswa dan pembimbing, batas waktu, kotak pengesahan dan perpanjangan, lalu tabel catatan bimbingan 15 baris dan persetujuan penyelesaian) diunduh staff/sekprodi/kaprodi untuk KP yang sudah disetujui, untuk dicetak di kertas kuning. Batas waktu bimbingan bisa dikirim lewat `?batas_waktu=Y-m-d`. Logo kampus dicetak dari `resources/images/logo-widyatama.png`.

## 4h. Penilaian sidang TA (BAP)

- Skema `ta-sidang`: 18 komponen skor 1-5. Isi (14 komponen: Pendahuluan, Kajian Teoretis, Metode, Hasil) berbobot 60%, Sikap Ilmiah (4 komponen) 40%. Nilai aspek = subtotal x 100 / skor maksimal.
- Penilai: pembimbing utama ("Pembimbing", 50%) dan setiap penguji (50% dibagi rata: 2 penguji = 25% masing-masing). Pembimbing pendamping tidak mengisi lembar.
- Lembar diisi pada/sesudah tanggal sidang (DRAFT), lalu dikirim (terkunci). Setelah semua terkirim, ketua sidang (pembimbing utama) menetapkan hasil: lulus tanpa revisi, lulus dengan revisi (wajib batas revisi), atau tidak lulus. Nilai di bawah 55 tidak bisa dinyatakan lulus.
- Batas revisi dari hasil sidang menggantikan batas default 14 hari di fitur revisi.
- Catatan revisi dosen bisa per bab (Umum, Bab I-VI); teks bebas lama tetap didukung dan tampil sebagai "Umum" di PDF.
- Kaprodi/sekprodi dapat membuka kunci (hasil dihapus, lembar kembali DRAFT). Staff mengunduh BAP PDF (bertanda DRAFT bila hasil belum ditetapkan).
- Jalur jurnal memakai lembar yang sama. Sekretaris sidang di BAP hanya kolom tanda tangan.

## 4i. Formulir permohonan otomatis

- Form KP, Form TA Skripsi, dan Form Jurnal Mandiri dibuat otomatis dari data pendaftaran (PDF, siap cetak). Form TA mengikuti jalur pendaftaran (skripsi atau jurnal).
- Tersedia setelah pendaftaran dikirim (bukan DRAFT) untuk mahasiswa pemilik dan staff/sekprodi/kaprodi.
- Semester dihitung dari angkatan (KP: angkatan pendaftaran KP; TA: angkatan dari pendaftaran KP terbaru mahasiswa). Kosong jika angkatan tidak ada.
- Bagian "Menyetujui" (tanggal penetapan pembimbing, nama Kaprodi, dosen pembimbing/co) terisi setelah disetujui dan pembimbing ditetapkan; sebelumnya kosong untuk diisi tangan.
- Nomor telepon mahasiswa dicetak di kolom Telp (KP) atau Hp (TA/jurnal); telepon rumah tidak disimpan sistem.

## 4j. Kaprodi/sekprodi merangkap dosen

- Kaprodi dan sekprodi bisa memegang tiga peran: pimpinan prodi (menetapkan pembimbing, penguji, dan jadwal), dosen pembimbing, dan dosen penguji.
- Caranya: super admin memberi role `dosen` bersama `kaprodi` dan/atau `sekprodi` (`PUT /api/admin/users/{id}/roles` dengan `{"roles": ["dosen", "kaprodi"]}`). Profil dosen dibuat otomatis, jadi akun itu muncul di `GET /api/dosen` dan bisa dipilih sebagai pembimbing atau penguji.
- Menu dosen (`/api/kp/dosen/...`, `/api/ta/dosen/...`, `/api/ta/penguji/...`) memakai role `dosen`, sedangkan menu pimpinan memakai `full-access`/`role:kaprodi,sekprodi`. Akun rangkap bisa membuka keduanya dengan token yang sama.
- Kaprodi boleh menetapkan dirinya sendiri sebagai pembimbing atau penguji. Aturan lama tetap berlaku: pembimbing tidak boleh menguji mahasiswanya sendiri.
- Role `dosen` tidak boleh digabung dengan `staff` atau `mahasiswa`. Kaprodi tanpa role `dosen` tetap tidak bisa membuka menu dosen.
- Seeder non-production menambah akun contoh `kaprodi@dosen.com` / `kaprodi123` dengan role `dosen` + `kaprodi`.
- Endpoint lama `Staff\UserRoleController` (sudah tidak dipakai di route sejak 4e) dihapus.
- Frontend: field `roles` pada respons login berisi lebih dari satu role untuk akun ini, jadi tampilkan menu pimpinan dan menu dosen (atau pilihan ganti peran).

## 4k. Status aktif dosen

- Kolom `dosens.is_active` (default aktif, termasuk data lama). Ini terpisah dari `users.is_active` yang mengatur login: dosen cuti bisa nonaktif tetapi tetap login.
- Dosen dianggap aktif jika status dosen dan akunnya sama-sama aktif. `akun_aktif` pada response menunjukkan status akunnya.
- `GET /api/dosen` default hanya dosen aktif; `?status=nonaktif|semua` untuk staff/sekprodi/kaprodi. Status diubah lewat `PATCH /api/dosen/{id}/status` oleh peran yang sama.
- Dosen nonaktif ditolak (422) sebagai usulan, pembimbing, dan penguji baru. Bimbingan dan penilaian yang sudah berjalan tidak terpengaruh, dan penguji yang sudah ditetapkan tetap boleh dipakai saat jadwalnya diubah.

## 4l. Pengaturan KP dan TA

- Menu staff/sekprodi/kaprodi untuk template dokumen, periode kartu bimbingan, dan pengumuman, masing-masing terpisah untuk KP dan TA.
- **Template diunduh mahasiswa:** `laporan-kp`, `kuesioner-kp`, `laporan-ta`, `kuesioner-ta`, `logbook-ta`. Tersedia sebagai file asli (`/download`) dan PDF (`/pdf`).
- **Template dokumen otomatis:** kartu bimbingan KP/TA, Form KP, Form TA Skripsi, Form Jurnal Mandiri. Tanpa unggahan dipakai tampilan bawaan (Blade). Setelah staff mengunggah .docx, endpoint cetak yang sama langsung memakainya.
- Data diisi lewat penanda seperti `${nama}`. Penanda `${nama}`, `${nim}`, `${judul}` wajib ada dan penanda yang tidak dikenal ditolak saat unggah. Contoh template ada di `resources/templates`.
- Konversi ke PDF memakai LibreOffice di container app (lihat `Dockerfile`), jadi container perlu di-build ulang. Tanpa itu, unggah Word mendapat 503; dokumen bawaan tetap jalan.
- Formulir nilai KP, logbook KP, dan BAP sidang tetap memakai tampilan bawaan karena berisi tabel dan perhitungan nilai.
- Batas waktu di kartu: `?batas_waktu`, lalu batas khusus di penilaian KP, lalu periode. Periode berlaku saat kartu dicetak, jadi cetak ulang kartu lama memakai periode terbaru kecuali `?batas_waktu` diisi.
- Kartu bimbingan TA mengikuti format kartu KP karena belum ada format resmi dari prodi.

## 5. Konvensi API

- Response: `{ "success": true|false, "message": "...", "data": ... }`. Kode: 200/201, 401, 403, 404, 409 (status atau aturan tidak mengizinkan), 422 (validasi).
- Body `POST`/`PUT`/`PATCH` memakai **JSON**, kecuali endpoint upload yang memakai **form-data** (jangan set header `Content-Type` manual).
- Field boolean pada form-data dikirim `1`/`0`, bukan `true`/`false`.
- Filter dikirim lewat query string (`?status=...`).
- **Dokumen disimpan privat** (`storage/app/private`), path file tidak pernah ditampilkan di response. Unduh lewat `GET /api/kp/dokumen/{id}/download` dengan header `Authorization` (frontend: ambil sebagai blob; tautan `<a href>` biasa tidak membawa token).
- Ukuran upload: pas foto sidang 2 MB; naskah revisi 10 MB; berkas penyelesaian KP 10 MB per file; lampiran lain 5 MB. Batas nginx/PHP perlu `32M` (`docker/nginx/default.conf` dan `docker/php/uploads.ini`).
- Validasi upload memakai `mimes` (ekstensi dari isi file) dan `mimetypes` (tipe MIME yang terdeteksi) lewat helper `App\Support\AturanBerkas`: PDF, gambar (JPG/PNG untuk pas foto), dan template (PDF/Word/Excel).
- Id dosen pada request (usulan, pembimbing, penguji) adalah id tabel `dosens`, bukan id user.
- Perubahan status wajib catatan saat menolak (`REJECTED`).

## 6. Keputusan desain dan asumsi (sudah disepakati)

- KP tidak memiliki dokumen "Form KP" terpisah: pendaftaran KP dilakukan langsung lewat website.
- Form pendaftaran TA juga diisi di website, jadi lampiran "Form TA Skripsi/Jurnal" dihapus (lampiran umum pendaftaran TA 6 item, ditambah 1 sesuai konsentrasi).
- KP punya dua jenis (`jenis_kp`): `rekognisi` (wajib mengisi logbook) dan `non_rekognisi` (tanpa logbook). Data lama dianggap rekognisi. `jenis_kp` wajib diisi saat mendaftar KP.
- Formulir pendaftaran TA diisi awal dari pendaftaran KP terbaru lewat `GET /api/ta/pendaftaran/isian-awal`; mahasiswa tetap bisa mengubahnya.
- Penetapan pembimbing KP/TA dan penguji (yang menempel pada jadwal sidang, satu endpoint) hanya oleh **kaprodi dan sekprodi**. Staff hanya melihat, memfilter, dan mengecek bentrok jadwal.
- Role akun dikelola oleh **super admin** lewat `GET /api/admin/users` dan `PUT /api/admin/users/{id}/roles`. Role `super_admin` tidak bisa diberikan lewat API, hanya lewat `php artisan akun:buat-superadmin <email>` (untuk produksi; seeder membuat akun contoh di non-production).
- Daftar dosen (`GET /api/dosen`) menampilkan `jumlah_bimbingan_kp` dan `jumlah_bimbingan_ta` untuk semua peran yang boleh mengaksesnya; `?q=` dipakai untuk autocomplete nama.
- Kolom kota tempat KP memakai saran `GET /api/kota?q=` (daftar awal ditambah kota yang pernah diisi mahasiswa).
- TA tidak memiliki logbook; logbook TA hanya template yang bisa diunduh.
- Logbook dan BAP untuk TA hanya berupa template yang bisa diunduh (bukan fitur).
- Konfirmasi kesiapan sidang dan persetujuan naskah revisi dilakukan oleh **pembimbing utama**; co-pembimbing hanya melihat.
- Pembimbing (utama atau co) tidak boleh menjadi penguji mahasiswanya sendiri. Jumlah penguji 1 sampai 3.
- Penguji hanya boleh mengunduh `draf_laporan`, `jurnal`, dan `naskah_revisi` mahasiswa yang diujinya.
- Konsentrasi pendaftaran TA diterima sebagai `reg_a` atau `reg_b` (pemetaan nama konsentrasi ke Reg A/B dilakukan frontend).
- Perpanjangan: durasi 1-12 bulan; selama ada pengajuan `DRAFT`/`PENDING` belum bisa membuat yang baru.
- Hasil sidang dicatat lewat penilaian sidang (4h). Alur lanjutan mahasiswa yang tidak lulus (sidang ulang) belum dimodelkan.
- Template internal (misalnya BAP) memberi mahasiswa **403**, bukan sekadar disembunyikan.

## 7. Pertanyaan terbuka (butuh keputusan prodi)

1. Penilaian TA sudah mengikuti BAP (4h); perlu konfirmasi prodi soal bobot penguji dibagi rata dan nilai minimal lulus 55. Untuk KP: huruf bagi nilai di bawah 55 belum diatur pada formulir, dan bobot komponen format 2024 diasumsikan sama.
2. Alur **penyelesaian TA** dan verifikasinya.
3. Alur mahasiswa yang **tidak lulus** sidang (daftar sidang ulang).
4. Apakah cukup pembimbing utama yang menyetujui revisi akhir (atau perlu penguji juga).
5. Pemetaan nama konsentrasi ke Reg A/B, rentang skor TOEFL, dan batas durasi perpanjangan.
6. Aturan pemberian role: sudah diputuskan, hanya super admin yang mengelola role (4e). Yang masih terbuka: apakah staff perlu bisa mengatur tanggal, jam, dan ruang sidang (sekarang satu paket dengan penetapan penguji, jadi hanya kaprodi dan sekprodi).
7. Dokumen PDF lain yang mungkin dibutuhkan (lembar pengesahan, surat tugas penguji, undangan sidang) menunggu format dari prodi.
8. Email produksi (SMTP kampus atau layanan email) dan akun Google OAuth untuk produksi (domain frontend, daftar domain email yang diizinkan, status aplikasi *In production*).

## 8. Catatan teknis dan utang yang diketahui

- `compose.yaml`: healthcheck MySQL masih memakai password root `root123` (hardcode), jadi `DB_ROOT_PASSWORD` harus `root123`.
- Timezone aplikasi sekarang bisa diatur lewat `APP_TIMEZONE` (default `UTC` bila tidak diisi). Untuk WIB isi `APP_TIMEZONE=Asia/Jakarta` di `.env` lalu `php artisan config:clear`; perbandingan "hari ini" (tanggal sidang, jadwal) mengikuti zona waktu ini.
- Registrasi `POST /api/auth/register` terbuka untuk umum (akun tanpa role tidak bisa mengakses fitur apa pun sampai staff memberi role).
- Controller perpanjangan KP dan TA mirip dan masih terpisah (sengaja, agar modul KP yang stabil tidak tersentuh); bisa digabung belakangan.
- Branch kerja saat ini `feature/backend-step1` berisi seluruh pekerjaan; digabung ke `main` setelah seluruh pekerjaan selesai.
- Frontend belum terhubung: nama role (`dosen_pembimbing`/`dosen_penguji` di frontend, `dosen` di backend), `nim` versus `nomor_induk`, login hanya email, serta bentuk data pendaftaran perlu disamakan.

## 9. Rencana revisi berikutnya

- **4e (selesai):** penetapan pembimbing dan penguji hanya kaprodi/sekprodi, filter daftar jadwal sidang, super admin, jumlah bimbingan di daftar dosen, dan saran kota.
- **4f:** mesin PDF: kartu kuning (diunduh staff setelah approve) dan PDF logbook setelah disetujui pembimbing. Menunggu template dari prodi.
- **4g (selesai):** penilaian KP di web dengan format kurikulum 2019 dan angkatan 2024, angkatan saat pendaftaran KP, finalisasi, dan buka kunci. Formulir nilai PDF menyusul di 4f.
- **4h (selesai):** penilaian sidang TA sesuai BAP, penetapan hasil oleh ketua sidang, catatan revisi per bab, dan BAP PDF.
- Pendaftaran KP kini wajib mengisi `angkatan` (4g).
