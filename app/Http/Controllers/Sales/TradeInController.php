<?php

namespace App\Http\Controllers\Sales;

use App\Enums\ProductStatus;
use App\Enums\TransactionCategory;
use App\Enums\TransactionType;
use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\Product;
use App\Models\PurchaseOrder;
use App\Models\Transaction;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class TradeInController extends Controller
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
     * Menampilkan daftar pembelian barang bekas (Trade-In) dengan filter & KPI.
     */
    public function index(Request $request): Response
    {
        $query = PurchaseOrder::with([
            'customer' => fn ($q) => $q->withTrashed(),
            'user:id,name',
            'transaction:id,purchase_order_id,payment_method',
        ]);

        if ($search = trim((string) $request->input('search', ''))) {
            $normalizedPhone = $this->normalizePhone($search);
            $query->where(function ($q) use ($search, $normalizedPhone) {
                $q->where('item_name', 'like', "%{$search}%")
                    ->orWhere('purchase_number', 'like', "%{$search}%")
                    ->orWhere('serial_number', 'like', "%{$search}%")
                    ->orWhereHas('customer', function ($qc) use ($search, $normalizedPhone) {
                        $qc->withTrashed()
                            ->where('name', 'like', "%{$search}%")
                            ->orWhere('phone', 'like', "%{$search}%");
                        if ($normalizedPhone !== '' && $normalizedPhone !== $search) {
                            $qc->orWhere('phone', 'like', "%{$normalizedPhone}%");
                        }
                    });
            });
        }

        if ($method = $request->input('payment_method')) {
            if ($method !== 'all') {
                $query->whereHas('transaction', fn ($q) => $q->where('payment_method', $method));
            }
        }

        if ($request->filled('date_from')) {
            $query->whereDate('created_at', '>=', $request->input('date_from'));
        }

        if ($request->filled('date_to')) {
            $query->whereDate('created_at', '<=', $request->input('date_to'));
        }

        $filteredCount = (clone $query)->count();
        $filteredExpense = (float) (clone $query)->sum('purchase_price');
        $monthExpense = (float) PurchaseOrder::whereYear('created_at', now()->year)
            ->whereMonth('created_at', now()->month)
            ->sum('purchase_price');

        $tradeIns = $query->latest()
            ->paginate($this->resolvePerPage($request))
            ->withQueryString()
            ->through(fn (PurchaseOrder $po) => [
                'id' => $po->id,
                'purchase_number' => $po->purchase_number,
                'customer_id' => $po->customer_id,
                'item_name' => $po->item_name,
                'serial_number' => $po->serial_number,
                'specification_summary' => $po->specification_summary,
                'condition_notes' => $po->condition_notes,
                'purchase_price' => (float) $po->purchase_price,
                'payment_method' => $po->transaction?->payment_method ?? 'cash',
                'user_name' => $po->user?->name ?? 'Admin',
                'customer' => $po->customer ? [
                    'id' => $po->customer->id,
                    'name' => $po->customer->name,
                    'phone' => $po->customer->phone,
                ] : null,
                'created_at' => $po->created_at?->toISOString(),
            ]);

        return Inertia::render('sales/trade-in/list', [
            'tradeIns' => $tradeIns,
            'summary' => [
                'total_count' => $filteredCount,
                'month_expense' => $monthExpense,
                'filtered_expense' => $filteredExpense,
            ],
            'filters' => [
                'search' => $request->input('search', ''),
                'payment_method' => $request->input('payment_method', 'all'),
                'date_from' => $request->input('date_from', ''),
                'date_to' => $request->input('date_to', ''),
                'per_page' => $this->resolvePerPageParam($request),
            ],
        ]);
    }

    /**
     * Menyimpan data pembelian laptop second (Trade-In) dan mencatat pengeluaran kas.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'phone' => ['required', 'string', 'max:20'],
            'name' => ['required', 'string', 'max:255'],
            'item_name' => ['required', 'string', 'max:255'],
            'serial_number' => ['nullable', 'string', 'max:255'],
            'specification_summary' => ['required', 'string'],
            'condition_notes' => ['required', 'string'],
            'purchase_price' => ['required', 'numeric', 'min:0'],
            'payment_method' => ['nullable', 'in:cash,transfer,qris'],
        ]);

        try {
            DB::transaction(function () use ($validated) {
                $customer = Customer::firstOrCreate(
                    ['phone' => $validated['phone']],
                    ['name' => $validated['name']]
                );

                $datePrefix = 'TRD-'.now()->format('Ymd').'-';
                $lastOrder = PurchaseOrder::withTrashed()
                    ->where('purchase_number', 'like', $datePrefix.'%')
                    ->orderBy('purchase_number', 'desc')
                    ->lockForUpdate()
                    ->first();

                $nextSequence = $lastOrder ? (int) substr($lastOrder->purchase_number, -4) + 1 : 1;
                $purchaseNumber = $datePrefix.str_pad((string) $nextSequence, 4, '0', STR_PAD_LEFT);

                $purchaseOrder = PurchaseOrder::create([
                    'purchase_number' => $purchaseNumber,
                    'customer_id' => $customer->id,
                    'item_name' => $validated['item_name'],
                    'serial_number' => $validated['serial_number'],
                    'specification_summary' => $validated['specification_summary'],
                    'condition_notes' => $validated['condition_notes'],
                    'purchase_price' => $validated['purchase_price'],
                    'user_id' => auth()->id(),
                ]);

                Transaction::create([
                    'purchase_order_id' => $purchaseOrder->id,
                    'user_id' => auth()->id(),
                    'type' => TransactionType::EXPENSE,
                    'category' => TransactionCategory::TRADE_IN,
                    'amount' => $validated['purchase_price'],
                    'notes' => "Pembelian unit {$validated['item_name']} dari {$customer->name} (No: {$purchaseNumber})",
                    'transaction_date' => now(),
                    'payment_method' => $validated['payment_method'] ?? 'cash',
                ]);
            });

            Inertia::flash('toast', [
                'type' => 'success',
                'message' => 'Pembelian barang bekas berhasil dicatat dan memotong kas toko!',
            ]);

            return back();
        } catch (\Exception $e) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'Terjadi kesalahan sistem: '.$e->getMessage(),
            ]);

            return back()->withInput();
        }
    }

    /**
     * Memasukkan unit hasil Trade-In langsung ke Katalog Produk Laptop (Status: Ready).
     */
    public function promoteToCatalog(Request $request, PurchaseOrder $purchaseOrder): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'brand' => ['nullable', 'string', 'max:50'],
            'processor' => ['nullable', 'string', 'max:100'],
            'ram' => ['nullable', 'string', 'max:50'],
            'storage' => ['nullable', 'string', 'max:100'],
            'vga' => ['nullable', 'string', 'max:100'],
            'selling_price' => ['required', 'numeric', 'min:0'],
            'warranty_days' => ['required', 'integer', 'min:0'],
            'condition_notes' => ['nullable', 'string'],
        ], [
            'selling_price.required' => 'Harga jual katalog wajib diisi.',
        ]);

        $product = Product::create([
            'slug' => Str::slug($validated['name']).'-'.time(),
            'name' => $validated['name'],
            'brand' => $validated['brand'] ?: null,
            'processor' => $validated['processor'] ?: null,
            'ram' => $validated['ram'] ?: null,
            'storage' => $validated['storage'] ?: null,
            'vga' => $validated['vga'] ?: null,
            'condition_notes' => $validated['condition_notes'] ?: $purchaseOrder->condition_notes,
            'purchase_price' => $purchaseOrder->purchase_price,
            'selling_price' => $validated['selling_price'],
            'warranty_days' => $validated['warranty_days'],
            'status' => ProductStatus::READY,
        ]);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Unit {$product->name} berhasil dimasukkan ke Katalog Laptop (Ready)!",
        ]);

        return back();
    }
}
