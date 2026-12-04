<?php

namespace App\Events;

use App\Models\OnlineBooking;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/**
 * Event broadcast real-time melalui Laravel Reverb ke channel private `admin.notifications`
 * saat ada Booking Laptop Online baru dari web publik atau pembaruan status booking oleh staf.
 */
class OnlineBookingBroadcast implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    /**
     * @param  string  $action  'created' | 'updated'
     */
    public function __construct(
        public OnlineBooking $booking,
        public string $action = 'created',
        public ?string $productName = null,
    ) {}

    public function broadcastOn(): array
    {
        return [
            new PrivateChannel('admin.notifications'),
        ];
    }

    public function broadcastAs(): string
    {
        return 'booking.crud';
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        return [
            'action' => $this->action,
            'booking' => [
                'id' => $this->booking->id,
                'booking_number' => $this->booking->booking_number,
                'customer_name' => $this->booking->customer_name,
                'product_name' => $this->productName ?? $this->booking->product?->name ?? 'Unit Laptop',
                'status' => is_object($this->booking->status)
                    ? $this->booking->status->value
                    : (string) $this->booking->status,
            ],
        ];
    }
}

