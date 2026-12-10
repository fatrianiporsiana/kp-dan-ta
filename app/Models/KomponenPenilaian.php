<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class KomponenPenilaian extends Model
{
    protected $table = 'komponen_penilaians';

    protected $fillable = [
        'skema_penilaian_id',
        'kode',
        'nama',
        'bobot',
        'urutan',
    ];

    protected function casts(): array
    {
        return [
            'bobot' => 'float',
            'urutan' => 'integer',
        ];
    }

    public function skema(): BelongsTo
    {
        return $this->belongsTo(SkemaPenilaian::class, 'skema_penilaian_id');
    }
}
