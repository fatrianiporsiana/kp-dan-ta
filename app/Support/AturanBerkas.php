<?php

namespace App\Support;

/**
 * Aturan validasi file upload yang dipakai bersama oleh semua endpoint.
 *
 * Setiap aturan memeriksa ekstensi (`mimes`) dan tipe MIME yang terdeteksi dari
 * isi file (`mimetypes`), selain ukuran maksimal.
 */
final class AturanBerkas
{
    public const MIME_PDF = ['application/pdf'];

    public const MIME_GAMBAR = ['image/jpeg', 'image/png'];

    public const MIME_TEMPLATE = [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ];

    /**
     * @return list<string>
     */
    public static function pdf(int $maksKb = 5120): array
    {
        return [
            'required',
            'file',
            'mimes:pdf',
            'mimetypes:' . implode(',', self::MIME_PDF),
            'max:' . $maksKb,
        ];
    }

    /**
     * @return list<string>
     */
    public static function gambar(int $maksKb = 2048): array
    {
        return [
            'required',
            'file',
            'mimes:jpg,jpeg,png',
            'mimetypes:' . implode(',', self::MIME_GAMBAR),
            'max:' . $maksKb,
        ];
    }

    /**
     * @return list<string>
     */
    public static function pdfAtauGambar(int $maksKb = 5120): array
    {
        return [
            'required',
            'file',
            'mimes:pdf,jpg,jpeg,png',
            'mimetypes:' . implode(',', [...self::MIME_PDF, ...self::MIME_GAMBAR]),
            'max:' . $maksKb,
        ];
    }

    /**
     * Word .docx saja, untuk template yang diisi otomatis oleh sistem. Isi file
     * diperiksa DocxTemplate (sebagian aplikasi membuat .docx yang terdeteksi sebagai zip).
     *
     * @return list<string>
     */
    public static function word(int $maksKb = 10240): array
    {
        return [
            'required',
            'file',
            'extensions:docx',
            'max:' . $maksKb,
        ];
    }

    /**
     * Template dokumen: PDF, Word, atau Excel.
     *
     * @return list<string>
     */
    public static function dokumenTemplate(int $maksKb = 10240): array
    {
        return [
            'required',
            'file',
            'mimes:pdf,doc,docx,xls,xlsx',
            'mimetypes:' . implode(',', self::MIME_TEMPLATE),
            'max:' . $maksKb,
        ];
    }
}
