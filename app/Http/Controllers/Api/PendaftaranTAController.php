<?php

namespace App\Http\Controllers\Api;

use App\Support\AturanBerkas;
use App\Http\Controllers\Controller;
use App\Http\Resources\PendaftaranTAResource;
use App\Models\Dosen;
use App\Models\HasilSidangTA;
use App\Models\PembimbingTA;
use App\Models\PendaftaranKP;
use App\Models\PendaftaranTA;
use App\Models\PengajuanSidangTA;
use App\Models\PenyelesaianTA;
use App\Models\PerpanjanganTA;
use App\Models\TemplateDokumen;
use Illuminate\Notifications\DatabaseNotification;
use App\Support\LampiranTA;
use App\Support\TaSettings;
use App\Rules\DosenAktif;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

/**
 * Alur pendaftaran TA:
 *
 *  DRAFT    -> mahasiswa mengisi data dan mengunggah lampiran satu per satu
 *  PENDING  -> mahasiswa menekan "kirim" (semua lampiran wajib sudah lengkap)
 *  APPROVED / REJECTED -> hasil verifikasi staff
 *  REJECTED -> mahasiswa memperbaiki data/lampiran, lalu kirim ulang
 *
 * Setelah APPROVED, staff menetapkan pembimbing utama dan co-pembimbing.
 */
class PendaftaranTAController extends Controller
{
    private const RELASI_LENGKAP = [
        'mahasiswa:id,user_id',
        'mahasiswa.user:id,name,nomor_induk,email',
        'dosenUsulan1:id,user_id',
        'dosenUsulan1.user:id,name,nomor_induk,email',
        'dosenUsulan2:id,user_id',
        'dosenUsulan2.user:id,name,nomor_induk,email',
        'pembimbing:id,pendaftaran_ta_id,dosen_id,peran',
        'pembimbing.dosen:id,user_id',
        'pembimbing.dosen.user:id,name,nomor_induk,email',
        'dokumen:id,pendaftaran_ta_id,jenis,nama_file,ukuran,mime_type,created_at',
    ];

    /*
     * =========================================================
     * MAHASISWA
     * =========================================================
     */

