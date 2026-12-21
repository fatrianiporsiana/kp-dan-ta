<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\UserPayload;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

/**
 * Login dengan Google (Google Identity Services, gratis tanpa billing).
 *
 * Frontend menampilkan tombol "Sign in with Google", menerima ID token (credential),
 * lalu mengirimkannya ke POST /auth/google. Backend memverifikasi token ke Google.
 *
 * Akun harus SUDAH terdaftar (registrasi tetap memakai nomor induk). Pencocokan
 * dilakukan lewat google_id (sub) atau, pada login pertama, lewat email.
 */
class GoogleAuthController extends Controller
{
    private const URL_TOKENINFO = 'https://oauth2.googleapis.com/tokeninfo';

    public function login(Request $request): JsonResponse
    {
        $clientId = config('services.google.client_id');

        if (!$clientId) {
            return $this->gagal('Login dengan Google belum dikonfigurasi.', 503);
        }

        $validated = $request->validate([
            'credential' => ['required', 'string'],
        ]);

        try {
            $response = Http::timeout(10)
                ->acceptJson()
                ->get(self::URL_TOKENINFO, ['id_token' => $validated['credential']]);
        } catch (ConnectionException) {
            return $this->gagal('Tidak dapat menghubungi Google. Coba lagi sebentar lagi.', 503);
        }

        if (!$response->ok()) {
            return $this->gagal('Token Google tidak valid atau sudah kedaluwarsa.', 401);
        }

        $klaim = (array) $response->json();

        if (($klaim['aud'] ?? null) !== $clientId) {
            return $this->gagal('Token Google tidak ditujukan untuk aplikasi ini.', 401);
        }

        if (!in_array($klaim['iss'] ?? '', ['accounts.google.com', 'https://accounts.google.com'], true)) {
            return $this->gagal('Token Google tidak valid.', 401);
        }

        if (!in_array($klaim['email_verified'] ?? false, [true, 'true'], true)) {
            return $this->gagal('Email Google belum terverifikasi.', 401);
        }

        $sub = (string) ($klaim['sub'] ?? '');
        $email = strtolower(trim((string) ($klaim['email'] ?? '')));

        if ($sub === '' || $email === '') {
            return $this->gagal('Token Google tidak valid.', 401);
        }

        $domainDiizinkan = (array) config('services.google.allowed_domains', []);
        $domain = substr((string) strrchr($email, '@'), 1);

        if ($domainDiizinkan !== [] && !in_array($domain, $domainDiizinkan, true)) {
            return $this->gagal('Email dengan domain ini tidak diizinkan untuk login.', 403);
        }

        $user = User::where('google_id', $sub)->first();

        if (!$user) {
            $user = User::whereRaw('LOWER(email) = ?', [$email])->first();

            if (!$user) {
                return $this->gagal(
                    'Akun dengan email ini belum terdaftar. Daftar terlebih dahulu atau hubungi staff.',
                    404
                );
            }

            if ($user->google_id && $user->google_id !== $sub) {
                return $this->gagal('Akun ini sudah terhubung dengan akun Google lain.', 409);
            }

            $user->forceFill(['google_id' => $sub])->save();
        }

        if (!$user->is_active) {
            return $this->gagal('Akun kamu sedang tidak aktif.', 403);
        }

        // Sama seperti login biasa: satu sesi aktif.
        $user->tokens()->delete();

        return response()->json([
            'success' => true,
            'message' => 'Login berhasil.',
            'data' => [
                'user' => UserPayload::dari($user),
                'token' => $user->createToken('auth_token')->plainTextToken,
                'token_type' => 'Bearer',
            ],
        ]);
    }

    private function gagal(string $pesan, int $status): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => $pesan,
        ], $status);
    }
}
