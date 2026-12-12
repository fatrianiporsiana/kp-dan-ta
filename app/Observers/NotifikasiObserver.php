<?php

namespace App\Observers;

use App\Models\CatatanRevisiTA;
use App\Models\HasilSidangTA;
use App\Models\JadwalSidangTA;
use App\Models\LogbookKP;
use App\Models\PembimbingKP;
use App\Models\PembimbingTA;
use App\Models\PendaftaranKP;
use App\Models\PendaftaranTA;
use App\Models\PengajuanSidangTA;
use App\Models\PengujiTA;
use App\Models\PenilaianKP;
use App\Models\PenilaianSidangTA;
use App\Models\PenyelesaianKP;
use App\Models\PerpanjanganKP;
use App\Models\PerpanjanganTA;
use App\Models\RevisiSidangTA;
use App\Support\Notifier;
use App\Support\PenilaianSidang;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;
use Throwable;

/**
 * Membuat notifikasi dalam aplikasi dari perubahan data (tanpa mengubah controller).
 *
 * Setiap handler dibungkus try/catch: kegagalan hanya dicatat di log dan
 * tidak pernah membatalkan penyimpanan data.
 */
class NotifikasiObserver
{
    public function created(Model $model): void
    {
        $this->aman(function () use ($model) {
            match (true) {
                $model instanceof PendaftaranKP => $this->kpPendaftaranBaru($model),
                $model instanceof PembimbingKP => $this->kpPembimbingDitetapkan($model),
                $model instanceof LogbookKP => $this->kpLogbookBaru($model),
                $model instanceof PenyelesaianKP => $this->kpPenyelesaianDikirim($model),
                $model instanceof PembimbingTA => $this->taPembimbingDitetapkan($model),
                $model instanceof JadwalSidangTA => $this->jadwalDitetapkan($model),
                $model instanceof PengujiTA => $this->pengujiDitugaskan($model),
                $model instanceof RevisiSidangTA => $this->revisiNaskahBaru($model),
                $model instanceof CatatanRevisiTA => $this->revisiCatatan($model, 'revisi.catatan_baru', 'menambahkan'),
                $model instanceof HasilSidangTA => $this->hasilSidangDitetapkan($model),
                default => null,
            };
        });
    }

    public function updated(Model $model): void
    {
        $this->aman(function () use ($model) {
            match (true) {
                $model instanceof PendaftaranKP => $this->kpPendaftaranDiubah($model),
                $model instanceof LogbookKP => $this->kpLogbookDiubah($model),
                $model instanceof PerpanjanganKP => $this->perpanjanganDiubah($model, 'kp'),
                $model instanceof PenyelesaianKP => $this->kpPenyelesaianDiubah($model),
                $model instanceof PendaftaranTA => $this->taPendaftaranDiubah($model),
                $model instanceof PerpanjanganTA => $this->perpanjanganDiubah($model, 'ta'),
                $model instanceof PengajuanSidangTA => $this->sidangDiubah($model),
                $model instanceof JadwalSidangTA => $this->jadwalDiubah($model),
                $model instanceof RevisiSidangTA => $this->revisiNaskahDiubah($model),
                $model instanceof CatatanRevisiTA => $model->wasChanged(['catatan', 'per_bab'])
                    ? $this->revisiCatatan($model, 'revisi.catatan_diperbarui', 'memperbarui')
                    : null,
                $model instanceof PenilaianKP => $this->penilaianKpDiubah($model),
                $model instanceof PenilaianSidangTA => $this->penilaianSidangDiubah($model),
                default => null,
            };
        });
    }

    public function deleting(Model $model): void
    {
        $this->aman(function () use ($model) {
            if ($model instanceof JadwalSidangTA) {
                $this->jadwalDibatalkan($model);
            }
        });
    }

    private function aman(callable $aksi): void
    {
        try {
            $aksi();
        } catch (Throwable $e) {
            report($e);
        }
    }

    /*
     * =========================================================
     * KP
     * =========================================================
     */

