<?php

namespace App\Http\Controllers;


use App\Support\AturanBerkas;
use App\Models\PendaftaranKP;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class DokumenKPController extends Controller
{
    /**
     * Jenis dokumen wajib pendaftaran KP. Pendaftaran baru bisa disetujui staff
     * setelah ketiganya diunggah.
     */
    public const JENIS_WAJIB = ['transkrip', 'krs', 'bayar'];

    public function store(
        Request $request,
        PendaftaranKP $pendaftaran
    ): JsonResponse {
        $user = $request->user();

        $mahasiswa = $user->mahasiswa;

        if (!$mahasiswa) {
            return response()->json([
                'success' => false,
                'message' => 'Data mahasiswa tidak ditemukan.',
            ], 404);
        }

        if ($pendaftaran->mahasiswa_id !== $mahasiswa->id) {
            return response()->json([
                'success' => false,
                'message' => 'Kamu tidak memiliki akses ke pendaftaran KP ini.',
            ], 403);
        }

        if ($pendaftaran->status === 'APPROVED') {
            return response()->json([
                'success' => false,
                'message' => 'Pendaftaran KP yang sudah disetujui tidak dapat diubah dokumennya.',
            ], 409);
        }

        $fileRule = $request->input('jenis') === 'bayar'
            ? AturanBerkas::pdfAtauGambar(5120)
            : AturanBerkas::pdf(5120);

        $validated = $request->validate([
            'jenis' => [
                'required',
                'in:' . implode(',', self::JENIS_WAJIB),
            ],

            'file' => $fileRule,
        ]);

        $file = $request->file('file');

        // Cari dokumen dengan jenis yang sama
        $dokumenLama = $pendaftaran->dokumen()
            ->where('jenis', $validated['jenis'])
            ->first();

        // Hapus file lama dari storage jika ada. Dokumen lama bisa masih berada
        // di disk 'public' sampai dipindahkan dengan: php artisan kp:pindahkan-dokumen-privat
        if ($dokumenLama) {
            foreach (['local', 'public'] as $disk) {
                if (Storage::disk($disk)->exists($dokumenLama->path)) {
                    Storage::disk($disk)->delete($dokumenLama->path);
                }
            }

            $dokumenLama->delete();
        }

        // Simpan file baru di disk privat (hanya bisa diunduh lewat endpoint download)
        $path = $file->store(
            'dokumen-kp/pendaftaran/' . $pendaftaran->id,
            'local'
        );

        $dokumen = $pendaftaran->dokumen()->create([
            'jenis' => $validated['jenis'],
            'nama_file' => $file->getClientOriginalName(),
            'path' => $path,
            'ukuran' => $file->getSize(),
            'mime_type' => $file->getMimeType(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Dokumen berhasil diupload.',
            'data' => [
                'id' => $dokumen->id,
                'jenis' => $dokumen->jenis,
                'nama_file' => $dokumen->nama_file,
                'ukuran' => $dokumen->ukuran,
                'mime_type' => $dokumen->mime_type,
            ],
        ], 201);
    }
}