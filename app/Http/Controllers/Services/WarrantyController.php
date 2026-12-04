<?php

namespace App\Http\Controllers\Services;

use App\Enums\ServiceStatus;
use App\Enums\WarrantyStatus;
use App\Events\ServiceOrderCreated;
use App\Http\Controllers\Controller;
use App\Models\ServiceOrder;
use App\Models\Warranty;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;
use Inertia\Response;

class WarrantyController extends Controller
{
    /**
     * Normalisasi nomor HP untuk pencarian (08... -> 628...).
     */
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
     * Menampilkan daftar garansi (Aktif, Akan Habis, Pernah Diklaim, Kedaluwarsa, Hangus/Void).
     */
    public function index(Request $request): Response
    {
        $filters = $request->only(['search', 'status', 'per_page']);
        $perPage = $this->resolvePerPageParam($request);
        $today = today();

        $query = Warranty::with([
            'serviceOrder' => fn ($q) => $q->withTrashed(),
            'serviceOrder.customer' => fn ($q) => $q->withTrashed(),
            'serviceOrder.device' => fn ($q) => $q->withTrashed(),
        ]);

        // Bungkus pencarian dalam closure agar tidak bocor menimpa filter status
        if (! empty($filters['search'])) {
            $search = trim((string) $filters['search']);
            $normalizedPhone = $this->normalizePhone($search);

            $query->where(function (Builder $q) use ($search, $normalizedPhone) {
                $q->where('warranty_code', 'like', "%{$search}%")
                    ->orWhereHas('serviceOrder', function (Builder $qs) use ($search, $normalizedPhone) {
                        $qs->withTrashed()
                            ->where('order_number', 'like', "%{$search}%")
                            ->orWhereHas('customer', function (Builder $qc) use ($search, $normalizedPhone) {
                                $qc->withTrashed()
                                    ->where('name', 'like', "%{$search}%")
                                    ->orWhere('phone', 'like', "%{$search}%");
                                if ($normalizedPhone !== '' && $normalizedPhone !== $search) {
                                    $qc->orWhere('phone', 'like', "%{$normalizedPhone}%");
                                }
                            });
                    });
            });
        }

        if (! empty($filters['status']) && $filters['status'] !== 'all') {
            match ($filters['status']) {
                'active' => $query->where('status', WarrantyStatus::ACTIVE->value)
                    ->whereDate('end_date', '>=', $today),
                'expiring_soon' => $query->where('status', WarrantyStatus::ACTIVE->value)
                    ->whereDate('end_date', '>=', $today)
                    ->whereDate('end_date', '<=', $today->copy()->addDays(7)),
                'expired' => $query->where(function (Builder $q) use ($today) {
                    $q->where('status', WarrantyStatus::EXPIRED->value)
                        ->orWhere(function (Builder $q2) use ($today) {
                            $q2->where('status', WarrantyStatus::ACTIVE->value)
                                ->whereDate('end_date', '<', $today);
                        });
                }),
                'claimed' => $query->where('claim_count', '>', 0),
                'void' => $query->where('status', WarrantyStatus::VOID->value),
                default => null,
            };
        }

        $limit = $this->resolvePerPage($request);
        $warranties = $query->latest()->paginate($limit)->withQueryString();

        $warranties->through(function (Warranty $w) use ($today) {
            $rawStatus = $w->status instanceof WarrantyStatus ? $w->status->value : (string) $w->status;
            $endDate = Carbon::parse($w->end_date)->startOfDay();
            $isExpired = $rawStatus === WarrantyStatus::ACTIVE->value && $endDate->lt($today);
            $currentStatus = $isExpired ? WarrantyStatus::EXPIRED->value : $rawStatus;

            // Hitung sisa hari garansi (positif = tersisa, 0 = berakhir hari ini, negatif = lewat)
            $daysRemaining = (int) $today->diffInDays($endDate, false);

            return [
                'id' => $w->id,
                'warranty_code' => $w->warranty_code,
                'service_order_id' => $w->service_order_id,
                'order_number' => $w->serviceOrder?->order_number ?? '-',
                'customer_name' => $w->serviceOrder?->customer?->name ?? 'N/A',
                'customer_phone' => $w->serviceOrder?->customer?->phone ?? '-',
                'device_name' => trim(($w->serviceOrder?->device?->brand ?? '').' '.($w->serviceOrder?->device?->model ?? '')) ?: '-',
                'start_date' => Carbon::parse($w->start_date)->locale('id')->translatedFormat('d M Y'),
                'end_date' => $endDate->copy()->locale('id')->translatedFormat('d M Y'),
                'days_remaining' => $daysRemaining,
                'status' => $currentStatus,
                'claim_count' => (int) $w->claim_count,
                'notes' => $w->notes,
            ];
        });

        $summary = [
            'active_count' => Warranty::where('status', WarrantyStatus::ACTIVE->value)
                ->whereDate('end_date', '>=', $today)
                ->count(),
            'expiring_soon_count' => Warranty::where('status', WarrantyStatus::ACTIVE->value)
                ->whereDate('end_date', '>=', $today)
                ->whereDate('end_date', '<=', $today->copy()->addDays(7))
                ->count(),
            'claimed_count' => Warranty::where('claim_count', '>', 0)->count(),
            'expired_or_void_count' => Warranty::where(function (Builder $q) use ($today) {
                $q->where('status', WarrantyStatus::VOID->value)
                    ->orWhere('status', WarrantyStatus::EXPIRED->value)
                    ->orWhere(function (Builder $q2) use ($today) {
                        $q2->where('status', WarrantyStatus::ACTIVE->value)
                            ->whereDate('end_date', '<', $today);
                    });
            })->count(),
        ];

        return Inertia::render('garansi/list', [
            'warranties' => $warranties,
            'summary' => $summary,
            'filters' => [
                'search' => $filters['search'] ?? '',
                'status' => $filters['status'] ?? 'all',
                'per_page' => $perPage,
            ],
        ]);
    }

