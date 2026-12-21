<?php

namespace Tests\Feature;

use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesKpFixtures;
use Tests\TestCase;

class KartuBimbinganKPTest extends TestCase
{
    use RefreshDatabase;
    use CreatesKpFixtures;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);
    }

    private function url(int $id, string $query = ''): string
    {
        return "/api/kp/staff/pendaftaran/{$id}/kartu-bimbingan/pdf{$query}";
    }

    public function test_staff_mengunduh_kartu_bimbingan_untuk_kp_yang_disetujui(): void
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $p = $this->makePendaftaran($mahasiswa, $this->makeUser('dosen'), 'APPROVED', true);

        Sanctum::actingAs($this->makeUser('staff'));

        $response = $this->get($this->url($p->id, '?batas_waktu=2027-06-30'), ['Accept' => 'application/json'])
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');

        $this->assertStringStartsWith('%PDF', $response->getContent());
        $this->assertStringContainsString(
            $mahasiswa->nomor_induk,
            (string) $response->headers->get('Content-Disposition')
        );
    }

    public function test_kartu_tetap_bisa_dibuat_sebelum_pembimbing_ditetapkan(): void
    {
        $p = $this->makePendaftaran($this->makeUser('mahasiswa'), $this->makeUser('dosen'), 'APPROVED', false);

        Sanctum::actingAs($this->makeUser('kaprodi'));

        $response = $this->get($this->url($p->id), ['Accept' => 'application/json'])->assertOk();

        $this->assertStringStartsWith('%PDF', $response->getContent());
    }

    public function test_kartu_ditolak_untuk_kp_yang_belum_disetujui_dan_tanggal_tidak_valid(): void
    {
        $dosen = $this->makeUser('dosen');
        $pending = $this->makePendaftaran($this->makeUser('mahasiswa'), $dosen, 'PENDING', false);
        $approved = $this->makePendaftaran($this->makeUser('mahasiswa'), $dosen, 'APPROVED', true);

        Sanctum::actingAs($this->makeUser('staff'));

        $this->getJson($this->url($pending->id))->assertStatus(409);
        $this->getJson($this->url($approved->id, '?batas_waktu=30-06-2027'))
            ->assertStatus(422)
            ->assertJsonValidationErrors('batas_waktu');
    }

    public function test_hanya_staff_sekprodi_kaprodi_yang_bisa_mengunduh_kartu(): void
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $dosen = $this->makeUser('dosen');
        $p = $this->makePendaftaran($mahasiswa, $dosen, 'APPROVED', true);

        $this->getJson($this->url($p->id))->assertUnauthorized();

        foreach ([$mahasiswa, $dosen] as $user) {
            Sanctum::actingAs($user);
            $this->getJson($this->url($p->id))->assertForbidden();
        }

        Sanctum::actingAs($this->makeUser('sekprodi'));
        $this->get($this->url($p->id), ['Accept' => 'application/json'])->assertOk();
    }
}
