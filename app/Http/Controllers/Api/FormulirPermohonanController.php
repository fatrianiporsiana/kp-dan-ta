<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PendaftaranKP;
use App\Models\PendaftaranTA;
use App\Support\DataTemplate;
use App\Support\FormulirPermohonan;
use App\Support\PdfRenderer;
use App\Support\TemplateSlot;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * PDF formulir permohonan (Form KP, Form TA Skripsi, Form Jurnal Mandiri) yang terisi
 * otomatis dari data pendaftaran. Tersedia setelah pendaftaran dikirim (bukan DRAFT).
 */
class FormulirPermohonanController extends Controller
{
    /** Mahasiswa: Form KP dari pendaftaran KP terbaru yang sudah dikirim. */
    public function kpMahasiswa(Request $request): Response|JsonResponse
    {
        $mahasiswa = $request->user()->mahasiswa;

        if (!$mahasiswa) {
            return $this->gagal('Data mahasiswa tidak ditemukan.', 404);
        }

        $kp = PendaftaranKP::where('mahasiswa_id', $mahasiswa->id)
            ->where('status', '!=', 'DRAFT')
            ->latest('id')
            ->first();

        return $kp ? $this->unduh(FormulirPermohonan::kp($kp), fn () => DataTemplate::kp($kp)) : $this->gagal('Belum ada pendaftaran KP yang dikirim.', 409);
    }

    /** Staff, sekprodi, kaprodi. */
    public function kpStaff(PendaftaranKP $pendaftaran): Response|JsonResponse
    {
        if ($pendaftaran->status === 'DRAFT') {
            return $this->gagal('Pendaftaran KP ini belum dikirim oleh mahasiswa.', 404);
        }

        return $this->unduh(FormulirPermohonan::kp($pendaftaran), fn () => DataTemplate::kp($pendaftaran));
    }

    /** Mahasiswa: Form TA Skripsi atau Form Jurnal Mandiri (sesuai jalur) dari pendaftaran TA terbaru. */
    public function taMahasiswa(Request $request): Response|JsonResponse
    {
        $mahasiswa = $request->user()->mahasiswa;

        if (!$mahasiswa) {
            return $this->gagal('Data mahasiswa tidak ditemukan.', 404);
        }

        $ta = PendaftaranTA::where('mahasiswa_id', $mahasiswa->id)
            ->where('status', '!=', 'DRAFT')
            ->latest('id')
            ->first();

        return $ta ? $this->unduh(FormulirPermohonan::ta($ta), fn () => DataTemplate::ta($ta)) : $this->gagal('Belum ada pendaftaran TA yang dikirim.', 409);
    }

    /** Staff, sekprodi, kaprodi. */
    public function taStaff(PendaftaranTA $pendaftaran): Response|JsonResponse
    {
        if ($pendaftaran->status === 'DRAFT') {
            return $this->gagal('Pendaftaran TA ini belum dikirim oleh mahasiswa.', 404);
        }

        return $this->unduh(FormulirPermohonan::ta($pendaftaran), fn () => DataTemplate::ta($pendaftaran));
    }

    /**
     * @param  array{view: string, data: array<string, mixed>, kode: string, nama_file: string}  $formulir
     * @param  callable(): array<string, mixed>  $dataTemplate  dipakai jika staff mengunggah template sendiri
     */
    private function unduh(array $formulir, callable $dataTemplate): Response
    {
        return TemplateSlot::cetakKustom($formulir['kode'], $dataTemplate, $formulir['nama_file'])
            ?? PdfRenderer::unduh($formulir['view'], $formulir['data'], $formulir['nama_file']);
    }

    private function gagal(string $pesan, int $status): JsonResponse
    {
        return response()->json(['success' => false, 'message' => $pesan], $status);
    }
}
