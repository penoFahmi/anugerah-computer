<?php

namespace App\Ai\Tools;

use App\Enums\WarrantyStatus;
use App\Models\ServiceOrder;
use Carbon\Carbon;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Ai\Contracts\Tool;
use Laravel\Ai\Tools\Request;
use Stringable;

/**
 * Tool AI untuk mengecek status nota servis (SRV-...) langsung dari database secara akurat.
 */
class CheckServiceStatus implements Tool
{
    public function description(): Stringable|string
    {
        return 'Gunakan alat ini jika pelanggan menyebutkan Nomor Nota Servis (contoh: SRV-20261205-001) untuk mengetahui status perbaikan, rincian biaya/DP/sisa bayar, catatan teknisi, dan status garansinya.';
    }

    public function handle(Request $request): Stringable|string
    {
        $orderNumber = strtoupper(trim((string) ($request['order_number'] ?? '')));

        if ($orderNumber === '') {
            return 'DATA SISTEM: Nomor nota kosong. Minta pelanggan mengetikkan nomor nota servisnya (contoh: SRV-YYYYMMDD-001).';
        }

        $order = ServiceOrder::with(['device', 'warranty'])
            ->where('order_number', $orderNumber)
            ->first();

        if (! $order) {
            return "DATA SISTEM: Nota '{$orderNumber}' tidak ditemukan di database. Minta pelanggan mengecek kembali penulisan nomor notanya atau tunggu konfirmasi Admin.";
        }

        $statusVal = $order->status->value;
        $deviceName = trim(($order->device?->brand ?? '').' '.($order->device?->model ?? '')) ?: 'Perangkat';
        $dp = (float) ($order->down_payment ?? 0);
        $estimated = (float) ($order->estimated_cost ?? 0);
        $final = $order->final_cost !== null ? (float) $order->final_cost : null;

        if ($statusVal === 'taken') {
            $costInfo = 'Total Rp '.number_format($final ?? $estimated, 0, ',', '.').' (SUDAH LUNAS & DIAMBIL)';
        } elseif (in_array($statusVal, ['cancelled', 'returned'], true)) {
            $checkingFee = $final ?? 0;
            $costInfo = 'Servis dibatalkan (Biaya cek: Rp '.number_format($checkingFee, 0, ',', '.').', DP awal: Rp '.number_format($dp, 0, ',', '.').')';
        } else {
            $activeCost = ($final !== null && $final > 0) ? $final : $estimated;
            $remaining = max(0, $activeCost - $dp);
            if ($activeCost <= 0) {
                $costInfo = 'Belum ada estimasi biaya (menunggu hasil pengecekan teknisi)';
            } else {
                $costInfo = 'Total Rp '.number_format($activeCost, 0, ',', '.')
                    .' | DP: Rp '.number_format($dp, 0, ',', '.')
                    .' | Sisa bayar: Rp '.number_format($remaining, 0, ',', '.');
            }
        }

        $warrantyStatus = 'Belum ada / tidak bergaransi';
        if ($order->warranty) {
            $rawWStatus = $order->warranty->status instanceof WarrantyStatus
                ? $order->warranty->status->value
                : (string) $order->warranty->status;
            $isExpired = $order->warranty->end_date
                && Carbon::parse($order->warranty->end_date)->startOfDay()->lt(today());

            $statusLabel = match (true) {
                $rawWStatus === 'void' => 'HANGUS / VOID',
                $rawWStatus === 'expired' || $isExpired => 'KEDALUWARSA',
                default => 'AKTIF',
            };

            $endDate = $order->warranty->end_date
                ? Carbon::parse($order->warranty->end_date)->translatedFormat('d M Y')
                : '-';

            $warrantyStatus = "{$statusLabel} ({$order->warranty->warranty_code}, berlaku s/d {$endDate}, diklaim {$order->warranty->claim_count}x)";
        }

        $unitLocation = $order->is_unit_left_at_store
            ? 'Unit sedang berada di toko'
            : 'Unit sedang dibawa pulang oleh pelanggan';

        $notes = $order->technician_notes ? "\nCatatan Teknisi: {$order->technician_notes}" : '';

        return "DATA RESMI DATABASE (Jawab hanya berdasarkan fakta ini):\n"
            ."Nomor Nota: {$order->order_number}\n"
            ."Perangkat: {$deviceName}\n"
            ."Status: {$order->status->label()}\n"
            ."Keluhan: {$order->complaint}\n"
            ."Rincian Biaya: {$costInfo}\n"
            ."Posisi Unit: {$unitLocation}\n"
            ."Garansi: {$warrantyStatus}{$notes}";
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'order_number' => $schema->string()
                ->description('Nomor nota servis yang disebutkan pelanggan (format: SRV-YYYYMMDD-XXX).')
                ->required(),
        ];
    }
}
