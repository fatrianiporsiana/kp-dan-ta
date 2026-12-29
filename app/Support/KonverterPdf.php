<?php

namespace App\Support;

use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Symfony\Component\Process\Exception\ProcessTimedOutException;
use Symfony\Component\Process\ExecutableFinder;
use Symfony\Component\Process\Process;

/** Mengubah dokumen Word/Excel menjadi PDF memakai LibreOffice (tanpa tampilan). */
class KonverterPdf
{
    public function tersedia(): bool
    {
        $program = (string) config('dokumen.soffice');

        return is_executable($program) || (new ExecutableFinder())->find($program) !== null;
    }

    /**
     * @param  string  $isi  isi berkas asli
     * @param  string  $ekstensi  doc, docx, xls, atau xlsx
     */
    public function kePdf(string $isi, string $ekstensi): string
    {
        if (!in_array($ekstensi, ['doc', 'docx', 'xls', 'xlsx'], true)) {
            throw new KonversiDokumenGagal('Format file ini tidak bisa diubah menjadi PDF.');
        }

        if (!$this->tersedia()) {
            throw new KonversiDokumenGagal(
                'Pengubah Word ke PDF (LibreOffice) belum terpasang di server. Build ulang container app.',
                503
            );
        }

        // Folder kerja dan profil terpisah agar beberapa konversi bisa berjalan bersamaan.
        $folder = sys_get_temp_dir() . '/konversi-' . Str::uuid();
        File::makeDirectory($folder, 0700, true);

        try {
            File::put("{$folder}/dokumen.{$ekstensi}", $isi);

            $proses = new Process([
                (string) config('dokumen.soffice'),
                "-env:UserInstallation=file://{$folder}/profil",
                '--headless',
                '--norestore',
                '--convert-to', 'pdf',
                '--outdir', $folder,
                "{$folder}/dokumen.{$ekstensi}",
            ], $folder, ['HOME' => $folder]);
            $proses->setTimeout((float) config('dokumen.batas_detik'));
            $proses->run();

            $hasil = "{$folder}/dokumen.pdf";

            if (!is_file($hasil) || filesize($hasil) === 0) {
                Log::warning('Konversi dokumen ke PDF gagal.', ['keluaran' => $proses->getErrorOutput()]);

                throw new KonversiDokumenGagal('File tidak bisa diubah menjadi PDF. Pastikan file tidak rusak atau terkunci password.');
            }

            return (string) file_get_contents($hasil);
        } catch (ProcessTimedOutException) {
            throw new KonversiDokumenGagal('Mengubah file menjadi PDF terlalu lama. Coba lagi atau kecilkan ukuran file.', 503);
        } finally {
            File::deleteDirectory($folder);
        }
    }
}
