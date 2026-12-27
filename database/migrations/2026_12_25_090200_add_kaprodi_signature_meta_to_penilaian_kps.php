<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('penilaian_kps', function (Blueprint $table) {
            $table->string('signed_by_kaprodi')->nullable()->after('form_nilai_status');
            $table->timestamp('kaprodi_signed_at')->nullable()->after('signed_by_kaprodi');
        });
    }

    public function down(): void
    {
        Schema::table('penilaian_kps', function (Blueprint $table) {
            $table->dropColumn(['signed_by_kaprodi', 'kaprodi_signed_at']);
        });
    }
};
