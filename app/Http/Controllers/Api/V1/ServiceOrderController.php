<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\ServiceStatus;
use App\Events\ServiceOrderBroadcast;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreServiceOrderRequest;
use App\Http\Requests\UpdateServiceOrderRequest;
use App\Http\Resources\V1\ServiceOrderResource;
use App\Models\Customer;
use App\Models\ServiceOrder;
use App\Models\StoreSetting;
use App\Services\ServiceOrderService;
use App\Services\WaGateway;
use App\Traits\ApiResponse;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;

class ServiceOrderController extends Controller
{
    use ApiResponse;

    public function __construct(
        protected ServiceOrderService $serviceOrderService
    ) {}

    /**
     * Daftar servis dengan paginasi dan filter.
     */
    public function index(Request $request): JsonResponse
    {
        $perPage = min(max((int) $request->query('per_page', 15), 1), 100);

        $query = ServiceOrder::query()->with([
            'customer' => fn ($q) => $q->withTrashed(),
            'device' => fn ($q) => $q->withTrashed(),
            'spareParts',
            'transactions',
            'warranty',
        ]);

        if ($search = $request->query('search')) {
            $query->search($search);
        }

        if ($date = $request->query('date')) {
            match ($date) {
                'today' => $query->whereDate('created_at', today()),
                'this_week' => $query->whereBetween('created_at', [now()->startOfWeek(), now()->endOfWeek()]),
                'this_month' => $query->whereMonth('created_at', now()->month)->whereYear('created_at', now()->year),
                default => null,
            };
        }

        if ($type = $request->query('type')) {
            if (in_array(strtolower($type), ['laptop', 'pc', 'printer'], true)) {
                $query->whereHas('device', fn ($q) => $q->where('device_type', $type));
            }
        }

        if (($status = $request->query('status')) && $status !== 'all') {
            $query->where('status', $status);
        }

        if ($technicianId = $request->query('technician_id')) {
            $query->where('technician_id', $technicianId);
        }

        $services = $query->latest('id')->paginate($perPage);

        return $this->paginatedResponse(
            ServiceOrderResource::collection($services),
            'Daftar servis berhasil dimuat.'
        );
    }

    /**
     * Data papan Kanban (dikelompokkan berdasarkan status aktif).
     */
    public function kanban(): JsonResponse
    {
        $services = ServiceOrder::with([
            'customer' => fn ($q) => $q->withTrashed(),
            'device' => fn ($q) => $q->withTrashed(),
            'spareParts',
            'transactions',
        ])
            ->whereNotIn('status', [ServiceStatus::TAKEN->value, ServiceStatus::RETURNED->value])
            ->orderBy('updated_at', 'desc')
            ->get();

        $columns = [
            ServiceStatus::WAITING_CHECKING,
            ServiceStatus::WAITING_APPROVAL,
            ServiceStatus::APPROVED,
            ServiceStatus::IN_PROGRESS,
            ServiceStatus::COMPLETED,
            ServiceStatus::CANCELLED,
        ];

        $grouped = collect($columns)->map(function (ServiceStatus $status) use ($services) {
            $items = $services->filter(fn ($s) => $s->status === $status)->values();

            return [
                'status' => $status->value,
                'label' => $status->label(),
                'count' => $items->count(),
                'items' => ServiceOrderResource::collection($items)->resolve(request()),
            ];
        })->values();

        return $this->successResponse([
            'columns' => $grouped,
            'total_active' => $services->count(),
        ], 'Data papan Kanban berhasil dimuat.');
    }

    /**
     * Daftarkan tiket servis baru (+ DP otomatis ke buku kas).
     */
    public function store(StoreServiceOrderRequest $request): JsonResponse
    {
        try {
            $serviceOrder = $this->serviceOrderService->createOrder($request->validated(), $request->user());

            return $this->successResponse(
                new ServiceOrderResource($serviceOrder),
                'Servisan baru berhasil didaftarkan.',
                201
            );
        } catch (\Exception $e) {
            Log::error('API ServiceOrder Store Error: '.$e->getMessage());

            return $this->errorResponse('Gagal mendaftarkan servis baru.', 500);
        }
    }

    /**
     * Detail lengkap 1 nota servis.
     */
    public function show(ServiceOrder $serviceOrder): JsonResponse
    {
        $serviceOrder->load([
            'customer' => fn ($q) => $q->withTrashed(),
            'device' => fn ($q) => $q->withTrashed(),
            'createdBy:id,name',
            'technician:id,name',
            'handedOverBy:id,name',
            'spareParts',
            'warranty',
            'transactions.user:id,name',
        ]);

        return $this->successResponse(
            new ServiceOrderResource($serviceOrder),
            'Detail servis berhasil dimuat.'
        );
    }

