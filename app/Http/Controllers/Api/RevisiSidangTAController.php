<?php

namespace App\Http\Controllers\Api;

use App\Support\AturanBerkas;
use App\Http\Controllers\Controller;
use App\Models\CatatanRevisiTA;
use App\Models\PengajuanSidangTA;
use App\Models\RevisiSidangTA;
use App\Support\RevisiSidangPresenter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

/**
 * Revisi pasca sidang TA.
 *
 * - Batas revisi: 14 hari sejak tanggal sidang (hanya ditandai terlambat, tidak diblokir).
 * - Dosen pembimbing (utama dan co) dan penguji masing-masing menulis satu catatan revisi,
 *   baru bisa diisi pada atau setelah tanggal sidang.
 * - Mahasiswa mengunggah naskah revisi (PDF) setelah tanggal sidang.
 * - Pembimbing utama menyetujui atau menolak naskah revisi.
 * - Staff hanya melihat.
 *
 * Status naskah: BELUM (belum ada unggahan) -> PENDING -> APPROVED / REJECTED.
 */
class RevisiSidangTAController extends Controller
{
    private const RELASI = [
        'pendaftaranTA.mahasiswa.user',
        'pendaftaranTA.pembimbing.dosen.user',
        'jadwal.penguji.dosen.user',
        'revisi',
        'catatanRevisi.dosen.user',
        'dokumen',
        'hasilSidang',
    ];

    /*
     * =========================================================
     * MAHASISWA
     * =========================================================
     */

    /**
     * Informasi revisi pasca sidang milik mahasiswa yang sedang login.
     */
    public function show(Request $request): JsonResponse
    {
        $sidang = $this->sidangMahasiswa($request);

        if ($sidang === false) {
            return $this->mahasiswaNotFound();
        }

        if (!$sidang) {
            return response()->json([
                'success' => true,
                'message' => 'Belum ada sidang yang dijadwalkan.',
                'data' => null,
            ]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Data revisi pasca sidang berhasil diambil.',
            'data' => RevisiSidangPresenter::data($sidang),
        ]);
    }

    /**
     * Unggah (atau ganti) naskah revisi. Boleh selama belum disetujui.
     */
    public function uploadNaskah(Request $request): JsonResponse
    {
        $sidang = $this->sidangMahasiswa($request);

        if ($sidang === false) {
            return $this->mahasiswaNotFound();
        }

        if (!$sidang) {
            return response()->json([
                'success' => false,
                'message' => 'Belum ada sidang yang dijadwalkan.',
            ], 409);
        }

        if ($sidang->jadwal->tanggal->copy()->startOfDay()->greaterThan(now()->startOfDay())) {
            return $this->sidangBelumDimulai('Naskah revisi baru dapat diunggah pada atau setelah tanggal sidang.');
        }

        if ($sidang->revisi?->status === 'APPROVED') {
            return response()->json([
                'success' => false,
                'message' => 'Revisi sudah disetujui, naskah tidak dapat diganti.',
            ], 409);
        }

        $request->validate([
            'file' => AturanBerkas::pdf(10240),
        ]);

        $file = $request->file('file');
        $lama = $sidang->dokumen->where('jenis', 'naskah_revisi');

        $path = $file->store('dokumen-kp/ta/revisi/' . $sidang->id, 'local');

        $sidang->dokumen()->create([
            'jenis' => 'naskah_revisi',
            'nama_file' => $file->getClientOriginalName(),
            'path' => $path,
            'ukuran' => $file->getSize(),
            'mime_type' => $file->getMimeType(),
        ]);

        foreach ($lama as $item) {
            Storage::disk('local')->delete($item->path);
            $item->delete();
        }

        $revisi = RevisiSidangTA::updateOrCreate(
            ['pengajuan_sidang_ta_id' => $sidang->id],
            [
                'status' => 'PENDING',
                'catatan' => null,
                'submitted_at' => now(),
                'decided_at' => null,
            ]
        );

        return response()->json([
            'success' => true,
            'message' => 'Naskah revisi berhasil diunggah. Menunggu persetujuan pembimbing utama.',
            'data' => $this->detail($sidang),
        ], $revisi->wasRecentlyCreated ? 201 : 200);
    }

