# Referensi API

Dihasilkan dari `routes/api.php` (dikelompokkan per modul). Semua path berawalan `/api`.

Format response: `{ "success": true|false, "message": "...", "data": ... }`. Kode umum: 200/201 sukses, 401 belum login, 403 tidak berhak, 404 tidak ditemukan, 409 status/aturan tidak mengizinkan, 422 validasi gagal.

Jumlah endpoint: **146**.

## 1. Autentikasi

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| POST | `/api/auth/forgot-password` | Publik | Kirim tautan reset password ke email (response selalu sama). Maks 5 per menit. |
| POST | `/api/auth/google` | Publik | Login dengan Google. Body: credential (ID token). Akun harus sudah terdaftar. Lihat docs/GOOGLE_LOGIN.md. |
| POST | `/api/auth/login` | Publik | Login dengan email atau nomor induk; mengembalikan token. Maks 10 percobaan per menit. |
| POST | `/api/auth/logout` | Semua pengguna login | Logout (mencabut token). |
| GET | `/api/auth/me` | Semua pengguna login | Data pengguna yang sedang login beserta role. |
| PUT | `/api/auth/password` | Semua pengguna login | Ganti password. Body: current_password, password, password_confirmation. Sesi lain dicabut. |
| PUT | `/api/auth/profile` | Semua pengguna login | Ubah nama dan/atau email sendiri (nomor induk tidak bisa diubah). |
| POST | `/api/auth/register` | Publik | Daftar akun baru (belum punya role sampai diberi staff). |
| POST | `/api/auth/reset-password` | Publik | Atur password baru. Body: token, email, password, password_confirmation. |

## 2. Umum

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| GET | `/api/admin/users` | Super admin | Daftar akun beserta role (?q=, ?role=, ?is_active=1\|0, ?per_page=, ?page=). |
| PUT | `/api/admin/users/{user}/roles` | Super admin | Tetapkan seluruh role akun, body `{"roles": [...]}` (boleh kosong). Mahasiswa tidak bisa digabung dengan role lain. Dosen hanya bisa digabung dengan sekprodi dan/atau kaprodi (contoh `["dosen","kaprodi"]`), tidak dengan staff. super_admin tidak bisa diberikan lewat API. |
| GET | `/api/dosen` | Mahasiswa, Staff, Sekprodi, Kaprodi | Daftar dosen (?q= untuk autocomplete nama, ?status=aktif\|nonaktif\|semua, default aktif; selain aktif khusus staff/sekprodi/kaprodi). Berisi `is_active`, `akun_aktif`, `jumlah_bimbingan_kp`, dan `jumlah_bimbingan_ta`. |
| PATCH | `/api/dosen/{dosen}/status` | Staff, Sekprodi, Kaprodi | Tandai dosen aktif/nonaktif, body `{"is_active": false}`. |
| GET | `/api/kp/dokumen/{dokumen}/download` | Semua pengguna login | Unduh dokumen KP/TA (pemilik, pembimbing, staff; penguji hanya draf laporan dan naskah revisi). Wajib header Authorization. |
| GET | `/api/kota` | Semua pengguna login | Saran kota untuk autocomplete (?q= wajib, ?limit= 1-20, default 10). |
| GET | `/api/notifications/` | Semua pengguna login | Daftar notifikasi sendiri (?status=unread|read, ?per_page=, ?page=). Lihat docs/NOTIFIKASI.md. |
| POST | `/api/notifications/read-all` | Semua pengguna login | Tandai semua notifikasi sudah dibaca. |
| GET | `/api/notifications/unread-count` | Semua pengguna login | Jumlah notifikasi belum dibaca (badge). |
| DELETE | `/api/notifications/{id}` | Semua pengguna login | Hapus satu notifikasi. |
| PATCH | `/api/notifications/{id}/read` | Semua pengguna login | Tandai satu notifikasi sudah dibaca. |
| GET | `/api/penilaian/skema` | Semua pengguna login | Skema penilaian beserta komponen dan bobotnya (kp-2019, kp-2024). |

