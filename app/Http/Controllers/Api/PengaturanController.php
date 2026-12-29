<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Pengumuman;
use App\Models\PeriodeBimbingan;
use App\Models\TemplateDokumen;
use App\Support\AturanBerkas;
use App\Support\DataTemplate;
use App\Support\TemplateSlot;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;

/**
 * Menu "Pengaturan KP" dan "Pengaturan TA" untuk staff, sekprodi, dan kaprodi:
 * template dokumen dan periode kartu bimbingan. Pengumuman ada di PengumumanController.
 *
 * {modul} = kp | ta
 */
class PengaturanController extends Controller
{
    /** Ringkasan ketiga kartu pada halaman pengaturan. */
    public function index(string $modul): JsonResponse
    {
        return $this->ok('Pengaturan berhasil diambil.', [
            'modul' => $modul,
            'templates' => $this->daftarTemplate($modul),
            'periode' => $this->bentukPeriode(PeriodeBimbingan::untuk($modul)),
            'pengumuman' => [
                'aktif' => Pengumuman::where('modul', $modul)->where('is_active', true)->count(),
                'total' => Pengumuman::where('modul', $modul)->count(),
            ],
        ]);
    }

    /* ---------- template ---------- */

    public function templates(string $modul): JsonResponse
    {
        return $this->ok('Data template berhasil diambil.', [
            'templates' => $this->daftarTemplate($modul),
            'penanda' => collect(DataTemplate::daftar($modul))
                ->map(fn ($keterangan, $nama) => ['penanda' => '${' . $nama . '}', 'keterangan' => $keterangan])
                ->values(),
        ]);
    }

    /**
     * Mengunggah template baru; langsung menggantikan yang lama. Form-data: file.
     * File diuji ubah ke PDF dulu, jadi template yang rusak tidak pernah tersimpan.
     */
    public function unggahTemplate(Request $request, string $modul, string $kode): JsonResponse
    {
        $slot = $this->slot($modul, $kode);

        $request->validate(['file' => $slot['otomatis'] ? AturanBerkas::word() : AturanBerkas::dokumenTemplate()]);

        $file = $request->file('file');
        $isi = (string) $file->get();
        $ekstensi = $slot['otomatis'] ? 'docx' : $file->extension();

        if ($slot['otomatis'] && $masalah = TemplateSlot::periksaPenanda($slot, $isi)) {
            throw ValidationException::withMessages(['file' => $masalah]);
        }

        TemplateSlot::ubah($isi, $ekstensi, DataTemplate::contoh($modul));

        $lama = TemplateDokumen::where('kode', $kode)->first();
        $pathLama = $lama?->path;
        $path = $file->storeAs("templates/{$kode}", Str::random(40) . '.' . $ekstensi, 'local');

        TemplateDokumen::updateOrCreate(['kode' => $kode], [
            'nama' => $slot['nama'],
            'modul' => $modul,
            'terlihat_mahasiswa' => !$slot['otomatis'],
            'nama_file' => $file->getClientOriginalName(),
            'path' => $path,
            'ukuran' => $file->getSize(),
            'mime_type' => $file->getMimeType(),
        ]);

        if ($pathLama && $pathLama !== $path) {
            Storage::disk('local')->delete($pathLama);
        }

        return $this->ok('Template berhasil diunggah dan langsung dipakai.', $this->bentukTemplate($slot), $lama ? 200 : 201);
    }

    /** Menghapus template unggahan dan kembali ke bawaan. */
    public function hapusTemplate(string $modul, string $kode): JsonResponse
    {
        $slot = $this->slot($modul, $kode);
        $template = TemplateDokumen::where('kode', $kode)->first();

        if (!$template) {
            return $this->gagal('Belum ada template yang diunggah.', 404);
        }

        Storage::disk('local')->delete($template->path);
        $template->delete();

        return $this->ok('Template dikembalikan ke bawaan.', $this->bentukTemplate($slot));
    }

    /** PDF template unggahan yang diisi data contoh. */
    public function pratinjauTemplate(string $modul, string $kode): Response
    {
        $this->slot($modul, $kode);

        return TemplateSlot::cetakKustom($kode, fn () => DataTemplate::contoh($modul), "Pratinjau_{$kode}.pdf")
            ?? $this->gagal('Belum ada template yang diunggah.', 404);
    }

    /** Contoh template Word berisi penanda, untuk disunting lalu diunggah kembali. */
    public function contohTemplate(string $modul, string $kode): Response
    {
        $this->slot($modul, $kode);
        $path = TemplateSlot::contoh($kode);

        return $path
            ? response()->download($path, "Contoh_{$kode}.docx")
            : $this->gagal('Tidak ada contoh untuk template ini.', 404);
    }

    /* ---------- periode kartu bimbingan ---------- */

    public function periode(string $modul): JsonResponse
    {
        return $this->ok('Periode berhasil diambil.', $this->bentukPeriode(PeriodeBimbingan::untuk($modul)));
    }

    /** Body: { "tanggal_mulai": "Y-m-d", "tanggal_selesai": "Y-m-d" } */
    public function simpanPeriode(Request $request, string $modul): JsonResponse
    {
        $validated = $request->validate([
            'tanggal_mulai' => ['required', 'date_format:Y-m-d'],
            'tanggal_selesai' => ['required', 'date_format:Y-m-d', 'after:tanggal_mulai'],
        ]);

        $periode = PeriodeBimbingan::updateOrCreate(
            ['modul' => $modul],
            $validated + ['updated_by' => $request->user()->id]
        );

        return $this->ok('Periode kartu bimbingan berhasil disimpan.', $this->bentukPeriode($periode));
    }

    /* ---------- helper ---------- */

    private function slot(string $modul, string $kode): array
    {
        return TemplateSlot::cari($kode, $modul)
            ?? abort(response()->json(['success' => false, 'message' => 'Template tidak dikenal.'], 404));
    }

    private function daftarTemplate(string $modul): array
    {
        return array_map(fn (array $slot) => $this->bentukTemplate($slot), TemplateSlot::modul($modul));
    }

    private function bentukTemplate(array $slot): array
    {
        $template = TemplateDokumen::where('kode', $slot['kode'])->first();

        return [
            'kode' => $slot['kode'],
            'nama' => $slot['nama'],
            // true = diisi sistem dari data pendaftaran; false = diunduh mahasiswa
            'otomatis' => $slot['otomatis'],
            // default = belum ada unggahan staff
            'status' => $template ? 'kustom' : 'default',
            'nama_file' => $template?->nama_file,
            'ukuran' => $template?->ukuran,
            'diperbarui_pada' => $template?->updated_at,
            'ada_contoh' => TemplateSlot::contoh($slot['kode']) !== null,
        ];
    }

    private function bentukPeriode(?PeriodeBimbingan $periode): ?array
    {
        return $periode ? [
            'tanggal_mulai' => $periode->tanggal_mulai->toDateString(),
            'tanggal_selesai' => $periode->tanggal_selesai->toDateString(),
            'status' => $periode->status(),
            'diperbarui_pada' => $periode->updated_at,
        ] : null;
    }

    private function ok(string $pesan, mixed $data, int $status = 200): JsonResponse
    {
        return response()->json(['success' => true, 'message' => $pesan, 'data' => $data], $status);
    }

    private function gagal(string $pesan, int $status): JsonResponse
    {
        return response()->json(['success' => false, 'message' => $pesan], $status);
    }
}
