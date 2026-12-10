<?php

namespace Tests\Unit;

use App\Support\KonversiNilai;
use PHPUnit\Framework\TestCase;

class KonversiNilaiTest extends TestCase
{
    public function test_batas_setiap_huruf_sesuai_formulir_nilai(): void
    {
        $kasus = [
            [100.0, 'A'], [85.0, 'A'],
            [84.99, 'A-'], [80.0, 'A-'],
            [79.99, 'B+'], [75.0, 'B+'],
            [74.99, 'B'], [70.0, 'B'],
            [69.99, 'C+'], [60.0, 'C+'],
            [59.99, 'C'], [55.0, 'C'],
            [54.99, null], [0.0, null],
        ];

        foreach ($kasus as [$nilai, $huruf]) {
            $this->assertSame($huruf, KonversiNilai::huruf($nilai), "nilai {$nilai}");
        }
    }

    public function test_rata_berbobot_dibulatkan_dua_desimal(): void
    {
        // format 2019: 60% A + 40% B
        $this->assertSame(84.0, KonversiNilai::rataBerbobot(
            ['a' => 80, 'b' => 90],
            ['a' => 60, 'b' => 40]
        ));

        // bobot sama: rata-rata biasa
        $this->assertSame(82.5, KonversiNilai::rataBerbobot(
            ['k1' => 80, 'k2' => 85, 'k3' => 90, 'k4' => 75, 'k5' => 70, 'k6' => 95],
            ['k1' => 1, 'k2' => 1, 'k3' => 1, 'k4' => 1, 'k5' => 1, 'k6' => 1]
        ));

        $this->assertSame(83.33, KonversiNilai::rataBerbobot(
            ['x' => 80, 'y' => 85, 'z' => 85],
            ['x' => 1, 'y' => 1, 'z' => 1]
        ));
    }
}
