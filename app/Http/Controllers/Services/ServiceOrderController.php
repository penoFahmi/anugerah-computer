<?php

namespace App\Http\Controllers\Services;

use App\Enums\ServiceStatus;
use App\Enums\TransactionCategory;
use App\Enums\TransactionType;
use App\Events\ServiceOrderBroadcast;
use App\Events\ServiceOrderCreated;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreServiceOrderRequest;
use App\Http\Requests\UpdateServiceOrderRequest;
use App\Jobs\SendFinalReceiptPdf;
use App\Jobs\SendWaNotification;
use App\Models\Customer;
use App\Models\Device;
use App\Models\ServiceOrder;
use App\Models\SparePart;
use App\Models\Transaction;
use App\Models\User;
use App\Models\Warranty;
use App\Services\WaGateway;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use App\Imports\ServiceOrderImport;
use App\Exports\ServiceOrderExport;
use Maatwebsite\Excel\Facades\Excel;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;
use Inertia\Response;

/**
 * [THESIS: SERVICE MANAGEMENT INFORMATION SYSTEM]
 * Controller utama untuk mengelola transisi status perbaikan perangkat lunak dan keras.
 * Modul ini mendigitalisasi beban administratif dan mengeliminasi redudansi data.
 * Memiliki integrasi langsung dengan Event Broadcasting dan WhatsApp Gateway
 * untuk mentransmisikan notifikasi tanda terima secara otomatis.
 */
class ServiceOrderController extends Controller
{
    /**
     * Menampilkan daftar pesanan servis (Data Table Front Office).
     */
    public function index(Request $request): Response
    {
        $filters = $request->only(['search', 'status', 'date', 'type', 'technician_id', 'per_page']);
        $perPage = $this->resolvePerPageParam($request);
        $limit = $this->resolvePerPage($request);

        $query = ServiceOrder::query()->with([
            'customer' => fn ($q) => $q->withTrashed(),
            'device' => fn ($q) => $q->withTrashed(),
            'technician:id,name',
            'spareParts',
            'transactions',
        ]);

        // OPTIMASI: Menggunakan Local Scope `scopeSearch` dari Model ServiceOrder!
        if (! empty($filters['search'])) {
            $query->search($filters['search']);
        }

        if (! empty($filters['date']) && $filters['date'] !== 'all') {
            match ($filters['date']) {
                'today' => $query->whereDate('created_at', today()),
                'this_week' => $query->whereBetween('created_at', [now()->startOfWeek(), now()->endOfWeek()]),
                'this_month' => $query->whereMonth('created_at', now()->month)->whereYear('created_at', now()->year),
                'overdue' => $query->whereIn('status', [
                    ServiceStatus::WAITING_CHECKING->value,
                    ServiceStatus::WAITING_APPROVAL->value,
                    ServiceStatus::APPROVED->value,
                    ServiceStatus::IN_PROGRESS->value,
                ])->where('created_at', '<', now()->subDays(3)),
                default => null,
            };
        }

        if (! empty($filters['type']) && $filters['type'] !== 'all') {
            $typeFilter = strtolower((string) $filters['type']);
            $query->whereHas('device', fn ($q) => $q->withTrashed()->whereRaw('LOWER(device_type) LIKE ?', ["%{$typeFilter}%"]));
        }

        if (! empty($filters['technician_id']) && $filters['technician_id'] !== 'all') {
            if ($filters['technician_id'] === 'unassigned') {
                $query->whereNull('technician_id');
            } else {
                $query->where('technician_id', (int) $filters['technician_id']);
            }
        }

        if (! empty($filters['status']) && $filters['status'] !== 'all') {
            $query->where('status', $filters['status']);
        }

        $services = $query->latest('created_at')->latest('id')->paginate($limit)->withQueryString();

        $services->through(function (ServiceOrder $service) {
            $baseCost = $service->final_cost ?? $service->estimated_cost ?? 0;
            $downPayment = $service->down_payment ?? 0;
            $remaining = max(0, $baseCost - $downPayment);
            $refundTransaction = $service->transactions->firstWhere('category', TransactionCategory::REFUND);
            $refundAmount = $refundTransaction ? $refundTransaction->amount : 0;
            $createdAt = Carbon::parse($service->created_at);
            $daysInStore = (int) $createdAt->startOfDay()->diffInDays(today());

            return [
                'id' => $service->id,
                'order_number' => $service->order_number,
                'customer_name' => $service->customer?->name ?? 'N/A',
                'customer_phone' => $service->customer?->phone ?? '-',
                'device_name' => trim(($service->device?->brand ?? '').' '.($service->device?->model ?? '')) ?: '-',
                'device_type' => $service->device?->device_type ?? null,
                'technician_id' => $service->technician_id,
                'technician_name' => $service->technician?->name ?? null,
                'complaint' => $service->complaint,
                'status' => $service->status->value,
                'status_label' => $service->status->label(),
                'estimated_cost' => $service->estimated_cost,
                'final_cost' => $service->final_cost,
                'down_payment' => $service->down_payment,
                'refund_amount' => $refundAmount,
                'technician_notes' => $service->technician_notes,
                'is_unit_left_at_store' => $service->is_unit_left_at_store,
                'created_at' => $createdAt->locale('id')->translatedFormat('d M Y, H:i'),
                'days_in_store' => $daysInStore,
                'spare_parts' => $service->spareParts->map(fn ($sp) => [
                    'id' => $sp->id,
                    'pivot_id' => $sp->pivot->id,
                    'name' => $sp->name,
                    'price' => $sp->pivot->price,
                    'quantity' => $sp->pivot->quantity,
                    'subtotal' => $sp->pivot->price * $sp->pivot->quantity,
                ]),
                'financials' => [
                    'estimated' => $service->estimated_cost,
                    'final' => $service->final_cost,
                    'dp' => $service->down_payment,
                    'remaining' => $remaining,
                    'refund' => $refundAmount,
                ],
            ];
        });

        // Ringkasan KPI & Counter Tab Status
        $statusCounts = ServiceOrder::selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $summary = [
            'total_count' => (int) $statusCounts->sum(),
            'at_store_count' => ServiceOrder::whereNotIn('status', [ServiceStatus::TAKEN->value, ServiceStatus::RETURNED->value])
                ->where('is_unit_left_at_store', true)
                ->count(),
            'overdue_count' => ServiceOrder::whereIn('status', [
                ServiceStatus::WAITING_CHECKING->value,
                ServiceStatus::WAITING_APPROVAL->value,
                ServiceStatus::APPROVED->value,
                ServiceStatus::IN_PROGRESS->value,
            ])->where('created_at', '<', now()->subDays(3))->count(),
            'counts' => [
                'all' => (int) $statusCounts->sum(),
                'waiting_checking' => (int) ($statusCounts[ServiceStatus::WAITING_CHECKING->value] ?? 0),
                'waiting_approval' => (int) ($statusCounts[ServiceStatus::WAITING_APPROVAL->value] ?? 0),
                'approved' => (int) ($statusCounts[ServiceStatus::APPROVED->value] ?? 0),
                'in_progress' => (int) ($statusCounts[ServiceStatus::IN_PROGRESS->value] ?? 0),
                'completed' => (int) ($statusCounts[ServiceStatus::COMPLETED->value] ?? 0),
                'taken' => (int) ($statusCounts[ServiceStatus::TAKEN->value] ?? 0),
                'cancelled' => (int) ($statusCounts[ServiceStatus::CANCELLED->value] ?? 0),
                'returned' => (int) ($statusCounts[ServiceStatus::RETURNED->value] ?? 0),
            ],
        ];

        $technicians = User::role(['teknisi', 'administrator'])
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name']);

        return Inertia::render('services/list', [
            'serviceOrders' => $services,
            'summary' => $summary,
            'technicians' => $technicians,
            'filters' => [
                'search' => $filters['search'] ?? '',
                'status' => $filters['status'] ?? 'all',
                'date' => $filters['date'] ?? 'all',
                'type' => $filters['type'] ?? 'all',
                'technician_id' => $filters['technician_id'] ?? 'all',
                'per_page' => $perPage,
            ],
        ]);
    }

