<?php

namespace App\Http\Controllers\Api;

use App\Support\AturanBerkas;
use App\Http\Controllers\Concerns\ChecksKpAccess;
use App\Http\Controllers\Controller;
use App\Http\Resources\PerpanjanganKPResource;
use App\Models\PendaftaranKP;
use App\Models\PerpanjanganKP;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

/**
 * Alur perpanjangan KP:
 *
 *  DRAFT    -> mahasiswa mengisi alasan & durasi (bagian ini dicetak bersama
 *              Kartu Bimbingan dan ditandatangani dosen pembimbing secara manual)
 *  PENDING  -> mahasiswa mengunggah scan yang sudah ditandatangani,
 *              menunggu konfirmasi staff
 *  APPROVED / REJECTED -> hasil konfirmasi staff
 */
class PerpanjanganKPController extends Controller
{
    use ChecksKpAccess;

    private const MAKS_DURASI_BULAN = 12;

    /*
     * =========================================================
     * MAHASISWA
     * =========================================================
     */

    public function index(Request $request): JsonResponse
    {
        $mahasiswa = $request->user()->mahasiswa;

        if (!$mahasiswa) {
            return $this->mahasiswaNotFound();
        }

        $pendaftaran = $this->activePendaftaran($mahasiswa->id);

        if (!$pendaftaran) {
            return response()->json([
                'success' => true,
                'message' => 'Belum ada pendaftaran KP yang disetujui.',
                'data' => [],
            ]);
        }

        return $this->listResponse($request, $pendaftaran);
    }

    public function store(Request $request): JsonResponse
    {
        $mahasiswa = $request->user()->mahasiswa;

        if (!$mahasiswa) {
            return $this->mahasiswaNotFound();
        }

        $pendaftaran = $this->activePendaftaran($mahasiswa->id);

        if (!$pendaftaran || !$pendaftaran->pembimbing) {
            return response()->json([
                'success' => false,
                'message' => 'Perpanjangan hanya bisa diajukan setelah pendaftaran KP disetujui dan dosen pembimbing ditetapkan.',
            ], 409);
        }

        $belumSelesai = $pendaftaran->perpanjangan()
            ->whereIn('status', ['DRAFT', 'PENDING'])
            ->exists();

        if ($belumSelesai) {
            return response()->json([
                'success' => false,
                'message' => 'Masih ada pengajuan perpanjangan yang belum selesai diproses.',
            ], 409);
        }

        $validated = $this->validateForm($request);

        $perpanjangan = $pendaftaran->perpanjangan()->create([
            'alasan' => $validated['alasan'],
            'durasi_bulan' => $validated['durasi_bulan'] ?? 1,
            'status' => 'DRAFT',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Pengajuan perpanjangan berhasil dibuat. Cetak, minta tanda tangan dosen pembimbing, lalu unggah scan-nya.',
            'data' => $this->single($request, $perpanjangan),
        ], 201);
    }

    /**
     * Mengubah alasan/durasi. Hanya boleh selama masih DRAFT.
     */
    public function update(Request $request, PerpanjanganKP $perpanjangan): JsonResponse
    {
        $mahasiswa = $request->user()->mahasiswa;

        if (!$mahasiswa) {
            return $this->mahasiswaNotFound();
        }

        if (!$this->ownedBy($perpanjangan, $mahasiswa->id)) {
            return $this->forbiddenPerpanjangan();
        }

        if ($perpanjangan->status !== 'DRAFT') {
            return $this->alreadySubmitted();
        }

        $perpanjangan->update($this->validateForm($request));

        return response()->json([
            'success' => true,
            'message' => 'Pengajuan perpanjangan berhasil diperbarui.',
            'data' => $this->single($request, $perpanjangan),
        ]);
    }

    /**
     * Membatalkan pengajuan. Hanya boleh selama masih DRAFT.
     */
    public function destroy(Request $request, PerpanjanganKP $perpanjangan): JsonResponse
    {
        $mahasiswa = $request->user()->mahasiswa;

        if (!$mahasiswa) {
            return $this->mahasiswaNotFound();
        }

        if (!$this->ownedBy($perpanjangan, $mahasiswa->id)) {
            return $this->forbiddenPerpanjangan();
        }

        if ($perpanjangan->status !== 'DRAFT') {
            return $this->alreadySubmitted();
        }

        $perpanjangan->delete();

        return response()->json([
            'success' => true,
            'message' => 'Pengajuan perpanjangan berhasil dibatalkan.',
        ]);
    }

