<?php

namespace App\Ai\Tools;

use App\Enums\ProductStatus;
use App\Models\Product;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Ai\Contracts\Tool;
use Laravel\Ai\Tools\Request;
use Stringable;

/**
 * Tool AI untuk mencari unit laptop READY di katalog database (Anti-Halusinasi Stok & Harga).
 * Hanya mengekspos harga jual resmi (`selling_price`), TIDAK PERNAH mengekspos HPP (`purchase_price`).
 */
class SearchProductCatalog implements Tool
{
    public function description(): Stringable|string
    {
        return 'Gunakan alat ini setiap kali pelanggan bertanya soal STOK LAPTOP, rekomendasi laptop sesuai budget, merek tertentu (Asus, Lenovo, Dell, HP, MacBook, dll), atau spesifikasi (RAM, SSD, VGA, prosesor).';
    }

    public function handle(Request $request): Stringable|string
    {
        $keyword = trim((string) ($request['keyword'] ?? ''));
        $maxBudget = isset($request['max_budget']) && is_numeric($request['max_budget'])
            ? (float) $request['max_budget']
            : null;

        $query = Product::query()->where('status', ProductStatus::READY);

        if ($keyword !== '') {
            $terms = collect(preg_split('/\s+/', $keyword) ?: [])
                ->filter(fn ($t) => mb_strlen($t) >= 2)
                ->take(3);

            foreach ($terms as $term) {
                $query->where(function ($q) use ($term) {
                    $q->where('name', 'like', "%{$term}%")
                        ->orWhere('brand', 'like', "%{$term}%")
                        ->orWhere('processor', 'like', "%{$term}%")
                        ->orWhere('ram', 'like', "%{$term}%")
                        ->orWhere('storage', 'like', "%{$term}%")
                        ->orWhere('vga', 'like', "%{$term}%");
                });
            }
        }

        if ($maxBudget !== null && $maxBudget > 0) {
            $query->where('selling_price', '<=', $maxBudget);
        }

        $products = $query->orderBy('selling_price')->take(5)->get([
            'name',
            'slug',
            'brand',
            'processor',
            'ram',
            'storage',
            'vga',
            'selling_price',
            'warranty_days',
            'condition_notes',
        ]);

        if ($products->isEmpty()) {
            $totalReady = Product::where('status', ProductStatus::READY)->count();
            if ($totalReady === 0) {
                return 'DATA KATALOG: Saat ini belum ada unit laptop berstatus READY di database. Sampaikan dengan sopan bahwa stok sedang kosong/habis dan sarankan hubungi admin untuk info stok masuk terbaru.';
            }

            return "DATA KATALOG: Tidak ditemukan unit READY yang cocok persis dengan kriteria (keyword: '{$keyword}', budget maks: "
                .($maxBudget ? 'Rp '.number_format($maxBudget, 0, ',', '.') : 'tidak dibatasi')
                ."). Total ada {$totalReady} unit laptop ready lainnya di katalog website (/katalog). DILARANG mengarang nama/harga laptop yang tidak ada di sini.";
        }

        $lines = $products->map(function (Product $p, int $idx) {
            $specs = collect([$p->processor, $p->ram, $p->storage, $p->vga])->filter()->join(', ');
            $price = 'Rp '.number_format((float) $p->selling_price, 0, ',', '.');
            $warranty = $p->warranty_days > 0 ? "Garansi {$p->warranty_days} hari" : 'Tanya admin';
            $url = url("/katalog/{$p->slug}");

            return ($idx + 1).". {$p->name} — {$price} | Spek: ".($specs ?: '-')." | {$warranty} | Link: {$url}";
        })->implode("\n");

        return "DATA RESMI KATALOG LAPTOP READY ({$products->count()} unit ditemukan):\n{$lines}\n\n"
            .'ATURAN: Hanya sebutkan unit di atas beserta harga resminya. Pelanggan bisa langsung cek foto & booking 24 jam lewat link katalog tersebut.';
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'keyword' => $schema->string()
                ->description('Kata kunci opsional: merek, seri, prosesor, RAM, atau VGA (contoh: "Asus", "ThinkPad", "RTX", "16GB"). Kosongkan jika pelanggan hanya tanya stok laptop secara umum.'),
            'max_budget' => $schema->number()
                ->description('Batas budget maksimal dalam Rupiah angka penuh (contoh: 5000000 untuk budget 5 juta). Kosongkan jika tidak disebutkan.'),
        ];
    }
}

