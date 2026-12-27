<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PembimbingKP;
use App\Models\PendaftaranKP;
use App\Models\User;
use App\Support\KonversiNilai;
use App\Support\PdfRenderer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

/**
 * Dokumen PDF modul KP:
 *  - Formulir nilai KP (mengikuti formulir "Nilai Laporan Kerja Praktek").
 *  - Logbook KP berisi entri yang sudah disetujui pembimbing (format sementara,
 *    akan disesuaikan dengan format resmi prodi).
 *  - Kartu bimbingan KP ("kartu kuning"), diunduh staff setelah pendaftaran disetujui.
 *
 * Unduhan memerlukan header Authorization; frontend mengambilnya sebagai blob.
 */
class DokumenPdfKPController extends Controller
{
    private const RELASI = [
        'mahasiswa.user',
        'pembimbing.dosen.user',
        'penilaian.skema.komponen',
    ];

    /* =========================================================
     * FORMULIR NILAI KP
     * ========================================================= */

    /** Mahasiswa: hanya setelah nilai final. */
    public function formulirNilaiMahasiswa(Request $request): Response|JsonResponse
    {
        $pendaftaran = $this->kpMahasiswa($request);

        if ($pendaftaran instanceof JsonResponse) {
            return $pendaftaran;
        }

        if ($pendaftaran->penilaian?->status !== 'FINAL') {
            return $this->gagal('Nilai KP belum final.', 409);
        }

        return $this->formulirNilai($pendaftaran);
    }

    /** Dosen pembimbing: draft maupun final. */
    public function formulirNilaiDosen(Request $request, PendaftaranKP $pendaftaran): Response|JsonResponse
    {
        if ($gagal = $this->bukanPembimbing($request, $pendaftaran)) {
            return $gagal;
        }

        return $this->formulirNilai($pendaftaran->load(self::RELASI));
    }

    /** Staff, sekprodi, kaprodi. */
    public function formulirNilaiStaff(PendaftaranKP $pendaftaran): Response|JsonResponse
    {
        $pendaftaran->loadMissing('penyelesaian');
        $rows = $pendaftaran->penyelesaian->keyBy('tahap');
        $tahap1Ok = $rows->get(1)?->status === 'APPROVED';
        $tahap2Ok = in_array($rows->get(2)?->status, ['APPROVED', 'COMPLETED'], true);

        if (!$tahap1Ok || !$tahap2Ok) {
            return $this->gagal(
                'Formulir nilai KP hanya tersedia setelah Penyelesaian Tahap 1 dan Tahap 2 disetujui.',
                403
            );
        }

        if ($pendaftaran->penilaian?->status !== 'FINAL') {
            return $this->gagal('Nilai KP belum difinalkan oleh dosen pembimbing.', 409);
        }

        return $this->formulirNilai($pendaftaran->load(self::RELASI));
    }

    private function formulirNilai(PendaftaranKP $pendaftaran): Response|JsonResponse
    {
        $penilaian = $pendaftaran->penilaian;

        if (!$penilaian) {
            return $this->gagal('Nilai KP belum diisi.', 409);
        }

        $skema = $penilaian->skema;
        $nilaiPerKode = collect($penilaian->nilai_komponen ?? [])->pluck('nilai', 'kode');
        $mahasiswa = $pendaftaran->mahasiswa?->user;
        $dosenUser = $pendaftaran->pembimbing?->dosen?->user;

        $dosenSignatureDataUri = ($dosenUser && $dosenUser->use_signature_form_nilai)
            ? $this->signatureDataUri($dosenUser->signature_path)
            : null;

        $kaprodiSignatureDataUri = null;
        if ($penilaian->kaprodi_signed_at) {
            $kaprodiUser = User::query()
                ->where('is_active', true)
                ->whereHas('roles', fn ($q) => $q->where('name', 'kaprodi'))
                ->when($penilaian->signed_by_kaprodi, fn ($q) => $q->where('name', $penilaian->signed_by_kaprodi))
                ->orderBy('id')
                ->first();
            $kaprodiSignatureDataUri = $this->signatureDataUri($kaprodiUser?->signature_path);
        }

        $data = [
            'prodi' => config('prodi.nama'),
            'kota' => config('prodi.kota'),
            'namaKaprodi' => $penilaian->signed_by_kaprodi ?: $this->namaKaprodi(),
            'mahasiswa' => $mahasiswa,
            'pendaftaran' => $pendaftaran,
            'pembimbingKampus' => $dosenUser?->name,
            'dosenSignatureDataUri' => $dosenSignatureDataUri,
            'kaprodiSignatureDataUri' => $kaprodiSignatureDataUri,
            'skema' => $skema,
            'komponen' => $skema ? $skema->komponen->map(fn ($k) => [
                'nama' => $k->nama,
                'bobot' => $k->bobot,
                'nilai' => $nilaiPerKode[$k->kode] ?? null,
            ])->all() : [],
            'formatKurikulum2019' => $skema?->kode === 'kp-2019',
            'penilaian' => $penilaian,
            'skala' => KonversiNilai::SKALA,
            'draft' => $penilaian->status !== 'FINAL',
            'tanggalCetak' => $this->tanggalIndonesia($penilaian->finalized_at ?? now()),
            'tanggal' => fn ($tanggal) => $tanggal ? $this->tanggalIndonesia($tanggal) : '',
        ];

        return PdfRenderer::unduh(
            'pdf.formulir-nilai-kp',
            $data,
            'Formulir_Nilai_KP_' . ($mahasiswa?->nomor_induk ?? $pendaftaran->id) . '.pdf'
        );
    }

