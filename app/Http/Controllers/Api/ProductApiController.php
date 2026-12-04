<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProductApiController extends Controller
{
    /**
     * Pencarian produk (Laptop/PC) yang masih READY secara asinkron (AJAX).
     * Limit otomatis 30 untuk optimasi performa.
     */
    public function search(Request $request): JsonResponse
    {
        $search = trim((string) $request->query('q', ''));

        $query = Product::where('status', 'ready')
            ->select('id', 'slug', 'name', 'brand', 'selling_price', 'image_path', 'ram', 'storage', 'processor');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('brand', 'like', "%{$search}%")
                    ->orWhere('slug', 'like', "%{$search}%");
            });
        }

        $products = $query->latest('id')->limit(30)->get();

        return response()->json($products);
    }
}
