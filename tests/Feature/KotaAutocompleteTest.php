<?php

namespace Tests\Feature;

use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesKpFixtures;
use Tests\TestCase;

class KotaAutocompleteTest extends TestCase
{
    use RefreshDatabase;
    use CreatesKpFixtures;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);
    }

    private function saran(string $query): array
    {
        return $this->getJson('/api/kota?' . $query)->assertOk()->json('data');
    }

    public function test_saran_kota_dari_daftar_awal_dengan_yang_diawali_kata_kunci_lebih_dulu(): void
    {
        Sanctum::actingAs($this->makeUser('mahasiswa'));

        $hasil = $this->saran('q=band');

        $this->assertContains('Bandung', $hasil);
        $this->assertContains('Bandar Lampung', $hasil);
        $this->assertContains('Kabupaten Bandung', $hasil);

        // yang diawali "Band" tampil sebelum yang hanya memuatnya di tengah
        $this->assertStringStartsWith('Band', $hasil[0]);
        $this->assertStringStartsWith('Band', $hasil[1]);
        $this->assertSame('Kabupaten Bandung', collect($hasil)->first(fn ($kota) => str_starts_with($kota, 'Kabupaten')));
        $this->assertLessThan(
            array_search('Kabupaten Bandung', $hasil, true),
            array_search('Bandung', $hasil, true)
        );
    }

    public function test_pencarian_tidak_peduli_huruf_besar_kecil(): void
    {
        Sanctum::actingAs($this->makeUser('mahasiswa'));

        $this->assertContains('Bandung', $this->saran('q=BANDUNG'));
        $this->assertContains('Yogyakarta', $this->saran('q=yogya'));
    }

    public function test_kota_yang_pernah_diisi_pada_pendaftaran_kp_ikut_menjadi_saran_tanpa_duplikat(): void
    {
        $dosen = $this->makeUser('dosen');

        $baru = $this->makePendaftaran($this->makeUser('mahasiswa'), $dosen, 'PENDING', false);
        $baru->update(['kota' => 'Kota Fiktif Baru']);

        $sama = $this->makePendaftaran($this->makeUser('mahasiswa'), $dosen, 'PENDING', false);
        $sama->update(['kota' => 'bandung']); // sudah ada di daftar awal ("Bandung")

        Sanctum::actingAs($this->makeUser('mahasiswa'));

        $this->assertContains('Kota Fiktif Baru', $this->saran('q=fiktif'));

        $bandung = collect($this->saran('q=bandung'))
            ->filter(fn ($kota) => strtolower($kota) === 'bandung');

        $this->assertCount(1, $bandung);
    }

    public function test_batas_jumlah_saran_dan_validasi(): void
    {
        Sanctum::actingAs($this->makeUser('dosen'));

        $this->assertCount(10, $this->saran('q=a'));
        $this->assertCount(3, $this->saran('q=a&limit=3'));

        $this->getJson('/api/kota?q=a&limit=0')->assertStatus(422);
        $this->getJson('/api/kota?q=a&limit=21')->assertStatus(422);
        $this->getJson('/api/kota')->assertStatus(422)->assertJsonValidationErrors('q');
    }

    public function test_karakter_khusus_tidak_dianggap_pola_dan_wajib_login(): void
    {
        $this->getJson('/api/kota?q=band')->assertUnauthorized();

        Sanctum::actingAs($this->makeUser('staff'));

        $this->assertSame([], $this->saran('q=%25'));
        $this->assertSame([], $this->saran('q=_'));
    }
}
