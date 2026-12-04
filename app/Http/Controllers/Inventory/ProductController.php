<?php

namespace App\Http\Controllers\Inventory;

use App\Http\Controllers\Controller;
use App\Models\Product;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Inventory Product Controller
 * Manages the CRUD operations for laptops/PCs stock.
 * Handles image uploads, HPP protection, KPI summary, and soft-delete safe cleanup.
 */
class ProductController extends Controller
{
    public function index(Request $request): Response
    {
        $isAdmin = (bool) auth()->user()?->hasRole('administrator');

        $query = Product::query();

        // 1. Filter Pencarian (Nama Laptop, Brand, atau Spesifikasi)
        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('brand', 'like', "%{$search}%")
                    ->orWhere('processor', 'like', "%{$search}%")
                    ->orWhere('ram', 'like', "%{$search}%")
                    ->orWhere('storage', 'like', "%{$search}%")
                    ->orWhere('vga', 'like', "%{$search}%");
            });
        }

        // 2. Filter Status Ketersediaan
        if ($filterStatus = $request->input('filter_status')) {
            if ($filterStatus !== 'all') {
                $query->where('status', $filterStatus);
            }
        }

        $products = $query->latest('id')
            ->paginate($this->resolvePerPage($request))
            ->withQueryString()
            ->through(fn (Product $product) => [
                'id' => $product->id,
                'slug' => $product->slug,
                'name' => $product->name,
                'brand' => $product->brand,
                'processor' => $product->processor,
                'ram' => $product->ram,
                'storage' => $product->storage,
                'vga' => $product->vga,
                'condition_notes' => $product->condition_notes,
                'purchase_price' => $isAdmin ? (string) $product->purchase_price : null,
                'selling_price' => (string) $product->selling_price,
                'image_path' => $product->image_path,
                'warranty_days' => (int) $product->warranty_days,
                'status' => $product->status->value,
            ]);

        $summary = [
            'total_units' => Product::count(),
            'ready_count' => Product::where('status', 'ready')->count(),
            'booked_count' => Product::where('status', 'booked')->count(),
            'sold_count' => Product::where('status', 'sold')->count(),
            'ready_asset_value' => $isAdmin
                ? (float) Product::where('status', 'ready')->sum('purchase_price')
                : null,
        ];

        return Inertia::render('inventory/products/list', [
            'products' => $products,
            'summary' => $summary,
            'filters' => [
                'search' => $request->input('search', ''),
                'filter_status' => $request->input('filter_status', 'all'),
                'per_page' => $this->resolvePerPageParam($request),
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'brand' => ['nullable', 'string', 'max:50'],
            'processor' => ['nullable', 'string', 'max:100'],
            'ram' => ['nullable', 'string', 'max:50'],
            'storage' => ['nullable', 'string', 'max:100'],
            'vga' => ['nullable', 'string', 'max:100'],
            'condition_notes' => ['nullable', 'string'],
            'purchase_price' => ['required', 'numeric', 'min:0'],
            'selling_price' => ['required', 'numeric', 'min:0'],
            'warranty_days' => ['required', 'integer', 'min:0'],
            'status' => ['required', 'string', 'in:ready,booked,sold'],
            'image' => ['nullable', 'image', 'mimes:jpeg,png,jpg,webp', 'max:2048'],
        ]);

        $validated['slug'] = Str::slug($validated['name']).'-'.time();

        if ($request->hasFile('image')) {
            $validated['image_path'] = $request->file('image')->store('products', 'public');
        }

        unset($validated['image']);

        Product::create($validated);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Katalog laptop berhasil ditambahkan.',
        ]);

        return back();
    }

    public function update(Request $request, Product $product): RedirectResponse
    {
        $isAdmin = (bool) auth()->user()?->hasRole('administrator');

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'brand' => ['nullable', 'string', 'max:50'],
            'processor' => ['nullable', 'string', 'max:100'],
            'ram' => ['nullable', 'string', 'max:50'],
            'storage' => ['nullable', 'string', 'max:100'],
            'vga' => ['nullable', 'string', 'max:100'],
            'condition_notes' => ['nullable', 'string'],
            'purchase_price' => [$isAdmin ? 'required' : 'nullable', 'numeric', 'min:0'],
            'selling_price' => ['required', 'numeric', 'min:0'],
            'warranty_days' => ['required', 'integer', 'min:0'],
            'status' => ['required', 'string', 'in:ready,booked,sold'],
            'image' => ['nullable', 'image', 'mimes:jpeg,png,jpg,webp', 'max:2048'],
        ]);

        if (! $isAdmin) {
            unset($validated['purchase_price']);
        }

        if ($product->name !== $validated['name']) {
            $validated['slug'] = Str::slug($validated['name']).'-'.time();
        }

        if ($request->hasFile('image')) {
            if ($product->image_path) {
                Storage::disk('public')->delete($product->image_path);
            }
            $validated['image_path'] = $request->file('image')->store('products', 'public');
        }

        unset($validated['image']);

        $product->update($validated);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Data laptop berhasil diperbarui.',
        ]);

        return back();
    }

    public function destroy(Product $product): RedirectResponse
    {
        // Jangan hapus jika sedang di-booking atau sudah terjual
        if ($product->status->value !== 'ready') {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'Tidak dapat menghapus laptop yang sedang di-booking atau sudah terjual.',
            ]);

            return back();
        }

        // PENTING: Jangan hapus file gambar saat Soft Delete agar tetap utuh bila di-restore dari Arsip Data.
        // Penghapusan file fisik dilakukan di TrashController::forceDelete().
        $product->delete();

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Produk {$product->name} berhasil dipindahkan ke Arsip Data.",
        ]);

        return back();
    }
}
