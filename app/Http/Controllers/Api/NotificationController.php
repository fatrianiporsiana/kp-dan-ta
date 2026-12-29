<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Facades\Schema;

/**
 * Notifikasi dalam aplikasi milik pengguna yang sedang login.
 */
class NotificationController extends Controller
{
    /**
     * Daftar notifikasi milik user login:
     * belum dibaca di atas, lalu created_at DESC, id DESC.
     * Query opsional: ?status=unread|read, ?per_page= (1-100, default 20)
     */
    public function index(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['nullable', 'in:unread,read'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $perPage = (int) ($validated['per_page'] ?? 20);

        if (!$this->tabelTersedia()) {
            return response()->json([
                'success' => true,
                'message' => 'Data notifikasi berhasil diambil.',
                'data' => [],
                'meta' => [
                    'current_page' => 1,
                    'per_page' => $perPage,
                    'total' => 0,
                    'last_page' => 1,
                    'unread_count' => 0,
                ],
            ]);
        }

        $user = $request->user();
        $query = DatabaseNotification::query()
            ->where('notifiable_type', $user->getMorphClass())
            ->where('notifiable_id', $user->getKey());

        if (($validated['status'] ?? null) === 'unread') {
            $query->whereNull('read_at');
        } elseif (($validated['status'] ?? null) === 'read') {
            $query->whereNotNull('read_at');
        }

        $query->orderByRaw('CASE WHEN read_at IS NULL THEN 0 ELSE 1 END')
            ->orderByDesc('created_at')
            ->orderByDesc('id');

        $halaman = $query->paginate($perPage);

        $unreadCount = DatabaseNotification::query()
            ->where('notifiable_type', $user->getMorphClass())
            ->where('notifiable_id', $user->getKey())
            ->whereNull('read_at')
            ->count();

        return response()->json([
            'success' => true,
            'message' => 'Data notifikasi berhasil diambil.',
            'data' => $halaman->getCollection()
                ->map(fn (DatabaseNotification $notifikasi) => $this->bentuk($notifikasi))
                ->values()
                ->all(),
            'meta' => [
                'current_page' => $halaman->currentPage(),
                'per_page' => $halaman->perPage(),
                'total' => $halaman->total(),
                'last_page' => $halaman->lastPage(),
                'unread_count' => $unreadCount,
            ],
        ]);
    }

    /**
     * Jumlah notifikasi yang belum dibaca (untuk badge).
     */
    public function unreadCount(Request $request): JsonResponse
    {
        if (!$this->tabelTersedia()) {
            return response()->json([
                'success' => true,
                'message' => 'Jumlah notifikasi belum dibaca berhasil diambil.',
                'data' => ['unread_count' => 0],
            ]);
        }

        $user = $request->user();
        $unreadCount = DatabaseNotification::query()
            ->where('notifiable_type', $user->getMorphClass())
            ->where('notifiable_id', $user->getKey())
            ->whereNull('read_at')
            ->count();

        return response()->json([
            'success' => true,
            'message' => 'Jumlah notifikasi belum dibaca berhasil diambil.',
            'data' => [
                'unread_count' => $unreadCount,
            ],
        ]);
    }

    public function markRead(Request $request, string $id): JsonResponse
    {
        if (!$this->tabelTersedia()) {
            return $this->tidakDitemukan();
        }

        $notifikasi = $this->milikSendiri($request, $id);

        if (!$notifikasi) {
            return $this->tidakDitemukan();
        }

        $notifikasi->markAsRead();

        return response()->json([
            'success' => true,
            'message' => 'Notifikasi ditandai sudah dibaca.',
            'data' => $this->bentuk($notifikasi->fresh() ?? $notifikasi),
        ]);
    }

    public function markAllRead(Request $request): JsonResponse
    {
        if (!$this->tabelTersedia()) {
            return response()->json([
                'success' => true,
                'message' => 'Semua notifikasi ditandai sudah dibaca.',
                'data' => ['diperbarui' => 0],
            ]);
        }

        $user = $request->user();

        $jumlah = DatabaseNotification::query()
            ->where('notifiable_type', $user->getMorphClass())
            ->where('notifiable_id', $user->getKey())
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return response()->json([
            'success' => true,
            'message' => 'Semua notifikasi ditandai sudah dibaca.',
            'data' => ['diperbarui' => $jumlah],
        ]);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        if (!$this->tabelTersedia()) {
            return $this->tidakDitemukan();
        }

        $notifikasi = $this->milikSendiri($request, $id);

        if (!$notifikasi) {
            return $this->tidakDitemukan();
        }

        $notifikasi->delete();

        return response()->json([
            'success' => true,
            'message' => 'Notifikasi berhasil dihapus.',
        ]);
    }

    private function tabelTersedia(): bool
    {
        try {
            return Schema::hasTable('notifications');
        } catch (\Throwable) {
            return false;
        }
    }

    private function milikSendiri(Request $request, string $id): ?DatabaseNotification
    {
        $user = $request->user();

        return DatabaseNotification::query()
            ->where('notifiable_type', $user->getMorphClass())
            ->where('notifiable_id', $user->getKey())
            ->where('id', $id)
            ->first();
    }

    private function tidakDitemukan(): JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => 'Notifikasi tidak ditemukan.',
        ], 404);
    }

    /**
     * @return array<string, mixed>
     */
    private function bentuk(DatabaseNotification $notifikasi): array
    {
        $data = (array) $notifikasi->data;

        return [
            'id' => $notifikasi->id,
            'aksi' => $data['aksi'] ?? null,
            'judul' => $data['judul'] ?? null,
            'pesan' => $data['pesan'] ?? null,
            'modul' => $data['modul'] ?? null,
            'rujukan' => $data['rujukan'] ?? null,
            'dibaca' => $notifikasi->read_at !== null,
            'read_at' => $notifikasi->read_at,
            'created_at' => $notifikasi->created_at,
        ];
    }
}
