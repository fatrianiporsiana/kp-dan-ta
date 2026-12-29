<?php

use App\Http\Controllers\DokumenKPController;
use App\Http\Controllers\Api\PendaftaranKPController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\GoogleAuthController;
use App\Http\Controllers\Api\PasswordResetController;
use App\Http\Controllers\Api\ProfileController;
use App\Http\Controllers\Api\DosenController;
use App\Http\Controllers\Api\DosenKpController;
use App\Http\Controllers\Api\DosenSettingsController;
use App\Http\Controllers\Api\KaprodiNilaiController;
use App\Http\Controllers\Api\KaprodiPlottingController;
use App\Http\Controllers\Api\ProdiSettingsController;
use App\Http\Controllers\Api\DokumenPdfKPController;
use App\Http\Controllers\Api\FormulirPermohonanController;
use App\Http\Controllers\Api\LogbookKPController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\PerpanjanganKPController;
use App\Http\Controllers\Api\PenyelesaianKPController;
use App\Http\Controllers\Api\DokumenKPDownloadController;
use App\Http\Controllers\Api\PendaftaranTAController;
use App\Http\Controllers\Api\PenilaianKPController;
use App\Http\Controllers\Api\PenilaianSidangTAController;
use App\Http\Controllers\Api\PenyelesaianTAController;
use App\Http\Controllers\Api\PerpanjanganTAController;
use App\Http\Controllers\Api\PengajuanSidangTAController;
use App\Http\Controllers\Api\JadwalSidangTAController;
use App\Http\Controllers\Api\RevisiSidangTAController;
use App\Http\Controllers\Api\TemplateDokumenController;
use App\Http\Controllers\Api\PengaturanController;
use App\Http\Controllers\Api\PengumumanController;
use App\Http\Controllers\Api\KartuBimbinganTAController;
use App\Http\Controllers\Api\Admin\UserAdminController;
use App\Http\Controllers\Api\KotaController;
use Illuminate\Support\Facades\Route;


Route::prefix('auth')->group(function () {

    Route::post('/register', [AuthController::class, 'register']);
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');

    // Login dengan Google (ID token GIS & OAuth2 Socialite).
    Route::post('/google', [GoogleAuthController::class, 'login'])->middleware('throttle:10,1');
    Route::get('/google/redirect', [GoogleAuthController::class, 'redirect'])->middleware('throttle:10,1');
    Route::get('/google/callback', [GoogleAuthController::class, 'callback'])->middleware('throttle:10,1');

    // Lupa password lewat email.
    Route::post('/forgot-password', [PasswordResetController::class, 'forgot'])->middleware('throttle:5,1');
    Route::post('/reset-password', [PasswordResetController::class, 'reset'])->middleware('throttle:5,1');

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/logout', [AuthController::class, 'logout']);

        // Profil dan password milik sendiri.
        Route::put('/profile', [ProfileController::class, 'update']);
        Route::put('/password', [ProfileController::class, 'changePassword']);
    });

});


// Daftar dosen: mahasiswa (memilih usulan pembimbing) dan staff/sekprodi/kaprodi (menetapkan pembimbing).
Route::middleware(['auth:sanctum', 'role:mahasiswa,staff,sekprodi,kaprodi'])
    ->get('/dosen', [DosenController::class, 'index']);

// Menandai dosen aktif/nonaktif.
Route::middleware(['auth:sanctum', 'full-access'])
    ->patch('/dosen/{dosen}/status', [DosenController::class, 'updateStatus']);


