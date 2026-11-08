<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RevisiSidangTA extends Model
{
    protected $table = 'revisi_sidang_tas';

    protected $fillable = [
        'pengajuan_sidang_ta_id',
        'status',
        'catatan',
        'submitted_at',
        'decided_at',
    ];

    protected function casts(): array
    {
        return [
            'submitted_at' => 'datetime',
            'decided_at' => 'datetime',
        ];
    }

    public function pengajuanSidang(): BelongsTo
    {
        return $this->belongsTo(PengajuanSidangTA::class, 'pengajuan_sidang_ta_id');
    }
}
