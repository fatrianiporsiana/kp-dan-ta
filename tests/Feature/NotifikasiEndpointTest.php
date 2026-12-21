<?php

namespace Tests\Feature;

use App\Models\User;
use App\Support\Notifier;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class NotifikasiEndpointTest extends TestCase
{
    use RefreshDatabase;

    private function buat(User $user, string $judul): void
    {
        Notifier::kirim($user, 'tes.aksi', $judul, "Pesan {$judul}", 'kp', 'pendaftaran_kp', 1);
    }

    private function cari(User $user, string $judul): DatabaseNotification
    {
        return $user->notifications()->get()
            ->first(fn ($notifikasi) => $notifikasi->data['judul'] === $judul);
    }

    private function judulDalam($response): array
    {
        return collect($response->json('data'))->pluck('judul')->sort()->values()->all();
    }

    public function test_daftar_hanya_memuat_notifikasi_milik_sendiri_beserta_meta(): void
    {
        $a = User::factory()->create();
        $b = User::factory()->create();

        foreach (['A1', 'A2', 'A3'] as $judul) {
            $this->buat($a, $judul);
        }
        $this->buat($b, 'B1');
        $this->cari($a, 'A3')->markAsRead();

        Sanctum::actingAs($a);

        $response = $this->getJson('/api/notifications')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [['id', 'aksi', 'judul', 'pesan', 'modul', 'rujukan' => ['tipe', 'id'], 'dibaca', 'read_at', 'created_at']],
                'meta' => ['current_page', 'per_page', 'total', 'last_page', 'unread_count'],
            ])
            ->assertJsonPath('meta.total', 3)
            ->assertJsonPath('meta.unread_count', 2)
            ->assertJsonPath('meta.current_page', 1)
            ->assertJsonPath('meta.per_page', 20);

        $this->assertSame(['A1', 'A2', 'A3'], $this->judulDalam($response));
    }

    public function test_filter_status_dan_paginasi(): void
    {
        $a = User::factory()->create();

        foreach (['A1', 'A2', 'A3'] as $judul) {
            $this->buat($a, $judul);
        }
        $this->cari($a, 'A3')->markAsRead();

        Sanctum::actingAs($a);

        $this->getJson('/api/notifications?status=unread')->assertOk()->assertJsonCount(2, 'data');
        $this->getJson('/api/notifications?status=read')->assertOk()->assertJsonCount(1, 'data');

        $this->getJson('/api/notifications?per_page=2')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.last_page', 2);

        $this->getJson('/api/notifications?per_page=2&page=2')->assertOk()->assertJsonCount(1, 'data');

        $this->getJson('/api/notifications?per_page=0')->assertStatus(422);
        $this->getJson('/api/notifications?status=entah')->assertStatus(422);
    }

    public function test_notifikasi_terbaru_tampil_lebih_dulu(): void
    {
        $a = User::factory()->create();

        $this->buat($a, 'Lama');
        $this->buat($a, 'Baru');

        DatabaseNotification::where('id', $this->cari($a, 'Lama')->id)
            ->update(['created_at' => now()->subHours(3)]);

        Sanctum::actingAs($a);

        $this->getJson('/api/notifications')
            ->assertOk()
            ->assertJsonPath('data.0.judul', 'Baru')
            ->assertJsonPath('data.1.judul', 'Lama');
    }

    public function test_jumlah_belum_dibaca(): void
    {
        $a = User::factory()->create();

        foreach (['A1', 'A2', 'A3'] as $judul) {
            $this->buat($a, $judul);
        }
        $this->cari($a, 'A1')->markAsRead();

        Sanctum::actingAs($a);

        $this->getJson('/api/notifications/unread-count')
            ->assertOk()
            ->assertJsonPath('data.unread_count', 2);
    }

    public function test_menandai_dibaca_hanya_untuk_milik_sendiri(): void
    {
        $a = User::factory()->create();
        $b = User::factory()->create();

        $this->buat($a, 'A1');
        $this->buat($b, 'B1');

        $milikA = $this->cari($a, 'A1');
        $milikB = $this->cari($b, 'B1');

        Sanctum::actingAs($a);

        $this->patchJson("/api/notifications/{$milikA->id}/read")
            ->assertOk()
            ->assertJsonPath('data.dibaca', true);

        $this->assertNotNull($milikA->fresh()->read_at);

        $this->patchJson("/api/notifications/{$milikB->id}/read")->assertNotFound();
        $this->assertNull($milikB->fresh()->read_at);

        $this->patchJson('/api/notifications/bukan-uuid/read')->assertNotFound();

        $this->getJson('/api/notifications/unread-count')->assertJsonPath('data.unread_count', 0);
    }

    public function test_tandai_semua_dibaca_hanya_untuk_milik_sendiri(): void
    {
        $a = User::factory()->create();
        $b = User::factory()->create();

        foreach (['A1', 'A2'] as $judul) {
            $this->buat($a, $judul);
        }
        foreach (['B1', 'B2'] as $judul) {
            $this->buat($b, $judul);
        }

        Sanctum::actingAs($a);

        $this->postJson('/api/notifications/read-all')
            ->assertOk()
            ->assertJsonPath('data.diperbarui', 2);

        $this->assertSame(0, $a->unreadNotifications()->count());
        $this->assertSame(2, $b->unreadNotifications()->count());
    }

    public function test_menghapus_notifikasi_hanya_milik_sendiri(): void
    {
        $a = User::factory()->create();
        $b = User::factory()->create();

        $this->buat($a, 'A1');
        $this->buat($b, 'B1');

        $milikA = $this->cari($a, 'A1');
        $milikB = $this->cari($b, 'B1');

        Sanctum::actingAs($a);

        $this->deleteJson("/api/notifications/{$milikB->id}")->assertNotFound();
        $this->assertNotNull(DatabaseNotification::find($milikB->id));

        $this->deleteJson("/api/notifications/{$milikA->id}")->assertOk();
        $this->assertNull(DatabaseNotification::find($milikA->id));
    }

    public function test_semua_endpoint_notifikasi_wajib_login(): void
    {
        $id = (string) Str::uuid();

        $this->getJson('/api/notifications')->assertUnauthorized();
        $this->getJson('/api/notifications/unread-count')->assertUnauthorized();
        $this->postJson('/api/notifications/read-all')->assertUnauthorized();
        $this->patchJson("/api/notifications/{$id}/read")->assertUnauthorized();
        $this->deleteJson("/api/notifications/{$id}")->assertUnauthorized();
    }
}
