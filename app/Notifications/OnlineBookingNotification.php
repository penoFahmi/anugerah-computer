<?php

namespace App\Notifications;

use App\Models\OnlineBooking;
use Illuminate\Notifications\Notification;

/**
 * Menyimpan notifikasi Booking Laptop Online baru ke database lonceng admin/pegawai.
 * Pengiriman real-time via Reverb ditangani terpisah oleh `OnlineBookingBroadcast`
 * agar penyimpanan lonceng database tetap 100% berhasil meski server Reverb sedang offline.
 */
class OnlineBookingNotification extends Notification
{
    public function __construct(
        public OnlineBooking $booking,
        public string $productName,
        public string $type = 'booking_new',
        public string $title = 'Booking Laptop Baru',
        public ?string $customMessage = null,
    ) {}

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * @return array<string, mixed>
     */
    public function toDatabase(object $notifiable): array
    {
        $message = $this->customMessage
            ?? "{$this->booking->customer_name} mem-booking {$this->productName} ({$this->booking->booking_number}). Segera pisahkan unit di etalase.";

        return [
            'type' => $this->type,
            'title' => $this->title,
            'message' => $message,
            'action_url' => '/sales/online',
            'online_booking_id' => $this->booking->id,
            'booking_number' => $this->booking->booking_number,
        ];
    }
}
