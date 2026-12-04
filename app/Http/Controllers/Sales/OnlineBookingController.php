<?php

namespace App\Http\Controllers\Sales;

use App\Enums\BookingStatus;
use App\Enums\ProductStatus;
use App\Enums\TransactionCategory;
use App\Enums\TransactionType;
use App\Events\OnlineBookingBroadcast;
use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\OnlineBooking;
use App\Models\PosTransaction;
use App\Models\PosTransactionItem;
use App\Models\Product;
use App\Models\Transaction;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class OnlineBookingController extends Controller
{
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
     * Menampilkan daftar antrean Pesanan Daring (Booking Online) beserta KPI & filter.
     */
    public function index(Request $request): Response
    {
        $query = OnlineBooking::with([
            'product' => fn ($q) => $q->withTrashed(),
        ]);

        if ($search = trim((string) $request->input('search', ''))) {
            $normalizedPhone = $this->normalizePhone($search);
            $query->where(function ($q) use ($search, $normalizedPhone) {
                $q->where('customer_name', 'like', "%{$search}%")
                    ->orWhere('booking_number', 'like', "%{$search}%")
                    ->orWhere('customer_phone', 'like', "%{$search}%")
                    ->orWhereHas('product', fn ($qp) => $qp->withTrashed()->where('name', 'like', "%{$search}%"));

                if ($normalizedPhone !== '' && $normalizedPhone !== $search) {
                    $q->orWhere('customer_phone', 'like', "%{$normalizedPhone}%");
                }
            });
        }

        if ($status = $request->input('status')) {
            if ($status !== 'all') {
                $query->where('status', $status);
            }
        }

        $bookings = $query->latest()
            ->paginate($this->resolvePerPage($request))
            ->withQueryString()
            ->through(function (OnlineBooking $item) {
                $statusVal = $item->status instanceof BookingStatus ? $item->status->value : (string) $item->status;
                $statusLabel = $item->status instanceof BookingStatus ? $item->status->label() : $statusVal;
                $isActive = in_array($statusVal, [BookingStatus::PENDING->value, BookingStatus::CONFIRMED->value], true);
                $isExpired = $isActive && $item->expires_at && Carbon::parse($item->expires_at)->isPast();

                return [
                    'id' => $item->id,
                    'booking_number' => $item->booking_number,
                    'customer_name' => $item->customer_name,
                    'customer_phone' => $item->customer_phone,
                    'product_id' => $item->product_id,
                    'status' => $statusVal,
                    'status_label' => $statusLabel,
                    'is_expired' => $isExpired,
                    'expires_at' => $item->expires_at?->toISOString(),
                    'expires_at_formatted' => $item->expires_at
                        ? Carbon::parse($item->expires_at)->locale('id')->translatedFormat('d M Y, H:i')
                        : '-',
                    'created_at' => $item->created_at?->toISOString(),
                    'created_at_formatted' => $item->created_at
                        ? Carbon::parse($item->created_at)->locale('id')->translatedFormat('d M Y, H:i')
                        : '-',
                    'product' => $item->product ? [
                        'id' => $item->product->id,
                        'name' => $item->product->name,
                        'brand' => $item->product->brand,
                        'selling_price' => (string) $item->product->selling_price,
                        'status' => $item->product->status->value,
                        'image_path' => $item->product->image_path,
                    ] : null,
                ];
            });

        $summary = [
            'pending_count' => OnlineBooking::where('status', BookingStatus::PENDING->value)->count(),
            'confirmed_count' => OnlineBooking::where('status', BookingStatus::CONFIRMED->value)->count(),
            'success_count' => OnlineBooking::where('status', BookingStatus::SUCCESS->value)->count(),
            'cancelled_count' => OnlineBooking::where('status', BookingStatus::CANCELLED->value)->count(),
        ];

        return Inertia::render('sales/online-booking/list', [
            'bookings' => $bookings,
            'summary' => $summary,
            'filters' => [
                'search' => $request->input('search', ''),
                'status' => $request->input('status', 'all'),
                'per_page' => $this->resolvePerPageParam($request),
            ],
        ]);
    }

    /**
     * Memperbarui status Pesanan Daring:
     * - confirmed: Konfirmasi booking (unit tetap booked)
     * - cancelled: Batalkan booking & otomatis kembalikan status produk menjadi ready
     * - success: Selesaikan penjualan (produk -> sold, buat POS invoice & catat Arus Kas)
     */
    public function updateStatus(Request $request, OnlineBooking $onlineBooking): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'in:confirmed,success,cancelled'],
            'payment_method' => ['nullable', 'in:cash,transfer,qris'],
            'discount' => ['nullable', 'numeric', 'min:0'],
        ]);

        $currentStatus = $onlineBooking->status instanceof BookingStatus
            ? $onlineBooking->status->value
            : (string) $onlineBooking->status;
        $targetStatus = $validated['status'];

        if (in_array($currentStatus, [BookingStatus::SUCCESS->value, BookingStatus::CANCELLED->value], true)) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'Pesanan ini sudah selesai/dibatalkan dan tidak dapat diubah lagi.',
            ]);

            return back();
        }

        try {
            $message = '';

            DB::transaction(function () use ($onlineBooking, $targetStatus, $validated, &$message) {
                $product = $onlineBooking->product_id
                    ? Product::lockForUpdate()->find($onlineBooking->product_id)
                    : null;

                if ($targetStatus === BookingStatus::CONFIRMED->value) {
                    $onlineBooking->update([
                        'status' => BookingStatus::CONFIRMED,
                        // Perpanjang 24 jam lagi setelah dikonfirmasi admin
                        'expires_at' => now()->addHours(24),
                    ]);

                    if ($product && $product->status === ProductStatus::READY) {
                        $product->update(['status' => ProductStatus::BOOKED]);
                    }

                    $message = "Booking {$onlineBooking->booking_number} berhasil dikonfirmasi.";
                } elseif ($targetStatus === BookingStatus::CANCELLED->value) {
                    $onlineBooking->update(['status' => BookingStatus::CANCELLED]);

                    // Kembalikan unit ke katalog Ready agar bisa dibeli pelanggan lain
                    if ($product && $product->status === ProductStatus::BOOKED) {
                        $product->update(['status' => ProductStatus::READY]);
                    }

                    $message = "Booking {$onlineBooking->booking_number} dibatalkan dan status laptop dikembalikan ke Tersedia (Ready).";
                } elseif ($targetStatus === BookingStatus::SUCCESS->value) {
                    if (! $product) {
                        throw new \RuntimeException('Produk terkait tidak ditemukan.');
                    }

                    if ($product->status === ProductStatus::SOLD) {
                        throw new \RuntimeException("Produk {$product->name} sudah berstatus Terjual (Sold).");
                    }

                    $sellingPrice = (float) $product->selling_price;
                    $discount = min($sellingPrice, (float) ($validated['discount'] ?? 0));
                    $finalAmount = max(0, $sellingPrice - $discount);
                    $paymentMethod = $validated['payment_method'] ?? 'cash';

                    $normalizedPhone = $this->normalizePhone($onlineBooking->customer_phone);
                    $customer = $normalizedPhone !== ''
                        ? Customer::firstOrCreate(
                            ['phone' => $normalizedPhone],
                            ['name' => $onlineBooking->customer_name]
                        )
                        : null;

                    $invoiceNumber = 'INV-'.date('Ymd').'-'.strtoupper(Str::random(5));

                    $pos = PosTransaction::create([
                        'invoice_number' => $invoiceNumber,
                        'user_id' => auth()->id(),
                        'customer_id' => $customer?->id,
                        'total_amount' => $sellingPrice,
                        'discount' => $discount,
                        'final_amount' => $finalAmount,
                        'paid_amount' => $finalAmount,
                        'payment_method' => $paymentMethod,
                    ]);

                    PosTransactionItem::create([
                        'pos_transaction_id' => $pos->id,
                        'product_id' => $product->id,
                        'quantity' => 1,
                        'price' => $sellingPrice,
                        'subtotal' => $sellingPrice,
                    ]);

                    Transaction::create([
                        'pos_transaction_id' => $pos->id,
                        'user_id' => auth()->id(),
                        'type' => TransactionType::INCOME,
                        'category' => TransactionCategory::POS_RETAIL,
                        'amount' => $finalAmount,
                        'payment_method' => $paymentMethod,
                        'notes' => "Penjualan Booking Online ({$onlineBooking->booking_number} / {$invoiceNumber}) - {$product->name}",
                        'transaction_date' => now(),
                    ]);

                    $product->update(['status' => ProductStatus::SOLD]);
                    $onlineBooking->update(['status' => BookingStatus::SUCCESS]);

                    $message = "Penjualan booking {$onlineBooking->booking_number} selesai ({$invoiceNumber}) dan masuk ke Arus Kas!";
                }
            });

            try {
                $onlineBooking->refresh();
                broadcast(new OnlineBookingBroadcast(
                    $onlineBooking,
                    'updated',
                    $onlineBooking->product()->withTrashed()->value('name'),
                ))->toOthers();
            } catch (\Throwable $broadcastError) {
                Log::warning('Gagal broadcast update booking online: '.$broadcastError->getMessage());
            }

            Inertia::flash('toast', [
                'type' => 'success',
                'message' => $message,
            ]);
        } catch (\Exception $e) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => $e->getMessage(),
            ]);
        }

        return back();
    }
}