    /**
     * Daftar lampiran wajib untuk sebuah konsentrasi (untuk checklist di form).
     * Query: ?konsentrasi=reg_a|reg_b
     */
    public function lampiran(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'konsentrasi' => ['required', Rule::in(PendaftaranTA::KONSENTRASI)],
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Daftar lampiran berhasil diambil.',
            'data' => LampiranTA::daftar($validated['konsentrasi']),
        ]);
    }

    /**
     * Isian awal formulir TA, diambil dari pendaftaran KP terbaru milik mahasiswa
     * (data pribadi yang sama tidak perlu diketik ulang). Mahasiswa tetap bisa mengubahnya.
     */
    public function isianAwal(Request $request): JsonResponse
    {
        $mahasiswa = $request->user()->mahasiswa;

        if (!$mahasiswa) {
            return $this->mahasiswaNotFound();
        }

        $kp = PendaftaranKP::where('mahasiswa_id', $mahasiswa->id)
            ->latest('id')
            ->first();

        if (!$kp) {
            return response()->json([
                'success' => true,
                'message' => 'Belum ada data pendaftaran KP untuk mengisi formulir secara otomatis.',
                'data' => null,
            ]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Isian awal dari pendaftaran KP berhasil diambil.',
            'data' => [
                'sumber' => ['pendaftaran_kp_id' => $kp->id],
                'alamat' => $kp->alamat,
                'tempat_lahir' => $kp->tempat_lahir,
                'tanggal_lahir' => $kp->tanggal_lahir?->format('Y-m-d'),
                'email_widyatama' => $kp->email_widyatama,
                'nomor_telepon' => $kp->nomor_telepon,
                'ipk' => $kp->ipk,
            ],
        ]);
    }

    /**
     * Pendaftaran TA terbaru milik mahasiswa yang sedang login.
     */
    public function snapshotForMahasiswa(Request $request): JsonResponse
    {
        $user = $request->user();
        $mahasiswa = $user->mahasiswa;

        if (!$mahasiswa) {
            return $this->mahasiswaNotFound();
        }

        $pendaftaran = PendaftaranTA::query()
            ->select([
                'id',
                'mahasiswa_id',
                'jalur',
                'konsentrasi',
                'dosen_usulan_1_id',
                'dosen_usulan_2_id',
                'alamat',
                'tempat_lahir',
                'tanggal_lahir',
                'email_widyatama',
                'nomor_telepon',
                'ipk',
                'skor_toefl',
                'judul_ta',
                'status',
                'catatan',
                'submitted_at',
                'created_at',
            ])
            ->with(self::RELASI_LENGKAP)
            ->where('mahasiswa_id', $mahasiswa->id)
            ->latest('id')
            ->first();

        $extensions = [];
        $defense = null;
        $completion = [];
        $grade = null;

        if ($pendaftaran) {
            $extensions = PerpanjanganTA::query()
                ->select([
                    'id',
                    'pendaftaran_ta_id',
                    'alasan',
                    'durasi_bulan',
                    'status',
                    'catatan',
                    'submitted_at',
                    'created_at',
                ])
                ->with('dokumen:id,perpanjangan_ta_id,jenis,nama_file,ukuran,mime_type')
                ->where('pendaftaran_ta_id', $pendaftaran->id)
                ->latest('id')
                ->get()
                ->map(function (PerpanjanganTA $ext) {
                    $firstDoc = $ext->dokumen->first();
                    $files = $ext->dokumen
                        ->mapWithKeys(fn ($d) => [
                            $d->jenis => [
                                'name' => $d->nama_file,
                                'size' => $d->ukuran,
                                'type' => $d->mime_type,
                            ],
                        ])
                        ->all();

                    return [
                        'id' => (string) $ext->id,
                        'reason' => $ext->alasan,
                        'months' => $ext->durasi_bulan,
                        'file' => $firstDoc ? [
                            'name' => $firstDoc->nama_file,
                            'size' => $firstDoc->ukuran,
                            'type' => $firstDoc->mime_type,
                        ] : [
                            'name' => 'berkas-perpanjangan.pdf',
                            'size' => 0,
                        ],
                        'files' => $files,
                        'rawStatus' => $ext->status,
                        'status' => $ext->status === 'DRAFT' ? 'PENDING' : $ext->status,
                        'note' => $ext->catatan,
                        'submittedAt' => ($ext->submitted_at ?? $ext->created_at)?->toIso8601String(),
                    ];
                })
                ->values()
                ->all();

            $sidang = PengajuanSidangTA::query()
                ->select([
                    'id',
                    'pendaftaran_ta_id',
                    'alamat',
                    'tempat_lahir',
                    'tanggal_lahir',
                    'email_widyatama',
                    'nomor_telepon',
                    'ipk',
                    'skor_toefl',
                    'judul_ta',
                    'jurnal_berbayar',
                    'status',
                    'catatan',
                    'dosen_confirmed_at',
                    'submitted_at',
                    'created_at',
                ])
                ->with([
                    'dokumen:id,pengajuan_sidang_ta_id,jenis,nama_file,ukuran,mime_type',
                    'jadwal:id,pengajuan_sidang_ta_id,tanggal,waktu_mulai,waktu_selesai,ruang',
                    'jadwal.penguji:id,jadwal_sidang_ta_id,dosen_id,urutan',
                    'jadwal.penguji.dosen:id,user_id',
                    'jadwal.penguji.dosen.user:id,name,nomor_induk',
                    'hasilSidang:id,pengajuan_sidang_ta_id,keputusan,nilai_akhir,huruf,catatan,rekap,ditetapkan_oleh,finalized_at',
                    'hasilSidang.ketua:id,user_id',
                    'hasilSidang.ketua.user:id,name',
                ])
                ->where('pendaftaran_ta_id', $pendaftaran->id)
                ->latest('id')
                ->first();

            if ($sidang) {
                $examiners = $sidang->jadwal
                    ? $sidang->jadwal->penguji
                        ->sortBy('urutan')
                        ->map(fn ($p) => [
                            'id' => (string) ($p->dosen_id ?? ''),
                            'name' => $p->dosen?->user?->name ?? '-',
                            'nidn' => $p->dosen?->user?->nomor_induk ?? '-',
                        ])
                        ->values()
                        ->all()
                    : [];

                $defense = [
                    'id' => $sidang->id,
                    'rawStatus' => $sidang->status,
                    'jurnalBerbayar' => (bool) $sidang->jurnal_berbayar,
                    'data' => [
                        'address' => $sidang->alamat,
                        'birthPlace' => $sidang->tempat_lahir,
                        'birthDate' => $sidang->tanggal_lahir?->format('Y-m-d') ?? '',
                        'phone' => $sidang->nomor_telepon,
                        'email' => $sidang->email_widyatama,
                        'title' => $sidang->judul_ta,
                        'gpa' => (string) $sidang->ipk,
                        'toeflScore' => (string) $sidang->skor_toefl,
                    ],
                    'files' => $sidang->dokumen
                        ->mapWithKeys(fn ($d) => [
                            $d->jenis => [
                                'name' => $d->nama_file,
                                'size' => $d->ukuran,
                                'type' => $d->mime_type,
                            ],
                        ])
                        ->all(),
                    'status' => $sidang->status === 'DRAFT' ? 'PENDING' : $sidang->status,
                    'staffNote' => $sidang->catatan,
                    'submittedAt' => ($sidang->submitted_at ?? $sidang->created_at)?->toIso8601String(),
                    'examiners' => $examiners,
                    'schedule' => $sidang->jadwal ? [
                        'date' => $sidang->jadwal->tanggal->format('Y-m-d'),
                        'time' => substr((string) $sidang->jadwal->waktu_mulai, 0, 5),
                        'room' => $sidang->jadwal->ruang,
                    ] : null,
                ];

                $hasil = $sidang->hasilSidang;
                if ($hasil) {
                    $grade = [
                        'score' => (float) $hasil->nilai_akhir,
                        'gradeLetter' => $hasil->huruf,
                        'passed' => $hasil->keputusan !== 'tidak_lulus',
                        'decision' => $hasil->keputusan,
                        'decisionLabel' => HasilSidangTA::KEPUTUSAN[$hasil->keputusan] ?? $hasil->keputusan,
                        'approvalStatus' => 'FINAL',
                        'gradedBy' => $hasil->ketua?->user?->name ?? 'Ketua Sidang',
                        'gradedAt' => $hasil->finalized_at?->toIso8601String(),
                        'finalizedAt' => $hasil->finalized_at?->toIso8601String(),
                        'note' => $hasil->catatan,
                        'components' => collect($hasil->rekap ?? [])
                            ->map(fn ($b) => [
                                'label' => (string) ($b['label'] ?? '-'),
                                'assessorName' => (string) ($b['nama'] ?? '-'),
                                'weight' => (float) ($b['bobot'] ?? 0),
                                'score' => (float) ($b['nilai'] ?? 0),
                                'weightedScore' => (float) ($b['nilai_x_bobot'] ?? 0),
                            ])
                            ->values()
                            ->all(),
                    ];
                }
            }

            $completionRows = PenyelesaianTA::query()
                ->select([
                    'id',
                    'pendaftaran_ta_id',
                    'tahap',
                    'status',
                    'catatan',
                    'submitted_at',
                    'created_at',
                ])
                ->with('dokumen:id,documentable_type,documentable_id,jenis,nama_file,ukuran,mime_type')
                ->where('pendaftaran_ta_id', $pendaftaran->id)
                ->get()
                ->keyBy('tahap');

            $completion = PenyelesaianTAController::formatCompletion(
                $completionRows->get(1),
                $completionRows->get(2)
            );
        }

        $announcements = $user->notifications()
            ->select(['id', 'data', 'created_at'])
            ->latest()
            ->limit(10)
            ->get()
            ->filter(fn (DatabaseNotification $n) => (($n->data['modul'] ?? null) === 'ta'))
            ->map(fn (DatabaseNotification $n) => [
                'id' => (string) $n->id,
                'title' => (string) ($n->data['judul'] ?? 'Pengumuman TA'),
                'body' => (string) ($n->data['pesan'] ?? ''),
                'at' => $n->created_at?->toIso8601String() ?? '',
            ])
            ->values()
            ->all();

        $eligibility = $this->evaluateKpEligibility($mahasiswa->id);

        return response()->json([
            'success' => true,
            'message' => 'Snapshot TA mahasiswa berhasil diambil.',
            'data' => [
                'profile' => [
                    'npm' => $user->nomor_induk ?? '',
                    'name' => $user->name ?? 'Mahasiswa',
                ],
                'kp_completed' => $eligibility['kp_completed'],
                'can_register_ta' => $eligibility['can_register_ta'],
                'registration' => $pendaftaran
                    ? (new PendaftaranTAResource($pendaftaran))->resolve($request)
                    : null,
                'extensions' => $extensions,
                'defense' => $defense,
                'completion' => $completion,
                'grade' => $grade,
                'announcements' => $announcements,
            ],
        ]);
    }

    /**
     * Evaluasi kelayakan pendaftaran TA berdasarkan penyelesaian / penilaian KP di DB.
     *
     * @return array{kp_completed: bool, can_register_ta: bool}
     */
    private function evaluateKpEligibility(int $mahasiswaId): array
    {
        $hasCompletedPenyelesaian = PendaftaranKP::query()
            ->where('mahasiswa_id', $mahasiswaId)
            ->whereIn('status', ['APPROVED', 'COMPLETED'])
            ->whereHas('penyelesaian', function ($q) {
                $q->where('tahap', 2)
                    ->whereIn('status', ['APPROVED', 'COMPLETED', 'SELESAI']);
            })
            ->exists();

        $hasFinalPenilaian = PendaftaranKP::query()
            ->where('mahasiswa_id', $mahasiswaId)
            ->whereIn('status', ['APPROVED', 'COMPLETED'])
            ->whereHas('penilaian', function ($q) {
                $q->whereNotNull('nilai_akhir')
                    ->where(function ($sub) {
                        $sub->where('status', 'FINAL')
                            ->orWhere('form_nilai_status', 'TERKIRIM_STAF');
                    });
            })
            ->exists();

        $kpCompleted = $hasCompletedPenyelesaian || $hasFinalPenilaian;
        $settings = TaSettings::getSettings();
        $allowWithoutKp = (bool) ($settings['izinkanTaTanpaKpSelesai'] ?? false);

        return [
            'kp_completed' => $kpCompleted,
            'can_register_ta' => $kpCompleted || $allowWithoutKp,
        ];
    }

    public function show(Request $request): JsonResponse
    {
        $mahasiswa = $request->user()->mahasiswa;

        if (!$mahasiswa) {
            return $this->mahasiswaNotFound();
        }

        $pendaftaran = PendaftaranTA::with(self::RELASI_LENGKAP)
            ->where('mahasiswa_id', $mahasiswa->id)
            ->latest('id')
            ->first();

        return response()->json([
            'success' => true,
            'message' => $pendaftaran
                ? 'Data pendaftaran TA berhasil diambil.'
                : 'Belum ada pendaftaran TA.',
            'data' => $pendaftaran ? $this->single($request, $pendaftaran) : null,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $mahasiswa = $request->user()->mahasiswa;

        if (!$mahasiswa) {
            return $this->mahasiswaNotFound();
        }

        $sudahAda = PendaftaranTA::where('mahasiswa_id', $mahasiswa->id)
            ->whereIn('status', ['DRAFT', 'PENDING', 'APPROVED'])
            ->exists();

        if ($sudahAda) {
            return response()->json([
                'success' => false,
                'message' => 'Kamu sudah memiliki pendaftaran TA yang sedang diisi, diproses, atau sudah disetujui.',
            ], 409);
        }

        $eligibility = $this->evaluateKpEligibility($mahasiswa->id);
        if (!$eligibility['can_register_ta']) {
            return response()->json([
                'success' => false,
                'message' => 'Pendaftaran TA belum dibuka sebelum Kerja Praktek (KP) selesai.',
            ], 403);
        }

        $validated = $this->validateForm($request);

        $pendaftaran = PendaftaranTA::create($validated + [
            'mahasiswa_id' => $mahasiswa->id,
            'status' => 'DRAFT',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Pendaftaran TA berhasil dibuat. Lengkapi lampiran lalu kirim.',
            'data' => $this->single($request, $pendaftaran),
        ], 201);
    }

    /**
     * Mengubah data pendaftaran. Hanya boleh saat DRAFT atau REJECTED.
     * Jika konsentrasi berubah, lampiran yang tidak lagi berlaku dihapus.
     */
    public function update(Request $request, PendaftaranTA $pendaftaran): JsonResponse
    {
        if ($denied = $this->denyUnlessEditableOwner($request, $pendaftaran)) {
            return $denied;
        }

        $pendaftaran->update($this->validateForm($request));

        $boleh = LampiranTA::jenisUntuk($pendaftaran->konsentrasi);

        foreach ($pendaftaran->dokumen()->whereNotIn('jenis', $boleh)->get() as $dokumen) {
            Storage::disk('local')->delete($dokumen->path);
            $dokumen->delete();
        }

        return response()->json([
            'success' => true,
            'message' => 'Pendaftaran TA berhasil diperbarui.',
            'data' => $this->single($request, $pendaftaran),
        ]);
    }

    /**
     * Membatalkan pendaftaran. Hanya boleh selama masih DRAFT.
     */
    public function destroy(Request $request, PendaftaranTA $pendaftaran): JsonResponse
    {
        $mahasiswa = $request->user()->mahasiswa;

        if (!$mahasiswa) {
            return $this->mahasiswaNotFound();
        }

        if (!$this->ownedBy($pendaftaran, $mahasiswa->id)) {
            return $this->forbidden();
        }

        if ($pendaftaran->status !== 'DRAFT') {
            return response()->json([
                'success' => false,
                'message' => 'Hanya pendaftaran yang masih berstatus DRAFT yang dapat dibatalkan.',
            ], 409);
        }

        foreach ($pendaftaran->dokumen as $dokumen) {
            Storage::disk('local')->delete($dokumen->path);
            $dokumen->delete();
        }

        $pendaftaran->delete();

        return response()->json([
            'success' => true,
            'message' => 'Pendaftaran TA berhasil dibatalkan.',
        ]);
    }

    /**
     * Unggah (atau ganti) satu lampiran. Hanya jenis yang berlaku untuk
     * konsentrasi pendaftaran ini yang diterima.
     */
    public function uploadDokumen(Request $request, PendaftaranTA $pendaftaran): JsonResponse
    {
        if ($denied = $this->denyUnlessEditableOwner($request, $pendaftaran)) {
            return $denied;
        }

        $request->validate([
            'jenis' => [
                'required',
                Rule::in(LampiranTA::jenisUntuk($pendaftaran->konsentrasi)),
            ],
            'file' => AturanBerkas::pdf(5120),
        ]);

        $jenis = $request->input('jenis');
        $file = $request->file('file');

        $lama = $pendaftaran->dokumen()->where('jenis', $jenis)->get();

        $path = $file->store(
            'dokumen-kp/ta/pendaftaran/' . $pendaftaran->id,
            'local'
        );

        $dokumen = $pendaftaran->dokumen()->create([
            'jenis' => $jenis,
            'nama_file' => $file->getClientOriginalName(),
            'path' => $path,
            'ukuran' => $file->getSize(),
            'mime_type' => $file->getMimeType(),
        ]);

        foreach ($lama as $item) {
            Storage::disk('local')->delete($item->path);
            $item->delete();
        }

        return response()->json([
            'success' => true,
            'message' => 'Lampiran berhasil diunggah.',
            'data' => [
                'dokumen' => [
                    'id' => $dokumen->id,
                    'jenis' => $dokumen->jenis,
                    'nama_file' => $dokumen->nama_file,
                    'ukuran' => $dokumen->ukuran,
                    'mime_type' => $dokumen->mime_type,
                ],
                'lampiran' => LampiranTA::checklist(
                    $pendaftaran->konsentrasi,
                    $pendaftaran->dokumen()->pluck('jenis')->all()
                ),
            ],
        ], 201);
    }

    /**
     * Kirim pendaftaran untuk diverifikasi staff (DRAFT/REJECTED -> PENDING).
     */
    public function submit(Request $request, PendaftaranTA $pendaftaran): JsonResponse
    {
        if ($denied = $this->denyUnlessEditableOwner($request, $pendaftaran)) {
            return $denied;
        }

        $kurang = LampiranTA::kurang(
            $pendaftaran->konsentrasi,
            $pendaftaran->dokumen()->pluck('jenis')->all()
        );

        if ($kurang !== []) {
            return response()->json([
                'success' => false,
                'message' => 'Lampiran wajib belum lengkap.',
                'data' => ['lampiran_kurang' => $kurang],
            ], 422);
        }

        $pendaftaran->update([
            'status' => 'PENDING',
            'catatan' => null,
            'submitted_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Pendaftaran TA berhasil dikirim. Menunggu verifikasi staff.',
            'data' => $this->single($request, $pendaftaran),
        ]);
    }

    /*
     * =========================================================
     * DOSEN PEMBIMBING (utama maupun co)
     * =========================================================
     */

    public function indexForDosen(Request $request): JsonResponse
    {
        $dosen = $request->user()->dosen;

        if (!$dosen) {
            return $this->dosenNotFound();
        }

        $items = PendaftaranTA::with(self::RELASI_LENGKAP)
            ->whereHas('pembimbing', function ($query) use ($dosen) {
                $query->where('dosen_id', $dosen->id);
            })
            ->latest('id')
            ->get();

        $data = $items->map(function (PendaftaranTA $item) use ($request, $dosen) {
            $row = (new PendaftaranTAResource($item))->resolve($request);
            $row['peran_saya'] = $item->pembimbing
                ->firstWhere('dosen_id', $dosen->id)?->peran;

            return $row;
        })->values()->all();

        return response()->json([
            'success' => true,
            'message' => 'Data mahasiswa bimbingan TA berhasil diambil.',
            'data' => $data,
        ]);
    }

    public function showForDosen(Request $request, PendaftaranTA $pendaftaran): JsonResponse
    {
        $dosen = $request->user()->dosen;

        if (!$dosen) {
            return $this->dosenNotFound();
        }

        $pembimbing = $pendaftaran->pembimbing()
            ->where('dosen_id', $dosen->id)
            ->first();

        if (!$pembimbing) {
            return response()->json([
                'success' => false,
                'message' => 'Kamu tidak memiliki akses ke pendaftaran TA ini.',
            ], 403);
        }

        $pendaftaran->load(self::RELASI_LENGKAP);

        $row = (new PendaftaranTAResource($pendaftaran))->resolve($request);
        $row['peran_saya'] = $pembimbing->peran;

        return response()->json([
            'success' => true,
            'message' => 'Data pendaftaran TA berhasil diambil.',
            'data' => $row,
        ]);
    }

    /**
     * Ringkasan dashboard TA untuk role dosen (pembimbing & penguji).
     */
    public function snapshotForDosen(Request $request): JsonResponse
    {
        $user = $request->user();

        if (!$user->is_active) {
            return response()->json([
                'success' => false,
                'message' => 'Akun kamu sedang tidak aktif.',
            ], 403);
        }

        $dosen = $user->dosen;

        if (!$dosen) {
            return $this->dosenNotFound();
        }

        $mapDosen = static fn (?Dosen $d): ?array => $d ? [
            'id' => (string) $d->id,
            'name' => (string) ($d->user?->name ?? '-'),
            'nidn' => (string) ($d->user?->nomor_induk ?? '-'),
        ] : null;

        $toGradeLetter = static function (float $score): string {
            if ($score >= 85) {
                return 'A';
            }
            if ($score >= 80) {
                return 'A-';
            }
            if ($score >= 75) {
                return 'B+';
            }
            if ($score >= 70) {
                return 'B';
            }
            if ($score >= 60) {
                return 'C+';
            }
            if ($score >= 55) {
                return 'C';
            }
            return '-';
        };

        $scoreKeyMap = [
            'pendahuluan_rumusan' => 'rumusanMasalah',
            'pendahuluan_tujuan' => 'tujuanPenelitian',
            'pendahuluan_kontribusi' => 'kontribusiPenelitian',
            'kajian_relevansi' => 'relevansiTopik',
            'kajian_kemutakhiran' => 'kemutakhiranPustaka',
            'kajian_pengacuan' => 'pengacuanPustaka',
            'metode_kesesuaian' => 'kesesuaianMetode',
            'metode_rancangan' => 'ketepatanRancangan',
            'metode_instrumen' => 'ketepatanInstrumen',
            'metode_analisis' => 'ketajamanAnalisis',
            'hasil_manfaat' => 'manfaatPenelitian',
            'hasil_kesesuaian' => 'kesesuaianTujuan',
            'hasil_kedalaman' => 'kedalamanPembahasan',
            'hasil_keaslian' => 'keaslianTulisan',
            'sikap_wawasan' => 'wawasanBidangIlmu',
            'sikap_presentasi' => 'kemampuanPresentasi',
            'sikap_ketepatan' => 'ketepatanJawaban',
            'sikap_kelancaran' => 'kelancaranJawaban',
        ];

        $decisionMap = [
            'lulus_tanpa_revisi' => 'LULUS_TANPA_REVISI',
            'lulus_dengan_revisi' => 'LULUS_DENGAN_REVISI',
            'tidak_lulus' => 'TIDAK_LULUS',
        ];

        $mapBapEntry = static function ($penilaian, ?HasilSidangTA $hasil) use ($toGradeLetter, $scoreKeyMap, $decisionMap): ?array {
            if (!$penilaian || $penilaian->status !== 'SUBMITTED') {
                return null;
            }
            $rawScores = is_array($penilaian->nilai_komponen) ? $penilaian->nilai_komponen : [];
            $mappedScores = [];
            foreach ($scoreKeyMap as $beKey => $feKey) {
                $mappedScores[$feKey] = (int) ($rawScores[$beKey] ?? $rawScores[$feKey] ?? 0);
            }
            $score = round((float) ($penilaian->nilai_total ?? 0), 2);
            $rawDecision = strtolower((string) ($hasil?->keputusan ?? 'lulus_dengan_revisi'));
            return [
                'scores' => $mappedScores,
                'finalScore' => $score,
                'grade' => $toGradeLetter($score),
                'decision' => $decisionMap[$rawDecision] ?? 'LULUS_DENGAN_REVISI',
                'notes' => $hasil?->catatan,
                'revisionDeadline' => $hasil?->batas_revisi?->format('Y-m-d'),
                'submittedAt' => $penilaian->submitted_at?->toIso8601String()
                    ?? $penilaian->updated_at?->toIso8601String()
                    ?? now()->toIso8601String(),
            ];
        };

        $buildRoleBap = static function (?PengajuanSidangTA $sidang, ?Dosen $utama, array $examiners) use ($mapBapEntry): array {
            $penilaian = $sidang?->penilaianSidang ?? collect();
            $hasil = $sidang?->hasilSidang;
            $pengujiList = $sidang?->jadwal?->penguji?->sortBy('urutan')->values() ?? collect();

            $p1DosenId = $pengujiList->get(0)?->dosen_id;
            $p2DosenId = $pengujiList->get(1)?->dosen_id;
            $utamaDosenId = $utama?->id;

            $p1Rec = $p1DosenId ? $penilaian->firstWhere('dosen_id', $p1DosenId) : null;
            $p2Rec = $p2DosenId ? $penilaian->firstWhere('dosen_id', $p2DosenId) : null;
            $pemRec = $utamaDosenId ? $penilaian->firstWhere('dosen_id', $utamaDosenId) : null;

            $p1Bap = $mapBapEntry($p1Rec, $hasil);
            $p2Bap = $mapBapEntry($p2Rec, $hasil);
            $pemBap = $mapBapEntry($pemRec, $hasil);

            $p1Filled = $p1Bap !== null;
            $p2Required = count($examiners) >= 2;
            $p2Filled = $p2Bap !== null;

            return [
                'penguji1' => [
                    'filled' => $p1Filled,
                    'lecturerName' => $examiners[0]['name'] ?? null,
                    'bap' => $p1Bap,
                ],
                'penguji2' => [
                    'filled' => $p2Filled,
                    'required' => $p2Required,
                    'lecturerName' => $examiners[1]['name'] ?? null,
                    'bap' => $p2Bap,
                ],
                'pembimbing' => [
                    'filled' => $pemBap !== null,
                    'unlocked' => $p1Filled && (!$p2Required || $p2Filled),
                    'lecturerName' => $utama?->user?->name,
                    'bap' => $pemBap,
                ],
            ];
        };

        $adviseeRows = PendaftaranTA::query()
            ->select([
                'id',
                'mahasiswa_id',
                'jalur',
                'konsentrasi',
                'email_widyatama',
                'nomor_telepon',
                'judul_ta',
                'status',
            ])
            ->whereHas('pembimbing', fn ($q) => $q->where('dosen_id', $dosen->id))
            ->with([
                'mahasiswa:id,user_id',
                'mahasiswa.user:id,name,nomor_induk,email',
                'pembimbing:id,pendaftaran_ta_id,dosen_id,peran',
                'pembimbing.dosen:id,user_id',
                'pembimbing.dosen.user:id,name,nomor_induk',
                'perpanjangan' => fn ($q) => $q
                    ->select(['id', 'pendaftaran_ta_id', 'status'])
                    ->where('status', '!=', 'DRAFT')
                    ->latest('id'),
                'pengajuanSidang' => fn ($q) => $q
                    ->select(['id', 'pendaftaran_ta_id', 'judul_ta', 'status', 'dosen_confirmed_at'])
                    ->where('status', '!=', 'DRAFT')
                    ->latest('id'),
                'pengajuanSidang.jadwal:id,pengajuan_sidang_ta_id,tanggal,waktu_mulai,waktu_selesai,ruang',
                'pengajuanSidang.jadwal.penguji:id,jadwal_sidang_ta_id,dosen_id,urutan',
                'pengajuanSidang.jadwal.penguji.dosen:id,user_id',
                'pengajuanSidang.jadwal.penguji.dosen.user:id,name,nomor_induk',
                'pengajuanSidang.penilaianSidang:id,pengajuan_sidang_ta_id,dosen_id,peran,nilai_komponen,nilai_total,status,submitted_at,updated_at',
                'pengajuanSidang.hasilSidang:id,pengajuan_sidang_ta_id,keputusan,nilai_akhir,huruf,batas_revisi,catatan',
                'pengajuanSidang.revisi:id,pengajuan_sidang_ta_id,status',
                'penyelesaian:id,pendaftaran_ta_id,tahap,status',
            ])
            ->latest('id')
            ->get();

        $advisees = $adviseeRows->map(function (PendaftaranTA $p) use ($dosen, $mapDosen, $buildRoleBap): array {
            $mhsUser = $p->mahasiswa?->user;
            $utama = $p->pembimbing->firstWhere('peran', 'utama')?->dosen;
            $myPeran = $p->pembimbing->firstWhere('dosen_id', $dosen->id)?->peran ?? 'utama';
            $ext = $p->perpanjangan->first();
            $sidang = $p->pengajuanSidang->first();
            $c1 = $p->penyelesaian->firstWhere('tahap', 1);
            $c2 = $p->penyelesaian->firstWhere('tahap', 2);

            $examiners = $sidang?->jadwal
                ? ($sidang->jadwal->penguji ?? collect())
                    ->sortBy('urutan')
                    ->map(fn ($item) => $mapDosen($item->dosen))
                    ->filter()
                    ->values()
                    ->all()
                : [];

            $roleBap = $buildRoleBap($sidang, $utama, $examiners);

            $stage = 'PENDAFTARAN';
            if (in_array($c2?->status, ['APPROVED', 'COMPLETED'], true)) {
                $stage = 'SELESAI';
            } elseif (
                $sidang?->revisi ||
                in_array($c1?->status, ['PENDING', 'APPROVED', 'COMPLETED'], true) ||
                $sidang?->hasilSidang ||
                $roleBap['pembimbing']['filled']
            ) {
                $stage = 'REVISI';
            } elseif ($sidang?->jadwal || in_array($sidang?->status, ['PENDING', 'APPROVED'], true)) {
                $stage = 'SIDANG';
            } elseif ($utama || $p->status === 'APPROVED') {
                $stage = 'BIMBINGAN';
            }

            $defenseStatus = match ($sidang?->status) {
                'PENDING', 'APPROVED', 'REJECTED' => $sidang->status,
                'COMPLETED' => 'APPROVED',
                default => null,
            };

            return [
                'pendaftaranId' => (string) $p->id,
                'nim' => (string) ($mhsUser?->nomor_induk ?? ''),
                'name' => (string) ($mhsUser?->name ?? '-'),
                'email' => (string) ($p->email_widyatama ?: ($mhsUser?->email ?? '-')),
                'phone' => (string) ($p->nomor_telepon ?? '-'),
                'track' => $p->jalur === 'jurnal' ? 'JURNAL' : 'SKRIPSI',
                'regular' => $p->konsentrasi === 'reg_b' ? 'B' : 'A',
                'title' => (string) ($sidang?->judul_ta ?: ($p->judul_ta ?? '-')),
                'mySupervisorRole' => $myPeran,
                'stage' => $stage,
                'defenseId' => $sidang ? (string) $sidang->id : null,
                'defenseStatus' => $defenseStatus,
                'defenseNeedsConfirmation' => (bool) (
                    $sidang
                    && $sidang->status === 'PENDING'
                    && $sidang->dosen_confirmed_at === null
                    && $myPeran === 'utama'
                ),
                'extStatus' => $ext?->status ?? 'NONE',
                'revisiStatus' => $sidang?->revisi?->status,
                'completionStatus' => $c2?->status ?? $c1?->status ?? 'NONE',
                'schedule' => $sidang?->jadwal ? [
                    'date' => $sidang->jadwal->tanggal->format('Y-m-d'),
                    'time' => substr((string) $sidang->jadwal->waktu_mulai, 0, 5),
                    'room' => (string) $sidang->jadwal->ruang,
                ] : null,
                'examiners' => $examiners,
                'roleBap' => $roleBap,
            ];
        })->values()->all();

        $examineeSidangs = PengajuanSidangTA::query()
            ->select(['id', 'pendaftaran_ta_id', 'judul_ta', 'ipk', 'alamat', 'tempat_lahir', 'tanggal_lahir'])
            ->whereHas('jadwal')
            ->where(function ($q) use ($dosen) {
                $q->whereHas('pendaftaranTA.pembimbing', fn ($p) => $p->where('dosen_id', $dosen->id))
                    ->orWhereHas('jadwal.penguji', fn ($p) => $p->where('dosen_id', $dosen->id));
            })
            ->with([
                'pendaftaranTA:id,mahasiswa_id,jalur,judul_ta,ipk,alamat,tempat_lahir,tanggal_lahir',
                'pendaftaranTA.mahasiswa:id,user_id',
                'pendaftaranTA.mahasiswa.user:id,name,nomor_induk',
                'pendaftaranTA.pembimbing:id,pendaftaran_ta_id,dosen_id,peran',
                'pendaftaranTA.pembimbing.dosen:id,user_id',
                'pendaftaranTA.pembimbing.dosen.user:id,name,nomor_induk',
                'jadwal:id,pengajuan_sidang_ta_id,tanggal,waktu_mulai,waktu_selesai,ruang',
                'jadwal.penguji:id,jadwal_sidang_ta_id,dosen_id,urutan',
                'jadwal.penguji.dosen:id,user_id',
                'jadwal.penguji.dosen.user:id,name,nomor_induk',
                'penilaianSidang:id,pengajuan_sidang_ta_id,dosen_id,peran,nilai_komponen,nilai_total,status,submitted_at,updated_at',
                'hasilSidang:id,pengajuan_sidang_ta_id,keputusan,nilai_akhir,huruf,batas_revisi,catatan',
                'revisi:id,pengajuan_sidang_ta_id,status',
            ])
            ->latest('id')
            ->get();

        $examinees = $examineeSidangs->map(function (PengajuanSidangTA $sidang) use ($dosen, $mapDosen, $buildRoleBap, $mapBapEntry): array {
            $ta = $sidang->pendaftaranTA;
            $mhsUser = $ta?->mahasiswa?->user;
            $utama = $ta?->pembimbing->firstWhere('peran', 'utama')?->dosen;
            $co = $ta?->pembimbing->firstWhere('peran', 'co')?->dosen;
            $pengujiList = ($sidang->jadwal?->penguji ?? collect())->sortBy('urutan')->values();
            $examiners = $pengujiList
                ->map(fn ($item) => $mapDosen($item->dosen))
                ->filter()
                ->values()
                ->all();

            $myRole = 'PEMBIMBING';
            foreach ($pengujiList as $idx => $item) {
                if ((int) $item->dosen_id === (int) $dosen->id) {
                    $myRole = match ($idx) {
                        0 => 'PENGUJI_1',
                        1 => 'PENGUJI_2',
                        default => 'PENGUJI_3',
                    };
                    break;
                }
            }

            $roleBap = $buildRoleBap($sidang, $utama, $examiners);
            $myPenilaian = $sidang->penilaianSidang->firstWhere('dosen_id', $dosen->id);
            $myBap = $mapBapEntry($myPenilaian, $sidang->hasilSidang);

            $tempat = $sidang->tempat_lahir ?: $ta?->tempat_lahir;
            $tglLahir = $sidang->tanggal_lahir?->format('d-m-Y') ?: $ta?->tanggal_lahir?->format('d-m-Y');
            $ttl = ($tempat || $tglLahir) ? trim(($tempat ?? '') . ($tempat && $tglLahir ? ', ' : '') . ($tglLahir ?? '')) : null;

            $romans = [1 => 'I', 2 => 'II', 3 => 'III', 4 => 'IV', 5 => 'V', 6 => 'VI', 7 => 'VII', 8 => 'VIII', 9 => 'IX', 10 => 'X', 11 => 'XI', 12 => 'XII'];
            $nimStr = (string) ($mhsUser?->nomor_induk ?? '');
            $seq = str_pad(substr($nimStr, -3), 3, '0', STR_PAD_LEFT);
            $dt = $sidang->jadwal->tanggal;
            $nomorSurat = $seq . '/ST-TA/IF-FT/' . ($romans[(int) $dt->format('n')] ?? 'XII') . '/' . $dt->format('Y');

            return [
                'pengajuanSidangId' => (string) $sidang->id,
                'jadwalId' => (string) $sidang->jadwal->id,
                'nim' => $nimStr,
                'name' => (string) ($mhsUser?->name ?? '-'),
                'title' => (string) ($sidang->judul_ta ?: ($ta?->judul_ta ?? '-')),
                'track' => $ta?->jalur === 'jurnal' ? 'JURNAL' : 'SKRIPSI',
                'supervisor' => $mapDosen($utama) ?? [
                    'id' => (string) $dosen->id,
                    'name' => (string) ($dosen->user?->name ?? '-'),
                    'nidn' => (string) ($dosen->user?->nomor_induk ?? '-'),
                ],
                'coSupervisor' => $mapDosen($co),
                'examiners' => $examiners,
                'myRole' => $myRole,
                'schedule' => [
                    'date' => $dt->format('Y-m-d'),
                    'time' => substr((string) $sidang->jadwal->waktu_mulai, 0, 5),
                    'endTime' => substr((string) $sidang->jadwal->waktu_selesai, 0, 5),
                    'room' => (string) $sidang->jadwal->ruang,
                ],
                'bapStatus' => $myBap !== null ? 'FILLED' : 'NOT_FILLED',
                'bap' => $myBap,
                'roleBap' => $roleBap,
                'revisiStatus' => $sidang->revisi?->status,
                'suratTugas' => [
                    'nomorSurat' => $nomorSurat,
                    'digitalSigned' => true,
                    'prodiSignerName' => 'Ketua Program Studi Teknik Informatika',
                    'issuedAt' => $dt->format('Y-m-d'),
                ],
                'ttl' => $ttl,
                'address' => $sidang->alamat ?: $ta?->alamat,
                'ipk' => (string) ($sidang->ipk ?: ($ta?->ipk ?? '')),
            ];
        })->values()->all();

        $taSettings = TaSettings::getSettings();
        $announcements = TaSettings::getAnnouncements();
        if ($announcements === []) {
            $announcements = $user->notifications()
                ->select(['id', 'data', 'created_at'])
                ->latest()
                ->limit(10)
                ->get()
                ->filter(fn (DatabaseNotification $n) => (($n->data['modul'] ?? null) === 'ta'))
                ->map(fn (DatabaseNotification $n) => [
                    'id' => (string) $n->id,
                    'title' => (string) ($n->data['judul'] ?? 'Pengumuman TA'),
                    'body' => (string) ($n->data['pesan'] ?? ''),
                    'at' => $n->created_at?->toIso8601String() ?? '',
                ])
                ->values()
                ->all();
        }

        $stats = [
            'totalAdvisees' => count($advisees),
            'inGuidance' => count(array_filter($advisees, fn ($a) => $a['stage'] === 'BIMBINGAN')),
            'pendingDefense' => count(array_filter($advisees, fn ($a) => $a['stage'] === 'SIDANG')),
            'inRevision' => count(array_filter($advisees, fn ($a) => $a['stage'] === 'REVISI')),
            'completed' => count(array_filter($advisees, fn ($a) => $a['stage'] === 'SELESAI')),
            'totalExaminees' => count($examinees),
            'pendingBAP' => count(array_filter($examinees, fn ($e) => $e['bapStatus'] === 'NOT_FILLED')),
            'pendingDefenseApprovals' => count(array_filter($advisees, fn ($a) => !empty($a['defenseNeedsConfirmation']))),
        ];

        $roles = $user->roles->pluck('name')->all();

        return response()->json([
            'success' => true,
            'message' => 'Snapshot TA dosen berhasil diambil.',
            'data' => [
                'dosen' => [
                    'id' => (string) $dosen->id,
                    'name' => (string) ($user->name ?? '-'),
                    'email' => (string) ($user->email ?? ''),
                    'nidn' => (string) ($user->nomor_induk ?? '-'),
                    'isPembimbing' => count($advisees) > 0,
                    'isPenguji' => in_array('dosen', $roles, true) || count($examinees) > 0,
                ],
                'advisees' => $advisees,
                'examinees' => $examinees,
                'stats' => $stats,
                'announcements' => $announcements,
                'documentSettings' => [
                    'tanggalMulaiBimbingan' => $taSettings['tanggalMulaiBimbingan'],
                    'tanggalSelesaiBimbingan' => $taSettings['tanggalSelesaiBimbingan'],
                    'tanggalMulaiPenyelesaian' => $taSettings['tanggalMulaiPenyelesaian'],
                    'tanggalSelesaiPenyelesaian' => $taSettings['tanggalSelesaiPenyelesaian'],
                    'batasWaktuBimbingan' => $taSettings['batasWaktuBimbingan'],
                    'batasWaktuPenyelesaian' => $taSettings['batasWaktuPenyelesaian'],
                ],
            ],
        ]);
    }

    /*
     * =========================================================
     * STAFF / SEKPRODI / KAPRODI
     * =========================================================
     */

    /**
     * Daftar pendaftaran yang sudah dikirim (DRAFT tidak ditampilkan).
     * Query opsional: ?status=PENDING|APPROVED|REJECTED
     */
    public function snapshotForStaff(Request $request): JsonResponse
    {
        $user = $request->user();

        $pendaftarans = PendaftaranTA::query()
            ->select([
                'id',
                'mahasiswa_id',
                'jalur',
                'konsentrasi',
                'dosen_usulan_1_id',
                'dosen_usulan_2_id',
                'alamat',
                'tempat_lahir',
                'tanggal_lahir',
                'email_widyatama',
                'nomor_telepon',
                'ipk',
                'skor_toefl',
                'judul_ta',
                'status',
                'catatan',
                'submitted_at',
                'created_at',
            ])
            ->with([
                'mahasiswa:id,user_id',
                'mahasiswa.user:id,name,nomor_induk,email',
                'dosenUsulan1:id,user_id',
                'dosenUsulan1.user:id,name,nomor_induk',
                'dosenUsulan2:id,user_id',
                'dosenUsulan2.user:id,name,nomor_induk',
                'pembimbing:id,pendaftaran_ta_id,dosen_id,peran',
                'pembimbing.dosen:id,user_id',
                'pembimbing.dosen.user:id,name,nomor_induk',
                'dokumen:id,documentable_type,documentable_id,jenis,nama_file,ukuran',
                'perpanjangan' => fn ($q) => $q->select([
                    'id',
                    'pendaftaran_ta_id',
                    'alasan',
                    'durasi_bulan',
                    'status',
                    'catatan',
                    'submitted_at',
                    'created_at',
                ])->where('status', '!=', 'DRAFT')->latest('id'),
                'perpanjangan.dokumen:id,documentable_type,documentable_id,jenis,nama_file,ukuran',
                'pengajuanSidang' => fn ($q) => $q->select([
                    'id',
                    'pendaftaran_ta_id',
                    'alamat',
                    'tempat_lahir',
                    'tanggal_lahir',
                    'email_widyatama',
                    'nomor_telepon',
                    'ipk',
                    'skor_toefl',
                    'judul_ta',
                    'status',
                    'catatan',
                    'dosen_confirmed_at',
                    'submitted_at',
                    'created_at',
                ])->where('status', '!=', 'DRAFT')->latest('id'),
                'pengajuanSidang.dokumen:id,documentable_type,documentable_id,jenis,nama_file,ukuran',
                'pengajuanSidang.jadwal:id,pengajuan_sidang_ta_id,tanggal,waktu_mulai,waktu_selesai,ruang',
                'pengajuanSidang.jadwal.penguji:id,jadwal_sidang_ta_id,dosen_id,urutan',
                'pengajuanSidang.jadwal.penguji.dosen:id,user_id',
                'pengajuanSidang.jadwal.penguji.dosen.user:id,name,nomor_induk',
                'pengajuanSidang.hasilSidang:id,pengajuan_sidang_ta_id,keputusan,nilai_akhir,huruf,catatan,rekap,ditetapkan_oleh,finalized_at',
                'pengajuanSidang.hasilSidang.ketua:id,user_id',
                'pengajuanSidang.hasilSidang.ketua.user:id,name',
                'penyelesaian' => fn ($q) => $q->select([
                    'id',
                    'pendaftaran_ta_id',
                    'tahap',
                    'status',
                    'catatan',
                    'submitted_at',
                    'created_at',
                ]),
                'penyelesaian.dokumen:id,documentable_type,documentable_id,jenis,nama_file,ukuran',
            ])
            ->where('status', '!=', 'DRAFT')
            ->latest('id')
            ->get();

        $mapFiles = static fn ($docs) => collect($docs)
            ->mapWithKeys(fn ($d) => [
                $d->jenis => [
                    'docId' => (string) $d->id,
                    'name' => $d->nama_file,
                    'size' => (int) ($d->ukuran ?? 0),
                ],
            ])
            ->all();

        $mapDosen = static fn ($d) => $d ? [
            'id' => (string) $d->id,
            'name' => $d->user?->name ?? '-',
            'nidn' => $d->user?->nomor_induk ?? '-',
        ] : null;

        $stats = [
            'pendingRegistration' => 0,
            'pendingDefense' => 0,
            'pendingExtension' => 0,
            'pendingCompletion' => 0,
            'completedTA' => 0,
        ];

        $students = $pendaftarans->map(function (PendaftaranTA $p) use ($mapFiles, $mapDosen, &$stats) {
            $mhsUser = $p->mahasiswa?->user;
            $pembimbing = $p->pembimbing ?? collect();
            $utama = $pembimbing->firstWhere('peran', 'utama')?->dosen;
            $co = $pembimbing->firstWhere('peran', 'co')?->dosen;
            $ext = ($p->perpanjangan ?? collect())->first();
            $sidang = ($p->pengajuanSidang ?? collect())->first();
            $penyelesaian = $p->penyelesaian ?? collect();
            $c1 = $penyelesaian->firstWhere('tahap', 1);
            $c2 = $penyelesaian->firstWhere('tahap', 2);

            if ($p->status === 'PENDING') {
                $stats['pendingRegistration']++;
            }
            if ($ext?->status === 'PENDING') {
                $stats['pendingExtension']++;
            }
            if ($sidang?->status === 'PENDING') {
                $stats['pendingDefense']++;
            }
            if ($c1?->status === 'PENDING' || $c2?->status === 'PENDING') {
                $stats['pendingCompletion']++;
            }
            if (in_array($c2?->status, ['APPROVED', 'COMPLETED'], true)) {
                $stats['completedTA']++;
            }

            $hasil = $sidang?->hasilSidang;
            $examiners = $sidang?->jadwal
                ? ($sidang->jadwal->penguji ?? collect())
                    ->sortBy('urutan')
                    ->map(fn ($item) => $mapDosen($item->dosen))
                    ->filter()
                    ->values()
                    ->all()
                : [];

            return [
                'pendaftaranId' => (string) $p->id,
                'nim' => (string) ($mhsUser?->nomor_induk ?? ''),
                'name' => (string) ($mhsUser?->name ?? 'Mahasiswa'),
                'email' => (string) ($p->email_widyatama ?: ($mhsUser?->email ?? '')),
                'phone' => (string) ($p->nomor_telepon ?? ''),
                'track' => $p->jalur === 'jurnal' ? 'JURNAL' : 'SKRIPSI',
                'regular' => $p->konsentrasi === 'reg_b' ? 'B' : 'A',
                'title' => (string) ($p->judul_ta ?? ''),
                'regStatus' => $p->status,
                'regData' => [
                    'alamat' => (string) ($p->alamat ?? ''),
                    'tempatLahir' => (string) ($p->tempat_lahir ?? ''),
                    'tanggalLahir' => $p->tanggal_lahir?->format('Y-m-d') ?? '',
                    'ipk' => (string) ($p->ipk ?? ''),
                    'toefl' => (string) ($p->skor_toefl ?? ''),
                ],
                'regFiles' => $mapFiles($p->dokumen),
                'regSubmittedAt' => ($p->submitted_at ?? $p->created_at)?->toIso8601String() ?? '',
                'regNote' => $p->catatan,
                'proposedSupervisors' => [
                    (string) ($p->dosen_usulan_1_id ?? ''),
                    (string) ($p->dosen_usulan_2_id ?? ''),
                ],
                'proposedSupervisorNames' => [
                    (string) ($p->dosenUsulan1?->user?->name ?? ''),
                    (string) ($p->dosenUsulan2?->user?->name ?? ''),
                ],
                'prodiApprovalStatus' => $utama ? 'APPROVED' : 'PENDING',
                'mainSupervisor' => $mapDosen($utama),
                'coSupervisor' => $mapDosen($co),
                'extStatus' => $ext?->status ?? 'NONE',
                'extData' => $ext ? [
                    'extId' => (string) $ext->id,
                    'alasan' => $ext->alasan,
                    'months' => $ext->durasi_bulan,
                ] : null,
                'extFiles' => $ext ? $mapFiles($ext->dokumen) : null,
                'extSubmittedAt' => $ext ? ($ext->submitted_at ?? $ext->created_at)?->toIso8601String() : null,
                'extNote' => $ext?->catatan,
                'defenseId' => $sidang ? (string) $sidang->id : null,
                'defenseStatus' => $sidang?->status ?? 'NONE',
                'defenseData' => $sidang ? [
                    'address' => (string) ($sidang->alamat ?? ''),
                    'birthPlace' => (string) ($sidang->tempat_lahir ?? ''),
                    'birthDate' => $sidang->tanggal_lahir?->format('Y-m-d') ?? '',
                    'phone' => (string) ($sidang->nomor_telepon ?? ''),
                    'email' => (string) ($sidang->email_widyatama ?? ''),
                    'title' => (string) ($sidang->judul_ta ?? ''),
                    'gpa' => (string) ($sidang->ipk ?? ''),
                    'toeflScore' => (string) ($sidang->skor_toefl ?? ''),
                ] : null,
                'defenseFiles' => $sidang ? $mapFiles($sidang->dokumen) : null,
                'defenseSubmittedAt' => $sidang ? ($sidang->submitted_at ?? $sidang->created_at)?->toIso8601String() : null,
                'defenseNote' => $sidang?->catatan,
                'examiners' => $examiners,
                'schedule' => $sidang?->jadwal ? [
                    'date' => $sidang->jadwal->tanggal->format('Y-m-d'),
                    'time' => substr((string) $sidang->jadwal->waktu_mulai, 0, 5),
                    'endTime' => substr((string) $sidang->jadwal->waktu_selesai, 0, 5),
                    'room' => $sidang->jadwal->ruang,
                ] : null,
                'c1Id' => $c1 ? (string) $c1->id : null,
                'c1Status' => $c1?->status ?? 'NONE',
                'c1Files' => $c1 ? $mapFiles($c1->dokumen) : null,
                'c1Note' => $c1?->catatan,
                'c1SubmittedAt' => $c1 ? ($c1->submitted_at ?? $c1->created_at)?->toIso8601String() : null,
                'c2Id' => $c2 ? (string) $c2->id : null,
                'c2Status' => $c2?->status ?? 'NONE',
                'c2Files' => $c2 ? $mapFiles($c2->dokumen) : null,
                'c2Note' => $c2?->catatan,
                'c2SubmittedAt' => $c2 ? ($c2->submitted_at ?? $c2->created_at)?->toIso8601String() : null,
                'grade' => $hasil ? [
                    'score' => (float) $hasil->nilai_akhir,
                    'gradeLetter' => $hasil->huruf,
                    'decision' => $hasil->keputusan,
                    'decisionLabel' => HasilSidangTA::KEPUTUSAN[$hasil->keputusan] ?? $hasil->keputusan,
                    'approvalStatus' => 'FINAL',
                    'gradedBy' => $hasil->ketua?->user?->name ?? 'Ketua Sidang',
                    'gradedAt' => $hasil->finalized_at?->toIso8601String(),
                    'note' => $hasil->catatan,
                    'components' => collect($hasil->rekap ?? [])
                        ->map(fn ($b) => [
                            'label' => (string) ($b['label'] ?? '-'),
                            'assessorName' => (string) ($b['nama'] ?? '-'),
                            'weight' => (float) ($b['bobot'] ?? 0),
                            'score' => (float) ($b['nilai'] ?? 0),
                            'weightedScore' => (float) ($b['nilai_x_bobot'] ?? 0),
                        ])
                        ->values()
                        ->all(),
                ] : null,
            ];
        })->values()->all();

        $lecturers = Dosen::query()
            ->select(['id', 'user_id'])
            ->with('user:id,name,nomor_induk')
            ->where('is_active', true)
            ->orderBy('id')
            ->get()
            ->map(fn (Dosen $d) => [
                'id' => (string) $d->id,
                'name' => $d->user?->name ?? '-',
                'nidn' => $d->user?->nomor_induk ?? '-',
            ])
            ->values()
            ->all();

        $templates = TemplateDokumen::query()
            ->select(['id', 'kode', 'nama_file', 'ukuran', 'mime_type', 'updated_at'])
            ->where('modul', 'ta')
            ->whereIn('kode', ['form-ta-skripsi', 'form-jurnal-mandiri', 'form_ta_skripsi', 'form_jurnal_mandiri'])
            ->get()
            ->keyBy('kode');

        $formatTemplate = static fn (?TemplateDokumen $tpl) => $tpl ? [
            'id' => (int) $tpl->id,
            'kode' => (string) $tpl->kode,
            'name' => $tpl->nama_file,
            'size' => (int) ($tpl->ukuran ?? 0),
            'type' => (string) ($tpl->mime_type ?? ''),
            'dataUrl' => '',
            'updatedAt' => $tpl->updated_at?->toIso8601String() ?? '',
        ] : null;

        $taSettings = TaSettings::getSettings();
        $announcements = TaSettings::getAnnouncements();
        if ($announcements === []) {
            $announcements = $user->notifications()
                ->select(['id', 'data', 'created_at'])
                ->latest()
                ->limit(10)
                ->get()
                ->filter(fn (DatabaseNotification $n) => (($n->data['modul'] ?? null) === 'ta'))
                ->map(fn (DatabaseNotification $n) => [
                    'id' => (string) $n->id,
                    'title' => (string) ($n->data['judul'] ?? 'Pengumuman TA'),
                    'body' => (string) ($n->data['pesan'] ?? ''),
                    'at' => $n->created_at?->toIso8601String() ?? '',
                ])
                ->values()
                ->all();
        }

        return response()->json([
            'success' => true,
            'message' => 'Snapshot TA staff berhasil diambil.',
            'data' => [
                'staff' => [
                    'name' => (string) ($user->name ?? 'Staff'),
                    'email' => (string) ($user->email ?? ''),
                ],
                'students' => $students,
                'lecturers' => $lecturers,
                'stats' => $stats,
                'notifications' => [],
                'documentSettings' => [
                    'tanggalMulaiBimbingan' => $taSettings['tanggalMulaiBimbingan'],
                    'tanggalSelesaiBimbingan' => $taSettings['tanggalSelesaiBimbingan'],
                    'tanggalMulaiPenyelesaian' => $taSettings['tanggalMulaiPenyelesaian'],
                    'tanggalSelesaiPenyelesaian' => $taSettings['tanggalSelesaiPenyelesaian'],
                    'batasWaktuBimbingan' => $taSettings['batasWaktuBimbingan'],
                    'batasWaktuPenyelesaian' => $taSettings['batasWaktuPenyelesaian'],
                    'izinkanTaTanpaKpSelesai' => $taSettings['izinkanTaTanpaKpSelesai'],
                    'templateFormTa' => $formatTemplate(
                        $templates->get('form-ta-skripsi') ?? $templates->get('form_ta_skripsi')
                    ),
                    'templateFormJurnal' => $formatTemplate(
                        $templates->get('form-jurnal-mandiri') ?? $templates->get('form_jurnal_mandiri')
                    ),
                ],
                'announcements' => $announcements,
            ],
        ]);
    }

    public function getSettings(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'message' => 'Pengaturan TA berhasil diambil.',
            'data' => TaSettings::getSettings(),
        ]);
    }

    public function saveSettings(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'tanggal_mulai_bimbingan' => ['sometimes', 'date_format:Y-m-d'],
            'tanggal_selesai_bimbingan' => ['sometimes', 'date_format:Y-m-d'],
            'tanggal_mulai_penyelesaian' => ['sometimes', 'date_format:Y-m-d'],
            'tanggal_selesai_penyelesaian' => ['sometimes', 'date_format:Y-m-d'],
            'izinkan_ta_tanpa_kp_selesai' => ['sometimes', 'boolean'],
        ]);

        $current = TaSettings::getSettings();
        $mulaiBimbingan = $validated['tanggal_mulai_bimbingan'] ?? $current['tanggalMulaiBimbingan'];
        $selesaiBimbingan = $validated['tanggal_selesai_bimbingan'] ?? $current['tanggalSelesaiBimbingan'];
        if ($selesaiBimbingan < $mulaiBimbingan) {
            return response()->json([
                'success' => false,
                'message' => 'Tanggal selesai bimbingan tidak boleh lebih awal dari tanggal mulai.',
            ], 422);
        }

        $mulaiPenyelesaian = $validated['tanggal_mulai_penyelesaian'] ?? $current['tanggalMulaiPenyelesaian'];
        $selesaiPenyelesaian = $validated['tanggal_selesai_penyelesaian'] ?? $current['tanggalSelesaiPenyelesaian'];
        if ($selesaiPenyelesaian < $mulaiPenyelesaian) {
            return response()->json([
                'success' => false,
                'message' => 'Tanggal selesai penyelesaian tidak boleh lebih awal dari tanggal mulai.',
            ], 422);
        }

        $saved = TaSettings::saveSettings([
            'tanggalMulaiBimbingan' => $mulaiBimbingan,
            'tanggalSelesaiBimbingan' => $selesaiBimbingan,
            'tanggalMulaiPenyelesaian' => $mulaiPenyelesaian,
            'tanggalSelesaiPenyelesaian' => $selesaiPenyelesaian,
            'izinkanTaTanpaKpSelesai' => array_key_exists('izinkan_ta_tanpa_kp_selesai', $validated)
                ? (bool) $validated['izinkan_ta_tanpa_kp_selesai']
                : $current['izinkanTaTanpaKpSelesai'],
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Pengaturan TA berhasil disimpan.',
            'data' => $saved,
        ]);
    }

    public function createAnnouncement(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'body' => ['required', 'string', 'max:5000'],
            'at' => ['nullable', 'date_format:Y-m-d'],
        ]);

        $created = TaSettings::createAnnouncement(
            $validated['title'],
            $validated['body'],
            $validated['at'] ?? null,
        );

        return response()->json([
            'success' => true,
            'message' => 'Pengumuman TA berhasil ditambahkan.',
            'data' => $created,
        ], 201);
    }

    public function updateAnnouncement(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'body' => ['required', 'string', 'max:5000'],
            'at' => ['nullable', 'date_format:Y-m-d'],
        ]);

        $updated = TaSettings::updateAnnouncement(
            $id,
            $validated['title'],
            $validated['body'],
            $validated['at'] ?? null,
        );

        if ($updated === null) {
            return response()->json([
                'success' => false,
                'message' => 'Pengumuman TA tidak ditemukan.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'message' => 'Pengumuman TA berhasil diperbarui.',
            'data' => $updated,
        ]);
    }

    public function deleteAnnouncement(string $id): JsonResponse
    {
        if (!TaSettings::deleteAnnouncement($id)) {
            return response()->json([
                'success' => false,
                'message' => 'Pengumuman TA tidak ditemukan.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'message' => 'Pengumuman TA berhasil dihapus.',
        ]);
    }

    public function indexForStaff(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['nullable', 'in:PENDING,APPROVED,REJECTED'],
        ]);

        $query = PendaftaranTA::with(self::RELASI_LENGKAP)
            ->where('status', '!=', 'DRAFT')
            ->latest('id');

        if (!empty($validated['status'])) {
            $query->where('status', $validated['status']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Data pendaftaran TA berhasil diambil.',
            'data' => PendaftaranTAResource::collection($query->get())
                ->resolve($request),
        ]);
    }

    public function showForStaff(Request $request, PendaftaranTA $pendaftaran): JsonResponse
    {
        if ($pendaftaran->status === 'DRAFT') {
            return response()->json([
                'success' => false,
                'message' => 'Pendaftaran TA ini belum dikirim oleh mahasiswa.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'message' => 'Data pendaftaran TA berhasil diambil.',
            'data' => $this->single($request, $pendaftaran),
        ]);
    }

    public function approve(Request $request, PendaftaranTA $pendaftaran): JsonResponse
    {
        if ($pendaftaran->status !== 'PENDING') {
            return $this->notPending();
        }

        $pendaftaran->update([
            'status' => 'APPROVED',
            'catatan' => null,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Pendaftaran TA berhasil disetujui.',
            'data' => $this->single($request, $pendaftaran),
        ]);
    }

    public function reject(Request $request, PendaftaranTA $pendaftaran): JsonResponse
    {
        if ($pendaftaran->status !== 'PENDING') {
            return $this->notPending();
        }

        $validated = $request->validate([
            'catatan' => ['required', 'string', 'max:1000'],
        ]);

        $pendaftaran->update([
            'status' => 'REJECTED',
            'catatan' => $validated['catatan'],
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Pendaftaran TA berhasil ditolak.',
            'data' => $this->single($request, $pendaftaran),
        ]);
    }

    /**
     * Menetapkan atau memperbarui pembimbing utama dan co-pembimbing (opsional).
     */
    public function assignPembimbing(Request $request, PendaftaranTA $pendaftaran): JsonResponse
    {
        $validated = $request->validate([
            'dosen_utama_id' => ['required', 'integer', 'exists:dosens,id', new DosenAktif()],
            'dosen_co_id' => [
                'nullable',
                'integer',
                'exists:dosens,id',
                new DosenAktif(),
                'different:dosen_utama_id',
            ],
        ]);

        if ($pendaftaran->status !== 'APPROVED') {
            return response()->json([
                'success' => false,
                'message' => 'Dosen pembimbing hanya dapat ditentukan untuk pendaftaran yang sudah disetujui.',
            ], 409);
        }

        DB::transaction(function () use ($pendaftaran, $validated) {
            $pendaftaran->pembimbing()->delete();

            $pendaftaran->pembimbing()->create([
                'dosen_id' => $validated['dosen_utama_id'],
                'peran' => PembimbingTA::PERAN_UTAMA,
            ]);

            if (!empty($validated['dosen_co_id'])) {
                $pendaftaran->pembimbing()->create([
                    'dosen_id' => $validated['dosen_co_id'],
                    'peran' => PembimbingTA::PERAN_CO,
                ]);
            }
        });

        return response()->json([
            'success' => true,
            'message' => 'Dosen pembimbing TA berhasil ditentukan.',
            'data' => $this->single($request, $pendaftaran),
        ]);
    }

    /**
     * Prodi (Kaprodi/Sekprodi) menolak pendaftaran TA sebelum pembimbing ditetapkan.
     */
    public function rejectByProdi(Request $request, PendaftaranTA $pendaftaran): JsonResponse
    {
        $validated = $request->validate([
            'catatan' => ['required', 'string', 'max:1000'],
        ]);

        if ($pendaftaran->status !== 'APPROVED') {
            return response()->json([
                'success' => false,
                'message' => 'Hanya pendaftaran TA yang telah disetujui Staf yang dapat ditolak oleh Prodi.',
            ], 409);
        }

        if ($pendaftaran->pembimbing()->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'Pendaftaran TA ini sudah memiliki dosen pembimbing.',
            ], 409);
        }

        $pendaftaran->update([
            'status' => 'REJECTED',
            'catatan' => trim($validated['catatan']),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Pendaftaran TA ditolak oleh Prodi.',
            'data' => $this->single($request, $pendaftaran),
        ]);
    }

    /*
     * =========================================================
     * HELPER
     * =========================================================
     */

    private function single(Request $request, PendaftaranTA $pendaftaran): array
    {
        $pendaftaran->load(self::RELASI_LENGKAP);

        return (new PendaftaranTAResource($pendaftaran))->resolve($request);
    }

    private function validateForm(Request $request): array
    {
        $validated = $request->validate([
            'jalur' => ['required', Rule::in(PendaftaranTA::JALUR)],
            'konsentrasi' => ['required', Rule::in(PendaftaranTA::KONSENTRASI)],

            'alamat' => ['required', 'string'],
            'tempat_lahir' => ['required', 'string', 'max:255'],
            'tanggal_lahir' => ['required', 'date', 'before:today'],
            'email_widyatama' => ['required', 'email', 'max:255'],
            'nomor_telepon' => ['required', 'string', 'max:20'],
            'ipk' => ['required', 'numeric', 'min:0', 'max:4'],
            'skor_toefl' => ['required', 'integer', 'min:0', 'max:700'],
            'judul_ta' => ['required', 'string'],

            'dosen_usulan_1_id' => ['required', 'integer', 'exists:dosens,id', new DosenAktif()],
            'dosen_usulan_2_id' => [
                'required',
                'integer',
                'exists:dosens,id', new DosenAktif(),
                'different:dosen_usulan_1_id',
            ],
        ], [
            'ipk.required' => 'IPK wajib diisi.',
            'ipk.numeric' => 'IPK harus berupa angka antara 0.00 dan 4.00.',
            'ipk.min' => 'IPK harus antara 0.00 dan 4.00.',
            'ipk.max' => 'IPK harus antara 0.00 dan 4.00.',
        ]);

        $validated['ipk'] = number_format((float) $validated['ipk'], 2, '.', '');

        return $validated;
    }

    /**
     * Pastikan pendaftaran milik mahasiswa yang login dan masih bisa diedit
     * (DRAFT atau REJECTED). Mengembalikan response error, atau null jika boleh.
     */
    private function denyUnlessEditableOwner(
        Request $request,
        PendaftaranTA $pendaftaran
    ): ?JsonResponse {
        $mahasiswa = $request->user()->mahasiswa;

        if (!$mahasiswa) {
            return $this->mahasiswaNotFound();
        }

        if (!$this->ownedBy($pendaftaran, $mahasiswa->id)) {
            return $this->forbidden();
        }

        if (!in_array($pendaftaran->status, ['DRAFT', 'REJECTED'], true)) {
            return response()->json([
                'success' => false,
                'message' => 'Pendaftaran yang sedang diproses atau sudah disetujui tidak dapat diubah.',
            ], 409);
        }

        return null;
    }

    private function ownedBy(PendaftaranTA $pendaftaran, int $mahasiswaId): bool
    {
        return (int) $pendaftaran->mahasiswa_id === $mahasiswaId;
    }

    private function forbidden(): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => 'Kamu tidak memiliki akses ke pendaftaran TA ini.',
        ], 403);
    }

    private function mahasiswaNotFound(): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => 'Data mahasiswa tidak ditemukan.',
        ], 404);
    }

    private function dosenNotFound(): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => 'Data dosen tidak ditemukan.',
        ], 404);
    }

    private function notPending(): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => 'Pendaftaran TA ini tidak sedang menunggu verifikasi.',
        ], 409);
    }
}