    /*
     * =========================================================
     * DOSEN (pembimbing utama, co, dan penguji)
     * =========================================================
     */

    /**
     * Daftar sidang yang melibatkan dosen ini (sebagai pembimbing atau penguji).
     * Query opsional: ?status=BELUM|PENDING|APPROVED|REJECTED
     */
    public function indexForDosen(Request $request): JsonResponse
    {
        $dosen = $request->user()->dosen;

        if (!$dosen) {
            return $this->dosenNotFound();
        }

        $validated = $request->validate([
            'status' => ['nullable', 'in:BELUM,PENDING,APPROVED,REJECTED'],
        ]);

        $query = PengajuanSidangTA::with(self::RELASI)
            ->whereHas('jadwal')
            ->where(function ($terlibat) use ($dosen) {
                $terlibat
                    ->whereHas('pendaftaranTA.pembimbing', function ($pembimbing) use ($dosen) {
                        $pembimbing->where('dosen_id', $dosen->id);
                    })
                    ->orWhereHas('jadwal.penguji', function ($penguji) use ($dosen) {
                        $penguji->where('dosen_id', $dosen->id);
                    });
            })
            ->latest('id');

        $this->terapkanFilterStatus($query, $validated['status'] ?? null);

        $data = $query->get()
            ->map(function (PengajuanSidangTA $sidang) use ($dosen) {
                $row = RevisiSidangPresenter::data($sidang);
                $row['peran_saya'] = $this->peranDosen($sidang, $dosen->id);

                return $row;
            })
            ->values()
            ->all();

        return response()->json([
            'success' => true,
            'message' => 'Data revisi pasca sidang berhasil diambil.',
            'data' => $data,
        ]);
    }

    public function showForDosen(Request $request, PengajuanSidangTA $sidang): JsonResponse
    {
        [$dosen, $peran, $denied] = $this->periksaKeterlibatan($request, $sidang);

        if ($denied) {
            return $denied;
        }

        return response()->json([
            'success' => true,
            'message' => 'Data revisi pasca sidang berhasil diambil.',
            'data' => $this->detailDosen($sidang, $dosen->id, $peran),
        ]);
    }

    /**
     * Menulis atau memperbarui catatan revisi milik dosen yang sedang login.
     */
    public function simpanCatatan(Request $request, PengajuanSidangTA $sidang): JsonResponse
    {
        [$dosen, $peran, $denied] = $this->periksaKeterlibatan($request, $sidang);

        if ($denied) {
            return $denied;
        }

        if ($sidang->jadwal->tanggal->copy()->startOfDay()->greaterThan(now()->startOfDay())) {
            return $this->sidangBelumDimulai('Catatan revisi baru dapat diisi pada atau setelah tanggal sidang.');
        }

        if ($sidang->revisi?->status === 'APPROVED') {
            return response()->json([
                'success' => false,
                'message' => 'Revisi sudah disetujui, catatan tidak dapat diubah.',
            ], 409);
        }

        // catatan (teks bebas) dan/atau bab: {"umum": "...", "bab_1": "...", ..., "bab_6": "..."}
        $validated = $request->validate([
            'catatan' => ['required_without:bab', 'nullable', 'string', 'max:5000'],
            'bab' => ['required_without:catatan', 'nullable', 'array'],
            'bab.*' => ['nullable', 'string', 'max:2000'],
        ]);

        $babMasuk = (array) ($validated['bab'] ?? []);
        $asing = array_diff(array_keys($babMasuk), array_keys(CatatanRevisiTA::BAB));

        if ($asing !== []) {
            return response()->json([
                'success' => false,
                'message' => 'Bagian tidak dikenal: ' . implode(', ', $asing) . '. Gunakan: ' . implode(', ', array_keys(CatatanRevisiTA::BAB)) . '.',
                'errors' => ['bab' => ['Bagian tidak dikenal.']],
            ], 422);
        }

        $perBab = collect($babMasuk)
            ->map(fn ($teks) => trim((string) $teks))
            ->filter(fn ($teks) => $teks !== '')
            ->all();

        if (($validated['catatan'] ?? null) === null && $perBab === []) {
            return response()->json([
                'success' => false,
                'message' => 'Isi catatan atau minimal satu bagian perbaikan.',
                'errors' => ['catatan' => ['Isi catatan atau minimal satu bagian perbaikan.']],
            ], 422);
        }

        CatatanRevisiTA::updateOrCreate(
            [
                'pengajuan_sidang_ta_id' => $sidang->id,
                'dosen_id' => $dosen->id,
            ],
            [
                'peran' => $peran,
                'catatan' => $validated['catatan'] ?? null,
                'per_bab' => $perBab ?: null,
            ]
        );

        return response()->json([
            'success' => true,
            'message' => 'Catatan revisi berhasil disimpan.',
            'data' => $this->detailDosen($sidang, $dosen->id, $peran),
        ]);
    }

