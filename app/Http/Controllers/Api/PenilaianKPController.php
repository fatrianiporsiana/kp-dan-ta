<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PembimbingKP;
use App\Models\PendaftaranKP;
use App\Models\PenilaianKP;
use App\Models\SkemaPenilaian;
use App\Support\KonversiNilai;
use App\Support\PenilaianKPPresenter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Penilaian KP di web.
 *
 * - Skema dipilih otomatis dari angkatan mahasiswa (kp-2019 atau kp-2024) dan
 *   tetap mengikuti skema yang tersimpan setelah penilaian dibuat.
 * - Nilai diisi manual oleh dosen pembimbing KP: DRAFT (bisa diubah) -> FINAL (terkunci).
 * - Mahasiswa melihat nilai setelah FINAL. Kaprodi/sekprodi bisa membuka kunci untuk koreksi.
 */
class PenilaianKPController extends Controller
{
    private const RELASI = [
        'mahasiswa:id,user_id',
        'mahasiswa.user:id,name,nomor_induk,email',
        'pembimbing:id,pendaftaran_kp_id,dosen_id',
        'pembimbing.dosen:id,user_id',
        'pembimbing.dosen.user:id,name',
        'penilaian.skema.komponen',
        'penyelesaian:id,pendaftaran_kp_id,status,tahap',
    ];

    /* =========================================================
     * UMUM
     * ========================================================= */

    /**
     * Daftar skema penilaian beserta komponennya (untuk membangun formulir).
     */
    public function skema(): JsonResponse
    {
        $data = SkemaPenilaian::with('komponen')->orderBy('id')->get()
            ->map(fn (SkemaPenilaian $s) => [
                'kode' => $s->kode,
                'nama' => $s->nama,
                'modul' => $s->modul,
                'angkatan_mulai' => $s->angkatan_mulai,
                'angkatan_sampai' => $s->angkatan_sampai,
                'keterangan' => $s->keterangan,
                'komponen' => $s->komponen->map(fn ($k) => [
                    'kode' => $k->kode,
                    'nama' => $k->nama,
                    'aspek' => $k->aspek,
                    'kelompok' => $k->kelompok,
                    'bobot' => $k->bobot,
                    'deskripsi_skor' => $k->deskripsi_skor,
                ])->values()->all(),
            ])
            ->values()
            ->all();

        return response()->json([
            'success' => true,
            'message' => 'Data skema penilaian berhasil diambil.',
            'data' => $data,
        ]);
    }

    /* =========================================================
     * MAHASISWA
     * ========================================================= */

    public function showForMahasiswa(Request $request): JsonResponse
    {
        $mahasiswa = $request->user()->mahasiswa;

        if (!$mahasiswa) {
            return $this->gagal('Data mahasiswa tidak ditemukan.', 404);
        }

        $pendaftaran = PendaftaranKP::with(self::RELASI)
            ->where('mahasiswa_id', $mahasiswa->id)
            ->whereIn('status', ['APPROVED', 'COMPLETED'])
            ->latest('id')
            ->first();

        if (!$pendaftaran) {
            return response()->json([
                'success' => true,
                'message' => 'Belum ada KP yang disetujui.',
                'data' => null,
            ]);
        }

        $penilaian = $pendaftaran->penilaian;
        $final = $penilaian?->status === 'FINAL';

        return response()->json([
            'success' => true,
            'message' => $final ? 'Nilai KP berhasil diambil.' : 'Nilai KP belum tersedia.',
            'data' => PenilaianKPPresenter::data($pendaftaran, $this->skemaUntuk($pendaftaran), $penilaian, $final)
                + ['nilai_tersedia' => $final],
        ]);
    }

    /* =========================================================
     * DOSEN PEMBIMBING
     * ========================================================= */

