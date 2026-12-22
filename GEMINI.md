# Pedoman Pengembangan Repository (`kp-ta-frontend`)

Dokumen ini menjadi aturan kerja utama bagi agen saat membaca, mengubah, atau menambah fitur pada aplikasi frontend Sistem Informasi Kerja Praktek (KP) & Tugas Akhir (TA) di `frontend/`.

---

## 1. Struktur Folder `frontend/src/`

Selalu pahami peta file berikut sebelum membuat perubahan:

- **Entry, Auth, & State Global**:
  - `frontend/src/App.tsx`: Definisi seluruh route KP, TA, Prodi, dan Auth (`Guard`, `Only`, `Index`, `TAIndex`).
  - `frontend/src/Auth.tsx`: `AuthProvider`, `useAuth`, dan `ROLE_LABEL` (manajemen sesi user, modul `kp`/`ta`, dan role aktif).
  - `frontend/src/types.ts`: Tipe bersama (`Role`, `Mod`, `Status`, `User`, `Item`, `Notif`, `Db`).
  - `frontend/src/store.ts`: Konstanta `API` (`REACT_APP_API_URL`) dan mock data layer global (`login`, `loginGoogle`, `loadDb`, `saveDb`, `useDb`).
- **Komponen Bersama (`frontend/src/components/`)**:
  - `Layout.tsx`: Shell utama aplikasi setelah login (sidebar navigasi `<aside>`, header, dropdown notifikasi & profil, `<Outlet />`, `Footer`).
  - `DesignSystem.tsx`: Komponen standar desain (`DsSectionCard`, `DsGreetingBanner`, `DsPrimaryButton`, `DsAccentButton`, `DsOutlineButton`, `DsStepIndicator`).
  - `ui.tsx`: Primitif UI umum (`Card`, `Btn`, `btnCls`, `Field`, `FileField` dengan verifikasi MIME & header `%PDF-`, dll.).
  - `ActionPopup.tsx`: Modal feedback aksi (`ActionPopup`, `useActionPopup`).
  - `Footer.tsx`: Komponen footer aplikasi.
- **Modul Halaman (`frontend/src/pages/`)**:
  - Halaman umum: `Login.tsx`, `Select.tsx`, `Notifications.tsx`.
  - `pages/ForgotPassword/`: `api.ts`, `shared.tsx` (`AuthPage`, `Logo`, dll.), `LupaPassword.tsx`, `VerifikasiEmail.tsx`, `GantiPassword.tsx`, `index.ts`.
  - `pages/kp/`:
    - `pages/kp/mahasiswa/`: `api.ts`, `shared.tsx`, `Dashboard.tsx`, `Register.tsx`, `RegisterDocs.tsx`, `Logbook.tsx`, `Extension.tsx`, `Completion.tsx`, `Nilai.tsx`, `index.ts`.
    - `pages/kp/staff/`: `api.ts`, `shared.tsx`, `Dashboard.tsx`, `Verify.tsx`, `RegistrationDetail.tsx`, `Extension.tsx`, `ExtensionVerify.tsx`, `Completion.tsx`, `KpiSummary.tsx`, `DocumentSettingsPage.tsx`, `KpDocumentSettingsPanel.tsx`, `kpDocumentConfig.ts`, `kpDocumentsPdf.ts`, `index.ts`.
    - `pages/kp/dosen/`: `api.ts`, `shared.tsx`, `Dashboard.tsx`, `Logbook.tsx`, `Nilai.tsx`, `index.tsx`.
    - `pages/kp/penilaianKp.ts`: Utilitas penilaian & cetak PDF nilai KP.
  - `pages/ta/`:
    - `pages/ta/mahasiswa/`: `api.ts`, `shared.tsx`, `Dashboard.tsx`, `Register.tsx`, `Status.tsx`, `Extension.tsx`, `Defense.tsx`, `DefenseStatus.tsx`, `Revision.tsx`, `Completion.tsx`.
    - `pages/ta/staff/`: `api.ts`, `shared.tsx`, `Dashboard.tsx`, `Verify.tsx`, `Supervisors.tsx`, `VerifyDefense.tsx`, `ScheduleDefense.tsx`, `index.ts`.
    - `pages/ta/dosen/`: `api.ts`, `shared.tsx`, `Dashboard.tsx`, `Advisees.tsx`, `Schedule.tsx`, `BAP.tsx`, `index.ts`.
  - `pages/prodi/`: `api.ts`, `shared.tsx`, `Dashboard.tsx`, `PenetapanDosen.tsx`, `RekapKP.tsx`, `RekapTA.tsx`, `index.ts`.

