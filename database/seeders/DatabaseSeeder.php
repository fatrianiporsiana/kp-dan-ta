<?php

namespace Database\Seeders;

use App\Models\Dosen;
use App\Models\Mahasiswa;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // Role wajib ada di semua environment.
        $this->call(RoleSeeder::class);

        // Akun contoh hanya untuk development/testing, jangan pernah dibuat di production.
        if (app()->environment('production')) {
            return;
        }

            $this->seedAccount(
            name: 'Serena',
            email: 'user2@user.com',
            nomorInduk: '2210002',
            password: 'user123',
            roles: ['mahasiswa'],
        );
        
        $this->seedAccount(
            name: 'Kiddo',
            email: 'user@user.com',
            nomorInduk: '2210001',
            password: 'user123',
            roles: ['mahasiswa'],
        );

        $this->seedAccount(
            name: 'Gawin Caskey',
            email: 'dosen@dosen.com',
            nomorInduk: '1980001',
            password: 'dosen123',
            roles: ['dosen'],
        );

        // Super admin: hanya untuk mengelola role akun (bukan akses penuh data KP/TA).
        $this->seedAccount(
            name: 'Super Admin',
            email: 'superadmin@admin.com',
            nomorInduk: 'SA0001',
            password: 'superadmin123',
            roles: ['super_admin'],
        );

        // Staff murni: hanya role staff.
        $this->seedAccount(
            name: 'He Tian',
            email: 'staff@staff.com',
            nomorInduk: '9000001',
            password: 'staff123',
            roles: ['staff'],
        );

        // Kaprodi merangkap dosen (bisa menjadi pembimbing & penguji TA).
        $this->seedAccount(
            name: 'Gye Yoon',
            email: 'kaprodi@dosen.com',
            nomorInduk: 'KD0001',
            password: 'kaprodi123',
            roles: ['dosen', 'kaprodi'],
        );

        // Sekprodi merangkap dosen (bisa menjadi pembimbing & penguji TA).
        $this->seedAccount(
            name: 'Ji Wonwoo',
            email: 'sekprodi@dosen.com',
            nomorInduk: 'SD0001',
            password: 'sekprodi123',
            roles: ['dosen', 'sekprodi'],
        );
    }

    /**
     * Membuat atau memperbarui akun berdasarkan email.
     */
    private function seedAccount(
        string $name,
        string $email,
        string $nomorInduk,
        string $password,
        array $roles,
    ): void {
        $existing = User::where('email', $email)->first();

        $user = User::updateOrCreate(
            ['email' => $email],
            [
                'name' => $name,
                'nomor_induk' => $existing ? $existing->nomor_induk : $this->nomorIndukTersedia($nomorInduk),
                'password' => $password, // di-hash otomatis oleh cast 'hashed'
                'is_active' => true,
            ]
        );

        $roleIds = Role::whereIn('name', $roles)->pluck('id')->all();
        $user->roles()->sync($roleIds);

        if (in_array('mahasiswa', $roles, true)) {
            Mahasiswa::firstOrCreate(['user_id' => $user->id]);
        }

        if (in_array('dosen', $roles, true)) {
            Dosen::firstOrCreate(['user_id' => $user->id]);
        }
    }

    /** Nomor induk contoh bisa sudah dipakai akun lain; tambahkan akhiran agar seeder tidak gagal. */
    private function nomorIndukTersedia(string $nomorInduk): string
    {
        $kandidat = $nomorInduk;

        for ($i = 2; User::where('nomor_induk', $kandidat)->exists(); $i++) {
            $kandidat = "{$nomorInduk}-{$i}";
        }

        return $kandidat;
    }
}
