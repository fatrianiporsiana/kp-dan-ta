<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('catatan_revisi_tas', function (Blueprint $table) {
            $table->id();

            $table->foreignId('pengajuan_sidang_ta_id')
                ->constrained('pengajuan_sidang_tas')
                ->cascadeOnDelete();

            $table->foreignId('dosen_id')->constrained('dosens');

            // pembimbing_utama | pembimbing_co | penguji (peran saat catatan ditulis)
            $table->string('peran', 20);

            $table->text('catatan');

            $table->timestamps();

            // satu catatan per dosen per sidang
            $table->unique(['pengajuan_sidang_ta_id', 'dosen_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('catatan_revisi_tas');
    }
};