    /**
     * Pembimbing utama menyetujui naskah revisi.
     */
    public function approve(Request $request, PengajuanSidangTA $sidang): JsonResponse
    {
        [$dosen, $peran, $denied] = $this->periksaPembimbingUtamaDanNaskah($request, $sidang);

        if ($denied) {
            return $denied;
        }

        $sidang->revisi->update([
            'status' => 'APPROVED',
            'catatan' => null,
            'decided_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Naskah revisi disetujui.',
            'data' => $this->detailDosen($sidang, $dosen->id, $peran),
        ]);
    }

    /**
     * Pembimbing utama menolak naskah revisi (mahasiswa mengunggah ulang).
     */
    public function reject(Request $request, PengajuanSidangTA $sidang): JsonResponse
    {
        [$dosen, $peran, $denied] = $this->periksaPembimbingUtamaDanNaskah($request, $sidang);

        if ($denied) {
            return $denied;
        }

        $validated = $request->validate([
            'catatan' => ['required', 'string', 'max:1000'],
        ]);

        $sidang->revisi->update([
            'status' => 'REJECTED',
            'catatan' => $validated['catatan'],
            'decided_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Naskah revisi dikembalikan kepada mahasiswa.',
            'data' => $this->detailDosen($sidang, $dosen->id, $peran),
        ]);
    }

    /*
     * =========================================================
     * STAFF / SEKPRODI / KAPRODI (hanya melihat)
     * =========================================================
     */

