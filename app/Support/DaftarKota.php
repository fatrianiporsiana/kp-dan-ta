<?php

namespace App\Support;

/**
 * Daftar awal kota/kabupaten untuk saran isian (autocomplete) kota tempat KP.
 *
 * Ini daftar awal yang tidak lengkap. Kota yang pernah diisi mahasiswa pada
 * pendaftaran KP otomatis ikut muncul sebagai saran (lihat KotaController).
 */
final class DaftarKota
{
    public const SEMUA = [
        // Sumatera
        'Banda Aceh', 'Lhokseumawe', 'Langsa', 'Medan', 'Binjai', 'Pematangsiantar',
        'Tebing Tinggi', 'Padangsidimpuan', 'Padang', 'Bukittinggi', 'Payakumbuh', 'Solok',
        'Pekanbaru', 'Dumai', 'Batam', 'Tanjungpinang', 'Jambi', 'Palembang',
        'Lubuklinggau', 'Prabumulih', 'Bengkulu', 'Bandar Lampung', 'Metro', 'Pangkalpinang',

        // Jakarta dan Banten
        'Jakarta Pusat', 'Jakarta Utara', 'Jakarta Barat', 'Jakarta Selatan', 'Jakarta Timur',
        'Serang', 'Cilegon', 'Tangerang', 'Tangerang Selatan',

        // Jawa Barat
        'Bandung', 'Cimahi', 'Bekasi', 'Depok', 'Bogor', 'Sukabumi', 'Cirebon', 'Tasikmalaya',
        'Banjar', 'Karawang', 'Purwakarta', 'Subang', 'Garut', 'Sumedang', 'Indramayu',
        'Majalengka', 'Kuningan', 'Cianjur', 'Kabupaten Bandung', 'Kabupaten Bandung Barat',
        'Kabupaten Bekasi', 'Kabupaten Bogor',

        // Jawa Tengah dan Yogyakarta
        'Semarang', 'Surakarta', 'Magelang', 'Pekalongan', 'Salatiga', 'Tegal', 'Kudus',
        'Purwokerto', 'Cilacap', 'Klaten', 'Boyolali', 'Yogyakarta', 'Sleman', 'Bantul',

        // Jawa Timur
        'Surabaya', 'Malang', 'Batu', 'Kediri', 'Blitar', 'Madiun', 'Mojokerto', 'Pasuruan',
        'Probolinggo', 'Sidoarjo', 'Gresik', 'Jember', 'Banyuwangi', 'Lamongan',

        // Bali dan Nusa Tenggara
        'Denpasar', 'Badung', 'Gianyar', 'Mataram', 'Bima', 'Kupang',

        // Kalimantan
        'Pontianak', 'Singkawang', 'Palangka Raya', 'Banjarmasin', 'Banjarbaru', 'Samarinda',
        'Balikpapan', 'Bontang', 'Tanjung Selor', 'Tarakan',

        // Sulawesi
        'Manado', 'Bitung', 'Gorontalo', 'Palu', 'Mamuju', 'Makassar', 'Parepare', 'Kendari',

        // Maluku dan Papua
        'Ambon', 'Ternate', 'Jayapura', 'Merauke', 'Manokwari', 'Sorong',
    ];
}