    private function kpPendaftaranBaru(PendaftaranKP $p): void
    {
        if ($p->status !== 'PENDING') {
            return;
        }

        Notifier::kirim(
            Notifier::staff(),
            'pendaftaran_kp.dikirim',
            'Pendaftaran KP baru',
            Notifier::namaMahasiswa($p->mahasiswa_id) . ' mengajukan pendaftaran KP.',
            'kp',
            'pendaftaran_kp',
            $p->id
        );
    }

    private function kpPendaftaranDiubah(PendaftaranKP $p): void
    {
        if (!$p->wasChanged('status')) {
            return;
        }

        $mahasiswa = Notifier::mahasiswaUser($p->mahasiswa_id);

        if ($p->status === 'APPROVED') {
            Notifier::kirim(
                $mahasiswa,
                'pendaftaran_kp.disetujui',
                'Pendaftaran KP disetujui',
                'Pendaftaran KP kamu telah disetujui. Dosen pembimbing akan ditetapkan oleh staff.',
                'kp',
                'pendaftaran_kp',
                $p->id
            );
        } elseif ($p->status === 'REJECTED') {
            Notifier::kirim(
                $mahasiswa,
                'pendaftaran_kp.ditolak',
                'Pendaftaran KP ditolak',
                'Pendaftaran KP kamu ditolak.' . Notifier::catatan($p->catatan),
                'kp',
                'pendaftaran_kp',
                $p->id
            );
        }
    }

    private function kpPembimbingDitetapkan(PembimbingKP $m): void
    {
        $p = PendaftaranKP::find($m->pendaftaran_kp_id);

        if (!$p) {
            return;
        }

        $dosen = Notifier::dosenUser($m->dosen_id);

        Notifier::kirim(
            Notifier::mahasiswaUser($p->mahasiswa_id),
            'pembimbing_kp.ditetapkan',
            'Dosen pembimbing KP ditetapkan',
            'Dosen pembimbing kamu: ' . ($dosen?->name ?? '-') . '.',
            'kp',
            'pendaftaran_kp',
            $p->id
        );

        Notifier::kirim(
            $dosen,
            'pembimbing_kp.ditugaskan',
            'Kamu ditetapkan sebagai pembimbing KP',
            'Mahasiswa bimbingan: ' . Notifier::namaMahasiswa($p->mahasiswa_id) . '.',
            'kp',
            'pendaftaran_kp',
            $p->id
        );
    }

    private function kpPembimbingUser(int $pendaftaranKpId): ?\App\Models\User
    {
        $pembimbing = PembimbingKP::where('pendaftaran_kp_id', $pendaftaranKpId)->first();

        return Notifier::dosenUser($pembimbing?->dosen_id);
    }

    private function kpMahasiswaId(int $pendaftaranKpId): ?int
    {
        return PendaftaranKP::find($pendaftaranKpId)?->mahasiswa_id;
    }

    private function kpLogbookBaru(LogbookKP $l): void
    {
        if ($l->status !== 'PENDING') {
            return;
        }

        $this->kpLogbookKePembimbing($l, 'logbook_kp.dikirim', 'Logbook baru', 'menambahkan');
    }

    private function kpLogbookKePembimbing(LogbookKP $l, string $aksi, string $judul, string $kata): void
    {
        $mahasiswaId = $this->kpMahasiswaId($l->pendaftaran_kp_id);

        Notifier::kirim(
            $this->kpPembimbingUser($l->pendaftaran_kp_id),
            $aksi,
            $judul,
            Notifier::namaMahasiswa($mahasiswaId) . " {$kata} logbook tanggal " . $this->tanggal($l->tanggal) . '.',
            'kp',
            'logbook_kp',
            $l->id
        );
    }

