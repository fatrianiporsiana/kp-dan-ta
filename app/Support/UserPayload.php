<?php

namespace App\Support;

use App\Models\User;

/**
 * Bentuk data user yang dikembalikan oleh endpoint akun (sama dengan login dan me).
 */
final class UserPayload
{
    /**
     * @return array<string, mixed>
     */
    public static function dari(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'nomor_induk' => $user->nomor_induk,
            'email' => $user->email,
            'is_active' => $user->is_active,
            'roles' => $user->roleNames(),
        ];
    }
}