Route::prefix('kp')
    ->middleware(['auth:sanctum', 'role:mahasiswa'])
    ->group(function () {
        Route::post('/pendaftaran', [PendaftaranKPController::class, 'store']);
        Route::get('/pendaftaran', [PendaftaranKPController::class, 'show']);
        Route::post(
            '/pendaftaran/{pendaftaran}/dokumen',
            [DokumenKPController::class, 'store']);

        Route::get('/logbook', [LogbookKPController::class, 'index']);
        Route::post('/logbook', [LogbookKPController::class, 'store']);
        Route::put('/logbook/{logbook}', [LogbookKPController::class, 'update']);
        Route::delete('/logbook/{logbook}', [LogbookKPController::class, 'destroy']);

        Route::get('/perpanjangan', [PerpanjanganKPController::class, 'index']);
        Route::post('/perpanjangan', [PerpanjanganKPController::class, 'store']);
        Route::put('/perpanjangan/{perpanjangan}', [PerpanjanganKPController::class, 'update']);
        Route::delete('/perpanjangan/{perpanjangan}', [PerpanjanganKPController::class, 'destroy']);
        Route::post('/perpanjangan/{perpanjangan}/dokumen', [PerpanjanganKPController::class, 'uploadScan']);

        Route::get('/penyelesaian', [PenyelesaianKPController::class, 'index']);
        Route::post('/penyelesaian/tahap-1', [PenyelesaianKPController::class, 'submitTahap1']);
        Route::post('/penyelesaian/tahap-2', [PenyelesaianKPController::class, 'submitTahap2']);

        // Nilai KP (tampil setelah final)
        Route::get('/penilaian', [PenilaianKPController::class, 'showForMahasiswa']);

        // Dokumen PDF
        Route::get('/penilaian/pdf', [DokumenPdfKPController::class, 'formulirNilaiMahasiswa']);
        Route::get('/logbook/pdf', [DokumenPdfKPController::class, 'logbookMahasiswa']);
        Route::get('/pendaftaran/formulir/pdf', [FormulirPermohonanController::class, 'kpMahasiswa']);
    });


Route::prefix('kp')
    ->middleware(['auth:sanctum', 'role:dosen,kaprodi,sekprodi'])
    ->group(function () {
        Route::get(
            '/dosen/snapshot',
            [PendaftaranKPController::class, 'snapshotForDosen']
        );
    });

Route::prefix('dosen')
    ->middleware(['auth:sanctum', 'role:dosen,kaprodi,sekprodi'])
    ->group(function () {
        Route::get('/pengaturan', [DosenSettingsController::class, 'show']);
        Route::put('/pengaturan', [DosenSettingsController::class, 'update']);
        Route::get('/pengaturan/signature', [DosenSettingsController::class, 'showSignature']);
        Route::post('/pengaturan/signature', [DosenSettingsController::class, 'uploadSignature']);
        Route::delete('/pengaturan/signature', [DosenSettingsController::class, 'deleteSignature']);
        Route::get('/pengaturan/paraf', [DosenSettingsController::class, 'showParaf']);
        Route::post('/pengaturan/paraf', [DosenSettingsController::class, 'uploadParaf']);
        Route::delete('/pengaturan/paraf', [DosenSettingsController::class, 'deleteParaf']);
    });

Route::prefix('kp/prodi')
    ->middleware(['auth:sanctum', 'role:kaprodi,sekprodi'])
    ->group(function () {
        Route::get('/plotting', [KaprodiPlottingController::class, 'index']);
        Route::get('/plotting/{nim}', [KaprodiPlottingController::class, 'show']);
        Route::put('/plotting/{nim}', [KaprodiPlottingController::class, 'assign']);
        Route::patch('/plotting/{nim}/reject', [KaprodiPlottingController::class, 'reject']);

        Route::get('/nilai', [KaprodiNilaiController::class, 'index']);
        Route::get('/nilai/{nim}', [KaprodiNilaiController::class, 'show']);
        Route::post('/nilai/{nim}/sahkan', [KaprodiNilaiController::class, 'sahkan']);

        Route::get('/pengaturan', [ProdiSettingsController::class, 'show']);
        Route::put('/pengaturan', [ProdiSettingsController::class, 'update']);
        Route::get('/pengaturan/signature', [ProdiSettingsController::class, 'showSignature']);
        Route::post('/pengaturan/signature', [ProdiSettingsController::class, 'uploadSignature']);
        Route::delete('/pengaturan/signature', [ProdiSettingsController::class, 'deleteSignature']);
    });

// Endpoint PDF Form Nilai KP kanonik (Prodi & Staff memakai satu sumber PDF resmi)
Route::get('/kp/prodi/nilai/{pendaftaran}/pdf', [DokumenPdfKPController::class, 'formulirNilaiResmi'])
    ->middleware(['auth:sanctum', 'role:staff,kaprodi,sekprodi']);


