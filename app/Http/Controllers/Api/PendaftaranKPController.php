<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\PenyelesaianKPResource;
use App\Http\Resources\PerpanjanganKPResource;
use App\Models\Dosen;
use App\Models\PembimbingKP;
use App\Models\PendaftaranKP;
use App\Rules\DosenAktif;
use App\Support\KpSettings;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class PendaftaranKPController extends Controller
{
    /**
     * Menampilkan pendaftaran KP milik mahasiswa yang sedang login.
     */
    public function show(Request $request): JsonResponse
    {
        $user = $request->user();

        $mahasiswa = $user->mahasiswa;

        if (!$mahasiswa) {
            return response()->json([
                'success' => false,
                'message' => 'Data mahasiswa tidak ditemukan.',
            ], 404);
        }

        $pendaftaran = PendaftaranKP::with([
            'dosenUsulan1.user',
            'dosenUsulan2.user',
            'pembimbing.dosen.user',
            'dokumen',
            'penyelesaian.dokumen',
            'perpanjangan' => fn ($q) => $q->with('dokumen')->latest('id'),
        ])
            ->where('mahasiswa_id', $mahasiswa->id)
            ->latest('id')
            ->first();

        if (!$pendaftaran) {
            return response()->json([
                'success' => true,
                'message' => 'Belum ada pendaftaran KP.',
                'data' => null,
            ]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Data pendaftaran KP berhasil diambil.',
            'data' => [
                'id' => $pendaftaran->id,

                'status' => $pendaftaran->status === 'STAFF_APPROVED' ? 'PENDING' : $pendaftaran->status,
                'status_tahap' => $pendaftaran->status,
                'catatan' => $pendaftaran->catatan,
                'submitted_at' => $pendaftaran->submitted_at,

                'mahasiswa' => [
                    'id' => $mahasiswa->id,
                    'nomor_induk' => $user->nomor_induk,
                    'name' => $user->name,
                    'email' => $user->email,
                ],

                'data_pribadi' => [
                    'alamat' => $pendaftaran->alamat,
                    'tempat_lahir' => $pendaftaran->tempat_lahir,
                    'tanggal_lahir' => $pendaftaran->tanggal_lahir?->format('Y-m-d'),
                    'email_widyatama' => $pendaftaran->email_widyatama,
                    'nomor_telepon' => $pendaftaran->nomor_telepon,
                    'ipk' => $pendaftaran->ipk,
                ],

                'data_kp' => [
                    'judul_kp' => $pendaftaran->judul_kp,
                    'jenis_kp' => $pendaftaran->jenis_kp,
                    'angkatan' => $pendaftaran->angkatan,
                ],

                'perusahaan' => [
                    'nama' => $pendaftaran->nama_perusahaan,
                    'bidang_usaha' => $pendaftaran->bidang_usaha,
                    'alamat' => $pendaftaran->alamat_perusahaan,
                    'kota' => $pendaftaran->kota,
                    'kontak' => $pendaftaran->kontak_perusahaan,
                    'pembimbing_lapangan' => $pendaftaran->pembimbing_lapangan,
                ],

                'dosen_usulan' => [
                    'dosen_1' => $pendaftaran->dosenUsulan1
                        ? [
                            'id' => $pendaftaran->dosenUsulan1->id,
                            'nomor_induk' => $pendaftaran->dosenUsulan1->user?->nomor_induk,
                            'name' => $pendaftaran->dosenUsulan1->user?->name,
                            'email' => $pendaftaran->dosenUsulan1->user?->email,
                        ]
                        : null,

                    'dosen_2' => $pendaftaran->dosenUsulan2
                        ? [
                            'id' => $pendaftaran->dosenUsulan2->id,
                            'nomor_induk' => $pendaftaran->dosenUsulan2->user?->nomor_induk,
                            'name' => $pendaftaran->dosenUsulan2->user?->name,
                            'email' => $pendaftaran->dosenUsulan2->user?->email,
                        ]
                        : null,
                ],

                'dosen_pembimbing' => $pendaftaran->pembimbing?->dosen
                    ? [
                        'id' => $pendaftaran->pembimbing->dosen->id,
                        'nomor_induk' => $pendaftaran->pembimbing->dosen->user?->nomor_induk,
                        'name' => $pendaftaran->pembimbing->dosen->user?->name,
                        'email' => $pendaftaran->pembimbing->dosen->user?->email,
                    ]
                    : null,

                'dokumen' => $pendaftaran->dokumen
                    ->map(fn ($dokumen) => [
                        'id' => $dokumen->id,
                        'jenis' => $dokumen->jenis,
                        'nama_file' => $dokumen->nama_file,
                        'ukuran' => $dokumen->ukuran,
                        'mime_type' => $dokumen->mime_type,
                    ])
                    ->values(),

                'penyelesaian' => PenyelesaianKPResource::collection($pendaftaran->penyelesaian)
                    ->resolve($request),

                'perpanjangan' => PerpanjanganKPResource::collection($pendaftaran->perpanjangan)
                    ->resolve($request),
            ],
        ]);
    }

    /**
     * Membuat pendaftaran KP baru.
     */
    public function store(Request $request): JsonResponse
    {
        $user = $request->user();

        $mahasiswa = $user->mahasiswa;

        if (!$mahasiswa) {
            return response()->json([
                'success' => false,
                'message' => 'Data mahasiswa tidak ditemukan.',
            ], 404);
        }

        $validated = $request->validate([
            'alamat' => ['required', 'string'],
            'tempat_lahir' => ['required', 'string', 'max:255'],
            'tanggal_lahir' => ['required', 'date'],
            'email_widyatama' => ['required', 'email', 'max:255'],
            'nomor_telepon' => ['required', 'string', 'max:20'],
            'ipk' => ['required', 'numeric', 'min:0', 'max:4'],
            'judul_kp' => ['required', 'string'],
            'jenis_kp' => ['required', \Illuminate\Validation\Rule::in(PendaftaranKP::JENIS_KP)],
            'angkatan' => ['required', 'integer', 'min:2000', 'max:' . (now()->year + 1)],

            'dosen_usulan_1_id' => [
                'required',
                'integer',
                'exists:dosens,id', new DosenAktif(),
            ],

            'dosen_usulan_2_id' => [
                'nullable',
                'integer',
                'exists:dosens,id', new DosenAktif(),
                'different:dosen_usulan_1_id',
            ],

            'nama_perusahaan' => ['required', 'string', 'max:255'],
            'bidang_usaha' => ['required', 'string', 'max:255'],
            'alamat_perusahaan' => ['required', 'string'],
            'kota' => ['required', 'string', 'max:255'],
            'kontak_perusahaan' => ['required', 'string', 'max:255'],
            'pembimbing_lapangan' => ['required', 'string', 'max:255'],
        ]);

        /*
         * Satu mahasiswa tidak boleh membuat pendaftaran baru
         * selama masih memiliki pendaftaran yang sedang diproses.
         */
        $existing = PendaftaranKP::where('mahasiswa_id', $mahasiswa->id)
            ->whereIn('status', [
                'PENDING',
                'STAFF_APPROVED',
                'APPROVED',
            ])
            ->exists();

        if ($existing) {
            return response()->json([
                'success' => false,
                'message' => 'Kamu sudah memiliki pendaftaran KP yang sedang diproses atau sudah disetujui.',
            ], 409);
        }

        /*
         * Pastikan dosen usulan benar-benar merupakan data dosen.
         */
        $dosenUsulan1 = Dosen::find($validated['dosen_usulan_1_id']);

        if (!$dosenUsulan1) {
            return response()->json([
                'success' => false,
                'message' => 'Dosen usulan 1 tidak ditemukan.',
            ], 422);
        }

        if (
            isset($validated['dosen_usulan_2_id']) &&
            $validated['dosen_usulan_2_id'] !== null
        ) {
            $dosenUsulan2 = Dosen::find($validated['dosen_usulan_2_id']);

            if (!$dosenUsulan2) {
                return response()->json([
                    'success' => false,
                    'message' => 'Dosen usulan 2 tidak ditemukan.',
                ], 422);
            }
        }

        $pendaftaran = PendaftaranKP::create([
            'mahasiswa_id' => $mahasiswa->id,

            'dosen_usulan_1_id' => $validated['dosen_usulan_1_id'],
            'dosen_usulan_2_id' => $validated['dosen_usulan_2_id'] ?? null,

            'alamat' => $validated['alamat'],
            'tempat_lahir' => $validated['tempat_lahir'],
            'tanggal_lahir' => $validated['tanggal_lahir'],
            'email_widyatama' => $validated['email_widyatama'],
            'nomor_telepon' => $validated['nomor_telepon'],
            'ipk' => $validated['ipk'],
            'judul_kp' => $validated['judul_kp'],
            'jenis_kp' => $validated['jenis_kp'],
            'angkatan' => $validated['angkatan'],

            'nama_perusahaan' => $validated['nama_perusahaan'],
            'bidang_usaha' => $validated['bidang_usaha'],
            'alamat_perusahaan' => $validated['alamat_perusahaan'],
            'kota' => $validated['kota'],
            'kontak_perusahaan' => $validated['kontak_perusahaan'],
            'pembimbing_lapangan' => $validated['pembimbing_lapangan'],

            'status' => 'PENDING',
            'submitted_at' => now(),
        ]);

        $pendaftaran->load([
            'mahasiswa.user',
            'dosenUsulan1.user',
            'dosenUsulan2.user',
            'pembimbing.dosen.user',
            'dokumen',
        ]);

        $formatDosen = function ($dosen) {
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

        return response()->json([
            'success' => true,
            'message' => 'Pendaftaran KP berhasil dikirim.',
            'data' => [
                'id' => $pendaftaran->id,

                'mahasiswa' => [
                    'id' => $mahasiswa->id,
                    'nomor_induk' => $user->nomor_induk,
                    'name' => $user->name,
                    'email' => $user->email,
                ],

                'data_pribadi' => [
                    'alamat' => $pendaftaran->alamat,
                    'tempat_lahir' => $pendaftaran->tempat_lahir,
                    'tanggal_lahir' => $pendaftaran->tanggal_lahir->format('Y-m-d'),
                    'email_widyatama' => $pendaftaran->email_widyatama,
                    'nomor_telepon' => $pendaftaran->nomor_telepon,
                    'ipk' => $pendaftaran->ipk,
                ],

                'data_kp' => [
                    'judul_kp' => $pendaftaran->judul_kp,
                    'jenis_kp' => $pendaftaran->jenis_kp,
                    'angkatan' => $pendaftaran->angkatan,
                    'status' => $pendaftaran->status,
                    'catatan' => $pendaftaran->catatan,
                    'submitted_at' => $pendaftaran->submitted_at,
                ],

                'perusahaan' => [
                    'nama' => $pendaftaran->nama_perusahaan,
                    'bidang_usaha' => $pendaftaran->bidang_usaha,
                    'alamat' => $pendaftaran->alamat_perusahaan,
                    'kota' => $pendaftaran->kota,
                    'kontak' => $pendaftaran->kontak_perusahaan,
                    'pembimbing_lapangan' => $pendaftaran->pembimbing_lapangan,
                ],

                'dosen_usulan' => [
                    'dosen_1' => $formatDosen($pendaftaran->dosenUsulan1),
                    'dosen_2' => $formatDosen($pendaftaran->dosenUsulan2),
                ],

                'dosen_pembimbing' => $formatDosen(
                    $pendaftaran->pembimbing?->dosen
                ),

                'dokumen' => $pendaftaran->dokumen->map(function ($dokumen) {
                    return [
                        'id' => $dokumen->id,
                        'jenis' => $dokumen->jenis,
                        'nama_file' => $dokumen->nama_file,
                        'ukuran' => $dokumen->ukuran,
                        'mime_type' => $dokumen->mime_type,
                    ];
                })->values(),
            ],
        ], 201);

    }


    /*
     * Menampilkan semua pendaftaran KP untuk Staff, Sekprodi, dan Kaprodi.
     */
    public function indexForStaff(Request $request): JsonResponse
    {
        $pendaftaran = PendaftaranKP::with([
            'mahasiswa:id,user_id',
            'mahasiswa.user:id,name,nomor_induk,email',
            'dosenUsulan1:id,user_id',
            'dosenUsulan1.user:id,name',
            'dosenUsulan2:id,user_id',
            'dosenUsulan2.user:id,name',
            'pembimbing:id,pendaftaran_kp_id,dosen_id,assigned_by,assigned_at',
            'pembimbing.dosen:id,user_id',
            'pembimbing.dosen.user:id,name',
            'dokumen:id,pendaftaran_kp_id,jenis,nama_file,ukuran,mime_type',
            'penyelesaian:id,pendaftaran_kp_id,status,tahap,catatan,submitted_at',
            'penyelesaian.dokumen:id,penyelesaian_kp_id,jenis,nama_file,ukuran,mime_type',
            'perpanjangan' => fn ($q) => $q
                ->select(['id', 'pendaftaran_kp_id', 'status', 'catatan', 'alasan', 'tanggal_selesai_lama', 'tanggal_selesai_baru', 'submitted_at'])
                ->with('dokumen:id,perpanjangan_kp_id,jenis,nama_file,ukuran,mime_type')
                ->latest('id'),
        ])
            ->latest('id')
            ->get();

        $data = $pendaftaran->map(function ($item) {
            $mahasiswa = $item->mahasiswa;
            $mahasiswaUser = $mahasiswa?->user;
            $formatDokumen = function ($dokumen) {
                return [
                    'id' => $dokumen->id,
                    'jenis' => $dokumen->jenis,
                    'nama_file' => $dokumen->nama_file,
                    'ukuran' => $dokumen->ukuran,
                    'mime_type' => $dokumen->mime_type,
                ];
            };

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
                    'dosen_1' => $item->dosenUsulan1
                        ? [
                            'id' => $item->dosenUsulan1->id,
                            'nomor_induk' => $item->dosenUsulan1->user?->nomor_induk,
                            'name' => $item->dosenUsulan1->user?->name,
                            'email' => $item->dosenUsulan1->user?->email,
                        ]
                        : null,

                    'dosen_2' => $item->dosenUsulan2
                        ? [
                            'id' => $item->dosenUsulan2->id,
                            'nomor_induk' => $item->dosenUsulan2->user?->nomor_induk,
                            'name' => $item->dosenUsulan2->user?->name,
                            'email' => $item->dosenUsulan2->user?->email,
                        ]
                        : null,
                ],

                'dosen_pembimbing' => $item->pembimbing?->dosen
                    ? [
                        'id' => $item->pembimbing->dosen->id,
                        'nomor_induk' => $item->pembimbing->dosen->user?->nomor_induk,
                        'name' => $item->pembimbing->dosen->user?->name,
                        'email' => $item->pembimbing->dosen->user?->email,
                    ]
                    : null,

                'dokumen' => $item->dokumen
                    ->map($formatDokumen)
                    ->values(),

                'penyelesaian' => $item->penyelesaian
                    ->map(function ($penyelesaian) use ($formatDokumen) {
                        return [
                            'id' => $penyelesaian->id,
                            'tahap' => $penyelesaian->tahap,
                            'status' => $penyelesaian->status,
                            'catatan' => $penyelesaian->catatan,
                            'submitted_at' => $penyelesaian->submitted_at,
                            'dokumen' => $penyelesaian->dokumen
                                ->map($formatDokumen)
                                ->values(),
                        ];
                    })
                    ->values(),

                'perpanjangan' => $item->perpanjangan
                    ->map(function ($perpanjangan) use ($formatDokumen) {
                        return [
                            'id' => $perpanjangan->id,
                            'alasan' => $perpanjangan->alasan,
                            'durasi_bulan' => $perpanjangan->durasi_bulan,
                            'status' => $perpanjangan->status,
                            'catatan' => $perpanjangan->catatan,
                            'submitted_at' => $perpanjangan->submitted_at,
                            'dokumen' => $perpanjangan->dokumen
                                ->map($formatDokumen)
                                ->values(),
                        ];
                    })
                    ->values(),

                'kartu_bimbingan_period' => ($item->kartu_bimbingan_mulai && $item->kartu_bimbingan_selesai)
                    ? [
                        'tanggalMulai' => $item->kartu_bimbingan_mulai->format('Y-m-d'),
                        'tanggalSelesai' => $item->kartu_bimbingan_selesai->format('Y-m-d'),
                        'updatedAt' => $item->updated_at?->toIso8601String(),
                    ]
                    : null,
            ];
        })->values();

        return response()->json([
            'success' => true,
            'message' => 'Data pendaftaran KP berhasil diambil.',
            'data' => $data,
        ]);
    }



    public function showForStaff(PendaftaranKP $pendaftaran): JsonResponse
    {
        $pendaftaran->load([
            'mahasiswa.user',
            'dosenUsulan1.user',
            'dosenUsulan2.user',
            'pembimbing.dosen.user',
            'dokumen',
            'penyelesaian.dokumen',
            'perpanjangan.dokumen',
        ]);

        $mahasiswa = $pendaftaran->mahasiswa;
        $mahasiswaUser = $mahasiswa?->user;

        $formatDokumen = function ($dokumen) {
            return [
                'id' => $dokumen->id,
                'jenis' => $dokumen->jenis,
                'nama_file' => $dokumen->nama_file,
                'ukuran' => $dokumen->ukuran,
                'mime_type' => $dokumen->mime_type,
            ];
        };

        $data = [
            'id' => $pendaftaran->id,
            'status' => $pendaftaran->status,
            'catatan' => $pendaftaran->catatan,
            'submitted_at' => $pendaftaran->submitted_at,

            'mahasiswa' => $mahasiswa
                ? [
                    'id' => $mahasiswa->id,
                    'nomor_induk' => $mahasiswaUser?->nomor_induk,
                    'name' => $mahasiswaUser?->name,
                    'email' => $mahasiswaUser?->email,
                ]
                : null,

            'data_pribadi' => [
                'alamat' => $pendaftaran->alamat,
                'tempat_lahir' => $pendaftaran->tempat_lahir,
                'tanggal_lahir' => $pendaftaran->tanggal_lahir?->format('Y-m-d'),
                'email_widyatama' => $pendaftaran->email_widyatama,
                'nomor_telepon' => $pendaftaran->nomor_telepon,
                'ipk' => $pendaftaran->ipk,
            ],

            'data_kp' => [
                'judul_kp' => $pendaftaran->judul_kp,
                'jenis_kp' => $pendaftaran->jenis_kp,
                'angkatan' => $pendaftaran->angkatan,
            ],

            'perusahaan' => [
                'nama' => $pendaftaran->nama_perusahaan,
                'bidang_usaha' => $pendaftaran->bidang_usaha,
                'alamat' => $pendaftaran->alamat_perusahaan,
                'kota' => $pendaftaran->kota,
                'kontak' => $pendaftaran->kontak_perusahaan,
                'pembimbing_lapangan' => $pendaftaran->pembimbing_lapangan,
            ],

            'dosen_usulan' => [
                'dosen_1' => $pendaftaran->dosenUsulan1
                    ? [
                        'id' => $pendaftaran->dosenUsulan1->id,
                        'nomor_induk' => $pendaftaran->dosenUsulan1->user?->nomor_induk,
                        'name' => $pendaftaran->dosenUsulan1->user?->name,
                        'email' => $pendaftaran->dosenUsulan1->user?->email,
                    ]
                    : null,

                'dosen_2' => $pendaftaran->dosenUsulan2
                    ? [
                        'id' => $pendaftaran->dosenUsulan2->id,
                        'nomor_induk' => $pendaftaran->dosenUsulan2->user?->nomor_induk,
                        'name' => $pendaftaran->dosenUsulan2->user?->name,
                        'email' => $pendaftaran->dosenUsulan2->user?->email,
                    ]
                    : null,
            ],

            'dosen_pembimbing' => $pendaftaran->pembimbing?->dosen
                ? [
                    'id' => $pendaftaran->pembimbing->dosen->id,
                    'nomor_induk' => $pendaftaran->pembimbing->dosen->user?->nomor_induk,
                    'name' => $pendaftaran->pembimbing->dosen->user?->name,
                    'email' => $pendaftaran->pembimbing->dosen->user?->email,
                ]
                : null,

            'dokumen' => $pendaftaran->dokumen
                ->map($formatDokumen)
                ->values(),

            'penyelesaian' => $pendaftaran->penyelesaian
                ->map(function ($item) use ($formatDokumen) {
                    return [
                        'id' => $item->id,
                        'tahap' => $item->tahap,
                        'status' => $item->status,
                        'catatan' => $item->catatan,
                        'submitted_at' => $item->submitted_at,
                        'dokumen' => $item->dokumen
                            ->map($formatDokumen)
                            ->values(),
                    ];
                })
                ->values(),

            'perpanjangan' => $pendaftaran->perpanjangan
                ->map(function ($item) use ($formatDokumen) {
                    return [
                        'id' => $item->id,
                        'alasan' => $item->alasan,
                        'durasi_bulan' => $item->durasi_bulan,
                        'status' => $item->status,
                        'catatan' => $item->catatan,
                        'submitted_at' => $item->submitted_at,
                        'dokumen' => $item->dokumen
                            ->map($formatDokumen)
                            ->values(),
                    ];
                })
                ->values(),
        ];

        return response()->json([
            'success' => true,
            'message' => 'Detail pendaftaran KP berhasil diambil.',
            'data' => $data,
        ]);
    }



    /*
    * Menyetujui pendaftaran KP.
    */
    public function approve(Request $request, PendaftaranKP $pendaftaran): JsonResponse
    {
        if ($pendaftaran->status !== 'PENDING') {
            return response()->json([
                'success' => false,
                'message' => 'Pendaftaran KP ini tidak sedang menunggu verifikasi.',
            ], 409);
        }

        $dokumenKurang = array_values(array_diff(
            \App\Http\Controllers\DokumenKPController::JENIS_WAJIB,
            $pendaftaran->dokumen()->pluck('jenis')->all()
        ));

        if ($dokumenKurang !== []) {
            return response()->json([
                'success' => false,
                'message' => 'Dokumen wajib belum lengkap, pendaftaran belum dapat disetujui.',
                'data' => ['dokumen_kurang' => $dokumenKurang],
            ], 409);
        }

        $periodeDefault = KpSettings::getPeriodeBimbingan();
        $pendaftaran->update([
            'status' => 'STAFF_APPROVED',
            'catatan' => null,
            'kartu_bimbingan_mulai' => $pendaftaran->kartu_bimbingan_mulai ?? $periodeDefault['tanggalMulai'],
            'kartu_bimbingan_selesai' => $pendaftaran->kartu_bimbingan_selesai ?? $periodeDefault['tanggalSelesai'],
        ]);

        $pendaftaran->load([
            'mahasiswa.user',
            'dosenUsulan1.user',
            'dosenUsulan2.user',
            'pembimbing.dosen.user',
        ]);

        $formatDosen = function ($dosen) {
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

        return response()->json([
            'success' => true,
            'message' => 'Pendaftaran KP berhasil disetujui.',
            'data' => [
                'id' => $pendaftaran->id,
                'status' => $pendaftaran->status,
                'catatan' => $pendaftaran->catatan,
                'submitted_at' => $pendaftaran->submitted_at,

                'mahasiswa' => [
                    'id' => $pendaftaran->mahasiswa->id,
                    'nomor_induk' => $pendaftaran->mahasiswa->user->nomor_induk,
                    'name' => $pendaftaran->mahasiswa->user->name,
                    'email' => $pendaftaran->mahasiswa->user->email,
                ],

                'data_pribadi' => [
                    'alamat' => $pendaftaran->alamat,
                    'tempat_lahir' => $pendaftaran->tempat_lahir,
                    'tanggal_lahir' => $pendaftaran->tanggal_lahir
                        ? \Illuminate\Support\Carbon::parse($pendaftaran->tanggal_lahir)->format('Y-m-d')
                        : null,
                    'email_widyatama' => $pendaftaran->email_widyatama,
                    'nomor_telepon' => $pendaftaran->nomor_telepon,
                    'ipk' => $pendaftaran->ipk,
                ],

                'data_kp' => [
                    'judul_kp' => $pendaftaran->judul_kp,
                    'jenis_kp' => $pendaftaran->jenis_kp,
                    'angkatan' => $pendaftaran->angkatan,
                ],

                'perusahaan' => [
                    'nama' => $pendaftaran->nama_perusahaan,
                    'bidang_usaha' => $pendaftaran->bidang_usaha,
                    'alamat' => $pendaftaran->alamat_perusahaan,
                    'kota' => $pendaftaran->kota,
                    'kontak' => $pendaftaran->kontak_perusahaan,
                    'pembimbing_lapangan' => $pendaftaran->pembimbing_lapangan,
                ],

                'dosen_usulan' => [
                    'dosen_1' => $formatDosen($pendaftaran->dosenUsulan1),
                    'dosen_2' => $formatDosen($pendaftaran->dosenUsulan2),
                ],

                'dosen_pembimbing' => $formatDosen(
                    $pendaftaran->pembimbing?->dosen
                ),
            ],
        ]);
    }


    /*
    * Menolak pendaftaran KP.
    */
    public function reject(Request $request, PendaftaranKP $pendaftaran): JsonResponse
    {
        if ($pendaftaran->status !== 'PENDING') {
            return response()->json([
                'success' => false,
                'message' => 'Pendaftaran KP ini tidak sedang menunggu verifikasi.',
            ], 409);
        }

        $validated = $request->validate([
            'catatan' => ['required', 'string', 'max:1000'],
        ]);

        $pendaftaran->update([
            'status' => 'REJECTED',
            'catatan' => $validated['catatan'],
        ]);

        $pendaftaran->load([
            'mahasiswa.user',
            'dosenUsulan1.user',
            'dosenUsulan2.user',
            'pembimbing.dosen.user',
        ]);

        $formatDosen = function ($dosen) {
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

        return response()->json([
            'success' => true,
            'message' => 'Pendaftaran KP berhasil ditolak.',
            'data' => [
                'id' => $pendaftaran->id,
                'status' => $pendaftaran->status,
                'catatan' => $pendaftaran->catatan,
                'submitted_at' => $pendaftaran->submitted_at,

                'mahasiswa' => [
                    'id' => $pendaftaran->mahasiswa->id,
                    'nomor_induk' => $pendaftaran->mahasiswa->user->nomor_induk,
                    'name' => $pendaftaran->mahasiswa->user->name,
                    'email' => $pendaftaran->mahasiswa->user->email,
                ],

                'data_pribadi' => [
                    'alamat' => $pendaftaran->alamat,
                    'tempat_lahir' => $pendaftaran->tempat_lahir,
                    'tanggal_lahir' => $pendaftaran->tanggal_lahir
                        ? \Illuminate\Support\Carbon::parse($pendaftaran->tanggal_lahir)->format('Y-m-d')
                        : null,
                    'email_widyatama' => $pendaftaran->email_widyatama,
                    'nomor_telepon' => $pendaftaran->nomor_telepon,
                    'ipk' => $pendaftaran->ipk,
                ],

                'data_kp' => [
                    'judul_kp' => $pendaftaran->judul_kp,
                    'jenis_kp' => $pendaftaran->jenis_kp,
                    'angkatan' => $pendaftaran->angkatan,
                ],

                'perusahaan' => [
                    'nama' => $pendaftaran->nama_perusahaan,
                    'bidang_usaha' => $pendaftaran->bidang_usaha,
                    'alamat' => $pendaftaran->alamat_perusahaan,
                    'kota' => $pendaftaran->kota,
                    'kontak' => $pendaftaran->kontak_perusahaan,
                    'pembimbing_lapangan' => $pendaftaran->pembimbing_lapangan,
                ],

                'dosen_usulan' => [
                    'dosen_1' => $formatDosen($pendaftaran->dosenUsulan1),
                    'dosen_2' => $formatDosen($pendaftaran->dosenUsulan2),
                ],

                'dosen_pembimbing' => $formatDosen(
                    $pendaftaran->pembimbing?->dosen
                ),
            ],
        ]);
    }

    /**
     * Menyimpan atau memperbarui periode Kartu Bimbingan KP oleh Staff.
     */
    public function saveKartuBimbinganPeriod(
        Request $request,
        PendaftaranKP $pendaftaran
    ): JsonResponse {
        $validated = $request->validate([
            'tanggal_mulai' => ['required', 'date_format:Y-m-d'],
            'tanggal_selesai' => ['required', 'date_format:Y-m-d', 'after_or_equal:tanggal_mulai'],
        ]);

        if (!in_array($pendaftaran->status, ['APPROVED', 'COMPLETED'], true)) {
            return response()->json([
                'success' => false,
                'message' => 'Periode Kartu Bimbingan hanya dapat diatur setelah pembimbing ditetapkan.',
            ], 409);
        }

        $pendaftaran->update([
            'kartu_bimbingan_mulai' => $validated['tanggal_mulai'],
            'kartu_bimbingan_selesai' => $validated['tanggal_selesai'],
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Periode Kartu Bimbingan KP berhasil disimpan.',
            'data' => [
                'tanggalMulai' => $pendaftaran->kartu_bimbingan_mulai->format('Y-m-d'),
                'tanggalSelesai' => $pendaftaran->kartu_bimbingan_selesai->format('Y-m-d'),
                'updatedAt' => $pendaftaran->updated_at?->toIso8601String(),
            ],
        ]);
    }

    public function getPeriodeBimbinganSettings(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => KpSettings::getPeriodeBimbingan(),
        ]);
    }

    public function savePeriodeBimbinganSettings(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'tanggal_mulai' => ['required', 'date_format:Y-m-d'],
            'tanggal_selesai' => ['required', 'date_format:Y-m-d', 'after_or_equal:tanggal_mulai'],
        ]);

        $saved = KpSettings::savePeriodeBimbingan(
            $validated['tanggal_mulai'],
            $validated['tanggal_selesai']
        );

        return response()->json([
            'success' => true,
            'message' => 'Periode default Kartu Bimbingan KP berhasil disimpan.',
            'data' => $saved,
        ]);
    }

    public function getAnnouncements(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'message' => 'Pengumuman KP berhasil diambil.',
            'data' => KpSettings::getAnnouncements(),
        ]);
    }

    public function createAnnouncement(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'body' => ['required', 'string', 'max:5000'],
            'at' => ['nullable', 'date_format:Y-m-d'],
        ]);

        $created = KpSettings::createAnnouncement(
            $validated['title'],
            $validated['body'],
            $validated['at'] ?? null,
        );

        return response()->json([
            'success' => true,
            'message' => 'Pengumuman KP berhasil ditambahkan.',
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

        $updated = KpSettings::updateAnnouncement(
            $id,
            $validated['title'],
            $validated['body'],
            $validated['at'] ?? null,
        );

        if ($updated === null) {
            return response()->json([
                'success' => false,
                'message' => 'Pengumuman KP tidak ditemukan.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'message' => 'Pengumuman KP berhasil diperbarui.',
            'data' => $updated,
        ]);
    }

    public function deleteAnnouncement(string $id): JsonResponse
    {
        if (!KpSettings::deleteAnnouncement($id)) {
            return response()->json([
                'success' => false,
                'message' => 'Pengumuman KP tidak ditemukan.',
            ], 404);
        }

        return response()->json([
            'success' => true,
            'message' => 'Pengumuman KP berhasil dihapus.',
        ]);
    }

    public function bulkGenerateKartuBimbingan(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'tanggal_mulai' => ['nullable', 'date_format:Y-m-d'],
            'tanggal_selesai' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:tanggal_mulai'],
        ]);

        $defaultPeriode = KpSettings::getPeriodeBimbingan();
        $mulai = $validated['tanggal_mulai'] ?? $defaultPeriode['tanggalMulai'];
        $selesai = $validated['tanggal_selesai'] ?? $defaultPeriode['tanggalSelesai'];

        $updatedCount = PendaftaranKP::query()
            ->whereIn('status', ['APPROVED', 'COMPLETED'])
            ->where(function ($q) {
                $q->whereNull('kartu_bimbingan_mulai')
                    ->orWhereNull('kartu_bimbingan_selesai');
            })
            ->update([
                'kartu_bimbingan_mulai' => $mulai,
                'kartu_bimbingan_selesai' => $selesai,
            ]);

        return response()->json([
            'success' => true,
            'message' => $updatedCount > 0
                ? "Kartu Bimbingan KP berhasil di-generate untuk {$updatedCount} mahasiswa."
                : 'Semua mahasiswa KP yang disetujui sudah memiliki periode Kartu Bimbingan.',
            'data' => [
                'updatedCount' => $updatedCount,
                'tanggalMulai' => $mulai,
                'tanggalSelesai' => $selesai,
            ],
        ]);
    }


    /*
     * Menentukan atau mengubah dosen pembimbing KP oleh Kaprodi/Sekprodi.
     */
    public function assignPembimbing(
        Request $request,
        PendaftaranKP $pendaftaran
    ): JsonResponse {
        $validated = $request->validate([
            'dosen_id' => [
                'required',
                'integer',
                'exists:dosens,id', new DosenAktif(),
            ],
        ]);

        if (!in_array($pendaftaran->status, ['STAFF_APPROVED', 'APPROVED', 'REJECTED'], true)) {
            return response()->json([
                'success' => false,
                'message' => 'Dosen pembimbing hanya dapat ditentukan setelah berkas disetujui Staff.',
            ], 409);
        }

        $kuotaMaksimal = 4;
        $jumlahBimbinganAktif = \App\Models\PembimbingKP::where('dosen_id', $validated['dosen_id'])
            ->where('pendaftaran_kp_id', '!=', $pendaftaran->id)
            ->whereHas('pendaftaranKP', fn ($q) => $q->where('status', 'APPROVED'))
            ->count();

        if ($jumlahBimbinganAktif >= $kuotaMaksimal) {
            return response()->json([
                'success' => false,
                'message' => "Kuota dosen pembimbing KP sudah penuh ({$jumlahBimbinganAktif}/{$kuotaMaksimal}).",
            ], 409);
        }

        $pendaftaran->pembimbing()->updateOrCreate(
            ['pendaftaran_kp_id' => $pendaftaran->id],
            ['dosen_id' => $validated['dosen_id']]
        );

        $pendaftaran->update([
            'status' => 'APPROVED',
            'catatan' => null,
        ]);

        $pendaftaran->load([
            'mahasiswa.user',
            'dosenUsulan1.user',
            'dosenUsulan2.user',
            'pembimbing.dosen.user',
        ]);

        $formatDosen = function ($dosen) {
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

        return response()->json([
            'success' => true,
            'message' => 'Dosen pembimbing KP berhasil ditentukan.',
            'data' => [
                'id' => $pendaftaran->id,
                'status' => $pendaftaran->status,
                'catatan' => $pendaftaran->catatan,
                'submitted_at' => $pendaftaran->submitted_at,

                'mahasiswa' => [
                    'id' => $pendaftaran->mahasiswa->id,
                    'nomor_induk' => $pendaftaran->mahasiswa->user->nomor_induk,
                    'name' => $pendaftaran->mahasiswa->user->name,
                    'email' => $pendaftaran->mahasiswa->user->email,
                ],

                'data_pribadi' => [
                    'alamat' => $pendaftaran->alamat,
                    'tempat_lahir' => $pendaftaran->tempat_lahir,
                    'tanggal_lahir' => $pendaftaran->tanggal_lahir
                        ? \Illuminate\Support\Carbon::parse(
                            $pendaftaran->tanggal_lahir
                        )->format('Y-m-d')
                        : null,
                    'email_widyatama' => $pendaftaran->email_widyatama,
                    'nomor_telepon' => $pendaftaran->nomor_telepon,
                    'ipk' => $pendaftaran->ipk,
                ],

                'data_kp' => [
                    'judul_kp' => $pendaftaran->judul_kp,
                    'jenis_kp' => $pendaftaran->jenis_kp,
                    'angkatan' => $pendaftaran->angkatan,
                ],

                'perusahaan' => [
                    'nama' => $pendaftaran->nama_perusahaan,
                    'bidang_usaha' => $pendaftaran->bidang_usaha,
                    'alamat' => $pendaftaran->alamat_perusahaan,
                    'kota' => $pendaftaran->kota,
                    'kontak' => $pendaftaran->kontak_perusahaan,
                    'pembimbing_lapangan' => $pendaftaran->pembimbing_lapangan,
                ],

                'dosen_usulan' => [
                    'dosen_1' => $formatDosen($pendaftaran->dosenUsulan1),
                    'dosen_2' => $formatDosen($pendaftaran->dosenUsulan2),
                ],

                'dosen_pembimbing' => $formatDosen(
                    $pendaftaran->pembimbing?->dosen
                ),
            ],
        ]);
    }

    /**
     * Menolak penetapan/pendaftaran KP oleh Kaprodi/Sekprodi.
     */
    public function rejectByProdi(
        Request $request,
        PendaftaranKP $pendaftaran
    ): JsonResponse {
        if (!in_array($pendaftaran->status, ['STAFF_APPROVED', 'APPROVED', 'REJECTED'], true)) {
            return response()->json([
                'success' => false,
                'message' => 'Pendaftaran KP ini belum disetujui Staff.',
            ], 409);
        }

        $validated = $request->validate([
            'catatan' => ['required', 'string', 'max:1000'],
        ]);

        $pendaftaran->pembimbing()?->delete();

        $pendaftaran->update([
            'status' => 'REJECTED',
            'catatan' => $validated['catatan'],
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Pendaftaran KP ditolak oleh Kaprodi/Sekprodi.',
            'data' => [
                'id' => $pendaftaran->id,
                'status' => $pendaftaran->status,
                'catatan' => $pendaftaran->catatan,
            ],
        ]);
    }


    /**
     * Menampilkan mahasiswa KP yang dibimbing oleh dosen yang sedang login.
     */
    public function indexForDosen(Request $request): JsonResponse
    {
        $user = $request->user();

        $dosen = $user->dosen;

        if (!$dosen) {
            return response()->json([
                'success' => false,
                'message' => 'Data dosen tidak ditemukan.',
            ], 404);
        }

        $pembimbing = $dosen->pembimbingKps()
            ->with([
                'pendaftaranKP.mahasiswa.user',
                'pendaftaranKP.dosenUsulan1.user',
                'pendaftaranKP.dosenUsulan2.user',
            ])
            ->latest()
            ->get();

        $data = $pembimbing->map(function ($item) {
            $pendaftaran = $item->pendaftaranKP;
            $mahasiswa = $pendaftaran->mahasiswa;
            $mahasiswaUser = $mahasiswa->user;

            return [
                'pendaftaran_kp_id' => $pendaftaran->id,

                'mahasiswa' => [
                    'id' => $mahasiswa->id,
                    'nomor_induk' => $mahasiswaUser?->nomor_induk,
                    'name' => $mahasiswaUser?->name,
                    'email' => $mahasiswaUser?->email,
                ],

                'data_kp' => [
                    'judul_kp' => $pendaftaran->judul_kp,
                    'jenis_kp' => $pendaftaran->jenis_kp,
                    'angkatan' => $pendaftaran->angkatan,
                    'status' => $pendaftaran->status,
                ],

                'perusahaan' => [
                    'nama' => $pendaftaran->nama_perusahaan,
                    'bidang_usaha' => $pendaftaran->bidang_usaha,
                    'alamat' => $pendaftaran->alamat_perusahaan,
                    'kota' => $pendaftaran->kota,
                    'kontak' => $pendaftaran->kontak_perusahaan,
                    'pembimbing_lapangan' => $pendaftaran->pembimbing_lapangan,
                ],

                'dosen_usulan' => [
                    'dosen_1' => $pendaftaran->dosenUsulan1
                        ? [
                            'id' => $pendaftaran->dosenUsulan1->id,
                            'nomor_induk' => $pendaftaran->dosenUsulan1->user?->nomor_induk,
                            'name' => $pendaftaran->dosenUsulan1->user?->name,
                            'email' => $pendaftaran->dosenUsulan1->user?->email,
                        ]
                        : null,

                    'dosen_2' => $pendaftaran->dosenUsulan2
                        ? [
                            'id' => $pendaftaran->dosenUsulan2->id,
                            'nomor_induk' => $pendaftaran->dosenUsulan2->user?->nomor_induk,
                            'name' => $pendaftaran->dosenUsulan2->user?->name,
                            'email' => $pendaftaran->dosenUsulan2->user?->email,
                        ]
                        : null,
                ],
            ];
        })->values();

        return response()->json([
            'success' => true,
            'message' => 'Data mahasiswa bimbingan KP berhasil diambil.',
            'data' => $data,
        ]);
    }


    public function showForDosen(
        Request $request,
        PendaftaranKP $pendaftaran
    ): JsonResponse {
        $user = $request->user();

        $dosen = $user->dosen;

        if (!$dosen) {
            return response()->json([
                'success' => false,
                'message' => 'Data dosen tidak ditemukan.',
            ], 404);
        }

        $pendaftaran->load([
            'mahasiswa.user',
            'dosenUsulan1.user',
            'dosenUsulan2.user',
            'pembimbing.dosen.user',
        ]);

        $pembimbing = $pendaftaran->pembimbing;

        // Pastikan pendaftaran ini memang dibimbing oleh dosen yang sedang login.
        if (!$pembimbing || $pembimbing->dosen_id !== $dosen->id) {
            return response()->json([
                'success' => false,
                'message' => 'Kamu tidak memiliki akses ke pendaftaran KP ini.',
            ], 403);
        }

        $mahasiswa = $pendaftaran->mahasiswa;
        $mahasiswaUser = $mahasiswa->user;

        return response()->json([
            'success' => true,
            'message' => 'Detail mahasiswa bimbingan KP berhasil diambil.',
            'data' => [
                'pendaftaran_kp_id' => $pendaftaran->id,

                'mahasiswa' => [
                    'id' => $mahasiswa->id,
                    'nomor_induk' => $mahasiswaUser->nomor_induk,
                    'name' => $mahasiswaUser->name,
                    'email' => $mahasiswaUser->email,
                ],

                'data_pribadi' => [
                'alamat' => $pendaftaran->alamat,
                'tempat_lahir' => $pendaftaran->tempat_lahir,
                'tanggal_lahir' => $pendaftaran->tanggal_lahir?->format('Y-m-d'),
                'email_widyatama' => $pendaftaran->email_widyatama,
                'nomor_telepon' => $pendaftaran->nomor_telepon,
                'ipk' => $pendaftaran->ipk,
                ],

                'data_kp' => [
                    'judul_kp' => $pendaftaran->judul_kp,
                    'jenis_kp' => $pendaftaran->jenis_kp,
                    'angkatan' => $pendaftaran->angkatan,
                    'status' => $pendaftaran->status,
                    'catatan' => $pendaftaran->catatan,
                    'submitted_at' => $pendaftaran->submitted_at,
                ],

                'perusahaan' => [
                    'nama' => $pendaftaran->nama_perusahaan,
                    'bidang_usaha' => $pendaftaran->bidang_usaha,
                    'alamat' => $pendaftaran->alamat_perusahaan,
                    'kota' => $pendaftaran->kota,
                    'kontak' => $pendaftaran->kontak_perusahaan,
                    'pembimbing_lapangan' => $pendaftaran->pembimbing_lapangan,
                ],

                'dosen_usulan' => [
                    'dosen_1' => $pendaftaran->dosenUsulan1
                        ? [
                            'id' => $pendaftaran->dosenUsulan1->id,
                            'nomor_induk' => $pendaftaran->dosenUsulan1->user?->nomor_induk,
                            'name' => $pendaftaran->dosenUsulan1->user?->name,
                            'email' => $pendaftaran->dosenUsulan1->user?->email,
                        ]
                        : null,

                    'dosen_2' => $pendaftaran->dosenUsulan2
                        ? [
                            'id' => $pendaftaran->dosenUsulan2->id,
                            'nomor_induk' => $pendaftaran->dosenUsulan2->user?->nomor_induk,
                            'name' => $pendaftaran->dosenUsulan2->user?->name,
                            'email' => $pendaftaran->dosenUsulan2->user?->email,
                        ]
                        : null,
                ],

                'dosen_pembimbing' => $pembimbing->dosen
                    ? [
                        'id' => $pembimbing->dosen->id,
                        'nomor_induk' => $pembimbing->dosen->user?->nomor_induk,
                        'name' => $pembimbing->dosen->user?->name,
                        'email' => $pembimbing->dosen->user?->email,
                    ]
                    : null,
            ],
        ]);
    }

    /**
     * Snapshot gabungan dashboard & halaman KP Dosen (advisees, logbooks, grade, canGrade).
     * Query opsional: ?scope=self|all (all hanya untuk kaprodi/sekprodi).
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

        $validated = $request->validate([
            'scope' => ['nullable', 'in:self,all'],
        ]);

        $isProdi = $user->hasAnyRole(['kaprodi', 'sekprodi']);
        $requestedScope = $validated['scope'] ?? 'self';

        if ($requestedScope === 'all' && !$isProdi) {
            return response()->json([
                'success' => false,
                'message' => 'Kamu tidak memiliki akses ke seluruh data bimbingan.',
            ], 403);
        }

        $dosen = $user->dosen;
        $includeAll = $requestedScope === 'all' || ($isProdi && !$dosen);

        if (!$includeAll && !$dosen) {
            return response()->json([
                'success' => false,
                'message' => 'Data dosen tidak ditemukan.',
            ], 404);
        }

        $pendaftarans = PendaftaranKP::query()
            ->select([
                'id',
                'mahasiswa_id',
                'alamat',
                'email_widyatama',
                'nomor_telepon',
                'judul_kp',
                'jenis_kp',
                'nama_perusahaan',
                'bidang_usaha',
                'alamat_perusahaan',
                'kota',
                'kontak_perusahaan',
                'pembimbing_lapangan',
                'status',
                'kartu_bimbingan_mulai',
                'kartu_bimbingan_selesai',
                'created_at',
            ])
            ->whereIn('status', ['APPROVED', 'COMPLETED'])
            ->when(
                !$includeAll,
                fn ($q) => $q->whereIn(
                    'id',
                    PembimbingKP::query()
                        ->where('dosen_id', $dosen->id)
                        ->select('pendaftaran_kp_id')
                ),
                fn ($q) => $q->whereHas('pembimbing')
            )
            ->with([
                'mahasiswa:id,user_id',
                'mahasiswa.user:id,name,nomor_induk,email',
                'pembimbing:id,pendaftaran_kp_id,dosen_id,created_at',
                'pembimbing.dosen:id,user_id,is_active',
                'pembimbing.dosen.user:id,name,signature_path,use_signature_form_nilai',
                'penilaian:id,pendaftaran_kp_id,skema_penilaian_id,nilai_komponen,nilai_akhir,huruf,status,form_nilai_status,catatan,batas_waktu_bimbingan,signed_by_kaprodi,kaprodi_signed_at,finalized_at,updated_at',
                'penilaian.skema:id,kode',
                'penyelesaian:id,pendaftaran_kp_id,tahap,status,catatan,dosen_confirmed_at,submitted_at',
                'penyelesaian.dokumen:id,documentable_type,documentable_id,jenis,nama_file',
                'perpanjangan' => fn ($q) => $q
                    ->select(['id', 'pendaftaran_kp_id', 'alasan', 'durasi_bulan', 'status', 'catatan', 'submitted_at'])
                    ->latest('id'),
                'logbook' => fn ($q) => $q
                    ->select([
                        'id',
                        'pendaftaran_kp_id',
                        'tanggal',
                        'bidang_kerja',
                        'deskripsi_kegiatan',
                        'proses_penyelesaian',
                        'luaran_hasil',
                        'nama_pic',
                        'status',
                        'paraf_applied',
                        'catatan',
                        'verified_at',
                        'created_at',
                    ])
                    ->orderByRaw("CASE WHEN status = 'PENDING' THEN 0 ELSE 1 END")
                    ->orderByDesc('created_at')
                    ->orderByDesc('id'),
            ])
            ->orderByDesc(
                PembimbingKP::query()
                    ->select('created_at')
                    ->whereColumn('pembimbing_kps.pendaftaran_kp_id', 'pendaftaran_kps.id')
                    ->limit(1)
            )
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get();

        $advisees = [];
        $logbooks = [];
        $dosenSigCache = [];
        $kaprodiSigCache = [];

        $resolveSignatureDataUrl = static function (?string $path): ?string {
            if (!$path || !\Illuminate\Support\Facades\Storage::disk('local')->exists($path)) {
                return null;
            }
            return 'data:image/png;base64,' . base64_encode(
                (string) \Illuminate\Support\Facades\Storage::disk('local')->get($path)
            );
        };

        foreach ($pendaftarans as $pendaftaran) {
            $mahasiswaUser = $pendaftaran->mahasiswa?->user;
            $nim = $mahasiswaUser?->nomor_induk ?? '';
            $studentName = $mahasiswaUser?->name ?? '-';
            $email = $pendaftaran->email_widyatama ?: ($mahasiswaUser?->email ?? '-');
            $phone = $pendaftaran->nomor_telepon ?: '-';
            $company = $pendaftaran->nama_perusahaan ?: '-';
            $assignedDosen = $pendaftaran->pembimbing?->dosen?->user?->name;

            $tahap1 = $pendaftaran->penyelesaian->firstWhere('tahap', 1);
            $tahap2 = $pendaftaran->penyelesaian->firstWhere('tahap', 2);
            $c1Status = $tahap1?->status;
            $c2Status = $tahap2?->status;

            $stage1Approved =
                $c1Status === 'APPROVED' ||
                in_array($c2Status, ['PENDING', 'APPROVED', 'COMPLETED'], true) ||
                $pendaftaran->status === 'COMPLETED';

            $c2Dokumen = $tahap2?->dokumen?->keyBy('jenis');
            $stage2Submitted = $tahap2 !== null && $tahap2->dokumen->isNotEmpty();
            $stage2Approved =
                in_array($c2Status, ['APPROVED', 'COMPLETED'], true) ||
                $pendaftaran->status === 'COMPLETED';

            if (!$stage1Approved) {
                $canGrade = false;
                $gradeLockReason = 'Mahasiswa belum mengajukan atau belum di-ACC Staf untuk Penyelesaian Tahap 1.';
            } elseif (!$stage2Submitted) {
                $canGrade = false;
                $gradeLockReason = 'Mahasiswa belum mengumpulkan berkas Penyelesaian Tahap 2 untuk dikirim ke dosen pembimbing.';
            } elseif (!$stage2Approved) {
                $canGrade = false;
                $gradeLockReason = 'Penyelesaian Tahap 2 belum di-ACC oleh Staf.';
            } else {
                $canGrade = true;
                $gradeLockReason = null;
            }

            $latestExt = $pendaftaran->perpanjangan->first();
            $penilaian = $pendaftaran->penilaian;
            $isRekognisi = $pendaftaran->jenis_kp === 'rekognisi';

            $gradePayload = null;
            if ($penilaian) {
                $dosenUser = $pendaftaran->pembimbing?->dosen?->user;
                $dosenSigDataUrl = null;
                if ($dosenUser && $dosenUser->use_signature_form_nilai && $dosenUser->signature_path) {
                    $dosenSigCache[$dosenUser->id] ??= $resolveSignatureDataUrl($dosenUser->signature_path);
                    $dosenSigDataUrl = $dosenSigCache[$dosenUser->id];
                }

                $kaprodiSigPath = null;
                $kaprodiSigDataUrl = null;
                if ($penilaian->form_nilai_status === 'TERKIRIM_STAF') {
                    $kaprodiKey = $penilaian->signed_by_kaprodi ?: '__default__';
                    if (!array_key_exists($kaprodiKey, $kaprodiSigCache)) {
                        $kaprodiUser = \App\Models\User::query()
                            ->where('is_active', true)
                            ->whereHas('roles', fn ($q) => $q->where('name', 'kaprodi'))
                            ->when(
                                $penilaian->signed_by_kaprodi,
                                fn ($q) => $q->orderByRaw('CASE WHEN name = ? THEN 0 ELSE 1 END', [$penilaian->signed_by_kaprodi])
                            )
                            ->orderBy('id')
                            ->first(['id', 'name', 'signature_path']);
                        $kaprodiSigCache[$kaprodiKey] = [
                            'path' => $kaprodiUser?->signature_path,
                            'data_url' => $resolveSignatureDataUrl($kaprodiUser?->signature_path),
                        ];
                    }
                    $kaprodiSigPath = $kaprodiSigCache[$kaprodiKey]['path'];
                    $kaprodiSigDataUrl = $kaprodiSigCache[$kaprodiKey]['data_url'];
                }

                $skemaKode = $penilaian->skema?->kode;
                $nilaiPerKode = collect($penilaian->nilai_komponen ?? [])->pluck('nilai', 'kode');
                $rubric = $skemaKode === 'kp-2019'
                    ? [
                        'bimbinganTataTulis' => $nilaiPerKode['bimbingan_tata_tulis'] ?? null,
                        'presentasiHasil' => $nilaiPerKode['presentasi'] ?? null,
                    ]
                    : [
                        'komunikasi' => $nilaiPerKode['komunikasi'] ?? null,
                        'problemSolving' => $nilaiPerKode['problem_solving'] ?? null,
                        'adaptasi' => $nilaiPerKode['adaptasi'] ?? null,
                        'berfikirKritis' => $nilaiPerKode['berfikir_kritis'] ?? null,
                        'kerjasamaTim' => $nilaiPerKode['kerjasama_tim'] ?? null,
                        'kreativitas' => $nilaiPerKode['kreativitas'] ?? null,
                    ];

                $pdfVersion = $penilaian->kaprodi_signed_at?->timestamp
                    ?? $penilaian->updated_at?->timestamp
                    ?? time();

                $gradePayload = [
                    'curriculum' => $skemaKode === 'kp-2019' ? '2019' : '2024',
                    'score' => $penilaian->nilai_akhir,
                    'gradeLetter' => $penilaian->huruf,
                    'status' => $penilaian->status,
                    'formNilaiStatus' => $penilaian->form_nilai_status,
                    'rubric' => $rubric,
                    'note' => $penilaian->catatan,
                    'batasWaktuBimbingan' => $penilaian->batas_waktu_bimbingan?->format('Y-m-d')
                        ?? $pendaftaran->kartu_bimbingan_selesai?->format('Y-m-d'),
                    'gradedBy' => $assignedDosen,
                    'gradedAt' => ($penilaian->finalized_at ?? $penilaian->updated_at)?->toIso8601String(),
                    'signedByKaprodi' => $penilaian->signed_by_kaprodi,
                    'kaprodiSignedAt' => $penilaian->kaprodi_signed_at?->toIso8601String(),
                    'dosenSignatureDataUri' => $dosenSigDataUrl,
                    'kaprodi_signature_path' => $kaprodiSigPath,
                    'kaprodi_signature_data_url' => $kaprodiSigDataUrl,
                    'kaprodiSignatureDataUri' => $kaprodiSigDataUrl,
                    'pdf_url' => "/api/kp/dosen/penilaian/{$pendaftaran->id}/pdf?v={$pdfVersion}",
                ];
            }

            $advisees[] = [
                'pendaftaran_kp_id' => $pendaftaran->id,
                'nim' => $nim,
                'name' => $studentName,
                'email' => $email,
                'phone' => $phone,
                'address' => $pendaftaran->alamat ?: '-',
                'company' => $company,
                'field' => $pendaftaran->bidang_usaha ?: '-',
                'company_address' => $pendaftaran->alamat_perusahaan ?: '-',
                'city' => $pendaftaran->kota ?: '-',
                'company_contact' => $pendaftaran->kontak_perusahaan ?: '-',
                'field_supervisor' => $pendaftaran->pembimbing_lapangan ?: '-',
                'title' => $pendaftaran->judul_kp ?: '-',
                'jenis_kp' => $pendaftaran->jenis_kp ?: 'non_rekognisi',
                'jalur_kp' => $isRekognisi ? 'Magang Rekognisi' : 'Magang (Non-Rekognisi)',
                'track_type' => $isRekognisi ? 'REKOGNISI' : 'NON_REKOGNISI',
                'assigned_dosen' => $assignedDosen,
                'reg_status' => $pendaftaran->status,
                'ext_status' => $latestExt?->status ?? 'NONE',
                'ext_submitted_at' => $latestExt?->submitted_at?->toIso8601String(),
                'ext_data' => $latestExt ? [
                    'alasan' => $latestExt->alasan,
                    'durasi_bulan' => (string) $latestExt->durasi_bulan,
                    'catatan' => $latestExt->catatan ?? '',
                ] : null,
                'kartu_bimbingan_period' => ($pendaftaran->kartu_bimbingan_mulai && $pendaftaran->kartu_bimbingan_selesai)
                    ? [
                        'tanggalMulai' => $pendaftaran->kartu_bimbingan_mulai->format('Y-m-d'),
                        'tanggalSelesai' => $pendaftaran->kartu_bimbingan_selesai->format('Y-m-d'),
                    ]
                    : null,
                'c1_status' => $c1Status,
                'c2_status' => $c2Status,
                'c2_data' => $tahap2 ? [
                    'suratTandaTerimaPerpus' => $c2Dokumen?->get('surat_tanda_terima_perpus')?->nama_file ?? '',
                    'suratTandaTerimaPerpusDocId' => $c2Dokumen?->get('surat_tanda_terima_perpus')?->id,
                    'fileScanPerpus' => $c2Dokumen?->get('laporan_kp_final')?->nama_file ?? '',
                    'fileScanPerpusDocId' => $c2Dokumen?->get('laporan_kp_final')?->id,
                ] : null,
                'grade' => $gradePayload,
                'can_grade' => $canGrade,
                'grade_lock_reason' => $gradeLockReason,
            ];

            foreach ($pendaftaran->logbook as $entry) {
                $logbooks[] = [
                    'id' => (string) $entry->id,
                    'pendaftaran_kp_id' => $pendaftaran->id,
                    'nim' => $nim,
                    'student_name' => $studentName,
                    'company' => $company,
                    'tanggal' => $entry->tanggal?->format('Y-m-d') ?? '',
                    'aktivitas' => $entry->deskripsi_kegiatan ?? '',
                    'bidang_kerja' => $entry->bidang_kerja ?? '',
                    'proses_penyelesaian' => $entry->proses_penyelesaian ?? '',
                    'luaran_hasil' => $entry->luaran_hasil ?? '',
                    'status' => $entry->status,
                    'paraf_applied' => (bool) $entry->paraf_applied,
                    'catatan_pembimbing' => $entry->catatan,
                    'verified_at' => $entry->verified_at?->toIso8601String(),
                    'created_at' => $entry->created_at?->toIso8601String(),
                ];
            }
        }

        usort($logbooks, function (array $a, array $b): int {
            $statusCmp = ($a['status'] === 'PENDING' ? 0 : 1) <=> ($b['status'] === 'PENDING' ? 0 : 1);
            if ($statusCmp !== 0) {
                return $statusCmp;
            }
            $tsCmp = strcmp((string) ($b['created_at'] ?? ''), (string) ($a['created_at'] ?? ''));
            if ($tsCmp !== 0) {
                return $tsCmp;
            }
            return ((int) $b['id']) <=> ((int) $a['id']);
        });

        $nilaiAdvisees = array_values(array_filter(
            $advisees,
            static fn (array $item): bool => (bool) ($item['can_grade'] ?? false) || !empty($item['grade']['gradeLetter'])
        ));

        return response()->json([
            'success' => true,
            'message' => 'Snapshot dashboard dosen KP berhasil diambil.',
            'data' => [
                'advisees' => $advisees,
                'nilai_advisees' => $nilaiAdvisees,
                'logbooks' => $logbooks,
                'announcements' => [],
            ],
            'meta' => [
                'scope' => $includeAll ? 'all' : 'self',
                'user_is_active' => (bool) $user->is_active,
                'dosen_is_active' => $dosen ? (bool) $dosen->is_active : null,
            ],
        ]);
    }
}