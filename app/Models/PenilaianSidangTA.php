<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PenilaianSidangTA extends Model
{
    protected $table = 'penilaian_sidang_tas';

    protected $fillable = [
        'pengajuan_sidang_ta_id',
        'dosen_id',
        'peran',
        'nilai_komponen',
        'subtotal_isi',
        'subtotal_sikap',
        'nilai_isi',
        'nilai_sikap',
        'nilai_total',
        'status',
        'submitted_at',
    ];

    protected function casts(): array
    {
        return [
            'nilai_komponen' => 'array',
            'subtotal_isi' => 'integer',
            'subtotal_sikap' => 'integer',
            'nilai_isi' => 'float',
            'nilai_sikap' => 'float',
            'nilai_total' => 'float',
            'submitted_at' => 'datetime',
        ];
    }

    public function pengajuanSidang(): BelongsTo
    {
        return $this->belongsTo(PengajuanSidangTA::class, 'pengajuan_sidang_ta_id');
    }

    public function dosen(): BelongsTo
    {
        return $this->belongsTo(Dosen::class, 'dosen_id');
    }
}
