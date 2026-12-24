<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Dosen extends Model
{
    protected $fillable = [
        'user_id',
        'is_active',
    ];

    protected $attributes = [
        'is_active' => true,
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function pembimbingKps(): HasMany
    {
        return $this->hasMany(PembimbingKP::class, 'dosen_id');
    }

    /** Dosen yang bisa dipilih: status dosennya aktif dan akunnya juga aktif. */
    public function scopeAktif(Builder $query): void
    {
        $query->where('dosens.is_active', true)
            ->whereHas('user', fn ($user) => $user->where('is_active', true));
    }

    public function scopeNonaktif(Builder $query): void
    {
        $query->where(function ($q) {
            $q->where('dosens.is_active', false)
                ->orWhereDoesntHave('user', fn ($user) => $user->where('is_active', true));
        });
    }
}
