<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CatatanRevisiTA;
use App\Models\HasilSidangTA;
use App\Models\PengajuanSidangTA;
use App\Models\PenilaianSidangTA;
use App\Models\SkemaPenilaian;
use App\Models\User;
use App\Support\KonversiNilai;
use App\Support\LogoKampus;
use App\Support\PdfRenderer;
use App\Support\PenilaianSidang;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;

/**
 * Penilaian ujian sidang TA (lembar BAP).
 *
 * Alur:
 *  1. Pada atau setelah tanggal sidang, pembimbing utama dan setiap penguji mengisi lembar
 *     penilaiannya (skor 1-5 untuk 18 komponen) sebagai DRAFT, lalu mengirimnya (SUBMITTED).
 *  2. Setelah semua lembar terkirim, ketua sidang (pembimbing utama) menetapkan hasil:
 *     lulus tanpa revisi, lulus dengan revisi (dengan batas tanggal revisi), atau tidak lulus.
 *  3. Mahasiswa melihat hasil setelah ditetapkan. Kaprodi/sekprodi dapat membuka kunci untuk koreksi.
 */
class PenilaianSidangTAController extends Controller
{
    private const RELASI = [
        'pendaftaranTA.mahasiswa.user',
        'pendaftaranTA.pembimbing.dosen.user',
        'jadwal.penguji.dosen.user',
        'penilaianSidang',
        'hasilSidang',
        'catatanRevisi.dosen.user',
    ];

    /* =========================================================
     * DOSEN (pembimbing utama dan penguji)
     * ========================================================= */

    /**
     * Sidang yang perlu dinilai dosen ini.
     * Query opsional: ?status=BELUM|DRAFT|SUBMITTED (status lembar milik sendiri)
     */
    public function indexForDosen(Request $request): JsonResponse
    {
        $dosen = $request->user()->dosen;

        if (!$dosen) {
            return $this->gagal('Data dosen tidak ditemukan.', 404);
        }

        $validated = $request->validate([
            'status' => ['nullable', 'in:BELUM,DRAFT,SUBMITTED'],
        ]);

        $data = PengajuanSidangTA::with(self::RELASI)
            ->whereHas('jadwal')
            ->where(function ($q) use ($dosen) {
                $q->whereHas('pendaftaranTA.pembimbing', fn ($p) => $p->where('peran', 'utama')->where('dosen_id', $dosen->id))
                    ->orWhereHas('jadwal.penguji', fn ($p) => $p->where('dosen_id', $dosen->id));
            })
            ->latest('id')
            ->get()
            ->map(fn (PengajuanSidangTA $sidang) => $this->ringkasan($sidang, $dosen->id))
            ->filter(fn ($row) => empty($validated['status']) || $row['status_saya'] === $validated['status'])
            ->values()
            ->all();

        return $this->ok('Data penilaian sidang berhasil diambil.', $data);
    }

    public function showForDosen(Request $request, PengajuanSidangTA $sidang): JsonResponse
    {
        [$dosen, $penilai, $gagal] = $this->periksaPenilai($request, $sidang);

        if ($gagal) {
            return $gagal;
        }

        return $this->ok('Lembar penilaian sidang berhasil diambil.', $this->detail($sidang, $dosen->id));
    }

    /**
     * Menyimpan lembar penilaian sendiri (DRAFT).
     * Body: { "nilai": { "<kode komponen>": 1..5, ... } } (semua komponen wajib).
     */
    public function simpan(Request $request, PengajuanSidangTA $sidang): JsonResponse
    {
        [$dosen, $penilai, $gagal] = $this->periksaPenilai($request, $sidang, true);

        if ($gagal) {
            return $gagal;
        }

        $lembar = $sidang->penilaianSidang->firstWhere('dosen_id', $dosen->id);

        if ($lembar?->status === 'SUBMITTED') {
            return $this->gagal('Lembar penilaian sudah dikirim dan tidak dapat diubah.', 409);
        }

        $skema = PenilaianSidang::skema();
        $kode = $skema->komponen->pluck('kode')->all();

        $aturan = ['nilai' => ['required', 'array']];
        foreach ($kode as $k) {
            $aturan["nilai.{$k}"] = ['required', 'integer', 'min:1', 'max:' . PenilaianSidang::SKOR_MAKS];
        }

        $validated = $request->validate($aturan);

        $asing = array_diff(array_keys((array) $request->input('nilai')), $kode);

        if ($asing !== []) {
            throw ValidationException::withMessages([
                'nilai' => ['Komponen tidak dikenal: ' . implode(', ', $asing) . '.'],
            ]);
        }

        $nilai = collect($kode)->mapWithKeys(fn ($k) => [$k => (int) $validated['nilai'][$k]])->all();

        $lembar = PenilaianSidangTA::updateOrCreate(
            ['pengajuan_sidang_ta_id' => $sidang->id, 'dosen_id' => $dosen->id],
            ['peran' => $penilai['peran'], 'nilai_komponen' => $nilai, 'status' => 'DRAFT', 'submitted_at' => null]
                + PenilaianSidang::hitung($skema, $nilai)
        );

        return $this->ok(
            'Lembar penilaian disimpan sebagai draft.',
            $this->detail($sidang->fresh(), $dosen->id),
            $lembar->wasRecentlyCreated ? 201 : 200
        );
    }

