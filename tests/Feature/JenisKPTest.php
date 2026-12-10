<?php

namespace Tests\Feature;

use App\Models\PendaftaranKP;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesKpFixtures;
use Tests\TestCase;

class JenisKPTest extends TestCase
{
    use RefreshDatabase;
    use CreatesKpFixtures;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);
    }

    private function payloadKp(User $dosen, array $override = []): array
    {
        return array_merge([
            'alamat' => 'Jl. Contoh No. 1',
            'tempat_lahir' => 'Bandung',
            'tanggal_lahir' => '2003-05-10',
            'email_widyatama' => 'mhs@widyatama.ac.id',
            'nomor_telepon' => '08123456789',
            'ipk' => 3.5,
            'judul_kp' => 'Judul KP Contoh',
            'jenis_kp' => 'rekognisi',
            'angkatan' => 2022,
            'dosen_usulan_1_id' => $dosen->dosen->id,
            'nama_perusahaan' => 'PT Contoh',
            'bidang_usaha' => 'IT',
            'alamat_perusahaan' => 'Jl. PT No. 2',
            'kota' => 'Bandung',
            'kontak_perusahaan' => '022123456',
            'pembimbing_lapangan' => 'Pak PIC',
        ], $override);
    }

    private function entry(): array
    {
        return [
            'tanggal' => now()->toDateString(),
            'bidang_kerja' => 'Backend',
            'deskripsi_kegiatan' => 'Membuat API',
            'proses_penyelesaian' => 'Diskusi dengan PIC',
            'luaran_hasil' => 'Endpoint berjalan',
            'nama_pic' => 'Pak PIC',
        ];
    }

    /* ---------- pendaftaran ---------- */

    public function test_jenis_kp_wajib_diisi_dan_hanya_menerima_nilai_yang_dikenal(): void
    {
        $dosen = $this->makeUser('dosen');

        Sanctum::actingAs($this->makeUser('mahasiswa'));

        $tanpaJenis = $this->payloadKp($dosen);
        unset($tanpaJenis['jenis_kp']);

        $this->postJson('/api/kp/pendaftaran', $tanpaJenis)
            ->assertStatus(422)->assertJsonValidationErrors('jenis_kp');

        $this->postJson('/api/kp/pendaftaran', $this->payloadKp($dosen, ['jenis_kp' => 'lainnya']))
            ->assertStatus(422)->assertJsonValidationErrors('jenis_kp');

        $this->assertSame(0, PendaftaranKP::count());
    }

    public function test_pendaftaran_kp_menyimpan_dan_menampilkan_jenis_kp(): void
    {
        $dosen = $this->makeUser('dosen');
        $mahasiswa = $this->makeUser('mahasiswa');

        Sanctum::actingAs($mahasiswa);

        $this->postJson('/api/kp/pendaftaran', $this->payloadKp($dosen, ['jenis_kp' => 'non_rekognisi']))
            ->assertCreated()
            ->assertJsonFragment(['jenis_kp' => 'non_rekognisi']);

        $this->assertSame('non_rekognisi', PendaftaranKP::firstOrFail()->jenis_kp);

        $this->getJson('/api/kp/pendaftaran')
            ->assertOk()
            ->assertJsonFragment(['jenis_kp' => 'non_rekognisi']);
    }

    public function test_data_kp_lama_dianggap_rekognisi(): void
    {
        $pendaftaran = $this->makePendaftaran(
            $this->makeUser('mahasiswa'),
            $this->makeUser('dosen'),
            'APPROVED',
            true
        );

        $this->assertSame('rekognisi', $pendaftaran->fresh()->jenis_kp);
        $this->assertTrue($pendaftaran->fresh()->wajibLogbook());
    }

    /* ---------- logbook ---------- */

    public function test_logbook_hanya_untuk_kp_rekognisi(): void
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $dosen = $this->makeUser('dosen');
        $pendaftaran = $this->makePendaftaran($mahasiswa, $dosen, 'APPROVED', true);

        Sanctum::actingAs($mahasiswa);

        // rekognisi (bawaan): logbook bisa diisi
        $this->postJson('/api/kp/logbook', $this->entry())->assertCreated();

        // non-rekognisi: logbook ditolak dan daftar kosong
        $pendaftaran->update(['jenis_kp' => 'non_rekognisi']);

        $this->postJson('/api/kp/logbook', $this->entry())
            ->assertStatus(409)
            ->assertJsonPath('success', false);

        $this->getJson('/api/kp/logbook')
            ->assertOk()
            ->assertJsonCount(0, 'data')
            ->assertJsonPath('message', 'KP non-rekognisi tidak memerlukan logbook.');

        $this->assertSame(1, $pendaftaran->logbook()->count());

        // kembali ke rekognisi: bisa lagi
        $pendaftaran->update(['jenis_kp' => 'rekognisi']);

        $this->postJson('/api/kp/logbook', $this->entry())->assertCreated();
        $this->getJson('/api/kp/logbook')->assertOk()->assertJsonCount(2, 'data');
    }
}
