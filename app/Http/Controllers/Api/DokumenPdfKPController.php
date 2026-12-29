<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PembimbingKP;
use App\Models\PendaftaranKP;
use App\Models\User;
use App\Support\DataTemplate;
use App\Support\FormNilaiKpPdf;
use App\Support\PdfRenderer;
use App\Support\TemplateSlot;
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

    /** Mahasiswa: hanya melihat nilai angka & huruf, tanpa unduh Form Nilai PDF. */
    public function formulirNilaiMahasiswa(): JsonResponse
    {
        return $this->gagal(
            'Form Nilai KP hanya tersedia untuk Dosen Pembimbing, Prodi, dan Staf.',
            403
        );
    }

    /** Dosen pembimbing: pratinjau/unduh Form Nilai KP bimbingan. */
    public function formulirNilaiDosen(Request $request, PendaftaranKP $pendaftaran): Response|JsonResponse
    {
        if ($gagal = $this->bukanPembimbing($request, $pendaftaran)) {
            return $gagal;
        }

        $pendaftaran->loadMissing('penilaian');
        if (!$pendaftaran->penilaian) {
            return $this->gagal('Nilai KP belum diisi.', 404);
        }

        return FormNilaiKpPdf::downloadResponse($pendaftaran);
    }

    /**
     * Endpoint kanonik Form Nilai KP untuk Prodi & Staf.
     * - Default: hanya mengembalikan PDF yang sudah disahkan Kaprodi (TERKIRIM_STAF & FINAL).
     * - Kaprodi/Sekprodi dapat mengirim ?preview=1 untuk meninjau draf sebelum pengesahan.
     */
    public function formulirNilaiResmi(Request $request, PendaftaranKP $pendaftaran): Response|JsonResponse
    {
        $pendaftaran->loadMissing(['penyelesaian', 'penilaian']);
        $rows = $pendaftaran->penyelesaian->keyBy('tahap');
        $tahap1Ok = $rows->get(1)?->status === 'APPROVED' || $pendaftaran->status === 'COMPLETED';
        $tahap2Ok = in_array($rows->get(2)?->status, ['APPROVED', 'COMPLETED'], true)
            || $pendaftaran->status === 'COMPLETED';

        if (!$tahap1Ok || !$tahap2Ok) {
            return $this->gagal(
                'Formulir nilai KP hanya tersedia setelah Penyelesaian Tahap 1 dan Tahap 2 disetujui.',
                403
            );
        }

        $penilaian = $pendaftaran->penilaian;
        if (!$penilaian) {
            return $this->gagal('Nilai KP belum diisi oleh dosen pembimbing.', 404);
        }

        $isProdi = $request->user()?->hasAnyRole(['kaprodi', 'sekprodi']) ?? false;
        $isPreview = $isProdi && $request->boolean('preview');
        $isSigned = $penilaian->form_nilai_status === 'TERKIRIM_STAF' && $penilaian->status === 'FINAL';

        if (!$isSigned && !$isPreview) {
            return $this->gagal('Form Nilai KP belum disahkan oleh Kaprodi.', 409);
        }

        if ($isPreview && !$isSigned) {
            $useKaprodiSig = $request->has('use_signature')
                ? $request->boolean('use_signature')
                : true;

            return FormNilaiKpPdf::downloadResponse(
                $pendaftaran,
                $request->user(),
                null,
                $useKaprodiSig,
            );
        }

        return FormNilaiKpPdf::downloadResponse($pendaftaran);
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
     * Batas waktu diambil dari ?batas_waktu=Y-m-d, lalu batas khusus pada penilaian,
     * lalu periode kartu bimbingan yang diatur staff.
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
        $namaFile = 'Kartu_Bimbingan_KP_' . ($mahasiswa?->nomor_induk ?? $pendaftaran->id) . '.pdf';

        return TemplateSlot::cetakKustom(
            'kartu-bimbingan-kp',
            fn () => DataTemplate::kp($pendaftaran, $validated['batas_waktu'] ?? null),
            $namaFile
        ) ?? PdfRenderer::unduh(
            'pdf.kartu-bimbingan-kp',
            [
                'singkatan' => 'KP',
                'kegiatan' => 'KERJA PRAKTEK',
                'judul' => $pendaftaran->judul_kp,
                'coPembimbing' => null,
                'universitas' => config('prodi.universitas'),
                'logo' => $this->logoDataUri(),
                'prodiLengkap' => trim(config('prodi.nama_lengkap') . ' ' . config('prodi.jenjang')),
                'prodi' => config('prodi.nama_lengkap'),
                'kota' => config('prodi.kota'),
                'mahasiswa' => $mahasiswa,
                'pendaftaran' => $pendaftaran,
                'pembimbing' => $pembimbing,
                'batasWaktu' => DataTemplate::batasWaktu('kp', $batas),
                'jumlahBaris' => 15,
            ],
            $namaFile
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
