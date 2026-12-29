<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Satu periode kartu bimbingan per modul (kp dan ta).
        Schema::create('periode_bimbingans', function (Blueprint $table) {
            $table->id();
            $table->string('modul', 10)->unique();
            $table->date('tanggal_mulai');
            $table->date('tanggal_selesai');
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('pengumumans', function (Blueprint $table) {
            $table->id();
            $table->string('modul', 10);
            $table->string('judul');
            $table->text('isi');
            $table->boolean('is_active')->default(true);
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['modul', 'is_active']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pengumumans');
        Schema::dropIfExists('periode_bimbingans');
    }
};
