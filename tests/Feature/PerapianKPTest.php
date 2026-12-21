<?php

namespace Tests\Feature;

use App\Http\Controllers\DokumenKPController;
use App\Models\PendaftaranKP;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesKpFixtures;
use Tests\TestCase;

class PerapianKPTest extends TestCase
{
    use RefreshDatabase;
    use CreatesKpFixtures;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);
        Storage::fake('local');
    }

    private function tambahDokumen(PendaftaranKP $pendaftaran, array $jenisList): void
    {
        foreach ($jenisList as $jenis) {
            $pendaftaran->dokumen()->create([
                'jenis' => $jenis,
                'nama_file' => "{$jenis}.pdf",
                'path' => "dokumen-kp/pendaftaran/{$pendaftaran->id}/{$jenis}.pdf",
                'ukuran' => 7,
                'mime_type' => 'application/pdf',
            ]);
        }
    }

    private function unggah(PendaftaranKP $pendaftaran, string $jenis)
    {
        return $this->post(
            "/api/kp/pendaftaran/{$pendaftaran->id}/dokumen",
            [
                'jenis' => $jenis,
                'file' => UploadedFile::fake()->create("{$jenis}.pdf", 100, 'application/pdf'),
            ],
            ['Accept' => 'application/json']
        );
    }

    /* ---------- persetujuan pendaftaran KP ---------- */

    public function test_pendaftaran_kp_tidak_bisa_disetujui_jika_dokumen_wajib_belum_lengkap(): void
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $dosen = $this->makeUser('dosen');
        $staff = $this->makeUser('staff');
        $pendaftaran = $this->makePendaftaran($mahasiswa, $dosen, 'PENDING', false);
        $this->tambahDokumen($pendaftaran, ['transkrip']);

        Sanctum::actingAs($staff);

        $response = $this->patchJson("/api/kp/staff/pendaftaran/{$pendaftaran->id}/approve")
            ->assertStatus(409)
            ->assertJsonCount(2, 'data.dokumen_kurang');

        $this->assertEqualsCanonicalizing(['krs', 'bayar'], $response->json('data.dokumen_kurang'));
        $this->assertSame('PENDING', $pendaftaran->fresh()->status);
    }

    public function test_pendaftaran_kp_bisa_disetujui_jika_dokumen_lengkap(): void
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $dosen = $this->makeUser('dosen');
        $staff = $this->makeUser('staff');
        $pendaftaran = $this->makePendaftaran($mahasiswa, $dosen, 'PENDING', false);
        $this->tambahDokumen($pendaftaran, DokumenKPController::JENIS_WAJIB);

        Sanctum::actingAs($staff);

        $this->patchJson("/api/kp/staff/pendaftaran/{$pendaftaran->id}/approve")
            ->assertOk()
            ->assertJsonPath('data.status', 'APPROVED');

        // sudah disetujui, tidak bisa disetujui lagi
        $this->patchJson("/api/kp/staff/pendaftaran/{$pendaftaran->id}/approve")->assertStatus(409);
    }

    /* ---------- dokumen pendaftaran KP ---------- */

    public function test_dokumen_pendaftaran_kp_masih_bisa_diunggah_saat_pending(): void
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $dosen = $this->makeUser('dosen');
        $pendaftaran = $this->makePendaftaran($mahasiswa, $dosen, 'PENDING', false);

        Sanctum::actingAs($mahasiswa);

        $this->unggah($pendaftaran, 'transkrip')->assertCreated();
        $this->unggah($pendaftaran, 'krs')->assertCreated();

        $this->unggah($pendaftaran, 'foto')->assertStatus(422)->assertJsonValidationErrors('jenis');
    }

    public function test_dokumen_pendaftaran_kp_terkunci_setelah_disetujui(): void
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $dosen = $this->makeUser('dosen');
        $pendaftaran = $this->makePendaftaran($mahasiswa, $dosen, 'APPROVED', false);
        $this->tambahDokumen($pendaftaran, DokumenKPController::JENIS_WAJIB);

        Sanctum::actingAs($mahasiswa);

        $this->unggah($pendaftaran, 'transkrip')->assertStatus(409);

        $this->assertSame(3, $pendaftaran->dokumen()->count());
    }

    /* ---------- route sisa uji sudah dihapus ---------- */

    public function test_route_sisa_uji_sudah_dihapus(): void
    {
        $this->getJson('/api/test')->assertNotFound();

        Sanctum::actingAs($this->makeUser('staff'));

        $this->getJson('/api/test/staff')->assertNotFound();
        $this->getJson('/api/test/full-access')->assertNotFound();
        $this->getJson('/api/user')->assertNotFound();

        // endpoint pengganti tetap ada
        $this->getJson('/api/auth/me')->assertOk();
    }
}
