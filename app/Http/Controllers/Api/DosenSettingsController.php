<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

class DosenSettingsController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        return response()->json([
            'success' => true,
            'message' => 'Pengaturan dosen berhasil diambil.',
            'data' => $this->payload($request->user()),
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'use_signature_form_nilai' => ['sometimes', 'boolean'],
            'auto_paraf_logbook' => ['sometimes', 'boolean'],
        ]);

        $user = $request->user();
        $user->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Pengaturan tanda tangan dosen berhasil disimpan.',
            'data' => $this->payload($user->fresh()),
        ]);
    }

    public function uploadSignature(Request $request): JsonResponse
    {
        return $this->uploadImageAsset(
            $request,
            'signature',
            'signature_path',
            'signatures/dosen',
            'Tanda tangan PNG berhasil diunggah.'
        );
    }

    public function showSignature(Request $request): Response|JsonResponse
    {
        return $this->showImageAsset($request->user()->signature_path, 'Tanda tangan belum diunggah.');
    }

    public function deleteSignature(Request $request): JsonResponse
    {
        return $this->deleteImageAsset($request->user(), 'signature_path', 'Tanda tangan berhasil dihapus.');
    }

    public function uploadParaf(Request $request): JsonResponse
    {
        return $this->uploadImageAsset(
            $request,
            'paraf',
            'paraf_path',
            'paraf/dosen',
            'Paraf PNG berhasil diunggah.'
        );
    }

    public function showParaf(Request $request): Response|JsonResponse
    {
        return $this->showImageAsset($request->user()->paraf_path, 'Paraf belum diunggah.');
    }

    public function deleteParaf(Request $request): JsonResponse
    {
        return $this->deleteImageAsset($request->user(), 'paraf_path', 'Paraf berhasil dihapus.');
    }

    private function uploadImageAsset(
        Request $request,
        string $inputName,
        string $column,
        string $directory,
        string $successMessage
    ): JsonResponse {
        $request->validate([
            $inputName => ['required', 'file', 'mimes:png', 'mimetypes:image/png', 'max:2048'],
        ]);

        $file = $request->file($inputName);
        $bytes = (string) file_get_contents($file->getRealPath());

        // Validasi magic header PNG (\x89PNG\r\n\x1a\n)
        if (!str_starts_with($bytes, "\x89PNG\r\n\x1a\n")) {
            return response()->json([
                'success' => false,
                'message' => 'Berkas harus berupa gambar PNG yang valid.',
            ], 422);
        }

        $user = $request->user();
        $oldPath = $user->{$column};
        if ($oldPath && Storage::disk('local')->exists($oldPath)) {
            Storage::disk('local')->delete($oldPath);
        }

        $path = "{$directory}/{$user->id}_" . time() . '.png';
        Storage::disk('local')->put($path, $bytes);

        $user->{$column} = $path;
        $user->save();

        return response()->json([
            'success' => true,
            'message' => $successMessage,
            'data' => $this->payload($user->fresh()),
        ]);
    }

    private function showImageAsset(?string $path, string $notFoundMessage): Response|JsonResponse
    {
        if (!$path || !Storage::disk('local')->exists($path)) {
            return response()->json([
                'success' => false,
                'message' => $notFoundMessage,
            ], 404);
        }

        return response(Storage::disk('local')->get($path), 200, [
            'Content-Type' => 'image/png',
            'Cache-Control' => 'no-store',
        ]);
    }

    private function deleteImageAsset(User $user, string $column, string $successMessage): JsonResponse
    {
        $path = $user->{$column};
        if ($path && Storage::disk('local')->exists($path)) {
            Storage::disk('local')->delete($path);
        }

        $user->{$column} = null;
        $user->save();

        return response()->json([
            'success' => true,
            'message' => $successMessage,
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
        $hasParaf = (bool) $user->paraf_path
            && Storage::disk('local')->exists($user->paraf_path);

        $signatureDataUrl = $hasSignature
            ? 'data:image/png;base64,' . base64_encode((string) Storage::disk('local')->get($user->signature_path))
            : null;
        $parafDataUrl = $hasParaf
            ? 'data:image/png;base64,' . base64_encode((string) Storage::disk('local')->get($user->paraf_path))
            : null;

        return [
            'has_signature' => $hasSignature,
            'signature_url' => $hasSignature ? '/api/dosen/pengaturan/signature' : null,
            'signature_data_url' => $signatureDataUrl,
            'has_paraf' => $hasParaf,
            'paraf_url' => $hasParaf ? '/api/dosen/pengaturan/paraf' : null,
            'paraf_data_url' => $parafDataUrl,
            'use_signature_form_nilai' => (bool) $user->use_signature_form_nilai,
            'auto_paraf_logbook' => (bool) $user->auto_paraf_logbook,
        ];
    }
}