    /* =========================================================
     * LOGBOOK KP
     * ========================================================= */

    public function logbookMahasiswa(Request $request): Response|JsonResponse
    {
        $pendaftaran = $this->kpMahasiswa($request);

        if ($pendaftaran instanceof JsonResponse) {
            return $pendaftaran;
        }

        return $this->logbook($pendaftaran);
    }

    public function logbookDosen(Request $request, PendaftaranKP $pendaftaran): Response|JsonResponse
    {
        if ($gagal = $this->bukanPembimbing($request, $pendaftaran)) {
            return $gagal;
        }

        return $this->logbook($pendaftaran->load(self::RELASI));
    }

    public function logbookStaff(PendaftaranKP $pendaftaran): Response|JsonResponse
    {
        return $this->logbook($pendaftaran->load(self::RELASI));
    }

    private function logbook(PendaftaranKP $pendaftaran): Response|JsonResponse
    {
        if (!$pendaftaran->wajibLogbook()) {
            return $this->gagal('KP non-rekognisi tidak memerlukan logbook.', 409);
        }

        $entri = $pendaftaran->logbook()
            ->where('status', 'APPROVED')
            ->orderBy('tanggal')
            ->orderBy('id')
            ->get();

        if ($entri->isEmpty()) {
            return $this->gagal('Belum ada logbook yang disetujui dosen pembimbing.', 409);
        }

        $mahasiswa = $pendaftaran->mahasiswa?->user;
        $dosenUser = $pendaftaran->pembimbing?->dosen?->user;
        $parafDataUri = $this->signatureDataUri($dosenUser?->paraf_path ?: $dosenUser?->signature_path);

        return PdfRenderer::unduh(
            'pdf.logbook-kp',
            [
                'prodi' => config('prodi.nama'),
                'kota' => config('prodi.kota'),
                'mahasiswa' => $mahasiswa,
                'pendaftaran' => $pendaftaran,
                'pembimbingKampus' => $dosenUser?->name,
                'parafDataUri' => $parafDataUri,
                'entri' => $entri,
                'bidangKerja' => $entri->pluck('bidang_kerja')->filter()->unique()->implode(', '),
                'tanggalCetak' => $this->tanggalIndonesia(now()),
                'tanggal' => fn ($tanggal) => $tanggal ? $this->tanggalIndonesia($tanggal) : '',
            ],
            'Logbook_KP_' . ($mahasiswa?->nomor_induk ?? $pendaftaran->id) . '.pdf'
        );
    }

    /* =========================================================
     * KARTU BIMBINGAN KP (KARTU KUNING)
     * ========================================================= */

