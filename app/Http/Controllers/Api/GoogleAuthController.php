<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\UserPayload;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\GoogleProvider;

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

    /**
     * Redirect stateless ke halaman login Google OAuth2 dengan parameter hd (hosted domain).
     */
    public function redirect(): RedirectResponse
    {
        if (!$this->oauthTersedia()) {
            return $this->redirectFrontendError('Login dengan Google belum dikonfigurasi pada server.');
        }

        /** @var GoogleProvider $driver */
        $driver = Socialite::driver('google')->stateless();

        $allowedDomain = $this->allowedDomainUtama();
        if ($allowedDomain !== '') {
            $driver = $driver->with(['hd' => $allowedDomain]);
        }

        return $driver->redirect();
    }

    /**
     * Callback OAuth2 dari Google: validasi email_verified, domain kampus, cari user by email,
     * terbitkan token Sanctum, lalu redirect kembali ke FRONTEND_URL.
     */
    public function callback(Request $request): RedirectResponse
    {
        if ($request->filled('error')) {
            return $this->redirectFrontendError('Login dengan Google dibatalkan atau ditolak.');
        }

        if (!$this->oauthTersedia()) {
            return $this->redirectFrontendError('Login dengan Google belum dikonfigurasi pada server.');
        }

        try {
            /** @var GoogleProvider $driver */
            $driver = Socialite::driver('google')->stateless();
            $googleUser = $driver->user();
        } catch (\Throwable) {
            return $this->redirectFrontendError('Gagal memverifikasi akun Google. Silakan coba lagi.');
        }

        $rawUser = (array) ($googleUser->user ?? []);
        $emailVerified = $rawUser['email_verified'] ?? $rawUser['verified_email'] ?? false;
        if (!in_array($emailVerified, [true, 'true', 1, '1'], true)) {
            return $this->redirectFrontendError('Email Google belum terverifikasi.');
        }

        $email = strtolower(trim((string) $googleUser->getEmail()));
        $sub = trim((string) $googleUser->getId());

        if ($email === '') {
            return $this->redirectFrontendError('Akun Google tidak memiliki alamat email yang valid.');
        }

        $allowedDomain = $this->allowedDomainUtama();
        $allowedDomains = (array) config('services.google.allowed_domains', []);

        if ($allowedDomain !== '' && !str_ends_with($email, '@' . $allowedDomain)) {
            return $this->redirectFrontendError(
                "Login hanya diizinkan menggunakan email kampus (@{$allowedDomain})."
            );
        }

        if ($allowedDomains !== []) {
            $domain = substr((string) strrchr($email, '@'), 1);
            if (!in_array($domain, $allowedDomains, true)) {
                return $this->redirectFrontendError('Email dengan domain ini tidak diizinkan untuk login.');
            }
        }

        $user = User::whereRaw('LOWER(email) = ?', [$email])->first();
        if (!$user && $sub !== '') {
            $user = User::where('google_id', $sub)->first();
        }

        if (!$user) {
            return $this->redirectFrontendError(
                'Akun dengan email ini belum terdaftar. Daftar terlebih dahulu atau hubungi staff.'
            );
        }

        if ($sub !== '' && $user->google_id && $user->google_id !== $sub) {
            return $this->redirectFrontendError('Akun ini sudah terhubung dengan akun Google lain.');
        }

        if ($sub !== '' && !$user->google_id) {
            $user->forceFill(['google_id' => $sub])->save();
        }

        if (!$user->is_active) {
            return $this->redirectFrontendError('Akun kamu sedang tidak aktif.');
        }

        $user->tokens()->delete();
        $token = $user->createToken('auth_token')->plainTextToken;

        return redirect()->away(
            $this->frontendCallbackUrl() . '?' . http_build_query(['token' => $token])
        );
    }

    private function oauthTersedia(): bool
    {
        return filled(config('services.google.client_id'))
            && filled(config('services.google.client_secret'))
            && filled(config('services.google.redirect'));
    }

    private function allowedDomainUtama(): string
    {
        $single = ltrim(strtolower(trim((string) config('services.google.allowed_domain', ''))), '@');
        if ($single !== '') {
            return $single;
        }

        $list = (array) config('services.google.allowed_domains', []);
        return isset($list[0]) ? ltrim(strtolower(trim((string) $list[0])), '@') : '';
    }

    private function frontendCallbackUrl(): string
    {
        $frontendUrl = rtrim((string) config('app.frontend_url', 'http://localhost:3000'), '/');
        return $frontendUrl . '/auth/callback';
    }

    private function redirectFrontendError(string $pesan): RedirectResponse
    {
        return redirect()->away(
            $this->frontendCallbackUrl() . '?' . http_build_query(['error' => $pesan])
        );
    }

    private function gagal(string $pesan, int $status): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => $pesan,
        ], $status);
    }
}
