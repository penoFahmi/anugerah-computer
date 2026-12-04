<?php

namespace App\Jobs;

use App\Models\ServiceOrder;
use App\Services\ServiceOrderService;
use App\Services\WaGateway;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

class SendFinalReceiptPdf implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function __construct(
        public ServiceOrder $serviceOrder,
        public string $waMessage,
        public bool $sendWa = true
    ) {}

    public function handle(): void
    {
        try {
            // 1. BUAT PDF (Ukuran kertas struk kasir termal 80mm dengan tinggi dinamis)
            $pdf = ServiceOrderService::buildReceiptPdf($this->serviceOrder);

            $fileName = "NotaLunas-{$this->serviceOrder->order_number}.pdf";
            $folderPath = "documents/receipts/";

            // 2. SIMPAN PDF SECARA TEGAS KE DISK 'PUBLIC'
            Storage::disk('public')->put($folderPath . $fileName, $pdf->output());
            Log::info("Nota Lunas PDF untuk {$this->serviceOrder->order_number} berhasil dibuat di disk public.");

            // 3. KIRIM WA (JIKA DIIZINKAN)
            if ($this->sendWa) {
                $publicPdfUrl = asset(Storage::url($folderPath . $fileName));
                
                WaGateway::sendDocument(
                    $this->serviceOrder->customer->phone,
                    $this->waMessage,
                    $publicPdfUrl,
                    $fileName,
                    $this->serviceOrder->id,
                    'send_warranty'
                );
            } else {
                Log::info("Kirim WA Lunas untuk {$this->serviceOrder->order_number} di-skip karena instruksi Simpan Saja.");
            }

        } catch (\Exception $e) {
            Log::error("Gagal membuat/mengirim Nota Lunas PDF untuk {$this->serviceOrder->order_number}: " . $e->getMessage());
        }
    }
}
