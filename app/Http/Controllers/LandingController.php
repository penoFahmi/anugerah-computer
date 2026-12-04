<?php

namespace App\Http\Controllers;

use App\Enums\BookingStatus;
use App\Enums\ProductStatus;
use App\Models\OnlineBooking;
use App\Models\Product;
use App\Models\StoreSetting;
use App\Models\Testimonial;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

/**
 * Public Landing Page Controller
 * Manages the public-facing website, including the homepage, catalog, and testimonials.
 * Requires no authentication.
 */
class LandingController extends Controller
{
    /**
     * Display the landing page with products.
     */
    public function index()
    {
        $products = Product::query()
            ->where('status', ProductStatus::READY)
            ->latest()
            ->take(6)
            ->get([
                'id',
                'name',
                'brand',
                'processor',
                'ram',
                'storage',
                'vga',
                'selling_price',
                'status',
                'image_path',
            ]);

        // We can map specs into a formatted string to keep frontend simpler,
        // or just pass raw data and let the frontend format it.
        $formattedProducts = $products->map(function ($product) {
            $specs = collect([$product->processor, $product->ram, $product->storage, $product->vga])
                ->filter()
                ->join(', ');

            return [
                'id' => $product->id,
                'name' => $product->name,
                'specs' => $specs ?: 'Spesifikasi tidak tersedia',
                'price' => 'Rp '.number_format((float) $product->selling_price, 0, ',', '.'),
                'status' => $product->status->value,
                'image' => $product->image_path ? asset('storage/' . $product->image_path) : null,
            ];
        });

        $store = \App\Models\StoreSetting::first();
        $testimonials = \App\Models\Testimonial::where('status', 'approved')->latest()->get();

        return Inertia::render('welcome', [
            'products' => $formattedProducts,
            'store' => $store,
            'testimonials' => $testimonials,
        ]);
    }

    /**
     * Display the catalog page with search, filters, and pagination.
     */
    public function catalog(Request $request)
    {
        $query = Product::query();

        // Filter: Search
        if ($request->filled('q')) {
            $search = $request->q;
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('brand', 'like', "%{$search}%")
                  ->orWhere('processor', 'like', "%{$search}%")
                  ->orWhere('ram', 'like', "%{$search}%")
                  ->orWhere('vga', 'like', "%{$search}%")
                  ->orWhere('storage', 'like', "%{$search}%");
            });
        }

        // Filter: Brand
        if ($request->filled('brand')) {
            $query->where('brand', $request->brand);
        }

        // Order by Status (READY first, then others) and Latest
        $products = $query->orderByRaw("
                CASE 
                    WHEN status = 'ready' THEN 1
                    WHEN status = 'booked' THEN 2
                    ELSE 3
                END
            ")
            ->latest()
            ->paginate(12)
            ->withQueryString();

        // Transform the collection items while keeping pagination intact
        $products->through(function ($product) {
            $specs = collect([$product->processor, $product->ram, $product->storage, $product->vga])
                ->filter()
                ->join(', ');

            return [
                'id' => $product->id,
                'name' => $product->name,
                'specs' => $specs ?: 'Spesifikasi tidak tersedia',
                'price' => 'Rp '.number_format((float) $product->selling_price, 0, ',', '.'),
                'status' => $product->status->value,
                'image' => $product->image_path ? asset('storage/' . $product->image_path) : null,
            ];
        });

        // Get unique brands for the filter dropdown
        $brands = Product::select('brand')
            ->distinct()
            ->whereNotNull('brand')
            ->pluck('brand');

        $store = StoreSetting::first();

        return Inertia::render('catalog', [
            'products' => $products,
            'brands' => $brands,
            'filters' => $request->only(['q', 'brand']),
            'store' => $store,
        ]);
    }

    /**
     * Memproses booking online laptop dari halaman publik (/katalog atau /).
     * Mengunci stok unit dengan status BOOKED selama 24 jam.
     */
    public function bookProduct(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'product_id' => ['required', 'integer', 'exists:products,id'],
            'customer_name' => ['required', 'string', 'min:2', 'max:150'],
            'customer_phone' => ['required', 'string', 'min:9', 'max:25'],
        ], [
            'product_id.required' => 'Unit laptop tidak valid.',
            'product_id.exists' => 'Unit laptop tidak ditemukan.',
            'customer_name.required' => 'Nama lengkap wajib diisi.',
            'customer_name.min' => 'Nama lengkap minimal 2 karakter.',
            'customer_phone.required' => 'Nomor WhatsApp wajib diisi.',
        ]);

        $normalizedPhone = $this->normalizePhone($validated['customer_phone']);
        if (strlen($normalizedPhone) < 10 || strlen($normalizedPhone) > 15) {
            return back()->withErrors([
                'customer_phone' => 'Nomor WhatsApp tidak valid (gunakan 10–15 digit nomor aktif).',
            ]);
        }

        try {
            $result = DB::transaction(function () use ($validated, $normalizedPhone) {
                $product = Product::lockForUpdate()->findOrFail($validated['product_id']);

                if ($product->status !== ProductStatus::READY) {
                    throw new \RuntimeException('Maaf, unit laptop ini baru saja di-booking atau terjual.');
                }

                $datePart = now()->format('Ymd');
                $prefix = "BKG-{$datePart}-";

                $lastBooking = OnlineBooking::withTrashed()
                    ->where('booking_number', 'like', $prefix.'%')
                    ->lockForUpdate()
                    ->orderByDesc('booking_number')
                    ->first();

                $nextSeq = $lastBooking
                    ? ((int) substr($lastBooking->booking_number, strlen($prefix))) + 1
                    : 1;

                $bookingNumber = $prefix.str_pad((string) $nextSeq, 3, '0', STR_PAD_LEFT);
                $expiresAt = now()->addHours(24);

                $booking = OnlineBooking::create([
                    'booking_number' => $bookingNumber,
                    'product_id' => $product->id,
                    'customer_name' => trim($validated['customer_name']),
                    'customer_phone' => $normalizedPhone,
                    'status' => BookingStatus::PENDING,
                    'expires_at' => $expiresAt,
                ]);

                $product->update(['status' => ProductStatus::BOOKED]);

                return [
                    'booking' => $booking,
                    'product' => $product,
                    'expires_at' => $expiresAt,
                ];
            });

            /** @var OnlineBooking $booking */
            $booking = $result['booking'];
            /** @var Product $product */
            $product = $result['product'];
            $expiresAt = $result['expires_at'];

            Inertia::flash('booking_success', [
                'booking_number' => $booking->booking_number,
                'product_name' => $product->name,
                'product_price' => 'Rp '.number_format((float) $product->selling_price, 0, ',', '.'),
                'customer_name' => $booking->customer_name,
                'customer_phone' => $booking->customer_phone,
                'expires_at' => $expiresAt->translatedFormat('d M Y, H:i').' WIB',
            ]);

            Inertia::flash('toast', [
                'type' => 'success',
                'message' => "Booking {$booking->booking_number} berhasil! Unit diamankan selama 24 jam.",
            ]);
        } catch (\Exception $e) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => $e->getMessage(),
            ]);
        }

        return back();
    }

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
}