Route::prefix('kp')
    ->middleware(['auth:sanctum', 'role:dosen'])
    ->group(function () {
        Route::get(
            '/dosen/mahasiswa',
            [PendaftaranKPController::class, 'indexForDosen']
        );

        Route::get(
            '/dosen/mahasiswa/{pendaftaran}',
            [PendaftaranKPController::class, 'showForDosen']
        );

        Route::get(
            '/dosen/mahasiswa/{pendaftaran}/logbook',
            [LogbookKPController::class, 'indexForDosen']
        );

        Route::patch(
            '/dosen/logbook/{logbook}/approve',
            [LogbookKPController::class, 'approve']
        );

        Route::patch(
            '/dosen/logbook/{logbook}/reject',
            [LogbookKPController::class, 'reject']
        );

        Route::get(
            '/dosen/mahasiswa/{pendaftaran}/perpanjangan',
            [PerpanjanganKPController::class, 'indexForDosen']
        );

        Route::get(
            '/dosen/penyelesaian',
            [PenyelesaianKPController::class, 'indexForDosen']
        );

        Route::patch(
            '/dosen/penyelesaian/{penyelesaian}/approve',
            [PenyelesaianKPController::class, 'dosenApprove']
        );

        Route::patch(
            '/dosen/penyelesaian/{penyelesaian}/reject',
            [PenyelesaianKPController::class, 'dosenReject']
        );

        // Penilaian KP oleh dosen pembimbing
        Route::get('/dosen/penilaian', [PenilaianKPController::class, 'indexForDosen']);
        Route::get('/dosen/penilaian/{pendaftaran}', [PenilaianKPController::class, 'showForDosen']);
        Route::put('/dosen/penilaian/{pendaftaran}', [PenilaianKPController::class, 'simpan']);
        Route::post('/dosen/penilaian/{pendaftaran}/final', [PenilaianKPController::class, 'finalkan']);
        Route::put('/dosen/nilai/{nim}', [DosenKpController::class, 'saveNilai']);
        Route::post('/dosen/nilai/{nim}/kirim-kaprodi', [DosenKpController::class, 'kirimKaprodi']);
        Route::delete('/dosen/nilai/{nim}', [DosenKpController::class, 'deleteNilai']);

        // Dokumen PDF
        Route::get('/dosen/penilaian/{pendaftaran}/pdf', [DokumenPdfKPController::class, 'formulirNilaiDosen']);
        Route::get('/dosen/mahasiswa/{pendaftaran}/logbook/pdf', [DokumenPdfKPController::class, 'logbookDosen']);
    });


Route::prefix('kp')
    ->middleware(['auth:sanctum', 'full-access'])
    ->group(function () {
        Route::get('/staff/pendaftaran', [PendaftaranKPController::class, 'indexForStaff']);

        Route::patch(
            '/staff/pendaftaran/{pendaftaran}/approve',
            [PendaftaranKPController::class, 'approve']
        );

        Route::patch(
            '/staff/pendaftaran/{pendaftaran}/reject',
            [PendaftaranKPController::class, 'reject']
        );

        Route::get(
            '/staff/pendaftaran/{pendaftaran}',
            [PendaftaranKPController::class, 'showForStaff']
        );

        Route::get(
            '/staff/pendaftaran/{pendaftaran}/logbook',
            [LogbookKPController::class, 'indexForStaff']
        );

        Route::get(
            '/staff/perpanjangan',
            [PerpanjanganKPController::class, 'indexForStaff']
        );

        Route::patch(
            '/staff/perpanjangan/{perpanjangan}/approve',
            [PerpanjanganKPController::class, 'approve']
        );

        Route::patch(
            '/staff/perpanjangan/{perpanjangan}/reject',
            [PerpanjanganKPController::class, 'reject']
        );

        Route::get(
            '/staff/penyelesaian',
            [PenyelesaianKPController::class, 'indexForStaff']
        );

        Route::patch(
            '/staff/penyelesaian/{penyelesaian}/approve',
            [PenyelesaianKPController::class, 'staffApprove']
        );

        Route::patch(
            '/staff/penyelesaian/{penyelesaian}/reject',
            [PenyelesaianKPController::class, 'staffReject']
        );

        // Penilaian KP (lihat)
        Route::get('/staff/penilaian', [PenilaianKPController::class, 'indexForStaff']);
        Route::get('/staff/penilaian/{pendaftaran}', [PenilaianKPController::class, 'showForStaff']);

        // Dokumen PDF
        Route::get('/staff/penilaian/{pendaftaran}/pdf', [DokumenPdfKPController::class, 'formulirNilaiResmi']);
        Route::get('/staff/pendaftaran/{pendaftaran}/logbook/pdf', [DokumenPdfKPController::class, 'logbookStaff']);
        Route::get('/staff/pendaftaran/{pendaftaran}/kartu-bimbingan/pdf', [DokumenPdfKPController::class, 'kartuBimbingan']);
        Route::patch('/staff/pendaftaran/{pendaftaran}/kartu-bimbingan', [PendaftaranKPController::class, 'saveKartuBimbinganPeriod']);
        Route::post('/staff/kartu-bimbingan/bulk-generate', [PendaftaranKPController::class, 'bulkGenerateKartuBimbingan']);
        Route::get('/staff/pengaturan/periode-bimbingan', [PendaftaranKPController::class, 'getPeriodeBimbinganSettings']);
        Route::put('/staff/pengaturan/periode-bimbingan', [PendaftaranKPController::class, 'savePeriodeBimbinganSettings']);
        Route::get('/staff/pengaturan/pengumuman', [PendaftaranKPController::class, 'getAnnouncements']);
        Route::post('/staff/pengaturan/pengumuman', [PendaftaranKPController::class, 'createAnnouncement']);
        Route::put('/staff/pengaturan/pengumuman/{id}', [PendaftaranKPController::class, 'updateAnnouncement']);
        Route::delete('/staff/pengaturan/pengumuman/{id}', [PendaftaranKPController::class, 'deleteAnnouncement']);
        Route::get('/staff/pendaftaran/{pendaftaran}/formulir/pdf', [FormulirPermohonanController::class, 'kpStaff']);
    });


