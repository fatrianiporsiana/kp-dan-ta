<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Rentang tanggal kartu bimbingan, satu baris per modul (kp / ta). */
class PeriodeBimbingan extends Model
{
    protected $table = 'periode_bimbingans';

    protected $fillable = ['modul', 'tanggal_mulai', 'tanggal_selesai', 'updated_by'];

    protected function casts(): array
    {
        return [
            'tanggal_mulai' => 'date:Y-m-d',
            'tanggal_selesai' => 'date:Y-m-d',
        ];
    }

    public static function untuk(string $modul): ?self
    {
        return self::where('modul', $modul)->first();
    }

    /** belum_mulai | aktif | berakhir */
    public function status(): string
    {
        $hariIni = now()->toDateString();

        return match (true) {
            $hariIni < $this->tanggal_mulai->toDateString() => 'belum_mulai',
            $hariIni > $this->tanggal_selesai->toDateString() => 'berakhir',
            default => 'aktif',
        };
    }
}
