<?php

namespace App\Support;

use Illuminate\Http\JsonResponse;
use RuntimeException;

/** Template tidak bisa diubah menjadi PDF. Otomatis menjadi response JSON. */
class KonversiDokumenGagal extends RuntimeException
{
    public function __construct(string $pesan, private int $statusHttp = 422)
    {
        parent::__construct($pesan);
    }

    /** Hanya masalah server (503) yang dicatat di log. */
    public function report(): bool
    {
        return $this->statusHttp < 500;
    }

    public function render(): JsonResponse
    {
        return response()->json(['success' => false, 'message' => $this->getMessage()], $this->statusHttp);
    }
}
