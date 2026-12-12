<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('komponen_penilaians', function (Blueprint $table) {
            $table->string('aspek', 30)->nullable()->after('nama');       // mis. isi | sikap
            $table->string('kelompok', 100)->nullable()->after('aspek');  // mis. "1. Pendahuluan"
            $table->json('deskripsi_skor')->nullable()->after('bobot');   // deskripsi skor 1..5
        });

        $sekarang = now();

        $skema = DB::table('skema_penilaians')->insertGetId([
            'kode' => 'ta-sidang',
            'nama' => 'Lembar Penilaian Ujian Sidang Skripsi',
            'modul' => 'ta',
            'angkatan_mulai' => null,
            'angkatan_sampai' => null,
            'keterangan' => 'Skor 1-5 per komponen. Nilai penilai = 60% x (subtotal Isi x 100/70) + 40% x (subtotal Sikap Ilmiah x 100/20). '
                . 'Nilai akhir = Pembimbing 50% + penguji 50% (dibagi rata).',
            'created_at' => $sekarang,
            'updated_at' => $sekarang,
        ]);

        $jelas = ['Sangat tidak jelas dan terarah', 'Kurang jelas dan terarah', 'Cukup jelas dan terarah', 'Jelas dan terarah', 'Sangat jelas dan terarah'];
        $jabar = ['Sangat kurang dijabarkan dengan jelas', 'Kurang dijabarkan dengan jelas', 'Cukup dijabarkan dengan jelas', 'Dijabarkan dengan jelas', 'Sangat dijabarkan dengan jelas'];
        $relevan = ['Sangat tidak relevan', 'Kurang relevan', 'Cukup relevan', 'Relevan', 'Sangat relevan'];
        $mutakhir = [
            'Sangat tidak mutakhir (> 50% lebih dari 10 tahun)',
            'Kurang mutakhir (< 40% lebih dari 10 tahun)',
            'Cukup mutakhir (< 30% lebih dari 10 tahun)',
            'Mutakhir (< 20% lebih dari 10 tahun)',
            'Sangat mutakhir (< 10% lebih dari 10 tahun)',
        ];
        $sesuai = ['Sangat tidak sesuai', 'Kurang sesuai', 'Cukup sesuai', 'Sesuai', 'Sangat sesuai'];
        $tajam = ['Sangat tidak tajam', 'Kurang tajam', 'Cukup tajam', 'Tajam', 'Sangat tajam'];
        $manfaat = [
            'Sangat tidak bermanfaat dan berkontribusi', 'Kurang bermanfaat dan berkontribusi',
            'Cukup bermanfaat dan berkontribusi', 'Bermanfaat dan berkontribusi', 'Sangat bermanfaat dan berkontribusi',
        ];
        $dalam = ['Sangat dangkal', 'Kurang dalam', 'Cukup dalam', 'Dalam', 'Sangat dalam'];
        $asli = [
            'Ada penelitian sejenis dan jumlahnya banyak sekali', 'Ada penelitian sejenis dan jumlahnya banyak',
            'Ada penelitian sejenis dan jumlahnya cukup banyak', 'Ada penelitian sejenis dan jumlahnya sedikit',
            'Belum ada penelitian sejenis',
        ];
        $luas = ['Sangat terbatas', 'Kurang luas', 'Cukup luas', 'Luas', 'Sangat luas'];
        $baik = ['Sangat tidak baik', 'Kurang baik', 'Cukup baik', 'Baik', 'Sangat baik'];

        $komponen = [
            ['pendahuluan_rumusan', 'a. Rumusan masalah', 'isi', '1. Pendahuluan', $jelas],
            ['pendahuluan_tujuan', 'b. Tujuan penelitian', 'isi', '1. Pendahuluan', $jabar],
            ['pendahuluan_kontribusi', 'c. Kontribusi penelitian', 'isi', '1. Pendahuluan', $jabar],
            ['kajian_relevansi', 'a. Adanya relevansi dengan topik yang diteliti', 'isi', '2. Kajian Teoretis', $relevan],
            ['kajian_kemutakhiran', 'b. Kemutakhiran daftar pustaka', 'isi', '2. Kajian Teoretis', $mutakhir],
            ['kajian_pengacuan', 'c. Pengacuan daftar pustaka yang relevan', 'isi', '2. Kajian Teoretis', $sesuai],
            ['metode_kesesuaian', 'a. Kesesuaian dengan masalah', 'isi', '3. Metode Penelitian', $sesuai],
            ['metode_rancangan', 'b. Ketepatan rancangan atau model penelitian', 'isi', '3. Metode Penelitian', $sesuai],
            ['metode_instrumen', 'c. Ketepatan instrumen', 'isi', '3. Metode Penelitian', $sesuai],
            ['metode_analisis', 'd. Ketepatan dan ketajaman analisis', 'isi', '3. Metode Penelitian', $tajam],
            ['hasil_manfaat', 'a. Manfaat dan kontribusi bagi pengembangan ilmu', 'isi', '4. Hasil Penelitian', $manfaat],
            ['hasil_kesesuaian', 'b. Sesuai dengan tujuan penelitian', 'isi', '4. Hasil Penelitian', $sesuai],
            ['hasil_kedalaman', 'c. Kedalaman pembahasan', 'isi', '4. Hasil Penelitian', $dalam],
            ['hasil_keaslian', 'd. Kadar keaslian tulisan', 'isi', '4. Hasil Penelitian', $asli],
            ['sikap_wawasan', '1. Wawasan bidang ilmu (sesuai prodi)', 'sikap', null, $luas],
            ['sikap_presentasi', '2. Kemampuan presentasi', 'sikap', null, $baik],
            ['sikap_ketepatan', '3. Ketepatan jawaban', 'sikap', null, $baik],
            ['sikap_kelancaran', '4. Kelancaran jawaban', 'sikap', null, $baik],
        ];

        foreach ($komponen as $i => [$kode, $nama, $aspek, $kelompok, $deskripsi]) {
            DB::table('komponen_penilaians')->insert([
                'skema_penilaian_id' => $skema,
                'kode' => $kode,
                'nama' => $nama,
                'aspek' => $aspek,
                'kelompok' => $kelompok,
                'bobot' => 1,
                'deskripsi_skor' => json_encode($deskripsi),
                'urutan' => $i + 1,
                'created_at' => $sekarang,
                'updated_at' => $sekarang,
            ]);
        }
    }

    public function down(): void
    {
        $id = DB::table('skema_penilaians')->where('kode', 'ta-sidang')->value('id');

        if ($id) {
            DB::table('komponen_penilaians')->where('skema_penilaian_id', $id)->delete();
            DB::table('skema_penilaians')->where('id', $id)->delete();
        }

        Schema::table('komponen_penilaians', function (Blueprint $table) {
            $table->dropColumn(['aspek', 'kelompok', 'deskripsi_skor']);
        });
    }
};
