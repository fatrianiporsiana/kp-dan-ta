<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;

class PenyelesaianTA extends Model
{
    protected $table = 'penyelesaian_tas';

    protected $fillable = [
        'pendaftaran_ta_id',
        'tahap',
        'status',
        'catatan',
        'submitted_at',
    ];

    protected function casts(): array
    {
        return [
            'tahap' => 'integer',
            'submitted_at' => 'datetime',
        ];
    }

    public function pendaftaranTA(): BelongsTo
    {
        return $this->belongsTo(PendaftaranTA::class, 'pendaftaran_ta_id');
    }

    public function dokumen(): MorphMany
    {
        return $this->morphMany(DokumenKP::class, 'documentable');
    }
}