    /**
     * Mahasiswa KP bimbingan beserta status penilaiannya.
     * Query opsional: ?status=BELUM|DRAFT|FINAL
     */
    public function indexForDosen(Request $request): JsonResponse
    {
        $dosen = $request->user()->dosen;

        if (!$dosen) {
            return $this->gagal('Data dosen tidak ditemukan.', 404);
        }

        $validated = $request->validate([
            'status' => ['nullable', 'in:BELUM,DRAFT,FINAL'],
        ]);

        $query = PendaftaranKP::with(self::RELASI)
            ->where('status', 'APPROVED')
            ->whereHas('pembimbing', fn ($q) => $q->where('dosen_id', $dosen->id))
            ->latest('id');

        $this->filterStatus($query, $validated['status'] ?? null);

        return response()->json([
            'success' => true,
            'message' => 'Data penilaian KP berhasil diambil.',
            'data' => $query->get()
                ->map(fn (PendaftaranKP $p) => PenilaianKPPresenter::data($p, $this->skemaUntuk($p), $p->penilaian))
                ->values()
                ->all(),
        ]);
    }

    public function showForDosen(Request $request, PendaftaranKP $pendaftaran): JsonResponse
    {
        [$dosen, $skema, $gagal] = $this->periksaDosen($request, $pendaftaran);

        if ($gagal) {
            return $gagal;
        }

        return response()->json([
            'success' => true,
            'message' => 'Formulir nilai KP berhasil diambil.',
            'data' => PenilaianKPPresenter::data($pendaftaran, $skema, $pendaftaran->penilaian),
        ]);
    }

    /**
     * Menyimpan nilai (DRAFT). Body:
     *  { "nilai": {"<kode komponen>": 0-100, ...}, "status_khusus": null|"T"|"E",
     *    "catatan": "...", "tanggal_penyerahan_laporan": "Y-m-d", "batas_waktu_bimbingan": "Y-m-d" }
     * Jika status_khusus diisi, nilai komponen boleh dikosongkan dan huruf = T/E.
     */
    public function simpan(Request $request, PendaftaranKP $pendaftaran): JsonResponse
    {
        [$dosen, $skema, $gagal] = $this->periksaDosen($request, $pendaftaran);

        if ($gagal) {
            return $gagal;
        }

        if ($belumSiap = $this->penyelesaianSiapDinilai($pendaftaran)) {
            return $belumSiap;
        }

        if ($pendaftaran->penilaian?->status === 'FINAL') {
            return $this->gagal('Nilai sudah final dan tidak dapat diubah.', 409);
        }

        $kodeKomponen = $skema->komponen->pluck('kode')->all();
        $adaStatusKhusus = $request->filled('status_khusus');

        $aturan = [
            'status_khusus' => ['nullable', 'in:T,E'],
            'nilai' => [Rule::requiredIf(!$adaStatusKhusus), 'nullable', 'array'],
            'catatan' => ['nullable', 'string', 'max:2000'],
            'tanggal_penyerahan_laporan' => ['nullable', 'date_format:Y-m-d'],
            'batas_waktu_bimbingan' => ['nullable', 'date_format:Y-m-d'],
        ];

        foreach ($kodeKomponen as $kode) {
            $aturan["nilai.{$kode}"] = [Rule::requiredIf(!$adaStatusKhusus), 'nullable', 'numeric', 'min:0', 'max:100'];
        }

        $validated = $request->validate($aturan);

        // Diperiksa dari input mentah: hasil validate() sudah membuang kunci yang tidak punya aturan.
        $nilaiMasuk = $request->input('nilai');
        $asing = is_array($nilaiMasuk) ? array_diff(array_keys($nilaiMasuk), $kodeKomponen) : [];

        if ($asing !== []) {
            throw ValidationException::withMessages([
                'nilai' => ['Komponen tidak dikenal: ' . implode(', ', $asing) . '.'],
            ]);
        }

        $nilai = collect($kodeKomponen)
            ->filter(fn ($kode) => isset($validated['nilai'][$kode]))
            ->map(fn ($kode) => ['kode' => $kode, 'nilai' => (float) $validated['nilai'][$kode]])
            ->values()
            ->all();

        if ($adaStatusKhusus) {
            $nilaiAkhir = null;
            $huruf = $validated['status_khusus'];
        } else {
            $nilaiAkhir = KonversiNilai::rataBerbobot(
                collect($nilai)->pluck('nilai', 'kode')->all(),
                $skema->komponen->pluck('bobot', 'kode')->all()
            );
            $huruf = KonversiNilai::huruf($nilaiAkhir);
        }

        $penilaian = PenilaianKP::updateOrCreate(
            ['pendaftaran_kp_id' => $pendaftaran->id],
            [
                'skema_penilaian_id' => $skema->id,
                'dosen_id' => $dosen->id,
                'nilai_komponen' => $nilai,
                'nilai_akhir' => $nilaiAkhir,
                'huruf' => $huruf,
                'status_khusus' => $validated['status_khusus'] ?? null,
                'catatan' => $validated['catatan'] ?? null,
                'tanggal_penyerahan_laporan' => $validated['tanggal_penyerahan_laporan'] ?? null,
                'batas_waktu_bimbingan' => $validated['batas_waktu_bimbingan'] ?? null,
                'status' => 'DRAFT',
                'finalized_at' => null,
            ]
        );

        $pendaftaran->load(self::RELASI);

        return response()->json([
            'success' => true,
            'message' => 'Nilai KP berhasil disimpan sebagai draft.',
            'data' => PenilaianKPPresenter::data($pendaftaran, $skema, $penilaian->fresh()),
        ], $penilaian->wasRecentlyCreated ? 201 : 200);
    }

