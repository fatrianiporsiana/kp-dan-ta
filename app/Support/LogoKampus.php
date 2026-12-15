<?php

namespace App\Support;

/**
 * Logo kampus untuk dokumen PDF.
 *  - dataUri()        : lambang Widyatama (logo-widyatama.png)
 *  - dataUriPanjang() : logo panjang "UTama Universitas Widyatama" (logo-widyatama-panjang.png)
 */
final class LogoKampus
{
    public static function dataUri(): ?string
    {
        return self::muat('logo-widyatama.png');
    }

    /** Logo panjang; kembali ke lambang jika berkasnya tidak ada. */
    public static function dataUriPanjang(): ?string
    {
        return self::muat('logo-widyatama-panjang.png') ?? self::dataUri();
    }

    private static function muat(string $nama): ?string
    {
        $path = resource_path('images/' . $nama);

        return is_file($path)
            ? 'data:image/png;base64,' . base64_encode((string) file_get_contents($path))
            : null;
    }
}
