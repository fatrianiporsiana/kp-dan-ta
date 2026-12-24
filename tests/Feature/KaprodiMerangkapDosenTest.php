<?php

namespace Tests\Feature;

use App\Models\Dosen;
use App\Models\PendaftaranTA;
use App\Models\PengajuanSidangTA;
use App\Models\Role;
use App\Models\User;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesKpFixtures;
use Tests\Concerns\CreatesTaFixtures;
use Tests\TestCase;

/**
 * Kaprodi/sekprodi yang juga dosen punya tiga peran sekaligus:
 * pimpinan prodi (menetapkan pembimbing, penguji, jadwal), pembimbing, dan penguji.
 */
class KaprodiMerangkapDosenTest extends TestCase
{
    use RefreshDatabase;
    use CreatesKpFixtures;
    use CreatesTaFixtures;

    private const ISI = [
        'pendahuluan_rumusan', 'pendahuluan_tujuan', 'pendahuluan_kontribusi',
        'kajian_relevansi', 'kajian_kemutakhiran', 'kajian_pengacuan',
        'metode_kesesuaian', 'metode_rancangan', 'metode_instrumen', 'metode_analisis',
        'hasil_manfaat', 'hasil_kesesuaian', 'hasil_kedalaman', 'hasil_keaslian',
    ];