    /**
     * Memperbarui status garansi (misalnya: dihanguskan secara manual/Void).
     */
    public function update(Request $request, Warranty $warranty): RedirectResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'in:active,void'],
            'notes' => ['required', 'string', 'max:1000'],
        ]);

        $warranty->update($validated);

        $actionLabel = $validated['status'] === 'void' ? 'dihanguskan (Void)' : 'diaktifkan kembali';

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Garansi {$warranty->warranty_code} berhasil {$actionLabel}.",
        ]);

        return back();
    }

    /**
     * Memproses klaim garansi (divalidasi masih aktif & belum kedaluwarsa).
     * Menerbitkan pesanan servis (Service Order) baru dengan biaya Rp 0.
     */
    public function claim(Request $request, Warranty $warranty): RedirectResponse
    {
        $request->validate([
            'complaint' => ['required', 'string', 'max:1000'],
        ], [
            'complaint.required' => 'Keluhan klaim garansi wajib diisi.',
        ]);

        // Validasi status & masa berlaku garansi di backend
        $rawStatus = $warranty->status instanceof WarrantyStatus ? $warranty->status->value : (string) $warranty->status;
        $isExpired = Carbon::parse($warranty->end_date)->startOfDay()->lt(today());

        if ($rawStatus !== WarrantyStatus::ACTIVE->value || $isExpired) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => "Klaim ditolak! Garansi {$warranty->warranty_code} sudah tidak aktif atau telah kedaluwarsa.",
            ]);

            return back();
        }

        try {
            DB::transaction(function () use ($warranty, $request) {
                $warranty->increment('claim_count');

                $oldOrder = $warranty->serviceOrder()->withTrashed()->firstOrFail();

                $datePrefix = 'SRV-'.now()->format('Ymd').'-';
                $lastOrder = ServiceOrder::where('order_number', 'like', $datePrefix.'%')
                    ->orderBy('order_number', 'desc')
                    ->lockForUpdate()
                    ->first();

                $nextSequence = $lastOrder ? (int) substr($lastOrder->order_number, -3) + 1 : 1;
                $orderNumber = $datePrefix.str_pad((string) $nextSequence, 3, '0', STR_PAD_LEFT);

                $newOrder = ServiceOrder::create([
                    'order_number' => $orderNumber,
                    'customer_id' => $oldOrder->customer_id,
                    'device_id' => $oldOrder->device_id,
                    'complaint' => 'KLAIM GARANSI ('.$warranty->warranty_code.'): '.$request->complaint,
                    'equipments' => $oldOrder->equipments,
                    'status' => ServiceStatus::WAITING_CHECKING,
                    'is_technician_on_site' => false,
                    'is_unit_left_at_store' => true,
                    'estimated_cost' => 0,
                    'down_payment' => 0,
                    'created_by' => auth()->id(),
                ]);

                ServiceOrderCreated::dispatch($newOrder);
            });

            Inertia::flash('toast', [
                'type' => 'success',
                'message' => 'Klaim garansi berhasil diproses. Nota servis baru (Rp 0) telah diterbitkan.',
            ]);

            return redirect()->route('services.index');
        } catch (\Exception $e) {
            Log::error('Gagal memproses klaim garansi: '.$e->getMessage());

            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'Terjadi kesalahan sistem saat memproses klaim garansi.',
            ]);

            return back();
        }
    }
}
