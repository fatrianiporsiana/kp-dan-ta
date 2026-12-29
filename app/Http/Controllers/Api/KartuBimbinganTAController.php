<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PendaftaranTA;
use App\Support\DataTemplate;
use App\Support\LogoKampus;
use App\Support\PdfRenderer;
use App\Support\TemplateSlot;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Kartu bimbingan TA (PDF) untuk staff, sekprodi, dan kaprodi. */
class KartuBimbinganTAController extends Controller
{
    /** Query opsional: ?batas_waktu=Y-m-d (menggantikan periode yang diatur staff). */
    public function __invoke(Request $request, PendaftaranTA $pendaftaran): Response|JsonResponse
    {
        $batas = $request->validate(['batas_waktu' => ['nullable', 'date_format:Y-m-d']])['batas_waktu'] ?? null;

        if ($pendaftaran->status !== 'APPROVED') {
            return response()->json([
                'success' => false,
                'message' => 'Kartu bimbingan hanya untuk pendaftaran TA yang sudah disetujui.',
            ], 409);
        }

        $pendaftaran->load(['mahasiswa.user', 'pembimbing.dosen.user']);
        $mahasiswa = $pendaftaran->mahasiswa?->user;
        $dosen = fn (string $peran) => $pendaftaran->pembimbing->firstWhere('peran', $peran)?->dosen?->user;
        $namaFile = 'Kartu_Bimbingan_TA_' . ($mahasiswa?->nomor_induk ?? $pendaftaran->id) . '.pdf';

        return TemplateSlot::cetakKustom('kartu-bimbingan-ta', fn () => DataTemplate::ta($pendaftaran, $batas), $namaFile)
            ?? PdfRenderer::unduh('pdf.kartu-bimbingan-kp', [
                'singkatan' => 'TA',
                'kegiatan' => 'TUGAS AKHIR',
                'judul' => $pendaftaran->judul_ta,
                'universitas' => config('prodi.universitas'),
                'logo' => LogoKampus::dataUri(),
                'prodiLengkap' => trim(config('prodi.nama_lengkap') . ' ' . config('prodi.jenjang')),
                'prodi' => config('prodi.nama_lengkap'),
                'kota' => config('prodi.kota'),
                'mahasiswa' => $mahasiswa,
                'pendaftaran' => $pendaftaran,
                'pembimbing' => $dosen('utama'),
                'coPembimbing' => $dosen('co'),
                'batasWaktu' => DataTemplate::batasWaktu('ta', $batas),
                'jumlahBaris' => 15,
            ], $namaFile);
    }
}
