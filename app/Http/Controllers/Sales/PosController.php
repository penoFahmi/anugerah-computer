<?php

namespace App\Http\Controllers\Sales;

use App\Enums\TransactionCategory;
use App\Enums\TransactionType;
use App\Http\Controllers\Controller;
use App\Models\PosTransaction;
use App\Models\PosTransactionItem;
use App\Models\Product;
use App\Models\SparePart;
use App\Models\StoreSetting;
use App\Models\Transaction;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Point of Sale (POS) Controller
 * Handles retail transactions for both spare parts and products (laptops/PCs).
 * Ensures atomicity of transactions using database transactions and row locking.
 */
class PosController extends Controller
{
    /**
     * Menampilkan antarmuka Kasir (POS) beserta riwayat transaksi hari ini untuk cetak ulang struk.
     */
    public function index(): Response
    {
        $store = StoreSetting::first();

        $todayTransactions = PosTransaction::with([
            'user:id,name',
            'customer:id,name,phone',
            'items.product:id,name',
            'items.sparePart:id,name',
        ])
            ->whereDate('created_at', today())
            ->latest()
            ->limit(25)
            ->get()
            ->map(fn (PosTransaction $tx) => [
                'id' => $tx->id,
                'invoice_number' => $tx->invoice_number,
                'date' => Carbon::parse($tx->created_at)->locale('id')->translatedFormat('d M Y, H:i'),
                'cashier_name' => $tx->user?->name ?? 'Kasir',
                'customer_name' => $tx->customer?->name ?? 'Pelanggan Umum',
                'payment_method' => $tx->payment_method,
                'total_amount' => (float) $tx->total_amount,
                'discount' => (float) $tx->discount,
                'final_amount' => (float) $tx->final_amount,
                'paid_amount' => (float) $tx->paid_amount,
                'change' => max(0, (float) $tx->paid_amount - (float) $tx->final_amount),
                'items' => $tx->items->map(fn (PosTransactionItem $it) => [
                    'name' => $it->product?->name ?? $it->sparePart?->name ?? 'Item',
                    'quantity' => (int) $it->quantity,
                    'price' => (float) $it->price,
                    'subtotal' => (float) $it->subtotal,
                ])->values(),
            ]);

        return Inertia::render('sales/pos/list', [
            'todayTransactions' => $todayTransactions,
            'storeInfo' => [
                'name' => $store?->store_name ?: 'Anugerah Computer',
                'address' => $store?->address ?: '',
                'phone' => $store?->phone ?: '',
            ],
        ]);
    }

    /**
     * Memproses pembayaran atomik, memotong stok / menandai laptop terjual, dan mencatat ke Arus Kas.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'customer_id' => ['nullable', 'exists:customers,id'],
            'cart_items' => ['required', 'array', 'min:1'],
            'cart_items.*.type' => ['required', 'in:sparepart,product'],
            'cart_items.*.id' => ['required', 'integer'],
            'cart_items.*.quantity' => ['required', 'integer', 'min:1'],
            'cart_items.*.price' => ['required', 'numeric', 'min:0'],
            'total_amount' => ['required', 'numeric', 'min:0'],
            'discount' => ['required', 'numeric', 'min:0'],
            'final_amount' => ['required', 'numeric', 'min:0'],
            'paid_amount' => ['required', 'numeric', 'min:0'],
            'payment_method' => ['required', 'in:cash,transfer,qris'],
        ]);

        if ($validated['paid_amount'] < $validated['final_amount']) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'Uang pembayaran kurang dari total belanja!',
            ]);

            return back();
        }

        try {
            $invoiceNumber = 'INV-'.date('Ymd').'-'.strtoupper(Str::random(5));
            $receiptItems = [];

            $pos = DB::transaction(function () use ($validated, $invoiceNumber, &$receiptItems) {
                $pos = PosTransaction::create([
                    'invoice_number' => $invoiceNumber,
                    'user_id' => auth()->id(),
                    'customer_id' => $validated['customer_id'] ?? null,
                    'total_amount' => $validated['total_amount'],
                    'discount' => $validated['discount'],
                    'final_amount' => $validated['final_amount'],
                    'paid_amount' => $validated['paid_amount'],
                    'payment_method' => $validated['payment_method'],
                ]);

                foreach ($validated['cart_items'] as $item) {
                    $subtotal = $item['quantity'] * $item['price'];

                    if ($item['type'] === 'sparepart') {
                        $sparepart = SparePart::lockForUpdate()->findOrFail($item['id']);

                        if (! $sparepart->is_always_indent && $sparepart->stock < $item['quantity']) {
                            throw new \RuntimeException(
                                "Stok {$sparepart->name} tidak mencukupi (tersedia: {$sparepart->stock}, diminta: {$item['quantity']})."
                            );
                        }

                        PosTransactionItem::create([
                            'pos_transaction_id' => $pos->id,
                            'spare_part_id' => $sparepart->id,
                            'quantity' => $item['quantity'],
                            'price' => $item['price'],
                            'subtotal' => $subtotal,
                        ]);

                        if (! $sparepart->is_always_indent) {
                            $sparepart->decrement('stock', $item['quantity']);
                        }

                        $receiptItems[] = [
                            'name' => $sparepart->name,
                            'quantity' => (int) $item['quantity'],
                            'price' => (float) $item['price'],
                            'subtotal' => (float) $subtotal,
                        ];
                    } elseif ($item['type'] === 'product') {
                        $product = Product::lockForUpdate()->findOrFail($item['id']);

                        if ($product->status->value !== 'ready') {
                            throw new \RuntimeException(
                                "Unit {$product->name} sudah tidak tersedia (status: {$product->status->value})."
                            );
                        }

                        PosTransactionItem::create([
                            'pos_transaction_id' => $pos->id,
                            'product_id' => $product->id,
                            'quantity' => 1,
                            'price' => $item['price'],
                            'subtotal' => $subtotal,
                        ]);

                        $product->update(['status' => 'sold']);

                        $receiptItems[] = [
                            'name' => $product->name,
                            'quantity' => 1,
                            'price' => (float) $item['price'],
                            'subtotal' => (float) $subtotal,
                        ];
                    }
                }

                Transaction::create([
                    'pos_transaction_id' => $pos->id,
                    'user_id' => auth()->id(),
                    'type' => TransactionType::INCOME,
                    'category' => TransactionCategory::POS_RETAIL,
                    'amount' => $validated['final_amount'],
                    'payment_method' => $validated['payment_method'],
                    'notes' => 'Penjualan Kasir POS No. Invoice: '.$invoiceNumber,
                    'transaction_date' => now(),
                ]);

                return $pos->load('customer:id,name');
            });

            Inertia::flash('toast', [
                'type' => 'success',
                'message' => "Transaksi {$invoiceNumber} berhasil dibayar dan dicatat!",
            ]);

            Inertia::flash('invoice_data', [
                'invoice_number' => $invoiceNumber,
                'date' => now()->locale('id')->translatedFormat('d M Y, H:i'),
                'cashier_name' => auth()->user()?->name ?? 'Kasir',
                'customer_name' => $pos->customer?->name ?? 'Pelanggan Umum',
                'payment_method' => $pos->payment_method,
                'total_amount' => (float) $pos->total_amount,
                'discount' => (float) $pos->discount,
                'final_amount' => (float) $pos->final_amount,
                'paid_amount' => (float) $pos->paid_amount,
                'change' => max(0, (float) $pos->paid_amount - (float) $pos->final_amount),
                'items' => $receiptItems,
            ]);

            return back();
        } catch (\Exception $e) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => $e->getMessage(),
            ]);

            return back();
        }
    }
}
