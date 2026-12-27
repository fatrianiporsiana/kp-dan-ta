<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('penilaian_kps', function (Blueprint $table) {
            $table->string('form_nilai_status')->nullable()->after('status');
        });

        Schema::table('logbook_kps', function (Blueprint $table) {
            $table->boolean('paraf_applied')->default(false)->after('status');
        });
    }

    public function down(): void
    {
        Schema::table('penilaian_kps', function (Blueprint $table) {
            $table->dropColumn('form_nilai_status');
        });

        Schema::table('logbook_kps', function (Blueprint $table) {
            $table->dropColumn('paraf_applied');
        });
    }
};
