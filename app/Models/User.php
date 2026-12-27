<?php

namespace App\Models;

use App\Models\Dosen;
use App\Models\Mahasiswa;
use App\Models\Role;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'name',
        'nomor_induk',
        'email',
        'password',
        'is_active',
        'signature_path',
        'paraf_path',
        'use_signature_form_nilai',
        'auto_paraf_logbook',
    ];

    protected $hidden = [
        'password',
        'remember_token',
        'google_id',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
            'use_signature_form_nilai' => 'boolean',
            'auto_paraf_logbook' => 'boolean',
        ];
    }

    public function mahasiswa(): HasOne
    {
        return $this->hasOne(Mahasiswa::class);
    }

    public function dosen(): HasOne
    {
        return $this->hasOne(Dosen::class);
    }

    public function roles(): BelongsToMany
    {
        return $this->belongsToMany(Role::class, 'user_roles');
    }

    public function hasRole(string $roleName): bool
    {
        return $this->roles()
            ->where('name', $roleName)
            ->exists();
    }

    public function hasAnyRole(array $roleNames): bool
    {
        return $this->roles()
            ->whereIn('name', $roleNames)
            ->exists();
    }

    public function hasFullAccess(): bool
    {
        return $this->hasAnyRole([
            'staff',
            'sekprodi',
            'kaprodi',
        ]);
    }

    public function assignRole(string $roleName): void
    {
        $role = Role::where('name', $roleName)->firstOrFail();

        // Mahasiswa tidak boleh merangkap role lain.
        if ($roleName === 'mahasiswa') {
            $this->roles()->sync([$role->id]);
            return;
        }

        // Dosen hanya boleh merangkap sekprodi/kaprodi; role lain dilepas.
        if ($roleName === 'dosen') {
            $tetap = $this->roles()
                ->whereIn('name', ['sekprodi', 'kaprodi'])
                ->pluck('roles.id')
                ->all();

            $this->roles()->sync([...$tetap, $role->id]);
            return;
        }

        $this->roles()->syncWithoutDetaching([$role->id]);
    }

    public function removeRole(string $roleName): void
    {
        $role = Role::where('name', $roleName)->firstOrFail();

        $this->roles()->detach($role->id);
    }

    public function roleNames(): array
    {
        return $this->roles()
            ->pluck('name')
            ->values()
            ->all();
    }
}