    private const SIKAP = ['sikap_wawasan', 'sikap_presentasi', 'sikap_ketepatan', 'sikap_kelancaran'];

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);
    }

    /* ---------- helper ---------- */

    /** Akun dosen yang juga memegang role pimpinan prodi (kaprodi/sekprodi). */
    private function pimpinanDosen(string $pimpinan = 'kaprodi'): User
    {
        $user = $this->makeUser('dosen');
        $user->roles()->attach(Role::where('name', $pimpinan)->value('id'));

        return $user->fresh();
    }

    private function taDisetujui(): PendaftaranTA
    {
        return $this->makeTa($this->makeUser('mahasiswa'), $this->makeUser('dosen'), $this->makeUser('dosen'), 'APPROVED');
    }

    private function sidangSiap(User $utama, User $co): PengajuanSidangTA
    {
        $ta = $this->makeTa($this->makeUser('mahasiswa'), $utama, $co, 'APPROVED');
        $this->tambahPembimbingTa($ta, $utama, $co);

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
            'status' => 'APPROVED',
            'dosen_confirmed_at' => now(),
            'submitted_at' => now(),
        ]);
    }

    private function jadwal(array $penguji, array $override = []): array
    {
        return array_merge([
            'tanggal' => now()->toDateString(),
            'waktu_mulai' => '09:00',
            'waktu_selesai' => '10:30',
            'ruang' => 'R.301',
            'dosen_penguji_ids' => array_map(fn (User $user) => $user->dosen->id, $penguji),
        ], $override);
    }

    /* ---------- daftar dosen ---------- */

    public function test_kaprodi_yang_dosen_muncul_di_daftar_dosen(): void
    {
        $kaprodi = $this->pimpinanDosen('kaprodi');
        $sekprodi = $this->pimpinanDosen('sekprodi');
        $this->makeUser('kaprodi'); // kaprodi tanpa role dosen tidak punya profil dosen

        Sanctum::actingAs($this->makeUser('mahasiswa'));

        $ids = collect($this->getJson('/api/dosen')->assertOk()->json('data'))->pluck('id')->all();

        $this->assertContains($kaprodi->dosen->id, $ids);
        $this->assertContains($sekprodi->dosen->id, $ids);
        $this->assertCount(2, $ids);
    }

    /* ---------- pembimbing KP ---------- */

    public function test_kaprodi_bisa_menetapkan_dirinya_sebagai_pembimbing_kp_lalu_membimbing(): void
    {
        $kaprodi = $this->pimpinanDosen('kaprodi');
        $mahasiswa = $this->makeUser('mahasiswa');
        $pendaftaran = $this->makePendaftaran($mahasiswa, $kaprodi, 'APPROVED', false);

        Sanctum::actingAs($kaprodi);

        // sebagai pimpinan prodi
        $this->postJson("/api/kp/staff/pendaftaran/{$pendaftaran->id}/pembimbing", ['dosen_id' => $kaprodi->dosen->id])
            ->assertOk()
            ->assertJsonPath('data.dosen_pembimbing.id', $kaprodi->dosen->id);

        $this->getJson('/api/kp/staff/pendaftaran')->assertOk();

        // sebagai dosen pembimbing
        $this->getJson('/api/kp/dosen/mahasiswa')
            ->assertOk()
            ->assertJsonPath('data.0.pendaftaran_kp_id', $pendaftaran->id);

        $this->getJson("/api/kp/dosen/mahasiswa/{$pendaftaran->id}")->assertOk();
    }

    public function test_sekprodi_bisa_ditetapkan_kaprodi_sebagai_pembimbing_kp(): void
    {
        $sekprodi = $this->pimpinanDosen('sekprodi');
        $pendaftaran = $this->makePendaftaran($this->makeUser('mahasiswa'), $this->makeUser('dosen'), 'APPROVED', false);

        Sanctum::actingAs($this->makeUser('kaprodi'));
        $this->postJson("/api/kp/staff/pendaftaran/{$pendaftaran->id}/pembimbing", ['dosen_id' => $sekprodi->dosen->id])
            ->assertOk();

        Sanctum::actingAs($sekprodi);
        $this->getJson('/api/kp/dosen/mahasiswa')
            ->assertOk()
            ->assertJsonPath('data.0.pendaftaran_kp_id', $pendaftaran->id);
    }

    /* ---------- pembimbing TA ---------- */

    public function test_kaprodi_bisa_menjadi_pembimbing_utama_ta(): void
    {
        $kaprodi = $this->pimpinanDosen('kaprodi');
        $co = $this->makeUser('dosen');
        $ta = $this->taDisetujui();

        Sanctum::actingAs($kaprodi);

        $this->postJson("/api/ta/staff/pendaftaran/{$ta->id}/pembimbing", [
            'dosen_utama_id' => $kaprodi->dosen->id,
            'dosen_co_id' => $co->dosen->id,
        ])->assertOk();

        $this->getJson('/api/ta/dosen/mahasiswa')
            ->assertOk()
            ->assertJsonPath('data.0.id', $ta->id);
    }

    /* ---------- penguji dan penilaian sidang ---------- */

    public function test_kaprodi_bisa_menjadi_penguji_dan_menilai_sidang(): void
    {
        $kaprodi = $this->pimpinanDosen('kaprodi');
        $sidang = $this->sidangSiap($this->makeUser('dosen'), $this->makeUser('dosen'));
        $pengujiLain = $this->makeUser('dosen');

        Sanctum::actingAs($kaprodi);

        // menetapkan jadwal dengan dirinya sendiri sebagai penguji I
        $this->putJson("/api/ta/staff/sidang/{$sidang->id}/jadwal", $this->jadwal([$kaprodi, $pengujiLain]))
            ->assertCreated()
            ->assertJsonPath('data.jadwal.dosen_penguji.0.id', $kaprodi->dosen->id);

        // melihat jadwal mengujinya
        $this->getJson('/api/ta/penguji/jadwal')
            ->assertOk()
            ->assertJsonCount(1, 'data');

        // mengisi lembar penilaian sebagai penguji
        $nilai = ['nilai' => array_merge(array_fill_keys(self::ISI, 4), array_fill_keys(self::SIKAP, 3))];

        $this->putJson("/api/ta/dosen/penilaian-sidang/{$sidang->id}", $nilai)
            ->assertSuccessful()
            ->assertJsonPath('data.penilaian_saya.nilai_total', 72);
    }

    public function test_kaprodi_yang_membimbing_tidak_boleh_menguji_mahasiswanya_sendiri(): void
    {
        $kaprodi = $this->pimpinanDosen('kaprodi');
        $sidang = $this->sidangSiap($kaprodi, $this->makeUser('dosen'));

        Sanctum::actingAs($kaprodi);

        $this->putJson("/api/ta/staff/sidang/{$sidang->id}/jadwal", $this->jadwal([$kaprodi]))
            ->assertStatus(422)
            ->assertJsonValidationErrors('dosen_penguji_ids');
    }

    /* ---------- pemisahan peran tetap berlaku ---------- */

    public function test_kaprodi_tanpa_role_dosen_tidak_bisa_membuka_menu_dosen(): void
    {
        $kaprodi = $this->makeUser('kaprodi');

        Sanctum::actingAs($kaprodi);

        $this->getJson('/api/kp/dosen/mahasiswa')->assertForbidden();
        $this->getJson('/api/ta/penguji/jadwal')->assertForbidden();
        $this->assertNull(Dosen::where('user_id', $kaprodi->id)->first());
    }

    public function test_dosen_biasa_tetap_tidak_bisa_menetapkan_pembimbing(): void
    {
        $dosen = $this->makeUser('dosen');
        $pendaftaran = $this->makePendaftaran($this->makeUser('mahasiswa'), $dosen, 'APPROVED', false);

        Sanctum::actingAs($dosen);

        $this->postJson("/api/kp/staff/pendaftaran/{$pendaftaran->id}/pembimbing", ['dosen_id' => $dosen->dosen->id])
            ->assertForbidden();
    }

    public function test_assign_role_dosen_mempertahankan_role_pimpinan(): void
    {
        $user = $this->makeUser('kaprodi');
        $user->assignRole('dosen');

        $this->assertEqualsCanonicalizing(['dosen', 'kaprodi'], $user->fresh()->roleNames());

        $staff = $this->makeUser('staff');
        $staff->assignRole('dosen');

        $this->assertSame(['dosen'], $staff->fresh()->roleNames());
    }
}
