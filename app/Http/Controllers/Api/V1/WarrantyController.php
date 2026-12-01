<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\ServiceStatus;
use App\Events\ServiceOrderCreated;
use App\Http\Controllers\Controller;
use App\Http\Resources\V1\ServiceOrderResource;
use App\Http\Resources\V1\WarrantyResource;
use App\Models\ServiceOrder;
use App\Models\Warranty;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class WarrantyController extends Controller
{
    use ApiResponse;

    /**
     * Daftar garansi dengan filter status & pencarian.
     */
    public function index(Request $request): JsonResponse
    {
        $perPage = min(max((int) $request->query('per_page', 15), 1), 100);
        $search = $request->query('search');
        $status = $request->query('status', 'all');

        $query = Warranty::with([
            'serviceOrder.customer' => fn ($q) => $q->withTrashed(),
            'serviceOrder.device' => fn ($q) => $q->withTrashed(),
        ]);

        if (! empty($search)) {
            $query->where(function ($q) use ($search) {
                $q->where('warranty_code', 'like', "%{$search}%")
                    ->orWhereHas('serviceOrder', function ($qs) use ($search) {
                        $qs->where('order_number', 'like', "%{$search}%")
                            ->orWhereHas('customer', function ($qc) use ($search) {
                                $qc->where('name', 'like', "%{$search}%")
                                    ->orWhere('phone', 'like', "%{$search}%");
                            });
                    });
            });
        }

        if (! empty($status) && $status !== 'all') {
            if ($status === 'expired') {
                $query->where('end_date', '<', today())->where('status', 'active');
            } else {
                $query->where('status', $status);
                if ($status === 'active') {
                    $query->where('end_date', '>=', today());
                }
            }
        }

        $warranties = $query->latest()->paginate($perPage);

        return $this->paginatedResponse(
            WarrantyResource::collection($warranties),
            'Daftar garansi berhasil dimuat.'
        );
    }

    /**
     * Perbarui status garansi (misal: hanguskan / void).
     */
    public function update(Request $request, Warranty $warranty): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'in:active,void'],
            'notes' => ['required', 'string', 'max:1000'],
        ]);

        $warranty->update($validated);
        $warranty->load(['serviceOrder.customer', 'serviceOrder.device']);

        return $this->successResponse(
            new WarrantyResource($warranty),
            'Status garansi '.$warranty->warranty_code.' berhasil diperbarui.'
        );
    }

    /**
     * Proses klaim garansi (membuat pesanan servis baru Rp 0).
     */
    public function claim(Request $request, Warranty $warranty): JsonResponse
    {
        $validated = $request->validate([
            'complaint' => ['required', 'string'],
        ]);

        if ($warranty->status !== 'active' || ($warranty->end_date && $warranty->end_date < today())) {
            return $this->errorResponse(
                'Garansi tidak aktif atau sudah kedaluwarsa.',
                422,
                null,
                'WARRANTY_NOT_ACTIVE'
            );
        }

        try {
            $newOrder = DB::transaction(function () use ($warranty, $validated, $request) {
                $warranty->increment('claim_count');
                $oldOrder = $warranty->serviceOrder;

                $datePrefix = 'SRV-'.now()->format('Ymd').'-';
                $lastOrder = ServiceOrder::where('order_number', 'like', $datePrefix.'%')
                    ->orderBy('order_number', 'desc')
                    ->lockForUpdate()
                    ->first();

                $nextSequence = $lastOrder ? (int) substr($lastOrder->order_number, -3) + 1 : 1;
                $orderNumber = $datePrefix.str_pad((string) $nextSequence, 3, '0', STR_PAD_LEFT);

                $order = ServiceOrder::create([
                    'order_number' => $orderNumber,
                    'customer_id' => $oldOrder->customer_id,
                    'device_id' => $oldOrder->device_id,
                    'complaint' => 'KLAIM GARANSI ('.$warranty->warranty_code.'): '.$validated['complaint'],
                    'equipments' => $oldOrder->equipments,
                    'status' => ServiceStatus::WAITING_CHECKING,
                    'is_technician_on_site' => false,
                    'is_unit_left_at_store' => true,
                    'estimated_cost' => 0,
                    'down_payment' => 0,
                    'created_by' => $request->user()->id,
                ]);

                ServiceOrderCreated::dispatch($order);

                return $order;
            });

            $newOrder->load(['customer', 'device', 'spareParts', 'transactions']);

            return $this->successResponse(
                new ServiceOrderResource($newOrder),
                'Klaim garansi berhasil. Nota servisan baru telah diterbitkan.',
                201
            );
        } catch (\Exception $e) {
            Log::error('API Claim Warranty Error: '.$e->getMessage());

            return $this->errorResponse('Gagal memproses klaim garansi.', 500);
        }
    }
}

