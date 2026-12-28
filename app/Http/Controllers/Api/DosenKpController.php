<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\DokumenKP;
use App\Models\PembimbingKP;
use App\Models\PendaftaranKP;
use App\Models\PenilaianKP;
use App\Models\SkemaPenilaian;
use App\Models\User;
use App\Support\FormNilaiKpPdf;
use App\Support\KonversiNilai;
use App\Support\PenilaianKPPresenter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class DosenKpController extends Controller
{
    public function saveNilai(Request $request, string $nim): JsonResponse
    {
        $user = $request->user();
        $dosen = $user->dosen;

        if (!$dosen) {
            return $this->gagal('Data dosen tidak ditemukan.', 404);
        }

        $pendaftaran = $this->findAdviseePendaftaran($nim, $dosen->id);
        if (!$pendaftaran) {
            return $this->gagal('Mahasiswa bimbingan tidak ditemukan.', 404);
        }

        $pendaftaran->loadMissing(['penyelesaian', 'mahasiswa.user', 'pembimbing.dosen.user']);

        $tahap1 = $pendaftaran->penyelesaian->firstWhere('tahap', 1);
        $tahap2 = $pendaftaran->penyelesaian->firstWhere('tahap', 2);

        $stage1Approved =
            $tahap1?->status === 'APPROVED' ||
            in_array($tahap2?->status, ['PENDING', 'APPROVED', 'COMPLETED'], true) ||
            $pendaftaran->status === 'COMPLETED';
        $stage2Approved =
            in_array($tahap2?->status, ['APPROVED', 'COMPLETED'], true) ||
            $pendaftaran->status === 'COMPLETED';

        if (!$stage1Approved || !$stage2Approved) {
            return $this->gagal(
                'Penilaian hanya dapat disimpan setelah Penyelesaian Tahap 1 dan Tahap 2 disetujui.',
                403
            );
        }

        if ($pendaftaran->penilaian?->form_nilai_status === 'TERKIRIM_STAF') {
            return $this->gagal('Nilai sudah disahkan Kaprodi dan dikirim ke Staf.', 409);
        }

        $validated = $request->validate([
            'curriculum' => ['required', 'in:2019,2024'],
            'track_type' => ['nullable', 'in:NON_REKOGNISI,REKOGNISI'],
            'jalur_kp' => ['nullable', 'string', 'max:100'],
            'score' => ['required', 'numeric', 'min:0', 'max:100'],
            'grade_letter' => ['required', 'string', 'max:3'],
            'rubric' => ['nullable', 'array'],
            'rubric.*' => ['required', 'numeric', 'min:0', 'max:100'],
            'catatan' => ['nullable', 'string', 'max:2000'],
            'batas_waktu_bimbingan' => ['nullable', 'date_format:Y-m-d'],
            'use_signature' => ['sometimes', 'boolean'],
        ]);

        $skemaKode = $validated['curriculum'] === '2019' ? 'kp-2019' : 'kp-2024';
        $skema = SkemaPenilaian::with('komponen')->where('kode', $skemaKode)->first();

        if (!$skema) {
            return $this->gagal('Skema penilaian KP tidak ditemukan.', 500);
        }

        $rubric = $validated['rubric'] ?? [];
        $nilaiKomponen = $this->mapRubricToKomponen($skemaKode, $rubric);
        $batasWaktu = $validated['batas_waktu_bimbingan']
            ?? $pendaftaran->kartu_bimbingan_selesai?->format('Y-m-d');

        // Hitung ulang nilai akhir & huruf secara konsisten memakai bobot DB (skema_penilaians).
        if (!empty($nilaiKomponen) && $skema->komponen->isNotEmpty()) {
            $nilaiByKode = collect($nilaiKomponen)->pluck('nilai', 'kode')->map(fn ($v) => (float) $v)->all();
            $bobotByKode = $skema->komponen->pluck('bobot', 'kode')->map(fn ($v) => (float) $v)->all();
            $nilaiAkhir = KonversiNilai::rataBerbobot($nilaiByKode, $bobotByKode);
            $huruf = KonversiNilai::huruf($nilaiAkhir) ?? 'E';
        } else {
            $nilaiAkhir = round((float) $validated['score'], 2);
            $huruf = KonversiNilai::huruf($nilaiAkhir) ?? strtoupper(trim($validated['grade_letter']));
        }

        $penilaian = PenilaianKP::updateOrCreate(
            ['pendaftaran_kp_id' => $pendaftaran->id],
            [
                'skema_penilaian_id' => $skema->id,
                'dosen_id' => $dosen->id,
                'nilai_komponen' => $nilaiKomponen,
                'nilai_akhir' => $nilaiAkhir,
                'huruf' => $huruf,
                'status_khusus' => null,
                'catatan' => $validated['catatan'] ?? null,
                'batas_waktu_bimbingan' => $batasWaktu,
                'tanggal_penyerahan_laporan' => now()->toDateString(),
                'status' => 'DRAFT',
                'form_nilai_status' => 'MENUNGGU_TTD_KAPRODI',
                'finalized_at' => null,
            ]
        );

        $useSignature = array_key_exists('use_signature', $validated)
            ? (bool) $validated['use_signature']
            : (bool) $user->use_signature_form_nilai;

        $this->generateDraftFormNilaiPdf(
            $pendaftaran,
            $penilaian->fresh(['skema.komponen']),
            $useSignature
        );

        return response()->json([
            'success' => true,
            'message' => 'Nilai KP berhasil disimpan dan diteruskan ke Kaprodi untuk pengesahan.',
            'data' => PenilaianKPPresenter::data($pendaftaran, $skema, $penilaian->fresh()) + [
                'form_nilai_status' => $penilaian->form_nilai_status,
            ],
        ], $penilaian->wasRecentlyCreated ? 201 : 200);
    }

    public function kirimKaprodi(Request $request, string $nim): JsonResponse
    {
        $user = $request->user();
        $dosen = $user->dosen;

        if (!$dosen) {
            return $this->gagal('Data dosen tidak ditemukan.', 404);
        }

        $pendaftaran = $this->findAdviseePendaftaran($nim, $dosen->id);
        if (!$pendaftaran || !$pendaftaran->penilaian) {
            return $this->gagal('Draft penilaian KP tidak ditemukan.', 404);
        }

        $penilaian = $pendaftaran->penilaian;
        if ($penilaian->form_nilai_status === 'TERKIRIM_STAF') {
            return $this->gagal('Form Nilai KP sudah disahkan Kaprodi.', 409);
        }

        $validated = $request->validate([
            'use_signature' => ['sometimes', 'boolean'],
        ]);

        $useSignature = array_key_exists('use_signature', $validated)
            ? (bool) $validated['use_signature']
            : (bool) $user->use_signature_form_nilai;

        $penilaian->update([
            'status' => 'DRAFT',
            'form_nilai_status' => 'MENUNGGU_TTD_KAPRODI',
        ]);

        $pendaftaran->loadMissing(['mahasiswa.user', 'pembimbing.dosen.user']);
        $this->generateDraftFormNilaiPdf(
            $pendaftaran,
            $penilaian->fresh(['skema.komponen']),
            $useSignature
        );

        return response()->json([
            'success' => true,
            'message' => 'Form Nilai KP berhasil dikirim ke Kaprodi untuk pengesahan.',
            'data' => [
                'form_nilai_status' => 'MENUNGGU_TTD_KAPRODI',
            ],
        ]);
    }

    public function deleteNilai(Request $request, string $nim): JsonResponse
    {
        $dosen = $request->user()->dosen;

        if (!$dosen) {
            return $this->gagal('Data dosen tidak ditemukan.', 404);
        }

        $pendaftaran = $this->findAdviseePendaftaran($nim, $dosen->id);
        if (!$pendaftaran) {
            return $this->gagal('Mahasiswa bimbingan tidak ditemukan.', 404);
        }

        $penilaian = $pendaftaran->penilaian;
        if ($penilaian) {
            if ($penilaian->form_nilai_status === 'TERKIRIM_STAF') {
                return $this->gagal('Nilai yang sudah disahkan Kaprodi tidak dapat dihapus.', 409);
            }

            $draftDocs = DokumenKP::where('documentable_type', PenilaianKP::class)
                ->where('documentable_id', $penilaian->id)
                ->get();

            foreach ($draftDocs as $doc) {
                if ($doc->path && Storage::disk('local')->exists($doc->path)) {
                    Storage::disk('local')->delete($doc->path);
                }
                $doc->delete();
            }

            $penilaian->delete();
        }

        return response()->json([
            'success' => true,
            'message' => 'Nilai KP berhasil dihapus.',
        ]);
    }

    private function findAdviseePendaftaran(string $nim, int $dosenId): ?PendaftaranKP
    {
        return PendaftaranKP::query()
            ->whereIn('status', ['APPROVED', 'COMPLETED'])
            ->whereHas('mahasiswa.user', fn ($q) => $q->where('nomor_induk', $nim))
            ->whereIn(
                'id',
                PembimbingKP::query()
                    ->where('dosen_id', $dosenId)
                    ->select('pendaftaran_kp_id')
            )
            ->latest('id')
            ->first();
    }

    /**
     * @param  array<string, mixed>  $rubric
     * @return array<int, array{kode: string, nilai: float}>
     */
    private function mapRubricToKomponen(string $skemaKode, array $rubric): array
    {
        $map = $skemaKode === 'kp-2019'
            ? [
                'bimbingan_tata_tulis' => 'bimbinganTataTulis',
                'presentasi' => 'presentasiHasil',
            ]
            : [
                'komunikasi' => 'komunikasi',
                'problem_solving' => 'problemSolving',
                'adaptasi' => 'adaptasi',
                'berfikir_kritis' => 'berfikirKritis',
                'kerjasama_tim' => 'kerjasamaTim',
                'kreativitas' => 'kreativitas',
            ];

        $result = [];
        foreach ($map as $kode => $rubricKey) {
            if (isset($rubric[$rubricKey]) && is_numeric($rubric[$rubricKey])) {
                $result[] = [
                    'kode' => $kode,
                    'nilai' => (float) $rubric[$rubricKey],
                ];
            }
        }

        return $result;
    }

    private function generateDraftFormNilaiPdf(
        PendaftaranKP $pendaftaran,
        PenilaianKP $penilaian,
        bool $useSignature
    ): void {
        try {
            $pdfBytes = FormNilaiKpPdf::renderBytes(
                $pendaftaran,
                null,
                $useSignature,
                false,
            );

            $nim = $pendaftaran->mahasiswa?->user?->nomor_induk ?? $pendaftaran->id;
            $fileName = "Form_Nilai_KP_{$nim}.pdf";
            $path = "kp/form-nilai/{$pendaftaran->id}_{$fileName}";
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
            // Jangan gagalkan penyimpanan nilai jika renderer PDF tidak tersedia di lingkungan lokal.
        }
    }

    private function gagal(string $pesan, int $status): JsonResponse
    {
        return response()->json(['success' => false, 'message' => $pesan], $status);
    }
}