    /**
     * Unggah scan yang sudah ditandatangani dosen pembimbing.
     * DRAFT -> PENDING. Selama masih PENDING, scan boleh diganti.
     */
    public function uploadScan(Request $request, PerpanjanganKP $perpanjangan): JsonResponse
    {
        $mahasiswa = $request->user()->mahasiswa;

        if (!$mahasiswa) {
            return $this->mahasiswaNotFound();
        }

        if (!$this->ownedBy($perpanjangan, $mahasiswa->id)) {
            return $this->forbiddenPerpanjangan();
        }

        if (!in_array($perpanjangan->status, ['DRAFT', 'PENDING'], true)) {
            return response()->json([
                'success' => false,
                'message' => 'Pengajuan yang sudah diproses tidak dapat diubah.',
            ], 409);
        }

        $jenis = (string) $request->input('jenis', 'scan_perpanjangan');
        if (!in_array($jenis, ['scan_perpanjangan', 'kartuBimbingan', 'frsSemesterDepan', 'buktiPembayaran'], true)) {
            return response()->json([
                'success' => false,
                'message' => 'Jenis dokumen perpanjangan tidak valid.',
            ], 422);
        }

        $fileRule = in_array($jenis, ['frsSemesterDepan', 'buktiPembayaran'], true)
            ? AturanBerkas::pdfAtauGambar(5120)
            : AturanBerkas::pdf(5120);

        $request->validate([
            'file' => $fileRule,
        ]);

        $file = $request->file('file');

        // Simpan file baru dulu; scan lama dengan jenis yang sama dihapus setelah yang baru berhasil dibuat.
        $scanLama = $perpanjangan->dokumen()->where('jenis', $jenis)->get();

        $path = $file->store(
            'dokumen-kp/perpanjangan/' . $perpanjangan->id,
            'local'
        );

        $perpanjangan->dokumen()->create([
            'jenis' => $jenis,
            'nama_file' => $file->getClientOriginalName(),
            'path' => $path,
            'ukuran' => $file->getSize(),
            'mime_type' => $file->getMimeType(),
        ]);

        foreach ($scanLama as $lama) {
            Storage::disk('local')->delete($lama->path);
            $lama->delete();
        }

        $perpanjangan->update([
            'status' => 'PENDING',
            'catatan' => null,
            'submitted_at' => $perpanjangan->submitted_at ?? now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Scan berhasil diunggah. Pengajuan menunggu konfirmasi staff.',
            'data' => $this->single($request, $perpanjangan),
        ]);
    }

    /*
     * =========================================================
     * DOSEN PEMBIMBING (hanya melihat; tanda tangan dilakukan manual)
     * =========================================================
     */

    public function indexForDosen(
        Request $request,
        PendaftaranKP $pendaftaran
    ): JsonResponse {
        if ($denied = $this->denyUnlessPembimbing($request, $pendaftaran)) {
            return $denied;
        }

        return $this->listResponse($request, $pendaftaran);
    }

    /*
     * =========================================================
     * STAFF / SEKPRODI / KAPRODI
     * =========================================================
     */

    /**
     * Daftar pengajuan yang sudah dikirim (DRAFT tidak ditampilkan).
     * Query opsional: ?status=PENDING|APPROVED|REJECTED
     */
    public function indexForStaff(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['nullable', 'in:PENDING,APPROVED,REJECTED'],
        ]);

        $query = PerpanjanganKP::with([
            'dokumen',
            'pendaftaranKP.mahasiswa.user',
        ])
            ->where('status', '!=', 'DRAFT')
            ->latest('id');

        if (!empty($validated['status'])) {
            $query->where('status', $validated['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Data pengajuan perpanjangan KP berhasil diambil.',
            'data' => PerpanjanganKPResource::collection($query->get())
                ->resolve($request),
        ]);
    }

    public function approve(Request $request, PerpanjanganKP $perpanjangan): JsonResponse
    {
        if ($perpanjangan->status !== 'PENDING') {
            return $this->notPending();
        }

        $perpanjangan->update([
            'status' => 'APPROVED',
            'catatan' => null,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Perpanjangan KP berhasil disetujui.',
            'data' => $this->single($request, $perpanjangan),
        ]);
    }

    public function reject(Request $request, PerpanjanganKP $perpanjangan): JsonResponse
    {
        if ($perpanjangan->status !== 'PENDING') {
            return $this->notPending();
        }

        $validated = $request->validate([
            'catatan' => ['required', 'string', 'max:1000'],
        ]);

        $perpanjangan->update([
            'status' => 'REJECTED',
            'catatan' => $validated['catatan'],
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Perpanjangan KP berhasil ditolak.',
            'data' => $this->single($request, $perpanjangan),
        ]);
    }

    /*
     * =========================================================
     * HELPER
     * =========================================================
     */

    private function listResponse(
        Request $request,
        PendaftaranKP $pendaftaran
    ): JsonResponse {
        $items = $pendaftaran->perpanjangan()
            ->with('dokumen')
            ->latest('id')
            ->get();

        return response()->json([
            'success' => true,
            'message' => 'Data perpanjangan KP berhasil diambil.',
            'data' => PerpanjanganKPResource::collection($items)
                ->resolve($request),
        ]);
    }

    private function single(Request $request, PerpanjanganKP $perpanjangan): array
    {
        $perpanjangan->load('dokumen');

        return (new PerpanjanganKPResource($perpanjangan))->resolve($request);
    }

    private function validateForm(Request $request): array
    {
        return $request->validate([
            'alasan' => ['required', 'string', 'max:2000'],
            'durasi_bulan' => [
                'nullable',
                'integer',
                'min:1',
                'max:' . self::MAKS_DURASI_BULAN,
            ],
        ]);
    }

    private function ownedBy(PerpanjanganKP $perpanjangan, int $mahasiswaId): bool
    {
        return (int) $perpanjangan->pendaftaranKP->mahasiswa_id === $mahasiswaId;
    }

    private function forbiddenPerpanjangan(): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => 'Kamu tidak memiliki akses ke pengajuan perpanjangan ini.',
        ], 403);
    }

    private function alreadySubmitted(): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => 'Pengajuan yang sudah dikirim tidak dapat diubah.',
        ], 409);
    }

    private function notPending(): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => 'Pengajuan perpanjangan ini tidak sedang menunggu konfirmasi.',
        ], 409);
    }
}
