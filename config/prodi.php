<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Identitas program studi (dipakai pada dokumen PDF)
    |--------------------------------------------------------------------------
    |
    | nama          : dipakai di formulir nilai ("Ka. Prodi. Informatika").
    | nama_lengkap  : dipakai di kartu bimbingan ("Program Studi Teknik Informatika S1").
    | nama_kaprodi  : kosong = diambil dari akun aktif yang ber-role kaprodi.
    |
    */

    'universitas' => env('PRODI_UNIVERSITAS', 'Universitas Widyatama'),
    'nama' => env('PRODI_NAMA', 'Informatika'),
    'nama_lengkap' => env('PRODI_NAMA_LENGKAP', 'Teknik Informatika'),
    'jenjang' => env('PRODI_JENJANG', 'S1'),
    'kota' => env('PRODI_KOTA', 'Bandung'),
    'nama_kaprodi' => env('PRODI_NAMA_KAPRODI'),
];