/*
|--------------------------------------------------------------------------
| PENETAPAN PEMBIMBING DAN PENGUJI (hanya kaprodi dan sekprodi)
|--------------------------------------------------------------------------
*/

Route::prefix('kp')
    ->middleware(['auth:sanctum', 'role:kaprodi,sekprodi'])
    ->group(function () {
        Route::post(
            '/staff/pendaftaran/{pendaftaran}/pembimbing',
            [PendaftaranKPController::class, 'assignPembimbing']
        );

        Route::patch(
            '/staff/pendaftaran/{pendaftaran}/pembimbing/reject',
            [PendaftaranKPController::class, 'rejectByProdi']
        );

        // Membuka kunci nilai KP yang sudah final untuk koreksi
        Route::patch('/staff/penilaian/{pendaftaran}/buka', [PenilaianKPController::class, 'bukaKunci']);
    });

Route::prefix('ta')
    ->middleware(['auth:sanctum', 'role:kaprodi,sekprodi'])
    ->group(function () {
        Route::post('/staff/pendaftaran/{pendaftaran}/pembimbing', [PendaftaranTAController::class, 'assignPembimbing']);
        Route::patch('/staff/pendaftaran/{pendaftaran}/pembimbing/reject', [PendaftaranTAController::class, 'rejectByProdi']);

        // Penguji ditetapkan bersama jadwal sidang.
        Route::delete('/staff/sidang/{sidang}/jadwal', [JadwalSidangTAController::class, 'hapus']);

        // Membuka kunci penilaian sidang untuk koreksi
        Route::patch('/staff/penilaian-sidang/{sidang}/buka', [PenilaianSidangTAController::class, 'bukaKunci']);
    });

/*
|--------------------------------------------------------------------------
| SUPER ADMIN (kelola role akun)
|--------------------------------------------------------------------------
*/

Route::prefix('admin')
    ->middleware(['auth:sanctum', 'role:super_admin'])
    ->group(function () {
        Route::get('/users', [UserAdminController::class, 'index']);
        Route::put('/users/{user}/roles', [UserAdminController::class, 'updateRoles']);
        Route::patch('/users/{user}/status', [UserAdminController::class, 'updateStatus']);
    });

/*
|--------------------------------------------------------------------------
| SARAN KOTA (autocomplete)
|--------------------------------------------------------------------------
*/

Route::middleware('auth:sanctum')->get('/kota', [KotaController::class, 'index']);

// Skema penilaian (komponen dan bobot) untuk membangun formulir nilai
Route::middleware('auth:sanctum')->get('/penilaian/skema', [PenilaianKPController::class, 'skema']);