## 3. KP (Kerja Praktik)

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| PATCH | `/api/kp/dosen/logbook/{logbook}/approve` | Dosen | Setujui logbook. |
| PATCH | `/api/kp/dosen/logbook/{logbook}/reject` | Dosen | Tolak logbook (wajib catatan). |
| GET | `/api/kp/dosen/mahasiswa` | Dosen | Mahasiswa KP bimbingan. |
| GET | `/api/kp/dosen/mahasiswa/{pendaftaran}` | Dosen | Detail mahasiswa KP bimbingan. |
| GET | `/api/kp/dosen/mahasiswa/{pendaftaran}/logbook` | Dosen | Logbook mahasiswa bimbingan (?status=). |
| GET | `/api/kp/dosen/mahasiswa/{pendaftaran}/perpanjangan` | Dosen | Lihat perpanjangan mahasiswa bimbingan. |
| GET | `/api/kp/dosen/penyelesaian` | Dosen | Antrean tahap 1 mahasiswa bimbingan (?status=). |
| PATCH | `/api/kp/dosen/penyelesaian/{penyelesaian}/approve` | Dosen | Konfirmasi laporan tahap 1, diteruskan ke staff. |
| PATCH | `/api/kp/dosen/penyelesaian/{penyelesaian}/reject` | Dosen | Kembalikan tahap 1 untuk revisi (wajib catatan). |
| GET | `/api/kp/logbook` | Mahasiswa | Daftar logbook sendiri. |
| POST | `/api/kp/logbook` | Mahasiswa | Tambah logbook (hanya KP rekognisi; non-rekognisi mendapat 409). |
| DELETE | `/api/kp/logbook/{logbook}` | Mahasiswa | Hapus logbook (hanya PENDING/REJECTED). |
| PUT | `/api/kp/logbook/{logbook}` | Mahasiswa | Ubah logbook (hanya PENDING/REJECTED). |
| GET | `/api/kp/pendaftaran` | Mahasiswa | Pendaftaran KP milik sendiri beserta dokumen, penyelesaian, perpanjangan. |
| POST | `/api/kp/pendaftaran` | Mahasiswa | Buat pendaftaran KP (`jenis_kp` dan `angkatan` wajib). |
| POST | `/api/kp/pendaftaran/{pendaftaran}/dokumen` | Mahasiswa | Unggah dokumen pendaftaran KP (jenis: transkrip, krs, bayar). Terkunci setelah disetujui. |
| GET | `/api/kp/penyelesaian` | Mahasiswa | Status penyelesaian tahap 1 dan 2, dan kp_selesai. |
| POST | `/api/kp/penyelesaian/tahap-1` | Mahasiswa | Kirim tahap 1. Form-data: laporan, kartu_bimbingan, kuesioner (PDF). |
| POST | `/api/kp/penyelesaian/tahap-2` | Mahasiswa | Kirim tahap 2. Form-data: tanda_terima, laporan_final (PDF). |
| GET | `/api/kp/perpanjangan` | Mahasiswa | Daftar perpanjangan sendiri. |
| POST | `/api/kp/perpanjangan` | Mahasiswa | Ajukan perpanjangan (DRAFT). |
| DELETE | `/api/kp/perpanjangan/{perpanjangan}` | Mahasiswa | Batalkan pengajuan (hanya DRAFT). |
| PUT | `/api/kp/perpanjangan/{perpanjangan}` | Mahasiswa | Ubah alasan/durasi (hanya DRAFT). |
| POST | `/api/kp/perpanjangan/{perpanjangan}/dokumen` | Mahasiswa | Unggah scan bertanda tangan (DRAFT -> PENDING). Form-data: file. |
| GET | `/api/kp/staff/pendaftaran` | Staff, Sekprodi, Kaprodi | Daftar pendaftaran KP. |
| GET | `/api/kp/staff/pendaftaran/{pendaftaran}` | Staff, Sekprodi, Kaprodi | Detail pendaftaran KP. |
| PATCH | `/api/kp/staff/pendaftaran/{pendaftaran}/approve` | Staff, Sekprodi, Kaprodi | Setujui pendaftaran KP (dokumen wajib harus lengkap). |
| GET | `/api/kp/staff/pendaftaran/{pendaftaran}/logbook` | Staff, Sekprodi, Kaprodi | Lihat logbook mahasiswa. |
| POST | `/api/kp/staff/pendaftaran/{pendaftaran}/pembimbing` | Sekprodi, Kaprodi | Tetapkan dosen pembimbing KP. |
| PATCH | `/api/kp/staff/pendaftaran/{pendaftaran}/reject` | Staff, Sekprodi, Kaprodi | Tolak pendaftaran KP (wajib catatan). |
| GET | `/api/kp/staff/penyelesaian` | Staff, Sekprodi, Kaprodi | Daftar penyelesaian (?tahap=, ?status=). |
| PATCH | `/api/kp/staff/penyelesaian/{penyelesaian}/approve` | Staff, Sekprodi, Kaprodi | Tahap 1: APPROVED; tahap 2: COMPLETED. |
| PATCH | `/api/kp/staff/penyelesaian/{penyelesaian}/reject` | Staff, Sekprodi, Kaprodi | Kembalikan untuk revisi (wajib catatan). |
| GET | `/api/kp/staff/perpanjangan` | Staff, Sekprodi, Kaprodi | Daftar perpanjangan terkirim (?status=). |
| PATCH | `/api/kp/staff/perpanjangan/{perpanjangan}/approve` | Staff, Sekprodi, Kaprodi | Setujui perpanjangan. |
| PATCH | `/api/kp/staff/perpanjangan/{perpanjangan}/reject` | Staff, Sekprodi, Kaprodi | Tolak perpanjangan (wajib catatan). |
| GET | `/api/kp/penilaian` | Mahasiswa | Nilai KP sendiri (angka dan huruf tampil setelah final; `nilai_tersedia`). |
| GET | `/api/kp/dosen/penilaian` | Dosen | Mahasiswa KP bimbingan beserta status penilaian (?status=BELUM\|DRAFT\|FINAL). |
| GET | `/api/kp/dosen/penilaian/{pendaftaran}` | Dosen | Formulir nilai: data mahasiswa, skema (dari angkatan), dan nilai tersimpan. |
| PUT | `/api/kp/dosen/penilaian/{pendaftaran}` | Dosen | Simpan nilai (DRAFT). Body: nilai {kode: 0-100}, status_khusus T\|E, catatan, tanggal_penyerahan_laporan, batas_waktu_bimbingan. |
| POST | `/api/kp/dosen/penilaian/{pendaftaran}/final` | Dosen | Finalkan nilai (terkunci, mahasiswa bisa melihat). |
| GET | `/api/kp/staff/penilaian` | Staff, Sekprodi, Kaprodi | Daftar penilaian KP (?status=BELUM\|DRAFT\|FINAL, ?skema=kp-2019\|kp-2024). |
| GET | `/api/kp/staff/penilaian/{pendaftaran}` | Staff, Sekprodi, Kaprodi | Detail penilaian KP. |
| PATCH | `/api/kp/staff/penilaian/{pendaftaran}/buka` | Sekprodi, Kaprodi | Buka kunci nilai final untuk koreksi. |
| GET | `/api/kp/pendaftaran/formulir/pdf` | Mahasiswa | Unduh Form KP dari pendaftaran KP terbaru yang sudah dikirim (409 jika belum ada). |
| GET | `/api/kp/penilaian/pdf` | Mahasiswa | Unduh formulir nilai KP (PDF), hanya setelah nilai final. |
| GET | `/api/kp/logbook/pdf` | Mahasiswa | Unduh logbook KP (PDF) berisi entri yang sudah disetujui. Hanya KP rekognisi. |
| GET | `/api/kp/dosen/penilaian/{pendaftaran}/pdf` | Dosen | Unduh formulir nilai KP (PDF) mahasiswa bimbingan (draft ditandai DRAFT). |
| GET | `/api/kp/dosen/mahasiswa/{pendaftaran}/logbook/pdf` | Dosen | Unduh logbook KP (PDF) mahasiswa bimbingan. |
| GET | `/api/kp/staff/penilaian/{pendaftaran}/pdf` | Staff, Sekprodi, Kaprodi | Unduh formulir nilai KP (PDF). |
| GET | `/api/kp/staff/pendaftaran/{pendaftaran}/logbook/pdf` | Staff, Sekprodi, Kaprodi | Unduh logbook KP (PDF). |
| GET | `/api/kp/staff/pendaftaran/{pendaftaran}/formulir/pdf` | Staff, Sekprodi, Kaprodi | Unduh Form KP (surat permohonan izin KP) terisi otomatis. 404 jika masih DRAFT. |
| GET | `/api/kp/staff/pendaftaran/{pendaftaran}/kartu-bimbingan/pdf` | Staff, Sekprodi, Kaprodi | Unduh kartu bimbingan KP (kartu kuning, 2 halaman) untuk KP yang sudah disetujui. Opsional ?batas_waktu=Y-m-d. |