    /**
     * Mengunci nilai (FINAL). Setelah final, mahasiswa bisa melihat nilainya.
     */
    public function finalkan(Request $request, PendaftaranKP $pendaftaran): JsonResponse
    {
        [$dosen, $skema, $gagal] = $this->periksaDosen($request, $pendaftaran);

        if ($gagal) {
            return $gagal;
        }

        if ($belumSiap = $this->penyelesaianSiapDinilai($pendaftaran)) {
            return $belumSiap;
        }

        $penilaian = $pendaftaran->penilaian;

        if (!$penilaian) {
            return $this->gagal('Nilai belum diisi.', 409);
        }

        if ($penilaian->status === 'FINAL') {
            return $this->gagal('Nilai sudah final.', 409);
        }

        $penilaian->update(['status' => 'FINAL', 'finalized_at' => now()]);

        $pendaftaran->load(self::RELASI);

        return response()->json([
            'success' => true,
            'message' => 'Nilai KP telah difinalkan.',
            'data' => PenilaianKPPresenter::data($pendaftaran, $skema, $penilaian->fresh()),
        ]);
    }

    /* =========================================================
     * STAFF / SEKPRODI / KAPRODI
     * ========================================================= */

    /**
     * Query opsional: ?status=BELUM|DRAFT|FINAL, ?skema=kp-2019|kp-2024
     */
    public function indexForStaff(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['nullable', 'in:BELUM,DRAFT,FINAL'],
            'skema' => ['nullable', 'string', 'exists:skema_penilaians,kode'],
        ]);

        $query = PendaftaranKP::with(self::RELASI)
            ->where('status', 'APPROVED')
            ->latest('id');

        $this->filterStatus($query, $validated['status'] ?? null);

        $data = $query->get()
            ->map(function (PendaftaranKP $p) {
                $tampilkanNilai = $this->isPenyelesaianDisetujui($p) && $p->penilaian?->status === 'FINAL';

                return PenilaianKPPresenter::data($p, $this->skemaUntuk($p), $p->penilaian, $tampilkanNilai);
            });

        if (!empty($validated['skema'])) {
            $data = $data->filter(fn ($row) => ($row['skema']['kode'] ?? null) === $validated['skema']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Data penilaian KP berhasil diambil.',
            'data' => $data->values()->all(),
        ]);
    }

    public function showForStaff(PendaftaranKP $pendaftaran): JsonResponse
    {
        $pendaftaran->load(self::RELASI);
        $tampilkanNilai = $this->isPenyelesaianDisetujui($pendaftaran)
            && $pendaftaran->penilaian?->status === 'FINAL';

        return response()->json([
            'success' => true,
            'message' => 'Data penilaian KP berhasil diambil.',
            'data' => PenilaianKPPresenter::data(
                $pendaftaran,
                $this->skemaUntuk($pendaftaran),
                $pendaftaran->penilaian,
                $tampilkanNilai
            ),
        ]);
    }

    /**
     * Membuka kunci nilai final untuk koreksi (khusus kaprodi dan sekprodi).
     */
    public function bukaKunci(PendaftaranKP $pendaftaran): JsonResponse
    {
        $penilaian = $pendaftaran->penilaian;

        if ($penilaian?->status !== 'FINAL') {
            return $this->gagal('Nilai belum final.', 409);
        }

        $penilaian->update(['status' => 'DRAFT', 'finalized_at' => null]);

        $pendaftaran->load(self::RELASI);

        return response()->json([
            'success' => true,
            'message' => 'Kunci nilai dibuka. Dosen pembimbing dapat mengubah nilai kembali.',
            'data' => PenilaianKPPresenter::data($pendaftaran, $this->skemaUntuk($pendaftaran), $penilaian->fresh()),
        ]);
    }

    /* =========================================================
     * HELPER
     * ========================================================= */

    /**
     * Skema yang dipakai: skema tersimpan jika sudah ada penilaian, selain itu dari angkatan.
     */
    private function skemaUntuk(PendaftaranKP $pendaftaran): ?SkemaPenilaian
    {
        return $pendaftaran->penilaian?->skema ?? SkemaPenilaian::untukKp($pendaftaran->angkatan);
    }

    private function filterStatus($query, ?string $status): void
    {
        match ($status) {
            'BELUM' => $query->whereDoesntHave('penilaian'),
            'DRAFT', 'FINAL' => $query->whereHas('penilaian', fn ($q) => $q->where('status', $status)),
            default => null,
        };
    }

    /**
     * @return array{0: \App\Models\Dosen|null, 1: SkemaPenilaian|null, 2: JsonResponse|null}
     */
    private function periksaDosen(Request $request, PendaftaranKP $pendaftaran): array
    {
        $dosen = $request->user()->dosen;

        if (!$dosen) {
            return [null, null, $this->gagal('Data dosen tidak ditemukan.', 404)];
        }

        $pembimbing = PembimbingKP::where('pendaftaran_kp_id', $pendaftaran->id)
            ->where('dosen_id', $dosen->id)
            ->exists();

        if (!$pembimbing) {
            return [$dosen, null, $this->gagal('Kamu bukan dosen pembimbing KP mahasiswa ini.', 403)];
        }

        if ($pendaftaran->status !== 'APPROVED') {
            return [$dosen, null, $this->gagal('Pendaftaran KP ini belum disetujui.', 409)];
        }

        $pendaftaran->load(self::RELASI);
        $skema = $this->skemaUntuk($pendaftaran);

        if (!$skema) {
            return [$dosen, null, $this->gagal(
                'Angkatan mahasiswa belum diisi, sehingga format penilaian belum dapat ditentukan.',
                409
            )];
        }

        return [$dosen, $skema, null];
    }

    private function isPenyelesaianDisetujui(PendaftaranKP $pendaftaran): bool
    {
        $rows = $pendaftaran->relationLoaded('penyelesaian')
            ? $pendaftaran->penyelesaian->keyBy('tahap')
            : $pendaftaran->penyelesaian()->get()->keyBy('tahap');

        $tahap1Ok = $rows->get(1)?->status === 'APPROVED';
        $tahap2Ok = in_array($rows->get(2)?->status, ['APPROVED', 'COMPLETED'], true);

        return $tahap1Ok && $tahap2Ok;
    }

    private function penyelesaianSiapDinilai(PendaftaranKP $pendaftaran): ?JsonResponse
    {
        if (!$this->isPenyelesaianDisetujui($pendaftaran)) {
            return $this->gagal(
                'Penilaian KP hanya dapat diinput setelah Penyelesaian Tahap 1 dan Tahap 2 disetujui Staf.',
                403
            );
        }

        return null;
    }

    private function gagal(string $pesan, int $status): JsonResponse
    {
        return response()->json(['success' => false, 'message' => $pesan], $status);
    }
}
