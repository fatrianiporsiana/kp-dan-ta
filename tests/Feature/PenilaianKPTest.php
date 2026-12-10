<?php

namespace Tests\Feature;

use App\Models\PendaftaranKP;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesKpFixtures;
use Tests\Concerns\MemeriksaNotifikasi;
use Tests\TestCase;

class PenilaianKPTest extends TestCase
{
    use RefreshDatabase;
    use CreatesKpFixtures;
    use MemeriksaNotifikasi;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);
    }

    /* ---------- helper ---------- */

    /** @return array{0: User, 1: User, 2: PendaftaranKP} mahasiswa, dosen pembimbing, pendaftaran */
    private function kp(?int $angkatan = 2021, string $status = 'APPROVED', ?User $dosen = null): array
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $dosen ??= $this->makeUser('dosen');
        $pendaftaran = $this->makePendaftaran($mahasiswa, $dosen, $status, true);
        $pendaftaran->update(['angkatan' => $angkatan]);

        return [$mahasiswa, $dosen, $pendaftaran->fresh()];
    }

    private function url(PendaftaranKP $p, string $akhiran = ''): string
    {
        return "/api/kp/dosen/penilaian/{$p->id}{$akhiran}";
    }

    private function nilai2019(float $a = 80, float $b = 90): array
    {
        return ['nilai' => ['bimbingan_tata_tulis' => $a, 'presentasi' => $b]];
    }

    private function nilai2024(): array
    {
        return ['nilai' => [
            'komunikasi' => 80,
            'problem_solving' => 85,
            'adaptasi' => 90,
            'berfikir_kritis' => 75,
            'kerjasama_tim' => 70,
            'kreativitas' => 95,
        ]];
    }

    /* ---------- skema ---------- */

    public function test_skema_penilaian_kp_tersedia_beserta_komponen_dan_bobot(): void
    {
        Sanctum::actingAs($this->makeUser('mahasiswa'));

        $skema = collect($this->getJson('/api/penilaian/skema')->assertOk()->json('data'))->keyBy('kode');

        $this->assertSame(
            ['bimbingan_tata_tulis', 'presentasi'],
            collect($skema['kp-2019']['komponen'])->pluck('kode')->all()
        );
        $this->assertEquals([60, 40], collect($skema['kp-2019']['komponen'])->pluck('bobot')->all());

        $this->assertSame(
            ['komunikasi', 'problem_solving', 'adaptasi', 'berfikir_kritis', 'kerjasama_tim', 'kreativitas'],
            collect($skema['kp-2024']['komponen'])->pluck('kode')->all()
        );

    }

    public function test_skema_dipilih_dari_angkatan_dan_angkatan_kosong_ditolak(): void
    {
        foreach ([2019 => 'kp-2019', 2023 => 'kp-2019', 2024 => 'kp-2024', 2026 => 'kp-2024'] as $angkatan => $kode) {
            [, $dosen, $p] = $this->kp($angkatan);

            Sanctum::actingAs($dosen);
            $this->getJson($this->url($p))->assertOk()->assertJsonPath('data.skema.kode', $kode);
        }

        [, $dosen, $tanpaAngkatan] = $this->kp(null);

        Sanctum::actingAs($dosen);
        $this->getJson($this->url($tanpaAngkatan))->assertStatus(409);
        $this->putJson($this->url($tanpaAngkatan), $this->nilai2019())->assertStatus(409);
    }

    /* ---------- menyimpan nilai ---------- */

    public function test_dosen_menyimpan_nilai_format_2019_sebagai_draft(): void
    {
        [, $dosen, $p] = $this->kp(2021);

        Sanctum::actingAs($dosen);

        $response = $this->putJson($this->url($p), $this->nilai2019(80, 90) + [
            'tanggal_penyerahan_laporan' => '2026-12-01',
            'batas_waktu_bimbingan' => '2027-01-31',
        ])
            ->assertCreated()
            ->assertJsonPath('data.status', 'DRAFT')
            ->assertJsonPath('data.penilaian.huruf', 'A-')
            ->assertJsonPath('data.penilaian.tanggal_penyerahan_laporan', '2026-12-01');

        // nilai bulat dikirim sebagai 84 (bukan 84.0), jadi dibandingkan secara longgar
        $this->assertEquals(84, $response->json('data.penilaian.nilai_akhir'));
        $this->assertEquals(90, $response->json('data.penilaian.nilai_komponen.1.nilai'));

        // diubah lagi selama masih draft
        $response = $this->putJson($this->url($p), $this->nilai2019(80, 70))
            ->assertOk()
            ->assertJsonPath('data.penilaian.huruf', 'B+');

        $this->assertEquals(76, $response->json('data.penilaian.nilai_akhir'));
    }

    public function test_dosen_menyimpan_nilai_format_2024(): void
    {
        [, $dosen, $p] = $this->kp(2024);

        Sanctum::actingAs($dosen);

        $this->putJson($this->url($p), $this->nilai2024())
            ->assertCreated()
            ->assertJsonPath('data.skema.kode', 'kp-2024')
            ->assertJsonPath('data.penilaian.nilai_akhir', 82.5)
            ->assertJsonPath('data.penilaian.huruf', 'A-')
            ->assertJsonCount(6, 'data.penilaian.nilai_komponen');
    }

    public function test_status_khusus_t_dan_e_tanpa_nilai_komponen(): void
    {
        [, $dosen, $p] = $this->kp(2021);

        Sanctum::actingAs($dosen);

        $this->putJson($this->url($p), ['status_khusus' => 'T'])
            ->assertCreated()
            ->assertJsonPath('data.penilaian.huruf', 'T')
            ->assertJsonPath('data.penilaian.nilai_akhir', null);

        $this->putJson($this->url($p), ['status_khusus' => 'E', 'catatan' => 'Tidak ada bimbingan.'])
            ->assertOk()
            ->assertJsonPath('data.penilaian.huruf', 'E')
            ->assertJsonPath('data.penilaian.status_khusus', 'E');
    }

    public function test_validasi_isian_nilai(): void
    {
        [, $dosen, $p] = $this->kp(2021);

        Sanctum::actingAs($dosen);

        $this->putJson($this->url($p), [])->assertStatus(422)->assertJsonValidationErrors('nilai');

        $this->putJson($this->url($p), ['nilai' => ['bimbingan_tata_tulis' => 80]])
            ->assertStatus(422)->assertJsonValidationErrors('nilai.presentasi');

        $this->putJson($this->url($p), $this->nilai2019(101, 80))
            ->assertStatus(422)->assertJsonValidationErrors('nilai.bimbingan_tata_tulis');

        $this->putJson($this->url($p), $this->nilai2019(-1, 80))
            ->assertStatus(422)->assertJsonValidationErrors('nilai.bimbingan_tata_tulis');

        $this->putJson($this->url($p), ['nilai' => [
            'bimbingan_tata_tulis' => 80, 'presentasi' => 80, 'kreativitas' => 90,
        ]])->assertStatus(422)->assertJsonValidationErrors('nilai');

        $this->putJson($this->url($p), ['status_khusus' => 'X'])
            ->assertStatus(422)->assertJsonValidationErrors('status_khusus');

        $this->putJson($this->url($p), $this->nilai2019() + ['batas_waktu_bimbingan' => '31-01-2027'])
            ->assertStatus(422)->assertJsonValidationErrors('batas_waktu_bimbingan');

        $this->assertNull($p->fresh()->penilaian);
    }

    /* ---------- final ---------- */

    public function test_finalisasi_mengunci_nilai_dan_memberi_tahu_mahasiswa(): void
    {
        [$mahasiswa, $dosen, $p] = $this->kp(2021);

        Sanctum::actingAs($dosen);

        $this->postJson($this->url($p, '/final'))->assertStatus(409);

        $this->putJson($this->url($p), $this->nilai2019())->assertCreated();
        $this->resetNotifikasi();

        $this->postJson($this->url($p, '/final'))
            ->assertOk()
            ->assertJsonPath('data.status', 'FINAL');

        $this->assertSame(['penilaian_kp.final'], $this->aksiUntuk($mahasiswa));

        $this->putJson($this->url($p), $this->nilai2019(70, 70))->assertStatus(409);
        $this->postJson($this->url($p, '/final'))->assertStatus(409);

        Sanctum::actingAs($mahasiswa);

        $response = $this->getJson('/api/kp/penilaian')
            ->assertOk()
            ->assertJsonPath('data.nilai_tersedia', true)
            ->assertJsonPath('data.penilaian.huruf', 'A-');

        $this->assertEquals(84, $response->json('data.penilaian.nilai_akhir'));
    }

    public function test_mahasiswa_tidak_melihat_nilai_sebelum_final(): void
    {
        [$mahasiswa, $dosen, $p] = $this->kp(2021);

        Sanctum::actingAs($dosen);
        $this->putJson($this->url($p), $this->nilai2019())->assertCreated();

        Sanctum::actingAs($mahasiswa);

        $this->getJson('/api/kp/penilaian')
            ->assertOk()
            ->assertJsonPath('data.status', 'DRAFT')
            ->assertJsonPath('data.nilai_tersedia', false)
            ->assertJsonPath('data.penilaian', null);

        Sanctum::actingAs($this->makeUser('mahasiswa'));
        $this->getJson('/api/kp/penilaian')->assertOk()->assertJsonPath('data', null);
    }

    /* ---------- akses ---------- */

    public function test_hanya_dosen_pembimbing_yang_bisa_menilai(): void
    {
        [$mahasiswa, , $p] = $this->kp(2021);
        $dosenLain = $this->makeUser('dosen');

        Sanctum::actingAs($dosenLain);
        $this->getJson($this->url($p))->assertForbidden();
        $this->putJson($this->url($p), $this->nilai2019())->assertForbidden();
        $this->postJson($this->url($p, '/final'))->assertForbidden();

        foreach ([$mahasiswa, $this->makeUser('staff'), $this->makeUser('kaprodi')] as $user) {
            Sanctum::actingAs($user);
            $this->putJson($this->url($p), $this->nilai2019())->assertForbidden();
        }

        $this->assertNull($p->fresh()->penilaian);

        // KP yang belum disetujui
        [, $dosen, $pending] = $this->kp(2021, 'PENDING');

        Sanctum::actingAs($dosen);
        $this->putJson($this->url($pending), $this->nilai2019())->assertStatus(409);
    }

    public function test_daftar_dosen_hanya_mahasiswa_bimbingan_sendiri_dengan_filter_status(): void
    {
        $dosenA = $this->makeUser('dosen');
        $dosenB = $this->makeUser('dosen');

        [, , $p1] = $this->kp(2021, 'APPROVED', $dosenA);
        $this->kp(2024, 'APPROVED', $dosenA);
        $this->kp(2022, 'APPROVED', $dosenB);

        Sanctum::actingAs($dosenA);
        $this->putJson($this->url($p1), $this->nilai2019())->assertCreated();

        $this->getJson('/api/kp/dosen/penilaian')->assertOk()->assertJsonCount(2, 'data');
        $this->getJson('/api/kp/dosen/penilaian?status=BELUM')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/kp/dosen/penilaian?status=DRAFT')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.pendaftaran_kp_id', $p1->id);
        $this->getJson('/api/kp/dosen/penilaian?status=FINAL')->assertOk()->assertJsonCount(0, 'data');

        Sanctum::actingAs($dosenB);
        $this->getJson('/api/kp/dosen/penilaian')->assertOk()->assertJsonCount(1, 'data');
    }

    /* ---------- staff, kaprodi, sekprodi ---------- */

    public function test_staff_melihat_penilaian_dengan_filter_status_dan_skema(): void
    {
        [, $d1, $belum] = $this->kp(2021);
        [, $d2, $draft] = $this->kp(2024);
        [, $d3, $final] = $this->kp(2021);

        Sanctum::actingAs($d2);
        $this->putJson($this->url($draft), $this->nilai2024())->assertCreated();

        Sanctum::actingAs($d3);
        $this->putJson($this->url($final), $this->nilai2019())->assertCreated();
        $this->postJson($this->url($final, '/final'))->assertOk();

        Sanctum::actingAs($this->makeUser('staff'));

        $this->getJson('/api/kp/staff/penilaian')->assertOk()->assertJsonCount(3, 'data');

        $this->getJson('/api/kp/staff/penilaian?status=BELUM')
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.pendaftaran_kp_id', $belum->id);
        $this->getJson('/api/kp/staff/penilaian?status=DRAFT')
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.pendaftaran_kp_id', $draft->id);
        $this->getJson('/api/kp/staff/penilaian?status=FINAL')
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.pendaftaran_kp_id', $final->id);

        $this->getJson('/api/kp/staff/penilaian?skema=kp-2024')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/kp/staff/penilaian?skema=kp-2019')->assertOk()->assertJsonCount(2, 'data');
        $this->getJson('/api/kp/staff/penilaian?skema=tidak-ada')->assertStatus(422);

        $this->getJson("/api/kp/staff/penilaian/{$final->id}")
            ->assertOk()
            ->assertJsonPath('data.status', 'FINAL')
            ->assertJsonPath('data.penilaian.huruf', 'A-');

        Sanctum::actingAs($this->makeUser('mahasiswa'));
        $this->getJson('/api/kp/staff/penilaian')->assertForbidden();

        $this->assertNotNull($d1);
    }

    public function test_membuka_kunci_nilai_hanya_kaprodi_dan_sekprodi(): void
    {
        [, $dosen, $p] = $this->kp(2021);

        Sanctum::actingAs($dosen);
        $this->putJson($this->url($p), $this->nilai2019())->assertCreated();

        Sanctum::actingAs($this->makeUser('kaprodi'));
        $this->patchJson("/api/kp/staff/penilaian/{$p->id}/buka")->assertStatus(409); // belum final

        Sanctum::actingAs($dosen);
        $this->postJson($this->url($p, '/final'))->assertOk();

        Sanctum::actingAs($this->makeUser('staff'));
        $this->patchJson("/api/kp/staff/penilaian/{$p->id}/buka")->assertForbidden();

        Sanctum::actingAs($this->makeUser('sekprodi'));
        $this->patchJson("/api/kp/staff/penilaian/{$p->id}/buka")
            ->assertOk()
            ->assertJsonPath('data.status', 'DRAFT');

        Sanctum::actingAs($dosen);
        $this->putJson($this->url($p), $this->nilai2019(90, 90))
            ->assertOk()
            ->assertJsonPath('data.penilaian.huruf', 'A');
    }

    public function test_skema_tetap_mengikuti_penilaian_yang_tersimpan(): void
    {
        [, $dosen, $p] = $this->kp(2021);

        Sanctum::actingAs($dosen);
        $this->putJson($this->url($p), $this->nilai2019())->assertCreated();

        $p->update(['angkatan' => 2024]);

        $this->getJson($this->url($p))->assertOk()->assertJsonPath('data.skema.kode', 'kp-2019');
    }

    /* ---------- angkatan saat mendaftar KP ---------- */

    public function test_pendaftaran_kp_wajib_mengisi_angkatan(): void
    {
        $dosen = $this->makeUser('dosen');

        $payload = [
            'alamat' => 'Jl. Contoh No. 1',
            'tempat_lahir' => 'Bandung',
            'tanggal_lahir' => '2003-05-10',
            'email_widyatama' => 'mhs@widyatama.ac.id',
            'nomor_telepon' => '08123456789',
            'ipk' => 3.5,
            'judul_kp' => 'Judul KP Contoh',
            'jenis_kp' => 'rekognisi',
            'dosen_usulan_1_id' => $dosen->dosen->id,
            'nama_perusahaan' => 'PT Contoh',
            'bidang_usaha' => 'IT',
            'alamat_perusahaan' => 'Jl. PT No. 2',
            'kota' => 'Bandung',
            'kontak_perusahaan' => '022123456',
            'pembimbing_lapangan' => 'Pak PIC',
        ];

        Sanctum::actingAs($this->makeUser('mahasiswa'));

        $this->postJson('/api/kp/pendaftaran', $payload)
            ->assertStatus(422)->assertJsonValidationErrors('angkatan');

        $this->postJson('/api/kp/pendaftaran', $payload + ['angkatan' => 1999])
            ->assertStatus(422)->assertJsonValidationErrors('angkatan');

        $this->postJson('/api/kp/pendaftaran', $payload + ['angkatan' => 2024])
            ->assertCreated()
            ->assertJsonFragment(['angkatan' => 2024]);

        $this->assertSame(2024, PendaftaranKP::firstOrFail()->angkatan);
    }
}
