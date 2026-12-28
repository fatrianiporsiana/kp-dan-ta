<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Dosen;
use App\Models\PembimbingKP;
use App\Models\PendaftaranKP;
use App\Rules\DosenAktif;
use App\Support\KpSettings;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class KaprodiPlottingController extends Controller
{
    private const ALLOWED_STATUSES = ['STAFF_APPROVED', 'APPROVED', 'REJECTED'];
    private const KUOTA_MAKSIMAL = 4;

    /**
     * Daftar pendaftaran KP yang siap atau sudah di-plotting oleh Prodi (Kaprodi/Sekprodi).
     */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'status' => ['nullable', 'in:ALL,PENDING,APPROVED,REJECTED'],
            'jalur' => ['nullable', 'in:ALL,rekognisi,non_rekognisi'],
        ]);

        $statusFilter = $validated['status'] ?? 'ALL';
        $jalurFilter = $validated['jalur'] ?? 'ALL';
        $search = trim((string) ($validated['q'] ?? ''));

        $query = PendaftaranKP::query()
            ->with([
                'mahasiswa.user',
                'dosenUsulan1.user',
                'dosenUsulan2.user',
                'pembimbing.dosen.user',
            ])
            ->whereIn('status', self::ALLOWED_STATUSES);

        if ($statusFilter === 'PENDING') {
            $query->where('status', 'STAFF_APPROVED');
        } elseif ($statusFilter === 'APPROVED') {
            $query->where('status', 'APPROVED');
        } elseif ($statusFilter === 'REJECTED') {
            $query->where('status', 'REJECTED');
        }

        if ($jalurFilter !== 'ALL') {
            $query->where('jenis_kp', $jalurFilter);
        }

        if ($search !== '') {
            $like = '%' . addcslashes($search, '%_\\') . '%';
            $query->where(function ($q) use ($like) {
                $q->where('nama_perusahaan', 'like', $like)
                    ->orWhere('judul_kp', 'like', $like)
                    ->orWhereHas('mahasiswa.user', function ($u) use ($like) {
                        $u->where('name', 'like', $like)
                            ->orWhere('nomor_induk', 'like', $like);
                    })
                    ->orWhereHas('dosenUsulan1.user', fn ($u) => $u->where('name', 'like', $like))
                    ->orWhereHas('dosenUsulan2.user', fn ($u) => $u->where('name', 'like', $like))
                    ->orWhereHas('pembimbing.dosen.user', fn ($u) => $u->where('name', 'like', $like));
            });
        }

        $items = $query
            ->orderByRaw("CASE WHEN status = 'STAFF_APPROVED' THEN 0 WHEN status = 'APPROVED' THEN 1 ELSE 2 END")
            ->orderByDesc('id')
            ->get()
            ->map(fn (PendaftaranKP $item) => $this->formatPendaftaran($item))
            ->values();

        return response()->json([
            'success' => true,
            'message' => 'Daftar plotting pembimbing KP berhasil diambil.',
            'data' => [
                'items' => $items,
                'dosen_quotas' => $this->getDosenQuotas(),
            ],
        ]);
    }

    /**
     * Detail pendaftaran KP mahasiswa untuk halaman plotting Prodi.
     */
    public function show(string $nim): JsonResponse
    {
        $pendaftaran = $this->findByNim($nim);

        if (!$pendaftaran) {
            return response()->json([
                'success' => false,
                'message' => 'Data pendaftaran KP mahasiswa tidak ditemukan.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'message' => 'Detail plotting pembimbing KP berhasil diambil.',
            'data' => [
                'item' => $this->formatPendaftaran($pendaftaran),
                'dosen_quotas' => $this->getDosenQuotas(),
            ],
        ]);
    }

    /**
     * Simpan atau perbarui dosen pembimbing KP oleh Kaprodi/Sekprodi.
     */
    public function assign(Request $request, string $nim): JsonResponse
    {
        $pendaftaran = $this->findByNim($nim);

        if (!$pendaftaran) {
            return response()->json([
                'success' => false,
                'message' => 'Data pendaftaran KP mahasiswa tidak ditemukan.',
            ], 404);
        }

        $validated = $request->validate([
            'dosen_id' => [
                'required',
                'integer',
                'exists:dosens,id',
                new DosenAktif(),
            ],
        ]);

        $jumlahBimbinganAktif = PembimbingKP::query()
            ->where('dosen_id', $validated['dosen_id'])
            ->where('pendaftaran_kp_id', '!=', $pendaftaran->id)
            ->whereHas('pendaftaranKP', fn ($q) => $q->where('status', 'APPROVED'))
            ->count();

        if ($jumlahBimbinganAktif >= self::KUOTA_MAKSIMAL) {
            return response()->json([
                'success' => false,
                'message' => 'Kuota dosen pembimbing KP sudah penuh (' . $jumlahBimbinganAktif . '/' . self::KUOTA_MAKSIMAL . ').',
            ], 409);
        }

        $periodeDefault = KpSettings::getPeriodeBimbingan();

        DB::transaction(function () use ($pendaftaran, $validated, $periodeDefault) {
            $pendaftaran->pembimbing()->updateOrCreate(
                ['pendaftaran_kp_id' => $pendaftaran->id],
                ['dosen_id' => $validated['dosen_id']]
            );

            $pendaftaran->update([
                'status' => 'APPROVED',
                'catatan' => null,
                'kartu_bimbingan_mulai' => $pendaftaran->kartu_bimbingan_mulai ?? $periodeDefault['tanggalMulai'],
                'kartu_bimbingan_selesai' => $pendaftaran->kartu_bimbingan_selesai ?? $periodeDefault['tanggalSelesai'],
            ]);
        });

        $pendaftaran->refresh()->load([
            'mahasiswa.user',
            'dosenUsulan1.user',
            'dosenUsulan2.user',
            'pembimbing.dosen.user',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Dosen pembimbing KP berhasil ditetapkan.',
            'data' => [
                'item' => $this->formatPendaftaran($pendaftaran),
                'dosen_quotas' => $this->getDosenQuotas(),
            ],
        ]);
    }

    /**
     * Tolak pendaftaran KP oleh Kaprodi/Sekprodi pada tahap plotting.
     */
    public function reject(Request $request, string $nim): JsonResponse
    {
        $pendaftaran = $this->findByNim($nim);

        if (!$pendaftaran) {
            return response()->json([
                'success' => false,
                'message' => 'Data pendaftaran KP mahasiswa tidak ditemukan.',
            ], 404);
        }

        $validated = $request->validate([
            'catatan' => ['required', 'string', 'max:1000'],
        ]);

        DB::transaction(function () use ($pendaftaran, $validated) {
            $pendaftaran->pembimbing()?->delete();

            $pendaftaran->update([
                'status' => 'REJECTED',
                'catatan' => trim($validated['catatan']),
            ]);
        });

        $pendaftaran->refresh()->load([
            'mahasiswa.user',
            'dosenUsulan1.user',
            'dosenUsulan2.user',
            'pembimbing.dosen.user',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Pendaftaran KP ditolak oleh Prodi.',
            'data' => [
                'item' => $this->formatPendaftaran($pendaftaran),
                'dosen_quotas' => $this->getDosenQuotas(),
            ],
        ]);
    }

    private function findByNim(string $nim): ?PendaftaranKP
    {
        return PendaftaranKP::query()
            ->with([
                'mahasiswa.user',
                'dosenUsulan1.user',
                'dosenUsulan2.user',
                'pembimbing.dosen.user',
            ])
            ->whereIn('status', self::ALLOWED_STATUSES)
            ->whereHas('mahasiswa.user', fn ($q) => $q->where('nomor_induk', $nim))
            ->latest('id')
            ->first();
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function getDosenQuotas(): array
    {
        return Dosen::query()
            ->aktif()
            ->with('user:id,name,nomor_induk,email,is_active')
            ->withCount([
                'pembimbingKps' => fn ($q) => $q->whereHas(
                    'pendaftaranKP',
                    fn ($p) => $p->where('status', 'APPROVED')
                ),
            ])
            ->get()
            ->sortBy(fn (Dosen $d) => mb_strtolower($d->user?->name ?? ''))
            ->values()
            ->map(function (Dosen $dosen) {
                $used = (int) $dosen->pembimbing_kps_count;

                return [
                    'id' => $dosen->id,
                    'name' => $dosen->user?->name ?? '-',
                    'nomor_induk' => $dosen->user?->nomor_induk,
                    'used' => $used,
                    'max_quota' => self::KUOTA_MAKSIMAL,
                    'is_full' => $used >= self::KUOTA_MAKSIMAL,
                ];
            })
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    private function formatPendaftaran(PendaftaranKP $item): array
    {
        $formatDosen = static function (?Dosen $dosen): ?array {
            if (!$dosen || !$dosen->user) {
                return null;
            }

            return [
                'id' => $dosen->id,
                'nomor_induk' => $dosen->user->nomor_induk,
                'name' => $dosen->user->name,
                'email' => $dosen->user->email,
            ];
        };

        $mahasiswa = $item->mahasiswa;
        $mahasiswaUser = $mahasiswa?->user;

        return [
            'id' => $item->id,
            'status' => $item->status,
            'catatan' => $item->catatan,
            'submitted_at' => $item->submitted_at,
            'mahasiswa' => $mahasiswa
                ? [
                    'id' => $mahasiswa->id,
                    'nomor_induk' => $mahasiswaUser?->nomor_induk,
                    'name' => $mahasiswaUser?->name,
                    'email' => $mahasiswaUser?->email,
                ]
                : null,
            'data_pribadi' => [
                'alamat' => $item->alamat,
                'tempat_lahir' => $item->tempat_lahir,
                'tanggal_lahir' => $item->tanggal_lahir?->format('Y-m-d'),
                'email_widyatama' => $item->email_widyatama,
                'nomor_telepon' => $item->nomor_telepon,
                'ipk' => $item->ipk,
            ],
            'data_kp' => [
                'judul_kp' => $item->judul_kp,
                'jenis_kp' => $item->jenis_kp,
                'angkatan' => $item->angkatan,
            ],
            'perusahaan' => [
                'nama' => $item->nama_perusahaan,
                'bidang_usaha' => $item->bidang_usaha,
                'alamat' => $item->alamat_perusahaan,
                'kota' => $item->kota,
                'kontak' => $item->kontak_perusahaan,
                'pembimbing_lapangan' => $item->pembimbing_lapangan,
            ],
            'dosen_usulan' => [
                'dosen_1' => $formatDosen($item->dosenUsulan1),
                'dosen_2' => $formatDosen($item->dosenUsulan2),
            ],
            'dosen_pembimbing' => $formatDosen($item->pembimbing?->dosen),
        ];
    }
}
