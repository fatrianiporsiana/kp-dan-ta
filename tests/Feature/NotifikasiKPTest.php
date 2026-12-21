<?php

namespace Tests\Feature;

use App\Http\Controllers\DokumenKPController;
use App\Models\PendaftaranKP;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use RuntimeException;
use Tests\Concerns\CreatesKpFixtures;
use Tests\Concerns\MemeriksaNotifikasi;
use Tests\TestCase;

class NotifikasiKPTest extends TestCase
{
    use RefreshDatabase;
    use CreatesKpFixtures;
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

    private function lengkapiDokumen(PendaftaranKP $pendaftaran): void
    {
        foreach (DokumenKPController::JENIS_WAJIB as $jenis) {
            $pendaftaran->dokumen()->create([
                'jenis' => $jenis,
                'nama_file' => "{$jenis}.pdf",
                'path' => "dokumen-kp/pendaftaran/{$pendaftaran->id}/{$jenis}.pdf",
                'ukuran' => 7,
                'mime_type' => 'application/pdf',
            ]);
        }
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

    /** @return array{0: User, 1: User, 2: PendaftaranKP} mahasiswa, dosen pembimbing, pendaftaran */
    private function kpBerjalan(): array
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $dosen = $this->makeUser('dosen');
        $pendaftaran = $this->makePendaftaran($mahasiswa, $dosen, 'APPROVED', true);

        return [$mahasiswa, $dosen, $pendaftaran];
    }

    /* ---------- pendaftaran ---------- */

    public function test_pendaftaran_kp_baru_diberitahukan_ke_semua_staff(): void
    {
        $staff = $this->makeUser('staff');
        $kaprodi = $this->makeUser('kaprodi');
        $mahasiswa = $this->makeUser('mahasiswa');
        $dosen = $this->makeUser('dosen');

        $this->makePendaftaran($mahasiswa, $dosen, 'PENDING', false);

        $this->assertSame(['pendaftaran_kp.dikirim'], $this->aksiUntuk($staff));
        $this->assertSame(['pendaftaran_kp.dikirim'], $this->aksiUntuk($kaprodi));
        $this->assertSame([], $this->aksiUntuk($mahasiswa));
        $this->assertSame([], $this->aksiUntuk($dosen));
        $this->assertStringContainsString($mahasiswa->name, $this->pesanUntuk($staff, 'pendaftaran_kp.dikirim'));
    }

    public function test_keputusan_pendaftaran_kp_diberitahukan_ke_mahasiswa(): void
    {
        $staff = $this->makeUser('staff');
        $dosen = $this->makeUser('dosen');
        $mahasiswaSetuju = $this->makeUser('mahasiswa');
        $mahasiswaTolak = $this->makeUser('mahasiswa');

        $setuju = $this->makePendaftaran($mahasiswaSetuju, $dosen, 'PENDING', false);
        $this->lengkapiDokumen($setuju);
        $tolak = $this->makePendaftaran($mahasiswaTolak, $dosen, 'PENDING', false);

        $this->resetNotifikasi();

        Sanctum::actingAs($staff);

        $this->patchJson("/api/kp/staff/pendaftaran/{$setuju->id}/approve")->assertOk();
        $this->assertSame(['pendaftaran_kp.disetujui'], $this->aksiUntuk($mahasiswaSetuju));

        $this->patchJson("/api/kp/staff/pendaftaran/{$tolak->id}/reject", ['catatan' => 'Transkrip tidak terbaca'])
            ->assertOk();

        $this->assertSame(['pendaftaran_kp.ditolak'], $this->aksiUntuk($mahasiswaTolak));
        $this->assertStringContainsString(
            'Transkrip tidak terbaca',
            $this->pesanUntuk($mahasiswaTolak, 'pendaftaran_kp.ditolak')
        );

        // staff yang memutuskan tidak menerima notifikasi keputusannya sendiri
        $this->assertSame([], $this->aksiUntuk($staff));
    }

    public function test_penetapan_pembimbing_kp_diberitahukan_ke_mahasiswa_dan_dosen(): void
    {
        $staff = $this->makeUser('kaprodi');
        $mahasiswa = $this->makeUser('mahasiswa');
        $dosen = $this->makeUser('dosen');
        $pendaftaran = $this->makePendaftaran($mahasiswa, $dosen, 'APPROVED', false);

        $this->resetNotifikasi();

        Sanctum::actingAs($staff);

        $this->postJson("/api/kp/staff/pendaftaran/{$pendaftaran->id}/pembimbing", [
            'dosen_id' => $dosen->dosen->id,
        ])->assertOk();

        $this->assertSame(['pembimbing_kp.ditetapkan'], $this->aksiUntuk($mahasiswa));
        $this->assertSame(['pembimbing_kp.ditugaskan'], $this->aksiUntuk($dosen));
        $this->assertStringContainsString($dosen->name, $this->pesanUntuk($mahasiswa, 'pembimbing_kp.ditetapkan'));
    }

