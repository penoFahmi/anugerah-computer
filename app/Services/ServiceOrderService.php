<?php

namespace App\Services;

use App\Enums\ServiceStatus;
use App\Enums\TransactionCategory;
use App\Enums\TransactionType;
use App\Events\ServiceOrderBroadcast;
use App\Events\ServiceOrderCreated;
use App\Jobs\SendFinalReceiptPdf;
use App\Jobs\SendWaNotification;
use App\Models\Customer;
use App\Models\Device;
use App\Models\ServiceOrder;
use App\Models\SparePart;
use App\Models\StoreSetting;
use App\Models\Transaction;
use App\Models\User;
use App\Models\Warranty;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Support\Facades\DB;

class ServiceOrderService
{
    /**
     * Daftarkan pesanan servis baru secara atomik beserta pencatatan DP ke buku kas.
     */
    public function createOrder(array $data, User $actor): ServiceOrder
    {
        $serviceOrder = DB::transaction(function () use ($data, $actor) {
            // 1. Buat atau ambil pelanggan
            if (! empty($data['customer_id'])) {
                $customer = Customer::findOrFail($data['customer_id']);
            } else {
                $customer = Customer::firstOrCreate(
                    ['phone' => $data['phone']],
                    ['name' => $data['name'] ?? 'Tanpa Nama']
                );
            }

            // 2. Buat atau ambil perangkat
            if (! empty($data['device_id'])) {
                $device = Device::findOrFail($data['device_id']);
            } else {
                $device = $customer->devices()->create([
                    'device_type' => $data['device_type'] ?? 'Laptop',
                    'brand' => $data['brand'] ?? null,
                    'model' => $data['model'] ?? null,
                ]);
            }

            // 3. Generate Nomor Nota Unik (SRV-YYYYMMDD-XXX)
            $datePrefix = 'SRV-'.now()->format('Ymd').'-';
            $lastOrder = ServiceOrder::where('order_number', 'like', $datePrefix.'%')
                ->orderBy('order_number', 'desc')
                ->lockForUpdate()
                ->first();

            $nextSequence = $lastOrder ? (int) substr($lastOrder->order_number, -3) + 1 : 1;
            $orderNumber = $datePrefix.str_pad((string) $nextSequence, 3, '0', STR_PAD_LEFT);

            $isTechnicianOnSite = (bool) ($data['is_technician_on_site'] ?? false);
            $status = $isTechnicianOnSite ? ServiceStatus::APPROVED : ServiceStatus::WAITING_CHECKING;

            $estimatedCost = $isTechnicianOnSite ? (float) ($data['estimated_cost'] ?? 0) : 0;
            $downPayment = $isTechnicianOnSite ? (float) ($data['down_payment'] ?? 0) : 0;
            $isUnitLeftAtStore = array_key_exists('is_unit_left_at_store', $data)
                ? (bool) $data['is_unit_left_at_store']
                : true;

            $order = ServiceOrder::create([
                'order_number' => $orderNumber,
                'customer_id' => $customer->id,
                'device_id' => $device->id,
                'complaint' => $data['complaint'],
                'equipments' => $data['equipments'] ?? [],
                'status' => $status,
                'is_technician_on_site' => $isTechnicianOnSite,
                'is_unit_left_at_store' => $isUnitLeftAtStore,
                'estimated_cost' => $estimatedCost,
                'down_payment' => $downPayment,
                'created_by' => $actor->id,
            ]);

            if ($downPayment > 0) {
                Transaction::create([
                    'service_order_id' => $order->id,
                    'user_id' => $actor->id,
                    'type' => TransactionType::INCOME,
                    'category' => TransactionCategory::DP_SERVICE,
                    'amount' => $downPayment,
                    'payment_method' => $data['payment_method'] ?? 'cash',
                    'notes' => 'Uang Muka (DP) Servis Nota: '.$order->order_number,
                    'transaction_date' => now(),
                ]);
            }

            return $order;
        });

        $sendWa = array_key_exists('send_wa', $data) ? (bool) $data['send_wa'] : true;
        ServiceOrderCreated::dispatch($serviceOrder, $sendWa);
        event(new ServiceOrderBroadcast($serviceOrder, 'created'));

        return $serviceOrder->fresh([
            'customer' => fn ($q) => $q->withTrashed(),
            'device' => fn ($q) => $q->withTrashed(),
            'spareParts',
            'transactions',
            'warranty',
        ]);
    }

