<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pembimbing_kps', function (Blueprint $table) {
            $table->index('dosen_id', 'pembimbing_kps_dosen_idx');
        });

        Schema::table('pendaftaran_kps', function (Blueprint $table) {
            $table->index('status', 'pendaftaran_kps_status_idx');
        });

        Schema::table('logbook_kps', function (Blueprint $table) {
            $table->index(['pendaftaran_kp_id', 'status'], 'logbook_kps_kp_status_idx');
        });
    }

    public function down(): void
    {
        Schema::table('pembimbing_kps', function (Blueprint $table) {
            $table->dropIndex('pembimbing_kps_dosen_idx');
        });

        Schema::table('pendaftaran_kps', function (Blueprint $table) {
            $table->dropIndex('pendaftaran_kps_status_idx');
        });

        Schema::table('logbook_kps', function (Blueprint $table) {
            $table->dropIndex('logbook_kps_kp_status_idx');
        });
    }
};