    private function kpLogbookDiubah(LogbookKP $l): void
    {
        if (!$l->wasChanged('status')) {
            return;
        }

        if ($l->status === 'PENDING') {
            $this->kpLogbookKePembimbing($l, 'logbook_kp.dikirim_ulang', 'Logbook dikirim ulang', 'mengirim ulang');

            return;
        }

        $mahasiswa = Notifier::mahasiswaUser($this->kpMahasiswaId($l->pendaftaran_kp_id));

        if ($l->status === 'APPROVED') {
            Notifier::kirim(
                $mahasiswa,
                'logbook_kp.disetujui',
                'Logbook disetujui',
                'Logbook tanggal ' . $this->tanggal($l->tanggal) . ' telah disetujui dosen pembimbing.',
                'kp',
                'logbook_kp',
                $l->id
            );
        } elseif ($l->status === 'REJECTED') {
            Notifier::kirim(
                $mahasiswa,
                'logbook_kp.ditolak',
                'Logbook perlu diperbaiki',
                'Logbook tanggal ' . $this->tanggal($l->tanggal) . ' dikembalikan.' . Notifier::catatan($l->catatan),
                'kp',
                'logbook_kp',
                $l->id
            );
        }
    }

    private function kpPenyelesaianDikirim(PenyelesaianKP $m): void
    {
        if ($m->status !== 'PENDING') {
            return;
        }

        $nama = Notifier::namaMahasiswa($this->kpMahasiswaId($m->pendaftaran_kp_id));

        if ((int) $m->tahap === 1) {
            Notifier::kirim(
                $this->kpPembimbingUser($m->pendaftaran_kp_id),
                'penyelesaian_kp.tahap1_dikirim',
                'Laporan KP menunggu konfirmasi',
                "{$nama} mengirim berkas penyelesaian KP tahap 1.",
                'kp',
                'penyelesaian_kp',
                $m->id
            );

            return;
        }

        Notifier::kirim(
            Notifier::staff(),
            'penyelesaian_kp.tahap2_dikirim',
            'Penyelesaian KP tahap 2 dikirim',
            "{$nama} mengirim berkas penyelesaian KP tahap 2.",
            'kp',
            'penyelesaian_kp',
            $m->id
        );
    }

    private function kpPenyelesaianDiubah(PenyelesaianKP $m): void
    {
        if ($m->wasChanged('status')) {
            $mahasiswa = Notifier::mahasiswaUser($this->kpMahasiswaId($m->pendaftaran_kp_id));
            $tahap = (int) $m->tahap;

            match ($m->status) {
                'PENDING' => $this->kpPenyelesaianDikirim($m),
                'REJECTED' => Notifier::kirim(
                    $mahasiswa,
                    'penyelesaian_kp.dikembalikan',
                    "Penyelesaian KP tahap {$tahap} perlu direvisi",
                    "Berkas penyelesaian KP tahap {$tahap} dikembalikan." . Notifier::catatan($m->catatan),
                    'kp',
                    'penyelesaian_kp',
                    $m->id
                ),
                'APPROVED' => Notifier::kirim(
                    $mahasiswa,
                    'penyelesaian_kp.tahap1_disetujui',
                    'Penyelesaian KP tahap 1 disetujui',
                    'Silakan dicetak dan diserahkan ke perpustakaan, lalu lanjutkan dengan mengirim berkas tahap 2.',
                    'kp',
                    'penyelesaian_kp',
                    $m->id
                ),
                'COMPLETED' => Notifier::kirim(
                    $mahasiswa,
                    'penyelesaian_kp.selesai',
                    'Proses KP selesai',
                    'Proses KP kamu dinyatakan selesai.',
                    'kp',
                    'penyelesaian_kp',
                    $m->id
                ),
                default => null,
            };

            return;
        }

        if ($m->wasChanged('dosen_confirmed_at') && $m->dosen_confirmed_at !== null) {
            Notifier::kirim(
                Notifier::staff(),
                'penyelesaian_kp.dikonfirmasi_dosen',
                'Penyelesaian KP tahap 1 menunggu verifikasi',
                'Laporan KP ' . Notifier::namaMahasiswa($this->kpMahasiswaId($m->pendaftaran_kp_id))
                    . ' telah dikonfirmasi dosen pembimbing.',
                'kp',
                'penyelesaian_kp',
                $m->id
            );
        }
    }

    /*
     * =========================================================
     * PERPANJANGAN (KP dan TA)
     * =========================================================
     */

