<?php

namespace App\Http\Controllers\Inventory;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\ProductImage;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Inventory Product Controller
 * Manages the CRUD operations for laptops/PCs stock.
 * Handles multi-image gallery uploads, HPP protection, KPI summary, and soft-delete safe cleanup.
 */
class ProductController extends Controller
{
    private const MAX_IMAGES = 8;

    public function index(Request $request): Response
    {
        $isAdmin = (bool) auth()->user()?->hasRole('administrator');

        $query = Product::query()->with('images');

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
            ->through(function (Product $product) use ($isAdmin) {
                $images = $product->images->map(fn (ProductImage $img) => [
                    'id' => $img->id,
                    'image_path' => $img->image_path,
                    'url' => asset('storage/'.$img->image_path),
                    'caption' => $img->caption,
                    'sort_order' => (int) $img->sort_order,
                    'is_primary' => (bool) $img->is_primary,
                ])->values()->all();

                // Fallback jika produk lama belum ter-backfill ke product_images
                if (empty($images) && $product->image_path) {
                    $images = [[
                        'id' => 0,
                        'image_path' => $product->image_path,
                        'url' => asset('storage/'.$product->image_path),
                        'caption' => 'Tampak Depan',
                        'sort_order' => 0,
                        'is_primary' => true,
                    ]];
                }

                return [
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
                    'images' => $images,
                    'warranty_days' => (int) $product->warranty_days,
                    'status' => $product->status->value,
                ];
            });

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
            'image' => ['nullable', 'image', 'mimes:jpeg,png,jpg,webp', 'max:4096'],
            'new_images' => ['nullable', 'array', 'max:'.self::MAX_IMAGES],
            'new_images.*' => ['image', 'mimes:jpeg,png,jpg,webp', 'max:4096'],
            'new_images_meta' => ['nullable', 'array'],
            'new_images_meta.*.caption' => ['nullable', 'string', 'max:80'],
            'new_images_meta.*.sort_order' => ['nullable', 'integer', 'min:0'],
            'new_images_meta.*.is_primary' => ['nullable', 'boolean'],
        ]);

        $validated['slug'] = Str::slug($validated['name']).'-'.time();

        $uploadedPaths = [];

        try {
            DB::transaction(function () use ($request, $validated, &$uploadedPaths) {
                $productData = collect($validated)
                    ->except(['image', 'new_images', 'new_images_meta'])
                    ->all();

                $product = Product::create($productData);

                $newFiles = $request->file('new_images', []);
                $newMeta = $request->input('new_images_meta', []);

                if (is_array($newFiles) && count($newFiles) > 0) {
                    foreach ($newFiles as $idx => $file) {
                        if (! $file) {
                            continue;
                        }
                        $path = $file->store('products', 'public');
                        $uploadedPaths[] = $path;

                        $meta = $newMeta[$idx] ?? [];
                        $product->images()->create([
                            'image_path' => $path,
                            'caption' => isset($meta['caption']) && trim((string) $meta['caption']) !== ''
                                ? trim((string) $meta['caption'])
                                : null,
                            'sort_order' => isset($meta['sort_order']) ? (int) $meta['sort_order'] : $idx,
                            'is_primary' => filter_var($meta['is_primary'] ?? false, FILTER_VALIDATE_BOOLEAN),
                        ]);
                    }
                    $product->syncPrimaryImage();
                } elseif ($request->hasFile('image')) {
                    $path = $request->file('image')->store('products', 'public');
                    $uploadedPaths[] = $path;
                    $product->images()->create([
                        'image_path' => $path,
                        'caption' => 'Tampak Depan',
                        'sort_order' => 0,
                        'is_primary' => true,
                    ]);
                    $product->syncPrimaryImage();
                }
            });
        } catch (\Throwable $e) {
            foreach ($uploadedPaths as $path) {
                Storage::disk('public')->delete($path);
            }
            throw $e;
        }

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
            'image' => ['nullable', 'image', 'mimes:jpeg,png,jpg,webp', 'max:4096'],
            'sync_gallery' => ['nullable', 'boolean'],
            'existing_images' => ['nullable', 'array', 'max:'.self::MAX_IMAGES],
            'existing_images.*.id' => ['required', 'integer'],
            'existing_images.*.caption' => ['nullable', 'string', 'max:80'],
            'existing_images.*.sort_order' => ['nullable', 'integer', 'min:0'],
            'existing_images.*.is_primary' => ['nullable', 'boolean'],
            'new_images' => ['nullable', 'array', 'max:'.self::MAX_IMAGES],
            'new_images.*' => ['image', 'mimes:jpeg,png,jpg,webp', 'max:4096'],
            'new_images_meta' => ['nullable', 'array'],
            'new_images_meta.*.caption' => ['nullable', 'string', 'max:80'],
            'new_images_meta.*.sort_order' => ['nullable', 'integer', 'min:0'],
            'new_images_meta.*.is_primary' => ['nullable', 'boolean'],
        ]);

        $syncGallery = filter_var($request->input('sync_gallery', false), FILTER_VALIDATE_BOOLEAN);
        $existingInput = $request->input('existing_images', []);
        $newFiles = $request->file('new_images', []);
        $totalCount = (is_array($existingInput) ? count($existingInput) : 0)
            + (is_array($newFiles) ? count($newFiles) : 0);

        if ($syncGallery && $totalCount > self::MAX_IMAGES) {
            return back()->withErrors([
                'new_images' => 'Maksimal '.self::MAX_IMAGES.' foto per unit laptop.',
            ]);
        }

        if (! $isAdmin) {
            unset($validated['purchase_price']);
        }

        if ($product->name !== $validated['name']) {
            $validated['slug'] = Str::slug($validated['name']).'-'.time();
        }

        $uploadedPaths = [];
        $pathsToDelete = [];

        try {
            DB::transaction(function () use (
                $request,
                $product,
                $validated,
                $syncGallery,
                $existingInput,
                $newFiles,
                &$uploadedPaths,
                &$pathsToDelete
            ) {
                $productData = collect($validated)
                    ->except(['image', 'sync_gallery', 'existing_images', 'new_images', 'new_images_meta'])
                    ->all();

                $product->update($productData);

                if ($syncGallery) {
                    // 1. Jika produk lama punya image_path namun belum ada baris di product_images, pastikan ter-seed dulu jika masih dipertahankan
                    $keptIds = [];
                    foreach ((array) $existingInput as $idx => $item) {
                        $imgId = (int) ($item['id'] ?? 0);
                        $caption = isset($item['caption']) && trim((string) $item['caption']) !== ''
                            ? trim((string) $item['caption'])
                            : null;
                        $sortOrder = isset($item['sort_order']) ? (int) $item['sort_order'] : $idx;
                        $isPrimary = filter_var($item['is_primary'] ?? false, FILTER_VALIDATE_BOOLEAN);

                        if ($imgId > 0) {
                            $updated = $product->images()
                                ->where('id', $imgId)
                                ->update([
                                    'caption' => $caption,
                                    'sort_order' => $sortOrder,
                                    'is_primary' => $isPrimary,
                                ]);
                            if ($updated) {
                                $keptIds[] = $imgId;
                            }
                        } elseif ($imgId === 0 && $product->image_path && $product->images()->count() === 0) {
                            // Migrasi lazy untuk record legacy
                            $migrated = $product->images()->create([
                                'image_path' => $product->image_path,
                                'caption' => $caption,
                                'sort_order' => $sortOrder,
                                'is_primary' => $isPrimary,
                            ]);
                            $keptIds[] = $migrated->id;
                        }
                    }

                    // 2. Hapus gambar lama yang dihapus user dari galeri
                    $removedImages = $product->images()
                        ->when(count($keptIds) > 0, fn ($q) => $q->whereNotIn('id', $keptIds))
                        ->get();

                    foreach ($removedImages as $removed) {
                        $pathsToDelete[] = $removed->image_path;
                        $removed->delete();
                    }

                    // Jika tidak ada record di product_images tapi sebelumnya ada legacy image_path yang ikut dihapus
                    if (count($keptIds) === 0 && $removedImages->isEmpty() && $product->image_path) {
                        $pathsToDelete[] = $product->image_path;
                    }

                    // 3. Simpan gambar baru yang diupload
                    $newMeta = $request->input('new_images_meta', []);
                    if (is_array($newFiles) && count($newFiles) > 0) {
                        foreach ($newFiles as $idx => $file) {
                            if (! $file) {
                                continue;
                            }
                            $path = $file->store('products', 'public');
                            $uploadedPaths[] = $path;

                            $meta = $newMeta[$idx] ?? [];
                            $product->images()->create([
                                'image_path' => $path,
                                'caption' => isset($meta['caption']) && trim((string) $meta['caption']) !== ''
                                    ? trim((string) $meta['caption'])
                                    : null,
                                'sort_order' => isset($meta['sort_order']) ? (int) $meta['sort_order'] : (count($keptIds) + $idx),
                                'is_primary' => filter_var($meta['is_primary'] ?? false, FILTER_VALIDATE_BOOLEAN),
                            ]);
                        }
                    }

                    $product->syncPrimaryImage();
                } elseif ($request->hasFile('image')) {
                    // Fallback single image upload
                    if ($product->image_path) {
                        $pathsToDelete[] = $product->image_path;
                    }
                    $path = $request->file('image')->store('products', 'public');
                    $uploadedPaths[] = $path;

                    $primary = $product->images()->where('is_primary', true)->first();
                    if ($primary) {
                        $pathsToDelete[] = $primary->image_path;
                        $primary->update(['image_path' => $path]);
                    } else {
                        $product->images()->create([
                            'image_path' => $path,
                            'caption' => 'Tampak Depan',
                            'sort_order' => 0,
                            'is_primary' => true,
                        ]);
                    }
                    $product->syncPrimaryImage();
                }
            });
        } catch (\Throwable $e) {
            foreach ($uploadedPaths as $path) {
                Storage::disk('public')->delete($path);
            }
            throw $e;
        }

        // Hapus file fisik lama setelah transaksi DB berhasil commit
        foreach (array_unique(array_filter($pathsToDelete)) as $oldPath) {
            $cleanPath = ltrim(str_replace('/storage/', '', $oldPath), '/');
            Storage::disk('public')->delete($cleanPath);
        }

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
