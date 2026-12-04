<?php

namespace App\Ai\Tools\Admin;

use App\Enums\ServiceStatus;
use App\Models\ServiceOrder;
use Carbon\Carbon;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Ai\Contracts\Tool;
use Laravel\Ai\Tools\Request;
use Stringable;

/**
 * Tool Read-Only untuk memantau antrean servis bengkel, unit menginap > 3 hari,
 * unit menunggu persetujuan pelanggan, dan unit selesai yang siap diambil.
 */
class GetServiceQueueSummary implements Tool
{
    public function description(): Stringable|string
    {
        return 'Mengambil data resmi antrean servis bengkel dari database: ringkasan jumlah per status ("overview"), daftar unit selesai siap diambil ("ready_pickup"), unit menginap lebih dari 3 hari ("overdue"), atau unit menunggu persetujuan biaya ("waiting_approval").';
    }

    public function handle(Request $request): Stringable|string
    {
        $rawFilter = strtolower(trim((string) ($request['filter'] ?? 'overview')));

        $filter = match (true) {
            in_array($rawFilter, ['ready_pickup', 'completed', 'ready', 'selesai', 'siap_diambil'], true) => 'ready_pickup',
            in_array($rawFilter, ['overdue', 'menginap', 'lama', 'terlambat'], true) => 'overdue',
            in_array($rawFilter, ['waiting_approval', 'approval', 'penawaran', 'menunggu_persetujuan'], true) => 'waiting_approval',
            default => 'overview',
        };

        $activeStatuses = [
            ServiceStatus::WAITING_CHECKING->value,
            ServiceStatus::WAITING_APPROVAL->value,
            ServiceStatus::APPROVED->value,
            ServiceStatus::IN_PROGRESS->value,
        ];

        if ($filter === 'ready_pickup') {
            $orders = ServiceOrder::with([
                'customer' => fn ($q) => $q->withTrashed(),
                'device' => fn ($q) => $q->withTrashed(),
                'technician:id,name',
            ])
                ->where('status', ServiceStatus::COMPLETED->value)
                ->orderBy('updated_at')
                ->take(15)
                ->get();

            if ($orders->isEmpty()) {
                return 'DATA ANTREAN SERVIS: Saat ini tidak ada unit berstatus Selesai (Siap Diambil) di toko.';
            }

            $lines = $orders->map(function (ServiceOrder $o) {
                $unit = trim(($o->device?->brand ?? '').' '.($o->device?->model ?? '')) ?: 'Perangkat';
                $customer = $o->customer?->name ?? 'Pelanggan';
                $phone = $o->customer?->phone ?? '-';
                $cost = (float) ($o->final_cost ?? $o->estimated_cost ?? 0);
                $dp = (float) ($o->down_payment ?? 0);
                $rem = max(0, $cost - $dp);
                $doneAt = $o->updated_at ? Carbon::parse($o->updated_at)->translatedFormat('d M Y') : '-';

                return "- {$o->order_number} | {$customer} ({$phone}) | Unit: {$unit} | Selesai: {$doneAt} | Sisa Bayar: Rp ".number_format($rem, 0, ',', '.');
            })->implode("\n");

            return "UNIT SERVIS SELESAI & SIAP DIAMBIL ({$orders->count()} unit):\n{$lines}";
        }

        if ($filter === 'overdue') {
            $orders = ServiceOrder::with([
                'customer' => fn ($q) => $q->withTrashed(),
                'device' => fn ($q) => $q->withTrashed(),
                'technician:id,name',
            ])
                ->whereIn('status', $activeStatuses)
                ->where('created_at', '<=', now()->subDays(3))
                ->orderBy('created_at')
                ->take(15)
                ->get();

            if ($orders->isEmpty()) {
                return 'DATA ANTREAN SERVIS: Tidak ada unit servis aktif yang menginap lebih dari 3 hari.';
            }

            $lines = $orders->map(function (ServiceOrder $o) {
                $unit = trim(($o->device?->brand ?? '').' '.($o->device?->model ?? '')) ?: 'Perangkat';
                $customer = $o->customer?->name ?? 'Pelanggan';
                $tech = $o->technician?->name ?? 'Belum ditugaskan';
                $days = (int) Carbon::parse($o->created_at)->startOfDay()->diffInDays(today());

                return "- {$o->order_number} | {$customer} | Unit: {$unit} | Status: {$o->status->label()} | Teknisi: {$tech} | Menginap: {$days} hari";
            })->implode("\n");

            return "UNIT SERVIS MENGINAP > 3 HARI ({$orders->count()} unit):\n{$lines}";
        }

        if ($filter === 'waiting_approval') {
            $orders = ServiceOrder::with([
                'customer' => fn ($q) => $q->withTrashed(),
                'device' => fn ($q) => $q->withTrashed(),
            ])
                ->where('status', ServiceStatus::WAITING_APPROVAL->value)
                ->orderBy('updated_at')
                ->take(15)
                ->get();

            if ($orders->isEmpty()) {
                return 'DATA ANTREAN SERVIS: Tidak ada unit yang sedang menunggu persetujuan biaya dari pelanggan.';
            }

            $lines = $orders->map(function (ServiceOrder $o) {
                $unit = trim(($o->device?->brand ?? '').' '.($o->device?->model ?? '')) ?: 'Perangkat';
                $customer = $o->customer?->name ?? 'Pelanggan';
                $phone = $o->customer?->phone ?? '-';
                $est = 'Rp '.number_format((float) ($o->estimated_cost ?? 0), 0, ',', '.');

                return "- {$o->order_number} | {$customer} ({$phone}) | Unit: {$unit} | Estimasi: {$est}";
            })->implode("\n");

            return "UNIT MENUNGGU PERSETUJUAN BIAYA ({$orders->count()} unit):\n{$lines}";
        }

        $counts = ServiceOrder::selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $overdueCount = ServiceOrder::whereIn('status', $activeStatuses)
            ->where('created_at', '<=', now()->subDays(3))
            ->count();

        $atStoreCount = ServiceOrder::whereNotIn('status', [ServiceStatus::TAKEN->value, ServiceStatus::RETURNED->value])
            ->where('is_unit_left_at_store', true)
            ->count();

        $c = fn (ServiceStatus $s) => (int) ($counts[$s->value] ?? 0);

        return "RINGKASAN ANTREAN SERVIS BENGKEL SAAT INI:\n"
            ."- Menunggu Pengecekan: {$c(ServiceStatus::WAITING_CHECKING)} unit\n"
            ."- Menunggu Persetujuan Biaya: {$c(ServiceStatus::WAITING_APPROVAL)} unit\n"
            ."- Disetujui (Siap Dikerjakan): {$c(ServiceStatus::APPROVED)} unit\n"
            ."- Sedang Dikerjakan: {$c(ServiceStatus::IN_PROGRESS)} unit\n"
            ."- Selesai (Siap Diambil): {$c(ServiceStatus::COMPLETED)} unit\n"
            ."- Dibatalkan (Belum Diambil): {$c(ServiceStatus::CANCELLED)} unit\n"
            ."- Total Unit Fisik Berada di Toko: {$atStoreCount} unit\n"
            ."- Peringatan Menginap > 3 Hari (Aktif): {$overdueCount} unit";
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'filter' => $schema->string()
                ->description('Jenis data yang diminta: "overview" (ringkasan semua status), "ready_pickup" (unit selesai siap diambil), "overdue" (unit menginap > 3 hari), atau "waiting_approval" (menunggu persetujuan pelanggan). Default "overview".'),
        ];
    }
}

