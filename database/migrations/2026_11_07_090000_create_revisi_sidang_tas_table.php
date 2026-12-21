<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('revisi_sidang_tas', function (Blueprint $table) {
            $table->id();

            // Satu data revisi per pengajuan sidang. Baris dibuat saat mahasiswa
            // pertama kali mengunggah naskah revisi; sebelum itu statusnya "BELUM".
            $table->foreignId('pengajuan_sidang_ta_id')
                ->unique()
                ->constrained('pengajuan_sidang_tas')
                ->cascadeOnDelete();

            // PENDING (menunggu persetujuan pembimbing utama) -> APPROVED / REJECTED
            $table->string('status')->default('PENDING');
            $table->text('catatan')->nullable();

            $table->timestamp('submitted_at')->nullable();
            $table->timestamp('decided_at')->nullable();

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('revisi_sidang_tas');
    }
};
