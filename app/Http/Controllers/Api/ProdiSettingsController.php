<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

/**
 * Pengaturan tanda tangan digital Prodi (Kaprodi/Sekprodi).
 * Terpisah dari pengaturan dosen: hanya mengelola TTD Form Nilai KP (tanpa paraf).
 */
class ProdiSettingsController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        return response()->json([
            'success' => true,
            'message' => 'Pengaturan Prodi berhasil diambil.',
            'data' => $this->payload($request->user()),
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'use_signature_form_nilai' => ['sometimes', 'boolean'],
        ]);

        $user = $request->user();
        if (!empty($validated)) {
            $user->update($validated);
        }

        return response()->json([
            'success' => true,
            'message' => 'Pengaturan tanda tangan Prodi berhasil disimpan.',
            'data' => $this->payload($user->fresh()),
        ]);
    }

    public function uploadSignature(Request $request): JsonResponse
    {
        $request->validate([
            'signature' => ['required', 'file', 'mimes:png', 'mimetypes:image/png', 'max:2048'],
        ]);

        $file = $request->file('signature');
        $bytes = (string) file_get_contents($file->getRealPath());

        // Validasi magic header PNG (\x89PNG\r\n\x1a\n)
        if (!str_starts_with($bytes, "\x89PNG\r\n\x1a\n")) {
            return response()->json([
                'success' => false,
                'message' => 'Berkas harus berupa gambar PNG yang valid.',
            ], 422);
        }

        $user = $request->user();
        $oldPath = $user->signature_path;
        if ($oldPath && Storage::disk('local')->exists($oldPath)) {
            Storage::disk('local')->delete($oldPath);
        }

        $path = "signatures/prodi/{$user->id}_" . time() . '.png';
        Storage::disk('local')->put($path, $bytes);

        $user->signature_path = $path;
        $user->save();

        return response()->json([
            'success' => true,
            'message' => 'Tanda tangan PNG berhasil diunggah.',
            'data' => $this->payload($user->fresh()),
        ]);
    }

    public function showSignature(Request $request): Response|JsonResponse
    {
        $path = $request->user()->signature_path;
        if (!$path || !Storage::disk('local')->exists($path)) {
            return response()->json([
                'success' => false,
                'message' => 'Tanda tangan belum diunggah.',
            ], 404);
        }

        return response(Storage::disk('local')->get($path), 200, [
            'Content-Type' => 'image/png',
            'Cache-Control' => 'no-store',
        ]);
    }

    public function deleteSignature(Request $request): JsonResponse
    {
        $user = $request->user();
        $path = $user->signature_path;
        if ($path && Storage::disk('local')->exists($path)) {
            Storage::disk('local')->delete($path);
        }

        $user->signature_path = null;
        $user->save();

        return response()->json([
            'success' => true,
            'message' => 'Tanda tangan berhasil dihapus.',
            'data' => $this->payload($user->fresh()),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function payload(User $user): array
    {
        $hasSignature = (bool) $user->signature_path
            && Storage::disk('local')->exists($user->signature_path);

        $signatureDataUrl = $hasSignature
            ? 'data:image/png;base64,' . base64_encode((string) Storage::disk('local')->get($user->signature_path))
            : null;

        return [
            'has_signature' => $hasSignature,
            'signature_url' => $hasSignature ? '/api/kp/prodi/pengaturan/signature' : null,
            'signature_data_url' => $signatureDataUrl,
            'use_signature_form_nilai' => (bool) $user->use_signature_form_nilai,
        ];
    }
}
