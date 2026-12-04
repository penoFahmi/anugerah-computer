<?php

namespace App\Http\Requests;

use App\Enums\ServiceStatus;
use App\Services\ServiceOrderService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateServiceOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return auth()->check();
    }

    public function rules(): array
    {
        // Validasi dasar untuk operasional teknisi (selalu wajib)
        $rules = [
            'is_full_update' => ['nullable', 'boolean'],
            'status' => ['required', Rule::enum(ServiceStatus::class)],
            'estimated_cost' => ['nullable', 'numeric', 'min:0'],
            'final_cost' => ['nullable', 'numeric', 'min:0'],
            'refund_amount' => ['nullable', 'numeric', 'min:0'],
            'down_payment' => [
                'nullable',
                'numeric',
                'min:0',
                function ($attribute, $value, $fail) {
                    $newStatus = $this->input('status');
                    if (in_array($newStatus, [ServiceStatus::CANCELLED->value, ServiceStatus::RETURNED->value])) {
                        return;
                    }
                    $serviceOrder = $this->route('serviceOrder');
                    $estimatedCost = (float) $this->input('estimated_cost', $serviceOrder->estimated_cost ?? 0);
                    $finalCost = (float) $this->input('final_cost', $serviceOrder->final_cost ?? 0);

                    $maxCost = max($estimatedCost, $finalCost);

                    if ($maxCost > 0 && $value > $maxCost) {
                        $fail('Uang muka (DP) tidak boleh melebihi total biaya servis.');
                    }
                },
            ],
            'technician_id' => ['nullable', 'integer', 'exists:users,id'],
            'technician_notes' => ['nullable', 'string', 'max:2000'],
            'warranty_days' => ['nullable', 'integer', 'min:0', 'max:365'],
            'payment_method' => ['nullable', 'string', 'in:cash,transfer,qris'],
            'send_wa' => ['nullable', 'boolean'],
        ];

        // Validasi tambahan JIKA ini adalah form Edit Lengkap dari Front Office/Admin
        if ($this->boolean('is_full_update')) {
            $rules = array_merge($rules, [
                'name' => ['required', 'string', 'max:150'],
                'phone' => ['required', 'string', 'max:25'],
                'device_type' => ['nullable', 'string', 'max:50'],
                'brand' => ['nullable', 'string', 'max:50'],
                'model' => ['nullable', 'string', 'max:100'],
                'complaint' => ['required', 'string'],
                'equipments' => ['nullable', 'array'],
                'is_unit_left_at_store' => ['nullable', 'boolean'],
                'service_date' => ['nullable', 'date'],
            ]);
        }

        return $rules;
    }

    public function after(): array
    {
        return [
            function (Validator $validator) {
                $user = auth()->user();
                $serviceOrder = $this->route('serviceOrder');

                if (! $serviceOrder || ! $user) {
                    return;
                }

                $oldStatus = $serviceOrder->status->value;
                $newStatus = $this->input('status');

                // SOP 4.2: Proteksi Fisik Sparepart — Dilarang mengembalikan unit batal (RETURNED)
                // jika masih ada sparepart terpasang di nota (wajib cabut fisik & hapus dari daftar).
                if ($newStatus === ServiceStatus::RETURNED->value && $serviceOrder->spareParts()->exists()) {
                    $count = $serviceOrder->spareParts()->count();
                    $msg = "Masih ada {$count} sparepart terpasang pada nota ini. Cabut sparepart dari unit fisik lalu hapus dari daftar sparepart sebelum mengembalikan unit ke pelanggan.";
                    $validator->errors()->add('status', $msg);
                    session()->flash('toast', [
                        'type' => 'error',
                        'message' => $msg,
                    ]);

                    return;
                }

                // SOP 5.2: Refund saat pengembalian unit batal tidak boleh melebihi DP awal
                // (atau total bayar nota asal jika ini adalah tiket KLAIM GARANSI)
                if ($newStatus === ServiceStatus::RETURNED->value) {
                    $dp = (float) $this->input('down_payment', $serviceOrder->down_payment ?? 0);
                    $refund = (float) $this->input('refund_amount', 0);
                    $linkedWarranty = ServiceOrderService::extractWarrantyFromComplaint($serviceOrder->complaint);
                    $maxRefund = $linkedWarranty
                        ? max($dp, ServiceOrderService::getRefundableAmountForWarranty($linkedWarranty))
                        : $dp;

                    if ($refund > $maxRefund) {
                        $msg = $linkedWarranty
                            ? 'Nominal refund garansi tidak boleh melebihi total pembayaran nota servis asal (Maks: Rp '.number_format($maxRefund, 0, ',', '.').').'
                            : 'Nominal pengembalian dana (Refund) tidak boleh melebihi Uang Muka (DP) yang dibayarkan.';
                        $validator->errors()->add('refund_amount', $msg);
                        session()->flash('toast', [
                            'type' => 'error',
                            'message' => $msg,
                        ]);

                        return;
                    }
                }

                // Jika status berubah dan user BUKAN administrator, jalankan validasi strict
                if ($oldStatus !== $newStatus && ! $user->hasRole('administrator')) {
                    $isValidTransition = false;

                    // Zona Operasional (waiting_checking -> completed): izinkan Forward Fast-Track.
                    // Zona Gerbang Keuangan (completed -> taken): tetap wajib melewati completed (Two-Step Financial Gate).
                    switch ($oldStatus) {
                        case ServiceStatus::WAITING_CHECKING->value:
                            if (in_array($newStatus, [
                                ServiceStatus::WAITING_APPROVAL->value,
                                ServiceStatus::APPROVED->value,
                                ServiceStatus::IN_PROGRESS->value,
                                ServiceStatus::COMPLETED->value,
                                ServiceStatus::CANCELLED->value,
                                ServiceStatus::RETURNED->value,
                            ])) {
                                $isValidTransition = true;
                            }
                            break;
                        case ServiceStatus::WAITING_APPROVAL->value:
                            if (in_array($newStatus, [
                                ServiceStatus::APPROVED->value,
                                ServiceStatus::IN_PROGRESS->value,
                                ServiceStatus::COMPLETED->value,
                                ServiceStatus::CANCELLED->value,
                                ServiceStatus::RETURNED->value,
                            ])) {
                                $isValidTransition = true;
                            }
                            break;
                        case ServiceStatus::APPROVED->value:
                            if (in_array($newStatus, [
                                ServiceStatus::IN_PROGRESS->value,
                                ServiceStatus::COMPLETED->value,
                                ServiceStatus::CANCELLED->value,
                                ServiceStatus::RETURNED->value,
                            ])) {
                                $isValidTransition = true;
                            }
                            break;
                        case ServiceStatus::IN_PROGRESS->value:
                            if (in_array($newStatus, [
                                ServiceStatus::COMPLETED->value,
                                ServiceStatus::CANCELLED->value,
                                ServiceStatus::RETURNED->value,
                            ])) {
                                $isValidTransition = true;
                            }
                            break;
                        case ServiceStatus::COMPLETED->value:
                            if (in_array($newStatus, [ServiceStatus::TAKEN->value, ServiceStatus::CANCELLED->value, ServiceStatus::RETURNED->value, ServiceStatus::IN_PROGRESS->value])) {
                                $isValidTransition = true;
                            }
                            break;
                        case ServiceStatus::CANCELLED->value:
                            if (in_array($newStatus, [
                                ServiceStatus::RETURNED->value,
                                ServiceStatus::WAITING_CHECKING->value,
                                ServiceStatus::WAITING_APPROVAL->value,
                                ServiceStatus::APPROVED->value,
                                ServiceStatus::IN_PROGRESS->value
                            ])) {
                                $isValidTransition = true;
                            }
                            break;
                        case ServiceStatus::RETURNED->value:
                            if (in_array($newStatus, [
                                ServiceStatus::CANCELLED->value,
                                ServiceStatus::IN_PROGRESS->value,
                                ServiceStatus::COMPLETED->value
                            ])) {
                                $isValidTransition = true;
                            }
                            break;
                        case ServiceStatus::TAKEN->value:
                            if (in_array($newStatus, [
                                ServiceStatus::COMPLETED->value,
                                ServiceStatus::IN_PROGRESS->value
                            ])) {
                                $isValidTransition = true;
                            }
                            break;
                    }

                    if (! $isValidTransition) {
                        $oldLabel = $serviceOrder->status->label();
                        $newLabel = ServiceStatus::from($newStatus)->label();
                        $validator->errors()->add(
                            'status',
                            "Transisi status tidak valid. Tidak bisa mengubah status dari '{$oldLabel}' menjadi '{$newLabel}' secara langsung."
                        );

                        // Menambahkan sesi toast error manual karena form request redirect secara default
                        session()->flash('toast', [
                            'type' => 'error',
                            'message' => "Transisi status tidak valid. Tidak bisa mengubah status dari '{$oldLabel}' menjadi '{$newLabel}' secara langsung.",
                        ]);
                    }
                }
            },
        ];
    }
}