## 4. TA (Tugas Akhir)

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| GET | `/api/ta/dosen/mahasiswa` | Dosen | Mahasiswa TA bimbingan (utama dan co). |
| GET | `/api/ta/dosen/mahasiswa/{pendaftaran}` | Dosen | Detail mahasiswa TA bimbingan. |
| GET | `/api/ta/dosen/mahasiswa/{pendaftaran}/perpanjangan` | Dosen | Lihat perpanjangan mahasiswa bimbingan (utama dan co). |
| GET | `/api/ta/dosen/penilaian-sidang` | Dosen | Sidang yang dinilai dosen ini (pembimbing utama atau penguji), ?status=BELUM|DRAFT|SUBMITTED. |
| GET | `/api/ta/dosen/penilaian-sidang/{sidang}` | Dosen | Formulir penilaian: skema 18 komponen (deskripsi skor 1-5), lembar sendiri; ketua juga melihat rekap. |
| PUT | `/api/ta/dosen/penilaian-sidang/{sidang}` | Dosen | Simpan lembar sendiri (DRAFT). Body: `{"nilai": {"<kode>": 1-5, ...}}`, semua komponen wajib. 201/200; 409 sebelum tanggal sidang atau bila terkunci. |
| POST | `/api/ta/dosen/penilaian-sidang/{sidang}/kirim` | Dosen | Kirim lembar (terkunci). |
| POST | `/api/ta/dosen/penilaian-sidang/{sidang}/hasil` | Dosen | Ketua sidang (pembimbing utama) menetapkan hasil. Body: keputusan (lulus_tanpa_revisi|lulus_dengan_revisi|tidak_lulus), batas_revisi (Y-m-d, wajib jika lulus dengan revisi), catatan. 409 bila ada penilai yang belum mengirim. |
| GET | `/api/ta/dosen/revisi` | Dosen | Sidang yang melibatkan dosen (?status=BELUM|PENDING|APPROVED|REJECTED). |
| GET | `/api/ta/dosen/revisi/{sidang}` | Dosen | Detail revisi untuk dosen terlibat. |
| PATCH | `/api/ta/dosen/revisi/{sidang}/approve` | Dosen | Pembimbing utama menyetujui naskah revisi. |
| PUT | `/api/ta/dosen/revisi/{sidang}/catatan` | Dosen | Tulis atau perbarui catatan revisi (pada/sesudah tanggal sidang). Body: `catatan` (teks bebas) dan/atau `bab` (`{"umum","bab_1".."bab_6"}`), minimal salah satu. |
| PATCH | `/api/ta/dosen/revisi/{sidang}/reject` | Dosen | Pembimbing utama menolak naskah revisi (wajib catatan). |
| GET | `/api/ta/dosen/sidang` | Dosen | Pengajuan sidang mahasiswa bimbingan (?status=). |
| GET | `/api/ta/dosen/sidang/{sidang}` | Dosen | Detail pengajuan sidang mahasiswa bimbingan. |
| PATCH | `/api/ta/dosen/sidang/{sidang}/approve` | Dosen | Pembimbing utama mengonfirmasi kesiapan sidang. |
| PATCH | `/api/ta/dosen/sidang/{sidang}/reject` | Dosen | Pembimbing utama mengembalikan pengajuan (wajib catatan). |
| GET | `/api/ta/lampiran` | Mahasiswa | Daftar lampiran wajib (?konsentrasi=reg_a|reg_b). |
| GET | `/api/ta/pendaftaran` | Mahasiswa | Pendaftaran TA terbaru milik sendiri (beserta checklist lampiran). |
| POST | `/api/ta/pendaftaran` | Mahasiswa | Buat pendaftaran TA (DRAFT). |
| GET | `/api/ta/pendaftaran/isian-awal` | Mahasiswa | Isian awal formulir TA dari pendaftaran KP terbaru (alamat, tempat/tanggal lahir, email, telepon, IPK). |
| GET | `/api/ta/pendaftaran/formulir/pdf` | Mahasiswa | Unduh Form TA Skripsi atau Form Jurnal Mandiri (sesuai jalur) dari pendaftaran TA terbaru yang sudah dikirim. |
| DELETE | `/api/ta/pendaftaran/{pendaftaran}` | Mahasiswa | Batalkan (hanya DRAFT). |
| PUT | `/api/ta/pendaftaran/{pendaftaran}` | Mahasiswa | Ubah data (DRAFT/REJECTED). |
| POST | `/api/ta/pendaftaran/{pendaftaran}/dokumen` | Mahasiswa | Unggah satu lampiran. Form-data: jenis, file (PDF). |
| POST | `/api/ta/pendaftaran/{pendaftaran}/submit` | Mahasiswa | Kirim pendaftaran (lampiran wajib harus lengkap). |
| GET | `/api/ta/penguji/jadwal` | Dosen | Jadwal menguji milik dosen (?dari=, ?sampai=). |
| GET | `/api/ta/penguji/jadwal/{jadwal}` | Dosen | Detail sidang yang diuji beserta draf laporan. |
| GET | `/api/ta/perpanjangan` | Mahasiswa | Daftar perpanjangan TA sendiri. |
| POST | `/api/ta/perpanjangan` | Mahasiswa | Ajukan perpanjangan TA (DRAFT). |
| DELETE | `/api/ta/perpanjangan/{perpanjangan}` | Mahasiswa | Batalkan pengajuan (hanya DRAFT). |
| PUT | `/api/ta/perpanjangan/{perpanjangan}` | Mahasiswa | Ubah alasan/durasi (hanya DRAFT). |
| POST | `/api/ta/perpanjangan/{perpanjangan}/dokumen` | Mahasiswa | Unggah scan bertanda tangan (DRAFT -> PENDING). Form-data: file. |
| GET | `/api/ta/sidang` | Mahasiswa | Pengajuan sidang terbaru milik sendiri (termasuk jadwal dan penguji bila sudah ada). |
| POST | `/api/ta/sidang` | Mahasiswa | Buat pengajuan sidang (data terisi dari pendaftaran TA). |
| GET | `/api/ta/sidang/lampiran` | Mahasiswa | Daftar lampiran sidang (?jalur=, ?konsentrasi=, ?jurnal_berbayar=1|0). |
| GET | `/api/ta/sidang/hasil` | Mahasiswa | Hasil sidang (nilai akhir, huruf, keputusan, batas revisi) setelah ditetapkan ketua. |
| GET | `/api/ta/sidang/revisi` | Mahasiswa | Info revisi pasca sidang: batas revisi (dari hasil sidang, atau 14 hari bila belum ditetapkan), catatan dosen (termasuk `per_bab`), status naskah. |
| POST | `/api/ta/sidang/revisi/naskah` | Mahasiswa | Unggah naskah revisi. Form-data: file (PDF maks 10 MB). |
| DELETE | `/api/ta/sidang/{sidang}` | Mahasiswa | Batalkan (hanya DRAFT). |
| PUT | `/api/ta/sidang/{sidang}` | Mahasiswa | Ubah data tambahan (DRAFT/REJECTED). |
| POST | `/api/ta/sidang/{sidang}/dokumen` | Mahasiswa | Unggah lampiran. Form-data: jenis, file (pas_foto: JPG/PNG; lainnya PDF). |
| POST | `/api/ta/sidang/{sidang}/submit` | Mahasiswa | Kirim pengajuan (lampiran wajib harus lengkap). |
| GET | `/api/ta/staff/pendaftaran` | Staff, Sekprodi, Kaprodi | Daftar pendaftaran TA terkirim (?status=). |
| GET | `/api/ta/staff/pendaftaran/{pendaftaran}/formulir/pdf` | Staff, Sekprodi, Kaprodi | Unduh Form TA Skripsi atau Form Jurnal Mandiri (sesuai jalur) terisi otomatis. 404 jika masih DRAFT. |
| GET | `/api/ta/staff/pendaftaran/{pendaftaran}` | Staff, Sekprodi, Kaprodi | Detail pendaftaran TA. |
| PATCH | `/api/ta/staff/pendaftaran/{pendaftaran}/approve` | Staff, Sekprodi, Kaprodi | Setujui pendaftaran TA. |
| POST | `/api/ta/staff/pendaftaran/{pendaftaran}/pembimbing` | Sekprodi, Kaprodi | Tetapkan pembimbing utama dan co (dosen_utama_id, dosen_co_id). |
| PATCH | `/api/ta/staff/pendaftaran/{pendaftaran}/reject` | Staff, Sekprodi, Kaprodi | Tolak pendaftaran TA (wajib catatan). |
| GET | `/api/ta/staff/jadwal` | Staff, Sekprodi, Kaprodi | Daftar jadwal sidang berfilter (?dari=, ?sampai=, ?ruang=, ?dosen_id=, ?q= nama/NIM, ?jalur=, ?per_page=, ?page=). |
| GET | `/api/ta/staff/perpanjangan` | Staff, Sekprodi, Kaprodi | Daftar perpanjangan TA terkirim (?status=). |
| PATCH | `/api/ta/staff/perpanjangan/{perpanjangan}/approve` | Staff, Sekprodi, Kaprodi | Setujui perpanjangan TA. |
| PATCH | `/api/ta/staff/perpanjangan/{perpanjangan}/reject` | Staff, Sekprodi, Kaprodi | Tolak perpanjangan TA (wajib catatan). |
| GET | `/api/ta/staff/penilaian-sidang` | Staff, Sekprodi, Kaprodi | Status penilaian sidang (?status=BELUM_LENGKAP|SIAP_DITETAPKAN|FINAL). |
| GET | `/api/ta/staff/penilaian-sidang/{sidang}` | Staff, Sekprodi, Kaprodi | Semua lembar penilaian, rekap, dan hasil. |
| PATCH | `/api/ta/staff/penilaian-sidang/{sidang}/buka` | Sekprodi, Kaprodi | Buka kunci: hasil dihapus, semua lembar kembali DRAFT. |
| GET | `/api/ta/staff/penilaian-sidang/{sidang}/pdf` | Staff, Sekprodi, Kaprodi | Unduh Berita Acara Sidang (BAP) PDF: berita acara, lembar penilaian tiap penilai, rekap perbaikan per bab. |
| GET | `/api/ta/staff/revisi` | Staff, Sekprodi, Kaprodi | Daftar revisi (?status=). Hanya lihat. |
| GET | `/api/ta/staff/revisi/{sidang}` | Staff, Sekprodi, Kaprodi | Detail revisi. Hanya lihat. |
| GET | `/api/ta/staff/siap-diuji` | Staff, Sekprodi, Kaprodi | Mahasiswa siap diuji (?jadwal=belum|sudah). |
| GET | `/api/ta/staff/sidang` | Staff, Sekprodi, Kaprodi | Daftar pengajuan sidang (?status=, ?menunggu=dosen|staff). |
| GET | `/api/ta/staff/sidang/{sidang}` | Staff, Sekprodi, Kaprodi | Detail pengajuan sidang. |
| PATCH | `/api/ta/staff/sidang/{sidang}/approve` | Staff, Sekprodi, Kaprodi | Verifikasi dokumen lolos: siap diuji (setelah konfirmasi dosen). |
| DELETE | `/api/ta/staff/sidang/{sidang}/jadwal` | Sekprodi, Kaprodi | Batalkan jadwal sidang. |
| PUT | `/api/ta/staff/sidang/{sidang}/jadwal` | Sekprodi, Kaprodi | Tetapkan atau jadwalkan ulang jadwal dan 1-3 dosen penguji (409 jika bentrok). |
| POST | `/api/ta/staff/sidang/{sidang}/jadwal/cek` | Staff, Sekprodi, Kaprodi | Cek bentrok jadwal tanpa menyimpan. |
| PATCH | `/api/ta/staff/sidang/{sidang}/reject` | Staff, Sekprodi, Kaprodi | Kembalikan pengajuan (wajib catatan). |

