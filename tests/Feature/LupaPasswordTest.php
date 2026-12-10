<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Tests\TestCase;

class LupaPasswordTest extends TestCase
{
    use RefreshDatabase;

    private function resetPayload(string $token, string $email, array $override = []): array
    {
        return array_merge([
            'token' => $token,
            'email' => $email,
            'password' => 'passwordbaru1',
            'password_confirmation' => 'passwordbaru1',
        ], $override);
    }

    /* ---------- minta tautan reset ---------- */

    public function test_tautan_reset_dikirim_ke_email_terdaftar_dan_mengarah_ke_frontend(): void
    {
        Notification::fake();
        config(['app.frontend_url' => 'http://frontend.test']);

        $user = User::factory()->create(['email' => 'mhs@example.com']);

        $this->postJson('/api/auth/forgot-password', ['email' => 'mhs@example.com'])
            ->assertOk()
            ->assertJsonPath('success', true);

        Notification::assertSentTo($user, ResetPassword::class, function ($notification) use ($user) {
            $mail = $notification->toMail($user);

            return str_starts_with($mail->actionUrl, 'http://frontend.test/reset-password?token=')
                && str_contains($mail->actionUrl, 'email=' . urlencode($user->email))
                && $mail->subject === 'Reset password akun Sistem KP & TA';
        });
    }

    public function test_email_tidak_terdaftar_mendapat_response_sama_tanpa_mengirim_email(): void
    {
        Notification::fake();

        $terdaftar = User::factory()->create(['email' => 'ada@example.com']);

        $responTerdaftar = $this->postJson('/api/auth/forgot-password', ['email' => 'ada@example.com'])
            ->assertOk()->json('message');

        Notification::fake(); // reset catatan notifikasi

        $responTidakAda = $this->postJson('/api/auth/forgot-password', ['email' => 'tidak-ada@example.com'])
            ->assertOk()->json('message');

        $this->assertSame($responTerdaftar, $responTidakAda);
        Notification::assertNothingSent();
        $this->assertNotNull($terdaftar);
    }

    public function test_validasi_email_pada_permintaan_reset(): void
    {
        $this->postJson('/api/auth/forgot-password', [])
            ->assertStatus(422)->assertJsonValidationErrors('email');

        $this->postJson('/api/auth/forgot-password', ['email' => 'bukan-email'])
            ->assertStatus(422)->assertJsonValidationErrors('email');
    }

    public function test_permintaan_reset_dibatasi_lima_per_menit(): void
    {
        Notification::fake();

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/auth/forgot-password', ['email' => 'siapa@example.com'])->assertOk();
        }

        $this->postJson('/api/auth/forgot-password', ['email' => 'siapa@example.com'])->assertStatus(429);
    }

    /* ---------- atur ulang password ---------- */

    public function test_reset_berhasil_mengganti_password_mencabut_sesi_dan_token_sekali_pakai(): void
    {
        $user = User::factory()->create([
            'email' => 'mhs@example.com',
            'password' => 'passwordlama1',
        ]);
        $user->createToken('lama');

        $token = Password::createToken($user);

        $this->postJson('/api/auth/reset-password', $this->resetPayload($token, 'mhs@example.com'))
            ->assertOk()
            ->assertJsonPath('success', true);

        $this->assertTrue(Hash::check('passwordbaru1', $user->fresh()->password));
        $this->assertSame(0, $user->tokens()->count());

        // token tidak bisa dipakai dua kali
        $this->postJson('/api/auth/reset-password', $this->resetPayload($token, 'mhs@example.com'))
            ->assertStatus(422)
            ->assertJsonPath('success', false);
    }

    public function test_reset_ditolak_untuk_token_salah_email_tidak_cocok_atau_input_tidak_valid(): void
    {
        $user = User::factory()->create(['email' => 'mhs@example.com', 'password' => 'passwordlama1']);
        $lain = User::factory()->create(['email' => 'lain@example.com']);
        $token = Password::createToken($user);

        // token salah
        $this->postJson('/api/auth/reset-password', $this->resetPayload('token-ngawur', 'mhs@example.com'))
            ->assertStatus(422)->assertJsonPath('success', false);

        // token milik akun lain
        $this->postJson('/api/auth/reset-password', $this->resetPayload($token, $lain->email))
            ->assertStatus(422)->assertJsonPath('success', false);

        // validasi input
        $this->postJson('/api/auth/reset-password', $this->resetPayload($token, 'mhs@example.com', [
            'password_confirmation' => 'berbeda12345',
        ]))->assertStatus(422)->assertJsonValidationErrors('password');

        $this->postJson('/api/auth/reset-password', $this->resetPayload($token, 'mhs@example.com', [
            'password' => 'pendek',
            'password_confirmation' => 'pendek',
        ]))->assertStatus(422)->assertJsonValidationErrors('password');

        $this->postJson('/api/auth/reset-password', [
            'email' => 'mhs@example.com',
            'password' => 'passwordbaru1',
            'password_confirmation' => 'passwordbaru1',
        ])->assertStatus(422)->assertJsonValidationErrors('token');

        // password lama tetap berlaku
        $this->assertTrue(Hash::check('passwordlama1', $user->fresh()->password));
    }
}