    /**
     * Perbarui status operasional, biaya, pelunasan, pembatalan/refund, atau edit penuh.
     */
    public function update(UpdateServiceOrderRequest $request, ServiceOrder $serviceOrder): JsonResponse
    {
        $user = $request->user();
        $oldStatus = $serviceOrder->status->value;
        $newStatus = $request->input('status');

        // Proteksi tambahan: hanya administrator & pegawai yang dapat melakukan rollback dari taken/returned
        if (in_array($oldStatus, [ServiceStatus::TAKEN->value, ServiceStatus::RETURNED->value], true)
            && ! in_array($newStatus, [ServiceStatus::TAKEN->value, ServiceStatus::RETURNED->value], true)
            && ! $user->hasAnyRole(['administrator', 'pegawai'])
        ) {
            return $this->errorResponse(
                'Hanya Administrator atau Pegawai yang dapat melakukan rollback status nota selesai/dikembalikan.',
                403,
                null,
                'FORBIDDEN_ROLLBACK'
            );
        }

        try {
            $updated = $this->serviceOrderService->updateOrder($serviceOrder, $request->validated(), $user);

            return $this->successResponse(
                new ServiceOrderResource($updated),
                'Data nota '.$updated->order_number.' berhasil diperbarui.'
            );
        } catch (\Exception $e) {
            Log::error('API ServiceOrder Update Error: '.$e->getMessage());

            return $this->errorResponse('Gagal memperbarui data servis.', 500);
        }
    }

    /**
     * Soft delete servis (khusus administrator).
     */
    public function destroy(Request $request, ServiceOrder $serviceOrder): JsonResponse
    {
        $blockedStatuses = [
            ServiceStatus::IN_PROGRESS->value,
            ServiceStatus::COMPLETED->value,
            ServiceStatus::TAKEN->value,
            ServiceStatus::RETURNED->value,
        ];

        if (in_array($serviceOrder->status->value, $blockedStatuses, true)) {
            return $this->errorResponse(
                'Servisan yang sedang diproses atau sudah selesai tidak dapat dihapus.',
                422,
                null,
                'SERVICE_DELETE_BLOCKED'
            );
        }

        $orderNumber = $serviceOrder->order_number;

        event(new ServiceOrderBroadcast($serviceOrder, 'deleted'));

        $serviceOrder->transactions()->delete();
        $serviceOrder->warranty()->delete();
        $serviceOrder->delete();

        return $this->successResponse(null, "Servisan {$orderNumber} telah dihapus.");
    }

    /**
     * Pasang sparepart ke nota servis & potong stok gudang.
     */
    public function attachSparepart(Request $request, ServiceOrder $serviceOrder): JsonResponse
    {
        $validated = $request->validate([
            'spare_part_id' => ['required', 'integer', 'exists:spare_parts,id'],
            'quantity' => ['required', 'integer', 'min:1'],
        ]);

        $result = $this->serviceOrderService->attachSparepart(
            $serviceOrder,
            (int) $validated['spare_part_id'],
            (int) $validated['quantity']
        );

        $serviceOrder->load([
            'customer' => fn ($q) => $q->withTrashed(),
            'device' => fn ($q) => $q->withTrashed(),
            'spareParts',
            'transactions',
            'warranty',
        ]);

        $message = $result['is_stock_minus_warning']
            ? "Berhasil ditambahkan, TAPI stok {$result['spare_part']->name} sekarang MINUS. Harap lapor Admin."
            : "Berhasil menambahkan {$result['spare_part']->name} ke dalam nota servis.";

        return $this->successResponse(
            new ServiceOrderResource($serviceOrder),
            $message,
            200,
            ['stock_warning' => $result['is_stock_minus_warning']]
        );
    }

    /**
     * Lepas sparepart dari nota servis & kembalikan stok.
     */
    public function detachSparepart(ServiceOrder $serviceOrder, int $pivotId): JsonResponse
    {
        $sparePart = $this->serviceOrderService->detachSparepart($serviceOrder, $pivotId);

        $serviceOrder->load([
            'customer' => fn ($q) => $q->withTrashed(),
            'device' => fn ($q) => $q->withTrashed(),
            'spareParts',
            'transactions',
            'warranty',
        ]);

        return $this->successResponse(
            new ServiceOrderResource($serviceOrder),
            "Berhasil menghapus {$sparePart->name} dari nota servis."
        );
    }

    /**
     * Picu pengiriman pesan WhatsApp ke pelanggan sesuai status nota.
     */
    public function triggerWhatsapp(ServiceOrder $serviceOrder): JsonResponse
    {
        $status = $serviceOrder->status->value;

        if (in_array($status, [ServiceStatus::WAITING_CHECKING->value, ServiceStatus::WAITING_APPROVAL->value], true)) {
            $isWarranty = str_starts_with($serviceOrder->complaint ?? '', 'KLAIM GARANSI');
            if ($serviceOrder->estimated_cost <= 0 && ! $isWarranty) {
                return $this->errorResponse(
                    'Estimasi biaya harus diisi terlebih dahulu sebelum mengirim penawaran.',
                    422,
                    null,
                    'ESTIMATED_COST_REQUIRED'
                );
            }

            $isSent = WaGateway::sendOffer($serviceOrder);

            if ($isSent) {
                if ($status === ServiceStatus::WAITING_CHECKING->value) {
                    $serviceOrder->update(['status' => ServiceStatus::WAITING_APPROVAL->value]);
                }

                return $this->successResponse(
                    ['status' => $serviceOrder->fresh()->status->value],
                    'Penawaran WA terkirim! Sistem AI kini siaga menunggu balasan pelanggan.'
                );
            }

            return $this->errorResponse('Gagal mengirim WA. Pastikan server Baileys menyala.', 502, null, 'WA_GATEWAY_ERROR');
        }

        $isSent = WaGateway::sendStatusUpdate($serviceOrder);

        if ($isSent) {
            return $this->successResponse(null, 'Pesan update status berhasil dikirim ke WhatsApp pelanggan.');
        }

        return $this->errorResponse('Gagal mengirim WA. Pastikan server Baileys menyala.', 502, null, 'WA_GATEWAY_ERROR');
    }

