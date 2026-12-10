<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class LoginGoogleTest extends TestCase
{
    use RefreshDatabase;

    private const CLIENT_ID = 'test-client.apps.googleusercontent.com';

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);

        config([
            'services.google.client_id' => self::CLIENT_ID,
            'services.google.allowed_domains' => [],
        ]);
    }

    /** Menyiapkan jawaban palsu dari endpoint tokeninfo Google. */
    private function fakeGoogle(array $klaim = []): void
    {
        Http::fake([
            'oauth2.googleapis.com/*' => Http::response(array_merge([
                'iss' => 'https://accounts.google.com',
                'aud' => self::CLIENT_ID,
                'sub' => 'google-sub-123',
                'email' => 'mhs@example.com',
                'email_verified' => 'true',
                'name' => 'Mhs Contoh',
                'exp' => (string) (time() + 3600),
            ], $klaim), 200),
        ]);
    }

    private function loginGoogle(string $credential = 'credential-abc')
    {
        return $this->postJson('/api/auth/google', ['credential' => $credential]);
    }

    /* ---------- konfigurasi dan input ---------- */

    public function test_login_google_belum_dikonfigurasi_menghasilkan_503_tanpa_memanggil_google(): void
    {
        config(['services.google.client_id' => null]);
        Http::fake();

        $this->loginGoogle()->assertStatus(503)->assertJsonPath('success', false);

        Http::assertNothingSent();
    }

    public function test_credential_wajib_diisi(): void
    {
        Http::fake();

        $this->postJson('/api/auth/google', [])
            ->assertStatus(422)->assertJsonValidationErrors('credential');
    }

    /* ---------- login berhasil ---------- */

    public function test_login_google_untuk_akun_terdaftar_dicocokkan_lewat_email_tanpa_peduli_huruf_besar(): void
    {
        $this->fakeGoogle();

        $user = User::factory()->create(['email' => 'Mhs@Example.com']);
        $user->assignRole('mahasiswa');
        $user->createToken('lama');

        $response = $this->loginGoogle()
            ->assertOk()
            ->assertJsonPath('data.user.id', $user->id)
            ->assertJsonPath('data.user.roles', ['mahasiswa'])
            ->assertJsonPath('data.token_type', 'Bearer');

        $this->assertSame('google-sub-123', $user->fresh()->google_id);

        // satu sesi aktif: token lama dicabut, token baru dibuat
        $this->assertSame(1, $user->tokens()->count());

        Http::assertSent(fn ($request) => str_contains($request->url(), 'id_token=credential-abc'));

        // token yang diterima benar-benar bisa dipakai
        app('auth')->forgetGuards();

        $this->withToken($response->json('data.token'))
            ->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('data.user.id', $user->id);
    }

    public function test_login_berikutnya_memakai_google_id_walau_email_google_berbeda(): void
    {
        $user = User::factory()->create(['email' => 'lama@example.com']);
        $user->forceFill(['google_id' => 'google-sub-123'])->save();

        $this->fakeGoogle(['email' => 'baru@gmail.com']);

        $this->loginGoogle()
            ->assertOk()
            ->assertJsonPath('data.user.id', $user->id);
    }

    /* ---------- penolakan ---------- */

    public function test_akun_yang_belum_terdaftar_ditolak_dan_tidak_dibuat_otomatis(): void
    {
        $this->fakeGoogle();

        $this->loginGoogle()->assertStatus(404)->assertJsonPath('success', false);

        $this->assertSame(0, User::count());
    }

    public function test_akun_nonaktif_ditolak(): void
    {
        $this->fakeGoogle();

        User::factory()->create(['email' => 'mhs@example.com', 'is_active' => false]);

        $this->loginGoogle()->assertStatus(403);
    }

    public function test_akun_yang_sudah_terhubung_ke_google_lain_ditolak(): void
    {
        $this->fakeGoogle();

        $user = User::factory()->create(['email' => 'mhs@example.com']);
        $user->forceFill(['google_id' => 'google-sub-lain'])->save();

        $this->loginGoogle()->assertStatus(409);

        $this->assertSame('google-sub-lain', $user->fresh()->google_id);
    }

    public function test_token_yang_tidak_valid_menurut_google_ditolak(): void
    {
        Http::fake([
            'oauth2.googleapis.com/*' => Http::response(['error' => 'invalid_token'], 400),
        ]);

        $this->loginGoogle()->assertStatus(401);
    }

    public function test_token_untuk_aplikasi_lain_ditolak(): void
    {
        $this->fakeGoogle(['aud' => 'aplikasi-lain.apps.googleusercontent.com']);
        User::factory()->create(['email' => 'mhs@example.com']);

        $this->loginGoogle()->assertStatus(401);
    }

    public function test_issuer_yang_salah_ditolak(): void
    {
        $this->fakeGoogle(['iss' => 'https://penipu.example.com']);
        User::factory()->create(['email' => 'mhs@example.com']);

        $this->loginGoogle()->assertStatus(401);
    }

    public function test_email_google_yang_belum_terverifikasi_ditolak(): void
    {
        $this->fakeGoogle(['email_verified' => 'false']);
        User::factory()->create(['email' => 'mhs@example.com']);

        $this->loginGoogle()->assertStatus(401);
    }

    public function test_domain_email_dibatasi_sesuai_konfigurasi(): void
    {
        config(['services.google.allowed_domains' => ['kampus.ac.id']]);
        $this->fakeGoogle(['email' => 'mhs@gmail.com']);
        User::factory()->create(['email' => 'mhs@gmail.com']);

        $this->loginGoogle()->assertStatus(403);
    }

    public function test_domain_yang_diizinkan_bisa_login(): void
    {
        config(['services.google.allowed_domains' => ['kampus.ac.id']]);
        $this->fakeGoogle(['email' => 'mhs@kampus.ac.id']);
        $user = User::factory()->create(['email' => 'mhs@kampus.ac.id']);

        $this->loginGoogle()->assertOk()->assertJsonPath('data.user.id', $user->id);
    }

    public function test_gangguan_koneksi_ke_google_menghasilkan_503(): void
    {
        Http::fake(function () {
            throw new ConnectionException('Koneksi gagal.');
        });

        $this->loginGoogle()->assertStatus(503)->assertJsonPath('success', false);
    }

    public function test_login_google_dibatasi_sepuluh_percobaan_per_menit(): void
    {
        Http::fake([
            'oauth2.googleapis.com/*' => Http::response(['error' => 'invalid_token'], 400),
        ]);

        for ($i = 0; $i < 10; $i++) {
            $this->loginGoogle()->assertStatus(401);
        }

        $this->loginGoogle()->assertStatus(429);
    }
}
