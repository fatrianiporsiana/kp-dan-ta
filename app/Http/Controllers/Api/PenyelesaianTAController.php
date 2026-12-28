<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PendaftaranTA;
use App\Models\PenyelesaianTA;
use App\Support\AturanBerkas;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * Penyelesaian TA dua tahap:
 * - Tahap 1 (Prasyarat Cetak): naskahFinal, lembarRevisi, kartuBimbingan (+ jurnalRingkas & posterA4 untuk jalur skripsi)
 * - Tahap 2 (Final Perpustakaan): naskahFinal, tandaTerimaPerpus
 */
class PenyelesaianTAController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $mahasiswa = $request->user()->mahasiswa;

        if (!$mahasiswa) {
            return $this->mahasiswaNotFound();
        }

        $pendaftaran = $this->pendaftaranAktif($mahasiswa->id);

        if (!$pendaftaran) {
            return response()->json([
                'success' => true,
                'message' => 'Belum ada pendaftaran TA yang disetujui.',
                'data' => [
                    'stage1' => null,
                    'stage2' => null,
                ],
            ]);
        }

        $rows = PenyelesaianTA::query()
            ->select([
                'id',
                'pendaftaran_ta_id',
                'tahap',
                'status',
                'catatan',
                'submitted_at',
                'created_at',
            ])
            ->with('dokumen:id,documentable_type,documentable_id,jenis,nama_file,ukuran,mime_type')
            ->where('pendaftaran_ta_id', $pendaftaran->id)
            ->get()
            ->keyBy('tahap');

        return response()->json([
            'success' => true,
            'message' => 'Data penyelesaian TA berhasil diambil.',
            'data' => self::formatCompletion($rows->get(1), $rows->get(2)),
        ]);
    }

    public function submitTahap1(Request $request): JsonResponse
    {
        return $this->submit($request, 1);
    }

    public function submitTahap2(Request $request): JsonResponse
    {
        return $this->submit($request, 2);
    }

    public function approve(PenyelesaianTA $penyelesaian): JsonResponse
    {
        if ($penyelesaian->status !== 'PENDING') {
            return response()->json([
                'success' => false,
                'message' => 'Pengajuan penyelesaian ini tidak sedang menunggu verifikasi.',
            ], 409);
        }

        $penyelesaian->update([
            'status' => $penyelesaian->tahap === 1 ? 'APPROVED' : 'COMPLETED',
            'catatan' => null,
        ]);

        return response()->json([
            'success' => true,
            'message' => $penyelesaian->tahap === 1
                ? 'Penyelesaian TA Tahap 1 disetujui.'
                : 'Penyelesaian TA Tahap 2 disetujui. Proses TA selesai.',
            'data' => $penyelesaian->load('dokumen:id,documentable_type,documentable_id,jenis,nama_file,ukuran,mime_type'),
        ]);
    }

    public function reject(Request $request, PenyelesaianTA $penyelesaian): JsonResponse
    {
        if ($penyelesaian->status !== 'PENDING') {
            return response()->json([
                'success' => false,
                'message' => 'Pengajuan penyelesaian ini tidak sedang menunggu verifikasi.',
            ], 409);
        }

        $validated = $request->validate([
            'catatan' => ['required', 'string', 'max:1000'],
        ]);

        $penyelesaian->update([
            'status' => 'REJECTED',
            'catatan' => $validated['catatan'],
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Berkas penyelesaian TA dikembalikan untuk revisi.',
            'data' => $penyelesaian->load('dokumen:id,documentable_type,documentable_id,jenis,nama_file,ukuran,mime_type'),
        ]);
    }

    /**
     * Format data penyelesaian TA untuk endpoint & snapshot mahasiswa.
     *
     * @return array{stage1?: array<string, mixed>, stage2?: array<string, mixed>}
     */
    public static function formatCompletion(?PenyelesaianTA $s1, ?PenyelesaianTA $s2): array
    {
        $mapFiles = static fn (PenyelesaianTA $row) => $row->dokumen
            ->mapWithKeys(fn ($d) => [
                $d->jenis => [
                    'name' => $d->nama_file,
                    'size' => $d->ukuran,
                    'type' => $d->mime_type,
                ],
            ])
            ->all();

        $out = [];

        if ($s1) {
            $out['stage1'] = [
                'files' => $mapFiles($s1),
                'status' => $s1->status === 'COMPLETED' ? 'APPROVED' : $s1->status,
                'note' => $s1->catatan,
                'submittedAt' => ($s1->submitted_at ?? $s1->created_at)?->toIso8601String(),
            ];
        }

        if ($s2) {
            $out['stage2'] = [
                'files' => $mapFiles($s2),
                'status' => $s2->status,
                'note' => $s2->catatan,
                'submittedAt' => ($s2->submitted_at ?? $s2->created_at)?->toIso8601String(),
            ];
        }

        return $out;
    }

    private function submit(Request $request, int $tahap): JsonResponse
    {
        $mahasiswa = $request->user()->mahasiswa;

        if (!$mahasiswa) {
            return $this->mahasiswaNotFound();
        }

        $pendaftaran = $this->pendaftaranAktif($mahasiswa->id);

        if (!$pendaftaran || $pendaftaran->pembimbing->isEmpty()) {
            return response()->json([
                'success' => false,
                'message' => 'Penyelesaian TA hanya bisa diajukan setelah pendaftaran TA disetujui dan dosen pembimbing ditetapkan.',
            ], 409);
        }

        $rows = PenyelesaianTA::query()
            ->select(['id', 'pendaftaran_ta_id', 'tahap', 'status'])
            ->where('pendaftaran_ta_id', $pendaftaran->id)
            ->get()
            ->keyBy('tahap');

        if ($tahap === 2 && !in_array($rows->get(1)?->status, ['APPROVED', 'COMPLETED'], true)) {
            return response()->json([
                'success' => false,
                'message' => 'Tahap 2 baru bisa diajukan setelah Tahap 1 disetujui.',
            ], 409);
        }

        $existing = $rows->get($tahap);

        if ($existing && $existing->status !== 'REJECTED') {
            return response()->json([
                'success' => false,
                'message' => $existing->status === 'PENDING'
                    ? "Tahap {$tahap} sedang menunggu verifikasi Staff."
                    : "Tahap {$tahap} sudah selesai diproses.",
            ], 409);
        }

        $rules = $tahap === 1
            ? $this->stage1Rules($pendaftaran->jalur)
            : $this->stage2Rules();

        $request->validate($rules);

        $direktori = "dokumen-kp/ta/penyelesaian/{$pendaftaran->id}/tahap-{$tahap}";
        $tersimpan = [];

        foreach (array_keys($rules) as $field) {
            $file = $request->file($field);
            if (!$file) {
                continue;
            }

            $tersimpan[] = [
                'jenis' => $field,
                'nama_file' => $file->getClientOriginalName(),
                'path' => $file->store($direktori, 'local'),
                'ukuran' => $file->getSize(),
                'mime_type' => $file->getMimeType(),
            ];
        }

        $berkasLama = $existing ? $existing->dokumen()->get() : collect();

        $penyelesaian = DB::transaction(function () use ($pendaftaran, $tahap, $tersimpan, $berkasLama) {
            $penyelesaian = PenyelesaianTA::updateOrCreate(
                [
                    'pendaftaran_ta_id' => $pendaftaran->id,
                    'tahap' => $tahap,
                ],
                [
                    'status' => 'PENDING',
                    'catatan' => null,
                    'submitted_at' => now(),
                ]
            );

            foreach ($tersimpan as $dokumen) {
                $penyelesaian->dokumen()->create($dokumen);
            }

            foreach ($berkasLama as $lama) {
                $lama->delete();
            }

            return $penyelesaian;
        });

        foreach ($berkasLama as $lama) {
            Storage::disk('local')->delete($lama->path);
        }

        $penyelesaian->load('dokumen:id,documentable_type,documentable_id,jenis,nama_file,ukuran,mime_type');

        return response()->json([
            'success' => true,
            'message' => $tahap === 1
                ? 'Berkas penyelesaian Tahap 1 berhasil dikirim untuk diverifikasi Staff.'
                : 'Berkas penyelesaian Tahap 2 berhasil dikirim.',
            'data' => $penyelesaian,
        ], $existing ? 200 : 201);
    }

    /**
     * @return array<string, list<string>>
     */
    private function stage1Rules(string $jalur): array
    {
        $rules = [
            'naskahFinal' => AturanBerkas::pdf(10240),
            'lembarRevisi' => AturanBerkas::pdfAtauGambar(2048),
            'kartuBimbingan' => AturanBerkas::pdfAtauGambar(2048),
        ];

        if ($jalur === 'skripsi') {
            $rules['jurnalRingkas'] = AturanBerkas::pdf(5120);
            $rules['posterA4'] = AturanBerkas::pdfAtauGambar(5120);
        }

        return $rules;
    }

    /**
     * @return array<string, list<string>>
     */
    private function stage2Rules(): array
    {
        return [
            'naskahFinal' => AturanBerkas::pdf(10240),
            'tandaTerimaPerpus' => AturanBerkas::pdfAtauGambar(2048),
        ];
    }

    private function pendaftaranAktif(int $mahasiswaId): ?PendaftaranTA
    {
        return PendaftaranTA::query()
            ->select(['id', 'mahasiswa_id', 'jalur', 'status'])
            ->with('pembimbing:id,pendaftaran_ta_id,dosen_id')
            ->where('mahasiswa_id', $mahasiswaId)
            ->where('status', 'APPROVED')
            ->latest('id')
            ->first();
    }

    private function mahasiswaNotFound(): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => 'Data mahasiswa tidak ditemukan.',
        ], 404);
    }
}
