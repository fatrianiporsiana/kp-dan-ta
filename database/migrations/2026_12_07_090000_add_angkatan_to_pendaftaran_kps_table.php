<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pendaftaran_kps', function (Blueprint $table) {
            // Tahun angkatan mahasiswa; menentukan format penilaian KP (2019 atau 2024).
            // Data lama dibiarkan kosong dan perlu diisi sebelum dinilai.
            $table->unsignedSmallInteger('angkatan')->nullable()->after('jenis_kp');
        });
    }

    public function down(): void
    {
        Schema::table('pendaftaran_kps', function (Blueprint $table) {
            $table->dropColumn('angkatan');
        });
    }
};
