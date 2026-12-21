<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PendaftaranKP;
use App\Support\DaftarKota;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * Saran isian kota (autocomplete) untuk kolom "kota tempat KP".
 *
 * Sumber: daftar awal (DaftarKota) digabung dengan kota yang pernah diisi pada
 * pendaftaran KP. Yang diawali kata kunci tampil lebih dulu.
 */
class KotaController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'q' => ['required', 'string', 'min:1', 'max:100'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:20'],
        ]);

        $kataKunci = trim($validated['q']);
        $batas = (int) ($validated['limit'] ?? 10);
        $like = '%' . addcslashes($kataKunci, '%_\\') . '%';

        $dariDatabase = PendaftaranKP::query()
            ->whereNotNull('kota')
            ->where('kota', 'like', $like)
            ->distinct()
            ->limit(50)
            ->pluck('kota')
            ->all();

        $dariDaftar = array_filter(
            DaftarKota::SEMUA,
            fn (string $kota) => Str::contains(Str::lower($kota), Str::lower($kataKunci))
        );

        $saran = collect([...$dariDaftar, ...$dariDatabase])
            ->map(fn ($kota) => trim((string) $kota))
            ->filter()
            ->unique(fn ($kota) => Str::lower($kota))
            ->sortBy([
                fn ($a, $b) => (int) !Str::startsWith(Str::lower($a), Str::lower($kataKunci))
                    <=> (int) !Str::startsWith(Str::lower($b), Str::lower($kataKunci)),
                fn ($a, $b) => strcasecmp($a, $b),
            ])
            ->take($batas)
            ->values()
            ->all();

        return response()->json([
            'success' => true,
            'message' => 'Saran kota berhasil diambil.',
            'data' => $saran,
        ]);
    }
}
