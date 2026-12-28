<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('penilaian_kps', function (Blueprint $table) {
            $table->index('status', 'penilaian_kps_status_idx');
            $table->index('form_nilai_status', 'penilaian_kps_form_nilai_status_idx');
            $table->index(['pendaftaran_kp_id', 'status'], 'penilaian_kps_kp_status_idx');
        });

        Schema::table('penyelesaian_kps', function (Blueprint $table) {
            $table->index(['pendaftaran_kp_id', 'status'], 'penyelesaian_kps_kp_status_idx');
        });

        Schema::table('perpanjangan_kps', function (Blueprint $table) {
            $table->index(['pendaftaran_kp_id', 'id'], 'perpanjangan_kps_kp_id_idx');
        });
    }

    public function down(): void
    {
        Schema::table('penilaian_kps', function (Blueprint $table) {
            $table->dropIndex('penilaian_kps_status_idx');
            $table->dropIndex('penilaian_kps_form_nilai_status_idx');
            $table->dropIndex('penilaian_kps_kp_status_idx');
        });

        Schema::table('penyelesaian_kps', function (Blueprint $table) {
            $table->dropIndex('penyelesaian_kps_kp_status_idx');
        });

        Schema::table('perpanjangan_kps', function (Blueprint $table) {
            $table->dropIndex('perpanjangan_kps_kp_id_idx');
        });
    }
};