    /**
     * Mengirim lembar penilaian sendiri (terkunci).
     */
    public function kirim(Request $request, PengajuanSidangTA $sidang): JsonResponse
    {
        [$dosen, , $gagal] = $this->periksaPenilai($request, $sidang, true);

        if ($gagal) {
            return $gagal;
        }

        $lembar = $sidang->penilaianSidang->firstWhere('dosen_id', $dosen->id);

        if (!$lembar) {
            return $this->gagal('Lembar penilaian belum diisi.', 409);
        }

        if ($lembar->status === 'SUBMITTED') {
            return $this->gagal('Lembar penilaian sudah dikirim.', 409);
        }

        $lembar->update(['status' => 'SUBMITTED', 'submitted_at' => now()]);

        return $this->ok('Lembar penilaian berhasil dikirim.', $this->detail($sidang->fresh(), $dosen->id));
    }

    /**
     * Ketua sidang (pembimbing utama) menetapkan hasil sidang.
     * Body: { "keputusan": "lulus_tanpa_revisi|lulus_dengan_revisi|tidak_lulus",
     *         "batas_revisi": "Y-m-d" (wajib jika lulus dengan revisi), "catatan": "..." }
     */
    public function tetapkanHasil(Request $request, PengajuanSidangTA $sidang): JsonResponse
    {
        [$dosen, $penilai, $gagal] = $this->periksaPenilai($request, $sidang, true);

        if ($gagal) {
            return $gagal;
        }

        if ($penilai['peran'] !== 'pembimbing') {
            return $this->gagal('Hanya ketua sidang (pembimbing utama) yang dapat menetapkan hasil sidang.', 403);
        }

        if ($sidang->hasilSidang) {
            return $this->gagal('Hasil sidang sudah ditetapkan.', 409);
        }

        $rekap = PenilaianSidang::rekap($sidang);
        $belum = $rekap->filter(fn ($baris) => $baris['status'] !== 'SUBMITTED')->values();

        if ($belum->isNotEmpty()) {
            return response()->json([
                'success' => false,
                'message' => 'Belum semua penilai mengirim lembar penilaian.',
                'data' => ['belum_mengirim' => $belum->map(fn ($b) => ['label' => $b['label'], 'nama' => $b['nama']])->all()],
            ], 409);
        }

        $tanggalSidang = $sidang->jadwal->tanggal->format('Y-m-d');

        $validated = $request->validate([
            'keputusan' => ['required', Rule::in(array_keys(HasilSidangTA::KEPUTUSAN))],
            'batas_revisi' => [
                'nullable',
                'required_if:keputusan,lulus_dengan_revisi',
                'date_format:Y-m-d',
                'after_or_equal:' . $tanggalSidang,
            ],
            'catatan' => ['nullable', 'string', 'max:2000'],
        ]);

        $nilaiAkhir = (float) PenilaianSidang::nilaiAkhir($sidang);
        $huruf = KonversiNilai::huruf($nilaiAkhir);

        if ($validated['keputusan'] !== 'tidak_lulus' && $huruf === null) {
            throw ValidationException::withMessages([
                'keputusan' => ['Nilai akhir di bawah 55 sehingga tidak dapat dinyatakan lulus.'],
            ]);
        }

        $hasil = HasilSidangTA::create([
            'pengajuan_sidang_ta_id' => $sidang->id,
            'nilai_akhir' => $nilaiAkhir,
            'huruf' => $huruf,
            'keputusan' => $validated['keputusan'],
            'batas_revisi' => $validated['keputusan'] === 'lulus_dengan_revisi' ? $validated['batas_revisi'] : null,
            'catatan' => $validated['catatan'] ?? null,
            'rekap' => $rekap->map(fn ($b) => [
                'dosen_id' => $b['dosen_id'],
                'label' => $b['label'],
                'nama' => $b['nama'],
                'bobot' => $b['bobot'],
                'nilai' => $b['nilai'],
                'nilai_x_bobot' => $b['nilai_x_bobot'],
            ])->all(),
            'ditetapkan_oleh' => $dosen->id,
            'finalized_at' => now(),
        ]);

        return $this->ok('Hasil sidang berhasil ditetapkan.', $this->detail($sidang->fresh(), $dosen->id), 201);
    }