    /**
     * Perbarui status, biaya, data lengkap, pembukuan kas idempoten, garansi, & notifikasi WA.
     */
    public function updateOrder(ServiceOrder $serviceOrder, array $validated, User $actor): ServiceOrder
    {
        $oldStatus = $serviceOrder->status->value;
        $newStatus = $validated['status'];

        DB::transaction(function () use ($validated, $serviceOrder, $actor, $oldStatus, $newStatus) {
            // A. Update Penuh Data Master (Khusus Admin / Pegawai)
            if (! empty($validated['is_full_update']) && $actor->hasAnyRole(['administrator', 'pegawai'])) {
                $serviceOrder->customer->update([
                    'name' => $validated['name'],
                    'phone' => $validated['phone'],
                ]);

                $serviceOrder->device->update([
                    'device_type' => $validated['device_type'] ?? 'Laptop',
                    'brand' => $validated['brand'] ?? null,
                    'model' => $validated['model'] ?? null,
                ]);

                $updateData = [
                    'complaint' => $validated['complaint'],
                    'equipments' => $validated['equipments'] ?? [],
                ];

                if (array_key_exists('is_unit_left_at_store', $validated)) {
                    $updateData['is_unit_left_at_store'] = (bool) $validated['is_unit_left_at_store'];
                }
            } else {
                $updateData = [];
            }

            // B. Update Operasional
            if (in_array($newStatus, [ServiceStatus::IN_PROGRESS->value, ServiceStatus::COMPLETED->value], true) && is_null($serviceOrder->technician_id)) {
                $updateData['technician_id'] = $actor->id;
            }

            if (in_array($newStatus, [ServiceStatus::TAKEN->value, ServiceStatus::RETURNED->value], true)) {
                if (is_null($serviceOrder->handed_over_by)) {
                    $updateData['handed_over_by'] = $actor->id;
                }
                $updateData['is_unit_left_at_store'] = false;
            } elseif (in_array($oldStatus, [ServiceStatus::TAKEN->value, ServiceStatus::RETURNED->value], true)) {
                $updateData['handed_over_by'] = null;
                $updateData['is_unit_left_at_store'] = true;
            }

            $updateData['status'] = $newStatus;

            foreach (['estimated_cost', 'final_cost', 'down_payment', 'technician_notes'] as $field) {
                if (array_key_exists($field, $validated)) {
                    $updateData[$field] = $validated[$field];
                }
            }

            if ($newStatus === ServiceStatus::IN_PROGRESS->value) {
                $updateData['is_unit_left_at_store'] = true;
            }

            $serviceOrder->update($updateData);

            // C. Sinkronisasi Kas Idempoten & Reversible
            $finalCost = (float) ($validated['final_cost'] ?? $serviceOrder->final_cost ?? $serviceOrder->estimated_cost ?? 0);
            $downPayment = (float) ($validated['down_payment'] ?? $serviceOrder->down_payment ?? 0);
            $refundAmount = (float) ($validated['refund_amount'] ?? 0);
            $paymentMethod = $validated['payment_method'] ?? 'cash';

            $this->syncServiceFinancials(
                $serviceOrder,
                $finalCost,
                $downPayment,
                $refundAmount,
                $paymentMethod,
                $oldStatus,
                $newStatus,
                $actor->id
            );

            event(new ServiceOrderBroadcast($serviceOrder, 'updated'));

            $sendWa = array_key_exists('send_wa', $validated) ? (bool) $validated['send_wa'] : true;

            // D. Otomatisasi Garansi & Struk WA saat Handover
            if (! in_array($oldStatus, [ServiceStatus::TAKEN->value, ServiceStatus::RETURNED->value], true)
                && in_array($newStatus, [ServiceStatus::TAKEN->value, ServiceStatus::RETURNED->value], true)
            ) {
                if ($newStatus === ServiceStatus::RETURNED->value) {
                    $waMessage = WaGateway::getHandoverMessage($serviceOrder, 'returned');
                } else {
                    $isWarrantyClaim = str_starts_with($serviceOrder->complaint ?? '', 'KLAIM GARANSI');
                    $warrantyDays = $isWarrantyClaim ? 0 : (int) ($validated['warranty_days'] ?? 0);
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

                SendFinalReceiptPdf::dispatch($serviceOrder, $waMessage, $sendWa);
            } elseif ($sendWa && $newStatus !== $oldStatus) {
                if ($newStatus === ServiceStatus::WAITING_APPROVAL->value) {
                    SendWaNotification::dispatch($serviceOrder, 'offer');
                } elseif ($newStatus === ServiceStatus::COMPLETED->value) {
                    SendWaNotification::dispatch($serviceOrder, 'update');
                }
            }
        });

        return $serviceOrder->fresh([
            'customer' => fn ($q) => $q->withTrashed(),
            'device' => fn ($q) => $q->withTrashed(),
            'createdBy:id,name',
            'technician:id,name',
            'handedOverBy:id,name',
            'spareParts',
            'transactions',
            'warranty',
        ]);
    }

    /**
     * Sinkronisasi pembukuan kas masuk/keluar & garansi secara idempoten & reversible.
     */
    public function syncServiceFinancials(
        ServiceOrder $serviceOrder,
        float $finalCost,
        float $downPayment,
        float $refundAmount,
        string $paymentMethod,
        string $oldStatus,
        string $newStatus,
        int $userId
    ): void {
        // 1. Sinkronisasi DP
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
                    'notes' => 'Uang Muka (DP) Servis Nota: '.$serviceOrder->order_number,
                    'transaction_date' => now(),
                ]);
            }
        } elseif ($dpTransaction) {
            $dpTransaction->delete();
        }

        // 2. Status Selesai & Diambil (TAKEN)
        if ($newStatus === ServiceStatus::TAKEN->value) {
            $remaining = max(0, $finalCost - $downPayment);

            $finalTransaction = $serviceOrder->transactions()
                ->where('category', TransactionCategory::FINAL_SERVICE)
                ->first();

            if ($remaining > 0) {
                if ($finalTransaction) {
                    $finalTransaction->update([
                        'amount' => $remaining,
                        'payment_method' => $paymentMethod,
                        'notes' => 'Pelunasan Servis Nota: '.$serviceOrder->order_number,
                    ]);
                } else {
                    Transaction::create([
                        'service_order_id' => $serviceOrder->id,
                        'user_id' => $userId,
                        'type' => TransactionType::INCOME,
                        'category' => TransactionCategory::FINAL_SERVICE,
                        'amount' => $remaining,
                        'payment_method' => $paymentMethod,
                        'notes' => 'Pelunasan Servis Nota: '.$serviceOrder->order_number,
                        'transaction_date' => now(),
                    ]);
                }
            } elseif ($finalTransaction) {
                $finalTransaction->delete();
            }

            $serviceOrder->transactions()
                ->whereIn('category', [TransactionCategory::CHECKING_FEE, TransactionCategory::REFUND])
                ->delete();

        // 3. Status Batal / Dikembalikan (RETURNED atau CANCELLED)
        } elseif (in_array($newStatus, [ServiceStatus::RETURNED->value, ServiceStatus::CANCELLED->value], true)) {
            $refundTransaction = $serviceOrder->transactions()
                ->where('category', TransactionCategory::REFUND)
                ->first();

            if ($refundAmount > 0) {
                if ($refundTransaction) {
                    $refundTransaction->update([
                        'amount' => $refundAmount,
                        'payment_method' => $paymentMethod,
                        'notes' => 'Pengembalian Dana (Refund) DP Batal Servis Nota: '.$serviceOrder->order_number,
                    ]);
                } else {
                    Transaction::create([
                        'service_order_id' => $serviceOrder->id,
                        'user_id' => $userId,
                        'type' => TransactionType::EXPENSE,
                        'category' => TransactionCategory::REFUND,
                        'amount' => $refundAmount,
                        'payment_method' => $paymentMethod,
                        'notes' => 'Pengembalian Dana (Refund) DP Batal Servis Nota: '.$serviceOrder->order_number,
                        'transaction_date' => now(),
                    ]);
                }
            } elseif ($refundTransaction) {
                $refundTransaction->delete();
            }

            $netCheckingFee = max(0, $finalCost - $downPayment);

            $checkingTransaction = $serviceOrder->transactions()
                ->where('category', TransactionCategory::CHECKING_FEE)
                ->first();

            if ($netCheckingFee > 0) {
                if ($checkingTransaction) {
                    $checkingTransaction->update([
                        'amount' => $netCheckingFee,
                        'payment_method' => $paymentMethod,
                        'notes' => 'Biaya Pengecekan / Pembatalan Servis Nota: '.$serviceOrder->order_number,
                    ]);
                } else {
                    Transaction::create([
                        'service_order_id' => $serviceOrder->id,
                        'user_id' => $userId,
                        'type' => TransactionType::INCOME,
                        'category' => TransactionCategory::CHECKING_FEE,
                        'amount' => $netCheckingFee,
                        'payment_method' => $paymentMethod,
                        'notes' => 'Biaya Pengecekan / Pembatalan Servis Nota: '.$serviceOrder->order_number,
                        'transaction_date' => now(),
                    ]);
                }
            } elseif ($checkingTransaction) {
                $checkingTransaction->delete();
            }

            $serviceOrder->transactions()
                ->where('category', TransactionCategory::FINAL_SERVICE)
                ->delete();

        // 4. Rollback ke Status Aktif
        } else {
            $serviceOrder->transactions()
                ->whereIn('category', [
                    TransactionCategory::FINAL_SERVICE,
                    TransactionCategory::CHECKING_FEE,
                    TransactionCategory::REFUND,
                ])
                ->delete();

            if (in_array($oldStatus, [ServiceStatus::TAKEN->value, ServiceStatus::RETURNED->value], true)) {
                $serviceOrder->warranty()->delete();
            }
        }
    }

    /**
     * Pasang sparepart ke nota servis & potong stok gudang.
     */
    public function attachSparepart(ServiceOrder $serviceOrder, int $sparePartId, int $quantity): array
    {
        $sparePart = SparePart::findOrFail($sparePartId);
        $isMinusWarning = ! $sparePart->is_always_indent && $sparePart->stock < $quantity;

        DB::transaction(function () use ($serviceOrder, $sparePart, $quantity) {
            $status = $sparePart->is_always_indent ? 'indenting' : 'installed';

            $serviceOrder->spareParts()->attach($sparePart->id, [
                'quantity' => $quantity,
                'price' => $sparePart->selling_price,
                'status' => $status,
            ]);

            if (! $sparePart->is_always_indent) {
                $sparePart->decrement('stock', $quantity);
            }
        });

        return [
            'spare_part' => $sparePart->fresh(),
            'is_stock_minus_warning' => $isMinusWarning,
        ];
    }

    /**
     * Lepas sparepart dari nota servis & kembalikan stok gudang.
     */
    public function detachSparepart(ServiceOrder $serviceOrder, int $pivotId): SparePart
    {
        $sparePart = $serviceOrder->spareParts()->wherePivot('id', $pivotId)->firstOrFail();
        $quantity = (int) $sparePart->pivot->quantity;

        DB::transaction(function () use ($serviceOrder, $sparePart, $pivotId, $quantity) {
            $serviceOrder->spareParts()->wherePivot('id', $pivotId)->detach($sparePart->id);

            if (! $sparePart->is_always_indent) {
                $sparePart->increment('stock', $quantity);
            }
        });

        return $sparePart->fresh();
    }

    /**
     * Membangun dokumen PDF Nota Servis 80mm dengan tinggi kertas dinamis & relasi lengkap.
     */
    public static function buildReceiptPdf(ServiceOrder $serviceOrder): \Barryvdh\DomPDF\PDF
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

        // Hitung estimasi tinggi kertas 80mm (dalam point) agar tidak terpotong menjadi 2 halaman
        $height = 500;
        $height += $serviceOrder->spareParts->count() * 28;

        if (! empty($serviceOrder->equipments) && is_array($serviceOrder->equipments)) {
            $height += 24;
        }
        if (! empty($serviceOrder->complaint)) {
            $height += (int) ceil(strlen($serviceOrder->complaint) / 28) * 12;
        }
        if (! empty($serviceOrder->technician_notes)) {
            $height += 36 + (int) ceil(strlen($serviceOrder->technician_notes) / 30) * 12;
        }
        if ($serviceOrder->warranty && $serviceOrder->status === ServiceStatus::TAKEN) {
            $height += 55;
        }
        if (in_array($serviceOrder->status, [ServiceStatus::TAKEN, ServiceStatus::RETURNED], true)) {
            $height += 45;
        }

        $paperHeight = max(540, min($height, 1200));

        return Pdf::loadView('pdf.service_receipt', [
            'order' => $serviceOrder,
            'store' => $store,
        ])->setPaper([0, 0, 226.77, $paperHeight], 'portrait');
    }
}

