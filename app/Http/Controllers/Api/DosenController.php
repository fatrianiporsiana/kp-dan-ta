<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Dosen;
use App\Models\PembimbingTA;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

class DosenController extends Controller
{
    /**
     * Daftar dosen beserta status aktif dan jumlah mahasiswa yang sudah dibimbing
     * (KP dan TA), untuk membantu mahasiswa memilih dosen usulan dan
     * kaprodi/sekprodi/staff menetapkan pembimbing.
     *
     * Query opsional:
     *  ?q=<nama atau nomor induk> (dipakai untuk autocomplete nama dosen)
     *  ?status=aktif|nonaktif|semua (default aktif; selain aktif khusus staff/sekprodi/kaprodi)
     */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', 'in:aktif,nonaktif,semua'],
        ]);

        $term = $validated['q'] ?? null;
        $status = $validated['status'] ?? 'aktif';

        if ($status !== 'aktif' && !$request->user()->hasFullAccess()) {
            return response()->json([
                'success' => false,
                'message' => 'Hanya staff, sekprodi, dan kaprodi yang dapat melihat dosen nonaktif.',
            ], 403);
        }

        $dosens = Dosen::query()
            ->whereHas('user', function ($user) use ($term) {
                if ($term !== null && $term !== '') {
                    $like = '%' . addcslashes($term, '%_\\') . '%';

                    $user->where(function ($search) use ($like) {
                        $search->where('name', 'like', $like)
                            ->orWhere('nomor_induk', 'like', $like);
                    });
                }
            })
            ->when($status === 'aktif', fn ($query) => $query->aktif())
            ->when($status === 'nonaktif', fn ($query) => $query->nonaktif())
            ->get();

        return response()->json([
            'success' => true,
            'message' => 'Data dosen berhasil diambil.',
            'data' => $this->bentuk($dosens),
        ]);
    }

    /**
     * Mengubah status aktif dosen. Akun tetap bisa login dan bimbingan atau jadwal
     * menguji yang sudah berjalan tidak berubah.
     * Body: { "is_active": true|false }
     */
    public function updateStatus(Request $request, Dosen $dosen): JsonResponse
    {
        $validated = $request->validate([
            'is_active' => ['required', 'boolean'],
        ]);

        $dosen->update(['is_active' => (bool) $validated['is_active']]);

        return response()->json([
            'success' => true,
            'message' => $dosen->is_active ? 'Dosen diaktifkan.' : 'Dosen dinonaktifkan.',
            'data' => $this->bentuk(collect([$dosen]))->first(),
        ]);
    }

    /**
     * @param Collection<int, Dosen> $dosens
     * @return Collection<int, array<string, mixed>>
     */
    private function bentuk(Collection $dosens): Collection
    {
        $dosens = Dosen::query()
            ->with('user:id,name,nomor_induk,email,is_active')
            ->withCount('pembimbingKps')
            ->findMany($dosens->pluck('id'));

        $jumlahTa = PembimbingTA::query()
            ->whereIn('dosen_id', $dosens->pluck('id'))
            ->selectRaw('dosen_id, COUNT(*) as total')
            ->groupBy('dosen_id')
            ->pluck('total', 'dosen_id');

        return $dosens
            ->sortBy(fn (Dosen $dosen) => mb_strtolower($dosen->user?->name ?? ''))
            ->values()
            ->toBase()
            ->map(fn (Dosen $dosen) => [
                'id' => $dosen->id,
                'nomor_induk' => $dosen->user?->nomor_induk,
                'name' => $dosen->user?->name,
                'email' => $dosen->user?->email,
                // Aktif jika status dosen dan akunnya sama-sama aktif.
                'is_active' => $dosen->is_active && (bool) $dosen->user?->is_active,
                'akun_aktif' => (bool) $dosen->user?->is_active,
                'jumlah_bimbingan_kp' => $dosen->pembimbing_kps_count,
                'jumlah_bimbingan_ta' => (int) ($jumlahTa[$dosen->id] ?? 0),
            ]);
    }
}
