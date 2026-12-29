<?php

namespace Tests\Feature;

use App\Models\Pengumuman;
use App\Models\PeriodeBimbingan;
use App\Models\TemplateDokumen;
use App\Support\DataTemplate;
use App\Support\DocxTemplate;
use App\Support\KonverterPdf;
use App\Support\TemplateSlot;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\Concerns\CreatesKpFixtures;
use Tests\Concerns\CreatesTaFixtures;
use Tests\TestCase;
use ZipArchive;

class PengaturanTest extends TestCase
{
    use RefreshDatabase;
    use CreatesKpFixtures;
    use CreatesTaFixtures;

    private const JSON = ['Accept' => 'application/json'];

    /** Isi .docx terakhir yang dikirim ke pengubah PDF tiruan. */
    private string $terkirim = '';

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RoleSeeder::class);
        Storage::fake('local');
    }

    /* ---------- helper ---------- */

    /** Pengganti LibreOffice agar test bisa jalan tanpa program itu. */
    private function konverterTiruan(): void
    {
        $catat = function (string $isi) {
            $this->terkirim = $isi;
        };

        $this->app->instance(KonverterPdf::class, new class($catat) extends KonverterPdf
        {
            public function __construct(private \Closure $catat)
            {
            }

            public function kePdf(string $isi, string $ekstensi): string
            {
                ($this->catat)($isi);

                return '%PDF-tiruan';
            }
        });
    }

    /** @param list<string> $paragraf potongan XML run di dalam satu paragraf */
    private function docx(array $paragraf): string
    {
        $path = tempnam(sys_get_temp_dir(), 'uji');
        $zip = new ZipArchive();
        $zip->open($path, ZipArchive::OVERWRITE);
        $zip->addFromString('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
        $zip->addFromString('_rels/.rels', '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
        $isi = implode('', array_map(fn ($p) => "<w:p>{$p}</w:p>", $paragraf));
        $zip->addFromString('word/document.xml', '<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' . $isi . '</w:body></w:document>');
        $zip->close();
        $hasil = file_get_contents($path);
        unlink($path);

        return $hasil;
    }

    private function potong(string $teks): string
    {
        return "<w:r><w:t>{$teks}</w:t></w:r>";
    }

    private function teks(string $docx): string
    {
        $path = tempnam(sys_get_temp_dir(), 'uji');
        file_put_contents($path, $docx);
        $zip = new ZipArchive();
        $zip->open($path);
        $xml = $zip->getFromName('word/document.xml');
        $zip->close();
        unlink($path);

        return html_entity_decode(strip_tags(str_replace('</w:p>', "\n", $xml)), ENT_XML1);
    }

    private function templateLengkap(string $tambahan = ''): string
    {
        return $this->docx([$this->potong('Baru ${nama} | ${nim} | ${judul} | ${pembimbing} | ${batas_waktu} ' . $tambahan)]);
    }

    private function unggah(string $modul, string $kode, string $isi, string $nama = 'baru.docx')
    {
        return $this->post(
            "/api/staff/pengaturan/{$modul}/templates/{$kode}",
            ['file' => UploadedFile::fake()->createWithContent($nama, $isi)],
            self::JSON
        );
    }

    /* ---------- pengisian penanda ---------- */

    public function test_penanda_yang_dipecah_word_tetap_terisi_dan_karakter_khusus_aman(): void
    {
        $docx = $this->docx([
            $this->potong('Nama: ${na') . $this->potong('ma') . $this->potong('} / ${nim}.'),
            $this->potong('${judul} dan ${tidak_dikenal}'),
        ]);

        $this->assertEqualsCanonicalizing(['nama', 'nim', 'judul', 'tidak_dikenal'], DocxTemplate::penanda($docx));

        $hasil = DocxTemplate::isi($docx, ['nama' => 'Añi & <Budi> ${nim}', 'nim' => '123', 'judul' => null]);

        $this->assertStringContainsString('Nama: Añi & <Budi> ${nim} / 123.', $this->teks($hasil));
        $this->assertStringContainsString(' dan ${tidak_dikenal}', $this->teks($hasil));
    }

    public function test_contoh_template_memenuhi_syarat_unggah(): void
    {
        $jumlah = 0;

        foreach (['kp', 'ta'] as $modul) {
            foreach (TemplateSlot::modul($modul) as $slot) {
                if (!$slot['otomatis']) {
                    continue;
                }

                $path = TemplateSlot::contoh($slot['kode']);
                $this->assertNotNull($path, $slot['kode']);
                $isi = file_get_contents($path);
                $this->assertSame([], TemplateSlot::periksaPenanda($slot, $isi), $slot['kode']);
                $this->assertStringNotContainsString('${', $this->teks(DocxTemplate::isi($isi, DataTemplate::contoh($modul))));
                $jumlah++;
            }
        }

        $this->assertSame(5, $jumlah);
    }

    public function test_konversi_sungguhan_memakai_libreoffice(): void
    {
        if (!(new KonverterPdf())->tersedia()) {
            $this->markTestSkipped('LibreOffice belum terpasang. Build ulang container app.');
        }

        $pdf = TemplateSlot::ubah(file_get_contents(TemplateSlot::contoh('kartu-bimbingan-kp')), 'docx', DataTemplate::contoh('kp'));

        $this->assertStringStartsWith('%PDF', $pdf);
        $this->assertGreaterThan(5000, strlen($pdf));
    }

    /* ---------- template ---------- */

    public function test_ringkasan_pengaturan_kp_dan_ta(): void
    {
        Sanctum::actingAs($this->makeUser('staff'));
        Pengumuman::create(['modul' => 'kp', 'judul' => 'A', 'isi' => 'a']);
        Pengumuman::create(['modul' => 'kp', 'judul' => 'B', 'isi' => 'b', 'is_active' => false]);

        $this->getJson('/api/staff/pengaturan/kp')
            ->assertOk()
            ->assertJsonPath('data.templates.0.kode', 'laporan-kp')
            ->assertJsonPath('data.templates.0.status', 'default')
            ->assertJsonPath('data.periode', null)
            ->assertJsonPath('data.pengumuman', ['aktif' => 1, 'total' => 2]);

        $this->getJson('/api/staff/pengaturan/ta')
            ->assertOk()
            ->assertJsonPath('data.templates.0.kode', 'laporan-ta')
            ->assertJsonPath('data.pengumuman.total', 0);

        $this->getJson('/api/staff/pengaturan/lain')->assertNotFound();
        $this->getJson('/api/staff/pengaturan/kp/templates')->assertOk()->assertJsonFragment(['penanda' => '${perusahaan}']);
    }

    public function test_template_baru_langsung_dipakai_saat_mencetak_kartu_kp(): void
    {
        $this->konverterTiruan();
        $mahasiswa = $this->makeUser('mahasiswa');
        $dosen = $this->makeUser('dosen');
        $kp = $this->makePendaftaran($mahasiswa, $dosen);
        $url = "/api/kp/staff/pendaftaran/{$kp->id}/kartu-bimbingan/pdf";

        Sanctum::actingAs($this->makeUser('staff'));

        $this->assertStringNotContainsString('tiruan', $this->get($url, self::JSON)->assertOk()->getContent());

        $this->unggah('kp', 'kartu-bimbingan-kp', $this->templateLengkap())
            ->assertCreated()
            ->assertJsonPath('data.status', 'kustom')
            ->assertJsonPath('data.nama_file', 'baru.docx');

        $this->assertSame('%PDF-tiruan', $this->get($url . '?batas_waktu=2027-06-30', self::JSON)->assertOk()->getContent());
        $this->assertStringContainsString(
            "Baru {$mahasiswa->name} | {$mahasiswa->nomor_induk} | Judul KP Contoh | {$dosen->name} | 30 Juni 2027",
            $this->teks($this->terkirim)
        );

        // unggah lagi: file lama terhapus dan versi terbaru yang dicetak
        $pathLama = TemplateDokumen::where('kode', 'kartu-bimbingan-kp')->value('path');
        $this->unggah('kp', 'kartu-bimbingan-kp', $this->templateLengkap('versi dua'))->assertOk();
        Storage::disk('local')->assertMissing($pathLama);
        $this->get($url, self::JSON)->assertOk();
        $this->assertStringContainsString('versi dua', $this->teks($this->terkirim));

        $this->get('/api/staff/pengaturan/kp/templates/kartu-bimbingan-kp/pratinjau', self::JSON)->assertOk();
        $this->assertStringContainsString('Baru Budi Santoso', $this->teks($this->terkirim));

        // kembali ke bawaan
        $this->deleteJson('/api/staff/pengaturan/kp/templates/kartu-bimbingan-kp')->assertOk()->assertJsonPath('data.status', 'default');
        $this->assertStringNotContainsString('tiruan', $this->get($url, self::JSON)->assertOk()->getContent());
    }

    public function test_form_kp_dan_form_ta_memakai_template_sesuai_jalur(): void
    {
        $this->konverterTiruan();
        $mahasiswa = $this->makeUser('mahasiswa');
        $d1 = $this->makeUser('dosen');
        $d2 = $this->makeUser('dosen');
        $kp = $this->makePendaftaran($mahasiswa, $d1);
        $ta = $this->makeTa($mahasiswa, $d1, $d2);
        $this->tambahPembimbingTa($ta, $d1, $d2);

        Sanctum::actingAs($this->makeUser('staff'));
        $this->unggah('kp', 'form-kp', $this->templateLengkap('${perusahaan}'))->assertCreated();
        $this->unggah('ta', 'form-ta-skripsi', $this->templateLengkap('${co_pembimbing}'))->assertCreated();

        $rute = collect(\Illuminate\Support\Facades\Route::getRoutes()->getRoutes());
        $uri = fn (string $aksi) => '/' . str_replace(
            '{pendaftaran}',
            (string) ($aksi === 'kpStaff' ? $kp->id : $ta->id),
            $rute->first(fn ($r) => str_ends_with($r->getActionName(), "FormulirPermohonanController@{$aksi}"))->uri()
        );

        $this->get($uri('kpStaff'), self::JSON)->assertOk();
        $this->assertStringContainsString('PT Contoh', $this->teks($this->terkirim));

        $this->get($uri('taStaff'), self::JSON)->assertOk();
        $this->assertStringContainsString($d2->name, $this->teks($this->terkirim));

        // jalur jurnal belum punya template unggahan, jadi tetap bawaan
        $ta->update(['jalur' => 'jurnal']);
        $this->assertNotSame('%PDF-tiruan', $this->get($uri('taStaff'), self::JSON)->assertOk()->getContent());
    }

    public function test_template_otomatis_ditolak_jika_penanda_bermasalah_atau_bukan_docx(): void
    {
        $this->konverterTiruan();
        Sanctum::actingAs($this->makeUser('staff'));

        $this->unggah('kp', 'form-kp', $this->docx([$this->potong('${nama} ${nim}')]))
            ->assertStatus(422)
            ->assertJsonPath('errors.file.0', 'Penanda wajib belum ada di template: ${judul}.');

        $this->unggah('kp', 'form-kp', $this->templateLengkap('${namaa}'))
            ->assertStatus(422)
            ->assertJsonPath('errors.file.0', 'Penanda tidak dikenal: ${namaa}.');

        $this->unggah('kp', 'form-kp', '%PDF-1.4 isi', 'form.pdf')->assertStatus(422);
        $this->unggah('kp', 'form-kp', 'bukan word', 'form.docx')->assertStatus(422);
        $this->unggah('kp', 'form-ta-skripsi', $this->templateLengkap())->assertNotFound();

        // jalur lama tidak bisa dipakai untuk melewati pemeriksaan penanda
        $this->post('/api/staff/templates', [
            'kode' => 'form-kp', 'nama' => 'X', 'modul' => 'kp',
            'file' => UploadedFile::fake()->create('x.pdf', 10, 'application/pdf'),
        ], self::JSON)->assertStatus(422)->assertJsonValidationErrors('kode');

        $this->assertSame(0, TemplateDokumen::count());
    }

    public function test_unggah_memberi_pesan_jelas_jika_libreoffice_tidak_ada(): void
    {
        config(['dokumen.soffice' => '/tidak/ada/soffice']);
        Sanctum::actingAs($this->makeUser('staff'));

        $this->unggah('kp', 'form-kp', $this->templateLengkap())->assertStatus(503)->assertJsonPath('success', false);
        $this->assertSame(0, TemplateDokumen::count());
    }

    public function test_mahasiswa_mencetak_template_laporan_dengan_datanya_sendiri(): void
    {
        $this->konverterTiruan();
        $mahasiswa = $this->makeUser('mahasiswa');
        $this->makePendaftaran($mahasiswa, $this->makeUser('dosen'));

        Sanctum::actingAs($this->makeUser('staff'));
        $this->unggah('kp', 'laporan-kp', $this->templateLengkap(), 'Laporan KP.docx')->assertCreated();
        $this->unggah('kp', 'form-kp', $this->templateLengkap())->assertCreated();

        Sanctum::actingAs($mahasiswa);
        $this->get('/api/templates/laporan-kp/pdf', self::JSON)
            ->assertOk()
            ->assertHeader('Content-Type', 'application/pdf');
        $this->assertStringContainsString("Baru {$mahasiswa->name} |", $this->teks($this->terkirim));

        $this->getJson('/api/templates/form-kp/pdf')->assertForbidden();
        $this->getJson('/api/templates?modul=kp')->assertJsonCount(1, 'data');
    }

    /* ---------- periode dan kartu TA ---------- */

    public function test_periode_disimpan_per_modul_dan_divalidasi(): void
    {
        $this->travelTo('2026-12-24 10:00:00');
        Sanctum::actingAs($this->makeUser('staff'));
        $url = '/api/staff/pengaturan/kp/periode';

        $this->getJson($url)->assertOk()->assertJsonPath('data', null);

        $this->putJson($url, ['tanggal_mulai' => '2026-12-01', 'tanggal_selesai' => '2027-05-30'])
            ->assertOk()
            ->assertJsonPath('data.tanggal_selesai', '2027-05-30')
            ->assertJsonPath('data.status', 'aktif');
        $this->putJson($url, ['tanggal_mulai' => '2027-01-01', 'tanggal_selesai' => '2027-06-30'])
            ->assertOk()->assertJsonPath('data.status', 'belum_mulai');

        $this->assertSame(1, PeriodeBimbingan::count());
        $this->getJson('/api/staff/pengaturan/ta/periode')->assertJsonPath('data', null);

        $this->putJson($url, ['tanggal_mulai' => '2027-05-30', 'tanggal_selesai' => '2027-05-30'])
            ->assertStatus(422)->assertJsonValidationErrors('tanggal_selesai');
        $this->putJson($url, ['tanggal_mulai' => '30-05-2027'])->assertStatus(422);
    }

    public function test_batas_waktu_kartu_mengikuti_periode_kecuali_ada_tanggal_khusus(): void
    {
        $this->assertSame('', DataTemplate::batasWaktu('kp'));

        PeriodeBimbingan::create(['modul' => 'kp', 'tanggal_mulai' => '2026-12-01', 'tanggal_selesai' => '2027-05-30']);

        $this->assertSame('1 Desember 2026 s/d 30 Mei 2027', DataTemplate::batasWaktu('kp'));
        $this->assertSame('30 Juni 2027', DataTemplate::batasWaktu('kp', '2027-06-30'));
        $this->assertSame('', DataTemplate::batasWaktu('ta'));
    }

    public function test_kartu_bimbingan_ta(): void
    {
        $this->konverterTiruan();
        PeriodeBimbingan::create(['modul' => 'ta', 'tanggal_mulai' => '2026-12-01', 'tanggal_selesai' => '2027-05-30']);
        $mahasiswa = $this->makeUser('mahasiswa');
        $utama = $this->makeUser('dosen');
        $co = $this->makeUser('dosen');
        $ta = $this->makeTa($mahasiswa, $utama, $co);
        $this->tambahPembimbingTa($ta, $utama, $co);
        $url = "/api/ta/staff/pendaftaran/{$ta->id}/kartu-bimbingan/pdf";

        Sanctum::actingAs($mahasiswa);
        $this->getJson($url)->assertForbidden();

        Sanctum::actingAs($this->makeUser('kaprodi'));
        $response = $this->get($url, self::JSON)->assertOk();
        $this->assertStringStartsWith('%PDF', $response->getContent());
        $this->assertStringContainsString("Kartu_Bimbingan_TA_{$mahasiswa->nomor_induk}", $response->headers->get('Content-Disposition'));

        $this->unggah('ta', 'kartu-bimbingan-ta', $this->templateLengkap('${co_pembimbing}'))->assertCreated();
        $this->get($url, self::JSON)->assertOk();
        $this->assertStringContainsString(
            "{$utama->name} | 1 Desember 2026 s/d 30 Mei 2027 {$co->name}",
            $this->teks($this->terkirim)
        );

        $ta->update(['status' => 'PENDING']);
        $this->getJson($url)->assertStatus(409);
    }

    /* ---------- pengumuman ---------- */

    public function test_staff_mengelola_pengumuman(): void
    {
        Sanctum::actingAs($this->makeUser('staff'));

        $id = $this->postJson('/api/staff/pengumuman', ['modul' => 'kp', 'judul' => 'Batas KP', 'isi' => 'Segera daftar.'])
            ->assertCreated()
            ->assertJsonPath('data.is_active', true)
            ->json('data.id');

        $this->patchJson("/api/staff/pengumuman/{$id}", ['judul' => 'Batas KP diperpanjang', 'is_active' => false])
            ->assertOk()
            ->assertJsonPath('data.judul', 'Batas KP diperpanjang')
            ->assertJsonPath('data.isi', 'Segera daftar.')
            ->assertJsonPath('data.is_active', false);

        $this->getJson('/api/pengumuman?is_active=0')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson('/api/pengumuman?is_active=1')->assertOk()->assertJsonCount(0, 'data');
        $this->postJson('/api/staff/pengumuman', ['modul' => 'lain'])
            ->assertStatus(422)->assertJsonValidationErrors(['modul', 'judul', 'isi']);

        $this->deleteJson("/api/staff/pengumuman/{$id}")->assertOk();
        $this->assertSame(0, Pengumuman::count());
    }

    public function test_mahasiswa_hanya_melihat_pengumuman_aktif_per_modul(): void
    {
        $aktif = Pengumuman::create(['modul' => 'kp', 'judul' => 'Aktif', 'isi' => 'x']);
        $arsip = Pengumuman::create(['modul' => 'kp', 'judul' => 'Arsip', 'isi' => 'x', 'is_active' => false]);
        Pengumuman::create(['modul' => 'ta', 'judul' => 'TA', 'isi' => 'x']);

        $this->getJson('/api/pengumuman')->assertUnauthorized();

        Sanctum::actingAs($this->makeUser('mahasiswa'));

        $this->getJson('/api/pengumuman?modul=kp&is_active=0')
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.judul', 'Aktif');
        $this->getJson("/api/pengumuman/{$aktif->id}")->assertOk();
        $this->getJson("/api/pengumuman/{$arsip->id}")->assertNotFound();
    }

    public function test_menu_pengaturan_hanya_untuk_staff_sekprodi_kaprodi(): void
    {
        foreach (['mahasiswa', 'dosen'] as $role) {
            Sanctum::actingAs($this->makeUser($role));
            $this->getJson('/api/staff/pengaturan/kp')->assertForbidden();
            $this->putJson('/api/staff/pengaturan/ta/periode', [])->assertForbidden();
            $this->postJson('/api/staff/pengaturan/kp/templates/form-kp', [])->assertForbidden();
            $this->postJson('/api/staff/pengumuman', [])->assertForbidden();
        }

        foreach (['sekprodi', 'kaprodi'] as $role) {
            Sanctum::actingAs($this->makeUser($role));
            $this->getJson('/api/staff/pengaturan/kp')->assertOk();
        }
    }
}