    private function perpanjanganDiubah(Model $m, string $modul): void
    {
        if (!$m->wasChanged('status')) {
            return;
        }

        $mahasiswaId = $modul === 'kp'
            ? $this->kpMahasiswaId($m->pendaftaran_kp_id)
            : $this->taMahasiswaId($m->pendaftaran_ta_id);

        $label = strtoupper($modul);
        $tipe = "perpanjangan_{$modul}";

        if ($m->status === 'PENDING') {
            Notifier::kirim(
                Notifier::staff(),
                "{$tipe}.dikirim",
                "Pengajuan perpanjangan {$label} baru",
                Notifier::namaMahasiswa($mahasiswaId) . " mengajukan perpanjangan {$label} selama {$m->durasi_bulan} bulan.",
                $modul,
                $tipe,
                $m->id
            );
        } elseif ($m->status === 'APPROVED') {
            Notifier::kirim(
                Notifier::mahasiswaUser($mahasiswaId),
                "{$tipe}.disetujui",
                "Perpanjangan {$label} disetujui",
                "Pengajuan perpanjangan {$label} kamu telah disetujui.",
                $modul,
                $tipe,
                $m->id
            );
        } elseif ($m->status === 'REJECTED') {
            Notifier::kirim(
                Notifier::mahasiswaUser($mahasiswaId),
                "{$tipe}.ditolak",
                "Perpanjangan {$label} ditolak",
                "Pengajuan perpanjangan {$label} kamu ditolak." . Notifier::catatan($m->catatan),
                $modul,
                $tipe,
                $m->id
            );
        }
    }

    /*
     * =========================================================
     * TA: pendaftaran dan pembimbing
     * =========================================================
     */

    private function taMahasiswaId(int $pendaftaranTaId): ?int
    {
        return PendaftaranTA::find($pendaftaranTaId)?->mahasiswa_id;
    }

    private function taPendaftaranDiubah(PendaftaranTA $ta): void
    {
        if (!$ta->wasChanged('status')) {
            return;
        }

        $mahasiswa = Notifier::mahasiswaUser($ta->mahasiswa_id);

        if ($ta->status === 'PENDING') {
            Notifier::kirim(
                Notifier::staff(),
                'pendaftaran_ta.dikirim',
                'Pendaftaran TA baru',
                Notifier::namaMahasiswa($ta->mahasiswa_id) . ' mengirim pendaftaran TA.',
                'ta',
                'pendaftaran_ta',
                $ta->id
            );
        } elseif ($ta->status === 'APPROVED') {
            Notifier::kirim(
                $mahasiswa,
                'pendaftaran_ta.disetujui',
                'Pendaftaran TA disetujui',
                'Pendaftaran TA kamu telah disetujui. Dosen pembimbing akan ditetapkan oleh staff.',
                'ta',
                'pendaftaran_ta',
                $ta->id
            );
        } elseif ($ta->status === 'REJECTED') {
            Notifier::kirim(
                $mahasiswa,
                'pendaftaran_ta.ditolak',
                'Pendaftaran TA ditolak',
                'Pendaftaran TA kamu ditolak.' . Notifier::catatan($ta->catatan),
                'ta',
                'pendaftaran_ta',
                $ta->id
            );
        }
    }

    private function taPembimbingDitetapkan(PembimbingTA $m): void
    {
        $ta = PendaftaranTA::find($m->pendaftaran_ta_id);

        if (!$ta) {
            return;
        }

        $peran = $m->peran === 'utama' ? 'pembimbing utama' : 'co-pembimbing';

        Notifier::kirim(
            Notifier::dosenUser($m->dosen_id),
            'pembimbing_ta.ditugaskan',
            "Kamu ditetapkan sebagai {$peran} TA",
            'Mahasiswa bimbingan: ' . Notifier::namaMahasiswa($ta->mahasiswa_id) . '.',
            'ta',
            'pendaftaran_ta',
            $ta->id
        );

        // Mahasiswa diberi tahu sekali, setelah pembimbing utama dan co lengkap.
        $semua = PembimbingTA::where('pendaftaran_ta_id', $ta->id)->with('dosen.user')->get();

        if ($semua->pluck('peran')->unique()->count() >= 2) {
            $utama = $semua->firstWhere('peran', 'utama')?->dosen?->user?->name ?? '-';
            $co = $semua->firstWhere('peran', 'co')?->dosen?->user?->name ?? '-';

            Notifier::kirim(
                Notifier::mahasiswaUser($ta->mahasiswa_id),
                'pembimbing_ta.ditetapkan',
                'Dosen pembimbing TA ditetapkan',
                "Pembimbing utama: {$utama}. Co-pembimbing: {$co}.",
                'ta',
                'pendaftaran_ta',
                $ta->id
            );
        }
    }

