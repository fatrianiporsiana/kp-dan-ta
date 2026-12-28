<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('penyelesaian_tas', function (Blueprint $table) {
            $table->id();

            $table->foreignId('pendaftaran_ta_id')
                ->constrained('pendaftaran_tas')
                ->cascadeOnDelete();

            $table->unsignedTinyInteger('tahap');
            $table->string('status')->default('PENDING');
            $table->text('catatan')->nullable();
            $table->timestamp('submitted_at')->nullable();
            $table->timestamps();

            $table->unique(['pendaftaran_ta_id', 'tahap']);
            $table->index(['pendaftaran_ta_id', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('penyelesaian_tas');
    }
};
