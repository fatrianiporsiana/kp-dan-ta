<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('penilaian_kps', function (Blueprint $table) {
            $table->id();
            $table->foreignId('pendaftaran_kp_id')->unique()->constrained('pendaftaran_kps')->cascadeOnDelete();
            $table->foreignId('skema_penilaian_id')->constrained('skema_penilaians');
            $table->foreignId('dosen_id')->constrained('dosens'); // pembimbing yang menilai

            // [{"kode": "...", "nilai": 85}, ...]
            $table->json('nilai_komponen')->nullable();
            $table->decimal('nilai_akhir', 5, 2)->nullable();
            $table->string('huruf', 3)->nullable();

            // T: pelaksanaan belum selesai dan batas waktu bimbingan terlampaui
            // E: proses bimbingan tidak terjadi selama batas waktu bimbingan
            $table->string('status_khusus', 1)->nullable();

            $table->text('catatan')->nullable();
            $table->date('tanggal_penyerahan_laporan')->nullable();
            $table->date('batas_waktu_bimbingan')->nullable();

            $table->string('status')->default('DRAFT'); // DRAFT | FINAL
            $table->timestamp('finalized_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('penilaian_kps');
    }
};