## 6. Template dokumen

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| POST | `/api/staff/templates` | Staff, Sekprodi, Kaprodi | Tambah template. Form-data: kode, nama, deskripsi, modul, terlihat_mahasiswa (1/0), file. |
| DELETE | `/api/staff/templates/{template}` | Staff, Sekprodi, Kaprodi | Hapus template. |
| PATCH | `/api/staff/templates/{template}` | Staff, Sekprodi, Kaprodi | Ubah info template (JSON). |
| POST | `/api/staff/templates/{template}/file` | Staff, Sekprodi, Kaprodi | Ganti file template. Form-data: file. |
| GET | `/api/templates` | Semua pengguna login | Daftar template (?modul=kp|ta|umum). Mahasiswa tidak melihat template internal. |
| GET | `/api/templates/{template}/download` | Semua pengguna login | Unduh template (template internal: mahasiswa 403). |
| GET | `/api/templates/{template}/pdf` | Semua pengguna login | Template sebagai PDF. Untuk mahasiswa, penanda di file .docx diisi dari pendaftaran terakhirnya. |

Template dokumen otomatis (`kartu-bimbingan-kp`, `kartu-bimbingan-ta`, `form-kp`, `form-ta-skripsi`, `form-jurnal-mandiri`) hanya bisa diunggah lewat bagian 7.

