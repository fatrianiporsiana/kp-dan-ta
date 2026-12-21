# Login dengan Google

Login Google **gratis**: memakai Google Identity Services (OAuth 2.0). Tidak perlu billing atau kartu kredit, dan tidak ada biaya per login. Yang dibutuhkan hanya sebuah **Client ID** dari Google Cloud Console.

> Tampilan Google Cloud Console sering berubah, jadi nama menu di bawah bisa sedikit berbeda.

## 1. Membuat Client ID (sekali saja)

1. Buka <https://console.cloud.google.com> dan login dengan akun Google. Buat **project baru** (gratis, billing tidak perlu diaktifkan).
2. Buka **APIs & Services -> OAuth consent screen** (atau **Google Auth Platform**).
   - **User type: External**.
   - Isi nama aplikasi, email dukungan, dan email kontak developer.
   - Scope: cukup bawaan (`openid`, `email`, `profile`). Jangan menambah scope sensitif.
   - Selama berstatus **Testing**, hanya akun yang didaftarkan di **Test users** (maksimal 100) yang bisa login. Untuk membuka ke semua akun Google, **Publish app** (status *In production*). Untuk scope dasar di atas biasanya tidak memerlukan proses verifikasi.
3. Buka **Credentials -> Create credentials -> OAuth client ID**.
   - Application type: **Web application**.
   - **Authorized JavaScript origins**: alamat frontend, misalnya `http://localhost:3000` (tambahkan domain produksi nanti).
   - *Authorized redirect URIs* tidak diperlukan untuk alur ini.
4. Salin **Client ID** (berakhiran `.apps.googleusercontent.com`). *Client secret* tidak dipakai.

Kalau kampus memakai Google Workspace dan kamu admin-nya, kamu bisa memilih user type **Internal** supaya hanya akun kampus yang bisa login (juga gratis).

## 2. Pengaturan backend

Di `.env`:

```env
GOOGLE_CLIENT_ID=xxxxxxxxxx.apps.googleusercontent.com
# opsional: batasi domain email yang boleh login (pisahkan dengan koma)
GOOGLE_ALLOWED_DOMAINS=contoh.ac.id,mhs.contoh.ac.id
```

Lalu bersihkan cache konfigurasi:

```bash
docker compose exec app php artisan config:clear
```

Jika `GOOGLE_CLIENT_ID` kosong, endpoint `POST /api/auth/google` membalas **503** (login Google nonaktif).

## 3. Alur untuk frontend

1. Muat skrip Google: `https://accounts.google.com/gsi/client`.
2. Inisialisasi dengan Client ID yang sama, lalu tampilkan tombol "Sign in with Google".
3. Saat pengguna memilih akun, Google memanggil callback dengan `response.credential` (ID token berbentuk JWT).
4. Kirim ke backend:

```http
POST /api/auth/google
Content-Type: application/json

{ "credential": "<response.credential>" }
```

5. Respons sukses sama dengan login biasa:

```json
{
  "success": true,
  "message": "Login berhasil.",
  "data": {
    "user": { "id": 1, "name": "...", "nomor_induk": "...", "email": "...", "is_active": true, "roles": ["mahasiswa"] },
    "token": "...",
    "token_type": "Bearer"
  }
}
```

Simpan `token` dan pakai sebagai `Authorization: Bearer <token>` seperti biasa.

## 4. Aturan di backend

- Token diverifikasi ke Google (audience harus sama dengan Client ID, issuer Google, dan email sudah terverifikasi).
- **Akun harus sudah terdaftar.** Registrasi tetap lewat `POST /api/auth/register` (memakai nomor induk). Backend tidak membuat akun otomatis dari Google.
- Login pertama dicocokkan lewat **email** (tanpa peduli huruf besar-kecil), lalu `google_id` disimpan; login berikutnya dicocokkan lewat `google_id`.
- Seperti login biasa, hanya satu sesi aktif (token lama dicabut). Role tetap diberikan oleh staff.
- Dibatasi 10 percobaan per menit.

| Status | Arti |
|---|---|
| 200 | Berhasil |
| 401 | Token Google tidak valid, kedaluwarsa, untuk aplikasi lain, atau email belum terverifikasi |
| 403 | Domain email tidak diizinkan, atau akun nonaktif |
| 404 | Email belum terdaftar di sistem |
| 409 | Akun sudah terhubung dengan akun Google lain |
| 422 | `credential` tidak dikirim |
| 429 | Terlalu banyak percobaan |
| 503 | Login Google belum dikonfigurasi, atau Google tidak dapat dihubungi |