    /* =========================================================
     * MAHASISWA
     * ========================================================= */

    public function hasilMahasiswa(Request $request): JsonResponse
    {
        $mahasiswa = $request->user()->mahasiswa;

        if (!$mahasiswa) {
            return $this->gagal('Data mahasiswa tidak ditemukan.', 404);
        }

        $sidang = PengajuanSidangTA::with(self::RELASI)
            ->whereHas('pendaftaranTA', fn ($q) => $q->where('mahasiswa_id', $mahasiswa->id))
            ->whereHas('jadwal')
            ->latest('id')
            ->first();

        if (!$sidang) {
            return $this->ok('Belum ada sidang yang dijadwalkan.', null);
        }

        $hasil = $sidang->hasilSidang;

        return $this->ok($hasil ? 'Hasil sidang berhasil diambil.' : 'Hasil sidang belum ditetapkan.', [
            'pengajuan_sidang_id' => $sidang->id,
            'judul_ta' => $sidang->judul_ta,
            'tanggal_sidang' => $sidang->jadwal->tanggal->format('Y-m-d'),
            'hasil_tersedia' => (bool) $hasil,
            'hasil' => $hasil ? $this->hasilData($hasil) : null,
        ]);
    }

    /* =========================================================
     * STAFF / SEKPRODI / KAPRODI
     * ========================================================= */

