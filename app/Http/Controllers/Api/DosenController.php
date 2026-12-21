<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Dosen;
use App\Models\PembimbingTA;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DosenController extends Controller
{
    /**
     * Daftar dosen aktif beserta jumlah mahasiswa yang sudah dibimbing (KP dan TA),
     * untuk membantu mahasiswa memilih dosen usulan dan kaprodi/sekprodi/staff
     * menetapkan pembimbing.
     *
     * Query opsional: ?q=<nama atau nomor induk> (dipakai untuk autocomplete nama dosen)
     */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
        ]);

        $term = $validated['q'] ?? null;

        $dosens = Dosen::query()
            ->with('user:id,name,nomor_induk,email')
            ->withCount('pembimbingKps')
            ->whereHas('user', function ($user) use ($term) {
                $user->where('is_active', true);

                if ($term !== null && $term !== '') {
                    $like = '%' . addcslashes($term, '%_\\') . '%';

                    $user->where(function ($search) use ($like) {
                        $search->where('name', 'like', $like)
                            ->orWhere('nomor_induk', 'like', $like);
                    });
                }
            })
            ->get();

        $jumlahTa = PembimbingTA::query()
            ->whereIn('dosen_id', $dosens->pluck('id'))
            ->selectRaw('dosen_id, COUNT(*) as total')
            ->groupBy('dosen_id')
            ->pluck('total', 'dosen_id');

        $data = $dosens
            ->sortBy(fn (Dosen $dosen) => mb_strtolower($dosen->user->name))
            ->values()
            ->map(fn (Dosen $dosen) => [
                'id' => $dosen->id,
                'nomor_induk' => $dosen->user->nomor_induk,
                'name' => $dosen->user->name,
                'email' => $dosen->user->email,
                'jumlah_bimbingan_kp' => $dosen->pembimbing_kps_count,
                'jumlah_bimbingan_ta' => (int) ($jumlahTa[$dosen->id] ?? 0),
            ]);

        return response()->json([
            'success' => true,
            'message' => 'Data dosen berhasil diambil.',
            'data' => $data,
        ]);
    }
}