    /**
     * Staff, sekprodi, kaprodi. Hanya untuk pendaftaran yang sudah disetujui.
     * Query opsional: ?batas_waktu=Y-m-d (batas waktu bimbingan yang dicetak).
     */
    public function kartuBimbingan(Request $request, PendaftaranKP $pendaftaran): Response|JsonResponse
    {
        $validated = $request->validate([
            'batas_waktu' => ['nullable', 'date_format:Y-m-d'],
        ]);

        if ($pendaftaran->status !== 'APPROVED') {
            return $this->gagal('Kartu bimbingan hanya untuk pendaftaran KP yang sudah disetujui.', 409);
        }

        $pendaftaran->load(self::RELASI);

        $mahasiswa = $pendaftaran->mahasiswa?->user;
        $pembimbing = $pendaftaran->pembimbing?->dosen?->user;
        $batas = $validated['batas_waktu']
            ?? $pendaftaran->kartu_bimbingan_selesai?->format('Y-m-d')
            ?? $pendaftaran->penilaian?->batas_waktu_bimbingan;

        return PdfRenderer::unduh(
            'pdf.kartu-bimbingan-kp',
            [
                'universitas' => config('prodi.universitas'),
                'logo' => $this->logoDataUri(),
                'prodiLengkap' => trim(config('prodi.nama_lengkap') . ' ' . config('prodi.jenjang')),
                'prodi' => config('prodi.nama_lengkap'),
                'kota' => config('prodi.kota'),
                'mahasiswa' => $mahasiswa,
                'pendaftaran' => $pendaftaran,
                'pembimbing' => $pembimbing,
                'batasWaktu' => $batas ? $this->tanggalIndonesia($batas) : '',
                'jumlahBaris' => 15,
            ],
            'Kartu_Bimbingan_KP_' . ($mahasiswa?->nomor_induk ?? $pendaftaran->id) . '.pdf'
        );
    }

    /* =========================================================
     * HELPER
     * ========================================================= */

    /** KP terbaru milik mahasiswa yang sudah disetujui. */
    private function kpMahasiswa(Request $request): PendaftaranKP|JsonResponse
    {
        $mahasiswa = $request->user()->mahasiswa;

        if (!$mahasiswa) {
            return $this->gagal('Data mahasiswa tidak ditemukan.', 404);
        }

        $pendaftaran = PendaftaranKP::with(self::RELASI)
            ->where('mahasiswa_id', $mahasiswa->id)
            ->where('status', 'APPROVED')
            ->latest('id')
            ->first();

        return $pendaftaran ?? $this->gagal('Belum ada KP yang disetujui.', 409);
    }

    private function bukanPembimbing(Request $request, PendaftaranKP $pendaftaran): ?JsonResponse
    {
        $dosen = $request->user()->dosen;

        $pembimbing = $dosen && PembimbingKP::where('pendaftaran_kp_id', $pendaftaran->id)
            ->where('dosen_id', $dosen->id)
            ->exists();

        return $pembimbing ? null : $this->gagal('Kamu bukan dosen pembimbing KP mahasiswa ini.', 403);
    }

    /**
     * Logo kampus sebagai data URI (null jika berkasnya tidak ada).
     */
    private function logoDataUri(): ?string
    {
        $path = resource_path('images/logo-widyatama.png');

        return is_file($path)
            ? 'data:image/png;base64,' . base64_encode((string) file_get_contents($path))
            : null;
    }

    private function namaKaprodi(): string
    {
        return (string) (config('prodi.nama_kaprodi') ?: User::query()
            ->where('is_active', true)
            ->whereHas('roles', fn ($q) => $q->where('name', 'kaprodi'))
            ->orderBy('id')
            ->value('name'));
    }

    private function tanggalIndonesia(mixed $tanggal): string
    {
        return Carbon::parse($tanggal)->locale('id')->translatedFormat('j F Y');
    }

    private function signatureDataUri(?string $path): ?string
    {
        if (!$path) {
            return null;
        }

        $disk = null;
        if (Storage::disk('local')->exists($path)) {
            $disk = 'local';
        } elseif (Storage::disk('public')->exists($path)) {
            $disk = 'public';
        }

        if ($disk === null) {
            return null;
        }

        $bytes = (string) Storage::disk($disk)->get($path);
        if ($bytes === '') {
            return null;
        }

        $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
        $mime = match ($ext) {
            'jpg', 'jpeg' => 'image/jpeg',
            'webp' => 'image/webp',
            default => 'image/png',
        };

        // Dompdf requires PHP GD for PNG images; skip PNG embedding if GD is unavailable to prevent 500 errors.
        if ($mime === 'image/png' && !extension_loaded('gd')) {
            return null;
        }

        return 'data:' . $mime . ';base64,' . base64_encode($bytes);
    }

    private function gagal(string $pesan, int $status): JsonResponse
    {
        return response()->json(['success' => false, 'message' => $pesan], $status);
    }
}
