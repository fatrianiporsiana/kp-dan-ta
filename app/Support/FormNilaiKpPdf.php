<?php

namespace App\Support;

use App\Models\PendaftaranKP;
use App\Models\PenilaianKP;
use App\Models\User;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;

/**
 * Generator PDF tunggal dan kanonik untuk Formulir Nilai Laporan Kerja Praktek.
 *
 * Seluruh endpoint (Dosen preview, Kaprodi preview/pengesahan, Staff & Prodi rekap)
 * memakai helper ini agar layout, warna, tanda tangan, dan bobot DB selalu konsisten.
 */
final class FormNilaiKpPdf
{
    public const RELASI = [
        'mahasiswa.user',
        'pembimbing.dosen.user',
        'penilaian.skema.komponen',
    ];

    /**
     * Susun data view untuk `pdf.formulir-nilai-kp` dengan bobot langsung dari DB.
     *
     * @return array<string, mixed>
     */
    public static function buildData(
        PendaftaranKP $pendaftaran,
        ?User $kaprodiOverride = null,
        ?bool $useDosenSigOverride = null,
        ?bool $useKaprodiSigOverride = null,
    ): array {
        $pendaftaran->loadMissing(self::RELASI);
        /** @var PenilaianKP $penilaian */
        $penilaian = $pendaftaran->penilaian;
        $skema = $penilaian->skema;
        $nilaiPerKode = collect($penilaian->nilai_komponen ?? [])->pluck('nilai', 'kode');
        $mahasiswa = $pendaftaran->mahasiswa?->user;
        $dosenUser = $pendaftaran->pembimbing?->dosen?->user;

        $useDosenSig = $useDosenSigOverride ?? (bool) ($dosenUser?->use_signature_form_nilai);
        $dosenSignatureDataUri = $useDosenSig
            ? self::signatureDataUri($dosenUser?->signature_path)
            : null;

        $kaprodiUser = $kaprodiOverride;
        if (!$kaprodiUser) {
            $kaprodiUser = User::query()
                ->where('is_active', true)
                ->whereHas('roles', fn ($q) => $q->where('name', 'kaprodi'))
                ->when($penilaian->signed_by_kaprodi, fn ($q) => $q->where('name', $penilaian->signed_by_kaprodi))
                ->orderBy('id')
                ->first();
        }

        $shouldShowKaprodiSig = $useKaprodiSigOverride ?? (bool) $penilaian->kaprodi_signed_at;
        $kaprodiSignatureDataUri = $shouldShowKaprodiSig
            ? self::signatureDataUri($kaprodiUser?->signature_path)
            : null;

        $komponenModels = $skema ? $skema->komponen->sortBy('urutan')->values() : collect();
        $totalBobot = (float) $komponenModels->sum('bobot');

        $komponen = $komponenModels->map(function ($k) use ($nilaiPerKode, $totalBobot) {
            $bobot = (float) $k->bobot;
            $persen = $totalBobot > 0 ? round(($bobot / $totalBobot) * 100, 2) : 0.0;

            return [
                'kode' => $k->kode,
                'nama' => $k->nama,
                'bobot' => $bobot,
                'persen' => $persen,
                'nilai' => $nilaiPerKode[$k->kode] ?? null,
            ];
        })->all();

        $namaKaprodi = $penilaian->signed_by_kaprodi
            ?: $kaprodiUser?->name
            ?: (string) config('prodi.nama_kaprodi', '');

        $tanggalId = fn ($tanggal) => $tanggal
            ? Carbon::parse($tanggal)->locale('id')->translatedFormat('j F Y')
            : '';

        return [
            'prodi' => config('prodi.nama', 'Informatika'),
            'kota' => config('prodi.kota', 'Bandung'),
            'namaKaprodi' => $namaKaprodi,
            'mahasiswa' => $mahasiswa,
            'pendaftaran' => $pendaftaran,
            'pembimbingKampus' => $dosenUser?->name,
            'dosenSignatureDataUri' => $dosenSignatureDataUri,
            'kaprodiSignatureDataUri' => $kaprodiSignatureDataUri,
            'skema' => $skema,
            'komponen' => $komponen,
            'formatKurikulum2019' => $skema?->kode === 'kp-2019',
            'penilaian' => $penilaian,
            'skala' => KonversiNilai::SKALA,
            'draft' => $penilaian->form_nilai_status !== 'TERKIRIM_STAF',
            'tanggalCetak' => $tanggalId($penilaian->kaprodi_signed_at ?? $penilaian->finalized_at ?? now()),
            'tanggal' => $tanggalId,
        ];
    }

    public static function renderBytes(
        PendaftaranKP $pendaftaran,
        ?User $kaprodiOverride = null,
        ?bool $useDosenSigOverride = null,
        ?bool $useKaprodiSigOverride = null,
    ): string {
        return PdfRenderer::render(
            'pdf.formulir-nilai-kp',
            self::buildData($pendaftaran, $kaprodiOverride, $useDosenSigOverride, $useKaprodiSigOverride),
        );
    }

    public static function downloadResponse(
        PendaftaranKP $pendaftaran,
        ?User $kaprodiOverride = null,
        ?bool $useDosenSigOverride = null,
        ?bool $useKaprodiSigOverride = null,
    ): Response {
        $mahasiswa = $pendaftaran->mahasiswa?->user;
        $namaFile = 'Form_Nilai_KP_' . ($mahasiswa?->nomor_induk ?? $pendaftaran->id) . '.pdf';

        return PdfRenderer::unduh(
            'pdf.formulir-nilai-kp',
            self::buildData($pendaftaran, $kaprodiOverride, $useDosenSigOverride, $useKaprodiSigOverride),
            $namaFile,
        );
    }

    private static function signatureDataUri(?string $path): ?string
    {
        if (!$path || !Storage::disk('local')->exists($path)) {
            return null;
        }

        $bytes = Storage::disk('local')->get($path);
        $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
        $mime = $ext === 'jpg' || $ext === 'jpeg' ? 'image/jpeg' : 'image/png';

        return 'data:' . $mime . ';base64,' . base64_encode((string) $bytes);
    }
}
