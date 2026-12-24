<?php

namespace App\Rules;

use App\Models\Dosen;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * Menolak dosen nonaktif sebagai usulan, pembimbing, atau penguji baru.
 * Id yang tidak ada di database ditangani oleh rule exists.
 */
class DosenAktif implements ValidationRule
{
    /** @param array<int, int> $dikecualikan id dosen yang sudah ditetapkan sebelumnya */
    public function __construct(private array $dikecualikan = [])
    {
    }

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (!is_numeric($value) || in_array((int) $value, $this->dikecualikan, true)) {
            return;
        }

        $dosen = Dosen::with('user:id,name')->nonaktif()->find((int) $value);

        if ($dosen !== null) {
            $nama = $dosen->user?->name ?? 'yang dipilih';
            $fail("Dosen {$nama} sedang tidak aktif.");
        }
    }
}
