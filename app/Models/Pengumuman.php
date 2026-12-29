<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Pengumuman extends Model
{
    public const MODUL = ['kp', 'ta'];

    protected $table = 'pengumumans';

    protected $fillable = ['modul', 'judul', 'isi', 'is_active', 'created_by'];

    protected $attributes = ['is_active' => true];

    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }
}
