<?php

namespace App\Support;

use App\Models\PendaftaranKP;
use App\Models\PenilaianKP;
use App\Models\SkemaPenilaian;

/**
 * Menyusun data formulir nilai KP untuk dosen, staff, dan mahasiswa.
 */
final class PenilaianKPPresenter
{
    /**
     * @param  bool  $tampilkanNilai  false untuk mahasiswa selama nilai belum final
     * @return array<string, mixed>
     */
    public static function data(
        PendaftaranKP $pendaftaran,
        ?SkemaPenilaian $skema,
        ?PenilaianKP $penilaian,
        bool $tampilkanNilai = true
    ): array {
        $mahasiswa = $pendaftaran->mahasiswa?->user;
        $pembimbing = $pendaftaran->pembimbing?->dosen?->user;
        $status = $penilaian?->status ?? 'BELUM';

        $data = [
            'pendaftaran_kp_id' => $pendaftaran->id,
            'mahasiswa' => $mahasiswa ? [
                'id' => $pendaftaran->mahasiswa->id,
                'nomor_induk' => $mahasiswa->nomor_induk,
                'name' => $mahasiswa->name,
            ] : null,
            'angkatan' => $pendaftaran->angkatan,
            'judul_kp' => $pendaftaran->judul_kp,
            'jenis_kp' => $pendaftaran->jenis_kp,
            'nama_perusahaan' => $pendaftaran->nama_perusahaan,
            'kota' => $pendaftaran->kota,
            'pembimbing_lapangan' => $pendaftaran->pembimbing_lapangan,
            'pembimbing' => $pembimbing ? [
                'id' => $pendaftaran->pembimbing->dosen->id,
                'nomor_induk' => $pembimbing->nomor_induk,
                'name' => $pembimbing->name,
            ] : null,
            'skema' => $skema ? [
                'kode' => $skema->kode,
                'nama' => $skema->nama,
                'keterangan' => $skema->keterangan,
                'komponen' => $skema->komponen->map(fn ($k) => [
                    'kode' => $k->kode,
                    'nama' => $k->nama,
                    'bobot' => $k->bobot,
                ])->values()->all(),
            ] : null,
            'status' => $status,
        ];

        if (!$penilaian || !$tampilkanNilai) {
            $data['penilaian'] = null;

            return $data;
        }

        $nilaiPerKode = collect($penilaian->nilai_komponen ?? [])->pluck('nilai', 'kode');

        $data['penilaian'] = [
            'nilai_komponen' => $skema
                ? $skema->komponen->map(fn ($k) => [
                    'kode' => $k->kode,
                    'nama' => $k->nama,
                    'bobot' => $k->bobot,
                    'nilai' => isset($nilaiPerKode[$k->kode]) ? (float) $nilaiPerKode[$k->kode] : null,
                ])->values()->all()
                : [],
            'nilai_akhir' => $penilaian->nilai_akhir,
            'huruf' => $penilaian->huruf,
            'status_khusus' => $penilaian->status_khusus,
            'catatan' => $penilaian->catatan,
            'tanggal_penyerahan_laporan' => $penilaian->tanggal_penyerahan_laporan?->format('Y-m-d'),
            'batas_waktu_bimbingan' => $penilaian->batas_waktu_bimbingan?->format('Y-m-d'),
            'form_nilai_status' => $penilaian->form_nilai_status,
            'signed_by_kaprodi' => $penilaian->signed_by_kaprodi,
            'kaprodi_signed_at' => $penilaian->kaprodi_signed_at?->toIso8601String(),
            'finalized_at' => $penilaian->finalized_at,
            'updated_at' => $penilaian->updated_at,
        ];

        return $data;
    }
}
