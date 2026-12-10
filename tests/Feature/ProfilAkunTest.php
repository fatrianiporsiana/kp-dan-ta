<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProfilAkunTest extends TestCase
{
    use RefreshDatabase;

    private function user(array $override = []): User
    {
        return User::factory()->create(array_merge([
            'password' => 'passwordlama1',
        ], $override));
    }

    /* ---------- profil ---------- */

    public function test_profil_bisa_diubah_dan_nomor_induk_tidak_ikut_berubah(): void
    {
        $user = $this->user(['nomor_induk' => '2210001']);

        Sanctum::actingAs($user);

        $this->putJson('/api/auth/profile', [
            'name' => 'Nama Baru',
            'email' => 'baru@example.com',
            'nomor_induk' => '9999999',
        ])
            ->assertOk()
            ->assertJsonPath('data.user.name', 'Nama Baru')
            ->assertJsonPath('data.user.email', 'baru@example.com')
            ->assertJsonPath('data.user.nomor_induk', '2210001');

        $this->assertDatabaseHas('users', [
            'id' => $user->id,
            'email' => 'baru@example.com',
            'nomor_induk' => '2210001',
        ]);
    }

    public function test_mengubah_nama_saja_tidak_mengubah_email(): void
    {
        $user = $this->user(['email' => 'tetap@example.com']);

        Sanctum::actingAs($user);

        $this->putJson('/api/auth/profile', ['name' => 'Hanya Nama'])
            ->assertOk()
            ->assertJsonPath('data.user.name', 'Hanya Nama')
            ->assertJsonPath('data.user.email', 'tetap@example.com');
    }

    public function test_email_profil_harus_unik_tetapi_boleh_sama_dengan_milik_sendiri(): void
    {
        $user = $this->user(['email' => 'saya@example.com']);
        $this->user(['email' => 'lain@example.com']);

        Sanctum::actingAs($user);

        $this->putJson('/api/auth/profile', ['email' => 'lain@example.com'])
            ->assertStatus(422)->assertJsonValidationErrors('email');

        $this->putJson('/api/auth/profile', ['email' => 'saya@example.com'])->assertOk();
    }

    public function test_validasi_profil_dan_wajib_login(): void
    {
        $this->putJson('/api/auth/profile', ['name' => 'X'])->assertUnauthorized();

        Sanctum::actingAs($this->user());

        $this->putJson('/api/auth/profile', ['email' => 'bukan-email'])
            ->assertStatus(422)->assertJsonValidationErrors('email');

        $this->putJson('/api/auth/profile', ['name' => ''])
            ->assertStatus(422)->assertJsonValidationErrors('name');
    }

    /* ---------- ganti password ---------- */

    public function test_ganti_password_berhasil_dan_sesi_lain_dicabut(): void
    {
        $user = $this->user();
        $tokenIni = $user->createToken('perangkat-ini')->plainTextToken;
        $user->createToken('perangkat-lain');

        $this->withToken($tokenIni)->putJson('/api/auth/password', [
            'current_password' => 'passwordlama1',
            'password' => 'passwordbaru1',
            'password_confirmation' => 'passwordbaru1',
        ])->assertOk()->assertJsonPath('success', true);

        $this->assertTrue(Hash::check('passwordbaru1', $user->fresh()->password));
        $this->assertSame(1, $user->tokens()->count());

        // token yang dipakai saat mengganti password tetap berlaku
        app('auth')->forgetGuards();

        $this->withToken($tokenIni)->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('data.user.id', $user->id);
    }

    public function test_validasi_ganti_password(): void
    {
        Sanctum::actingAs($this->user());

        $this->putJson('/api/auth/password', [
            'current_password' => 'salah-sekali',
            'password' => 'passwordbaru1',
            'password_confirmation' => 'passwordbaru1',
        ])->assertStatus(422)->assertJsonValidationErrors('current_password');

        $this->putJson('/api/auth/password', [
            'current_password' => 'passwordlama1',
            'password' => 'pendek',
            'password_confirmation' => 'pendek',
        ])->assertStatus(422)->assertJsonValidationErrors('password');

        $this->putJson('/api/auth/password', [
            'current_password' => 'passwordlama1',
            'password' => 'passwordbaru1',
            'password_confirmation' => 'berbeda12345',
        ])->assertStatus(422)->assertJsonValidationErrors('password');

        $this->putJson('/api/auth/password', [
            'current_password' => 'passwordlama1',
            'password' => 'passwordlama1',
            'password_confirmation' => 'passwordlama1',
        ])->assertStatus(422)->assertJsonValidationErrors('password');
    }

    /* ---------- pembatasan login ---------- */

    public function test_login_dibatasi_sepuluh_percobaan_per_menit(): void
    {
        for ($i = 0; $i < 10; $i++) {
            $this->postJson('/api/auth/login', [
                'login' => 'tidak-ada@example.com',
                'password' => 'salah',
            ])->assertStatus(422);
        }

        $this->postJson('/api/auth/login', [
            'login' => 'tidak-ada@example.com',
            'password' => 'salah',
        ])->assertStatus(429);
    }
}
