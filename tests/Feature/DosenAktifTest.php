<?php

namespace Tests\Feature;

use App\Models\PendaftaranTA;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesKpFixtures;
use Tests\Concerns\CreatesTaFixtures;
use Tests\TestCase;

class DosenAktifTest extends TestCase
{
    use RefreshDatabase;
    use CreatesKpFixtures;
    use CreatesTaFixtures;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);
    }

    private function dosenNonaktif(): User
    {
        $user = $this->makeUser('dosen');
        $user->dosen->update(['is_active' => false]);

        return $user->fresh();
    }

    public function test_dosen_baru_otomatis_aktif(): void
    {
        $this->assertTrue($this->makeUser('dosen')->dosen->fresh()->is_active);
    }

    public function test_filter_status_dosen(): void
    {
        $aktif = $this->makeUser('dosen')->dosen->id;
        $nonaktif = $this->dosenNonaktif()->dosen->id;
        $akunMati = $this->makeUser('dosen');
        $akunMati->update(['is_active' => false]);
        $akunMati = $akunMati->dosen->id;

        Sanctum::actingAs($this->makeUser('staff'));
        $ids = fn (string $query) => collect($this->getJson('/api/dosen' . $query)->assertOk()->json('data'))->pluck('id')->all();

        $this->assertSame([$aktif], $ids(''));
        $this->assertSame([$aktif], $ids('?status=aktif'));
        $this->assertEqualsCanonicalizing([$nonaktif, $akunMati], $ids('?status=nonaktif'));
        $this->assertEqualsCanonicalizing([$aktif, $nonaktif, $akunMati], $ids('?status=semua'));

        $data = collect($this->getJson('/api/dosen?status=semua')->json('data'))->keyBy('id');
        $this->assertTrue($data[$aktif]['is_active']);
        $this->assertFalse($data[$nonaktif]['is_active']);
        $this->assertTrue($data[$nonaktif]['akun_aktif']);
        $this->assertFalse($data[$akunMati]['is_active']);
        $this->assertFalse($data[$akunMati]['akun_aktif']);

        $this->getJson('/api/dosen?status=lain')->assertStatus(422);
    }

    public function test_mahasiswa_hanya_melihat_dosen_aktif(): void
    {
        $this->dosenNonaktif();
        Sanctum::actingAs($this->makeUser('mahasiswa'));

        $this->getJson('/api/dosen')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/dosen?status=semua')->assertForbidden();
        $this->getJson('/api/dosen?status=nonaktif')->assertForbidden();
    }

    public function test_staff_sekprodi_kaprodi_mengubah_status(): void
    {
        $dosen = $this->makeUser('dosen')->dosen;
        $url = "/api/dosen/{$dosen->id}/status";

        foreach (['staff', 'sekprodi', 'kaprodi'] as $role) {
            Sanctum::actingAs($this->makeUser($role));
            $this->patchJson($url, ['is_active' => false])->assertOk()->assertJsonPath('data.is_active', false);
            $this->assertFalse($dosen->fresh()->is_active);
            $this->patchJson($url, ['is_active' => true])->assertOk()->assertJsonPath('data.is_active', true);
        }

        $this->patchJson($url, [])->assertStatus(422)->assertJsonValidationErrors('is_active');

        foreach (['mahasiswa', 'dosen'] as $role) {
            Sanctum::actingAs($this->makeUser($role));
            $this->patchJson($url, ['is_active' => false])->assertForbidden();
        }

        $this->assertTrue($dosen->fresh()->is_active);
    }

    public function test_dosen_nonaktif_ditolak_sebagai_usulan_kp_dan_ta(): void
    {
        $nonaktif = $this->dosenNonaktif();
        Sanctum::actingAs($this->makeUser('mahasiswa'));

        $payload = [
            'dosen_usulan_1_id' => $nonaktif->dosen->id,
            'dosen_usulan_2_id' => $this->makeUser('dosen')->dosen->id,
        ];

        foreach (['/api/kp/pendaftaran', '/api/ta/pendaftaran'] as $url) {
            $this->postJson($url, $payload)
                ->assertStatus(422)
                ->assertJsonPath('errors.dosen_usulan_1_id.0', "Dosen {$nonaktif->name} sedang tidak aktif.")
                ->assertJsonMissingValidationErrors('dosen_usulan_2_id');
        }
    }

    public function test_dosen_nonaktif_ditolak_sebagai_pembimbing(): void
    {
        $aktif = $this->makeUser('dosen');
        $nonaktif = $this->dosenNonaktif();
        $kp = $this->makePendaftaran($this->makeUser('mahasiswa'), $aktif, 'APPROVED', false);
        $ta = $this->makeTa($this->makeUser('mahasiswa'), $aktif, $nonaktif);

        Sanctum::actingAs($this->makeUser('kaprodi'));

        $this->postJson("/api/kp/staff/pendaftaran/{$kp->id}/pembimbing", ['dosen_id' => $nonaktif->dosen->id])
            ->assertStatus(422)->assertJsonValidationErrors('dosen_id');

        $this->postJson("/api/ta/staff/pendaftaran/{$ta->id}/pembimbing", [
            'dosen_utama_id' => $aktif->dosen->id,
            'dosen_co_id' => $nonaktif->dosen->id,
        ])->assertStatus(422)->assertJsonValidationErrors('dosen_co_id');
    }

    public function test_penguji_nonaktif_ditolak_kecuali_sudah_ditetapkan_sebelumnya(): void
    {
        $utama = $this->makeUser('dosen');
        $co = $this->makeUser('dosen');
        $ta = $this->makeTa($this->makeUser('mahasiswa'), $utama, $co);
        $this->tambahPembimbingTa($ta, $utama, $co);
        $sidang = $this->sidang($ta);
        $penguji = $this->makeUser('dosen');
        $url = "/api/ta/staff/sidang/{$sidang->id}/jadwal";
        $payload = fn (array $ids, string $ruang) => [
            'tanggal' => now()->addDays(7)->toDateString(),
            'waktu_mulai' => '09:00',
            'waktu_selesai' => '10:30',
            'ruang' => $ruang,
            'dosen_penguji_ids' => $ids,
        ];

        Sanctum::actingAs($this->makeUser('kaprodi'));

        $this->putJson($url, $payload([$this->dosenNonaktif()->dosen->id], 'R.301'))
            ->assertStatus(422)->assertJsonValidationErrors('dosen_penguji_ids.0');

        $this->putJson($url, $payload([$penguji->dosen->id], 'R.301'))->assertCreated();

        $penguji->dosen->update(['is_active' => false]);

        $this->putJson($url, $payload([$penguji->dosen->id], 'R.302'))
            ->assertSuccessful()
            ->assertJsonPath('data.jadwal.ruang', 'R.302');
    }

    public function test_dosen_nonaktif_tetap_melihat_bimbingan_yang_berjalan(): void
    {
        $dosen = $this->makeUser('dosen');
        $kp = $this->makePendaftaran($this->makeUser('mahasiswa'), $dosen);
        $dosen->dosen->update(['is_active' => false]);

        Sanctum::actingAs($dosen->fresh());

        $this->getJson('/api/kp/dosen/mahasiswa')
            ->assertOk()
            ->assertJsonPath('data.0.pendaftaran_kp_id', $kp->id);
    }

    private function sidang(PendaftaranTA $ta)
    {
        return $ta->pengajuanSidang()->create([
            ...$ta->only([
                'alamat', 'tempat_lahir', 'tanggal_lahir', 'email_widyatama',
                'nomor_telepon', 'ipk', 'skor_toefl', 'judul_ta',
            ]),
            'jurnal_berbayar' => false,
            'status' => 'APPROVED',
            'dosen_confirmed_at' => now(),
            'submitted_at' => now(),
        ]);
    }
}
