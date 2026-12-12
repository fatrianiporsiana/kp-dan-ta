<?php

namespace App\Support;

use App\Models\PengajuanSidangTA;
use App\Models\PenilaianSidangTA;
use App\Models\SkemaPenilaian;
use Illuminate\Support\Collection;

/**
 * Aturan penilaian ujian sidang TA (lembar BAP).
 *
 *  - Skor tiap komponen 1-5.
 *  - Nilai aspek = subtotal x 100 / (jumlah komponen aspek x 5), mis. Isi 100/70, Sikap 100/20.
 *  - Nilai penilai = 60% Isi + 40% Sikap Ilmiah.
 *  - Nilai akhir = Pembimbing 50% + penguji 50% dibagi rata (2 penguji = 25% masing-masing).
 *
 * Penilai: pembimbing utama ("Pembimbing") dan setiap penguji pada jadwal sidang.
 */
final class PenilaianSidang
{
    public const KODE_SKEMA = 'ta-sidang';

    public const SKOR_MAKS = 5;

    public const BOBOT_ASPEK = ['isi' => 60, 'sikap' => 40];

    public const BOBOT_PEMBIMBING = 50;

    public const ROMAWI = [1 => 'I', 2 => 'II', 3 => 'III', 4 => 'IV'];

    public static function skema(): SkemaPenilaian
    {
        return SkemaPenilaian::with('komponen')
            ->where('kode', self::KODE_SKEMA)
            ->firstOrFail();
    }

    /**
     * Daftar penilai sidang beserta bobotnya.
     * Relasi pendaftaranTA.pembimbing.dosen.user dan jadwal.penguji.dosen.user sebaiknya sudah dimuat.
     *
     * @return Collection<int, array{dosen_id: int, peran: string, label: string, bobot: float, nama: ?string, nomor_induk: ?string}>
     */
    public static function penilai(PengajuanSidangTA $sidang): Collection
    {
        $daftar = collect();

        $utama = $sidang->pendaftaranTA?->pembimbing->firstWhere('peran', 'utama');

        if ($utama) {
            $daftar->push([
                'dosen_id' => (int) $utama->dosen_id,
                'peran' => 'pembimbing',
                'label' => 'Pembimbing',
                'bobot' => (float) self::BOBOT_PEMBIMBING,
                'nama' => $utama->dosen?->user?->name,
                'nomor_induk' => $utama->dosen?->user?->nomor_induk,
            ]);
        }

        $penguji = $sidang->jadwal?->penguji?->sortBy('urutan')->values() ?? collect();
        $jumlah = max($penguji->count(), 1);
        $bobotPenguji = round((100 - self::BOBOT_PEMBIMBING) / $jumlah, 4);

        foreach ($penguji as $i => $item) {
            $daftar->push([
                'dosen_id' => (int) $item->dosen_id,
                'peran' => 'penguji',
                'label' => 'Penguji ' . (self::ROMAWI[$i + 1] ?? (string) ($i + 1)),
                'bobot' => $bobotPenguji,
                'nama' => $item->dosen?->user?->name,
                'nomor_induk' => $item->dosen?->user?->nomor_induk,
            ]);
        }

        return $daftar;
    }

    /**
     * Peran dosen sebagai penilai, atau null jika bukan penilai.
     *
     * @return array{dosen_id: int, peran: string, label: string, bobot: float}|null
     */
    public static function penilaiUntuk(PengajuanSidangTA $sidang, int $dosenId): ?array
    {
        return self::penilai($sidang)->firstWhere('dosen_id', $dosenId);
    }

    /**
     * Menghitung nilai satu lembar penilaian.
     *
     * @param  array<string, int>  $nilai  kode komponen => skor 1..5
     * @return array{subtotal_isi: int, subtotal_sikap: int, nilai_isi: float, nilai_sikap: float, nilai_total: float}
     */
    public static function hitung(SkemaPenilaian $skema, array $nilai): array
    {
        $subtotal = ['isi' => 0, 'sikap' => 0];
        $maks = ['isi' => 0, 'sikap' => 0];

        foreach ($skema->komponen as $komponen) {
            $aspek = $komponen->aspek === 'sikap' ? 'sikap' : 'isi';
            $subtotal[$aspek] += (int) ($nilai[$komponen->kode] ?? 0);
            $maks[$aspek] += self::SKOR_MAKS;
        }

        $nilaiIsi = $maks['isi'] > 0 ? round($subtotal['isi'] * 100 / $maks['isi'], 2) : 0.0;
        $nilaiSikap = $maks['sikap'] > 0 ? round($subtotal['sikap'] * 100 / $maks['sikap'], 2) : 0.0;

        $total = round(
            ($subtotal['isi'] * 100 / max($maks['isi'], 1)) * self::BOBOT_ASPEK['isi'] / 100
            + ($subtotal['sikap'] * 100 / max($maks['sikap'], 1)) * self::BOBOT_ASPEK['sikap'] / 100,
            2
        );

        return [
            'subtotal_isi' => $subtotal['isi'],
            'subtotal_sikap' => $subtotal['sikap'],
            'nilai_isi' => $nilaiIsi,
            'nilai_sikap' => $nilaiSikap,
            'nilai_total' => $total,
        ];
    }

    /**
     * Rekap nilai semua penilai beserta status lembarnya.
     * Relasi penilaianSidang sebaiknya sudah dimuat.
     *
     * @return Collection<int, array<string, mixed>>
     */
    public static function rekap(PengajuanSidangTA $sidang): Collection
    {
        $lembar = $sidang->penilaianSidang->keyBy('dosen_id');

        return self::penilai($sidang)->map(function (array $penilai) use ($lembar) {
            /** @var PenilaianSidangTA|null $isi */
            $isi = $lembar->get($penilai['dosen_id']);
            $terkirim = $isi?->status === 'SUBMITTED';

            return $penilai + [
                'status' => $isi?->status ?? 'BELUM',
                'nilai' => $terkirim ? $isi->nilai_total : null,
                'nilai_x_bobot' => $terkirim ? round($isi->nilai_total * $penilai['bobot'] / 100, 2) : null,
            ];
        })->values();
    }

    public static function semuaTerkirim(PengajuanSidangTA $sidang): bool
    {
        $rekap = self::rekap($sidang);

        return $rekap->isNotEmpty() && $rekap->every(fn ($baris) => $baris['status'] === 'SUBMITTED');
    }

    /**
     * Nilai akhir dari rekap (null jika belum semua penilai mengirim).
     */
    public static function nilaiAkhir(PengajuanSidangTA $sidang): ?float
    {
        if (!self::semuaTerkirim($sidang)) {
            return null;
        }

        return round(self::rekap($sidang)->sum(fn ($baris) => $baris['nilai'] * $baris['bobot'] / 100), 2);
    }

    /**
     * Semester akademik dari tanggal: Agustus - Januari = Ganjil, Februari - Juli = Genap.
     */
    public static function semester(\DateTimeInterface $tanggal): string
    {
        $bulan = (int) $tanggal->format('n');

        return ($bulan >= 8 || $bulan === 1) ? 'Ganjil' : 'Genap';
    }
}
