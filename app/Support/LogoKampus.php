<?php

namespace App\Support;

/**
 * Logo kampus untuk dokumen PDF.
 */
final class LogoKampus
{
    public static function dataUri(): ?string
    {
        $path = resource_path('images/logo-widyatama.png');

        return is_file($path)
            ? 'data:image/png;base64,' . base64_encode((string) file_get_contents($path))
            : null;
    }
}
