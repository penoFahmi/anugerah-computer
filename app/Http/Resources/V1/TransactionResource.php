<?php

namespace App\Http\Resources\V1;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TransactionResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'service_order_id' => $this->service_order_id,
            'pos_transaction_id' => $this->pos_transaction_id,
            'type' => is_object($this->type) ? $this->type->value : $this->type,
            'type_label' => is_object($this->type) ? $this->type->label() : $this->type,
            'category' => is_object($this->category) ? $this->category->value : $this->category,
            'category_label' => is_object($this->category) ? $this->category->label() : $this->category,
            'amount' => (float) $this->amount,
            'payment_method' => $this->payment_method,
            'notes' => $this->notes,
            'user' => $this->whenLoaded('user', fn () => $this->user?->only(['id', 'name'])),
            'transaction_date' => $this->transaction_date?->toIso8601String(),
            'transaction_date_formatted' => $this->transaction_date?->format('d M Y, H:i'),
        ];
    }
}

