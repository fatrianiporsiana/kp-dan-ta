<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('signature_path')->nullable()->after('is_active');
            $table->boolean('use_signature_form_nilai')->default(true)->after('signature_path');
            $table->boolean('auto_paraf_logbook')->default(true)->after('use_signature_form_nilai');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'signature_path',
                'use_signature_form_nilai',
                'auto_paraf_logbook',
            ]);
        });
    }
};