---

## 2. Pemeriksaan File & Kebijakan Dependensi (`frontend/`)

1. **Periksa sebelum mengubah**: Sebelum menulis atau mengedit kode, selalu baca `frontend/package.json` dan periksa file/modul terkait di `frontend/src/` untuk memastikan pola, tipe, dan utilitas yang sudah tersedia.
2. **Utamakan paket & komponen yang sudah ada**:
   - Dependensi yang sudah terpasang meliputi `react`, `react-dom`, `react-router-dom`, `lucide-react`, `react-icons`, `tailwindcss`, dan `typescript`.
   - Jangan menambahkan dependensi baru jika kebutuhan dapat diselesaikan secara bersih dengan paket dan komponen yang sudah ada.
3. **Konfirmasi wajib sebelum menginstal paket baru**:
   - Dilarang menjalankan `npm install` / `pnpm add` / `yarn add` secara sepihak.
   - Jika ada paket baru yang dinilai relevan, profesional, dan memberikan nilai tambah nyata, **ajukan dan sarankan terlebih dahulu** kepada pengguna beserta alasan teknisnya (manfaat, dampak ukuran bundle, alternatif dengan paket yang ada) dan **minta konfirmasi eksplisit** sebelum menginstalnya.

---

## 3. Pemakaian Ulang Komponen Bersama & Konsolidasi Sidebar

1. **Gunakan ulang `components/` dan `shared.tsx`**:
   - Prioritaskan komponen dari `frontend/src/components/` (`Layout.tsx`, `DesignSystem.tsx`, `ui.tsx`, `ActionPopup.tsx`, `Footer.tsx`) sebelum membuat komponen UI baru.
   - Untuk komponen atau hook khusus satu peran/modul (seperti `useSnapshot`, badge status, modal pratinjau, formatter tanggal), tempatkan dan gunakan ulang dari `shared.tsx` di folder modul masing-masing (`pages/kp/*/shared.tsx`, `pages/ta/*/shared.tsx`, `pages/prodi/shared.tsx`, `pages/ForgotPassword/shared.tsx`).
2. **Satukan sidebar bersama agar tidak duplikat**:
   - Sidebar navigasi utama aplikasi harus tetap terpusat di satu komponen bersama (`frontend/src/components/Layout.tsx`) yang dipanggil melalui route parent di `App.tsx`, bukan disalin ke masing-masing halaman.
   - Jika beberapa halaman membutuhkan sidebar sekunder atau shell samping yang sama (misalnya panel status samping di dashboard atau layout split-screen auth seperti `AuthPage` di `pages/ForgotPassword/shared.tsx`), **ekstrak menjadi satu komponen bersama** lalu panggil komponen tersebut dari halaman-halaman yang membutuhkannya agar tidak terjadi duplikasi markup dan logika.

---

## 4. Sentralisasi `localStorage` & Kesiapan Migrasi Backend

> Untuk prosedur detail implementasi dan refactoring, ikuti skill [`.agents/skills/localstorage-module/SKILL.md`](./.agents/skills/localstorage-module/SKILL.md).

