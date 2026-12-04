<?php

namespace App\Http\Controllers\Services;

use App\Enums\ServiceStatus;
use App\Enums\TransactionCategory;
use App\Enums\TransactionType;
use App\Enums\WarrantyStatus;
use App\Events\ServiceOrderCreated;
use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\ServiceOrder;
use App\Models\Transaction;
use App\Models\Warranty;
use App\Services\ServiceOrderService;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;
use Inertia\Response;

class WarrantyController extends Controller
{
    /**
     * Normalisasi nomor HP untuk pencarian (08... -> 628...).
     */
    private function normalizePhone(?string $value): string
    {
        if (! $value) {
            return '';
        }

        $clean = preg_replace('/[^0-9]/', '', $value) ?? '';

        if ($clean === '') {
            return '';
        }

        if (str_starts_with($clean, '0')) {
            return '62'.substr($clean, 1);
        }

        if (str_starts_with($clean, '8')) {
            return '62'.$clean;
        }

        return $clean;
    }

    /**
     * Menampilkan daftar garansi (Aktif, Akan Habis, Pernah Diklaim, Kedaluwarsa, Hangus/Void).
     */
    public function index(Request $request): Response
    {
        $filters = $request->only(['search', 'status', 'per_page']);
        $perPage = $this->resolvePerPageParam($request);
        $today = today();

        $query = Warranty::with([
            'serviceOrder' => fn ($q) => $q->withTrashed(),
            'serviceOrder.customer' => fn ($q) => $q->withTrashed(),
            'serviceOrder.device' => fn ($q) => $q->withTrashed(),
            'serviceOrder.transactions',
            'posTransaction',
            'posTransaction.customer' => fn ($q) => $q->withTrashed(),
            'posTransaction.items.product' => fn ($q) => $q->withTrashed(),
        ]);

        // Bungkus pencarian dalam closure agar tidak bocor menimpa filter status
        if (! empty($filters['search'])) {
            $search = trim((string) $filters['search']);
            $normalizedPhone = $this->normalizePhone($search);

            $query->where(function (Builder $q) use ($search, $normalizedPhone) {
                $q->where('warranty_code', 'like', "%{$search}%")
                    ->orWhereHas('serviceOrder', function (Builder $qs) use ($search, $normalizedPhone) {
                        $qs->withTrashed()
                            ->where('order_number', 'like', "%{$search}%")
                            ->orWhereHas('customer', function (Builder $qc) use ($search, $normalizedPhone) {
                                $qc->withTrashed()
                                    ->where('name', 'like', "%{$search}%")
                                    ->orWhere('phone', 'like', "%{$search}%");
                                if ($normalizedPhone !== '' && $normalizedPhone !== $search) {
                                    $qc->orWhere('phone', 'like', "%{$normalizedPhone}%");
                                }
                            });
                    });
            });
        }

        if (! empty($filters['status']) && $filters['status'] !== 'all') {
            match ($filters['status']) {
                'active' => $query->where('status', WarrantyStatus::ACTIVE->value)
                    ->whereDate('end_date', '>=', $today),
                'expiring_soon' => $query->where('status', WarrantyStatus::ACTIVE->value)
                    ->whereDate('end_date', '>=', $today)
                    ->whereDate('end_date', '<=', $today->copy()->addDays(7)),
                'expired' => $query->where(function (Builder $q) use ($today) {
                    $q->where('status', WarrantyStatus::EXPIRED->value)
                        ->orWhere(function (Builder $q2) use ($today) {
                            $q2->where('status', WarrantyStatus::ACTIVE->value)
                                ->whereDate('end_date', '<', $today);
                        });
                }),
                'claimed' => $query->where('claim_count', '>', 0),
                'void' => $query->where('status', WarrantyStatus::VOID->value),
                default => null,
            };
        }

        $limit = $this->resolvePerPage($request);
        $warranties = $query->latest()->paginate($limit)->withQueryString();

        $warranties->through(function (Warranty $w) use ($today) {
            $rawStatus = $w->status instanceof WarrantyStatus ? $w->status->value : (string) $w->status;
            $endDate = Carbon::parse($w->end_date)->startOfDay();
            $isExpired = $rawStatus === WarrantyStatus::ACTIVE->value && $endDate->lt($today);
            $currentStatus = $isExpired ? WarrantyStatus::EXPIRED->value : $rawStatus;

            // Hitung sisa hari garansi (positif = tersisa, 0 = berakhir hari ini, negatif = lewat)
            $daysRemaining = (int) $today->diffInDays($endDate, false);
            $isPosWarranty = ! $w->service_order_id && (bool) $w->pos_transaction_id;
            $posProduct = $isPosWarranty
                ? $w->posTransaction?->items?->first(fn ($i) => $i->product !== null)?->product
                : null;
            $refundableAmount = $isPosWarranty
                ? (float) ($w->posTransaction?->final_amount ?? 0)
                : ServiceOrderService::getRefundableAmountForWarranty($w);

            return [
                'id' => $w->id,
                'warranty_code' => $w->warranty_code,
                'service_order_id' => $w->service_order_id,
                'order_number' => $isPosWarranty
                    ? ($w->posTransaction?->invoice_number ?? '-')
                    : ($w->serviceOrder?->order_number ?? '-'),
                'customer_name' => $isPosWarranty
                    ? ($w->posTransaction?->customer?->name ?? 'Pelanggan POS')
                    : ($w->serviceOrder?->customer?->name ?? 'N/A'),
                'customer_phone' => $isPosWarranty
                    ? ($w->posTransaction?->customer?->phone ?? '-')
                    : ($w->serviceOrder?->customer?->phone ?? '-'),
                'device_name' => $isPosWarranty
                    ? ($posProduct?->name ?? 'Unit Laptop POS')
                    : (trim(($w->serviceOrder?->device?->brand ?? '').' '.($w->serviceOrder?->device?->model ?? '')) ?: '-'),
                'start_date' => Carbon::parse($w->start_date)->locale('id')->translatedFormat('d M Y'),
                'end_date' => $endDate->copy()->locale('id')->translatedFormat('d M Y'),
                'days_remaining' => $daysRemaining,
                'status' => $currentStatus,
                'claim_count' => (int) $w->claim_count,
                'notes' => $w->notes,
                'refundable_amount' => $refundableAmount,
            ];
        });

        $summary = [
            'active_count' => Warranty::where('status', WarrantyStatus::ACTIVE->value)
                ->whereDate('end_date', '>=', $today)
                ->count(),
            'expiring_soon_count' => Warranty::where('status', WarrantyStatus::ACTIVE->value)
                ->whereDate('end_date', '>=', $today)
                ->whereDate('end_date', '<=', $today->copy()->addDays(7))
                ->count(),
            'claimed_count' => Warranty::where('claim_count', '>', 0)->count(),
            'expired_or_void_count' => Warranty::where(function (Builder $q) use ($today) {
                $q->where('status', WarrantyStatus::VOID->value)
                    ->orWhere('status', WarrantyStatus::EXPIRED->value)
                    ->orWhere(function (Builder $q2) use ($today) {
                        $q2->where('status', WarrantyStatus::ACTIVE->value)
                            ->whereDate('end_date', '<', $today);
                    });
            })->count(),
        ];

        return Inertia::render('garansi/list', [
            'warranties' => $warranties,
            'summary' => $summary,
            'filters' => [
                'search' => $filters['search'] ?? '',
                'status' => $filters['status'] ?? 'all',
                'per_page' => $perPage,
            ],
        ]);
    }

