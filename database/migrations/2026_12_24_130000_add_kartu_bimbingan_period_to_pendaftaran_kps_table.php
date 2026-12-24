<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pendaftaran_kps', function (Blueprint $table) {
            $table->date('kartu_bimbingan_mulai')->nullable()->after('submitted_at');
            $table->date('kartu_bimbingan_selesai')->nullable()->after('kartu_bimbingan_mulai');
        });
    }

    public function down(): void
    {
        Schema::table('pendaftaran_kps', function (Blueprint $table) {
            $table->dropColumn(['kartu_bimbingan_mulai', 'kartu_bimbingan_selesai']);
        });
    }
};