    /**
     * Query opsional: ?status=BELUM_LENGKAP|SIAP_DITETAPKAN|FINAL
     */
    public function indexForStaff(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['nullable', 'in:BELUM_LENGKAP,SIAP_DITETAPKAN,FINAL'],
        ]);

        $data = PengajuanSidangTA::with(self::RELASI)
            ->whereHas('jadwal')
            ->latest('id')
            ->get()
            ->map(fn (PengajuanSidangTA $sidang) => $this->ringkasan($sidang))
            ->filter(fn ($row) => empty($validated['status']) || $row['status_penilaian'] === $validated['status'])
            ->values()
            ->all();

        return $this->ok('Data penilaian sidang berhasil diambil.', $data);
    }

    public function showForStaff(PengajuanSidangTA $sidang): JsonResponse
    {
        if (!$sidang->jadwal()->exists()) {
            return $this->gagal('Pengajuan sidang ini belum memiliki jadwal.', 404);
        }

        return $this->ok('Data penilaian sidang berhasil diambil.', $this->detail($sidang, null, true));
    }

    /**
     * Membuka kunci penilaian (kaprodi/sekprodi): hasil dihapus dan semua lembar kembali DRAFT.
     */
    public function bukaKunci(PengajuanSidangTA $sidang): JsonResponse
    {
        $adaTerkirim = $sidang->penilaianSidang()->where('status', 'SUBMITTED')->exists();

        if (!$sidang->hasilSidang()->exists() && !$adaTerkirim) {
            return $this->gagal('Tidak ada penilaian yang terkunci.', 409);
        }

        DB::transaction(function () use ($sidang) {
            $sidang->hasilSidang()->delete();
            $sidang->penilaianSidang()->update(['status' => 'DRAFT', 'submitted_at' => null]);
        });

        return $this->ok(
            'Kunci penilaian dibuka. Penilai dapat mengubah lembar penilaiannya kembali.',
            $this->detail($sidang->fresh(), null, true)
        );
    }

    /**
     * Berita acara sidang (BAP) dalam PDF.
     */
    public function pdf(PengajuanSidangTA $sidang): Response|JsonResponse
    {
        if (!$sidang->jadwal()->exists()) {
            return $this->gagal('Pengajuan sidang ini belum memiliki jadwal.', 404);
        }

        $sidang->load(self::RELASI);

        $skema = PenilaianSidang::skema();
        $ta = $sidang->pendaftaranTA;
        $mahasiswa = $ta->mahasiswa?->user;
        $tanggal = $sidang->jadwal->tanggal;
        $hasil = $sidang->hasilSidang;
        $lembar = $sidang->penilaianSidang->keyBy('dosen_id');
        $catatan = $sidang->catatanRevisi->keyBy('dosen_id');

        $pembimbing = $ta->pembimbing;
        $rekap = PenilaianSidang::rekap($sidang);

        $data = [
            'logo' => LogoKampus::dataUri(),
            'prodi' => config('prodi.nama'),
            'universitas' => config('prodi.universitas'),
            'alamatProdi' => config('prodi.alamat'),
            'teleponProdi' => config('prodi.telepon'),
            'websiteProdi' => config('prodi.website'),
            'kota' => config('prodi.kota'),
            'namaKaprodi' => $this->namaKaprodi(),
            'semester' => PenilaianSidang::semester($tanggal),
            'mahasiswa' => $mahasiswa,
            'sidang' => $sidang,
            'ta' => $ta,
            'pembimbing1' => $pembimbing->firstWhere('peran', 'utama')?->dosen?->user?->name,
            'pembimbing2' => $pembimbing->firstWhere('peran', 'co')?->dosen?->user?->name,
            'penguji' => $sidang->jadwal->penguji->sortBy('urutan')->values()->map(fn ($p) => $p->dosen?->user?->name)->all(),
            'hari' => $tanggal->copy()->locale('id')->translatedFormat('l'),
            'tanggalSidang' => $this->tanggalIndonesia($tanggal),
            'tanggalLahir' => $ta->tanggal_lahir ? $this->tanggalIndonesia($ta->tanggal_lahir) : '',
            'rekap' => $rekap,
            'nilaiAkhir' => $hasil?->nilai_akhir ?? PenilaianSidang::nilaiAkhir($sidang),
            'hasil' => $hasil,
            'keputusan' => HasilSidangTA::KEPUTUSAN,
            'batasRevisi' => $hasil?->batas_revisi ? $this->tanggalIndonesia($hasil->batas_revisi) : null,
            'skala' => KonversiNilai::SKALA,
            'skema' => $skema,
            'lembar' => $rekap->map(function ($b) use ($lembar) {
                $isi = $lembar->get($b['dosen_id']);

                return $b + ['lembar' => $isi];
            })->all(),
            'bab' => CatatanRevisiTA::BAB,
            'perbaikan' => $rekap->filter(fn ($b) => $b['peran'] === 'penguji')->map(function ($b) use ($catatan) {
                $c = $catatan->get($b['dosen_id']);
                $perBab = (array) ($c?->per_bab ?? []);

                if ($c?->catatan) {
                    $perBab['umum'] = trim(($perBab['umum'] ?? '') . "\n" . $c->catatan);
                }

                return $b + ['per_bab' => $perBab];
            })->values()->all(),
            'draft' => !$hasil,
        ];

        return PdfRenderer::unduh(
            'pdf.bap-sidang-ta',
            $data,
            'BAP_Sidang_' . ($mahasiswa?->nomor_induk ?? $sidang->id) . '.pdf'
        );
    }

    /* =========================================================
     * HELPER
     * ========================================================= */

    /**
     * @return array{0: \App\Models\Dosen|null, 1: array|null, 2: JsonResponse|null}
     */
    private function periksaPenilai(Request $request, PengajuanSidangTA $sidang, bool $untukMengubah = false): array
    {
        $dosen = $request->user()->dosen;

        if (!$dosen) {
            return [null, null, $this->gagal('Data dosen tidak ditemukan.', 404)];
        }

        $sidang->load(self::RELASI);

        if (!$sidang->jadwal) {
            return [$dosen, null, $this->gagal('Pengajuan sidang ini belum memiliki jadwal.', 404)];
        }

        $penilai = PenilaianSidang::penilaiUntuk($sidang, $dosen->id);

        if (!$penilai) {
            return [$dosen, null, $this->gagal('Kamu bukan penilai pada sidang ini.', 403)];
        }

        if ($untukMengubah) {
            if ($sidang->jadwal->tanggal->copy()->startOfDay()->greaterThan(now()->startOfDay())) {
                return [$dosen, $penilai, $this->gagal('Penilaian baru dapat dilakukan pada atau setelah tanggal sidang.', 409)];
            }

            if ($sidang->hasilSidang) {
                return [$dosen, $penilai, $this->gagal('Hasil sidang sudah ditetapkan, penilaian terkunci.', 409)];
            }
        }

        return [$dosen, $penilai, null];
    }

    private function statusPenilaian(PengajuanSidangTA $sidang): string
    {
        if ($sidang->hasilSidang) {
            return 'FINAL';
        }

        return PenilaianSidang::semuaTerkirim($sidang) ? 'SIAP_DITETAPKAN' : 'BELUM_LENGKAP';
    }

    /**
     * @return array<string, mixed>
     */
    private function ringkasan(PengajuanSidangTA $sidang, ?int $dosenId = null): array
    {
        $user = $sidang->pendaftaranTA?->mahasiswa?->user;

        $row = [
            'pengajuan_sidang_id' => $sidang->id,
            'mahasiswa' => $user ? ['nomor_induk' => $user->nomor_induk, 'name' => $user->name] : null,
            'judul_ta' => $sidang->judul_ta,
            'jalur' => $sidang->pendaftaranTA?->jalur,
            'tanggal_sidang' => $sidang->jadwal?->tanggal?->format('Y-m-d'),
            'status_penilaian' => $this->statusPenilaian($sidang),
            'jumlah_penilai' => PenilaianSidang::penilai($sidang)->count(),
            'jumlah_terkirim' => PenilaianSidang::rekap($sidang)->where('status', 'SUBMITTED')->count(),
        ];

        if ($dosenId !== null) {
            $penilai = PenilaianSidang::penilaiUntuk($sidang, $dosenId);
            $row['peran_saya'] = $penilai['label'] ?? null;
            $row['ketua_sidang'] = ($penilai['peran'] ?? null) === 'pembimbing';
            $row['status_saya'] = $sidang->penilaianSidang->firstWhere('dosen_id', $dosenId)?->status ?? 'BELUM';
        }

        return $row;
    }

    /**
     * @return array<string, mixed>
     */
    private function detail(PengajuanSidangTA $sidang, ?int $dosenId, bool $semua = false): array
    {
        $sidang->loadMissing(self::RELASI);

        $skema = PenilaianSidang::skema();
        $rekap = PenilaianSidang::rekap($sidang);
        $penilai = $dosenId ? PenilaianSidang::penilaiUntuk($sidang, $dosenId) : null;
        $ketua = ($penilai['peran'] ?? null) === 'pembimbing';

        $data = $this->ringkasan($sidang, $dosenId) + [
            'skema' => $this->skemaData($skema),
        ];

        if ($dosenId) {
            $data['penilaian_saya'] = $this->lembarData($sidang->penilaianSidang->firstWhere('dosen_id', $dosenId));
        }

        if ($ketua || $semua) {
            $data['rekap'] = $rekap->all();
            $data['nilai_akhir_sementara'] = PenilaianSidang::nilaiAkhir($sidang);
        }

        if ($semua) {
            $data['lembar'] = $rekap->map(fn ($b) => $b + [
                'lembar' => $this->lembarData($sidang->penilaianSidang->firstWhere('dosen_id', $b['dosen_id'])),
            ])->all();
        }

        $data['hasil'] = $sidang->hasilSidang ? $this->hasilData($sidang->hasilSidang) : null;

        return $data;
    }

    private function skemaData(SkemaPenilaian $skema): array
    {
        return [
            'kode' => $skema->kode,
            'nama' => $skema->nama,
            'keterangan' => $skema->keterangan,
            'bobot_aspek' => PenilaianSidang::BOBOT_ASPEK,
            'komponen' => $skema->komponen->map(fn ($k) => [
                'kode' => $k->kode,
                'nama' => $k->nama,
                'aspek' => $k->aspek,
                'kelompok' => $k->kelompok,
                'deskripsi_skor' => $k->deskripsi_skor,
            ])->values()->all(),
        ];
    }

    private function lembarData(?PenilaianSidangTA $lembar): ?array
    {
        if (!$lembar) {
            return null;
        }

        return [
            'status' => $lembar->status,
            'nilai' => $lembar->nilai_komponen,
            'subtotal_isi' => $lembar->subtotal_isi,
            'subtotal_sikap' => $lembar->subtotal_sikap,
            'nilai_isi' => $lembar->nilai_isi,
            'nilai_sikap' => $lembar->nilai_sikap,
            'nilai_total' => $lembar->nilai_total,
            'submitted_at' => $lembar->submitted_at,
            'updated_at' => $lembar->updated_at,
        ];
    }

    private function hasilData(HasilSidangTA $hasil): array
    {
        return [
            'keputusan' => $hasil->keputusan,
            'keputusan_label' => HasilSidangTA::KEPUTUSAN[$hasil->keputusan] ?? $hasil->keputusan,
            'nilai_akhir' => $hasil->nilai_akhir,
            'huruf' => $hasil->huruf,
            'batas_revisi' => $hasil->batas_revisi?->format('Y-m-d'),
            'catatan' => $hasil->catatan,
            'rekap' => $hasil->rekap,
            'finalized_at' => $hasil->finalized_at,
        ];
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

    private function ok(string $pesan, mixed $data, int $status = 200): JsonResponse
    {
        return response()->json(['success' => true, 'message' => $pesan, 'data' => $data], $status);
    }

    private function gagal(string $pesan, int $status): JsonResponse
    {
        return response()->json(['success' => false, 'message' => $pesan], $status);
    }
}