    /**
     * Memperbarui status garansi (misalnya: dihanguskan secara manual/Void).
     */
    public function update(Request $request, Warranty $warranty): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'in:active,void'],
            'notes' => ['required', 'string', 'max:1000'],
        ]);

        $warranty->update($validated);

        $actionLabel = $validated['status'] === 'void' ? 'dihanguskan (Void)' : 'diaktifkan kembali';

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Garansi {$warranty->warranty_code} berhasil {$actionLabel}.",
        ]);

        return back();
    }

    /**
     * Memproses klaim garansi (divalidasi masih aktif & belum kedaluwarsa).
     * Menerbitkan pesanan servis (Service Order) baru dengan biaya Rp 0.
     */
    public function claim(Request $request, Warranty $warranty): RedirectResponse
    {
        $request->validate([
            'complaint' => ['required', 'string', 'max:1000'],
        ], [
            'complaint.required' => 'Keluhan klaim garansi wajib diisi.',
        ]);

        // Validasi status & masa berlaku garansi di backend
        $rawStatus = $warranty->status instanceof WarrantyStatus ? $warranty->status->value : (string) $warranty->status;
        $isExpired = Carbon::parse($warranty->end_date)->startOfDay()->lt(today());

        if ($rawStatus !== WarrantyStatus::ACTIVE->value || $isExpired) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => "Klaim ditolak! Garansi {$warranty->warranty_code} sudah tidak aktif atau telah kedaluwarsa.",
            ]);

            return back();
        }

        try {
            DB::transaction(function () use ($warranty, $request) {
                $warranty->increment('claim_count');

                if ($warranty->service_order_id) {
                    $oldOrder = $warranty->serviceOrder()->withTrashed()->firstOrFail();
                    $customerId = $oldOrder->customer_id;
                    $deviceId = $oldOrder->device_id;
                    $equipments = $oldOrder->equipments;
                } else {
                    $posTx = $warranty->posTransaction()->with([
                        'customer' => fn ($q) => $q->withTrashed(),
                        'items.product' => fn ($q) => $q->withTrashed(),
                    ])->firstOrFail();

                    $customer = $posTx->customer ?? Customer::firstOrCreate(
                        ['phone' => '620000000000'],
                        ['name' => 'Pelanggan POS']
                    );
                    $posProduct = $posTx->items->first(fn ($i) => $i->product !== null)?->product;
                    $device = $customer->devices()->create([
                        'device_type' => 'Laptop',
                        'brand' => $posProduct?->brand,
                        'model' => $posProduct?->name ?? 'Unit Laptop POS',
                    ]);

                    $customerId = $customer->id;
                    $deviceId = $device->id;
                    $equipments = [];
                }

                $datePrefix = 'SRV-'.now()->format('Ymd').'-';
                $lastOrder = ServiceOrder::withTrashed()
                    ->where('order_number', 'like', $datePrefix.'%')
                    ->orderBy('order_number', 'desc')
                    ->lockForUpdate()
                    ->first();

                $nextSequence = $lastOrder ? (int) substr($lastOrder->order_number, -3) + 1 : 1;
                $orderNumber = $datePrefix.str_pad((string) $nextSequence, 3, '0', STR_PAD_LEFT);

                $newOrder = ServiceOrder::create([
                    'order_number' => $orderNumber,
                    'customer_id' => $customerId,
                    'device_id' => $deviceId,
                    'complaint' => 'KLAIM GARANSI ('.$warranty->warranty_code.'): '.$request->complaint,
                    'equipments' => $equipments,
                    'status' => ServiceStatus::WAITING_CHECKING,
                    'is_technician_on_site' => false,
                    'is_unit_left_at_store' => true,
                    'estimated_cost' => 0,
                    'down_payment' => 0,
                    'created_by' => auth()->id(),
                ]);

                ServiceOrderCreated::dispatch($newOrder, false);
            });

            Inertia::flash('toast', [
                'type' => 'success',
                'message' => 'Klaim garansi berhasil diproses. Nota servis baru (Rp 0) telah diterbitkan.',
            ]);

            return redirect()->route('services.index');
        } catch (\Exception $e) {
            Log::error('Gagal memproses klaim garansi: '.$e->getMessage());

            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'Terjadi kesalahan sistem saat memproses klaim garansi.',
            ]);

            return back();
        }
    }

    /**
     * Memproses Refund Garansi penuh/sebagian langsung dari Modul Garansi (Skenario A).
     * Mencatat Kas Keluar (TransactionCategory::REFUND) tertaut ke nota asal dan otomatis
     * menutup (VOID) kartu garansi agar tidak dapat diklaim ulang.
     */
    public function refund(Request $request, Warranty $warranty): RedirectResponse
    {
        $validated = $request->validate([
            'refund_amount' => ['required', 'numeric', 'min:1'],
            'payment_method' => ['required', 'string', 'in:cash,transfer,qris'],
            'notes' => ['required', 'string', 'max:1000'],
        ], [
            'refund_amount.required' => 'Nominal pengembalian dana wajib diisi.',
            'refund_amount.min' => 'Nominal refund harus lebih dari Rp 0.',
            'notes.required' => 'Alasan refund garansi wajib diisi.',
        ]);

        $rawStatus = $warranty->status instanceof WarrantyStatus ? $warranty->status->value : (string) $warranty->status;
        $isExpired = Carbon::parse($warranty->end_date)->startOfDay()->lt(today());

        if ($rawStatus !== WarrantyStatus::ACTIVE->value || $isExpired) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => "Refund ditolak! Garansi {$warranty->warranty_code} sudah tidak aktif atau telah kedaluwarsa.",
            ]);

            return back();
        }

        $warranty->loadMissing([
            'serviceOrder' => fn ($q) => $q->withTrashed(),
            'serviceOrder.transactions',
            'posTransaction',
        ]);
        $isPosWarranty = ! $warranty->service_order_id && (bool) $warranty->pos_transaction_id;
        $maxRefundable = $isPosWarranty
            ? (float) ($warranty->posTransaction?->final_amount ?? 0)
            : ServiceOrderService::getRefundableAmountForWarranty($warranty);
        $refundAmount = (float) $validated['refund_amount'];

        if ($maxRefundable <= 0) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'Transaksi asal tidak memiliki sisa pembayaran yang dapat di-refund.',
            ]);

            return back();
        }

        if ($refundAmount > $maxRefundable) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'Nominal refund melebihi total pembayaran transaksi asal (Maks: Rp '.number_format($maxRefundable, 0, ',', '.').').',
            ]);

            return back();
        }

        try {
            DB::transaction(function () use ($warranty, $validated, $refundAmount, $isPosWarranty) {
                $refNumber = $isPosWarranty
                    ? ($warranty->posTransaction?->invoice_number ?? '-')
                    : ($warranty->serviceOrder?->order_number ?? '-');

                // 1. Catat Kas Keluar di Buku Kas (Cash-Basis pada tanggal refund)
                Transaction::create([
                    'service_order_id' => $warranty->service_order_id,
                    'pos_transaction_id' => $warranty->pos_transaction_id,
                    'user_id' => auth()->id(),
                    'type' => TransactionType::EXPENSE,
                    'category' => TransactionCategory::REFUND,
                    'amount' => $refundAmount,
                    'payment_method' => $validated['payment_method'],
                    'notes' => "Refund Garansi ({$warranty->warranty_code} / {$refNumber}): ".trim($validated['notes']),
                    'transaction_date' => now(),
                ]);

                // 2. Tutup permanen kartu garansi (VOID) agar tidak bisa diklaim dua kali
                $warranty->update([
                    'status' => WarrantyStatus::VOID,
                    'claim_count' => (int) $warranty->claim_count + 1,
                    'notes' => 'REFUND GARANSI Rp '.number_format($refundAmount, 0, ',', '.').' — '.trim($validated['notes']),
                ]);
            });

            Inertia::flash('toast', [
                'type' => 'success',
                'message' => "Refund Garansi {$warranty->warranty_code} sebesar Rp ".number_format($refundAmount, 0, ',', '.').' berhasil dicatat di Buku Kas & garansi ditutup.',
            ]);
        } catch (\Exception $e) {
            Log::error('Gagal memproses refund garansi: '.$e->getMessage());
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'Terjadi kesalahan saat memproses refund garansi.',
            ]);
        }

        return back();
    }
}