    /* ---------- logbook ---------- */

    public function test_alur_logbook_kp_memberi_notifikasi_ke_pihak_yang_tepat(): void
    {
        [$mahasiswa, $dosen] = $this->kpBerjalan();

        $this->resetNotifikasi();

        Sanctum::actingAs($mahasiswa);

        $id = $this->postJson('/api/kp/logbook', $this->entry())->assertCreated()->json('data.id');

        $this->assertSame(['logbook_kp.dikirim'], $this->aksiUntuk($dosen));
        $this->assertSame([], $this->aksiUntuk($mahasiswa));

        // disetujui
        $this->resetNotifikasi();
        Sanctum::actingAs($dosen);
        $this->patchJson("/api/kp/dosen/logbook/{$id}/approve")->assertOk();
        $this->assertSame(['logbook_kp.disetujui'], $this->aksiUntuk($mahasiswa));

        // ditolak, lalu dikirim ulang
        Sanctum::actingAs($mahasiswa);
        $kedua = $this->postJson('/api/kp/logbook', $this->entry())->assertCreated()->json('data.id');

        $this->resetNotifikasi();
        Sanctum::actingAs($dosen);
        $this->patchJson("/api/kp/dosen/logbook/{$kedua}/reject", ['catatan' => 'Kurang jelas'])->assertOk();
        $this->assertSame(['logbook_kp.ditolak'], $this->aksiUntuk($mahasiswa));
        $this->assertStringContainsString('Kurang jelas', $this->pesanUntuk($mahasiswa, 'logbook_kp.ditolak'));

        $this->resetNotifikasi();
        Sanctum::actingAs($mahasiswa);
        $this->putJson("/api/kp/logbook/{$kedua}", $this->entry())->assertOk();
        $this->assertSame(['logbook_kp.dikirim_ulang'], $this->aksiUntuk($dosen));
    }

    public function test_mengubah_logbook_yang_masih_pending_tidak_membuat_notifikasi(): void
    {
        [$mahasiswa, $dosen] = $this->kpBerjalan();

        Sanctum::actingAs($mahasiswa);
        $id = $this->postJson('/api/kp/logbook', $this->entry())->assertCreated()->json('data.id');

        $this->resetNotifikasi();

        $this->putJson("/api/kp/logbook/{$id}", array_merge($this->entry(), ['bidang_kerja' => 'Frontend']))
            ->assertOk();

        $this->assertSame([], $this->aksiUntuk($dosen));
    }

    /* ---------- perpanjangan ---------- */

    public function test_alur_perpanjangan_kp(): void
    {
        [$mahasiswa] = $this->kpBerjalan();
        $staff = $this->makeUser('staff');

        $this->resetNotifikasi();

        Sanctum::actingAs($mahasiswa);

        $id = $this->postJson('/api/kp/perpanjangan', ['alasan' => 'Proyek belum selesai', 'durasi_bulan' => 2])
            ->assertCreated()->json('data.id');

        // masih DRAFT: belum ada notifikasi ke staff
        $this->assertSame([], $this->aksiUntuk($staff));

        $this->post("/api/kp/perpanjangan/{$id}/dokumen", ['file' => $this->pdf()], ['Accept' => 'application/json'])
            ->assertOk();

        $this->assertSame(['perpanjangan_kp.dikirim'], $this->aksiUntuk($staff));

        $this->resetNotifikasi();
        Sanctum::actingAs($staff);
        $this->patchJson("/api/kp/staff/perpanjangan/{$id}/approve")->assertOk();

        $this->assertSame(['perpanjangan_kp.disetujui'], $this->aksiUntuk($mahasiswa));
    }

    /* ---------- penyelesaian ---------- */

