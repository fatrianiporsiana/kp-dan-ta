<?php

namespace App\Support;

use App\Models\TemplateDokumen;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Storage;

/**
 * Template tetap pada menu Pengaturan KP/TA.
 *
 *  - otomatis = true : dokumen yang diisi sistem (kartu bimbingan, form permohonan).
 *    Memakai tampilan bawaan sampai staff mengunggah template Word berpenanda ${...}.
 *  - otomatis = false: dokumen yang diunduh mahasiswa (laporan, kuesioner, logbook).
 */
final class TemplateSlot
{
    private const DAFTAR = [
        'laporan-kp' => ['kp', 'Template Laporan KP', false],
        'kuesioner-kp' => ['kp', 'Template Kuesioner KP', false],
        'kartu-bimbingan-kp' => ['kp', 'Kartu Bimbingan KP', true],
        'form-kp' => ['kp', 'Form KP', true],
        'laporan-ta' => ['ta', 'Template Laporan TA', false],
        'kuesioner-ta' => ['ta', 'Template Kuesioner TA', false],
        'logbook-ta' => ['ta', 'Template Logbook TA', false],
        'kartu-bimbingan-ta' => ['ta', 'Kartu Bimbingan TA', true],
        'form-ta-skripsi' => ['ta', 'Form TA Skripsi', true],
        'form-jurnal-mandiri' => ['ta', 'Form Jurnal Mandiri', true],
    ];

    /** Tanpa penanda ini dokumen otomatis akan tercetak tanpa identitas mahasiswa. */
    private const WAJIB = ['nama', 'nim', 'judul'];

    /** @return array{kode: string, modul: string, nama: string, otomatis: bool}|null */
    public static function cari(string $kode, ?string $modul = null): ?array
    {
        $slot = self::DAFTAR[$kode] ?? null;

        if (!$slot || ($modul !== null && $slot[0] !== $modul)) {
            return null;
        }

        return ['kode' => $kode, 'modul' => $slot[0], 'nama' => $slot[1], 'otomatis' => $slot[2]];
    }

    /** @return list<array{kode: string, modul: string, nama: string, otomatis: bool}> */
    public static function modul(string $modul): array
    {
        return array_values(array_filter(array_map(
            fn (string $kode) => self::cari($kode, $modul),
            array_keys(self::DAFTAR)
        )));
    }

    public static function otomatis(string $kode): bool
    {
        return self::cari($kode)['otomatis'] ?? false;
    }

    public static function contoh(string $kode): ?string
    {
        $path = resource_path("templates/{$kode}.docx");

        return is_file($path) ? $path : null;
    }

    /**
     * Masalah penanda pada template dokumen otomatis (kosong = aman).
     *
     * @return list<string>
     */
    public static function periksaPenanda(array $slot, string $isi): array
    {
        $ada = DocxTemplate::penanda($isi);
        $tulis = fn (array $nama) => implode(', ', array_map(fn ($n) => '${' . $n . '}', $nama));
        $masalah = [];

        if ($kurang = array_diff(self::WAJIB, $ada)) {
            $masalah[] = 'Penanda wajib belum ada di template: ' . $tulis($kurang) . '.';
        }

        if ($asing = array_diff($ada, array_keys(DataTemplate::daftar($slot['modul'])))) {
            $masalah[] = 'Penanda tidak dikenal: ' . $tulis($asing) . '.';
        }

        return $masalah;
    }

    /**
     * PDF dari template unggahan staff, atau null jika masih memakai tampilan bawaan.
     *
     * @param  callable(): array<string, mixed>  $data
     */
    public static function cetakKustom(string $kode, callable $data, string $namaFile): ?Response
    {
        $template = TemplateDokumen::where('kode', $kode)->first();

        if (!$template || !Storage::disk('local')->exists($template->path)) {
            return null;
        }

        return self::respons(self::pdf($template, $data()), $namaFile);
    }

    /**
     * Isi template sebagai PDF. Penanda hanya diisi pada berkas .docx.
     *
     * @param  array<string, mixed>  $data
     */
    public static function pdf(TemplateDokumen $template, array $data): string
    {
        return self::ubah((string) Storage::disk('local')->get($template->path), self::ekstensi($template->path), $data);
    }

    /** @param  array<string, mixed>  $data */
    public static function ubah(string $isi, string $ekstensi, array $data): string
    {
        if ($ekstensi === 'pdf') {
            return $isi;
        }

        if ($ekstensi === 'docx' && $data !== []) {
            $isi = DocxTemplate::isi($isi, $data);
        }

        return app(KonverterPdf::class)->kePdf($isi, $ekstensi);
    }

    public static function ekstensi(string $path): string
    {
        return strtolower(pathinfo($path, PATHINFO_EXTENSION));
    }

    public static function respons(string $pdf, string $namaFile): Response
    {
        $namaFile = preg_replace('/[^A-Za-z0-9._-]+/', '_', $namaFile) ?: 'dokumen.pdf';

        return response($pdf, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="' . $namaFile . '"',
        ]);
    }
}