    /*
     * =========================================================
     * TA: pengajuan sidang, jadwal, dan revisi
     * =========================================================
     */

    private function taPembimbingUsers(int $pendaftaranTaId, ?string $peran = null): array
    {
        return PembimbingTA::where('pendaftaran_ta_id', $pendaftaranTaId)
            ->when($peran, fn ($query) => $query->where('peran', $peran))
            ->with('dosen.user')
            ->get()
            ->map(fn ($pembimbing) => $pembimbing->dosen?->user)
            ->all();
    }

    private function sidangDiubah(PengajuanSidangTA $s): void
    {
        $nama = Notifier::namaMahasiswa($this->taMahasiswaId($s->pendaftaran_ta_id));

        if ($s->wasChanged('status')) {
            if ($s->status === 'PENDING') {
                Notifier::kirim(
                    $this->taPembimbingUsers($s->pendaftaran_ta_id, 'utama'),
                    'pengajuan_sidang.dikirim',
                    'Pengajuan sidang menunggu konfirmasi',
                    "{$nama} mengajukan sidang TA dan menunggu konfirmasi kesiapan dari kamu.",
                    'ta',
                    'pengajuan_sidang_ta',
                    $s->id
                );
            } elseif ($s->status === 'REJECTED') {
                Notifier::kirim(
                    Notifier::mahasiswaUser($this->taMahasiswaId($s->pendaftaran_ta_id)),
                    'pengajuan_sidang.dikembalikan',
                    'Pengajuan sidang dikembalikan',
                    'Pengajuan sidang kamu dikembalikan.' . Notifier::catatan($s->catatan),
                    'ta',
                    'pengajuan_sidang_ta',
                    $s->id
                );
            } elseif ($s->status === 'APPROVED') {
                Notifier::kirim(
                    Notifier::mahasiswaUser($this->taMahasiswaId($s->pendaftaran_ta_id)),
                    'pengajuan_sidang.disetujui',
                    'Pengajuan sidang disetujui',
                    'Kamu siap diuji. Dosen penguji dan jadwal sidang akan ditetapkan oleh staff.',
                    'ta',
                    'pengajuan_sidang_ta',
                    $s->id
                );
            }

            return;
        }

        if ($s->wasChanged('dosen_confirmed_at') && $s->dosen_confirmed_at !== null) {
            Notifier::kirim(
                Notifier::staff(),
                'pengajuan_sidang.dikonfirmasi_dosen',
                'Pengajuan sidang menunggu verifikasi',
                "Kesiapan sidang {$nama} telah dikonfirmasi pembimbing utama.",
                'ta',
                'pengajuan_sidang_ta',
                $s->id
            );
        }
    }

    private function deskripsiJadwal(JadwalSidangTA $j): string
    {
        return $this->tanggal($j->tanggal)
            . ' pukul ' . substr((string) $j->waktu_mulai, 0, 5)
            . '-' . substr((string) $j->waktu_selesai, 0, 5)
            . ' di ' . $j->ruang;
    }

    /**
     * Mahasiswa dan seluruh pembimbing (utama dan co) pada sebuah jadwal sidang.
     *
     * @return array<int, \App\Models\User|null>
     */
    private function penerimaJadwal(JadwalSidangTA $j): array
    {
        $sidang = PengajuanSidangTA::find($j->pengajuan_sidang_ta_id);

        if (!$sidang) {
            return [];
        }

        return array_merge(
            [Notifier::mahasiswaUser($this->taMahasiswaId($sidang->pendaftaran_ta_id))],
            $this->taPembimbingUsers($sidang->pendaftaran_ta_id)
        );
    }

