<?php

namespace Tests\Feature;

use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesKpFixtures;
use Tests\Concerns\CreatesTaFixtures;
use Tests\TestCase;

class DaftarDosenBimbinganTest extends TestCase
{
    use RefreshDatabase;
    use CreatesKpFixtures;
    use CreatesTaFixtures;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);
    }

    public function test_daftar_dosen_menampilkan_jumlah_bimbingan_kp_dan_ta_untuk_semua_peran(): void
    {
        $dosenA = $this->makeUser('dosen');
        $dosenB = $this->makeUser('dosen');
        $dosenC = $this->makeUser('dosen');

        // dosen A: 2 mahasiswa KP
        $this->makePendaftaran($this->makeUser('mahasiswa'), $dosenA, 'APPROVED', true);
        $this->makePendaftaran($this->makeUser('mahasiswa'), $dosenA, 'APPROVED', true);

        // dosen A: pembimbing utama 1 TA, dosen B: co-pembimbing TA yang sama
        $ta = $this->makeTa($this->makeUser('mahasiswa'), $dosenA, $dosenB, 'APPROVED');
        $this->tambahPembimbingTa($ta, $dosenA, $dosenB);

        foreach (['mahasiswa', 'staff', 'kaprodi'] as $role) {
            Sanctum::actingAs($this->makeUser($role));

            $baris = collect($this->getJson('/api/dosen')->assertOk()->json('data'))->keyBy('id');

            $this->assertSame(2, $baris[$dosenA->dosen->id]['jumlah_bimbingan_kp']);
            $this->assertSame(1, $baris[$dosenA->dosen->id]['jumlah_bimbingan_ta']);

            $this->assertSame(0, $baris[$dosenB->dosen->id]['jumlah_bimbingan_kp']);
            $this->assertSame(1, $baris[$dosenB->dosen->id]['jumlah_bimbingan_ta']);

            $this->assertSame(0, $baris[$dosenC->dosen->id]['jumlah_bimbingan_kp']);
            $this->assertSame(0, $baris[$dosenC->dosen->id]['jumlah_bimbingan_ta']);
        }
    }

    public function test_pencarian_nama_dosen_tetap_menyertakan_jumlah_bimbingan(): void
    {
        $dosen = $this->makeUser('dosen');
        $dosen->update(['name' => 'Dr. Contoh Pembimbing']);
        $this->makeUser('dosen');

        $this->makePendaftaran($this->makeUser('mahasiswa'), $dosen, 'APPROVED', true);

        Sanctum::actingAs($this->makeUser('mahasiswa'));

        $this->getJson('/api/dosen?q=pembimbing')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.name', 'Dr. Contoh Pembimbing')
            ->assertJsonPath('data.0.jumlah_bimbingan_kp', 1)
            ->assertJsonPath('data.0.jumlah_bimbingan_ta', 0);
    }
}
