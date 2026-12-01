<?php

namespace App\Http\Resources\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class WarrantyResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $isExpired = $this->end_date && $this->end_date < today() && $this->status === 'active';
        $currentStatus = $isExpired ? 'expired' : $this->status;

        return [
            'id' => $this->id,
            'warranty_code' => $this->warranty_code,
            'service_order_id' => $this->service_order_id,
            'order_number' => $this->serviceOrder?->order_number ?? '-',
            'customer_name' => $this->serviceOrder?->customer?->name ?? 'N/A',
            'customer_phone' => $this->serviceOrder?->customer?->phone ?? '-',
            'device_name' => trim(($this->serviceOrder?->device?->brand ?? '').' '.($this->serviceOrder?->device?->model ?? '')),
            'start_date' => $this->start_date?->toDateString(),
            'end_date' => $this->end_date?->toDateString(),
            'start_date_formatted' => $this->start_date?->format('d M Y'),
            'end_date_formatted' => $this->end_date?->format('d M Y'),
            'status' => $currentStatus,
            'claim_count' => (int) $this->claim_count,
            'notes' => $this->notes,
        ];
    }
}

