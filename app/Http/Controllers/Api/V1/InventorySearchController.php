<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\SparePart;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class InventorySearchController extends Controller
{
    use ApiResponse;

    /**
     * Pencarian cepat sparepart untuk modul Servis & POS Mobile.
     */
    public function searchSpareparts(Request $request): JsonResponse
    {
        $search = (string) $request->query('q', '');

        $query = SparePart::select('id', 'sku', 'name', 'selling_price', 'stock', 'is_always_indent');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('sku', 'like', "%{$search}%");
            });
        }

        $items = $query->limit(30)->get()->map(fn ($sp) => [
            'id' => $sp->id,
            'sku' => $sp->sku,
            'name' => $sp->name,
            'selling_price' => (float) $sp->selling_price,
            'stock' => (int) $sp->stock,
            'is_always_indent' => (bool) $sp->is_always_indent,
        ]);

        return $this->successResponse($items, 'Hasil pencarian sparepart.');
    }

    /**
     * Pencarian cepat produk (Laptop/PC) berstatus ready untuk POS Mobile.
     */
    public function searchProducts(Request $request): JsonResponse
    {
        $search = (string) $request->query('q', '');

        $query = Product::where('status', 'ready')
            ->select('id', 'slug', 'name', 'selling_price', 'image_path', 'ram', 'storage');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('slug', 'like', "%{$search}%");
            });
        }

        $items = $query->limit(30)->get()->map(fn ($p) => [
            'id' => $p->id,
            'slug' => $p->slug,
            'name' => $p->name,
            'selling_price' => (float) $p->selling_price,
            'ram' => $p->ram,
            'storage' => $p->storage,
            'image_url' => $p->image_path ? asset('storage/'.ltrim($p->image_path, '/')) : null,
        ]);

        return $this->successResponse($items, 'Hasil pencarian produk.');
    }
}