1. **Pusatkan seluruh akses `localStorage` di `api.ts` modul**:
   - Komponen UI (`.tsx`) **tidak boleh** memanggil `localStorage.getItem`, `localStorage.setItem`, atau `localStorage.removeItem` secara langsung.
   - Semua pembacaan dan penulisan `localStorage` wajib dienkapsulasi di `api.ts` modul terkait (atau `store.ts` / `Auth.tsx` untuk sesi & DB global).
   - *Catatan kode eksisting*: Beberapa file lama masih mengakses storage langsung (mis. `components/Layout.tsx`, `pages/kp/mahasiswa/Logbook.tsx`, `pages/kp/penilaianKp.ts`, `pages/kp/staff/kpDocumentConfig.ts`). Saat menyentuh file-file tersebut atau menambah penyimpanan baru, pindahkan aksesnya ke `api.ts` modul terkait.
2. **Key terstruktur, parsing aman, dan fallback default**:
   - Gunakan konstanta key yang terstruktur dan berversi bila perlu (mis. `kp_students`, `kp_notifications`, `kp_document_settings_v1`, `kp_logbook_details`, `kp_grade_details`, atau pola `<modul>_<entitas>_v1`).
   - Bungkus setiap akses `localStorage` dalam `try/catch`, cek ketersediaan `window`, lakukan validasi struktur hasil `JSON.parse`, dan kembalikan nilai fallback default yang valid jika kosong/rusak.
3. **Tipe data jelas untuk migrasi ke backend**:
   - Definisikan interface/type TypeScript secara eksplisit di `api.ts` (dan gunakan ulang `Status` dari `frontend/src/types.ts` bila sesuai).
   - Ekspos operasi melalui fungsi atau objek API async (seperti `kpApi`, `kpStaffApi`, `dosenKpApi`, `prodiApi`, `taApi`, `taStaffApi`, `taDosenApi`, `forgotApi`) agar saat integrasi ke backend Laravel (`API` di `store.ts`), implementasi internal dapat diganti ke `fetch` tanpa mengubah komponen UI.

---

## 5. Autocomplete Kota, Auto-Generate Dokumen, & Keamanan Data

1. **Arsitektur Autocomplete Kota**:
   - Simpan daftar referensi kota di layer data/konstanta terpusat (seperti `CITY_OPTIONS` di `pages/kp/mahasiswa/api.ts`), bukan hardcode berulang di komponen halaman.
   - Pisahkan komponen input autocomplete UI (pencarian case-insensitive, navigasi keyboard `Escape`/`Enter`, klik di luar untuk menutup) agar bersih, aksesibel (`autoComplete="off"`), dan mudah digunakan ulang di form lain.
2. **Arsitektur Auto-Generate Dokumen**:
   - Pisahkan konfigurasi template dan generator dokumen dari komponen halaman (ikuti pola `pages/kp/staff/kpDocumentConfig.ts` dan `pages/kp/staff/kpDocumentsPdf.ts`).
   - Setiap data mahasiswa/instansi/dosen yang dirender ke HTML cetak atau dokumen PDF **wajib di-escape** (gunakan helper seperti `esc()` dan `escBr()`) untuk mencegah injeksi HTML/XSS.
   - Saat membuat pratinjau file menggunakan `URL.createObjectURL(...)` (seperti di `pages/kp/mahasiswa/RegisterDocs.tsx`), pastikan `URL.revokeObjectURL(...)` dipanggil saat cleanup agar tidak terjadi kebocoran memori.
3. **Keamanan Data**:
   - Jangan pernah menyimpan password plaintext, token rahasia, atau kredensial sensitif di `localStorage`, `sessionStorage`, atau mencetaknya lewat `console.log`.
   - Pertahankan validasi unggahan dokumen secara ketat (ekstensi yang diizinkan, batas ukuran file, MIME type, dan pemeriksaan magic header seperti `%PDF-` di `components/ui.tsx`).
   - Pastikan query/tampilan data di `api.ts` selalu memfilter berdasarkan `nim`, `role`, atau kepemilikan dosen pembimbing/penguji yang sah, serta gunakan `noopener,noreferrer` / `rel="noreferrer"` pada tautan eksternal/tab baru.
   - Untuk aturan integrasi backend-mengikuti-frontend, alur KP/TA, tombol, validasi MIME, dan design token UI, ikuti skill .agents/skills/kp-ta-rules/SKILL.md.
