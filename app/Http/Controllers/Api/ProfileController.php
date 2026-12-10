<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\UserPayload;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Profil dan password milik pengguna yang sedang login.
 * Nomor induk tidak bisa diubah sendiri (identitas akademik; hanya lewat staff).
 */
class ProfileController extends Controller
{
    /**
     * Mengubah nama dan/atau email.
     */
    public function update(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'email' => [
                'sometimes',
                'required',
                'email',
                'max:255',
                Rule::unique('users', 'email')->ignore($user->id),
            ],
        ]);

        $user->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Profil berhasil diperbarui.',
            'data' => [
                'user' => UserPayload::dari($user),
            ],
        ]);
    }

    /**
     * Mengganti password. Sesi (token) di perangkat lain dicabut; token yang
     * dipakai saat ini tetap berlaku.
     */
    public function changePassword(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed', 'different:current_password'],
        ]);

        if (!Hash::check($validated['current_password'], $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['Password saat ini salah.'],
            ]);
        }

        $user->password = $validated['password']; // di-hash oleh cast 'hashed'
        $user->save();

        $tokenSaatIni = data_get($user->currentAccessToken(), 'id');

        $user->tokens()
            ->when($tokenSaatIni, fn ($query) => $query->where('id', '!=', $tokenSaatIni))
            ->delete();

        return response()->json([
            'success' => true,
            'message' => 'Password berhasil diganti. Sesi di perangkat lain telah dikeluarkan.',
        ]);
    }
}
