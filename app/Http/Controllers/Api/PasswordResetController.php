<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Password;
use Throwable;

/**
 * Lupa password lewat email.
 *
 * 1) POST /auth/forgot-password : kirim tautan reset ke email (menuju halaman frontend).
 * 2) POST /auth/reset-password  : atur password baru memakai token dari tautan itu.
 *
 * Response forgot-password selalu sama, baik email terdaftar maupun tidak,
 * supaya tidak bisa dipakai untuk menebak email yang terdaftar.
 */
class PasswordResetController extends Controller
{
    public function forgot(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
        ]);

        try {
            Password::sendResetLink(['email' => $validated['email']]);
        } catch (Throwable $e) {
            // Gagal mengirim email (mis. SMTP belum siap): catat, tetapi jangan bocorkan ke klien.
            report($e);
        }

        return response()->json([
            'success' => true,
            'message' => 'Jika email terdaftar, tautan untuk mengatur ulang password telah dikirim.',
        ]);
    }

    public function reset(Request $request): JsonResponse
    {
        $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'email'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $status = Password::reset(
            $request->only('email', 'password', 'password_confirmation', 'token'),
            function (User $user, string $password) {
                $user->forceFill(['password' => $password])->save(); // di-hash oleh cast 'hashed'
                $user->tokens()->delete();

                event(new PasswordReset($user));
            }
        );

        if ($status !== Password::PASSWORD_RESET) {
            return response()->json([
                'success' => false,
                'message' => 'Tautan reset password tidak valid atau sudah kedaluwarsa.',
            ], 422);
        }

        return response()->json([
            'success' => true,
            'message' => 'Password berhasil diatur ulang. Silakan login dengan password baru.',
        ]);
    }
}
