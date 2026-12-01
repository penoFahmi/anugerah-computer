<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\ChatLog;
use App\Models\ServiceOrder;
use App\Services\WaGateway;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ChatController extends Controller
{
    use ApiResponse;

    /**
     * Daftar 30 kontak WhatsApp terbaru beserta jumlah pesan belum ditangani (unread_count).
     */
    public function contacts(): JsonResponse
    {
        $recentPhones = ChatLog::select('phone')
            ->selectRaw('MAX(created_at) as last_activity')
            ->selectRaw('SUM(CASE WHEN direction = "inbound" AND resolved_by IN ("pending", "human") THEN 1 ELSE 0 END) as unread_count')
            ->groupBy('phone')
            ->orderByDesc('last_activity')
            ->take(30)
            ->get();

        $phones = $recentPhones->pluck('phone');

        if ($phones->isEmpty()) {
            return $this->successResponse([], 'Belum ada riwayat chat.');
        }

        $latestMessages = ChatLog::whereIn('phone', $phones)
            ->whereIn('id', function ($query) {
                $query->selectRaw('MAX(id)')->from('chat_logs')->groupBy('phone');
            })
            ->get()
            ->keyBy('phone');

        $customerNames = ChatLog::whereIn('phone', $phones)
            ->where('direction', 'inbound')
            ->whereIn('id', function ($query) {
                $query->selectRaw('MAX(id)')->from('chat_logs')->where('direction', 'inbound')->groupBy('phone');
            })
            ->get()
            ->keyBy('phone');

        $contacts = $recentPhones->map(function ($contact) use ($latestMessages, $customerNames) {
            $latest = $latestMessages->get($contact->phone);
            $inbound = $customerNames->get($contact->phone);

            return [
                'phone' => $contact->phone,
                'name' => $inbound?->sender_name ?? $contact->phone,
                'last_message' => $latest?->message ?? '',
                'last_direction' => $latest?->direction ?? 'inbound',
                'last_activity' => $contact->last_activity,
                'unread_count' => (int) $contact->unread_count,
            ];
        })->values();

        return $this->successResponse($contacts, 'Daftar kontak chat berhasil dimuat.');
    }

    /**
     * Histori 50 pesan terakhir berdasarkan nomor telepon.
     */
    public function history(string $phone): JsonResponse
    {
        $searchPhone = str_starts_with($phone, '62') ? '0'.substr($phone, 2) : $phone;
        $searchPhone62 = str_starts_with($phone, '0') ? '62'.substr($phone, 1) : $phone;

        $chats = ChatLog::where(function ($q) use ($searchPhone, $searchPhone62) {
            $q->where('phone', $searchPhone)->orWhere('phone', $searchPhone62);
        })
            ->select('id', 'direction', 'message', 'resolved_by', 'created_at')
            ->latest()
            ->take(50)
            ->get()
            ->reverse()
            ->values();

        return $this->successResponse($chats, 'Riwayat chat berhasil dimuat.');
    }

    /**
     * Kirim pesan balasan manual WhatsApp (Human-in-the-loop FSM Override).
     */
    public function send(Request $request, string $phone): JsonResponse
    {
        $validated = $request->validate([
            'message' => ['required', 'string', 'max:2000'],
        ]);

        $searchPhone = str_starts_with($phone, '62') ? '0'.substr($phone, 2) : $phone;
        $searchPhone62 = str_starts_with($phone, '0') ? '62'.substr($phone, 1) : $phone;

        $latestService = ServiceOrder::whereHas('customer', function ($q) use ($searchPhone, $searchPhone62) {
            $q->where('phone', $searchPhone)->orWhere('phone', $searchPhone62);
        })->latest()->first();

        $isSent = WaGateway::sendManualMessage(
            $phone,
            $validated['message'],
            $request->user(),
            $latestService?->id
        );

        if ($isSent) {
            return $this->successResponse(['phone' => $phone], 'Pesan berhasil dikirim ke WhatsApp pelanggan.');
        }

        return $this->errorResponse('Gagal mengirim pesan. Pastikan WhatsApp Gateway terhubung.', 502, null, 'WA_GATEWAY_ERROR');
    }
}

