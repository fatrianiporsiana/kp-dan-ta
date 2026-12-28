<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pendaftaran_tas', function (Blueprint $table) {
            $table->index(['mahasiswa_id', 'id'], 'pendaftaran_tas_mhs_id_idx');
        });

        Schema::table('perpanjangan_tas', function (Blueprint $table) {
            $table->index(['pendaftaran_ta_id', 'id'], 'perpanjangan_tas_ta_id_idx');
        });

        Schema::table('pembimbing_tas', function (Blueprint $table) {
            $table->index(['pendaftaran_ta_id', 'id'], 'pembimbing_tas_ta_id_idx');
        });

        Schema::table('hasil_sidang_tas', function (Blueprint $table) {
            $table->index('pengajuan_sidang_ta_id', 'hasil_sidang_tas_sidang_idx');
        });
    }

    public function down(): void
    {
        Schema::table('pendaftaran_tas', function (Blueprint $table) {
            $table->dropIndex('pendaftaran_tas_mhs_id_idx');
        });

        Schema::table('perpanjangan_tas', function (Blueprint $table) {
            $table->dropIndex('perpanjangan_tas_ta_id_idx');
        });

        Schema::table('pembimbing_tas', function (Blueprint $table) {
            $table->dropIndex('pembimbing_tas_ta_id_idx');
        });

        Schema::table('hasil_sidang_tas', function (Blueprint $table) {
            $table->dropIndex('hasil_sidang_tas_sidang_idx');
        });
    }
};
