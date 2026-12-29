<?php

namespace App\Support;

use DOMDocument;
use DOMElement;
use DOMXPath;
use ZipArchive;

/**
 * Membaca dan mengisi penanda ${nama_data} di dalam berkas Word (.docx).
 *
 * Word sering memecah satu penanda ke beberapa potongan teks, jadi pencarian
 * dilakukan per paragraf. Format teks mengikuti huruf pertama penanda.
 */
final class DocxTemplate
{
    private const NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

    private const POLA = '/\$\{\s*([A-Za-z0-9_]+)\s*\}/';

    private const MAKS_XML = 30 * 1024 * 1024;

    /** @return list<string> penanda yang ada di dokumen */
    public static function penanda(string $isi): array
    {
        $ketemu = [];

        self::proses($isi, function (string $nama) use (&$ketemu) {
            $ketemu[$nama] = true;

            return null;
        });

        return array_keys($ketemu);
    }

    /**
     * Mengisi penanda. Penanda yang tidak ada di $data dibiarkan apa adanya.
     *
     * @param  array<string, mixed>  $data
     */
    public static function isi(string $isi, array $data): string
    {
        return self::proses(
            $isi,
            fn (string $nama) => array_key_exists($nama, $data) ? (string) $data[$nama] : null
        );
    }

    /** @param  callable(string): ?string  $pengganti  null = biarkan */
    private static function proses(string $isi, callable $pengganti): string
    {
        $berkas = tempnam(sys_get_temp_dir(), 'docx');
        file_put_contents($berkas, $isi);
        $zip = new ZipArchive();

        try {
            if ($zip->open($berkas) !== true || $zip->locateName('word/document.xml') === false) {
                throw new KonversiDokumenGagal('File bukan dokumen Word (.docx) yang valid.');
            }

            for ($i = 0; $i < $zip->numFiles; $i++) {
                $info = $zip->statIndex($i);

                if (!preg_match('#^word/(document|header\d*|footer\d*)\.xml$#', $info['name'])) {
                    continue;
                }

                if ($info['size'] > self::MAKS_XML) {
                    throw new KonversiDokumenGagal('Isi dokumen Word terlalu besar.');
                }

                $lama = (string) $zip->getFromIndex($i);
                $baru = self::prosesXml($lama, $pengganti);

                if ($baru !== $lama) {
                    $zip->addFromString($info['name'], $baru);
                }
            }

            $zip->close();

            return (string) file_get_contents($berkas);
        } finally {
            @unlink($berkas);
        }
    }

    private static function prosesXml(string $xml, callable $pengganti): string
    {
        $dom = new DOMDocument();
        $sebelumnya = libxml_use_internal_errors(true);
        $valid = $dom->loadXML($xml, LIBXML_NONET | LIBXML_PARSEHUGE);
        libxml_clear_errors();
        libxml_use_internal_errors($sebelumnya);

        if (!$valid || $dom->doctype !== null) {
            throw new KonversiDokumenGagal('Isi dokumen Word rusak atau tidak dikenal.');
        }

        $xpath = new DOMXPath($dom);
        $xpath->registerNamespace('w', self::NS);
        $berubah = false;

        foreach ($xpath->query('//w:p') as $paragraf) {
            // Teks milik paragraf ini saja, bukan paragraf lain di dalam kotak teks.
            $simpul = [];
            foreach ($xpath->query('.//w:t', $paragraf) as $t) {
                if ($xpath->query('ancestor::w:p[1]', $t)->item(0)?->isSameNode($paragraf)) {
                    $simpul[] = $t;
                }
            }

            $berubah = self::isiParagraf($simpul, $pengganti) || $berubah;
        }

        return $berubah ? (string) $dom->saveXML() : $xml;
    }

    /** @param  list<DOMElement>  $simpul */
    private static function isiParagraf(array $simpul, callable $pengganti): bool
    {
        $teks = array_map(fn (DOMElement $t) => $t->textContent, $simpul);

        if (!preg_match_all(self::POLA, implode('', $teks), $cocok, PREG_OFFSET_CAPTURE)) {
            return false;
        }

        $berubah = false;

        // Dari belakang agar posisi penanda sebelumnya tidak bergeser.
        for ($n = count($cocok[0]) - 1; $n >= 0; $n--) {
            $nilai = $pengganti($cocok[1][$n][0]);

            if ($nilai === null) {
                continue;
            }

            $nilai = trim((string) preg_replace('/[\x00-\x1F\x7F]+/', ' ', $nilai));
            $awal = $cocok[0][$n][1];
            $akhir = $awal + strlen($cocok[0][$n][0]);
            $posisi = 0;
            $sudah = false;

            foreach ($teks as $i => $potongan) {
                $panjang = strlen($potongan);
                $dari = max($awal, $posisi) - $posisi;
                $sampai = min($akhir, $posisi + $panjang) - $posisi;

                if ($dari < $sampai) {
                    $teks[$i] = substr($potongan, 0, $dari) . ($sudah ? '' : $nilai) . substr($potongan, $sampai);
                    $sudah = true;
                }

                $posisi += $panjang;
            }

            $berubah = true;
        }

        if ($berubah) {
            foreach ($simpul as $i => $t) {
                $t->textContent = $teks[$i];
                $t->setAttribute('xml:space', 'preserve');
            }
        }

        return $berubah;
    }
}
