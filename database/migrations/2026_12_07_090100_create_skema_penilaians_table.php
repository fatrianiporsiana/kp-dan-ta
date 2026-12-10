<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Skema penilaian disimpan sebagai data supaya format baru (mis. penilaian TA)
        // cukup ditambah barisnya tanpa mengubah kode.
        Schema::create('skema_penilaians', function (Blueprint $table) {
            $table->id();
            $table->string('kode', 50)->unique();
            $table->string('nama');
            $table->string('modul', 10); // kp | ta
            $table->unsignedSmallInteger('angkatan_mulai')->nullable();
            $table->unsignedSmallInteger('angkatan_sampai')->nullable();
            $table->text('keterangan')->nullable();
            $table->timestamps();
        });

        Schema::create('komponen_penilaians', function (Blueprint $table) {
            $table->id();
            $table->foreignId('skema_penilaian_id')->constrained('skema_penilaians')->cascadeOnDelete();
            $table->string('kode', 50);
            $table->string('nama');
            // Bobot relatif: nilai akhir = jumlah(nilai x bobot) / jumlah(bobot).
            $table->decimal('bobot', 6, 2);
            $table->unsignedSmallInteger('urutan');
            $table->timestamps();

            $table->unique(['skema_penilaian_id', 'kode']);
        });

        $sekarang = now();

        $skema2019 = DB::table('skema_penilaians')->insertGetId([
            'kode' => 'kp-2019',
            'nama' => 'Penilaian KP Kurikulum 2019',
            'modul' => 'kp',
            'angkatan_mulai' => null,
            'angkatan_sampai' => 2023,
            'keterangan' => 'Nilai KP = 60% Komponen A (Bimbingan & Tata Tulis) + 40% Komponen B (Presentasi Hasil KP).',
            'created_at' => $sekarang,
            'updated_at' => $sekarang,
        ]);

        DB::table('komponen_penilaians')->insert([
            ['skema_penilaian_id' => $skema2019, 'kode' => 'bimbingan_tata_tulis', 'nama' => 'Komponen A: Bimbingan & Tata Tulis', 'bobot' => 60, 'urutan' => 1, 'created_at' => $sekarang, 'updated_at' => $sekarang],
            ['skema_penilaian_id' => $skema2019, 'kode' => 'presentasi', 'nama' => 'Komponen B: Presentasi Hasil KP', 'bobot' => 40, 'urutan' => 2, 'created_at' => $sekarang, 'updated_at' => $sekarang],
        ]);

        $skema2024 = DB::table('skema_penilaians')->insertGetId([
            'kode' => 'kp-2024',
            'nama' => 'Penilaian KP Angkatan 2024',
            'modul' => 'kp',
            'angkatan_mulai' => 2024,
            'angkatan_sampai' => null,
            'keterangan' => 'Enam komponen dengan bobot sama; nilai akhir adalah rata-ratanya.',
            'created_at' => $sekarang,
            'updated_at' => $sekarang,
        ]);

        $komponen2024 = [
            'komunikasi' => 'Komunikasi',
            'problem_solving' => 'Problem Solving',
            'adaptasi' => 'Adaptasi',
            'berfikir_kritis' => 'Berfikir Kritis',
            'kerjasama_tim' => 'Kerjasama Tim',
            'kreativitas' => 'Kreativitas',
        ];

        $urutan = 1;
        foreach ($komponen2024 as $kode => $nama) {
            DB::table('komponen_penilaians')->insert([
                'skema_penilaian_id' => $skema2024,
                'kode' => $kode,
                'nama' => $nama,
                'bobot' => 1,
                'urutan' => $urutan++,
                'created_at' => $sekarang,
                'updated_at' => $sekarang,
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('komponen_penilaians');
        Schema::dropIfExists('skema_penilaians');
    }
};