// Unduh dokumen KP (akses dicek di controller: pemilik, pembimbing, atau full-access).
Route::middleware('auth:sanctum')
    ->get('/kp/dokumen/{dokumen}/download', DokumenKPDownloadController::class);


/*
|--------------------------------------------------------------------------
| MODUL TA
|--------------------------------------------------------------------------
*/

Route::prefix('ta')
    ->middleware(['auth:sanctum', 'role:mahasiswa'])
    ->group(function () {
        Route::get('/lampiran', [PendaftaranTAController::class, 'lampiran']);
        Route::get('/mahasiswa/snapshot', [PendaftaranTAController::class, 'snapshotForMahasiswa']);
        Route::get('/pendaftaran/isian-awal', [PendaftaranTAController::class, 'isianAwal']);
        Route::get('/pendaftaran/formulir/pdf', [FormulirPermohonanController::class, 'taMahasiswa']);

        Route::get('/pendaftaran', [PendaftaranTAController::class, 'show']);
        Route::post('/pendaftaran', [PendaftaranTAController::class, 'store']);
        Route::put('/pendaftaran/{pendaftaran}', [PendaftaranTAController::class, 'update']);
        Route::delete('/pendaftaran/{pendaftaran}', [PendaftaranTAController::class, 'destroy']);
        Route::post('/pendaftaran/{pendaftaran}/dokumen', [PendaftaranTAController::class, 'uploadDokumen']);
        Route::post('/pendaftaran/{pendaftaran}/submit', [PendaftaranTAController::class, 'submit']);

        Route::get('/perpanjangan', [PerpanjanganTAController::class, 'index']);
        Route::post('/perpanjangan', [PerpanjanganTAController::class, 'store']);
        Route::put('/perpanjangan/{perpanjangan}', [PerpanjanganTAController::class, 'update']);
        Route::delete('/perpanjangan/{perpanjangan}', [PerpanjanganTAController::class, 'destroy']);
        Route::post('/perpanjangan/{perpanjangan}/dokumen', [PerpanjanganTAController::class, 'uploadScan']);

        Route::get('/sidang/lampiran', [PengajuanSidangTAController::class, 'lampiran']);
        Route::get('/sidang', [PengajuanSidangTAController::class, 'show']);
        Route::post('/sidang', [PengajuanSidangTAController::class, 'store']);
        Route::put('/sidang/{sidang}', [PengajuanSidangTAController::class, 'update']);
        Route::delete('/sidang/{sidang}', [PengajuanSidangTAController::class, 'destroy']);
        Route::post('/sidang/{sidang}/dokumen', [PengajuanSidangTAController::class, 'uploadDokumen']);
        Route::post('/sidang/{sidang}/submit', [PengajuanSidangTAController::class, 'submit']);

        Route::get('/sidang/revisi', [RevisiSidangTAController::class, 'show']);
        Route::post('/sidang/revisi/naskah', [RevisiSidangTAController::class, 'uploadNaskah']);

        // Hasil sidang (setelah ditetapkan ketua sidang)
        Route::get('/sidang/hasil', [PenilaianSidangTAController::class, 'hasilMahasiswa']);

        Route::get('/penyelesaian', [PenyelesaianTAController::class, 'index']);
        Route::post('/penyelesaian/tahap-1', [PenyelesaianTAController::class, 'submitTahap1']);
        Route::post('/penyelesaian/tahap-2', [PenyelesaianTAController::class, 'submitTahap2']);
    });

Route::prefix('ta')
    ->middleware(['auth:sanctum', 'role:dosen,kaprodi,sekprodi'])
    ->group(function () {
        Route::get('/dosen/snapshot', [PendaftaranTAController::class, 'snapshotForDosen']);
        Route::get('/penguji/jadwal', [JadwalSidangTAController::class, 'jadwalPenguji']);
        Route::get('/penguji/jadwal/{jadwal}', [JadwalSidangTAController::class, 'detailPenguji']);
        Route::get('/dosen/penilaian-sidang', [PenilaianSidangTAController::class, 'indexForDosen']);
        Route::get('/dosen/penilaian-sidang/{sidang}', [PenilaianSidangTAController::class, 'showForDosen']);
        Route::put('/dosen/penilaian-sidang/{sidang}', [PenilaianSidangTAController::class, 'simpan']);
        Route::post('/dosen/penilaian-sidang/{sidang}/kirim', [PenilaianSidangTAController::class, 'kirim']);
        Route::post('/dosen/penilaian-sidang/{sidang}/hasil', [PenilaianSidangTAController::class, 'tetapkanHasil']);
        Route::get('/dosen/revisi', [RevisiSidangTAController::class, 'indexForDosen']);
        Route::get('/dosen/revisi/{sidang}', [RevisiSidangTAController::class, 'showForDosen']);
        Route::put('/dosen/revisi/{sidang}/catatan', [RevisiSidangTAController::class, 'simpanCatatan']);
    });

