<?php

namespace App\Http\Resources\V1;

use App\Enums\TransactionCategory;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ServiceOrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $baseCost = (float) ($this->final_cost ?? $this->estimated_cost ?? 0);
        $downPayment = (float) ($this->down_payment ?? 0);
        $remaining = max(0, $baseCost - $downPayment);

        $refundAmount = 0.0;
        if ($this->relationLoaded('transactions')) {
            $refundTx = $this->transactions->firstWhere('category', TransactionCategory::REFUND);
            $refundAmount = $refundTx ? (float) $refundTx->amount : 0.0;
        }

        return [
            'id' => $this->id,
            'order_number' => $this->order_number,
            'status' => $this->status->value,
            'status_label' => $this->status->label(),
            'complaint' => $this->complaint,
            'equipments' => $this->equipments ?? [],
            'technician_notes' => $this->technician_notes,
            'is_technician_on_site' => (bool) $this->is_technician_on_site,
            'is_unit_left_at_store' => (bool) $this->is_unit_left_at_store,
            'customer' => $this->whenLoaded('customer', fn () => [
                'id' => $this->customer?->id,
                'name' => $this->customer?->name ?? 'N/A',
                'phone' => $this->customer?->phone ?? '-',
            ]),
            'device' => $this->whenLoaded('device', fn () => [
                'id' => $this->device?->id,
                'device_type' => $this->device?->device_type ?? 'Laptop',
                'brand' => $this->device?->brand ?? '',
                'model' => $this->device?->model ?? '',
                'full_name' => trim(($this->device?->brand ?? '').' '.($this->device?->model ?? '')),
            ]),
            'financials' => [
                'estimated_cost' => $this->estimated_cost !== null ? (float) $this->estimated_cost : 0.0,
                'final_cost' => $this->final_cost !== null ? (float) $this->final_cost : null,
                'down_payment' => $downPayment,
                'remaining' => $remaining,
                'refund_amount' => $refundAmount,
            ],
            'spare_parts' => $this->whenLoaded('spareParts', fn () => $this->spareParts->map(fn ($sp) => [
                'id' => $sp->id,
                'pivot_id' => $sp->pivot->id,
                'name' => $sp->name,
                'price' => (float) $sp->pivot->price,
                'quantity' => (int) $sp->pivot->quantity,
                'subtotal' => (float) ($sp->pivot->price * $sp->pivot->quantity),
                'status' => $sp->pivot->status,
            ])->values()),
            'warranty' => $this->whenLoaded('warranty', fn () => $this->warranty ? [
                'id' => $this->warranty->id,
                'warranty_code' => $this->warranty->warranty_code,
                'start_date' => $this->warranty->start_date?->toDateString(),
                'end_date' => $this->warranty->end_date?->toDateString(),
                'status' => $this->warranty->status,
                'claim_count' => (int) $this->warranty->claim_count,
            ] : null),
            'transactions' => $this->whenLoaded('transactions', fn () => TransactionResource::collection($this->transactions)),
            'created_by' => $this->whenLoaded('createdBy', fn () => $this->createdBy?->only(['id', 'name'])),
            'technician' => $this->whenLoaded('technician', fn () => $this->technician?->only(['id', 'name'])),
            'handed_over_by' => $this->whenLoaded('handedOverBy', fn () => $this->handedOverBy?->only(['id', 'name'])),
            'created_at' => $this->created_at?->toIso8601String(),
            'created_at_formatted' => $this->created_at?->format('d M Y, H:i'),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}

