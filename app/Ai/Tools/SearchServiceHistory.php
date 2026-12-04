<?php

namespace App\Ai\Tools;

use App\Models\ServiceOrder;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Ai\Contracts\Tool;
use Laravel\Ai\Tools\Request;
use Stringable;

class SearchServiceHistory implements Tool
{
    public function description(): Stringable|string
    {
        return 'Gunakan alat ini jika pelanggan menanyakan KISARAN BIAYA SERVIS atau ESTIMASI WAKTU PENGERJAAN (SLA) untuk suatu keluhan/kerusakan (contoh: ganti LCD, mati total, instal ulang, ganti keyboard, bersihkan debu/pasta).';
    }

    public function handle(Request $request): Stringable|string
    {
        $keyword = trim((string) ($request['keyword'] ?? ''));

        if ($keyword === '') {
            return 'DATA SISTEM: Kata kunci kerusakan kosong. Minta pelanggan menjelaskan keluhan perangkatnya.';
        }

        $terms = collect(preg_split('/\s+/', $keyword) ?: [])
            ->filter(fn ($t) => mb_strlen($t) >= 3)
            ->take(3)
            ->values();

        $query = ServiceOrder::with('device')
            ->whereIn('status', ['completed', 'taken'])
            ->where('final_cost', '>', 0);

        if ($terms->isNotEmpty()) {
            $query->where(function ($q) use ($terms) {
                foreach ($terms as $term) {
                    $q->where(function ($inner) use ($term) {
                        $inner->where('complaint', 'like', "%{$term}%")
                            ->orWhere('technician_notes', 'like', "%{$term}%");
                    });
                }
            });
        } else {
            $query->where(function ($q) use ($keyword) {
                $q->where('complaint', 'like', "%{$keyword}%")
                    ->orWhere('technician_notes', 'like', "%{$keyword}%");
            });
        }

        $history = $query->latest()->take(6)->get();

        // Fallback pencarian OR jika kombinasi semua kata terlalu ketat
        if ($history->isEmpty() && $terms->count() > 1) {
            $history = ServiceOrder::with('device')
                ->whereIn('status', ['completed', 'taken'])
                ->where('final_cost', '>', 0)
                ->where(function ($q) use ($terms) {
                    foreach ($terms as $term) {
                        $q->orWhere('complaint', 'like', "%{$term}%")
                            ->orWhere('technician_notes', 'like', "%{$term}%");
                    }
                })
                ->latest()
                ->take(6)
                ->get();
        }

        if ($history->isEmpty()) {
            return "DATA SISTEM: Belum ada riwayat servis berbayar yang cocok untuk '{$keyword}'. DILARANG mengarang harga — sampaikan jujur bahwa biaya pastinya perlu dicek fisik dulu di toko atau menunggu konfirmasi teknisi/admin.";
        }

        $minPrice = (float) $history->min('final_cost');
        $maxPrice = (float) $history->max('final_cost');
        $formattedMin = 'Rp '.number_format($minPrice, 0, ',', '.');
        $formattedMax = 'Rp '.number_format($maxPrice, 0, ',', '.');
        $priceRange = $minPrice === $maxPrice ? $formattedMin : "{$formattedMin} – {$formattedMax}";

        $durations = [];
        foreach ($history as $order) {
            if ($order->created_at && $order->updated_at) {
                $durations[] = $order->created_at->diffInDays($order->updated_at);
            }
        }
        $avgDays = count($durations) > 0 ? (int) ceil(array_sum($durations) / count($durations)) : 0;
        $slaInfo = $avgDays > 0 ? "sekitar {$avgDays} hari" : 'bisa di hari yang sama (tergantung antrean)';

        return "DATA HISTORIS SERVIS ({$history->count()} kasus selesai terkait '{$keyword}'):\n"
            ."- Kisaran biaya historis: {$priceRange}\n"
            ."- Rata-rata durasi pengerjaan: {$slaInfo}\n"
            .'ATURAN: Sampaikan bahwa angka ini hanya KISARAN dari riwayat sebelumnya; biaya pasti ditentukan setelah cek fisik unit oleh teknisi.';
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'keyword' => $schema->string()
                ->description('Kata kunci kerusakan atau tindakan servis (contoh: "LCD", "Keyboard", "Mati Total", "Instal Ulang", "Baterai").')
                ->required(),
        ];
    }
}
