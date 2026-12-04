<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class StoreServiceOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return auth()->check();
    }

    protected function prepareForValidation(): void
    {
        $deviceId = $this->input('device_id');
        $customerId = $this->input('customer_id');

        $this->merge([
            'device_id' => ($deviceId === '' || $deviceId === 'new_device') ? null : $deviceId,
            'customer_id' => $customerId === '' ? null : $customerId,
        ]);
    }

    public function rules(): array
    {
        return [
            // Identitas Pelanggan
            'phone' => ['required', 'string', 'max:25'],
            'name' => ['required_without:customer_id', 'nullable', 'string', 'max:150'],
            'customer_id' => ['nullable', 'exists:customers,id'],

            // Identitas Perangkat
            'device_id' => ['nullable', 'exists:devices,id'],
            'device_type' => ['required_without:device_id', 'nullable', 'string', 'max:50'],
            'brand' => ['nullable', 'string', 'max:50'],
            'model' => ['nullable', 'string', 'max:100'],

            // Detail Servis
            'complaint' => ['required', 'string'],
            'equipments' => ['nullable', 'array'],
            'service_date' => ['nullable', 'date'],

            // Pengondisian Teknisi & Biaya
            'is_technician_on_site' => ['boolean'],
            'is_unit_left_at_store' => ['nullable', 'boolean'],
            'estimated_cost' => ['nullable', 'numeric', 'min:0'],
            'down_payment' => ['nullable', 'numeric', 'min:0'],
            'payment_method' => ['nullable', 'string', 'in:cash,transfer,qris'],
            'send_wa' => ['nullable', 'boolean'],
        ];
    }

    public function after(): array
    {
        return [
            function (Validator $validator) {
                $isOnSite = $this->boolean('is_technician_on_site');
                $estimatedCost = (float) ($this->input('estimated_cost') ?? 0);
                $downPayment = (float) ($this->input('down_payment') ?? 0);
                $isUnitLeft = $this->has('is_unit_left_at_store')
                    ? $this->boolean('is_unit_left_at_store')
                    : true;

                // SOP 1.1: DP tidak boleh melebihi estimasi biaya kesepakatan
                if ($isOnSite && $estimatedCost > 0 && $downPayment > $estimatedCost) {
                    $validator->errors()->add(
                        'down_payment',
                        'Uang muka (DP) tidak boleh melebihi estimasi biaya servis.'
                    );
                }

                // SOP 1.2: Jika unit dibawa pulang pelanggan (kasus inden), wajib ada DP
                if ($isOnSite && ! $isUnitLeft && $downPayment <= 0) {
                    $validator->errors()->add(
                        'down_payment',
                        'Wajib mengisi Uang Muka (DP) jika unit dibawa pulang pelanggan (kasus inden).'
                    );
                }
            },
        ];
    }
}
