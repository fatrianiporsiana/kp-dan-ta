<?php

namespace Tests\Feature;

use App\Models\JadwalSidangTA;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesKpFixtures;
use Tests\Concerns\CreatesTaFixtures;
use Tests\TestCase;

class JadwalFilterTest extends TestCase
{
    use RefreshDatabase;
    use CreatesKpFixtures;
    use CreatesTaFixtures;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);
    }

    /**
     * Membuat satu sidang berjadwal.
     *
     * @return array{0: JadwalSidangTA, 1: User, 2: User} jadwal, mahasiswa, penguji
     */
    private function jadwalSidang(
        string $namaMahasiswa,
        string $nomorInduk,
        int $hariKeDepan,
        string $ruang,
        string $jalur = 'skripsi',
        ?User $penguji = null
    ): array {
        $mahasiswa = User::factory()->create(['name' => $namaMahasiswa, 'nomor_induk' => $nomorInduk]);
        $mahasiswa->roles()->attach(Role::where('name', 'mahasiswa')->value('id'));
        \App\Models\Mahasiswa::create(['user_id' => $mahasiswa->id]);

        $utama = $this->makeUser('dosen');
        $co = $this->makeUser('dosen');
        $penguji ??= $this->makeUser('dosen');

        $ta = $this->makeTa($mahasiswa->fresh(), $utama, $co, 'APPROVED');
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
            'tanggal' => now()->addDays($hariKeDepan)->toDateString(),
            'waktu_mulai' => '09:00',
            'waktu_selesai' => '10:30',
            'ruang' => $ruang,
        ]);

        $jadwal->penguji()->create(['dosen_id' => $penguji->dosen->id, 'urutan' => 1]);

        return [$jadwal, $mahasiswa, $penguji];
    }

    private function tanggal(int $hari): string
    {
        return now()->addDays($hari)->toDateString();
    }

    private function idJadwal($response): array
    {
        return collect($response->json('data'))->pluck('id')->all();
    }

    public function test_daftar_jadwal_berurutan_menurut_tanggal_dan_memuat_detail(): void
    {
        [$j15] = $this->jadwalSidang('Citra', '2210003', 15, 'R.303');
        [$j5] = $this->jadwalSidang('Ayu', '2210001', 5, 'R.301');
        [$j10] = $this->jadwalSidang('Budi', '2210002', 10, 'R.302');

        Sanctum::actingAs($this->makeUser('staff'));

        $response = $this->getJson('/api/ta/staff/jadwal')
            ->assertOk()
            ->assertJsonPath('meta.total', 3)
            ->assertJsonStructure([
                'data' => [[
                    'id', 'pengajuan_sidang_id', 'tanggal', 'waktu_mulai', 'waktu_selesai', 'ruang',
                    'mahasiswa' => ['id', 'nomor_induk', 'name'],
                    'judul_ta', 'jalur', 'konsentrasi',
                    'dosen_penguji', 'dosen_pembimbing' => ['utama', 'co'],
                ]],
                'meta' => ['current_page', 'per_page', 'total', 'last_page'],
            ]);

        $this->assertSame([$j5->id, $j10->id, $j15->id], $this->idJadwal($response));
    }

    public function test_filter_rentang_tanggal(): void
    {
        [$j5] = $this->jadwalSidang('Ayu', '2210001', 5, 'R.301');
        [$j10] = $this->jadwalSidang('Budi', '2210002', 10, 'R.302');
        [$j15] = $this->jadwalSidang('Citra', '2210003', 15, 'R.303');

        Sanctum::actingAs($this->makeUser('sekprodi'));

        $this->assertSame(
            [$j10->id, $j15->id],
            $this->idJadwal($this->getJson('/api/ta/staff/jadwal?dari=' . $this->tanggal(8))->assertOk())
        );

        $this->assertSame(
            [$j5->id, $j10->id],
            $this->idJadwal($this->getJson('/api/ta/staff/jadwal?sampai=' . $this->tanggal(12))->assertOk())
        );

        $this->assertSame(
            [$j10->id],
            $this->idJadwal($this->getJson(
                '/api/ta/staff/jadwal?dari=' . $this->tanggal(8) . '&sampai=' . $this->tanggal(12)
            )->assertOk())
        );

        $this->getJson('/api/ta/staff/jadwal?dari=' . $this->tanggal(10) . '&sampai=' . $this->tanggal(5))
            ->assertStatus(422);
    }

    public function test_filter_ruang_tanpa_peduli_huruf_besar_kecil(): void
    {
        [$lab] = $this->jadwalSidang('Ayu', '2210001', 5, 'Lab Komputer 1');
        $this->jadwalSidang('Budi', '2210002', 6, 'R.302');

        Sanctum::actingAs($this->makeUser('kaprodi'));

        $this->assertSame([$lab->id], $this->idJadwal($this->getJson('/api/ta/staff/jadwal?ruang=komputer')->assertOk()));
    }

    public function test_filter_dosen_penguji(): void
    {
        $pengujiX = $this->makeUser('dosen');

        [$jadwalX1] = $this->jadwalSidang('Ayu', '2210001', 5, 'R.301', 'skripsi', $pengujiX);
        $this->jadwalSidang('Budi', '2210002', 6, 'R.302');
        [$jadwalX2] = $this->jadwalSidang('Citra', '2210003', 7, 'R.303', 'skripsi', $pengujiX);

        Sanctum::actingAs($this->makeUser('staff'));

        $this->assertSame(
            [$jadwalX1->id, $jadwalX2->id],
            $this->idJadwal($this->getJson('/api/ta/staff/jadwal?dosen_id=' . $pengujiX->dosen->id)->assertOk())
        );

        $this->getJson('/api/ta/staff/jadwal?dosen_id=999999')->assertStatus(422);
    }

    public function test_filter_mahasiswa_berdasarkan_nama_atau_nomor_induk(): void
    {
        [$ayu] = $this->jadwalSidang('Ayu Lestari', '2210001', 5, 'R.301');
        [$budi] = $this->jadwalSidang('Budi Santoso', '2210002', 6, 'R.302');

        Sanctum::actingAs($this->makeUser('staff'));

        $this->assertSame([$budi->id], $this->idJadwal($this->getJson('/api/ta/staff/jadwal?q=santoso')->assertOk()));
        $this->assertSame([$ayu->id], $this->idJadwal($this->getJson('/api/ta/staff/jadwal?q=2210001')->assertOk()));
        $this->assertSame([], $this->idJadwal($this->getJson('/api/ta/staff/jadwal?q=tidakada')->assertOk()));
    }

    public function test_filter_jalur_dan_paginasi(): void
    {
        [$skripsi] = $this->jadwalSidang('Ayu', '2210001', 5, 'R.301', 'skripsi');
        [$jurnal] = $this->jadwalSidang('Budi', '2210002', 6, 'R.302', 'jurnal');
        $this->jadwalSidang('Citra', '2210003', 7, 'R.303', 'skripsi');

        Sanctum::actingAs($this->makeUser('staff'));

        $this->assertSame([$jurnal->id], $this->idJadwal($this->getJson('/api/ta/staff/jadwal?jalur=jurnal')->assertOk()));
        $this->getJson('/api/ta/staff/jadwal?jalur=tesis')->assertStatus(422);

        $this->getJson('/api/ta/staff/jadwal?per_page=2')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.last_page', 2);

        $this->getJson('/api/ta/staff/jadwal?per_page=2&page=2')->assertOk()->assertJsonCount(1, 'data');

        $this->assertNotNull($skripsi);
    }

    public function test_akses_daftar_jadwal(): void
    {
        $this->jadwalSidang('Ayu', '2210001', 5, 'R.301');

        $this->getJson('/api/ta/staff/jadwal')->assertUnauthorized();

        foreach (['staff', 'sekprodi', 'kaprodi'] as $role) {
            Sanctum::actingAs($this->makeUser($role));
            $this->getJson('/api/ta/staff/jadwal')->assertOk();
        }

        foreach (['mahasiswa', 'dosen'] as $role) {
            Sanctum::actingAs($this->makeUser($role));
            $this->getJson('/api/ta/staff/jadwal')->assertForbidden();
        }
    }
}
