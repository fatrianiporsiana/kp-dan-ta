<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PenilaianKP extends Model
{
    protected $table = 'penilaian_kps';

    protected $fillable = [
        'pendaftaran_kp_id',
        'skema_penilaian_id',
        'dosen_id',
        'nilai_komponen',
        'nilai_akhir',
        'huruf',
        'status_khusus',
        'catatan',
        'tanggal_penyerahan_laporan',
        'batas_waktu_bimbingan',
        'status',
        'form_nilai_status',
        'signed_by_kaprodi',
        'kaprodi_signed_at',
        'finalized_at',
    ];

    protected function casts(): array
    {
        return [
            'nilai_komponen' => 'array',
            'nilai_akhir' => 'float',
            'tanggal_penyerahan_laporan' => 'date',
            'batas_waktu_bimbingan' => 'date',
            'kaprodi_signed_at' => 'datetime',
            'finalized_at' => 'datetime',
        ];
    }

    public function pendaftaranKP(): BelongsTo
    {
        return $this->belongsTo(PendaftaranKP::class, 'pendaftaran_kp_id');
    }

    public function skema(): BelongsTo
    {
        return $this->belongsTo(SkemaPenilaian::class, 'skema_penilaian_id');
    }

    public function dosen(): BelongsTo
    {
        return $this->belongsTo(Dosen::class, 'dosen_id');
    }
}
