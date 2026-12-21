<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class HasilSidangTA extends Model
{
    public const KEPUTUSAN = [
        'lulus_tanpa_revisi' => 'Lulus tanpa Revisi Skripsi',
        'lulus_dengan_revisi' => 'Lulus dengan Revisi Skripsi',
        'tidak_lulus' => 'Tidak Lulus',
    ];

    protected $table = 'hasil_sidang_tas';

    protected $fillable = [
        'pengajuan_sidang_ta_id',
        'nilai_akhir',
        'huruf',
        'keputusan',
        'batas_revisi',
        'catatan',
        'rekap',
        'ditetapkan_oleh',
        'finalized_at',
    ];

    protected function casts(): array
    {
        return [
            'nilai_akhir' => 'float',
            'batas_revisi' => 'date',
            'rekap' => 'array',
            'finalized_at' => 'datetime',
        ];
    }

    public function pengajuanSidang(): BelongsTo
    {
        return $this->belongsTo(PengajuanSidangTA::class, 'pengajuan_sidang_ta_id');
    }

    public function ketua(): BelongsTo
    {
        return $this->belongsTo(Dosen::class, 'ditetapkan_oleh');
    }
}