Route::prefix('ta')
    ->middleware(['auth:sanctum', 'role:dosen'])
    ->group(function () {
        Route::get('/dosen/mahasiswa', [PendaftaranTAController::class, 'indexForDosen']);
        Route::get('/dosen/mahasiswa/{pendaftaran}', [PendaftaranTAController::class, 'showForDosen']);
        Route::get('/dosen/mahasiswa/{pendaftaran}/perpanjangan', [PerpanjanganTAController::class, 'indexForDosen']);

        Route::get('/dosen/sidang', [PengajuanSidangTAController::class, 'indexForDosen']);
        Route::get('/dosen/sidang/{sidang}', [PengajuanSidangTAController::class, 'showForDosen']);
        Route::patch('/dosen/sidang/{sidang}/approve', [PengajuanSidangTAController::class, 'dosenApprove']);
        Route::patch('/dosen/sidang/{sidang}/reject', [PengajuanSidangTAController::class, 'dosenReject']);

        Route::patch('/dosen/revisi/{sidang}/approve', [RevisiSidangTAController::class, 'approve']);
        Route::patch('/dosen/revisi/{sidang}/reject', [RevisiSidangTAController::class, 'reject']);
    });

Route::prefix('ta')
    ->middleware(['auth:sanctum', 'full-access'])
    ->group(function () {
        Route::get('/staff/snapshot', [PendaftaranTAController::class, 'snapshotForStaff']);
        Route::get('/staff/pendaftaran', [PendaftaranTAController::class, 'indexForStaff']);
        Route::get('/staff/pendaftaran/{pendaftaran}', [PendaftaranTAController::class, 'showForStaff']);
        Route::get('/staff/pendaftaran/{pendaftaran}/formulir/pdf', [FormulirPermohonanController::class, 'taStaff']);
        Route::patch('/staff/pendaftaran/{pendaftaran}/approve', [PendaftaranTAController::class, 'approve']);
        Route::patch('/staff/pendaftaran/{pendaftaran}/reject', [PendaftaranTAController::class, 'reject']);

        Route::get('/staff/perpanjangan', [PerpanjanganTAController::class, 'indexForStaff']);
        Route::patch('/staff/perpanjangan/{perpanjangan}/approve', [PerpanjanganTAController::class, 'approve']);
        Route::patch('/staff/perpanjangan/{perpanjangan}/reject', [PerpanjanganTAController::class, 'reject']);

        Route::patch('/staff/penyelesaian/{penyelesaian}/approve', [PenyelesaianTAController::class, 'approve']);
        Route::patch('/staff/penyelesaian/{penyelesaian}/reject', [PenyelesaianTAController::class, 'reject']);

        Route::get('/staff/sidang', [PengajuanSidangTAController::class, 'indexForStaff']);
        Route::get('/staff/sidang/{sidang}', [PengajuanSidangTAController::class, 'showForStaff']);
        Route::patch('/staff/sidang/{sidang}/approve', [PengajuanSidangTAController::class, 'staffApprove']);
        Route::patch('/staff/sidang/{sidang}/reject', [PengajuanSidangTAController::class, 'staffReject']);

        Route::get('/staff/siap-diuji', [JadwalSidangTAController::class, 'siapDiuji']);
        Route::get('/staff/jadwal', [JadwalSidangTAController::class, 'daftarJadwal']);
        Route::post('/staff/sidang/{sidang}/jadwal/cek', [JadwalSidangTAController::class, 'cekBentrok']);
        Route::put('/staff/sidang/{sidang}/jadwal', [JadwalSidangTAController::class, 'simpan']);

        Route::get('/staff/revisi', [RevisiSidangTAController::class, 'indexForStaff']);
        Route::get('/staff/revisi/{sidang}', [RevisiSidangTAController::class, 'showForStaff']);

        // Penilaian dan berita acara sidang
        Route::get('/staff/penilaian-sidang', [PenilaianSidangTAController::class, 'indexForStaff']);
        Route::get('/staff/penilaian-sidang/{sidang}', [PenilaianSidangTAController::class, 'showForStaff']);
        Route::get('/staff/penilaian-sidang/{sidang}/pdf', [PenilaianSidangTAController::class, 'pdf']);

        // Pengaturan modul TA & pengumuman
        Route::get('/staff/pengaturan', [PendaftaranTAController::class, 'getSettings']);
        Route::put('/staff/pengaturan', [PendaftaranTAController::class, 'saveSettings']);
        Route::post('/staff/pengaturan/pengumuman', [PendaftaranTAController::class, 'createAnnouncement']);
        Route::put('/staff/pengaturan/pengumuman/{id}', [PendaftaranTAController::class, 'updateAnnouncement']);
        Route::delete('/staff/pengaturan/pengumuman/{id}', [PendaftaranTAController::class, 'deleteAnnouncement']);
    });


