<?php

namespace Tests\Feature;

use App\Models\PendaftaranKP;
use App\Models\User;
use App\Support\FormulirPermohonan;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesKpFixtures;
use Tests\Concerns\CreatesTaFixtures;
use Tests\TestCase;

class FormulirPermohonanTest extends TestCase
{
    use RefreshDatabase;
    use CreatesKpFixtures;
    use CreatesTaFixtures;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);

        // Nama Kaprodi diambil dari akun ber-role kaprodi, bukan dari PRODI_NAMA_KAPRODI di .env
        config(['prodi.nama_kaprodi' => null]);
    }

    public function test_nama_kaprodi_dari_env_dipakai_jika_diisi(): void
    {
        config(['prodi.nama_kaprodi' => 'Dr. Kaprodi Dari Env']);
        $this->makeUser('kaprodi');

        $mahasiswa = $this->makeUser('mahasiswa');
        $dosen = $this->makeUser('dosen');
        $kp = $this->makePendaftaran($mahasiswa, $dosen, 'APPROVED', true);

        $this->assertStringContainsString('Dr. Kaprodi Dari Env', $this->html(FormulirPermohonan::kp($kp->fresh())));
    }

    private function html(array $formulir): string
    {
        return view($formulir['view'], $formulir['data'])->render();
    }

    private function unduh(string $url)
    {
        return $this->get($url, ['Accept' => 'application/json']);
    }

    /* ---------- semester ---------- */

    public function test_semester_dihitung_dari_angkatan(): void
    {
        $this->assertSame(9, FormulirPermohonan::semester(2022, '2026-12-10'));
        $this->assertSame(9, FormulirPermohonan::semester(2022, '2027-01-15'));
        $this->assertSame(10, FormulirPermohonan::semester(2022, '2027-03-01'));
        $this->assertSame(1, FormulirPermohonan::semester(2026, '2026-09-01'));
        $this->assertNull(FormulirPermohonan::semester(null, '2026-12-10'));
        $this->assertNull(FormulirPermohonan::semester(2027, '2026-12-10'));
    }

    /* ---------- Form KP ---------- */

    public function test_form_kp_terisi_dari_data_pendaftaran(): void
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $dosen = $this->makeUser('dosen');
        $kp = $this->makePendaftaran($mahasiswa, $dosen, 'PENDING', false);
        $kp->update(['angkatan' => 2022, 'submitted_at' => '2026-12-10 09:00:00']);

        $formulir = FormulirPermohonan::kp($kp->fresh());
        $html = $this->html($formulir);

        $this->assertSame('Form_KP_' . $mahasiswa->nomor_induk . '.pdf', $formulir['nama_file']);
        $this->assertStringContainsString('Permohonan Izin Penyusunan dan', $html);
        $this->assertStringContainsString(e($mahasiswa->name), $html);
        $this->assertStringContainsString($mahasiswa->nomor_induk . ' / 9', $html);
        $this->assertStringContainsString('Judul KP Contoh', $html);
        $this->assertStringContainsString('PT Contoh', $html);
        $this->assertStringContainsString('Pak PIC', $html);
        $this->assertStringContainsString('022123456', $html);
        $this->assertStringContainsString(e($dosen->name), $html); // usulan pembimbing
        $this->assertStringContainsString('10 Desember 2026', $html);
        $this->assertStringContainsString('Tempat Kerja Praktek', $html);
        $this->assertStringContainsString('class="logo-panjang"', $html);
    }

    public function test_bagian_menyetujui_kp_terisi_setelah_disetujui(): void
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $usulan = $this->makeUser('dosen');
        $pembimbing = $this->makeUser('dosen');
        $kaprodi = $this->makeUser('kaprodi');

        $kp = $this->makePendaftaran($mahasiswa, $usulan, 'PENDING', false);
        $this->assertStringNotContainsString(e($kaprodi->name), $this->html(FormulirPermohonan::kp($kp)));

        $kp->update(['status' => 'APPROVED']);
        $kp->pembimbing()->create(['dosen_id' => $pembimbing->dosen->id]);

        $html = $this->html(FormulirPermohonan::kp($kp->fresh()));

        $this->assertStringContainsString(e($kaprodi->name), $html);
        $this->assertStringContainsString(e($pembimbing->name), $html);
    }

    public function test_mahasiswa_dan_staff_mengunduh_form_kp(): void
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $kp = $this->makePendaftaran($mahasiswa, $this->makeUser('dosen'), 'PENDING', false);

        Sanctum::actingAs($mahasiswa);
        $this->unduh('/api/kp/pendaftaran/formulir/pdf')
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf')
            ->assertHeader('Content-Disposition', 'attachment; filename="Form_KP_' . $mahasiswa->nomor_induk . '.pdf"');

        foreach (['staff', 'sekprodi', 'kaprodi'] as $role) {
            Sanctum::actingAs($this->makeUser($role));
            $this->unduh("/api/kp/staff/pendaftaran/{$kp->id}/formulir/pdf")->assertOk();
        }

        Sanctum::actingAs($mahasiswa);
        $this->unduh("/api/kp/staff/pendaftaran/{$kp->id}/formulir/pdf")->assertForbidden();
    }

    public function test_form_kp_tidak_tersedia_tanpa_pendaftaran_terkirim(): void
    {
        Sanctum::actingAs($this->makeUser('mahasiswa'));
        $this->unduh('/api/kp/pendaftaran/formulir/pdf')->assertStatus(409);

        Sanctum::actingAs($this->makeUser('dosen'));
        $this->unduh('/api/kp/pendaftaran/formulir/pdf')->assertForbidden();

        $this->app['auth']->forgetGuards();
        $this->unduh('/api/kp/pendaftaran/formulir/pdf')->assertUnauthorized();
    }

    /* ---------- Form TA Skripsi dan Jurnal Mandiri ---------- */

    public function test_form_ta_skripsi_terisi_dari_data_pendaftaran(): void
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $d1 = $this->makeUser('dosen');
        $d2 = $this->makeUser('dosen');

        // Angkatan diambil dari pendaftaran KP mahasiswa
        $kp = $this->makePendaftaran($mahasiswa, $d1, 'APPROVED', false);
        $kp->update(['angkatan' => 2022]);

        $ta = $this->makeTa($mahasiswa, $d1, $d2, 'PENDING');
        $ta->update(['submitted_at' => '2026-12-10 09:00:00']);

        $formulir = FormulirPermohonan::ta($ta->fresh());
        $html = $this->html($formulir);

        $this->assertSame('Form_TA_Skripsi_' . $mahasiswa->nomor_induk . '.pdf', $formulir['nama_file']);
        $this->assertStringContainsString('Permohonan Izin Bimbingan Tugas Akhir (TA)', $html);
        $this->assertStringContainsString(e($mahasiswa->name) . ' / 10 Mei 2003', $html);
        $this->assertStringContainsString($mahasiswa->nomor_induk . ' / 9', $html);
        $this->assertStringContainsString('Judul TA Contoh', $html);
        $this->assertStringContainsString('08123456789', $html);
        $this->assertStringContainsString(e($d2->name), $html);
        $this->assertStringContainsString('Proposal Tugas Akhir', $html);
        $this->assertStringContainsString('Bimbingan TA &amp; Penyusunan Tugas Akhir', $html);
        $this->assertStringNotContainsString('Tempat Kerja Praktek', $html);
    }

    public function test_jalur_jurnal_memakai_form_jurnal_mandiri(): void
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $ta = $this->makeTa($mahasiswa, $this->makeUser('dosen'), $this->makeUser('dosen'), 'PENDING');
        $ta->update(['jalur' => 'jurnal']);

        $formulir = FormulirPermohonan::ta($ta->fresh());
        $html = $this->html($formulir);

        $this->assertSame('Form_Jurnal_Mandiri_' . $mahasiswa->nomor_induk . '.pdf', $formulir['nama_file']);
        $this->assertStringContainsString('Permohonan Izin Bimbingan Jurnal', $html);
        $this->assertStringContainsString('Bandung, 10 Mei 2003', $html); // tempat, tanggal lahir
        $this->assertStringContainsString('Menyetujui : Bimbingan Jurnal', $html);
    }

    public function test_bagian_menyetujui_ta_terisi_pembimbing_utama_dan_co(): void
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $utama = $this->makeUser('dosen');
        $co = $this->makeUser('dosen');
        $kaprodi = $this->makeUser('kaprodi');

        $ta = $this->makeTa($mahasiswa, $this->makeUser('dosen'), $this->makeUser('dosen'), 'APPROVED');
        $this->assertStringNotContainsString(e($kaprodi->name), $this->html(FormulirPermohonan::ta($ta)));

        $this->tambahPembimbingTa($ta, $utama, $co);
        $html = $this->html(FormulirPermohonan::ta($ta->fresh()));

        $this->assertStringContainsString(e($kaprodi->name), $html);
        $this->assertStringContainsString(e($utama->name), $html);
        $this->assertStringContainsString(e($co->name), $html);
    }

    public function test_mahasiswa_dan_staff_mengunduh_form_ta(): void
    {
        $mahasiswa = $this->makeUser('mahasiswa');

        Sanctum::actingAs($mahasiswa);
        $this->unduh('/api/ta/pendaftaran/formulir/pdf')->assertStatus(409);

        $draft = $this->makeTa($mahasiswa, $this->makeUser('dosen'), $this->makeUser('dosen'), 'DRAFT');
        $this->unduh('/api/ta/pendaftaran/formulir/pdf')->assertStatus(409);

        Sanctum::actingAs($this->makeUser('staff'));
        $this->unduh("/api/ta/staff/pendaftaran/{$draft->id}/formulir/pdf")->assertNotFound();

        $draft->update(['status' => 'PENDING', 'submitted_at' => now()]);
        $this->unduh("/api/ta/staff/pendaftaran/{$draft->id}/formulir/pdf")
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');

        Sanctum::actingAs($mahasiswa);
        $this->unduh('/api/ta/pendaftaran/formulir/pdf')
            ->assertOk()
            ->assertHeader('Content-Disposition', 'attachment; filename="Form_TA_Skripsi_' . $mahasiswa->nomor_induk . '.pdf"');

        $this->unduh("/api/ta/staff/pendaftaran/{$draft->id}/formulir/pdf")->assertForbidden();
    }

    public function test_mahasiswa_hanya_mendapat_form_miliknya(): void
    {
        $pemilik = $this->makeUser('mahasiswa');
        $lain = $this->makeUser('mahasiswa');
        $this->makePendaftaran($pemilik, $this->makeUser('dosen'), 'PENDING', false);

        Sanctum::actingAs($lain);
        $this->unduh('/api/kp/pendaftaran/formulir/pdf')->assertStatus(409);

        $this->assertSame(1, PendaftaranKP::count());
    }
}
