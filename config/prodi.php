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
    'alamat' => env('PRODI_ALAMAT', 'Graha Widyatama lt 2 Jl. Cikutra 204 Bandung 40125 Indonesia'),
    'telepon' => env('PRODI_TELEPON', '+62 22 7278860'),
    'website' => env('PRODI_WEBSITE', 'http://if.widyatama.ac.id'),
    'nama_kaprodi' => env('PRODI_NAMA_KAPRODI'),
];