## 7. Pengaturan KP dan TA

`{modul}` = `kp` atau `ta`.

| Method | Path | Akses | Keterangan |
|---|---|---|---|
| GET | `/api/staff/pengaturan/{modul}` | Staff, Sekprodi, Kaprodi | Ringkasan halaman pengaturan: templates, periode, jumlah pengumuman aktif. |
| GET | `/api/staff/pengaturan/{modul}/templates` | Staff, Sekprodi, Kaprodi | Daftar template (`status`: default/kustom) dan daftar penanda. |
| POST | `/api/staff/pengaturan/{modul}/templates/{kode}` | Staff, Sekprodi, Kaprodi | Unggah template baru, langsung dipakai. Form-data: file. |
| DELETE | `/api/staff/pengaturan/{modul}/templates/{kode}` | Staff, Sekprodi, Kaprodi | Hapus unggahan, kembali ke bawaan. |
| GET | `/api/staff/pengaturan/{modul}/templates/{kode}/pratinjau` | Staff, Sekprodi, Kaprodi | PDF template unggahan berisi data contoh. |
| GET | `/api/staff/pengaturan/{modul}/templates/{kode}/contoh` | Staff, Sekprodi, Kaprodi | Contoh template Word berisi penanda (hanya dokumen otomatis). |
| GET | `/api/staff/pengaturan/{modul}/periode` | Staff, Sekprodi, Kaprodi | Periode kartu bimbingan (null jika belum diatur). |
| PUT | `/api/staff/pengaturan/{modul}/periode` | Staff, Sekprodi, Kaprodi | Simpan periode: `tanggal_mulai`, `tanggal_selesai` (Y-m-d). |
| GET | `/api/ta/staff/pendaftaran/{pendaftaran}/kartu-bimbingan/pdf` | Staff, Sekprodi, Kaprodi | Kartu bimbingan TA (?batas_waktu=Y-m-d). |
| GET | `/api/pengumuman` | Semua pengguna login | Daftar pengumuman (?modul=). Selain staff hanya melihat yang aktif; staff bisa ?is_active=1\|0. |
| GET | `/api/pengumuman/{pengumuman}` | Semua pengguna login | Detail pengumuman. |
| POST | `/api/staff/pengumuman` | Staff, Sekprodi, Kaprodi | Buat: `modul`, `judul`, `isi`, `is_active` (default true). |
| PATCH | `/api/staff/pengumuman/{pengumuman}` | Staff, Sekprodi, Kaprodi | Ubah `judul`, `isi`, `is_active`. |
| DELETE | `/api/staff/pengumuman/{pengumuman}` | Staff, Sekprodi, Kaprodi | Hapus pengumuman. |

