<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SkemaPenilaian extends Model
{
    protected $table = 'skema_penilaians';

    protected $fillable = [
        'kode',
        'nama',
        'modul',
        'angkatan_mulai',
        'angkatan_sampai',
        'keterangan',
    ];

    protected function casts(): array
    {
        return [
            'angkatan_mulai' => 'integer',
            'angkatan_sampai' => 'integer',
        ];
    }

    public function komponen(): HasMany
    {
        return $this->hasMany(KomponenPenilaian::class, 'skema_penilaian_id')->orderBy('urutan');
    }

    /**
     * Skema KP yang berlaku untuk sebuah angkatan, atau null jika angkatan belum diisi
     * atau tidak ada skema yang cocok.
     */
    public static function untukKp(?int $angkatan): ?self
    {
        if ($angkatan === null) {
            return null;
        }

        return self::query()
            ->with('komponen')
            ->where('modul', 'kp')
            ->where(fn ($q) => $q->whereNull('angkatan_mulai')->orWhere('angkatan_mulai', '<=', $angkatan))
            ->where(fn ($q) => $q->whereNull('angkatan_sampai')->orWhere('angkatan_sampai', '>=', $angkatan))
            ->orderBy('id')
            ->first();
    }
}
