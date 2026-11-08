<?php

namespace Tests\Feature;

use App\Models\CatatanRevisiTA;
use App\Models\JadwalSidangTA;
use App\Models\PendaftaranTA;
use App\Models\PengajuanSidangTA;
use App\Models\RevisiSidangTA;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesKpFixtures;
use Tests\Concerns\CreatesTaFixtures;
use Tests\TestCase;

class RevisiSidangTATest extends TestCase
{
    use RefreshDatabase;
    use CreatesKpFixtures;
    use CreatesTaFixtures;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);
        Storage::fake('local');
    }

    /* ---------- helper ---------- */

    /**
     * Sidang yang sudah dijadwalkan.
     *
     * @param  int  $hariLalu  berapa hari yang lalu sidang berlangsung (negatif = di masa depan)
     * @return array{0: User, 1: User, 2: User, 3: PendaftaranTA, 4: PengajuanSidangTA, 5: User, 6: User}
     *         mahasiswa, pembimbing utama, co, ta, sidang, penguji 1, penguji 2
     */
    private function skenario(int $hariLalu = 0, string $jalur = 'skripsi'): array
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $utama = $this->makeUser('dosen');
        $co = $this->makeUser('dosen');
        $penguji1 = $this->makeUser('dosen');
        $penguji2 = $this->makeUser('dosen');

        $ta = $this->makeTa($mahasiswa, $utama, $co, 'APPROVED');
        $ta->update(['jalur' => $jalur]);
        $this->tambahPembimbingTa($ta, $utama, $co);

        $sidang = $ta->pengajuanSidang()->create([
            'alamat' => $ta->alamat,
            'tempat_lahir' => $ta->tempat_lahir,
            'tanggal_lahir' => $ta->tanggal_lahir,
            'email_widyatama' => $ta->email_widyatama,
            'nomor_telepon' => $ta->nomor_telepon,
            'ipk' => $ta->ipk,
            'skor_toefl' => $ta->skor_toefl,
            'judul_ta' => $ta->judul_ta,
            'jurnal_berbayar' => false,
            'status' => 'APPROVED',
            'dosen_confirmed_at' => now(),
            'submitted_at' => now(),
        ]);

        $jadwal = JadwalSidangTA::create([
            'pengajuan_sidang_ta_id' => $sidang->id,
            'tanggal' => now()->subDays($hariLalu)->toDateString(),
            'waktu_mulai' => '09:00',
            'waktu_selesai' => '10:30',
            'ruang' => 'R.301',
        ]);

        $jadwal->penguji()->create(['dosen_id' => $penguji1->dosen->id, 'urutan' => 1]);
        $jadwal->penguji()->create(['dosen_id' => $penguji2->dosen->id, 'urutan' => 2]);

        return [$mahasiswa, $utama, $co, $ta->fresh(), $sidang->fresh(), $penguji1, $penguji2];
    }

    private function pdf(string $nama = 'naskah.pdf'): UploadedFile
    {
        return UploadedFile::fake()->create($nama, 100, 'application/pdf');
    }

    private function unggahNaskah(?UploadedFile $file = null)
    {
        return $this->post(
            '/api/ta/sidang/revisi/naskah',
            ['file' => $file ?? $this->pdf()],
            ['Accept' => 'application/json']
        );
    }

    /** Membuat data revisi (dan file naskah) langsung di database. */
    private function buatRevisi(PengajuanSidangTA $sidang, string $status = 'PENDING'): array
    {
        $path = "dokumen-kp/ta/revisi/{$sidang->id}/naskah.pdf";
        Storage::disk('local')->put($path, 'isi naskah');

        $dokumen = $sidang->dokumen()->create([
            'jenis' => 'naskah_revisi',
            'nama_file' => 'naskah.pdf',
            'path' => $path,
            'ukuran' => 10,
            'mime_type' => 'application/pdf',
        ]);

        $revisi = RevisiSidangTA::create([
            'pengajuan_sidang_ta_id' => $sidang->id,
            'status' => $status,
            'submitted_at' => now(),
        ]);

        return [$revisi, $dokumen];
    }

    private function catatan(PengajuanSidangTA $sidang, User $dosen, string $peran, string $isi): CatatanRevisiTA
    {
        return CatatanRevisiTA::create([
            'pengajuan_sidang_ta_id' => $sidang->id,
            'dosen_id' => $dosen->dosen->id,
            'peran' => $peran,
            'catatan' => $isi,
        ]);
    }

    private function urlCatatan(PengajuanSidangTA $sidang): string
    {
        return "/api/ta/dosen/revisi/{$sidang->id}/catatan";
    }

    /* ---------- mahasiswa: melihat revisi ---------- */

    public function test_mahasiswa_tanpa_sidang_berjadwal_mendapat_data_kosong(): void
    {
        Sanctum::actingAs($this->makeUser('mahasiswa'));

        $this->getJson('/api/ta/sidang/revisi')->assertOk()->assertJsonPath('data', null);

        $this->unggahNaskah()->assertStatus(409);
    }

    public function test_batas_revisi_empat_belas_hari_sejak_sidang_beserta_sisa_hari_dan_status_terlambat(): void
    {
        [$mahasiswa] = $this->skenario(0);

        Sanctum::actingAs($mahasiswa);
        $this->getJson('/api/ta/sidang/revisi')
            ->assertOk()
            ->assertJsonPath('data.batas_revisi', now()->addDays(14)->toDateString())
            ->assertJsonPath('data.sisa_hari', 14)
            ->assertJsonPath('data.terlambat', false)
            ->assertJsonPath('data.status_naskah', 'BELUM')
            ->assertJsonPath('data.sidang.ruang', 'R.301')
            ->assertJsonPath('data.sidang.waktu_mulai', '09:00')
            ->assertJsonPath('data.naskah', null)
            ->assertJsonCount(0, 'data.catatan_revisi');

        [$mahasiswaLima] = $this->skenario(5);
        Sanctum::actingAs($mahasiswaLima);
        $this->getJson('/api/ta/sidang/revisi')
            ->assertOk()
            ->assertJsonPath('data.sisa_hari', 9)
            ->assertJsonPath('data.terlambat', false);

        [$mahasiswaLewat] = $this->skenario(20);
        Sanctum::actingAs($mahasiswaLewat);
        $this->getJson('/api/ta/sidang/revisi')
            ->assertOk()
            ->assertJsonPath('data.sisa_hari', -6)
            ->assertJsonPath('data.terlambat', true);
    }

    public function test_pengingat_elearning_hanya_untuk_jalur_skripsi(): void
    {
        [$skripsi] = $this->skenario(0, 'skripsi');
        [$jurnal] = $this->skenario(0, 'jurnal');

        Sanctum::actingAs($skripsi);
        $this->getJson('/api/ta/sidang/revisi')->assertOk()->assertJsonCount(1, 'data.pengingat_elearning');

        Sanctum::actingAs($jurnal);
        $this->getJson('/api/ta/sidang/revisi')->assertOk()->assertJsonCount(0, 'data.pengingat_elearning');
    }

    public function test_mahasiswa_melihat_semua_catatan_berurutan_utama_co_lalu_penguji(): void
    {
        [$mahasiswa, $utama, $co, , $sidang, $penguji1] = $this->skenario(0);

        $this->catatan($sidang, $penguji1, 'penguji', 'Perbaiki bab 4.');
        $this->catatan($sidang, $co, 'pembimbing_co', 'Rapikan daftar pustaka.');
        $this->catatan($sidang, $utama, 'pembimbing_utama', 'Tambah analisis.');

        Sanctum::actingAs($mahasiswa);

        $response = $this->getJson('/api/ta/sidang/revisi')
            ->assertOk()
            ->assertJsonCount(3, 'data.catatan_revisi');

        $this->assertSame(
            ['pembimbing_utama', 'pembimbing_co', 'penguji'],
            collect($response->json('data.catatan_revisi'))->pluck('peran')->all()
        );

        $response->assertJsonPath('data.catatan_revisi.0.catatan', 'Tambah analisis.')
            ->assertJsonPath('data.catatan_revisi.0.dosen.id', $utama->dosen->id);
    }

    /* ---------- mahasiswa: naskah revisi ---------- */

    public function test_unggah_naskah_membuat_status_pending_dan_menyimpan_file_privat(): void
    {
        [$mahasiswa, , , , $sidang] = $this->skenario(3);

        Sanctum::actingAs($mahasiswa);

        $this->unggahNaskah()
            ->assertCreated()
            ->assertJsonPath('data.status_naskah', 'PENDING')
            ->assertJsonPath('data.terlambat', false)
            ->assertJsonPath('data.naskah.nama_file', 'naskah.pdf')
            ->assertJsonMissingPath('data.naskah.path');

        $dokumen = $sidang->dokumen()->where('jenis', 'naskah_revisi')->firstOrFail();
        Storage::disk('local')->assertExists($dokumen->path);
        $this->assertSame('PENDING', $sidang->revisi()->firstOrFail()->status);
    }

    public function test_unggah_naskah_setelah_batas_ditandai_terlambat_tetapi_tidak_diblokir(): void
    {
        [$mahasiswa] = $this->skenario(20);

        Sanctum::actingAs($mahasiswa);

        $this->unggahNaskah()
            ->assertCreated()
            ->assertJsonPath('data.status_naskah', 'PENDING')
            ->assertJsonPath('data.terlambat', true);
    }

    public function test_naskah_tidak_bisa_diunggah_sebelum_tanggal_sidang(): void
    {
        [$mahasiswa] = $this->skenario(-3);

        Sanctum::actingAs($mahasiswa);

        $this->unggahNaskah()->assertStatus(409);
    }

    public function test_validasi_file_naskah(): void
    {
        [$mahasiswa] = $this->skenario(0);

        Sanctum::actingAs($mahasiswa);

        $this->unggahNaskah(UploadedFile::fake()->create('naskah.png', 100, 'image/png'))
            ->assertStatus(422)->assertJsonValidationErrors('file');

        $this->unggahNaskah(UploadedFile::fake()->create('besar.pdf', 11000, 'application/pdf'))
            ->assertStatus(422)->assertJsonValidationErrors('file');

        $this->post('/api/ta/sidang/revisi/naskah', [], ['Accept' => 'application/json'])
            ->assertStatus(422)->assertJsonValidationErrors('file');
    }

    public function test_mengganti_naskah_saat_pending_menghapus_file_lama(): void
    {
        [$mahasiswa, , , , $sidang] = $this->skenario(0);

        Sanctum::actingAs($mahasiswa);

        $this->unggahNaskah()->assertCreated();
        $pathLama = $sidang->dokumen()->where('jenis', 'naskah_revisi')->firstOrFail()->path;

        $this->unggahNaskah($this->pdf('naskah-baru.pdf'))
            ->assertOk()
            ->assertJsonPath('data.naskah.nama_file', 'naskah-baru.pdf');

        $this->assertSame(1, $sidang->dokumen()->where('jenis', 'naskah_revisi')->count());
        Storage::disk('local')->assertMissing($pathLama);
    }

    public function test_setelah_ditolak_mahasiswa_bisa_mengunggah_ulang_tetapi_tidak_setelah_disetujui(): void
    {
        [$mahasiswa, , , , $sidang] = $this->skenario(0);
        [$revisi] = $this->buatRevisi($sidang, 'REJECTED');
        $revisi->update(['catatan' => 'Halaman pengesahan belum ada.']);

        Sanctum::actingAs($mahasiswa);

        $this->getJson('/api/ta/sidang/revisi')
            ->assertOk()
            ->assertJsonPath('data.status_naskah', 'REJECTED')
            ->assertJsonPath('data.catatan_persetujuan', 'Halaman pengesahan belum ada.');

        $this->unggahNaskah()
            ->assertOk()
            ->assertJsonPath('data.status_naskah', 'PENDING')
            ->assertJsonPath('data.catatan_persetujuan', null);

        $revisi->refresh()->update(['status' => 'APPROVED']);

        $this->unggahNaskah()->assertStatus(409);
    }

    /* ---------- dosen: daftar dan detail ---------- */

    public function test_dosen_yang_terlibat_melihat_sidang_dengan_peran_masing_masing(): void
    {
        [, $utama, $co, , , $penguji1, $penguji2] = $this->skenario(0);
        $lain = $this->makeUser('dosen');

        $harapan = [
            [$utama, 'pembimbing_utama'],
            [$co, 'pembimbing_co'],
            [$penguji1, 'penguji'],
            [$penguji2, 'penguji'],
        ];

        foreach ($harapan as [$dosen, $peran]) {
            Sanctum::actingAs($dosen);

            $this->getJson('/api/ta/dosen/revisi')
                ->assertOk()
                ->assertJsonCount(1, 'data')
                ->assertJsonPath('data.0.peran_saya', $peran);
        }

        Sanctum::actingAs($lain);
        $this->getJson('/api/ta/dosen/revisi')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_daftar_dosen_hanya_memuat_sidang_berjadwal_dan_bisa_difilter_status(): void
    {
        [, $utama, , , $sidangBelum] = $this->skenario(0);
        [, , , , $sidangPending] = $this->skenario(0);

        // sidang pembimbing yang sama tetapi belum berjadwal tidak ikut
        $mahasiswaTanpaJadwal = $this->makeUser('mahasiswa');
        $dosenLain = $this->makeUser('dosen');
        $taTanpaJadwal = $this->makeTa($mahasiswaTanpaJadwal, $utama, $dosenLain, 'APPROVED');
        $this->tambahPembimbingTa($taTanpaJadwal, $utama, $dosenLain);
        $taTanpaJadwal->pengajuanSidang()->create([
            'alamat' => 'x', 'tempat_lahir' => 'x', 'tanggal_lahir' => '2003-01-01',
            'email_widyatama' => 'x@x.id', 'nomor_telepon' => '08', 'ipk' => 3,
            'skor_toefl' => 450, 'judul_ta' => 'x', 'status' => 'APPROVED',
        ]);

        Sanctum::actingAs($utama);

        $this->getJson('/api/ta/dosen/revisi')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/ta/dosen/revisi?status=BELUM')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/ta/dosen/revisi?status=PENDING')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson('/api/ta/dosen/revisi?status=entah')->assertStatus(422);

        $this->assertNotNull($sidangBelum);
        $this->assertNotNull($sidangPending);
    }

    public function test_detail_untuk_dosen_hanya_bagi_yang_terlibat_dan_memuat_catatan_sendiri(): void
    {
        [, $utama, , , $sidang, $penguji1] = $this->skenario(0);
        $lain = $this->makeUser('dosen');
        $this->catatan($sidang, $penguji1, 'penguji', 'Catatan penguji 1.');

        Sanctum::actingAs($penguji1);
        $this->getJson("/api/ta/dosen/revisi/{$sidang->id}")
            ->assertOk()
            ->assertJsonPath('data.peran_saya', 'penguji')
            ->assertJsonPath('data.catatan_saya', 'Catatan penguji 1.');

        Sanctum::actingAs($utama);
        $this->getJson("/api/ta/dosen/revisi/{$sidang->id}")
            ->assertOk()
            ->assertJsonPath('data.catatan_saya', null);

        Sanctum::actingAs($lain);
        $this->getJson("/api/ta/dosen/revisi/{$sidang->id}")->assertForbidden();
    }

    /* ---------- dosen: catatan revisi ---------- */

    public function test_pembimbing_dan_penguji_menulis_catatan_dan_menimpa_catatan_sendiri(): void
    {
        [, $utama, $co, , $sidang, $penguji1] = $this->skenario(0);

        foreach ([[$utama, 'pembimbing_utama'], [$co, 'pembimbing_co'], [$penguji1, 'penguji']] as [$dosen, $peran]) {
            Sanctum::actingAs($dosen);

            $this->putJson($this->urlCatatan($sidang), ['catatan' => "Catatan awal {$peran}."])
                ->assertOk()
                ->assertJsonPath('data.peran_saya', $peran)
                ->assertJsonPath('data.catatan_saya', "Catatan awal {$peran}.");
        }

        Sanctum::actingAs($penguji1);
        $this->putJson($this->urlCatatan($sidang), ['catatan' => 'Catatan penguji diperbarui.'])
            ->assertOk()
            ->assertJsonPath('data.catatan_saya', 'Catatan penguji diperbarui.')
            ->assertJsonCount(3, 'data.catatan_revisi');

        $this->assertSame(3, CatatanRevisiTA::count());
    }

    public function test_catatan_wajib_diisi_dan_hanya_untuk_dosen_terlibat(): void
    {
        [$mahasiswa, , , , $sidang, $penguji1] = $this->skenario(0);
        $lain = $this->makeUser('dosen');

        Sanctum::actingAs($penguji1);
        $this->putJson($this->urlCatatan($sidang), [])
            ->assertStatus(422)->assertJsonValidationErrors('catatan');

        Sanctum::actingAs($lain);
        $this->putJson($this->urlCatatan($sidang), ['catatan' => 'x'])->assertForbidden();

        Sanctum::actingAs($mahasiswa);
        $this->putJson($this->urlCatatan($sidang), ['catatan' => 'x'])->assertForbidden();

        $this->assertSame(0, CatatanRevisiTA::count());
    }

    public function test_catatan_baru_bisa_diisi_pada_atau_setelah_tanggal_sidang_dan_tidak_setelah_revisi_disetujui(): void
    {
        [, , , , $sidangMendatang, $pengujiMendatang] = $this->skenario(-3);

        Sanctum::actingAs($pengujiMendatang);
        $this->putJson($this->urlCatatan($sidangMendatang), ['catatan' => 'Terlalu awal.'])->assertStatus(409);

        [, , , , $sidang, $penguji] = $this->skenario(0);
        $this->buatRevisi($sidang, 'APPROVED');

        Sanctum::actingAs($penguji);
        $this->putJson($this->urlCatatan($sidang), ['catatan' => 'Terlambat.'])->assertStatus(409);

        $this->assertSame(0, CatatanRevisiTA::count());
    }

    /* ---------- dosen: persetujuan naskah ---------- */

    public function test_pembimbing_utama_menyetujui_naskah_revisi(): void
    {
        [$mahasiswa, $utama, , , $sidang] = $this->skenario(0);
        $this->buatRevisi($sidang, 'PENDING');

        Sanctum::actingAs($utama);

        $this->patchJson("/api/ta/dosen/revisi/{$sidang->id}/approve")
            ->assertOk()
            ->assertJsonPath('data.status_naskah', 'APPROVED');

        $this->assertNotNull($sidang->revisi()->firstOrFail()->decided_at);

        $this->patchJson("/api/ta/dosen/revisi/{$sidang->id}/approve")->assertStatus(409);

        Sanctum::actingAs($mahasiswa);
        $this->getJson('/api/ta/sidang/revisi')->assertOk()->assertJsonPath('data.status_naskah', 'APPROVED');
    }

    public function test_persetujuan_ditolak_jika_belum_ada_naskah(): void
    {
        [, $utama, , , $sidang] = $this->skenario(0);

        Sanctum::actingAs($utama);

        $this->patchJson("/api/ta/dosen/revisi/{$sidang->id}/approve")->assertStatus(409);
        $this->patchJson("/api/ta/dosen/revisi/{$sidang->id}/reject", ['catatan' => 'x'])->assertStatus(409);
    }

    public function test_co_pembimbing_penguji_dan_dosen_lain_tidak_bisa_memutuskan_naskah(): void
    {
        [, , $co, , $sidang, $penguji1] = $this->skenario(0);
        $lain = $this->makeUser('dosen');
        $this->buatRevisi($sidang, 'PENDING');

        foreach ([$co, $penguji1, $lain] as $dosen) {
            Sanctum::actingAs($dosen);

            $this->patchJson("/api/ta/dosen/revisi/{$sidang->id}/approve")->assertForbidden();
            $this->patchJson("/api/ta/dosen/revisi/{$sidang->id}/reject", ['catatan' => 'x'])->assertForbidden();
        }

        $this->assertSame('PENDING', $sidang->revisi()->firstOrFail()->status);
    }

    public function test_menolak_naskah_wajib_catatan_dan_mahasiswa_melihat_alasannya(): void
    {
        [$mahasiswa, $utama, , , $sidang] = $this->skenario(0);
        $this->buatRevisi($sidang, 'PENDING');

        Sanctum::actingAs($utama);

        $this->patchJson("/api/ta/dosen/revisi/{$sidang->id}/reject", [])
            ->assertStatus(422)->assertJsonValidationErrors('catatan');

        $this->patchJson("/api/ta/dosen/revisi/{$sidang->id}/reject", ['catatan' => 'Lembar pengesahan belum ada.'])
            ->assertOk()
            ->assertJsonPath('data.status_naskah', 'REJECTED');

        Sanctum::actingAs($mahasiswa);
        $this->getJson('/api/ta/sidang/revisi')
            ->assertOk()
            ->assertJsonPath('data.catatan_persetujuan', 'Lembar pengesahan belum ada.');
    }

    /* ---------- staff ---------- */

    public function test_staff_melihat_revisi_dengan_filter_status(): void
    {
        [, , , , $sidangBelum] = $this->skenario(0);
        [, , , , $sidangPending] = $this->skenario(0);
        [, , , , $sidangSetuju] = $this->skenario(0);
        $this->buatRevisi($sidangPending, 'PENDING');
        $this->buatRevisi($sidangSetuju, 'APPROVED');

        Sanctum::actingAs($this->makeUser('staff'));

        $this->getJson('/api/ta/staff/revisi')->assertOk()->assertJsonCount(3, 'data');

        $this->getJson('/api/ta/staff/revisi?status=BELUM')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.pengajuan_sidang_id', $sidangBelum->id)
            ->assertJsonPath('data.0.status_naskah', 'BELUM');

        $this->getJson('/api/ta/staff/revisi?status=PENDING')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.pengajuan_sidang_id', $sidangPending->id);

        $this->getJson('/api/ta/staff/revisi?status=APPROVED')->assertOk()->assertJsonCount(1, 'data');

        $this->getJson('/api/ta/staff/revisi?status=entah')->assertStatus(422);

        $this->getJson("/api/ta/staff/revisi/{$sidangPending->id}")
            ->assertOk()
            ->assertJsonPath('data.status_naskah', 'PENDING')
            ->assertJsonPath('data.naskah.nama_file', 'naskah.pdf');
    }

    public function test_staff_tidak_bisa_melihat_revisi_sidang_tanpa_jadwal_dan_role_lain_ditolak(): void
    {
        [$mahasiswa, $utama, , $ta] = $this->skenario(0);
        $tanpaJadwal = $ta->pengajuanSidang()->create([
            'alamat' => 'x', 'tempat_lahir' => 'x', 'tanggal_lahir' => '2003-01-01',
            'email_widyatama' => 'x@x.id', 'nomor_telepon' => '08', 'ipk' => 3,
            'skor_toefl' => 450, 'judul_ta' => 'x', 'status' => 'DRAFT',
        ]);

        Sanctum::actingAs($this->makeUser('staff'));
        $this->getJson("/api/ta/staff/revisi/{$tanpaJadwal->id}")->assertNotFound();

        foreach ([$mahasiswa, $utama] as $user) {
            Sanctum::actingAs($user);

            $this->getJson('/api/ta/staff/revisi')->assertForbidden();
        }

        $this->assertNotNull($mahasiswa);
    }

    /* ---------- download naskah ---------- */

    public function test_naskah_revisi_bisa_diunduh_pemilik_pembimbing_penguji_dan_staff_tetapi_tidak_orang_lain(): void
    {
        [$mahasiswa, $utama, $co, , $sidang, $penguji1] = $this->skenario(0);
        $staff = $this->makeUser('staff');
        $mahasiswaLain = $this->makeUser('mahasiswa');
        $dosenLain = $this->makeUser('dosen');

        [, $dokumen] = $this->buatRevisi($sidang, 'PENDING');

        foreach ([$mahasiswa, $utama, $co, $penguji1, $staff] as $user) {
            Sanctum::actingAs($user);

            $this->get("/api/kp/dokumen/{$dokumen->id}/download", ['Accept' => 'application/json'])
                ->assertOk();
        }

        foreach ([$mahasiswaLain, $dosenLain] as $user) {
            Sanctum::actingAs($user);

            $this->getJson("/api/kp/dokumen/{$dokumen->id}/download")->assertForbidden();
        }
    }
}