    private function jadwalDitetapkan(JadwalSidangTA $j): void
    {
        Notifier::kirim(
            $this->penerimaJadwal($j),
            'jadwal_sidang.ditetapkan',
            'Jadwal sidang ditetapkan',
            'Sidang dijadwalkan pada ' . $this->deskripsiJadwal($j) . '.',
            'ta',
            'pengajuan_sidang_ta',
            $j->pengajuan_sidang_ta_id
        );
    }

    private function jadwalDiubah(JadwalSidangTA $j): void
    {
        if (!$j->wasChanged(['tanggal', 'waktu_mulai', 'waktu_selesai', 'ruang'])) {
            return;
        }

        Notifier::kirim(
            $this->penerimaJadwal($j),
            'jadwal_sidang.diubah',
            'Jadwal sidang diubah',
            'Sidang dijadwalkan ulang menjadi ' . $this->deskripsiJadwal($j) . '.',
            'ta',
            'pengajuan_sidang_ta',
            $j->pengajuan_sidang_ta_id
        );
    }

    private function jadwalDibatalkan(JadwalSidangTA $j): void
    {
        $penguji = PengujiTA::where('jadwal_sidang_ta_id', $j->id)
            ->with('dosen.user')
            ->get()
            ->map(fn ($item) => $item->dosen?->user)
            ->all();

        Notifier::kirim(
            array_merge($this->penerimaJadwal($j), $penguji),
            'jadwal_sidang.dibatalkan',
            'Jadwal sidang dibatalkan',
            'Jadwal sidang pada ' . $this->deskripsiJadwal($j) . ' dibatalkan. Jadwal baru akan diinformasikan.',
            'ta',
            'pengajuan_sidang_ta',
            $j->pengajuan_sidang_ta_id
        );
    }

    private function pengujiDitugaskan(PengujiTA $p): void
    {
        $jadwal = JadwalSidangTA::find($p->jadwal_sidang_ta_id);
        $sidang = $jadwal ? PengajuanSidangTA::find($jadwal->pengajuan_sidang_ta_id) : null;

        if (!$jadwal || !$sidang) {
            return;
        }

        Notifier::kirim(
            Notifier::dosenUser($p->dosen_id),
            'jadwal_sidang.penguji_ditugaskan',
            'Kamu dijadwalkan sebagai penguji',
            'Menguji ' . Notifier::namaMahasiswa($this->taMahasiswaId($sidang->pendaftaran_ta_id))
                . ' pada ' . $this->deskripsiJadwal($jadwal) . " (Penguji {$p->urutan}).",
            'ta',
            'pengajuan_sidang_ta',
            $sidang->id
        );
    }

    private function revisiNaskahBaru(RevisiSidangTA $r): void
    {
        if ($r->status === 'PENDING') {
            $this->revisiNaskahKePembimbing($r);
        }
    }

    private function revisiNaskahKePembimbing(RevisiSidangTA $r): void
    {
        $sidang = PengajuanSidangTA::find($r->pengajuan_sidang_ta_id);

        if (!$sidang) {
            return;
        }

        Notifier::kirim(
            $this->taPembimbingUsers($sidang->pendaftaran_ta_id, 'utama'),
            'revisi.naskah_dikirim',
            'Naskah revisi menunggu persetujuan',
            Notifier::namaMahasiswa($this->taMahasiswaId($sidang->pendaftaran_ta_id)) . ' mengunggah naskah revisi.',
            'ta',
            'pengajuan_sidang_ta',
            $sidang->id
        );
    }

    private function revisiNaskahDiubah(RevisiSidangTA $r): void
    {
        if (!$r->wasChanged('status')) {
            return;
        }

        if ($r->status === 'PENDING') {
            $this->revisiNaskahKePembimbing($r);

            return;
        }

        $sidang = PengajuanSidangTA::find($r->pengajuan_sidang_ta_id);

        if (!$sidang) {
            return;
        }

        $mahasiswa = Notifier::mahasiswaUser($this->taMahasiswaId($sidang->pendaftaran_ta_id));

        if ($r->status === 'APPROVED') {
            Notifier::kirim(
                $mahasiswa,
                'revisi.disetujui',
                'Naskah revisi disetujui',
                'Naskah revisi kamu telah disetujui pembimbing utama.',
                'ta',
                'pengajuan_sidang_ta',
                $sidang->id
            );
        } elseif ($r->status === 'REJECTED') {
            Notifier::kirim(
                $mahasiswa,
                'revisi.ditolak',
                'Naskah revisi perlu diperbaiki',
                'Naskah revisi kamu dikembalikan.' . Notifier::catatan($r->catatan),
                'ta',
                'pengajuan_sidang_ta',
                $sidang->id
            );
        }
    }

