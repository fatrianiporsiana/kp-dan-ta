# Email saat pengembangan

Fitur lupa password mengirim email berisi tautan ke halaman frontend (`FRONTEND_URL` + `/reset-password?token=...&email=...`). Untuk pengembangan, tidak perlu layanan email sungguhan.

## Opsi 1: Mailpit (disarankan)

Mailpit adalah kotak masuk palsu lokal (gratis, tanpa daftar). Semua email yang dikirim aplikasi masuk ke sana dan bisa dibuka di browser.

Jalankan sekali (jaringan Docker project harus sudah ada, yaitu setelah `docker compose up`):

```bash
docker run -d --name kp-ta-mailpit \
  --network website-kp-ta_kp-ta-network \
  -p 8025:8025 \
  axllent/mailpit
```

Di `.env`:

```env
MAIL_MAILER=smtp
MAIL_HOST=kp-ta-mailpit
MAIL_PORT=1025
MAIL_USERNAME=null
MAIL_PASSWORD=null
MAIL_SCHEME=null
MAIL_FROM_ADDRESS="no-reply@kp-ta.test"
```

```bash
docker compose exec app php artisan config:clear
```

Buka <http://localhost:8025> untuk melihat email. Menjalankan ulang container: `docker start kp-ta-mailpit`.

> Nama jaringan (`website-kp-ta_kp-ta-network`) mengikuti nama folder project. Kalau folder project kamu berbeda, cek dengan `docker network ls`.

## Opsi 2: Mailtrap (kotak masuk palsu di cloud)

Daftar gratis di mailtrap.io, buat *Email Testing inbox*, lalu salin kredensial SMTP-nya ke `.env` (`MAIL_MAILER=smtp`, `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`).

## Opsi 3: log

`MAIL_MAILER=log` (bawaan) hanya mencatat email ke `storage/logs/laravel.log`. Tidak ada email yang terkirim, dan tautan di dalam log berbentuk quoted-printable sehingga susah disalin. Cukup untuk memastikan aplikasi tidak error.

## Produksi

Ganti dengan SMTP sungguhan (misalnya SMTP kampus atau layanan email seperti Brevo/Resend yang punya paket gratis), lalu isi `MAIL_*` dan `MAIL_FROM_ADDRESS` dengan alamat pengirim resmi. Pastikan `FRONTEND_URL` menunjuk ke domain frontend produksi.