    /**
     * Download/Stream PDF Nota Termal 80mm untuk preview atau share di Flutter.
     */
    public function receiptPdf(ServiceOrder $serviceOrder): Response
    {
        $serviceOrder->load([
            'customer' => fn ($q) => $q->withTrashed(),
            'device' => fn ($q) => $q->withTrashed(),
            'createdBy:id,name',
            'technician:id,name',
            'handedOverBy:id,name',
            'warranty',
            'transactions',
        ]);

        $pdf = Pdf::loadView('pdf.service_receipt', ['order' => $serviceOrder])
            ->setPaper([0, 0, 226.77, 600], 'portrait');

        return $pdf->stream("nota-{$serviceOrder->order_number}.pdf");
    }

    /**
     * Data JSON Struk Nota siap cetak untuk Bluetooth Thermal Printer di Flutter.
     */
    public function receiptData(ServiceOrder $serviceOrder): JsonResponse
    {
        $serviceOrder->load([
            'customer' => fn ($q) => $q->withTrashed(),
            'device' => fn ($q) => $q->withTrashed(),
            'createdBy:id,name',
            'technician:id,name',
            'handedOverBy:id,name',
            'spareParts',
            'warranty',
            'transactions',
        ]);

        $store = StoreSetting::first();
        $finalCost = (float) ($serviceOrder->final_cost ?? $serviceOrder->estimated_cost ?? 0);
        $downPayment = (float) ($serviceOrder->down_payment ?? 0);

        return $this->successResponse([
            'store' => [
                'name' => $store?->store_name ?? config('app.name', 'Anugerah Computer'),
                'address' => $store?->address ?? '-',
                'phone' => $store?->phone ?? '-',
            ],
            'receipt' => [
                'order_number' => $serviceOrder->order_number,
                'date' => $serviceOrder->created_at?->format('d/m/Y H:i'),
                'status' => $serviceOrder->status->value,
                'status_label' => $serviceOrder->status->label(),
                'customer_name' => $serviceOrder->customer?->name ?? 'N/A',
                'customer_phone' => $serviceOrder->customer?->phone ?? '-',
                'device' => trim(($serviceOrder->device?->brand ?? '').' '.($serviceOrder->device?->model ?? '')),
                'complaint' => $serviceOrder->complaint,
                'equipments' => $serviceOrder->equipments ?? [],
                'technician_notes' => $serviceOrder->technician_notes,
                'spare_parts' => $serviceOrder->spareParts->map(fn ($sp) => [
                    'name' => $sp->name,
                    'quantity' => (int) $sp->pivot->quantity,
                    'price' => (float) $sp->pivot->price,
                    'subtotal' => (float) ($sp->pivot->price * $sp->pivot->quantity),
                ])->values(),
                'estimated_cost' => (float) ($serviceOrder->estimated_cost ?? 0),
                'final_cost' => $finalCost,
                'down_payment' => $downPayment,
                'remaining' => max(0, $finalCost - $downPayment),
                'warranty' => $serviceOrder->warranty ? [
                    'code' => $serviceOrder->warranty->warranty_code,
                    'end_date' => $serviceOrder->warranty->end_date?->format('d/m/Y'),
                ] : null,
                'cashier' => $serviceOrder->handedOverBy?->name ?? $serviceOrder->createdBy?->name ?? '-',
            ],
        ], 'Data struk thermal berhasil dimuat.');
    }

    /**
     * Pencarian pelanggan cepat berdasarkan nomor HP atau nama (Autocomplete Mobile).
     */
    public function searchCustomer(Request $request): JsonResponse
    {
        $queryText = (string) ($request->query('q') ?? $request->query('phone', ''));
        if (strlen($queryText) < 3) {
            return $this->successResponse([], 'Masukkan minimal 3 karakter.');
        }

        $customers = Customer::with('devices')
            ->where(function ($q) use ($queryText) {
                $q->where('phone', 'like', "%{$queryText}%")
                    ->orWhere('name', 'like', "%{$queryText}%");
            })
            ->limit(10)
            ->get();

        return $this->successResponse($customers, 'Hasil pencarian pelanggan.');
    }
}

