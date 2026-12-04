<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;

abstract class Controller
{
    /**
     * Standar baku paginasi seluruh modul web Anugerah Computer.
     * Default: 10 baris. Pilihan: 10, 25, 50, 100, dan 'all' (batas pengaman 1000).
     */
    protected function resolvePerPage(Request $request, int $default = 10, int $maxAll = 1000): int
    {
        $raw = (string) $request->input('per_page', (string) $default);

        if ($raw === 'all') {
            return $maxAll;
        }

        $value = (int) $raw;

        return in_array($value, [10, 25, 50, 100], true) ? $value : $default;
    }

    /**
     * Mengembalikan nilai string per_page tervalidasi untuk sinkronisasi filter frontend.
     */
    protected function resolvePerPageParam(Request $request, string $default = '10'): string
    {
        $raw = (string) $request->input('per_page', $default);

        return in_array($raw, ['10', '25', '50', '100', 'all'], true) ? $raw : $default;
    }
}
