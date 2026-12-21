<?php

namespace Tests\Feature;

use App\Models\JadwalSidangTA;
use App\Models\PendaftaranTA;
use App\Models\PengajuanSidangTA;
use App\Models\User;
use App\Support\LampiranSidangTA;
use App\Support\LampiranTA;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesKpFixtures;
use Tests\Concerns\CreatesTaFixtures;
use Tests\Concerns\MemeriksaNotifikasi;
use Tests\TestCase;

class NotifikasiTATest extends TestCase
{
    use RefreshDatabase;
    use CreatesKpFixtures;
    use CreatesTaFixtures;
    use MemeriksaNotifikasi;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);
        Storage::fake('local');
    }

    /* ---------- helper ---------- */

    private function pdf(string $nama = 'berkas.pdf'): UploadedFile
    {
        return UploadedFile::fake()->create($nama, 100, 'application/pdf');
    }

    /** @return array{0: User, 1: User, 2: User, 3: PendaftaranTA} mahasiswa, utama, co, ta (APPROVED + pembimbing) */
    private function taBerjalan(): array
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $utama = $this->makeUser('dosen');
        $co = $this->makeUser('dosen');

        $ta = $this->makeTa($mahasiswa, $utama, $co, 'APPROVED');
        $this->tambahPembimbingTa($ta, $utama, $co);

        return [$mahasiswa, $utama, $co, $ta];
    }

    private function buatSidang(PendaftaranTA $ta, string $status, bool $dikonfirmasiDosen = false): PengajuanSidangTA
    {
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
            'status' => $status,
            'dosen_confirmed_at' => $dikonfirmasiDosen ? now() : null,
            'submitted_at' => $status === 'DRAFT' ? null : now(),
        ]);
    }

    private function lampiranSidangLengkap(PengajuanSidangTA $sidang): void
    {
        $ta = $sidang->pendaftaranTA;

        foreach (LampiranSidangTA::jenisUntuk($ta->jalur, $ta->konsentrasi, false) as $jenis) {
            $sidang->dokumen()->create([
                'jenis' => $jenis,
                'nama_file' => "{$jenis}.pdf",
                'path' => "dokumen-kp/ta/sidang/{$sidang->id}/{$jenis}.pdf",
                'ukuran' => 4,
                'mime_type' => 'application/pdf',
            ]);
        }
    }

    private function jadwalPayload(array $penguji, array $override = []): array
    {
        return array_merge([
            'tanggal' => now()->addDays(7)->toDateString(),
            'waktu_mulai' => '09:00',
            'waktu_selesai' => '10:30',
            'ruang' => 'R.301',
            'dosen_penguji_ids' => array_map(fn (User $user) => $user->dosen->id, $penguji),
        ], $override);
    }

    /* ---------- pendaftaran TA dan pembimbing ---------- */

    public function test_alur_pendaftaran_ta_sampai_penetapan_pembimbing(): void
    {
        $staff = $this->makeUser('kaprodi');
        $mahasiswa = $this->makeUser('mahasiswa');
        $dosen1 = $this->makeUser('dosen');
        $dosen2 = $this->makeUser('dosen');

        $ta = $this->makeTa($mahasiswa, $dosen1, $dosen2, 'DRAFT');

        foreach (LampiranTA::jenisUntuk($ta->konsentrasi) as $jenis) {
            $ta->dokumen()->create([
                'jenis' => $jenis,
                'nama_file' => "{$jenis}.pdf",
                'path' => "dokumen-kp/ta/pendaftaran/{$ta->id}/{$jenis}.pdf",
                'ukuran' => 4,
                'mime_type' => 'application/pdf',
            ]);
        }

        $this->resetNotifikasi();

        Sanctum::actingAs($mahasiswa);
        $this->postJson("/api/ta/pendaftaran/{$ta->id}/submit")->assertOk();
        $this->assertSame(['pendaftaran_ta.dikirim'], $this->aksiUntuk($staff));

        $this->resetNotifikasi();
        Sanctum::actingAs($staff);
        $this->patchJson("/api/ta/staff/pendaftaran/{$ta->id}/approve")->assertOk();
        $this->assertSame(['pendaftaran_ta.disetujui'], $this->aksiUntuk($mahasiswa));

        $this->resetNotifikasi();
        $this->postJson("/api/ta/staff/pendaftaran/{$ta->id}/pembimbing", [
            'dosen_utama_id' => $dosen1->dosen->id,
            'dosen_co_id' => $dosen2->dosen->id,
        ])->assertOk();

        $this->assertSame(['pembimbing_ta.ditugaskan'], $this->aksiUntuk($dosen1));
        $this->assertSame(['pembimbing_ta.ditugaskan'], $this->aksiUntuk($dosen2));

        // mahasiswa diberi tahu sekali, setelah utama dan co lengkap
        $this->assertSame(['pembimbing_ta.ditetapkan'], $this->aksiUntuk($mahasiswa));

        $pesan = $this->pesanUntuk($mahasiswa, 'pembimbing_ta.ditetapkan');
        $this->assertStringContainsString($dosen1->name, $pesan);
        $this->assertStringContainsString($dosen2->name, $pesan);
    }

    public function test_pendaftaran_ta_ditolak_membawa_catatan(): void
    {
        $staff = $this->makeUser('staff');
        $mahasiswa = $this->makeUser('mahasiswa');
        $dosen1 = $this->makeUser('dosen');
        $dosen2 = $this->makeUser('dosen');
        $ta = $this->makeTa($mahasiswa, $dosen1, $dosen2, 'PENDING');

        $this->resetNotifikasi();

        Sanctum::actingAs($staff);
        $this->patchJson("/api/ta/staff/pendaftaran/{$ta->id}/reject", ['catatan' => 'FRS tidak terbaca'])->assertOk();

        $this->assertSame(['pendaftaran_ta.ditolak'], $this->aksiUntuk($mahasiswa));
        $this->assertStringContainsString('FRS tidak terbaca', $this->pesanUntuk($mahasiswa, 'pendaftaran_ta.ditolak'));
    }

    /* ---------- perpanjangan TA ---------- */

    public function test_alur_perpanjangan_ta(): void
    {
        [$mahasiswa] = $this->taBerjalan();
        $staff = $this->makeUser('staff');

        $this->resetNotifikasi();

        Sanctum::actingAs($mahasiswa);
        $id = $this->postJson('/api/ta/perpanjangan', ['alasan' => 'Penelitian belum selesai', 'durasi_bulan' => 3])
            ->assertCreated()->json('data.id');

        $this->assertSame([], $this->aksiUntuk($staff));

        $this->post("/api/ta/perpanjangan/{$id}/dokumen", ['file' => $this->pdf()], ['Accept' => 'application/json'])
            ->assertOk();

        $this->assertSame(['perpanjangan_ta.dikirim'], $this->aksiUntuk($staff));

        $this->resetNotifikasi();
        Sanctum::actingAs($staff);
        $this->patchJson("/api/ta/staff/perpanjangan/{$id}/reject", ['catatan' => 'Tanda tangan belum ada'])->assertOk();

        $this->assertSame(['perpanjangan_ta.ditolak'], $this->aksiUntuk($mahasiswa));
        $this->assertStringContainsString('Tanda tangan belum ada', $this->pesanUntuk($mahasiswa, 'perpanjangan_ta.ditolak'));
    }

    /* ---------- pengajuan sidang ---------- */

    public function test_alur_pengajuan_sidang(): void
    {
        [$mahasiswa, $utama, $co, $ta] = $this->taBerjalan();
        $staff = $this->makeUser('staff');

        $sidang = $this->buatSidang($ta, 'DRAFT');
        $this->lampiranSidangLengkap($sidang);

        $this->resetNotifikasi();

        Sanctum::actingAs($mahasiswa);
        $this->postJson("/api/ta/sidang/{$sidang->id}/submit")->assertOk();

        $this->assertSame(['pengajuan_sidang.dikirim'], $this->aksiUntuk($utama));
        $this->assertSame([], $this->aksiUntuk($co));
        $this->assertSame([], $this->aksiUntuk($staff));

        $this->resetNotifikasi();
        Sanctum::actingAs($utama);
        $this->patchJson("/api/ta/dosen/sidang/{$sidang->id}/approve")->assertOk();
        $this->assertSame(['pengajuan_sidang.dikonfirmasi_dosen'], $this->aksiUntuk($staff));

        $this->resetNotifikasi();
        Sanctum::actingAs($staff);
        $this->patchJson("/api/ta/staff/sidang/{$sidang->id}/approve")->assertOk();
        $this->assertSame(['pengajuan_sidang.disetujui'], $this->aksiUntuk($mahasiswa));
    }

    public function test_pengajuan_sidang_dikembalikan_staff_membawa_catatan(): void
    {
        [$mahasiswa, , , $ta] = $this->taBerjalan();
        $staff = $this->makeUser('staff');
        $sidang = $this->buatSidang($ta, 'PENDING', true);

        $this->resetNotifikasi();

        Sanctum::actingAs($staff);
        $this->patchJson("/api/ta/staff/sidang/{$sidang->id}/reject", ['catatan' => 'Akte tidak sesuai'])->assertOk();

        $this->assertSame(['pengajuan_sidang.dikembalikan'], $this->aksiUntuk($mahasiswa));
        $this->assertStringContainsString('Akte tidak sesuai', $this->pesanUntuk($mahasiswa, 'pengajuan_sidang.dikembalikan'));
    }

    /* ---------- jadwal sidang ---------- */

    public function test_jadwal_ditetapkan_diubah_dan_dibatalkan(): void
    {
        [$mahasiswa, $utama, $co, $ta] = $this->taBerjalan();
        $staff = $this->makeUser('kaprodi');
        $penguji1 = $this->makeUser('dosen');
        $penguji2 = $this->makeUser('dosen');
        $sidang = $this->buatSidang($ta, 'APPROVED', true);

        $this->resetNotifikasi();

        Sanctum::actingAs($staff);
        $url = "/api/ta/staff/sidang/{$sidang->id}/jadwal";

        // ditetapkan
        $this->putJson($url, $this->jadwalPayload([$penguji1, $penguji2]))->assertCreated();

        foreach ([$mahasiswa, $utama, $co] as $user) {
            $this->assertSame(['jadwal_sidang.ditetapkan'], $this->aksiUntuk($user));
        }
        foreach ([$penguji1, $penguji2] as $user) {
            $this->assertSame(['jadwal_sidang.penguji_ditugaskan'], $this->aksiUntuk($user));
        }
        $this->assertSame([], $this->aksiUntuk($staff));
        $this->assertStringContainsString('R.301', $this->pesanUntuk($mahasiswa, 'jadwal_sidang.ditetapkan'));

        // diubah
        $this->resetNotifikasi();
        $this->putJson($url, $this->jadwalPayload([$penguji1, $penguji2], ['ruang' => 'R.402']))->assertOk();

        foreach ([$mahasiswa, $utama, $co] as $user) {
            $this->assertSame(['jadwal_sidang.diubah'], $this->aksiUntuk($user));
        }
        $this->assertStringContainsString('R.402', $this->pesanUntuk($mahasiswa, 'jadwal_sidang.diubah'));

        // tanpa perubahan jadwal: mahasiswa dan pembimbing tidak diberi tahu lagi
        $this->resetNotifikasi();
        $this->putJson($url, $this->jadwalPayload([$penguji1, $penguji2], ['ruang' => 'R.402']))->assertOk();
        $this->assertSame([], $this->aksiUntuk($mahasiswa));

        // dibatalkan
        $this->resetNotifikasi();
        $this->deleteJson($url)->assertOk();

        foreach ([$mahasiswa, $utama, $co, $penguji1, $penguji2] as $user) {
            $this->assertSame(['jadwal_sidang.dibatalkan'], $this->aksiUntuk($user));
        }
    }

    /* ---------- revisi pasca sidang ---------- */

    public function test_alur_revisi_pasca_sidang(): void
    {
        [$mahasiswa, $utama, , $ta] = $this->taBerjalan();
        $penguji = $this->makeUser('dosen');
        $sidang = $this->buatSidang($ta, 'APPROVED', true);

        $jadwal = JadwalSidangTA::create([
            'pengajuan_sidang_ta_id' => $sidang->id,
            'tanggal' => now()->toDateString(),
            'waktu_mulai' => '09:00',
            'waktu_selesai' => '10:30',
            'ruang' => 'R.301',
        ]);
        $jadwal->penguji()->create(['dosen_id' => $penguji->dosen->id, 'urutan' => 1]);

        $this->resetNotifikasi();

        // catatan revisi dari penguji
        Sanctum::actingAs($penguji);
        $urlCatatan = "/api/ta/dosen/revisi/{$sidang->id}/catatan";

        $this->putJson($urlCatatan, ['catatan' => 'Perbaiki bab 4.'])->assertOk();
        $this->assertSame(['revisi.catatan_baru'], $this->aksiUntuk($mahasiswa));
        $this->assertStringContainsString('penguji', $this->pesanUntuk($mahasiswa, 'revisi.catatan_baru'));

        $this->resetNotifikasi();
        $this->putJson($urlCatatan, ['catatan' => 'Perbaiki bab 4 dan 5.'])->assertOk();
        $this->assertSame(['revisi.catatan_diperbarui'], $this->aksiUntuk($mahasiswa));

        // naskah revisi dikirim, ditolak, dikirim ulang, disetujui
        $this->resetNotifikasi();
        Sanctum::actingAs($mahasiswa);
        $this->post('/api/ta/sidang/revisi/naskah', ['file' => $this->pdf('naskah.pdf')], ['Accept' => 'application/json'])
            ->assertCreated();
        $this->assertSame(['revisi.naskah_dikirim'], $this->aksiUntuk($utama));

        $this->resetNotifikasi();
        Sanctum::actingAs($utama);
        $this->patchJson("/api/ta/dosen/revisi/{$sidang->id}/reject", ['catatan' => 'Lembar pengesahan belum ada'])
            ->assertOk();
        $this->assertSame(['revisi.ditolak'], $this->aksiUntuk($mahasiswa));
        $this->assertStringContainsString('Lembar pengesahan belum ada', $this->pesanUntuk($mahasiswa, 'revisi.ditolak'));

        $this->resetNotifikasi();
        Sanctum::actingAs($mahasiswa);
        $this->post('/api/ta/sidang/revisi/naskah', ['file' => $this->pdf('naskah2.pdf')], ['Accept' => 'application/json'])
            ->assertOk();
        $this->assertSame(['revisi.naskah_dikirim'], $this->aksiUntuk($utama));

        $this->resetNotifikasi();
        Sanctum::actingAs($utama);
        $this->patchJson("/api/ta/dosen/revisi/{$sidang->id}/approve")->assertOk();
        $this->assertSame(['revisi.disetujui'], $this->aksiUntuk($mahasiswa));
    }
}
