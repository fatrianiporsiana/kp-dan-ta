<?php

namespace Tests\Feature;

use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesKpFixtures;
use Tests\TestCase;

class IsianAwalTATest extends TestCase
{
    use RefreshDatabase;
    use CreatesKpFixtures;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);
    }

    public function test_isian_awal_diambil_dari_pendaftaran_kp_terbaru(): void
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $dosen = $this->makeUser('dosen');

        $lama = $this->makePendaftaran($mahasiswa, $dosen, 'REJECTED', false);
        $lama->update(['alamat' => 'Alamat Lama']);

        $baru = $this->makePendaftaran($mahasiswa, $dosen, 'PENDING', false);
        $baru->update([
            'alamat' => 'Jl. Baru No. 5',
            'tempat_lahir' => 'Cimahi',
            'tanggal_lahir' => '2003-02-01',
            'email_widyatama' => 'baru@widyatama.ac.id',
            'nomor_telepon' => '0811111111',
            'ipk' => 3.75,
        ]);

        Sanctum::actingAs($mahasiswa);

        $response = $this->getJson('/api/ta/pendaftaran/isian-awal')
            ->assertOk()
            ->assertJsonPath('data.sumber.pendaftaran_kp_id', $baru->id)
            ->assertJsonPath('data.alamat', 'Jl. Baru No. 5')
            ->assertJsonPath('data.tempat_lahir', 'Cimahi')
            ->assertJsonPath('data.tanggal_lahir', '2003-02-01')
            ->assertJsonPath('data.email_widyatama', 'baru@widyatama.ac.id')
            ->assertJsonPath('data.nomor_telepon', '0811111111');

        $this->assertEquals(3.75, (float) $response->json('data.ipk'));
    }

    public function test_tanpa_pendaftaran_kp_isian_awal_kosong(): void
    {
        Sanctum::actingAs($this->makeUser('mahasiswa'));

        $this->getJson('/api/ta/pendaftaran/isian-awal')
            ->assertOk()
            ->assertJsonPath('data', null);
    }

    public function test_hanya_data_pendaftaran_kp_milik_sendiri_yang_dipakai(): void
    {
        $dosen = $this->makeUser('dosen');
        $saya = $this->makeUser('mahasiswa');
        $lain = $this->makeUser('mahasiswa');

        $milikLain = $this->makePendaftaran($lain, $dosen, 'PENDING', false);
        $milikLain->update(['alamat' => 'Alamat Orang Lain']);

        Sanctum::actingAs($saya);

        $this->getJson('/api/ta/pendaftaran/isian-awal')->assertOk()->assertJsonPath('data', null);
    }

    public function test_isian_awal_hanya_untuk_mahasiswa(): void
    {
        $this->getJson('/api/ta/pendaftaran/isian-awal')->assertUnauthorized();

        foreach (['staff', 'dosen'] as $role) {
            Sanctum::actingAs($this->makeUser($role));

            $this->getJson('/api/ta/pendaftaran/isian-awal')->assertForbidden();
        }
    }
}
