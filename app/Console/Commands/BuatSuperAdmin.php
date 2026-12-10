<?php

namespace App\Console\Commands;

use App\Models\Role;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;

/**
 * Membuat akun super admin (untuk produksi, karena seeder akun contoh tidak berjalan di production).
 *
 * Contoh: php artisan akun:buat-superadmin admin@kampus.ac.id --nama="Admin Utama" --nomor-induk=SA-001
 *
 * Jika email sudah terdaftar, akun itu hanya diberi role super_admin (password tidak diubah).
 * Password tidak diterima lewat argumen supaya tidak tersimpan di riwayat terminal.
 */
class BuatSuperAdmin extends Command
{
    protected $signature = 'akun:buat-superadmin
                            {email : Email akun}
                            {--nama=Super Admin : Nama akun (dipakai jika akun baru dibuat)}
                            {--nomor-induk=SUPERADMIN : Nomor induk akun (dipakai jika akun baru dibuat)}';

    protected $description = 'Membuat akun super admin atau memberi role super admin ke akun yang sudah ada.';

    public function handle(): int
    {
        $email = strtolower(trim((string) $this->argument('email')));

        if (Validator::make(['email' => $email], ['email' => ['required', 'email']])->fails()) {
            $this->error('Format email tidak valid.');

            return self::FAILURE;
        }

        $role = Role::firstOrCreate(['name' => 'super_admin']);
        $user = User::whereRaw('LOWER(email) = ?', [$email])->first();

        if ($user) {
            if ($user->hasRole('super_admin')) {
                $this->info('Akun ini sudah menjadi super admin.');

                return self::SUCCESS;
            }

            if ($user->hasAnyRole(['mahasiswa', 'dosen'])) {
                $this->error('Akun mahasiswa atau dosen tidak boleh dijadikan super admin.');

                return self::FAILURE;
            }

            $user->roles()->syncWithoutDetaching([$role->id]);
            $this->info("Role super_admin diberikan ke {$user->email}.");

            return self::SUCCESS;
        }

        $nomorInduk = (string) $this->option('nomor-induk');

        if (User::where('nomor_induk', $nomorInduk)->exists()) {
            $this->error("Nomor induk {$nomorInduk} sudah dipakai akun lain. Gunakan opsi --nomor-induk.");

            return self::FAILURE;
        }

        $password = (string) $this->secret('Password (minimal 8 karakter)');
        $ulang = (string) $this->secret('Ulangi password');

        if (strlen($password) < 8) {
            $this->error('Password minimal 8 karakter.');

            return self::FAILURE;
        }

        if ($password !== $ulang) {
            $this->error('Konfirmasi password tidak sama.');

            return self::FAILURE;
        }

        $user = User::create([
            'name' => (string) $this->option('nama'),
            'nomor_induk' => $nomorInduk,
            'email' => $email,
            'password' => $password, // di-hash oleh cast 'hashed'
            'is_active' => true,
        ]);

        $user->roles()->syncWithoutDetaching([$role->id]);

        $this->info("Super admin dibuat: {$user->email}");

        return self::SUCCESS;
    }
}
