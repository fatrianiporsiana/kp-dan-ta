<?php

namespace Tests\Feature;

use App\Models\HasilSidangTA;
use App\Models\JadwalSidangTA;
use App\Models\PengajuanSidangTA;
use App\Models\PenilaianSidangTA;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesKpFixtures;
use Tests\Concerns\CreatesTaFixtures;
use Tests\Concerns\MemeriksaNotifikasi;
use Tests\TestCase;

class PenilaianSidangTATest extends TestCase
{
    use RefreshDatabase;
    use CreatesKpFixtures;
    use CreatesTaFixtures;
    use MemeriksaNotifikasi;

    private const ISI = [
        'pendahuluan_rumusan', 'pendahuluan_tujuan', 'pendahuluan_kontribusi',
        'kajian_relevansi', 'kajian_kemutakhiran', 'kajian_pengacuan',
        'metode_kesesuaian', 'metode_rancangan', 'metode_instrumen', 'metode_analisis',
        'hasil_manfaat', 'hasil_kesesuaian', 'hasil_kedalaman', 'hasil_keaslian',
    ];

    private const SIKAP = ['sikap_wawasan', 'sikap_presentasi', 'sikap_ketepatan', 'sikap_kelancaran'];

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);
    }

    /* ---------- helper ---------- */

    /**
     * @return array{0: User, 1: User, 2: User, 3: PengajuanSidangTA, 4: User, 5: User}
     *         mahasiswa, pembimbing utama, co, sidang, penguji I, penguji II
     */
    private function skenario(int $hariLalu = 0, int $jumlahPenguji = 2): array
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $utama = $this->makeUser('dosen');
        $co = $this->makeUser('dosen');

        $ta = $this->makeTa($mahasiswa, $utama, $co, 'APPROVED');
        $this->tambahPembimbingTa($ta, $utama, $co);

        $sidang = $ta->pengajuanSidang()->create([
            'alamat' => $ta->alamat,
            'tempat_lahir' => $ta->tempat_lahir,
            'tanggal_lahir' => $ta->tanggal_lahir,
            'email_widyatama' => $ta->email_widyatama,
            'nomor_telepon' => $ta->nomor_telepon,
            'ipk' => $ta->ipk,
            'skor_toefl' => $ta->skor_toefl,
            'judul_ta' => $ta->judul_ta,
            'jurnal_berbayar' => false,
            'status' => 'APPROVED',
            'dosen_confirmed_at' => now(),
            'submitted_at' => now(),
        ]);

        $jadwal = JadwalSidangTA::create([
            'pengajuan_sidang_ta_id' => $sidang->id,
            'tanggal' => now()->subDays($hariLalu)->toDateString(),
            'waktu_mulai' => '09:00',
            'waktu_selesai' => '10:30',
            'ruang' => 'R.301',
        ]);

        $penguji = [];
        for ($i = 1; $i <= $jumlahPenguji; $i++) {
            $penguji[$i] = $this->makeUser('dosen');
            $jadwal->penguji()->create(['dosen_id' => $penguji[$i]->dosen->id, 'urutan' => $i]);
        }

        return [$mahasiswa, $utama, $co, $sidang->fresh(), $penguji[1] ?? null, $penguji[2] ?? null];
    }

    /** Semua komponen Isi bernilai $isi dan semua komponen Sikap bernilai $sikap. */
    private function nilai(int $isi, int $sikap): array
    {
        return ['nilai' => array_merge(
            array_fill_keys(self::ISI, $isi),
            array_fill_keys(self::SIKAP, $sikap)
        )];
    }

    private function url(PengajuanSidangTA $s, string $akhiran = ''): string
    {
        return "/api/ta/dosen/penilaian-sidang/{$s->id}{$akhiran}";
    }

    private function isiDanKirim(User $dosen, PengajuanSidangTA $s, int $isi, int $sikap): void
    {
        Sanctum::actingAs($dosen);
        $this->putJson($this->url($s), $this->nilai($isi, $sikap))->assertSuccessful();
        $this->postJson($this->url($s, '/kirim'))->assertOk();
    }

    /* ---------- skema ---------- */

    public function test_skema_sidang_berisi_18_komponen_dengan_aspek_dan_deskripsi(): void
    {
        [, $utama, , $sidang] = $this->skenario();

        Sanctum::actingAs($utama);

        $komponen = collect($this->getJson($this->url($sidang))->assertOk()->json('data.skema.komponen'));

        $this->assertCount(18, $komponen);
        $this->assertSame(14, $komponen->where('aspek', 'isi')->count());
        $this->assertSame(4, $komponen->where('aspek', 'sikap')->count());
        $this->assertCount(5, $komponen->first()['deskripsi_skor']);
        $this->assertSame('1. Pendahuluan', $komponen->first()['kelompok']);
    }

    /* ---------- mengisi lembar ---------- */

    public function test_penilai_menyimpan_draft_dengan_perhitungan_nilai(): void
    {
        [, $utama, , $sidang] = $this->skenario();

        Sanctum::actingAs($utama);

        $response = $this->putJson($this->url($sidang), $this->nilai(4, 3))
            ->assertCreated()
            ->assertJsonPath('data.peran_saya', 'Pembimbing')
            ->assertJsonPath('data.ketua_sidang', true)
            ->assertJsonPath('data.status_saya', 'DRAFT')
            ->assertJsonPath('data.penilaian_saya.subtotal_isi', 56)
            ->assertJsonPath('data.penilaian_saya.subtotal_sikap', 12);

        // Isi 56 x 100/70 = 80, Sikap 12 x 100/20 = 60, total 0.6 x 80 + 0.4 x 60 = 72
        $this->assertEquals(80, $response->json('data.penilaian_saya.nilai_isi'));
        $this->assertEquals(60, $response->json('data.penilaian_saya.nilai_sikap'));
        $this->assertEquals(72, $response->json('data.penilaian_saya.nilai_total'));

        $this->putJson($this->url($sidang), $this->nilai(5, 5))->assertOk();
        $this->assertEquals(100, PenilaianSidangTA::firstOrFail()->nilai_total);
    }

    public function test_validasi_lembar_penilaian(): void
    {
        [, , , $sidang, $penguji1] = $this->skenario();

        Sanctum::actingAs($penguji1);

        $this->putJson($this->url($sidang), [])->assertStatus(422)->assertJsonValidationErrors('nilai');

        $kurang = $this->nilai(4, 4);
        unset($kurang['nilai']['sikap_wawasan']);
        $this->putJson($this->url($sidang), $kurang)->assertStatus(422)->assertJsonValidationErrors('nilai.sikap_wawasan');

        $nol = $this->nilai(4, 4);
        $nol['nilai']['hasil_keaslian'] = 0;
        $this->putJson($this->url($sidang), $nol)->assertStatus(422)->assertJsonValidationErrors('nilai.hasil_keaslian');

        $enam = $this->nilai(4, 4);
        $enam['nilai']['hasil_keaslian'] = 6;
        $this->putJson($this->url($sidang), $enam)->assertStatus(422);

        $asing = $this->nilai(4, 4);
        $asing['nilai']['kreativitas'] = 5;
        $this->putJson($this->url($sidang), $asing)->assertStatus(422)->assertJsonValidationErrors('nilai');

        $this->assertSame(0, PenilaianSidangTA::count());
    }

    public function test_hanya_pembimbing_utama_dan_penguji_yang_menilai(): void
    {
        [$mahasiswa, , $co, $sidang] = $this->skenario();

        foreach ([$co, $this->makeUser('dosen')] as $dosen) {
            Sanctum::actingAs($dosen);
            $this->getJson($this->url($sidang))->assertForbidden();
            $this->putJson($this->url($sidang), $this->nilai(4, 4))->assertForbidden();
        }

        Sanctum::actingAs($mahasiswa);
        $this->putJson($this->url($sidang), $this->nilai(4, 4))->assertForbidden();

        $this->assertSame(0, PenilaianSidangTA::count());
    }

    public function test_penilaian_baru_bisa_diisi_pada_atau_setelah_tanggal_sidang(): void
    {
        [, $utama, , $sidang] = $this->skenario(-2);

        Sanctum::actingAs($utama);

        $this->getJson($this->url($sidang))->assertOk(); // melihat formulir boleh
        $this->putJson($this->url($sidang), $this->nilai(4, 4))->assertStatus(409);
    }

    public function test_lembar_terkirim_terkunci(): void
    {
        [, , , $sidang, $penguji1] = $this->skenario();

        Sanctum::actingAs($penguji1);

        $this->postJson($this->url($sidang, '/kirim'))->assertStatus(409); // belum diisi

        $this->putJson($this->url($sidang), $this->nilai(4, 4))->assertCreated();
        $this->postJson($this->url($sidang, '/kirim'))->assertOk()->assertJsonPath('data.status_saya', 'SUBMITTED');

        $this->putJson($this->url($sidang), $this->nilai(5, 5))->assertStatus(409);
        $this->postJson($this->url($sidang, '/kirim'))->assertStatus(409);
    }

    public function test_daftar_dosen_memuat_sidang_yang_dinilai_dengan_filter_status(): void
    {
        [, $utama, , $sidang, $penguji1] = $this->skenario();
        $this->skenario(); // sidang lain, dosen berbeda

        Sanctum::actingAs($penguji1);

        $this->getJson('/api/ta/dosen/penilaian-sidang')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.peran_saya', 'Penguji I')
            ->assertJsonPath('data.0.ketua_sidang', false)
            ->assertJsonPath('data.0.status_saya', 'BELUM');

        $this->putJson($this->url($sidang), $this->nilai(4, 4))->assertCreated();

        $this->getJson('/api/ta/dosen/penilaian-sidang?status=DRAFT')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/ta/dosen/penilaian-sidang?status=BELUM')->assertOk()->assertJsonCount(0, 'data');

        Sanctum::actingAs($utama);
        $this->getJson('/api/ta/dosen/penilaian-sidang')->assertOk()->assertJsonCount(1, 'data');
    }

    /* ---------- hasil sidang ---------- */

    public function test_ketua_menetapkan_hasil_setelah_semua_penilai_mengirim(): void
    {
        [$mahasiswa, $utama, , $sidang, $penguji1, $penguji2] = $this->skenario();

        $this->isiDanKirim($utama, $sidang, 4, 3);    // 72
        $this->isiDanKirim($penguji1, $sidang, 5, 5); // 100

        Sanctum::actingAs($utama);
        $this->postJson($this->url($sidang, '/hasil'), ['keputusan' => 'lulus_tanpa_revisi'])
            ->assertStatus(409)
            ->assertJsonCount(1, 'data.belum_mengirim');

        $this->resetNotifikasi();
        $this->isiDanKirim($penguji2, $sidang, 4, 4); // 80

        // ketua mendapat notifikasi penilaian lengkap
        $this->assertSame(['penilaian_sidang.lengkap'], $this->aksiUntuk($utama));

        Sanctum::actingAs($utama);

        $detail = $this->getJson($this->url($sidang))->assertOk();
        // 72 x 50% + 100 x 25% + 80 x 25% = 81
        $this->assertEquals(81, $detail->json('data.nilai_akhir_sementara'));
        $detail->assertJsonCount(3, 'data.rekap');

        $this->resetNotifikasi();

        $response = $this->postJson($this->url($sidang, '/hasil'), [
            'keputusan' => 'lulus_dengan_revisi',
            'batas_revisi' => now()->addDays(10)->toDateString(),
        ])
            ->assertCreated()
            ->assertJsonPath('data.hasil.keputusan', 'lulus_dengan_revisi')
            ->assertJsonPath('data.hasil.huruf', 'A-')
            ->assertJsonPath('data.status_penilaian', 'FINAL');

        $this->assertEquals(81, $response->json('data.hasil.nilai_akhir'));
        $this->assertSame(['hasil_sidang.ditetapkan'], $this->aksiUntuk($mahasiswa));

        // tidak bisa ditetapkan dua kali, lembar terkunci
        $this->postJson($this->url($sidang, '/hasil'), ['keputusan' => 'tidak_lulus'])->assertStatus(409);

        Sanctum::actingAs($penguji2);
        $this->putJson($this->url($sidang), $this->nilai(5, 5))->assertStatus(409);
    }

    public function test_bobot_penguji_dibagi_rata_jika_hanya_satu_penguji(): void
    {
        [, $utama, , $sidang, $penguji1] = $this->skenario(0, 1);

        $this->isiDanKirim($utama, $sidang, 4, 3);    // 72
        $this->isiDanKirim($penguji1, $sidang, 5, 5); // 100

        Sanctum::actingAs($utama);

        $detail = $this->getJson($this->url($sidang))->assertOk();
        $this->assertEquals(86, $detail->json('data.nilai_akhir_sementara')); // 72 x 50% + 100 x 50%
        $this->assertEquals(50, $detail->json('data.rekap.1.bobot'));
    }

    public function test_validasi_penetapan_hasil_dan_hanya_ketua(): void
    {
        [, $utama, , $sidang, $penguji1, $penguji2] = $this->skenario();

        $this->isiDanKirim($utama, $sidang, 4, 4);
        $this->isiDanKirim($penguji1, $sidang, 4, 4);
        $this->isiDanKirim($penguji2, $sidang, 4, 4);

        Sanctum::actingAs($penguji1);
        $this->postJson($this->url($sidang, '/hasil'), ['keputusan' => 'lulus_tanpa_revisi'])->assertForbidden();

        Sanctum::actingAs($utama);
        $this->postJson($this->url($sidang, '/hasil'), [])->assertStatus(422)->assertJsonValidationErrors('keputusan');
        $this->postJson($this->url($sidang, '/hasil'), ['keputusan' => 'lulus_dengan_revisi'])
            ->assertStatus(422)->assertJsonValidationErrors('batas_revisi');
        $this->postJson($this->url($sidang, '/hasil'), [
            'keputusan' => 'lulus_dengan_revisi',
            'batas_revisi' => now()->subDays(3)->toDateString(),
        ])->assertStatus(422)->assertJsonValidationErrors('batas_revisi');

        $this->assertSame(0, HasilSidangTA::count());

        $this->postJson($this->url($sidang, '/hasil'), ['keputusan' => 'lulus_tanpa_revisi', 'batas_revisi' => '2027-01-01'])
            ->assertCreated()
            ->assertJsonPath('data.hasil.batas_revisi', null)
            ->assertJsonPath('data.hasil.huruf', 'A-');
    }

    public function test_nilai_di_bawah_55_tidak_bisa_dinyatakan_lulus(): void
    {
        [, $utama, , $sidang, $penguji1, $penguji2] = $this->skenario();

        foreach ([$utama, $penguji1, $penguji2] as $dosen) {
            $this->isiDanKirim($dosen, $sidang, 2, 2); // 40
        }

        Sanctum::actingAs($utama);

        $this->postJson($this->url($sidang, '/hasil'), ['keputusan' => 'lulus_tanpa_revisi'])
            ->assertStatus(422)->assertJsonValidationErrors('keputusan');

        $this->postJson($this->url($sidang, '/hasil'), ['keputusan' => 'tidak_lulus'])
            ->assertCreated()
            ->assertJsonPath('data.hasil.huruf', null);
    }

    public function test_batas_revisi_dari_bap_dipakai_di_fitur_revisi(): void
    {
        [$mahasiswa, $utama, , $sidang, $penguji1, $penguji2] = $this->skenario();

        foreach ([$utama, $penguji1, $penguji2] as $dosen) {
            $this->isiDanKirim($dosen, $sidang, 4, 4);
        }

        $batas = now()->addDays(30)->toDateString();

        Sanctum::actingAs($utama);
        $this->postJson($this->url($sidang, '/hasil'), ['keputusan' => 'lulus_dengan_revisi', 'batas_revisi' => $batas])
            ->assertCreated();

        Sanctum::actingAs($mahasiswa);
        $this->getJson('/api/ta/sidang/revisi')->assertOk()->assertJsonPath('data.batas_revisi', $batas);
    }

    /* ---------- mahasiswa ---------- */

    public function test_mahasiswa_melihat_hasil_setelah_ditetapkan(): void
    {
        [$mahasiswa, $utama, , $sidang, $penguji1, $penguji2] = $this->skenario();

        Sanctum::actingAs($mahasiswa);
        $this->getJson('/api/ta/sidang/hasil')
            ->assertOk()
            ->assertJsonPath('data.hasil_tersedia', false)
            ->assertJsonPath('data.hasil', null);

        foreach ([$utama, $penguji1, $penguji2] as $dosen) {
            $this->isiDanKirim($dosen, $sidang, 5, 5);
        }

        Sanctum::actingAs($utama);
        $this->postJson($this->url($sidang, '/hasil'), ['keputusan' => 'lulus_tanpa_revisi'])->assertCreated();

        Sanctum::actingAs($mahasiswa);
        $this->getJson('/api/ta/sidang/hasil')
            ->assertOk()
            ->assertJsonPath('data.hasil_tersedia', true)
            ->assertJsonPath('data.hasil.keputusan_label', 'Lulus tanpa Revisi Skripsi')
            ->assertJsonPath('data.hasil.huruf', 'A');

        Sanctum::actingAs($this->makeUser('mahasiswa'));
        $this->getJson('/api/ta/sidang/hasil')->assertOk()->assertJsonPath('data', null);
    }

    /* ---------- staff, kaprodi, sekprodi ---------- */

    public function test_staff_melihat_status_penilaian_dan_mengunduh_bap(): void
    {
        [, $utama, , $sidangA, $p1, $p2] = $this->skenario();
        [, , , $sidangB] = $this->skenario();

        foreach ([$utama, $p1, $p2] as $dosen) {
            $this->isiDanKirim($dosen, $sidangA, 4, 4);
        }

        Sanctum::actingAs($this->makeUser('staff'));

        $this->getJson('/api/ta/staff/penilaian-sidang')->assertOk()->assertJsonCount(2, 'data');
        $this->getJson('/api/ta/staff/penilaian-sidang?status=SIAP_DITETAPKAN')
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.pengajuan_sidang_id', $sidangA->id);
        $this->getJson('/api/ta/staff/penilaian-sidang?status=BELUM_LENGKAP')
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.pengajuan_sidang_id', $sidangB->id);

        $this->getJson("/api/ta/staff/penilaian-sidang/{$sidangA->id}")
            ->assertOk()
            ->assertJsonCount(3, 'data.lembar')
            ->assertJsonPath('data.lembar.0.lembar.status', 'SUBMITTED');

        $pdf = $this->get("/api/ta/staff/penilaian-sidang/{$sidangA->id}/pdf", ['Accept' => 'application/json'])
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringStartsWith('%PDF', $pdf->getContent());

        // BAP sidang yang belum dinilai tetap bisa dicetak (ditandai draft)
        $this->get("/api/ta/staff/penilaian-sidang/{$sidangB->id}/pdf", ['Accept' => 'application/json'])->assertOk();

        Sanctum::actingAs($this->makeUser('mahasiswa'));
        $this->getJson('/api/ta/staff/penilaian-sidang')->assertForbidden();
    }

    public function test_membuka_kunci_hanya_kaprodi_dan_sekprodi(): void
    {
        [, $utama, , $sidang, $p1, $p2] = $this->skenario();

        Sanctum::actingAs($this->makeUser('kaprodi'));
        $this->patchJson("/api/ta/staff/penilaian-sidang/{$sidang->id}/buka")->assertStatus(409);

        foreach ([$utama, $p1, $p2] as $dosen) {
            $this->isiDanKirim($dosen, $sidang, 4, 4);
        }

        Sanctum::actingAs($utama);
        $this->postJson($this->url($sidang, '/hasil'), ['keputusan' => 'lulus_tanpa_revisi'])->assertCreated();

        Sanctum::actingAs($this->makeUser('staff'));
        $this->patchJson("/api/ta/staff/penilaian-sidang/{$sidang->id}/buka")->assertForbidden();

        Sanctum::actingAs($this->makeUser('sekprodi'));
        $this->patchJson("/api/ta/staff/penilaian-sidang/{$sidang->id}/buka")
            ->assertOk()
            ->assertJsonPath('data.hasil', null)
            ->assertJsonPath('data.status_penilaian', 'BELUM_LENGKAP');

        $this->assertSame(0, HasilSidangTA::count());
        $this->assertSame(3, PenilaianSidangTA::where('status', 'DRAFT')->count());

        Sanctum::actingAs($p1);
        $this->putJson($this->url($sidang), $this->nilai(5, 5))->assertOk();
    }

    /* ---------- catatan revisi per bab ---------- */

    public function test_catatan_revisi_bisa_diisi_per_bab(): void
    {
        [$mahasiswa, , , $sidang, $penguji1] = $this->skenario();

        Sanctum::actingAs($penguji1);
        $urlCatatan = "/api/ta/dosen/revisi/{$sidang->id}/catatan";

        $this->putJson($urlCatatan, ['bab' => ['bab_1' => 'Perjelas rumusan masalah.', 'bab_4' => 'Tambah pengujian.', 'bab_9' => 'x']])
            ->assertStatus(422);

        $this->putJson($urlCatatan, ['bab' => ['bab_1' => 'Perjelas rumusan masalah.', 'bab_4' => 'Tambah pengujian.', 'bab_2' => '  ']])
            ->assertOk();

        $this->putJson($urlCatatan, ['bab' => ['bab_2' => '   ']])->assertStatus(422);

        Sanctum::actingAs($mahasiswa);
        $this->getJson('/api/ta/sidang/revisi')
            ->assertOk()
            ->assertJsonPath('data.catatan_revisi.0.catatan', null)
            ->assertJsonPath('data.catatan_revisi.0.per_bab.bab_1', 'Perjelas rumusan masalah.')
            ->assertJsonPath('data.catatan_revisi.0.per_bab.bab_4', 'Tambah pengujian.')
            ->assertJsonMissingPath('data.catatan_revisi.0.per_bab.bab_2');
    }
}
