<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Lembar penilaian per penilai (pembimbing utama dan tiap penguji).
        Schema::create('penilaian_sidang_tas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('pengajuan_sidang_ta_id')->constrained('pengajuan_sidang_tas')->cascadeOnDelete();
            $table->foreignId('dosen_id')->constrained('dosens');
            $table->string('peran', 20); // pembimbing | penguji

            $table->json('nilai_komponen'); // {"<kode>": 1..5}
            $table->unsignedSmallInteger('subtotal_isi');
            $table->unsignedSmallInteger('subtotal_sikap');
            $table->decimal('nilai_isi', 5, 2);
            $table->decimal('nilai_sikap', 5, 2);
            $table->decimal('nilai_total', 5, 2);

            $table->string('status')->default('DRAFT'); // DRAFT | SUBMITTED
            $table->timestamp('submitted_at')->nullable();
            $table->timestamps();

            $table->unique(['pengajuan_sidang_ta_id', 'dosen_id']);
        });

        // Berita acara: hasil sidang yang ditetapkan ketua sidang.
        Schema::create('hasil_sidang_tas', function (Blueprint $table) {
            $table->id();
            $table->foreignId('pengajuan_sidang_ta_id')->unique()->constrained('pengajuan_sidang_tas')->cascadeOnDelete();
            $table->decimal('nilai_akhir', 5, 2);
            $table->string('huruf', 3)->nullable();
            // lulus_tanpa_revisi | lulus_dengan_revisi | tidak_lulus
            $table->string('keputusan', 30);
            $table->date('batas_revisi')->nullable();
            $table->text('catatan')->nullable();
            $table->json('rekap'); // nilai dan bobot tiap penilai saat ditetapkan
            $table->foreignId('ditetapkan_oleh')->constrained('dosens');
            $table->timestamp('finalized_at');
            $table->timestamps();
        });

        // Catatan revisi per bab (Umum, Bab I - VI) untuk rekap perbaikan.
        Schema::table('catatan_revisi_tas', function (Blueprint $table) {
            $table->json('per_bab')->nullable()->after('catatan');
            $table->text('catatan')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('catatan_revisi_tas', function (Blueprint $table) {
            $table->dropColumn('per_bab');
        });

        Schema::dropIfExists('hasil_sidang_tas');
        Schema::dropIfExists('penilaian_sidang_tas');
    }
};
