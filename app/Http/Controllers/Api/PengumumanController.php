<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Pengumuman;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Pengumuman KP dan TA. Dikelola staff/sekprodi/kaprodi; pengguna lain hanya
 * melihat pengumuman yang aktif.
 */
class PengumumanController extends Controller
{
    /** Query opsional: ?modul=kp|ta, ?is_active=1|0 (khusus staff/sekprodi/kaprodi) */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'modul' => ['nullable', Rule::in(Pengumuman::MODUL)],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $query = Pengumuman::query()->latest()->latest('id');

        if (!empty($validated['modul'])) {
            $query->where('modul', $validated['modul']);
        }

        if (!$request->user()->hasFullAccess()) {
            $query->where('is_active', true);
        } elseif (isset($validated['is_active'])) {
            $query->where('is_active', $request->boolean('is_active'));
        }

        return $this->ok('Data pengumuman berhasil diambil.', $query->get()->map(fn ($p) => $this->bentuk($p)));
    }

    public function show(Request $request, Pengumuman $pengumuman): JsonResponse
    {
        if (!$pengumuman->is_active && !$request->user()->hasFullAccess()) {
            return response()->json(['success' => false, 'message' => 'Pengumuman tidak ditemukan.'], 404);
        }

        return $this->ok('Pengumuman berhasil diambil.', $this->bentuk($pengumuman));
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'modul' => ['required', Rule::in(Pengumuman::MODUL)],
            'judul' => ['required', 'string', 'max:255'],
            'isi' => ['required', 'string', 'max:10000'],
            'is_active' => ['sometimes', 'required', 'boolean'],
        ]);

        $pengumuman = Pengumuman::create($validated + ['created_by' => $request->user()->id]);

        return $this->ok('Pengumuman berhasil dibuat.', $this->bentuk($pengumuman), 201);
    }

    public function update(Request $request, Pengumuman $pengumuman): JsonResponse
    {
        $pengumuman->update($request->validate([
            'judul' => ['sometimes', 'required', 'string', 'max:255'],
            'isi' => ['sometimes', 'required', 'string', 'max:10000'],
            'is_active' => ['sometimes', 'required', 'boolean'],
        ]));

        return $this->ok('Pengumuman berhasil diperbarui.', $this->bentuk($pengumuman));
    }

    public function destroy(Pengumuman $pengumuman): JsonResponse
    {
        $pengumuman->delete();

        return $this->ok('Pengumuman berhasil dihapus.', null);
    }

    private function bentuk(Pengumuman $p): array
    {
        return $p->only(['id', 'modul', 'judul', 'isi', 'is_active', 'created_at', 'updated_at']);
    }

    private function ok(string $pesan, mixed $data, int $status = 200): JsonResponse
    {
        return response()->json(['success' => true, 'message' => $pesan, 'data' => $data], $status);
    }
}
