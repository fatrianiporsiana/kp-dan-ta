<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Identitas program studi (dipakai pada dokumen PDF)
    |--------------------------------------------------------------------------
    |
    | nama_kaprodi kosong = diambil dari akun aktif yang ber-role kaprodi.
    |
    */

    'nama' => env('PRODI_NAMA', 'Informatika'),
    'kota' => env('PRODI_KOTA', 'Bandung'),
    'nama_kaprodi' => env('PRODI_NAMA_KAPRODI'),
];
