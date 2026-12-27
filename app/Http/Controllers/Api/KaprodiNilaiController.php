<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\DokumenKP;
use App\Models\PendaftaranKP;
use App\Models\PenilaianKP;
use App\Models\User;
use App\Support\KonversiNilai;
use App\Support\PdfRenderer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;

class KaprodiNilaiController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $rows = PenilaianKP::query()
            ->with([
                'pendaftaranKP.mahasiswa.user:id,name,nomor_induk,email',
                'pendaftaranKP.pembimbing.dosen.user:id,name,signature_path,use_signature_form_nilai',
                'skema.komponen',
            ])
            ->whereIn('form_nilai_status', ['MENUNGGU_TTD_KAPRODI', 'TERKIRIM_STAF'])
            ->orderByRaw("CASE WHEN form_nilai_status = 'MENUNGGU_TTD_KAPRODI' THEN 0 ELSE 1 END")
            ->orderByDesc('updated_at')
            ->get()
            ->map(fn (PenilaianKP $p) => $this->formatItem($p))
            ->values()
            ->all();

        return response()->json([
            'success' => true,
            'message' => 'Daftar pengesahan Form Nilai KP berhasil diambil.',
            'data' => $rows,
        ]);
    }

    public function show(Request $request, string $nim): JsonResponse
    {
        $penilaian = $this->findByNim($nim);

        if (!$penilaian) {
            return response()->json([
                'success' => false,
                'message' => 'Data Form Nilai KP tidak ditemukan.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'message' => 'Detail Form Nilai KP berhasil diambil.',
            'data' => $this->formatItem($penilaian, $request->user()),
        ]);
    }

    public function sahkan(Request $request, string $nim): JsonResponse
    {
        $penilaian = $this->findByNim($nim);

        if (!$penilaian) {
            return response()->json([
                'success' => false,
                'message' => 'Data Form Nilai KP tidak ditemukan.',
            ], 404);
        }

        if ($penilaian->form_nilai_status === 'TERKIRIM_STAF') {
            return response()->json([
                'success' => false,
                'message' => 'Form Nilai KP ini sudah disahkan dan dikirim ke Staf.',
            ], 409);
        }

        $validated = $request->validate([
            'use_signature' => ['sometimes', 'boolean'],
        ]);

        $kaprodiUser = $request->user();
        $useKaprodiSignature = array_key_exists('use_signature', $validated)
            ? (bool) $validated['use_signature']
            : true;

        $now = now();
        $penilaian->update([
            'status' => 'FINAL',
            'form_nilai_status' => 'TERKIRIM_STAF',
            'signed_by_kaprodi' => $kaprodiUser->name,
            'kaprodi_signed_at' => $now,
            'finalized_at' => $now,
        ]);

        $penilaian->refresh();
        $this->generateFinalFormNilaiPdf($penilaian, $kaprodiUser, $useKaprodiSignature);

        return response()->json([
            'success' => true,
            'message' => 'Form Nilai KP berhasil disahkan dan dikirim ke Staf serta dipublikasikan ke Mahasiswa.',
            'data' => $this->formatItem($penilaian->fresh([
                'pendaftaranKP.mahasiswa.user',
                'pendaftaranKP.pembimbing.dosen.user',
                'skema.komponen',
            ]), $kaprodiUser),
        ]);
    }

    private function findByNim(string $nim): ?PenilaianKP
    {
        return PenilaianKP::query()
            ->with([
                'pendaftaranKP.mahasiswa.user',
                'pendaftaranKP.pembimbing.dosen.user',
                'skema.komponen',
            ])
            ->whereHas('pendaftaranKP.mahasiswa.user', fn ($q) => $q->where('nomor_induk', $nim))
            ->latest('id')
            ->first();
    }

    /**
     * @return array<string, mixed>
     */
    private function formatItem(PenilaianKP $penilaian, ?User $kaprodiUser = null): array
    {
        $pendaftaran = $penilaian->pendaftaranKP;
        $mhsUser = $pendaftaran?->mahasiswa?->user;
        $dosenUser = $pendaftaran?->pembimbing?->dosen?->user;
        $skema = $penilaian->skema;

        $nilaiPerKode = collect($penilaian->nilai_komponen ?? [])->pluck('nilai', 'kode');
        $rubric = [];
        if ($skema?->kode === 'kp-2019') {
            $rubric = [
                'bimbinganTataTulis' => $nilaiPerKode['bimbingan_tata_tulis'] ?? null,
                'presentasiHasil' => $nilaiPerKode['presentasi'] ?? null,
            ];
        } else {
            $rubric = [
                'komunikasi' => $nilaiPerKode['komunikasi'] ?? null,
                'problemSolving' => $nilaiPerKode['problem_solving'] ?? null,
                'adaptasi' => $nilaiPerKode['adaptasi'] ?? null,
                'berfikirKritis' => $nilaiPerKode['berfikir_kritis'] ?? null,
                'kerjasamaTim' => $nilaiPerKode['kerjasama_tim'] ?? null,
                'kreativitas' => $nilaiPerKode['kreativitas'] ?? null,
            ];
        }

        $dosenSig = null;
        if ($dosenUser?->use_signature_form_nilai && $dosenUser->signature_path && Storage::disk('local')->exists($dosenUser->signature_path)) {
            $dosenSig = 'data:image/png;base64,' . base64_encode(
                (string) Storage::disk('local')->get($dosenUser->signature_path)
            );
        }

        $kaprodiSig = null;
        if ($kaprodiUser?->signature_path && Storage::disk('local')->exists($kaprodiUser->signature_path)) {
            $kaprodiSig = 'data:image/png;base64,' . base64_encode(
                (string) Storage::disk('local')->get($kaprodiUser->signature_path)
            );
        }

        return [
            'nim' => $mhsUser?->nomor_induk ?? '',
            'nama' => $mhsUser?->name ?? '-',
            'curriculum' => $skema?->kode === 'kp-2019' ? '2019' : '2024',
            'trackType' => $pendaftaran?->jenis_kp === 'rekognisi' ? 'REKOGNISI' : 'NON_REKOGNISI',
            'jalurKp' => $pendaftaran?->jenis_kp === 'rekognisi' ? 'Magang Rekognisi' : 'Magang (Non-Rekognisi)',
            'score' => $penilaian->nilai_akhir,
            'gradeLetter' => $penilaian->huruf,
            'rubric' => $rubric,
            'note' => $penilaian->catatan,
            'formNilaiStatus' => $penilaian->form_nilai_status ?? 'MENUNGGU_TTD_KAPRODI',
            'signedByKaprodi' => $penilaian->signed_by_kaprodi,
            'kaprodiSignedAt' => $penilaian->kaprodi_signed_at?->toIso8601String(),
            'batasWaktuBimbingan' => $penilaian->batas_waktu_bimbingan?->format('Y-m-d')
                ?? $pendaftaran?->kartu_bimbingan_selesai?->format('Y-m-d'),
            'gradedBy' => $dosenUser?->name ?? '-',
            'gradedAt' => ($penilaian->finalized_at ?? $penilaian->updated_at)?->toIso8601String(),
            'dosenSignatureDataUri' => $dosenSig,
            'kaprodiSignatureDataUri' => $kaprodiSig,
            'autoData' => [
                'nama' => $mhsUser?->name ?? '-',
                'nim' => $mhsUser?->nomor_induk ?? '',
                'alamat' => $pendaftaran?->alamat ?: '-',
                'telp' => $pendaftaran?->nomor_telepon ?: '-',
                'email' => $pendaftaran?->email_widyatama ?: ($mhsUser?->email ?? '-'),
                'topik' => $pendaftaran?->judul_kp ?: '-',
                'instansi' => $pendaftaran?->nama_perusahaan ?: '-',
                'pembimbingKampus' => $dosenUser?->name ?? '-',
                'pembimbingLapangan' => $pendaftaran?->pembimbing_lapangan ?: '-',
            ],
        ];
    }

    private function generateFinalFormNilaiPdf(
        PenilaianKP $penilaian,
        User $kaprodiUser,
        bool $useKaprodiSignature
    ): void {
        try {
            $pendaftaran = $penilaian->pendaftaranKP;
            $skema = $penilaian->skema;
            $nilaiPerKode = collect($penilaian->nilai_komponen ?? [])->pluck('nilai', 'kode');
            $mahasiswa = $pendaftaran->mahasiswa?->user;
            $dosenUser = $pendaftaran->pembimbing?->dosen?->user;

            $dosenSig = null;
            if ($dosenUser?->use_signature_form_nilai && $dosenUser->signature_path && Storage::disk('local')->exists($dosenUser->signature_path)) {
                $dosenSig = 'data:image/png;base64,' . base64_encode(
                    (string) Storage::disk('local')->get($dosenUser->signature_path)
                );
            }

            $kaprodiSig = null;
            if ($useKaprodiSignature && $kaprodiUser->signature_path && Storage::disk('local')->exists($kaprodiUser->signature_path)) {
                $kaprodiSig = 'data:image/png;base64,' . base64_encode(
                    (string) Storage::disk('local')->get($kaprodiUser->signature_path)
                );
            }

            $tanggalId = fn ($tanggal) => $tanggal
                ? Carbon::parse($tanggal)->locale('id')->translatedFormat('j F Y')
                : '';

            $pdfBytes = PdfRenderer::render('pdf.formulir-nilai-kp', [
                'prodi' => config('prodi.nama', 'Informatika'),
                'kota' => config('prodi.kota', 'Bandung'),
                'namaKaprodi' => $kaprodiUser->name,
                'mahasiswa' => $mahasiswa,
                'pendaftaran' => $pendaftaran,
                'pembimbingKampus' => $dosenUser?->name,
                'skema' => $skema,
                'komponen' => $skema ? $skema->komponen->map(fn ($k) => [
                    'nama' => $k->nama,
                    'bobot' => $k->bobot,
                    'nilai' => $nilaiPerKode[$k->kode] ?? null,
                ])->all() : [],
                'formatKurikulum2019' => $skema?->kode === 'kp-2019',
                'penilaian' => $penilaian,
                'skala' => KonversiNilai::SKALA,
                'draft' => false,
                'dosenSignatureDataUri' => $dosenSig,
                'kaprodiSignatureDataUri' => $kaprodiSig,
                'tanggalCetak' => $tanggalId($penilaian->finalized_at ?? now()),
                'tanggal' => $tanggalId,
            ]);

            $nim = $mahasiswa?->nomor_induk ?? $pendaftaran->id;
            $ts = now()->timestamp;
            $fileName = "Form_Nilai_KP_{$nim}_v{$ts}.pdf";
            $path = "kp/form-nilai/{$pendaftaran->id}_final_{$ts}.pdf";

            $existingDoc = DokumenKP::where('documentable_type', PenilaianKP::class)
                ->where('documentable_id', $penilaian->id)
                ->where('jenis', 'form_nilai_kp_draft')
                ->first();
            if ($existingDoc?->path && $existingDoc->path !== $path && Storage::disk('local')->exists($existingDoc->path)) {
                Storage::disk('local')->delete($existingDoc->path);
            }

            Storage::disk('local')->put($path, $pdfBytes);

            DokumenKP::updateOrCreate(
                [
                    'documentable_type' => PenilaianKP::class,
                    'documentable_id' => $penilaian->id,
                    'jenis' => 'form_nilai_kp_draft',
                ],
                [
                    'nama_file' => $fileName,
                    'path' => $path,
                    'ukuran' => strlen($pdfBytes),
                    'mime_type' => 'application/pdf',
                ]
            );
        } catch (\Throwable) {
            // Abaikan error renderer jika dompdf tidak tersedia.
        }
    }
}
