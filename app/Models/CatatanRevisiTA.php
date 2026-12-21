<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CatatanRevisiTA extends Model
{
    public const PERAN_PEMBIMBING_UTAMA = 'pembimbing_utama';

    public const PERAN_PEMBIMBING_CO = 'pembimbing_co';

    public const PERAN_PENGUJI = 'penguji';

    protected $table = 'catatan_revisi_tas';

    protected $fillable = [
        'pengajuan_sidang_ta_id',
        'dosen_id',
        'peran',
        'catatan',
        'per_bab',
    ];

    /** Bagian rekap perbaikan sidang, sesuai lembar BAP. */
    public const BAB = [
        'umum' => 'Umum',
        'bab_1' => 'Bab I',
        'bab_2' => 'Bab II',
        'bab_3' => 'Bab III',
        'bab_4' => 'Bab IV',
        'bab_5' => 'Bab V',
        'bab_6' => 'Bab VI',
    ];

    protected function casts(): array
    {
        return [
            'per_bab' => 'array',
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
