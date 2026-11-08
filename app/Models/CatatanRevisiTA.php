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
    ];

    public function pengajuanSidang(): BelongsTo
    {
        return $this->belongsTo(PengajuanSidangTA::class, 'pengajuan_sidang_ta_id');
    }

    public function dosen(): BelongsTo
    {
        return $this->belongsTo(Dosen::class, 'dosen_id');
    }
}
