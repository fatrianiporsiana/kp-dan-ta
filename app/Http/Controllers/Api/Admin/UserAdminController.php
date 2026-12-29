<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Dosen;
use App\Models\Mahasiswa;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Pengelolaan role akun, khusus super admin.
 *
 * Aturan:
 *  - Role mahasiswa tidak boleh digabung dengan role lain.
 *  - Role dosen boleh digabung dengan sekprodi dan/atau kaprodi, karena kaprodi dan
 *    sekprodi juga dosen yang bisa menjadi pembimbing dan penguji. Dosen tidak boleh
 *    digabung dengan staff.
 *  - Staff, sekprodi, dan kaprodi boleh digabung satu sama lain.
 *  - Role super_admin tidak dapat diberikan atau diubah lewat API (hanya lewat
 *    perintah artisan akun:buat-superadmin).
 *  - Profil mahasiswa/dosen dibuat otomatis saat role-nya diberikan dan tidak dihapus
 *    ketika role dicabut.
 */
class UserAdminController extends Controller
{
    private const ROLE_DAPAT_DIATUR = ['mahasiswa', 'dosen', 'staff', 'sekprodi', 'kaprodi'];

    /** Kaprodi dan sekprodi juga dosen (bisa menjadi pembimbing dan penguji). */
    private const ROLE_BOLEH_DENGAN_DOSEN = ['dosen', 'sekprodi', 'kaprodi'];

    /**
     * Daftar akun beserta role-nya.
     * Query opsional: ?q=, ?role=, ?is_active=1|0, ?per_page= (1-100, default 20), ?page=
     */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'q' => ['nullable', 'string', 'max:100'],
            'role' => ['nullable', Rule::in([...self::ROLE_DAPAT_DIATUR, 'super_admin'])],
            'is_active' => ['nullable', 'boolean'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $query = User::query()
            ->with('roles:id,name')
            ->orderBy('name')
            ->orderBy('id');

        if (!empty($validated['q'])) {
            $like = '%' . addcslashes($validated['q'], '%_\\') . '%';

            $query->where(function ($cari) use ($like) {
                $cari->where('name', 'like', $like)
                    ->orWhere('email', 'like', $like)
                    ->orWhere('nomor_induk', 'like', $like);
            });
        }

        if (!empty($validated['role'])) {
            $query->whereHas('roles', fn ($role) => $role->where('name', $validated['role']));
        }

        if ($request->has('is_active') && $request->query('is_active') !== null) {
            $query->where('is_active', $request->boolean('is_active'));
        }

        $halaman = $query->paginate($validated['per_page'] ?? 20);

        return response()->json([
            'success' => true,
            'message' => 'Data akun berhasil diambil.',
            'data' => $halaman->getCollection()
                ->map(fn (User $user) => $this->bentuk($user))
                ->values()
                ->all(),
            'meta' => [
                'current_page' => $halaman->currentPage(),
                'per_page' => $halaman->perPage(),
                'total' => $halaman->total(),
                'last_page' => $halaman->lastPage(),
            ],
        ]);
    }

    /**
     * Menetapkan seluruh role sebuah akun (menggantikan role yang ada).
     * Body: { "roles": ["staff", "sekprodi"] }  (boleh kosong untuk mencabut semua role)
     */
    public function updateRoles(Request $request, User $user): JsonResponse
    {
        $validated = $request->validate([
            'roles' => ['present', 'array', 'max:3'],
            'roles.*' => ['string', 'distinct', Rule::in(self::ROLE_DAPAT_DIATUR)],
        ]);

        if ($user->hasRole('super_admin')) {
            return response()->json([
                'success' => false,
                'message' => 'Role akun super admin tidak dapat diubah lewat API.',
            ], 403);
        }

        $namaRole = array_values($validated['roles']);

        if (in_array('mahasiswa', $namaRole, true) && count($namaRole) > 1) {
            throw ValidationException::withMessages([
                'roles' => ['Role mahasiswa tidak dapat digabung dengan role lain.'],
            ]);
        }

        if (in_array('dosen', $namaRole, true) && array_diff($namaRole, self::ROLE_BOLEH_DENGAN_DOSEN) !== []) {
            throw ValidationException::withMessages([
                'roles' => ['Role dosen hanya dapat digabung dengan role sekprodi atau kaprodi.'],
            ]);
        }

        if (in_array('mahasiswa', $namaRole, true) && $user->dosen()->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'Akun ini sudah memiliki profil dosen.',
            ], 409);
        }

        if (in_array('dosen', $namaRole, true) && $user->mahasiswa()->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'Akun ini sudah memiliki profil mahasiswa.',
            ], 409);
        }

        $roles = Role::whereIn('name', $namaRole)->get();

        if ($roles->count() !== count($namaRole)) {
            return response()->json([
                'success' => false,
                'message' => 'Role belum tersedia di database.',
            ], 422);
        }

        DB::transaction(function () use ($user, $roles, $namaRole) {
            $user->roles()->sync($roles->pluck('id')->all());

            if (in_array('mahasiswa', $namaRole, true)) {
                Mahasiswa::firstOrCreate(['user_id' => $user->id]);
            }

            if (in_array('dosen', $namaRole, true)) {
                Dosen::firstOrCreate(['user_id' => $user->id]);
            }
        });

        return response()->json([
            'success' => true,
            'message' => 'Role akun berhasil diperbarui.',
            'data' => $this->bentuk($user->fresh('roles')) + [
                'mahasiswa_id' => $user->mahasiswa()->value('id'),
                'dosen_id' => $user->dosen()->value('id'),
            ],
        ]);
    }

    /**
     * Mengaktifkan atau menonaktifkan akun (khusus super admin).
     * Body: { "is_active": true|false }
     */
    public function updateStatus(Request $request, User $user): JsonResponse
    {
        $validated = $request->validate([
            'is_active' => ['required', 'boolean'],
        ]);

        if ($user->hasRole('super_admin')) {
            return response()->json([
                'success' => false,
                'message' => 'Status akun super admin tidak dapat diubah lewat API.',
            ], 403);
        }

        $aktif = (bool) $validated['is_active'];
        $user->forceFill(['is_active' => $aktif])->save();

        if (!$aktif) {
            $user->tokens()->delete();
        }

        return response()->json([
            'success' => true,
            'message' => $aktif ? 'Akun berhasil diaktifkan.' : 'Akun berhasil dinonaktifkan.',
            'data' => $this->bentuk($user->fresh('roles')),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function bentuk(User $user): array
    {
        return [
            'id' => $user->id,
            'name' => $user->name,
            'nomor_induk' => $user->nomor_induk,
            'email' => $user->email,
            'is_active' => (bool) $user->is_active,
            'roles' => $user->roles->pluck('name')->sort()->values()->all(),
        ];
    }
}