    /**
     * Query opsional: ?status=BELUM|PENDING|APPROVED|REJECTED
     */
    public function indexForStaff(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['nullable', 'in:BELUM,PENDING,APPROVED,REJECTED'],
        ]);

        $query = PengajuanSidangTA::with(self::RELASI)
            ->whereHas('jadwal')
            ->latest('id');

        $this->terapkanFilterStatus($query, $validated['status'] ?? null);

        return response()->json([
            'success' => true,
            'message' => 'Data revisi pasca sidang berhasil diambil.',
            'data' => $query->get()
                ->map(fn (PengajuanSidangTA $sidang) => RevisiSidangPresenter::data($sidang))
                ->values()
                ->all(),
        ]);
    }

    public function showForStaff(PengajuanSidangTA $sidang): JsonResponse
    {
        if (!$sidang->jadwal()->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'Pengajuan sidang ini belum memiliki jadwal.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'message' => 'Data revisi pasca sidang berhasil diambil.',
            'data' => $this->detail($sidang),
        ]);
    }

    /*
     * =========================================================
     * HELPER
     * =========================================================
     */

    /**
     * Sidang terbaru milik mahasiswa yang sudah punya jadwal.
     * Mengembalikan null jika belum ada, atau false jika data mahasiswa tidak ada.
     */
    private function sidangMahasiswa(Request $request): PengajuanSidangTA|false|null
    {
        $mahasiswa = $request->user()->mahasiswa;

        if (!$mahasiswa) {
            return false;
        }

        return PengajuanSidangTA::with(self::RELASI)
            ->whereHas('pendaftaranTA', function ($query) use ($mahasiswa) {
                $query->where('mahasiswa_id', $mahasiswa->id);
            })
            ->whereHas('jadwal')
            ->latest('id')
            ->first();
    }

    private function terapkanFilterStatus($query, ?string $status): void
    {
        if ($status === null) {
            return;
        }

        if ($status === 'BELUM') {
            $query->whereDoesntHave('revisi');

            return;
        }

        $query->whereHas('revisi', function ($revisi) use ($status) {
            $revisi->where('status', $status);
        });
    }

    /**
     * Peran dosen pada sidang ini: pembimbing_utama, pembimbing_co, penguji, atau null.
     * Relasi pendaftaranTA.pembimbing dan jadwal.penguji harus sudah dimuat.
     */
    private function peranDosen(PengajuanSidangTA $sidang, int $dosenId): ?string
    {
        $pembimbing = $sidang->pendaftaranTA->pembimbing->firstWhere('dosen_id', $dosenId);

        if ($pembimbing) {
            return $pembimbing->peran === 'utama'
                ? CatatanRevisiTA::PERAN_PEMBIMBING_UTAMA
                : CatatanRevisiTA::PERAN_PEMBIMBING_CO;
        }

        if ($sidang->jadwal?->penguji->contains('dosen_id', $dosenId)) {
            return CatatanRevisiTA::PERAN_PENGUJI;
        }

        return null;
    }

    /**
     * Pastikan dosen terlibat pada sidang yang sudah berjadwal.
     *
     * @return array{0: \App\Models\Dosen|null, 1: string|null, 2: JsonResponse|null}
     */
    private function periksaKeterlibatan(Request $request, PengajuanSidangTA $sidang): array
    {
        $dosen = $request->user()->dosen;

        if (!$dosen) {
            return [null, null, $this->dosenNotFound()];
        }

        $sidang->load(self::RELASI);

        $peran = $this->peranDosen($sidang, $dosen->id);

        if (!$peran) {
            return [$dosen, null, response()->json([
                'success' => false,
                'message' => 'Kamu tidak terlibat pada sidang ini.',
            ], 403)];
        }

        if (!$sidang->jadwal) {
            return [$dosen, $peran, response()->json([
                'success' => false,
                'message' => 'Pengajuan sidang ini belum memiliki jadwal.',
            ], 409)];
        }

        return [$dosen, $peran, null];
    }

    /**
     * @return array{0: \App\Models\Dosen|null, 1: string|null, 2: JsonResponse|null}
     */
    private function periksaPembimbingUtamaDanNaskah(Request $request, PengajuanSidangTA $sidang): array
    {
        [$dosen, $peran, $denied] = $this->periksaKeterlibatan($request, $sidang);

        if ($denied) {
            return [$dosen, $peran, $denied];
        }

        if ($peran !== CatatanRevisiTA::PERAN_PEMBIMBING_UTAMA) {
            return [$dosen, $peran, response()->json([
                'success' => false,
                'message' => 'Hanya pembimbing utama yang dapat menyetujui atau menolak naskah revisi.',
            ], 403)];
        }

        if ($sidang->revisi?->status !== 'PENDING') {
            return [$dosen, $peran, response()->json([
                'success' => false,
                'message' => 'Tidak ada naskah revisi yang sedang menunggu persetujuan.',
            ], 409)];
        }

        return [$dosen, $peran, null];
    }

    private function detail(PengajuanSidangTA $sidang): array
    {
        $sidang->load(self::RELASI);

        return RevisiSidangPresenter::data($sidang);
    }

    private function detailDosen(PengajuanSidangTA $sidang, int $dosenId, ?string $peran): array
    {
        $row = $this->detail($sidang);
        $row['peran_saya'] = $peran;
        $row['catatan_saya'] = $sidang->catatanRevisi
            ->firstWhere('dosen_id', $dosenId)?->catatan;

        return $row;
    }

    private function sidangBelumDimulai(string $pesan): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => $pesan,
        ], 409);
    }

    private function mahasiswaNotFound(): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => 'Data mahasiswa tidak ditemukan.',
        ], 404);
    }

    private function dosenNotFound(): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => 'Data dosen tidak ditemukan.',
        ], 404);
    }
}