    public function test_alur_penyelesaian_kp_dua_tahap(): void
    {
        [$mahasiswa, $dosen] = $this->kpBerjalan();
        $staff = $this->makeUser('staff');

        $this->resetNotifikasi();

        Sanctum::actingAs($mahasiswa);

        $tahap1 = $this->post('/api/kp/penyelesaian/tahap-1', [
            'laporan' => $this->pdf(),
            'kartu_bimbingan' => $this->pdf(),
            'kuesioner' => $this->pdf(),
        ], ['Accept' => 'application/json'])->assertCreated()->json('data.id');

        $this->assertSame(['penyelesaian_kp.tahap1_dikirim'], $this->aksiUntuk($dosen));
        $this->assertSame([], $this->aksiUntuk($staff));

        $this->resetNotifikasi();
        Sanctum::actingAs($dosen);
        $this->patchJson("/api/kp/dosen/penyelesaian/{$tahap1}/approve")->assertOk();
        $this->assertSame(['penyelesaian_kp.dikonfirmasi_dosen'], $this->aksiUntuk($staff));

        $this->resetNotifikasi();
        Sanctum::actingAs($staff);
        $this->patchJson("/api/kp/staff/penyelesaian/{$tahap1}/approve")->assertOk();
        $this->assertSame(['penyelesaian_kp.tahap1_disetujui'], $this->aksiUntuk($mahasiswa));
        $this->assertStringContainsString('dicetak', $this->pesanUntuk($mahasiswa, 'penyelesaian_kp.tahap1_disetujui'));

        $this->resetNotifikasi();
        Sanctum::actingAs($mahasiswa);
        $tahap2 = $this->post('/api/kp/penyelesaian/tahap-2', [
            'tanda_terima' => $this->pdf(),
            'laporan_final' => $this->pdf(),
        ], ['Accept' => 'application/json'])->assertCreated()->json('data.id');

        $this->assertSame(['penyelesaian_kp.tahap2_dikirim'], $this->aksiUntuk($staff));

        $this->resetNotifikasi();
        Sanctum::actingAs($staff);
        $this->patchJson("/api/kp/staff/penyelesaian/{$tahap2}/approve")->assertOk();
        $this->assertSame(['penyelesaian_kp.selesai'], $this->aksiUntuk($mahasiswa));
    }

    public function test_penyelesaian_kp_dikembalikan_lalu_dikirim_ulang(): void
    {
        [$mahasiswa, $dosen] = $this->kpBerjalan();

        $berkas = fn () => [
            'laporan' => $this->pdf(),
            'kartu_bimbingan' => $this->pdf(),
            'kuesioner' => $this->pdf(),
        ];

        Sanctum::actingAs($mahasiswa);
        $id = $this->post('/api/kp/penyelesaian/tahap-1', $berkas(), ['Accept' => 'application/json'])
            ->assertCreated()->json('data.id');

        $this->resetNotifikasi();
        Sanctum::actingAs($dosen);
        $this->patchJson("/api/kp/dosen/penyelesaian/{$id}/reject", ['catatan' => 'Bab 3 kurang'])->assertOk();

        $this->assertSame(['penyelesaian_kp.dikembalikan'], $this->aksiUntuk($mahasiswa));
        $this->assertStringContainsString('Bab 3 kurang', $this->pesanUntuk($mahasiswa, 'penyelesaian_kp.dikembalikan'));

        $this->resetNotifikasi();
        Sanctum::actingAs($mahasiswa);
        $this->post('/api/kp/penyelesaian/tahap-1', $berkas(), ['Accept' => 'application/json'])->assertOk();

        $this->assertSame(['penyelesaian_kp.tahap1_dikirim'], $this->aksiUntuk($dosen));
    }

    /* ---------- penerima dan ketahanan ---------- */

    public function test_penerima_staff_tanpa_duplikat_dan_hanya_yang_aktif(): void
    {
        $admin = $this->makeUser('staff');
        $admin->roles()->attach(Role::whereIn('name', ['sekprodi', 'kaprodi'])->pluck('id')->all());

        $nonaktif = $this->makeUser('staff');
        $nonaktif->update(['is_active' => false]);

        $mahasiswa = $this->makeUser('mahasiswa');
        $dosen = $this->makeUser('dosen');

        $this->makePendaftaran($mahasiswa, $dosen, 'PENDING', false);

        // punya tiga role, tetapi hanya menerima satu notifikasi
        $this->assertSame(['pendaftaran_kp.dikirim'], $this->aksiUntuk($admin));
        $this->assertSame([], $this->aksiUntuk($nonaktif));
    }

    public function test_kegagalan_mengirim_notifikasi_tidak_menggagalkan_aksi_utama(): void
    {
        $staff = $this->makeUser('staff');
        $mahasiswa = $this->makeUser('mahasiswa');
        $dosen = $this->makeUser('dosen');
        $pendaftaran = $this->makePendaftaran($mahasiswa, $dosen, 'PENDING', false);
        $this->lengkapiDokumen($pendaftaran);

        Notification::shouldReceive('send')
            ->atLeast()->once()
            ->andThrow(new RuntimeException('Pengiriman notifikasi gagal.'));

        Sanctum::actingAs($staff);

        $this->patchJson("/api/kp/staff/pendaftaran/{$pendaftaran->id}/approve")
            ->assertOk()
            ->assertJsonPath('data.status', 'APPROVED');

        $this->assertSame('APPROVED', $pendaftaran->fresh()->status);
    }
}