    /**
     * Download Excel template or export existing data.
     */
    public function exportExcel(Request $request)
    {
        if ($request->query('template')) {
            // Provide a quick empty template structure
            return response()->streamDownload(function () {
                $file = fopen('php://output', 'w');
                fputcsv($file, [
                    'Customer Name', 'Customer Phone', 'Device Brand', 'Device Model', 
                    'Complaint', 'Status', 'Estimated Cost', 'Down Payment', 
                    'Final Cost', 'Technician Notes', 'Created At'
                ]);
                fputcsv($file, [
                    'Budi Santoso', '081234567890', 'Asus', 'ROG Zephyrus', 
                    'Mati total kena air', 'completed', '1500000', '500000', 
                    '1500000', 'Ganti motherboard', '2023-12-01 14:00:00'
                ]);
                fclose($file);
            }, 'Template_Import_Servisan.csv');
        }

        return Excel::download(new ServiceOrderExport, 'Data_Servisan.xlsx');
    }

    /**
     * Handle the Excel file import.
     */
    public function importExcel(Request $request): RedirectResponse
    {
        $request->validate([
            'file' => 'required|mimes:xlsx,xls,csv|max:10240',
        ]);

        try {
            Excel::import(new ServiceOrderImport, $request->file('file'));

            Inertia::flash('toast', [
                'type' => 'success',
                'message' => 'Data dari Excel berhasil diimpor!',
            ]);
        } catch (\Exception $e) {
            Log::error('Excel Import Error: ' . $e->getMessage());

            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'Gagal mengimpor data. Pastikan format file sesuai template. (' . $e->getMessage() . ')',
            ]);
        }

        return back();
    }

    /**
     * Menyimpan data servis baru, pelanggan, dan memicu notifikasi.
     */
    public function store(StoreServiceOrderRequest $request): RedirectResponse
    {
        try {
            $serviceOrder = DB::transaction(function () use ($request) {
                // Buat/ambil Pelanggan
                $customer = Customer::firstOrCreate(
                    ['phone' => $request->phone],
                    ['name' => $request->name ?? 'Tanpa Nama']
                );

                // Buat/ambil Perangkat
                if ($request->device_id) {
                    $device = Device::findOrFail($request->device_id);
                } else {
                    $device = $customer->devices()->create([
                        'device_type' => $request->device_type ?? 'Laptop',
                        'brand' => $request->brand,
                        'model' => $request->model,
                    ]);
                }

                // TANGGAL MASUK SERVIS (mendukung backdate untuk servisan lama yang lupa diinput)
                $entryDate = $request->filled('service_date')
                    ? Carbon::parse($request->input('service_date'))
                    : now();

                // GENERATE NOMOR ORDER sesuai tanggal masuk
                $datePrefix = 'SRV-'.$entryDate->format('Ymd').'-';
                $lastOrder = ServiceOrder::withTrashed()
                    ->where('order_number', 'like', $datePrefix.'%')
                    ->orderBy('order_number', 'desc')
                    ->lockForUpdate()
                    ->first();

                $nextSequence = $lastOrder ? (int) substr($lastOrder->order_number, -3) + 1 : 1;
                $orderNumber = $datePrefix.str_pad((string) $nextSequence, 3, '0', STR_PAD_LEFT);

                // LOGIKA FRONTDESK YANG SUPER SIMPEL & BEBAS PUSING
                $isTechnicianOnSite = $request->boolean('is_technician_on_site');
                $status = $isTechnicianOnSite ? ServiceStatus::APPROVED : ServiceStatus::WAITING_CHECKING;

                // Jika teknisi gada, pasti 0 dan unit ditinggal. Jika teknisi ada, ambil dari form.
                $estimatedCost = $isTechnicianOnSite ? ($request->estimated_cost ?? 0) : 0;
                $downPayment = $isTechnicianOnSite ? ($request->down_payment ?? 0) : 0;
                $isUnitLeftAtStore = $request->has('is_unit_left_at_store') ? $request->boolean('is_unit_left_at_store') : true;

                // Simpan Service Order
                $order = ServiceOrder::create([
                    'order_number' => $orderNumber,
                    'customer_id' => $customer->id,
                    'device_id' => $device->id,
                    'complaint' => $request->complaint,
                    'equipments' => $request->equipments,
                    'status' => $status,
                    'is_technician_on_site' => $isTechnicianOnSite,
                    'is_unit_left_at_store' => $isUnitLeftAtStore,
                    'estimated_cost' => $estimatedCost,
                    'down_payment' => $downPayment,
                    'created_by' => auth()->id(),
                ]);

                // Terapkan tanggal backdate jika diisi manual
                if ($request->filled('service_date')) {
                    $order->created_at = $entryDate;
                    $order->updated_at = $entryDate;
                    $order->save();
                }

                // Catat Uang Muka (DP) ke Buku Kas jika ada pembayaran di awal
                if ($downPayment > 0) {
                    Transaction::create([
                        'service_order_id' => $order->id,
                        'user_id' => auth()->id(),
                        'type' => TransactionType::INCOME,
                        'category' => TransactionCategory::DP_SERVICE,
                        'amount' => $downPayment,
                        'payment_method' => $request->input('payment_method', 'cash'),
                        'notes' => 'Uang Muka (DP) Servis Nota: ' . $order->order_number,
                        'transaction_date' => $entryDate,
                    ]);
                }

                return $order;
            });

            $sendWa = $request->has('send_wa') ? $request->boolean('send_wa') : true;
            // Trigger Event untuk generate PDF dan Kirim WA secara antrean (Queued)
            ServiceOrderCreated::dispatch($serviceOrder, $sendWa);

            event(new ServiceOrderBroadcast($serviceOrder, 'created'));

            Inertia::flash('toast', [
                'type' => 'success',
                'message' => 'Servisan baru berhasil didaftarkan. Nota akan segera dikirim.',
            ]);

            return redirect()->route('services.index');
        } catch (\Exception $e) {
            Log::error('ServiceOrder Store Error: '.$e->getMessage());

            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'Gagal mendaftarkan servis. Silakan coba lagi.',
            ]);

            return back()->withInput();
        }
    }

    /**
     * Menampilkan detail spesifik dari pesanan servis.
     */
    public function show(ServiceOrder $serviceOrder): Response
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

        $recentServices = ServiceOrder::with(['customer', 'device'])
            ->where('id', '!=', $serviceOrder->id)
            ->whereNotIn('status', [ServiceStatus::TAKEN->value, ServiceStatus::CANCELLED->value])
            ->orderBy('updated_at', 'desc')
            ->limit(15)
            ->get()
            ->map(fn ($item) => [
                'id' => $item->id,
                'order_number' => $item->order_number,
                'customer_name' => $item->customer->name,
                'device_name' => $item->device->brand.' '.$item->device->model,
                'status_label' => $item->status->label(),
            ]);

        return Inertia::render('services/detail', [
            'serviceOrder' => $serviceOrder,
            'recentServices' => $recentServices,
        ]);
    }

    /**
     * Memperbarui status, biaya, atau data penuh servis.
     */
    public function update(UpdateServiceOrderRequest $request, ServiceOrder $serviceOrder): RedirectResponse
    {
        $validated = $request->validated();
        $user = auth()->user();

        $oldStatus = $serviceOrder->status->value;
        $newStatus = $validated['status'];

        // Validasi state machine telah dipindahkan ke UpdateServiceOrderRequest::after()

        DB::transaction(function () use ($validated, $request, $serviceOrder, $user, $oldStatus, $newStatus) {

            // A. UPDATE PENUH (Data Master Pelanggan & Perangkat)
            if ($request->boolean('is_full_update') && $user->hasAnyRole(['administrator', 'pegawai'])) {
                $serviceOrder->customer->update([
                    'name' => $validated['name'],
                    'phone' => $validated['phone'],
                ]);

                $serviceOrder->device->update([
                    'device_type' => $validated['device_type'] ?? 'Laptop',
                    'brand' => $validated['brand'],
                    'model' => $validated['model'],
                ]);

                $updateData = [
                    'complaint' => $validated['complaint'],
                    'equipments' => $validated['equipments'] ?? [],
                ];

                if (array_key_exists('is_unit_left_at_store', $validated)) {
                    $updateData['is_unit_left_at_store'] = $validated['is_unit_left_at_store'];
                }

                // Koreksi Tanggal Masuk Servis (Backdate) + sinkron tanggal transaksi DP jika ada
                if (! empty($validated['service_date'])) {
                    $newEntryDate = Carbon::parse($validated['service_date']);
                    $serviceOrder->created_at = $newEntryDate;

                    $dpTx = $serviceOrder->transactions()
                        ->where('category', TransactionCategory::DP_SERVICE)
                        ->first();
                    if ($dpTx) {
                        $dpTx->update(['transaction_date' => $newEntryDate]);
                    }
                }
            } else {
                $updateData = [];
            }

            // B. UPDATE OPERASIONAL (Teknisi, Status, dan Biaya)
            if (in_array($newStatus, [ServiceStatus::IN_PROGRESS->value, ServiceStatus::COMPLETED->value]) && is_null($serviceOrder->technician_id)) {
                $updateData['technician_id'] = $user->id;
            }

            if (in_array($newStatus, [ServiceStatus::TAKEN->value, ServiceStatus::RETURNED->value])) {
                if (is_null($serviceOrder->handed_over_by)) {
                    $updateData['handed_over_by'] = $user->id;
                }
                // Otomatis tandai unit sudah tidak ada di toko jika sudah diserahkan/kembali
                $updateData['is_unit_left_at_store'] = false;
            } else {
                // JIKA STATUS DIUBAH MUNDUR (dari TAKEN/RETURNED ke status yang belum diambil):
                if (in_array($oldStatus, [ServiceStatus::TAKEN->value, ServiceStatus::RETURNED->value])) {
                    $updateData['handed_over_by'] = null;
                    $updateData['is_unit_left_at_store'] = true;
                }
            }

            $updateData['status'] = $newStatus;

            if (array_key_exists('estimated_cost', $validated)) {
                $updateData['estimated_cost'] = $validated['estimated_cost'];
            }
            if (array_key_exists('final_cost', $validated)) {
                $updateData['final_cost'] = $validated['final_cost'];
            }
            if (array_key_exists('down_payment', $validated)) {
                $updateData['down_payment'] = $validated['down_payment'];
            }
            if (array_key_exists('technician_notes', $validated)) {
                $updateData['technician_notes'] = $validated['technician_notes'];
            }

            // Jika mulai dikerjakan (IN_PROGRESS), pastikan status lokasi unit OTOMATIS menjadi Di Toko (true)
            // Karena tidak mungkin dikerjakan kalau unitnya masih di rumah pelanggan.
            if ($newStatus === ServiceStatus::IN_PROGRESS->value) {
                $updateData['is_unit_left_at_store'] = true;
            }

            $serviceOrder->update($updateData);

            // SINKRONISASI KAS MASUK & ARUS KEUANGAN (ROBUST, IDEMPOTENT, & REVERSIBLE)
            $finalCost = (float) ($validated['final_cost'] ?? $serviceOrder->final_cost ?? $serviceOrder->estimated_cost ?? 0);
            $downPayment = (float) ($validated['down_payment'] ?? $serviceOrder->down_payment ?? 0);
            $refundAmount = (float) ($validated['refund_amount'] ?? $request->input('refund_amount', 0));
            $paymentMethod = $request->input('payment_method', 'cash');

            $this->syncServiceFinancials(
                $serviceOrder,
                $finalCost,
                $downPayment,
                $refundAmount,
                $paymentMethod,
                $oldStatus,
                $newStatus,
                $user->id
            );

            event(new ServiceOrderBroadcast($serviceOrder, 'updated'));

            $sendWa = $request->has('send_wa') ? $request->boolean('send_wa') : true;

            // C. OTOMATISASI GARANSI (Hanya Dibuat Saat Unit Diambil/Dikembalikan Pertama Kali)
            if (! in_array($oldStatus, [ServiceStatus::TAKEN->value, ServiceStatus::RETURNED->value]) && in_array($newStatus, [ServiceStatus::TAKEN->value, ServiceStatus::RETURNED->value])) {

                if ($newStatus === ServiceStatus::RETURNED->value) {
                    $waMessage = WaGateway::getHandoverMessage($serviceOrder, 'returned');
                } else {
                    $isWarrantyClaim = str_starts_with($serviceOrder->complaint ?? '', 'KLAIM GARANSI');
                    $warrantyDays = $isWarrantyClaim ? 0 : (int) $request->input('warranty_days', 0);
                    $warrantyCode = null;

                    if ($warrantyDays > 0) {
                        if ($serviceOrder->warranty) {
                            $serviceOrder->warranty()->update([
                                'start_date' => now(),
                                'end_date' => now()->addDays($warrantyDays),
                                'status' => 'active',
                            ]);
                            $warrantyCode = $serviceOrder->warranty->warranty_code;
                        } else {
                            $prefix = 'GAR-'.now()->format('Ymd').'-';
                            $lastWarranty = Warranty::where('warranty_code', 'like', $prefix.'%')
                                ->orderBy('warranty_code', 'desc')
                                ->lockForUpdate()
                                ->first();

                            $nextSeq = $lastWarranty ? (int) substr($lastWarranty->warranty_code, -3) + 1 : 1;
                            $warrantyCode = $prefix.str_pad((string) $nextSeq, 3, '0', STR_PAD_LEFT);

                            $serviceOrder->warranty()->create([
                                'warranty_code' => $warrantyCode,
                                'start_date' => now(),
                                'end_date' => now()->addDays($warrantyDays),
                                'status' => 'active',
                            ]);
                        }
                    }

                    $waMessage = WaGateway::getHandoverMessage($serviceOrder, 'taken', $isWarrantyClaim, $warrantyDays, $warrantyCode);
                }

                // Panggil WhatsApp API Gateway (melalui Job agar UI tidak lambat)
                SendFinalReceiptPdf::dispatch($serviceOrder, $waMessage, $sendWa);
            } elseif ($sendWa && $newStatus !== $oldStatus) {
                // D. JIKA BUKAN SERAH TERIMA TAPI ADA PERUBAHAN STATUS, DAN TOMBOL "SIMPAN & KIRIM WA" DITEKAN
                // Jika statusnya bukan "in_progress" (karena user tidak ingin spam di status ini), kirimkan notifikasinya.
                if ($newStatus === ServiceStatus::WAITING_APPROVAL->value) {
                    SendWaNotification::dispatch($serviceOrder, 'offer');
                } elseif ($newStatus === ServiceStatus::COMPLETED->value) {
                    SendWaNotification::dispatch($serviceOrder, 'update');
                }
            }
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Data nota '.$serviceOrder->order_number.' berhasil diperbarui.',
        ]);

        return back();
    }

    /**
     * Sinkronisasi pembukuan kas masuk (Transaction) dan garansi
     * secara otomatis, idempoten, dan dapat dibatalkan (reversible)
     * jika terjadi salah klik status atau perubahan nominal.
     */
    protected function syncServiceFinancials(
        ServiceOrder $serviceOrder,
        float $finalCost,
        float $downPayment,
        float $refundAmount,
        string $paymentMethod,
        string $oldStatus,
        string $newStatus,
        int $userId
    ): void {
        // 1. SINKRONISASI UANG MUKA (DP)
        $dpTransaction = $serviceOrder->transactions()
            ->where('category', TransactionCategory::DP_SERVICE)
            ->first();

        if ($downPayment > 0) {
            if ($dpTransaction) {
                $dpTransaction->update([
                    'amount' => $downPayment,
                    'payment_method' => $paymentMethod,
                ]);
            } else {
                Transaction::create([
                    'service_order_id' => $serviceOrder->id,
                    'user_id' => $userId,
                    'type' => TransactionType::INCOME,
                    'category' => TransactionCategory::DP_SERVICE,
                    'amount' => $downPayment,
                    'payment_method' => $paymentMethod,
                    'notes' => 'Uang Muka (DP) Servis Nota: ' . $serviceOrder->order_number,
                    'transaction_date' => now(),
                ]);
            }
        } else {
            if ($dpTransaction) {
                $dpTransaction->delete();
            }
        }

        // 2. PENANGANAN STATUS SELESAI & DIAMBIL (TAKEN)
        if ($newStatus === ServiceStatus::TAKEN->value) {
            // Sisa pelunasan = Biaya Akhir dikurangi DP yang sudah dibayar
            $remaining = max(0, $finalCost - $downPayment);

            $finalTransaction = $serviceOrder->transactions()
                ->where('category', TransactionCategory::FINAL_SERVICE)
                ->first();

            if ($remaining > 0) {
                if ($finalTransaction) {
                    $finalTransaction->update([
                        'amount' => $remaining,
                        'payment_method' => $paymentMethod,
                        'notes' => 'Pelunasan Servis Nota: ' . $serviceOrder->order_number,
                    ]);
                } else {
                    Transaction::create([
                        'service_order_id' => $serviceOrder->id,
                        'user_id' => $userId,
                        'type' => TransactionType::INCOME,
                        'category' => TransactionCategory::FINAL_SERVICE,
                        'amount' => $remaining,
                        'payment_method' => $paymentMethod,
                        'notes' => 'Pelunasan Servis Nota: ' . $serviceOrder->order_number,
                        'transaction_date' => now(),
                    ]);
                }
            } else {
                if ($finalTransaction) {
                    $finalTransaction->delete();
                }
            }

            // Hapus biaya pengecekan dan refund jika sebelumnya pernah ada
            $serviceOrder->transactions()
                ->whereIn('category', [TransactionCategory::CHECKING_FEE, TransactionCategory::REFUND])
                ->delete();

        // 3. PENANGANAN STATUS BATAL & DIKEMBALIKAN (RETURNED ATAU CANCELLED)
        } elseif (in_array($newStatus, [ServiceStatus::RETURNED->value, ServiceStatus::CANCELLED->value])) {
            // A. PENGEMBALIAN DANA (REFUND DP) KAS KELUAR
            $refundTransaction = $serviceOrder->transactions()
                ->where('category', TransactionCategory::REFUND)
                ->first();

            if ($refundAmount > 0) {
                if ($refundTransaction) {
                    $refundTransaction->update([
                        'amount' => $refundAmount,
                        'payment_method' => $paymentMethod,
                        'notes' => 'Pengembalian Dana (Refund) DP Batal Servis Nota: ' . $serviceOrder->order_number,
                    ]);
                } else {
                    Transaction::create([
                        'service_order_id' => $serviceOrder->id,
                        'user_id' => $userId,
                        'type' => TransactionType::EXPENSE,
                        'category' => TransactionCategory::REFUND,
                        'amount' => $refundAmount,
                        'payment_method' => $paymentMethod,
                        'notes' => 'Pengembalian Dana (Refund) DP Batal Servis Nota: ' . $serviceOrder->order_number,
                        'transaction_date' => now(),
                    ]);
                }
            } else {
                if ($refundTransaction) {
                    $refundTransaction->delete();
                }
            }

            // B. BIAYA PENGECEKAN / PEMBATALAN (KAS MASUK TAMBAHAN DARI PELANGGAN)
            // Hanya dicatat jika biaya cek melebihi DP atau jika tanpa DP
            $netCheckingFee = max(0, $finalCost - $downPayment);

            $checkingTransaction = $serviceOrder->transactions()
                ->where('category', TransactionCategory::CHECKING_FEE)
                ->first();

            if ($netCheckingFee > 0) {
                if ($checkingTransaction) {
                    $checkingTransaction->update([
                        'amount' => $netCheckingFee,
                        'payment_method' => $paymentMethod,
                        'notes' => 'Biaya Pengecekan / Pembatalan Servis Nota: ' . $serviceOrder->order_number,
                    ]);
                } else {
                    Transaction::create([
                        'service_order_id' => $serviceOrder->id,
                        'user_id' => $userId,
                        'type' => TransactionType::INCOME,
                        'category' => TransactionCategory::CHECKING_FEE,
                        'amount' => $netCheckingFee,
                        'payment_method' => $paymentMethod,
                        'notes' => 'Biaya Pengecekan / Pembatalan Servis Nota: ' . $serviceOrder->order_number,
                        'transaction_date' => now(),
                    ]);
                }
            } else {
                if ($checkingTransaction) {
                    $checkingTransaction->delete();
                }
            }

            // Hapus transaksi pelunasan servis jika ada
            $serviceOrder->transactions()
                ->where('category', TransactionCategory::FINAL_SERVICE)
                ->delete();

        // 4. STATUS MUNDUR / BELUM DIAMBIL (MISAL DARI TAKEN/RETURNED KEMBALI KE IN_PROGRESS/COMPLETED DLL)
        } else {
            // Hapus transaksi pelunasan, biaya pengecekan, & refund agar tidak tercatat uang masuk/keluar fiktif
            $serviceOrder->transactions()
                ->whereIn('category', [
                    TransactionCategory::FINAL_SERVICE,
                    TransactionCategory::CHECKING_FEE,
                    TransactionCategory::REFUND,
                ])
                ->delete();

            // Jika status mundur dari TAKEN/RETURNED, hapus garansi yang terlanjur terbit akibat salah klik
            if (in_array($oldStatus, [ServiceStatus::TAKEN->value, ServiceStatus::RETURNED->value])) {
                $serviceOrder->warranty()->delete();
            }
        }
    }

    /**
     * Menghapus pesanan servis.
     */
    public function destroy(ServiceOrder $serviceOrder): RedirectResponse
    {
        if (! auth()->user()->hasRole('administrator')) {
            Inertia::flash('toast', ['type' => 'error', 'message' => 'Hanya administrator yang dapat menghapus data servisan.']);

            return back();
        }

        // Mencegah penghapusan jika servis masih aktif diproses atau sudah selesai diambil
        $blockedStatuses = [
            ServiceStatus::IN_PROGRESS->value,
            ServiceStatus::COMPLETED->value,
            ServiceStatus::TAKEN->value,
            ServiceStatus::RETURNED->value,
        ];

        if (in_array($serviceOrder->status->value, $blockedStatuses)) {
            Inertia::flash('toast', ['type' => 'error', 'message' => 'Servisan yang sedang diproses atau sudah selesai tidak dapat dihapus.']);

            return back();
        }

        $orderNumber = $serviceOrder->order_number;

        event(new ServiceOrderBroadcast($serviceOrder, 'deleted'));

        // Bersihkan transaksi keuangan dan garansi agar tidak menjadi data yatim di laporan kas
        $serviceOrder->transactions()->delete();
        $serviceOrder->warranty()->delete();
        $serviceOrder->delete();

        Inertia::flash('toast', ['type' => 'info', 'message' => "Servisan {$orderNumber} telah dihapus."]);

        return redirect()->route('services.index');
    }

    /**
     * API: Mencari pelanggan berdasarkan nomor telepon (Autofill form Front Office).
     */
    public function searchCustomer(Request $request): JsonResponse
    {
        $phone = $request->query('phone');
        if (strlen((string) $phone) < 4) {
            return response()->json([]);
        }

        $customers = Customer::with('devices')->where('phone', 'like', "%{$phone}%")->limit(5)->get();

        return response()->json($customers);
    }

    /**
     * Memicu pengiriman pesan WhatsApp ke pelanggan (Cerdas Sesuai Status).
     */
    public function triggerWhatsappOffer(Request $request, ServiceOrder $serviceOrder): RedirectResponse
    {
        $status = $serviceOrder->status->value;

        // ==========================================
        // KONDISI 1: AWAL SERVIS (KIRIM PENAWARAN HARGA)
        // ==========================================
        if (in_array($status, [ServiceStatus::WAITING_CHECKING->value, ServiceStatus::WAITING_APPROVAL->value])) {

            $isWarranty = str_starts_with($serviceOrder->complaint ?? '', 'KLAIM GARANSI');
            if ($serviceOrder->estimated_cost <= 0 && ! $isWarranty) {
                Inertia::flash('toast', ['type' => 'error', 'message' => 'Gagal: Estimasi biaya harus diisi terlebih dahulu sebelum mengirim penawaran. (Kecuali klaim garansi)']);

                return back();
            }

            $isSent = WaGateway::sendOffer($serviceOrder);

            if ($isSent) {
                // HANYA ubah status jika sebelumnya masih "Menunggu Pengecekan"
                if ($status === ServiceStatus::WAITING_CHECKING->value) {
                    $serviceOrder->update(['status' => ServiceStatus::WAITING_APPROVAL->value]);
                }
                Inertia::flash('toast', ['type' => 'success', 'message' => 'Penawaran WA terkirim! Sistem AI kini siaga menunggu balasan pelanggan.']);
            } else {
                Inertia::flash('toast', ['type' => 'error', 'message' => 'GAGAL MENGIRIM WA! Pastikan server API Baileys Anda menyala.']);
            }

            return back();
        }

        // ==========================================
        // KONDISI 2: PROSES / SELESAI / BATAL (KIRIM UPDATE STATUS)
        // ==========================================
        $isSent = WaGateway::sendStatusUpdate($serviceOrder);

        if ($isSent) {
            Inertia::flash('toast', ['type' => 'success', 'message' => 'Pesan update status berhasil dikirim ke WhatsApp pelanggan!']);
        } else {
            Inertia::flash('toast', ['type' => 'error', 'message' => 'GAGAL MENGIRIM WA! Pastikan server API Baileys Anda menyala.']);
        }

        return back();
    }

    /**
     * Cetak PDF Nota Servis secara langsung (Stream).
     */
    public function printTicketPDF(ServiceOrder $serviceOrder): \Illuminate\Http\Response
    {
        $pdf = \App\Services\ServiceOrderService::buildReceiptPdf($serviceOrder);

        return $pdf->stream("nota-{$serviceOrder->order_number}.pdf");
    }

    /**
     * KANBAN BOARD: Menampilkan papan operasi teknisi secara real-time.
     */
    public function kanban(): Response
    {
        $services = ServiceOrder::with([
            'customer' => fn ($q) => $q->withTrashed(),
            'device' => fn ($q) => $q->withTrashed(),
            'technician:id,name',
            'spareParts',
            'transactions',
        ])
            ->whereNotIn('status', [ServiceStatus::TAKEN->value, ServiceStatus::RETURNED->value])
            ->orderBy('updated_at', 'desc')
            ->get()
            ->map(function (ServiceOrder $service) {
                $baseCost = $service->final_cost ?? $service->estimated_cost ?? 0;
                $downPayment = $service->down_payment ?? 0;
                $remaining = max(0, $baseCost - $downPayment);
                $refundTransaction = $service->transactions->firstWhere('category', TransactionCategory::REFUND);
                $refundAmount = $refundTransaction ? $refundTransaction->amount : 0;
                $createdAt = Carbon::parse($service->created_at);
                $daysInStore = (int) $createdAt->startOfDay()->diffInDays(today());

                return [
                    'id' => $service->id,
                    'order_number' => $service->order_number,
                    'customer_name' => $service->customer?->name ?? 'N/A',
                    'customer_phone' => $service->customer?->phone ?? '-',
                    'device_name' => trim(($service->device?->brand ?? '').' '.($service->device?->model ?? '')) ?: '-',
                    'device_type' => $service->device?->device_type ?? null,
                    'technician_id' => $service->technician_id,
                    'technician_name' => $service->technician?->name ?? null,
                    'complaint' => $service->complaint,
                    'status' => $service->status->value,
                    'status_label' => $service->status->label(),
                    'estimated_cost' => $service->estimated_cost,
                    'final_cost' => $service->final_cost,
                    'down_payment' => $service->down_payment,
                    'refund_amount' => $refundAmount,
                    'spare_parts' => $service->spareParts->map(fn ($sp) => [
                        'id' => $sp->id,
                        'pivot_id' => $sp->pivot->id,
                        'name' => $sp->name,
                        'price' => $sp->pivot->price,
                        'quantity' => $sp->pivot->quantity,
                        'subtotal' => $sp->pivot->price * $sp->pivot->quantity,
                    ]),
                    'financials' => [
                        'estimated' => $service->estimated_cost,
                        'final' => $service->final_cost,
                        'dp' => $service->down_payment,
                        'remaining' => $remaining,
                        'refund' => $refundAmount,
                    ],
                    'technician_notes' => $service->technician_notes,
                    'is_unit_left_at_store' => $service->is_unit_left_at_store,
                    'created_at' => $createdAt->locale('id')->diffForHumans(),
                    'created_at_formatted' => $createdAt->locale('id')->translatedFormat('d M Y, H:i'),
                    'days_in_store' => $daysInStore,
                ];
            });

        $technicians = User::role(['teknisi', 'administrator'])
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name']);

        return Inertia::render('services/kanban', [
            'services' => $services,
            'technicians' => $technicians,
        ]);
    }

    /**
     * Memasukkan sparepart dari katalog ke dalam nota servis (Pivot).
     */
    public function attachSparepart(Request $request, ServiceOrder $serviceOrder): RedirectResponse
    {
        $request->validate([
            'spare_part_id' => 'required|exists:spare_parts,id',
            'quantity' => 'required|integer|min:1',
        ]);

        $sparePart = SparePart::findOrFail($request->spare_part_id);
        $quantity = $request->quantity;

        DB::transaction(function () use ($serviceOrder, $sparePart, $quantity) {

            // Status barang (inden luar kota atau langsung pasang)
            $status = $sparePart->is_always_indent ? 'indenting' : 'installed';

            // Masukkan ke nota servis
            $serviceOrder->spareParts()->attach($sparePart->id, [
                'quantity' => $quantity,
                'price' => $sparePart->selling_price,
                'status' => $status,
            ]);

            // Kurangi fisik stok di katalog (Bisa jadi minus jika stok awal 0)
            if (! $sparePart->is_always_indent) {
                $sparePart->decrement('stock', $quantity);
            }
        });

        // CEK UNTUK NOTIFIKASI FRONTEND
        if (! $sparePart->is_always_indent && $sparePart->stock < $quantity) {
            // Beri notifikasi WARNING (Warna Kuning), tapi proses TETAP LANJUT
            Inertia::flash('toast', [
                'type' => 'warning',
                'message' => "Berhasil ditambahkan, TAPI stok {$sparePart->name} sekarang MINUS. Harap lapor Admin untuk merapikan pembukuan.",
            ]);
        } else {
            // Beri notifikasi SUCCESS normal
            Inertia::flash('toast', [
                'type' => 'success',
                'message' => "Berhasil menambahkan {$sparePart->name} ke dalam nota servis.",
            ]);
        }

        return back();
    }

    /**
     * Menghapus sparepart dari nota servis (Pivot) dan mengembalikan stok.
     */
    public function detachSparepart(Request $request, ServiceOrder $serviceOrder, $pivotId): RedirectResponse
    {
        $sparePart = $serviceOrder->spareParts()->wherePivot('id', $pivotId)->firstOrFail();
        $quantity = $sparePart->pivot->quantity;

        DB::transaction(function () use ($serviceOrder, $sparePart, $pivotId, $quantity) {
            // Hapus dari nota servis (khusus baris pivot ini saja jika ada duplikat sparepart)
            $serviceOrder->spareParts()->wherePivot('id', $pivotId)->detach($sparePart->id);

            // Kembalikan fisik stok di katalog jika bukan inden
            if (! $sparePart->is_always_indent) {
                $sparePart->increment('stock', $quantity);
            }
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Berhasil menghapus {$sparePart->name} dari nota servis.",
        ]);

        return back();
    }
}
