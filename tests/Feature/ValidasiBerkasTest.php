<?php

namespace Tests\Feature;

use App\Models\PendaftaranTA;
use App\Models\PengajuanSidangTA;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesKpFixtures;
use Tests\Concerns\CreatesTaFixtures;
use Tests\TestCase;

/**
 * Berkas ditolak jika tipe MIME-nya tidak sesuai, walaupun nama berkasnya
 * berekstensi benar (mis. "krs.pdf" yang sebenarnya teks biasa).
 */
class ValidasiBerkasTest extends TestCase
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

    private function pdfBenar(string $nama = 'berkas.pdf'): UploadedFile
    {
        return UploadedFile::fake()->create($nama, 10, 'application/pdf');
    }

    private function berkasSalah(string $nama = 'berkas.pdf', string $mime = 'text/plain'): UploadedFile
    {
        return UploadedFile::fake()->create($nama, 10, $mime);
    }

    public function test_dokumen_pendaftaran_kp_hanya_menerima_pdf_yang_tipe_mime_nya_benar(): void
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $dosen = $this->makeUser('dosen');
        $pendaftaran = $this->makePendaftaran($mahasiswa, $dosen, 'PENDING', false);

        Sanctum::actingAs($mahasiswa);

        $url = "/api/kp/pendaftaran/{$pendaftaran->id}/dokumen";

        $this->post($url, ['jenis' => 'krs', 'file' => $this->berkasSalah('krs.pdf')], ['Accept' => 'application/json'])
            ->assertStatus(422)->assertJsonValidationErrors('file');

        $this->post($url, ['jenis' => 'krs', 'file' => $this->pdfBenar('krs.pdf')], ['Accept' => 'application/json'])
            ->assertCreated();
    }

    public function test_lampiran_pendaftaran_ta_hanya_menerima_pdf_yang_tipe_mime_nya_benar(): void
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $dosen1 = $this->makeUser('dosen');
        $dosen2 = $this->makeUser('dosen');
        $ta = $this->makeTa($mahasiswa, $dosen1, $dosen2, 'DRAFT');

        Sanctum::actingAs($mahasiswa);

        $url = "/api/ta/pendaftaran/{$ta->id}/dokumen";

        $this->post($url, ['jenis' => 'frs', 'file' => $this->berkasSalah('frs.pdf')], ['Accept' => 'application/json'])
            ->assertStatus(422)->assertJsonValidationErrors('file');

        $this->post($url, ['jenis' => 'frs', 'file' => $this->pdfBenar('frs.pdf')], ['Accept' => 'application/json'])
            ->assertCreated();
    }

    public function test_pas_foto_sidang_menolak_gif_walau_berekstensi_jpg(): void
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $utama = $this->makeUser('dosen');
        $co = $this->makeUser('dosen');
        $ta = $this->makeTa($mahasiswa, $utama, $co, 'APPROVED');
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
            'status' => 'DRAFT',
        ]);

        Sanctum::actingAs($mahasiswa);

        $url = "/api/ta/sidang/{$sidang->id}/dokumen";

        $this->post($url, [
            'jenis' => 'pas_foto',
            'file' => $this->berkasSalah('foto.jpg', 'image/gif'),
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)->assertJsonValidationErrors('file');

        $this->post($url, [
            'jenis' => 'pas_foto',
            'file' => UploadedFile::fake()->create('foto.jpg', 10, 'image/jpeg'),
        ], ['Accept' => 'application/json'])->assertCreated();
    }

    public function test_scan_perpanjangan_kp_hanya_menerima_pdf_yang_tipe_mime_nya_benar(): void
    {
        $mahasiswa = $this->makeUser('mahasiswa');
        $dosen = $this->makeUser('dosen');
        $this->makePendaftaran($mahasiswa, $dosen, 'APPROVED', true);

        Sanctum::actingAs($mahasiswa);

        $id = $this->postJson('/api/kp/perpanjangan', ['alasan' => 'Proyek belum selesai', 'durasi_bulan' => 2])
            ->assertCreated()->json('data.id');

        $this->post("/api/kp/perpanjangan/{$id}/dokumen", ['file' => $this->berkasSalah('scan.pdf')], ['Accept' => 'application/json'])
            ->assertStatus(422)->assertJsonValidationErrors('file');

        $this->post("/api/kp/perpanjangan/{$id}/dokumen", ['file' => $this->pdfBenar('scan.pdf')], ['Accept' => 'application/json'])
            ->assertOk();
    }

    public function test_template_dokumen_menolak_tipe_mime_yang_tidak_dikenal(): void
    {
        Sanctum::actingAs($this->makeUser('staff'));

        $payload = fn (UploadedFile $file) => [
            'kode' => 'logbook-ta',
            'nama' => 'Template Logbook TA',
            'modul' => 'ta',
            'file' => $file,
        ];

        $this->post('/api/staff/templates', $payload($this->berkasSalah('template.docx')), ['Accept' => 'application/json'])
            ->assertStatus(422)->assertJsonValidationErrors('file');

        $this->post('/api/staff/templates', $payload(UploadedFile::fake()->create(
            'template.docx',
            10,
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        )), ['Accept' => 'application/json'])->assertCreated();
    }
}
