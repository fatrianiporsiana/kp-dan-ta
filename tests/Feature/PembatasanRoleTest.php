<?php

namespace Tests\Feature;

use App\Models\PendaftaranTA;
use App\Models\PengajuanSidangTA;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesKpFixtures;
use Tests\Concerns\CreatesTaFixtures;
use Tests\TestCase;

/**
 * Penetapan pembimbing dan penguji (beserta jadwal sidang) hanya oleh kaprodi dan sekprodi.
 * Staff tetap bisa melihat dan mengecek.
 */
class PembatasanRoleTest extends TestCase
{
    use RefreshDatabase;
    use CreatesKpFixtures;
    use CreatesTaFixtures;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);
    }

    /** @return array{0: User, 1: User, 2: User, 3: PendaftaranTA} mahasiswa, dosen1, dosen2, ta */
    private function taDisetujui(): array
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $dosen1 = $this->makeUser('dosen');
        $dosen2 = $this->makeUser('dosen');

        return [$mahasiswa, $dosen1, $dosen2, $this->makeTa($mahasiswa, $dosen1, $dosen2, 'APPROVED')];
    }

    private function sidangSiap(): PengajuanSidangTA
    {
        [$mahasiswa, $utama, $co, $ta] = $this->taDisetujui();
        $this->tambahPembimbingTa($ta, $utama, $co);

        return $ta->pengajuanSidang()->create([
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
    }

    private function jadwal(array $penguji, array $override = []): array
    {
        return array_merge([
            'tanggal' => now()->addDays(7)->toDateString(),
            'waktu_mulai' => '09:00',
            'waktu_selesai' => '10:30',
            'ruang' => 'R.301',
            'dosen_penguji_ids' => array_map(fn (User $user) => $user->dosen->id, $penguji),
        ], $override);
    }

    /* ---------- pembimbing KP ---------- */

    public function test_penetapan_pembimbing_kp_hanya_kaprodi_dan_sekprodi(): void
    {
        $dosen = $this->makeUser('dosen');
        $p1 = $this->makePendaftaran($this->makeUser('mahasiswa'), $dosen, 'APPROVED', false);
        $p2 = $this->makePendaftaran($this->makeUser('mahasiswa'), $dosen, 'APPROVED', false);
        $payload = ['dosen_id' => $dosen->dosen->id];

        foreach (['staff', 'mahasiswa', 'dosen'] as $role) {
            Sanctum::actingAs($this->makeUser($role));

            $this->postJson("/api/kp/staff/pendaftaran/{$p1->id}/pembimbing", $payload)->assertForbidden();
        }

        $this->assertNull($p1->fresh()->pembimbing);

        Sanctum::actingAs($this->makeUser('kaprodi'));
        $this->postJson("/api/kp/staff/pendaftaran/{$p1->id}/pembimbing", $payload)->assertOk();

        Sanctum::actingAs($this->makeUser('sekprodi'));
        $this->postJson("/api/kp/staff/pendaftaran/{$p2->id}/pembimbing", $payload)->assertOk();
    }

    /* ---------- pembimbing TA ---------- */

    public function test_penetapan_pembimbing_ta_hanya_kaprodi_dan_sekprodi(): void
    {
        [, $d1, $d2, $ta1] = $this->taDisetujui();
        [, $d3, $d4, $ta2] = $this->taDisetujui();

        $payload1 = ['dosen_utama_id' => $d1->dosen->id, 'dosen_co_id' => $d2->dosen->id];
        $payload2 = ['dosen_utama_id' => $d3->dosen->id, 'dosen_co_id' => $d4->dosen->id];

        Sanctum::actingAs($this->makeUser('staff'));
        $this->postJson("/api/ta/staff/pendaftaran/{$ta1->id}/pembimbing", $payload1)->assertForbidden();

        $this->assertSame(0, $ta1->pembimbing()->count());

        Sanctum::actingAs($this->makeUser('kaprodi'));
        $this->postJson("/api/ta/staff/pendaftaran/{$ta1->id}/pembimbing", $payload1)->assertOk();

        Sanctum::actingAs($this->makeUser('sekprodi'));
        $this->postJson("/api/ta/staff/pendaftaran/{$ta2->id}/pembimbing", $payload2)->assertOk();
    }

    /* ---------- penguji dan jadwal sidang ---------- */

    public function test_penetapan_penguji_dan_jadwal_hanya_kaprodi_dan_sekprodi(): void
    {
        $sidangA = $this->sidangSiap();
        $sidangB = $this->sidangSiap();
        $pengujiA = [$this->makeUser('dosen'), $this->makeUser('dosen')];
        $pengujiB = [$this->makeUser('dosen')];

        $urlA = "/api/ta/staff/sidang/{$sidangA->id}/jadwal";
        $urlB = "/api/ta/staff/sidang/{$sidangB->id}/jadwal";

        // staff ditolak
        Sanctum::actingAs($this->makeUser('staff'));
        $this->putJson($urlA, $this->jadwal($pengujiA))->assertForbidden();
        $this->assertNull($sidangA->fresh()->jadwal);

        // kaprodi dan sekprodi diizinkan
        Sanctum::actingAs($this->makeUser('kaprodi'));
        $this->putJson($urlA, $this->jadwal($pengujiA))->assertCreated();

        Sanctum::actingAs($this->makeUser('sekprodi'));
        $this->putJson($urlB, $this->jadwal($pengujiB, ['ruang' => 'R.302']))->assertCreated();

        // staff tidak bisa membatalkan, kaprodi bisa
        Sanctum::actingAs($this->makeUser('staff'));
        $this->deleteJson($urlA)->assertForbidden();
        $this->assertNotNull($sidangA->fresh()->jadwal);

        Sanctum::actingAs($this->makeUser('kaprodi'));
        $this->deleteJson($urlA)->assertOk();
    }

    public function test_staff_tetap_bisa_melihat_dan_mengecek_jadwal(): void
    {
        $sidang = $this->sidangSiap();
        $penguji = [$this->makeUser('dosen')];

        Sanctum::actingAs($this->makeUser('staff'));

        $this->getJson('/api/ta/staff/siap-diuji')->assertOk();
        $this->getJson('/api/ta/staff/jadwal')->assertOk();

        $this->postJson("/api/ta/staff/sidang/{$sidang->id}/jadwal/cek", $this->jadwal($penguji))
            ->assertOk()
            ->assertJsonPath('data.tersedia', true);
    }
}