    private function revisiCatatan(CatatanRevisiTA $c, string $aksi, string $kata): void
    {
        $sidang = PengajuanSidangTA::find($c->pengajuan_sidang_ta_id);

        if (!$sidang) {
            return;
        }

        $peran = match ($c->peran) {
            CatatanRevisiTA::PERAN_PEMBIMBING_UTAMA => 'pembimbing utama',
            CatatanRevisiTA::PERAN_PEMBIMBING_CO => 'co-pembimbing',
            default => 'penguji',
        };

        $dosen = Notifier::dosenUser($c->dosen_id)?->name ?? 'Dosen';

        Notifier::kirim(
            Notifier::mahasiswaUser($this->taMahasiswaId($sidang->pendaftaran_ta_id)),
            $aksi,
            'Catatan revisi sidang',
            "{$dosen} ({$peran}) {$kata} catatan revisi untuk kamu.",
            'ta',
            'pengajuan_sidang_ta',
            $sidang->id
        );
    }

    private function penilaianKpDiubah(PenilaianKP $p): void
    {
        if (!$p->wasChanged('status') || $p->status !== 'FINAL') {
            return;
        }

        Notifier::kirim(
            Notifier::mahasiswaUser($this->kpMahasiswaId($p->pendaftaran_kp_id)),
            'penilaian_kp.final',
            'Nilai KP tersedia',
            'Nilai KP kamu sudah difinalkan oleh dosen pembimbing.',
            'kp',
            'pendaftaran_kp',
            $p->pendaftaran_kp_id
        );
    }

    private function penilaianSidangDiubah(PenilaianSidangTA $p): void
    {
        if (!$p->wasChanged('status') || $p->status !== 'SUBMITTED') {
            return;
        }

        $sidang = PengajuanSidangTA::with([
            'pendaftaranTA.pembimbing.dosen.user',
            'jadwal.penguji.dosen.user',
            'penilaianSidang',
        ])->find($p->pengajuan_sidang_ta_id);

        if (!$sidang || !PenilaianSidang::semuaTerkirim($sidang)) {
            return;
        }

        Notifier::kirim(
            $this->taPembimbingUsers($sidang->pendaftaran_ta_id, 'utama'),
            'penilaian_sidang.lengkap',
            'Penilaian sidang lengkap',
            'Semua penilai sidang ' . Notifier::namaMahasiswa($this->taMahasiswaId($sidang->pendaftaran_ta_id))
                . ' sudah mengirim nilai. Silakan tetapkan hasil sidang.',
            'ta',
            'pengajuan_sidang_ta',
            $sidang->id
        );
    }

    private function hasilSidangDitetapkan(HasilSidangTA $h): void
    {
        $sidang = PengajuanSidangTA::find($h->pengajuan_sidang_ta_id);

        if (!$sidang) {
            return;
        }

        $pesan = (HasilSidangTA::KEPUTUSAN[$h->keputusan] ?? $h->keputusan)
            . ($h->huruf ? " dengan nilai {$h->huruf}." : '.')
            . ($h->batas_revisi ? ' Revisi paling lambat ' . $this->tanggal($h->batas_revisi) . '.' : '');

        Notifier::kirim(
            Notifier::mahasiswaUser($this->taMahasiswaId($sidang->pendaftaran_ta_id)),
            'hasil_sidang.ditetapkan',
            'Hasil sidang ditetapkan',
            $pesan,
            'ta',
            'pengajuan_sidang_ta',
            $sidang->id
        );
    }

    private function tanggal(mixed $tanggal): string
    {
        return $tanggal ? Carbon::parse($tanggal)->format('Y-m-d') : '-';
    }
}
