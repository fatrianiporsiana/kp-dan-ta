<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pendaftaran_kps', function (Blueprint $table) {
            // rekognisi (wajib mengisi logbook) | non_rekognisi (tanpa logbook).
            // Data lama dianggap rekognisi supaya alur logbook yang sudah berjalan tidak berubah.
            $table->string('jenis_kp', 20)->default('rekognisi')->after('judul_kp');
        });
    }

    public function down(): void
    {
        Schema::table('pendaftaran_kps', function (Blueprint $table) {
            $table->dropColumn('jenis_kp');
        });
    }
};
