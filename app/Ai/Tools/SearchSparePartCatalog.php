<?php

namespace App\Ai\Tools;

use App\Models\SparePart;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Ai\Contracts\Tool;
use Laravel\Ai\Tools\Request;
use Stringable;

/**
 * Tool AI untuk mengecek ketersediaan & harga jual sparepart/aksesoris di database.
 * HPP (`purchase_price`) TIDAK PERNAH diakses atau dikirim ke LLM.
 */
class SearchSparePartCatalog implements Tool
{
    public function description(): Stringable|string
    {
        return 'Gunakan alat ini jika pelanggan menanyakan HARGA atau KETERSEDIAAN SPAREPART/AKSESORIS (contoh: SSD, RAM, baterai, charger, LCD, keyboard, mouse, pasta).';
    }

    public function handle(Request $request): Stringable|string
    {
        $keyword = trim((string) ($request['keyword'] ?? ''));

        if ($keyword === '') {
            return 'DATA SPAREPART: Kata kunci kosong. Minta pelanggan menyebutkan jenis sparepart yang dicari.';
        }

        $terms = collect(preg_split('/\s+/', $keyword) ?: [])
            ->filter(fn ($t) => mb_strlen($t) >= 2)
            ->take(3);

        $query = SparePart::query();
        foreach ($terms as $term) {
            $query->where(function ($q) use ($term) {
                $q->where('name', 'like', "%{$term}%")
                    ->orWhere('sku', 'like', "%{$term}%");
            });
        }

        $parts = $query->orderByDesc('stock')->take(6)->get([
            'name',
            'selling_price',
            'stock',
            'is_always_indent',
        ]);

        if ($parts->isEmpty()) {
            return "DATA SPAREPART: Tidak ditemukan sparepart dengan kata kunci '{$keyword}' di inventaris. DILARANG mengarang harga — sampaikan dengan sopan bahwa item tersebut perlu dicek ketersediaannya dulu oleh admin/teknisi.";
        }

        $lines = $parts->map(function (SparePart $part, int $idx) {
            $price = 'Rp '.number_format((float) $part->selling_price, 0, ',', '.');
            if ($part->is_always_indent) {
                $stockLabel = 'Pre-Order / Inden';
            } elseif ($part->stock > 0) {
                $stockLabel = "Ready ({$part->stock} pcs)";
            } else {
                $stockLabel = 'Stok kosong (bisa pesan/inden)';
            }

            return ($idx + 1).". {$part->name} — {$price} | Status: {$stockLabel}";
        })->implode("\n");

        return "DATA RESMI SPAREPART TOKO (Harga barang saja, belum termasuk jasa pasang jika servis):\n{$lines}\n\n"
            .'ATURAN: Hanya sebutkan harga jual resmi di atas. Jika ditanya biaya pemasangan, sarankan cek di toko atau gunakan SearchServiceHistory.';
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'keyword' => $schema->string()
                ->description('Nama atau jenis sparepart yang dicari pelanggan (contoh: "SSD 512", "RAM 8GB", "Baterai Asus", "Charger").')
                ->required(),
        ];
    }
}

