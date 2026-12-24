<?php

namespace Tests\Feature;

use App\Models\Dosen;
use App\Models\Mahasiswa;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesKpFixtures;
use Tests\TestCase;

class SuperAdminTest extends TestCase
{
    use RefreshDatabase;
    use CreatesKpFixtures;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);
    }

    private function urlRole(User $user): string
    {
        return "/api/admin/users/{$user->id}/roles";
    }

    private function akunTanpaRole(array $override = []): User
    {
        return User::factory()->create($override);
    }

    /* ---------- akses ---------- */

    public function test_hanya_super_admin_yang_boleh_mengelola_role(): void
    {
        $target = $this->akunTanpaRole();

        $this->getJson('/api/admin/users')->assertUnauthorized();

        foreach (['kaprodi', 'sekprodi', 'staff', 'dosen', 'mahasiswa'] as $role) {
            Sanctum::actingAs($this->makeUser($role));

            $this->getJson('/api/admin/users')->assertForbidden();
            $this->putJson($this->urlRole($target), ['roles' => ['staff']])->assertForbidden();
        }

        $this->assertSame([], $target->fresh()->roleNames());

        Sanctum::actingAs($this->makeUser('super_admin'));

        $this->getJson('/api/admin/users')->assertOk();
        $this->putJson($this->urlRole($target), ['roles' => ['staff']])->assertOk();
    }

    public function test_endpoint_lama_untuk_memberi_role_sudah_dihapus(): void
    {
        $target = $this->akunTanpaRole();

        Sanctum::actingAs($this->makeUser('super_admin'));

        $this->postJson("/api/staff/users/{$target->id}/roles", ['role' => 'staff'])->assertNotFound();
    }

    /* ---------- daftar akun ---------- */

    public function test_daftar_akun_dengan_filter_dan_paginasi(): void
    {
        $admin = $this->makeUser('super_admin');
        $dosen = $this->makeUser('dosen');
        $this->makeUser('staff');
        $this->akunTanpaRole(['name' => 'Zaki Tanpa Role', 'email' => 'zaki@example.com', 'nomor_induk' => '777001']);
        $nonaktif = $this->makeUser('mahasiswa');
        $nonaktif->update(['is_active' => false]);

        Sanctum::actingAs($admin);

        $semua = $this->getJson('/api/admin/users')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [['id', 'name', 'nomor_induk', 'email', 'is_active', 'roles']],
                'meta' => ['current_page', 'per_page', 'total', 'last_page'],
            ])
            ->assertJsonPath('meta.total', 5);

        $this->assertNotNull($semua);

        $this->getJson('/api/admin/users?q=zaki')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/admin/users?q=777001')->assertOk()->assertJsonCount(1, 'data');

        $this->getJson('/api/admin/users?role=dosen')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $dosen->id)
            ->assertJsonPath('data.0.roles', ['dosen']);

        $this->getJson('/api/admin/users?is_active=0')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $nonaktif->id);

        $this->getJson('/api/admin/users?per_page=2&page=3')->assertOk()->assertJsonCount(1, 'data');

        $this->getJson('/api/admin/users?role=admin')->assertStatus(422);
    }

    /* ---------- mengatur role ---------- */

    public function test_memberi_role_mahasiswa_membuat_profil_dan_tidak_bisa_diganti_ke_dosen(): void
    {
        $target = $this->akunTanpaRole();

        Sanctum::actingAs($this->makeUser('super_admin'));

        $this->putJson($this->urlRole($target), ['roles' => ['mahasiswa']])
            ->assertOk()
            ->assertJsonPath('data.roles', ['mahasiswa']);

        $this->assertNotNull(Mahasiswa::where('user_id', $target->id)->first());

        // sudah punya profil mahasiswa, tidak boleh menjadi dosen
        $this->putJson($this->urlRole($target), ['roles' => ['dosen']])->assertStatus(409);
        $this->assertNull(Dosen::where('user_id', $target->id)->first());
    }

    public function test_memberi_role_dosen_membuat_profil_dosen(): void
    {
        $target = $this->akunTanpaRole();

        Sanctum::actingAs($this->makeUser('super_admin'));

        $this->putJson($this->urlRole($target), ['roles' => ['dosen']])
            ->assertOk()
            ->assertJsonPath('data.roles', ['dosen']);

        $dosen = Dosen::where('user_id', $target->id)->first();
        $this->assertNotNull($dosen);
    }

    public function test_role_staff_sekprodi_kaprodi_boleh_digabung_dan_mengganti_role_lama(): void
    {
        $target = $this->akunTanpaRole();

        Sanctum::actingAs($this->makeUser('super_admin'));

        $this->putJson($this->urlRole($target), ['roles' => ['staff', 'sekprodi', 'kaprodi']])
            ->assertOk()
            ->assertJsonPath('data.roles', ['kaprodi', 'sekprodi', 'staff']);

        $this->putJson($this->urlRole($target), ['roles' => ['staff']])
            ->assertOk()
            ->assertJsonPath('data.roles', ['staff']);

        $this->assertSame(['staff'], $target->fresh()->roleNames());

        // mencabut semua role
        $this->putJson($this->urlRole($target), ['roles' => []])
            ->assertOk()
            ->assertJsonPath('data.roles', []);

        $this->assertSame([], $target->fresh()->roleNames());
    }

    public function test_mahasiswa_tidak_boleh_digabung_dan_dosen_tidak_boleh_digabung_dengan_staff(): void
    {
        $target = $this->akunTanpaRole();

        Sanctum::actingAs($this->makeUser('super_admin'));

        $this->putJson($this->urlRole($target), ['roles' => ['mahasiswa', 'staff']])
            ->assertStatus(422)->assertJsonValidationErrors('roles');

        $this->putJson($this->urlRole($target), ['roles' => ['mahasiswa', 'dosen']])
            ->assertStatus(422)->assertJsonValidationErrors('roles');

        $this->putJson($this->urlRole($target), ['roles' => ['dosen', 'staff']])
            ->assertStatus(422)
            ->assertJsonPath('errors.roles.0', 'Role dosen hanya dapat digabung dengan role sekprodi atau kaprodi.');

        $this->putJson($this->urlRole($target), ['roles' => ['dosen', 'kaprodi', 'staff']])
            ->assertStatus(422)->assertJsonValidationErrors('roles');

        $this->assertSame([], $target->fresh()->roleNames());
        $this->assertNull(Dosen::where('user_id', $target->id)->first());
    }

    public function test_kaprodi_dan_sekprodi_boleh_merangkap_dosen(): void
    {
        $kaprodi = $this->akunTanpaRole();
        $sekprodi = $this->akunTanpaRole();
        $keduanya = $this->akunTanpaRole();

        Sanctum::actingAs($this->makeUser('super_admin'));

        $this->putJson($this->urlRole($kaprodi), ['roles' => ['dosen', 'kaprodi']])
            ->assertOk()
            ->assertJsonPath('data.roles', ['dosen', 'kaprodi'])
            ->assertJsonPath('data.dosen_id', Dosen::where('user_id', $kaprodi->id)->value('id'));

        $this->putJson($this->urlRole($sekprodi), ['roles' => ['sekprodi', 'dosen']])
            ->assertOk()
            ->assertJsonPath('data.roles', ['dosen', 'sekprodi']);

        $this->putJson($this->urlRole($keduanya), ['roles' => ['dosen', 'sekprodi', 'kaprodi']])
            ->assertOk()
            ->assertJsonPath('data.roles', ['dosen', 'kaprodi', 'sekprodi']);

        foreach ([$kaprodi, $sekprodi, $keduanya] as $akun) {
            $this->assertNotNull(Dosen::where('user_id', $akun->id)->first());
        }

        // role kaprodi dilepas, profil dosen tetap
        $this->putJson($this->urlRole($kaprodi), ['roles' => ['dosen']])
            ->assertOk()
            ->assertJsonPath('data.roles', ['dosen']);
        $this->assertNotNull(Dosen::where('user_id', $kaprodi->id)->first());
    }

    public function test_validasi_isian_role(): void
    {
        $target = $this->akunTanpaRole();

        Sanctum::actingAs($this->makeUser('super_admin'));

        $this->putJson($this->urlRole($target), [])->assertStatus(422)->assertJsonValidationErrors('roles');

        $this->putJson($this->urlRole($target), ['roles' => ['admin']])
            ->assertStatus(422)->assertJsonValidationErrors('roles.0');

        // super_admin tidak bisa diberikan lewat API
        $this->putJson($this->urlRole($target), ['roles' => ['super_admin']])
            ->assertStatus(422)->assertJsonValidationErrors('roles.0');

        $this->putJson($this->urlRole($target), ['roles' => ['staff', 'staff']])
            ->assertStatus(422);

        $this->putJson($this->urlRole($target), ['roles' => ['staff', 'sekprodi', 'kaprodi', 'dosen']])
            ->assertStatus(422);

        $this->assertSame([], $target->fresh()->roleNames());
    }

    public function test_role_akun_super_admin_tidak_bisa_diubah_lewat_api(): void
    {
        $admin = $this->makeUser('super_admin');
        $adminLain = $this->makeUser('super_admin');

        Sanctum::actingAs($admin);

        $this->putJson($this->urlRole($adminLain), ['roles' => ['staff']])->assertForbidden();
        $this->putJson($this->urlRole($admin), ['roles' => []])->assertForbidden();

        $this->assertSame(['super_admin'], $adminLain->fresh()->roleNames());
        $this->assertSame(['super_admin'], $admin->fresh()->roleNames());
    }

    /* ---------- seeder dan perintah artisan ---------- */

    public function test_seeder_membuat_akun_super_admin_contoh(): void
    {
        $this->seed(DatabaseSeeder::class);

        $admin = User::where('email', 'superadmin@admin.com')->firstOrFail();

        $this->assertSame(['super_admin'], $admin->roleNames());

        $kaprodi = User::where('email', 'kaprodi@dosen.com')->firstOrFail();
        $this->assertEqualsCanonicalizing(['dosen', 'kaprodi'], $kaprodi->roleNames());
        $this->assertNotNull($kaprodi->dosen);
    }

    public function test_seeder_tidak_gagal_jika_nomor_induk_contoh_sudah_dipakai_dan_aman_diulang(): void
    {
        $lama = $this->makeUser('dosen');
        $lama->update(['nomor_induk' => 'KD0001']);

        $this->seed(DatabaseSeeder::class);
        $jumlah = User::count();
        $this->seed(DatabaseSeeder::class);

        $this->assertSame($jumlah, User::count());
        $this->assertSame('KD0001', $lama->fresh()->nomor_induk);
        $this->assertSame('KD0001-2', User::where('email', 'kaprodi@dosen.com')->value('nomor_induk'));
    }

    public function test_perintah_membuat_super_admin_baru_dengan_password_dari_prompt(): void
    {
        $this->artisan('akun:buat-superadmin', [
            'email' => 'Admin@Kampus.test',
            '--nama' => 'Admin Utama',
            '--nomor-induk' => 'SA-001',
        ])
            ->expectsQuestion('Password (minimal 8 karakter)', 'rahasia123')
            ->expectsQuestion('Ulangi password', 'rahasia123')
            ->assertExitCode(0);

        $user = User::where('email', 'admin@kampus.test')->firstOrFail();

        $this->assertSame('Admin Utama', $user->name);
        $this->assertSame('SA-001', $user->nomor_induk);
        $this->assertSame(['super_admin'], $user->roleNames());
        $this->assertTrue(\Illuminate\Support\Facades\Hash::check('rahasia123', $user->password));
    }

    public function test_perintah_menolak_konfirmasi_password_yang_berbeda_atau_terlalu_pendek(): void
    {
        $this->artisan('akun:buat-superadmin', ['email' => 'a@kampus.test'])
            ->expectsQuestion('Password (minimal 8 karakter)', 'rahasia123')
            ->expectsQuestion('Ulangi password', 'berbeda1234')
            ->assertExitCode(1);

        $this->artisan('akun:buat-superadmin', ['email' => 'a@kampus.test'])
            ->expectsQuestion('Password (minimal 8 karakter)', 'pendek')
            ->expectsQuestion('Ulangi password', 'pendek')
            ->assertExitCode(1);

        $this->assertNull(User::where('email', 'a@kampus.test')->first());
    }

    public function test_perintah_memberi_role_ke_akun_staff_yang_sudah_ada_tanpa_mengubah_password(): void
    {
        $staff = $this->makeUser('staff');
        $hashLama = $staff->password;

        $this->artisan('akun:buat-superadmin', ['email' => $staff->email])->assertExitCode(0);

        $staff->refresh();

        $this->assertEqualsCanonicalizing(['staff', 'super_admin'], $staff->roleNames());
        $this->assertSame($hashLama, $staff->password);

        // dijalankan ulang: tidak ada perubahan
        $this->artisan('akun:buat-superadmin', ['email' => $staff->email])->assertExitCode(0);
    }

    public function test_perintah_menolak_akun_mahasiswa_dosen_email_tidak_valid_dan_nomor_induk_ganda(): void
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $dosen = $this->makeUser('dosen');

        $this->artisan('akun:buat-superadmin', ['email' => $mahasiswa->email])->assertExitCode(1);
        $this->artisan('akun:buat-superadmin', ['email' => $dosen->email])->assertExitCode(1);
        $this->artisan('akun:buat-superadmin', ['email' => 'bukan-email'])->assertExitCode(1);

        $this->artisan('akun:buat-superadmin', [
            'email' => 'baru@kampus.test',
            '--nomor-induk' => $mahasiswa->nomor_induk,
        ])->assertExitCode(1);

        $this->assertSame(['mahasiswa'], $mahasiswa->fresh()->roleNames());
        $this->assertNull(User::where('email', 'baru@kampus.test')->first());
    }
}
