<?php

namespace App\Support;

use Dompdf\Dompdf;
use Dompdf\Options;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\File;

/**
 * Membuat PDF dari view Blade memakai dompdf (paket dompdf/dompdf).
 *
 * Akses berkas dibatasi ke folder project dan pemuatan sumber dari internet dimatikan.
 */
final class PdfRenderer
{
    public static function render(string $view, array $data, string $orientasi = 'portrait'): string
    {
        $cache = storage_path('framework/cache/dompdf');
        File::ensureDirectoryExists($cache);

        $options = new Options();
        $options->set('isRemoteEnabled', false);
        $options->set('defaultFont', 'DejaVu Sans');
        $options->set('fontCache', $cache);
        $options->set('tempDir', $cache);
        $options->setChroot(base_path());

        $dompdf = new Dompdf($options);
        $dompdf->loadHtml(view($view, $data)->render(), 'UTF-8');
        $dompdf->setPaper('A4', $orientasi);
        $dompdf->render();

        return (string) $dompdf->output();
    }

    public static function unduh(string $view, array $data, string $namaFile, string $orientasi = 'portrait'): Response
    {
        $namaFile = preg_replace('/[^A-Za-z0-9._-]+/', '_', $namaFile) ?: 'dokumen.pdf';

        return response(self::render($view, $data, $orientasi), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="' . $namaFile . '"',
        ]);
    }
}