/*
|--------------------------------------------------------------------------
| NOTIFIKASI DALAM APLIKASI (semua pengguna login; hanya milik sendiri)
|--------------------------------------------------------------------------
*/

Route::middleware('auth:sanctum')
    ->prefix('notifications')
    ->group(function () {
        Route::get('/', [NotificationController::class, 'index']);
        Route::get('/unread-count', [NotificationController::class, 'unreadCount']);
        Route::post('/read-all', [NotificationController::class, 'markAllRead']);
        Route::patch('/{id}/read', [NotificationController::class, 'markRead'])->whereUuid('id');
        Route::delete('/{id}', [NotificationController::class, 'destroy'])->whereUuid('id');
    });

/*
|--------------------------------------------------------------------------
| TEMPLATE DOKUMEN (kuesioner KP, logbook TA, BAP sidang, dll)
|--------------------------------------------------------------------------
*/

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/templates', [TemplateDokumenController::class, 'index']);
    Route::get('/templates/{template}/download', [TemplateDokumenController::class, 'download']);
    Route::get('/templates/{template}/pdf', [TemplateDokumenController::class, 'pdf']);
});

Route::prefix('staff')
    ->middleware(['auth:sanctum', 'full-access'])
    ->group(function () {
        Route::post('/templates', [TemplateDokumenController::class, 'store']);
        Route::patch('/templates/{template}', [TemplateDokumenController::class, 'update']);
        Route::post('/templates/{template}/file', [TemplateDokumenController::class, 'replaceFile']);
        Route::delete('/templates/{template}', [TemplateDokumenController::class, 'destroy']);
    });

/*
|--------------------------------------------------------------------------
| PENGATURAN KP DAN TA (template, periode kartu bimbingan, pengumuman)
|--------------------------------------------------------------------------
*/

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/pengumuman', [PengumumanController::class, 'index']);
    Route::get('/pengumuman/{pengumuman}', [PengumumanController::class, 'show']);
});

Route::middleware(['auth:sanctum', 'full-access'])->group(function () {
    Route::prefix('staff/pengaturan/{modul}')
        ->whereIn('modul', ['kp', 'ta'])
        ->group(function () {
            Route::get('/', [PengaturanController::class, 'index']);
            Route::get('/periode', [PengaturanController::class, 'periode']);
            Route::put('/periode', [PengaturanController::class, 'simpanPeriode']);
            Route::get('/templates', [PengaturanController::class, 'templates']);
            Route::post('/templates/{kode}', [PengaturanController::class, 'unggahTemplate']);
            Route::delete('/templates/{kode}', [PengaturanController::class, 'hapusTemplate']);
            Route::get('/templates/{kode}/pratinjau', [PengaturanController::class, 'pratinjauTemplate']);
            Route::get('/templates/{kode}/contoh', [PengaturanController::class, 'contohTemplate']);
        });

    Route::post('/staff/pengumuman', [PengumumanController::class, 'store']);
    Route::patch('/staff/pengumuman/{pengumuman}', [PengumumanController::class, 'update']);
    Route::delete('/staff/pengumuman/{pengumuman}', [PengumumanController::class, 'destroy']);

    Route::get('/ta/staff/pendaftaran/{pendaftaran}/kartu-bimbingan/pdf', KartuBimbinganTAController::class);
});
