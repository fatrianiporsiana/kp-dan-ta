<?php

namespace Tests\Feature;

use App\Models\PendaftaranKP;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\TestResponse;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesKpFixtures;
use Tests\TestCase;

class DokumenPdfKPTest extends TestCase
{
    use RefreshDatabase;
    use CreatesKpFixtures;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);
    }

    /* ---------- helper ---------- */

    /** @return array{0: User, 1: User, 2: PendaftaranKP} */
    private function kp(int $angkatan = 2021): array
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $dosen = $this->makeUser('dosen');
        $pendaftaran = $this->makePendaftaran($mahasiswa, $dosen, 'APPROVED', true);
        $pendaftaran->update(['angkatan' => $angkatan]);

        return [$mahasiswa, $dosen, $pendaftaran->fresh()];
    }

    private function isiNilai(User $dosen, PendaftaranKP $p, bool $final = false): void
    {
        Sanctum::actingAs($dosen);

        $nilai = $p->angkatan >= 2024
            ? ['komunikasi' => 80, 'problem_solving' => 85, 'adaptasi' => 90, 'berfikir_kritis' => 75, 'kerjasama_tim' => 70, 'kreativitas' => 95]
            : ['bimbingan_tata_tulis' => 80, 'presentasi' => 90];

        $this->putJson("/api/kp/dosen/penilaian/{$p->id}", [
            'nilai' => $nilai,
            'tanggal_penyerahan_laporan' => '2026-12-01',
            'batas_waktu_bimbingan' => '2027-01-31',
            'catatan' => 'Laporan rapi.',
        ])->assertSuccessful();

        if ($final) {
            $this->postJson("/api/kp/dosen/penilaian/{$p->id}/final")->assertOk();
        }
    }

    private function logbook(PendaftaranKP $p, string $status, string $tanggal): void
    {
        $p->logbook()->create([
            'tanggal' => $tanggal,
            'bidang_kerja' => 'Backend',
            'deskripsi_kegiatan' => 'Membuat API',
            'proses_penyelesaian' => 'Diskusi dengan PIC',
            'luaran_hasil' => 'Endpoint berjalan',
            'nama_pic' => 'Pak PIC',
            'status' => $status,
            'verified_at' => $status === 'APPROVED' ? now() : null,
        ]);
    }

    private function assertPdf(TestResponse $response, ?string $memuatNamaFile = null): void
    {
        $response->assertOk()->assertHeader('Content-Type', 'application/pdf');

        $this->assertStringStartsWith('%PDF', $response->getContent());

        if ($memuatNamaFile !== null) {
            $this->assertStringContainsString($memuatNamaFile, (string) $response->headers->get('Content-Disposition'));
        }
    }

    private function unduh(string $url): TestResponse
    {
        return $this->get($url, ['Accept' => 'application/json']);
    }

    /* ---------- formulir nilai ---------- */

    public function test_dosen_pembimbing_dan_staff_mengunduh_formulir_nilai_format_2019(): void
    {
        [$mahasiswa, $dosen, $p] = $this->kp(2021);

        Sanctum::actingAs($dosen);
        $this->unduh("/api/kp/dosen/penilaian/{$p->id}/pdf")->assertStatus(409); // belum ada nilai

        $this->isiNilai($dosen, $p);

        Sanctum::actingAs($dosen);
        $this->assertPdf($this->unduh("/api/kp/dosen/penilaian/{$p->id}/pdf"), $mahasiswa->nomor_induk);

        Sanctum::actingAs($this->makeUser('staff'));
        $this->assertPdf($this->unduh("/api/kp/staff/penilaian/{$p->id}/pdf"));

        Sanctum::actingAs($this->makeUser('dosen'));
        $this->unduh("/api/kp/dosen/penilaian/{$p->id}/pdf")->assertForbidden();
    }

    public function test_formulir_nilai_format_2024_juga_bisa_dibuat(): void
    {
        [, $dosen, $p] = $this->kp(2024);

        $this->isiNilai($dosen, $p, true);

        Sanctum::actingAs($this->makeUser('kaprodi'));
        $this->assertPdf($this->unduh("/api/kp/staff/penilaian/{$p->id}/pdf"));
    }

    public function test_mahasiswa_mengunduh_formulir_nilai_hanya_setelah_final(): void
    {
        [$mahasiswa, $dosen, $p] = $this->kp(2021);

        $this->isiNilai($dosen, $p);

        Sanctum::actingAs($mahasiswa);
        $this->unduh('/api/kp/penilaian/pdf')->assertStatus(409);

        Sanctum::actingAs($dosen);
        $this->postJson("/api/kp/dosen/penilaian/{$p->id}/final")->assertOk();

        Sanctum::actingAs($mahasiswa);
        $this->assertPdf($this->unduh('/api/kp/penilaian/pdf'), $mahasiswa->nomor_induk);

        // mahasiswa tanpa KP yang disetujui
        Sanctum::actingAs($this->makeUser('mahasiswa'));
        $this->unduh('/api/kp/penilaian/pdf')->assertStatus(409);
    }

    /* ---------- logbook ---------- */

    public function test_logbook_pdf_hanya_berisi_entri_yang_disetujui_dan_bisa_diunduh_pihak_terkait(): void
    {
        [$mahasiswa, $dosen, $p] = $this->kp();

        Sanctum::actingAs($mahasiswa);
        $this->unduh('/api/kp/logbook/pdf')->assertStatus(409); // belum ada yang disetujui

        $this->logbook($p, 'PENDING', now()->toDateString());
        $this->unduh('/api/kp/logbook/pdf')->assertStatus(409);

        $this->logbook($p, 'APPROVED', now()->subDays(2)->toDateString());
        $this->logbook($p, 'APPROVED', now()->subDay()->toDateString());

        $this->assertPdf($this->unduh('/api/kp/logbook/pdf'), $mahasiswa->nomor_induk);

        Sanctum::actingAs($dosen);
        $this->assertPdf($this->unduh("/api/kp/dosen/mahasiswa/{$p->id}/logbook/pdf"));

        Sanctum::actingAs($this->makeUser('staff'));
        $this->assertPdf($this->unduh("/api/kp/staff/pendaftaran/{$p->id}/logbook/pdf"));

        Sanctum::actingAs($this->makeUser('dosen'));
        $this->unduh("/api/kp/dosen/mahasiswa/{$p->id}/logbook/pdf")->assertForbidden();

        Sanctum::actingAs($mahasiswa);
        $this->unduh("/api/kp/staff/pendaftaran/{$p->id}/logbook/pdf")->assertForbidden();
    }

    public function test_logbook_pdf_ditolak_untuk_kp_non_rekognisi(): void
    {
        [$mahasiswa, , $p] = $this->kp();

        $this->logbook($p, 'APPROVED', now()->toDateString());
        $p->update(['jenis_kp' => 'non_rekognisi']);

        Sanctum::actingAs($mahasiswa);
        $this->unduh('/api/kp/logbook/pdf')->assertStatus(409);
    }

    public function test_unduhan_pdf_wajib_login(): void
    {
        $this->unduh('/api/kp/penilaian/pdf')->assertUnauthorized();
        $this->unduh('/api/kp/logbook/pdf')->assertUnauthorized();
    }
}
