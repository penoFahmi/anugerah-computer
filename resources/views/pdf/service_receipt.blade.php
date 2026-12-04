<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    @php
        $order = $order ?? $serviceOrder;
        $order->loadMissing([
            'customer' => fn ($q) => $q->withTrashed(),
            'device' => fn ($q) => $q->withTrashed(),
            'createdBy:id,name',
            'technician:id,name',
            'handedOverBy:id,name',
            'spareParts',
            'warranty',
            'transactions',
        ]);

        $store = $store ?? \App\Models\StoreSetting::first();
        $storeName = $store?->store_name ?: 'ANUGERAH COMPUTER';
        $storeAddress = $store?->address ?: 'Jl. Sepakat 2 Samping Blok E, Ayani 2';
        $storePhone = $store?->phone ?: '';
        $storeLogoData = $store?->logoBase64();

        $statusVal = $order->status->value;
        $isTaken = $statusVal === 'taken';
        $isReturned = $statusVal === 'returned';
        $isCancelled = $statusVal === 'cancelled';
        $isCancelledOrReturned = in_array($statusVal, ['cancelled', 'returned'], true);
        $isHandedOver = in_array($statusVal, ['taken', 'returned'], true);
        $isWarrantyClaim = str_starts_with($order->complaint ?? '', 'KLAIM GARANSI');

        $receiptTitle = match ($statusVal) {
            'taken' => 'NOTA LUNAS & SERAH TERIMA',
            'returned' => 'NOTA PENGEMBALIAN UNIT (BATAL)',
            'cancelled' => 'NOTA PEMBATALAN SERVIS',
            default => 'NOTA TANDA TERIMA SERVIS',
        };

        $dpTx = $order->transactions->first(fn ($t) => $t->category === \App\Enums\TransactionCategory::DP_SERVICE);
        $finalTx = $order->transactions->first(fn ($t) => $t->category === \App\Enums\TransactionCategory::FINAL_SERVICE);
        $refundTx = $order->transactions->first(fn ($t) => $t->category === \App\Enums\TransactionCategory::REFUND);
        $checkingTx = $order->transactions->first(fn ($t) => $t->category === \App\Enums\TransactionCategory::CHECKING_FEE);

        $formatMethod = function (?string $method): ?string {
            return match ($method) {
                'cash' => 'Tunai',
                'transfer' => 'Transfer Bank',
                'qris' => 'QRIS',
                default => $method ? strtoupper($method) : null,
            };
        };

        $dp = (float) ($order->down_payment ?? 0);
        $estimatedCost = (float) ($order->estimated_cost ?? 0);
        $finalCostRaw = $order->final_cost !== null ? (float) $order->final_cost : null;

        // Hitung rincian biaya sesuai status servis
        if ($isTaken) {
            $totalBill = $finalCostRaw !== null ? $finalCostRaw : ($isWarrantyClaim ? 0 : $estimatedCost);
            $pelunasan = $finalTx ? (float) $finalTx->amount : max(0, $totalBill - $dp);
            $paymentMethodLabel = $formatMethod($finalTx?->payment_method ?? $dpTx?->payment_method);
        } elseif ($isCancelledOrReturned) {
            $checkingFee = $finalCostRaw ?? 0.0;
            $refundAmount = $refundTx ? (float) $refundTx->amount : 0.0;
            $paidCheckingFee = $checkingTx ? (float) $checkingTx->amount : 0.0;
            $remainingCheckingFee = max(0, $checkingFee - $dp);
            $paymentMethodLabel = $formatMethod($refundTx?->payment_method ?? $checkingTx?->payment_method ?? $dpTx?->payment_method);
        } else {
            $hasFinal = $finalCostRaw !== null && $finalCostRaw > 0;
            $cost = $hasFinal ? $finalCostRaw : $estimatedCost;
            $remaining = max(0, $cost - $dp);
            $paymentMethodLabel = $formatMethod($dpTx?->payment_method);
        }

        $picName = $isHandedOver
            ? ($order->handedOverBy?->name ?? $order->createdBy?->name ?? 'Kasir')
            : ($order->createdBy?->name ?? 'Kasir');
        $picRole = $isHandedOver ? 'Diserahkan Oleh,' : 'Penerima / Kasir,';

        $customerName = $order->customer?->name ?? 'Pelanggan';
        $customerPhone = $order->customer?->phone ?? '-';
        $deviceLabel = trim(($order->device?->brand ?? '') . ' ' . ($order->device?->model ?? ''));
        $deviceType = $order->device?->device_type ?? null;
        $fullDevice = $deviceLabel !== '' ? ($deviceType ? "{$deviceLabel} ({$deviceType})" : $deviceLabel) : ($deviceType ?: '-');

        $equipments = is_array($order->equipments) ? array_filter($order->equipments) : [];
        $spareParts = $order->spareParts ?? collect();
        $sparePartsTotal = $spareParts->sum(fn ($sp) => (float) ($sp->pivot->price ?? 0) * (int) ($sp->pivot->quantity ?? 1));

        $createdAtFormatted = $order->created_at
            ? \Carbon\Carbon::parse($order->created_at)->locale('id')->translatedFormat('d M Y, H:i')
            : '-';
        $handedOverAtFormatted = $order->updated_at
            ? \Carbon\Carbon::parse($order->updated_at)->locale('id')->translatedFormat('d M Y, H:i')
            : '-';

        $warranty = $order->warranty;
        $warrantyStatus = $warranty?->status?->value ?? null;
        $warrantyEndFormatted = $warranty?->end_date
            ? \Carbon\Carbon::parse($warranty->end_date)->locale('id')->translatedFormat('d M Y')
            : '-';
    @endphp
    <title>{{ $receiptTitle }} - {{ $order->order_number }}</title>
    <style>
        @page {
            margin: 8pt 10pt;
        }
        body {
            font-family: 'Helvetica', 'Arial', sans-serif;
            font-size: 9.5px;
            color: #000;
            line-height: 1.35;
            margin: 0;
            padding: 0;
        }
        .ticket {
            width: 100%;
            margin: 0 auto;
        }
        .text-center { text-align: center; }
        .text-right { text-align: right; }
        .text-left { text-align: left; }
        .bold { font-weight: bold; }
        .uppercase { text-transform: uppercase; }
        .nowrap { white-space: nowrap; }
        .muted { color: #333; }

        .border-top { border-top: 1px dashed #000; }
        .border-bottom { border-bottom: 1px dashed #000; }
        .p-y { padding: 6px 0; }

        .header h2 {
            font-size: 13px;
            font-weight: bold;
            margin: 0 0 2px 0;
            letter-spacing: 0.6px;
        }
        .header p {
            margin: 1.5px 0;
            font-size: 8.5px;
        }
        .receipt-type {
            display: inline-block;
            margin-top: 4px;
            padding: 2px 6px;
            border: 1px solid #000;
            font-size: 8.5px;
            font-weight: bold;
            letter-spacing: 0.4px;
        }

        table { width: 100%; border-collapse: collapse; }
        td { vertical-align: top; padding: 2px 0; font-size: 9.5px; }

        .w-32 { width: 32%; }
        .w-5 { width: 5%; }
        .w-63 { width: 63%; }

        .section-title {
            font-size: 9px;
            font-weight: bold;
            text-transform: uppercase;
            margin-bottom: 3px;
            letter-spacing: 0.3px;
        }

        .part-row td {
            padding: 2px 0;
            font-size: 9px;
        }

        .cost-table td { padding: 2.5px 0; font-size: 9.5px; }
        .total-row td {
            font-weight: bold;
            font-size: 10.5px;
            border-top: 1px solid #000;
            padding-top: 5px;
        }

        .status-stamp {
            margin-top: 5px;
            padding: 3px 6px;
            border: 1.5px solid #000;
            text-align: center;
            font-weight: bold;
            font-size: 10px;
            letter-spacing: 0.5px;
        }

        .notes-box {
            border: 1px solid #000;
            padding: 5px 6px;
            margin-top: 6px;
            font-size: 9px;
            border-radius: 3px;
            background-color: #f9f9f9;
        }

        .signature-block {
            margin-top: 12px;
            text-align: center;
        }
        .signature-block td {
            width: 50%;
            font-size: 9px;
            padding-bottom: 4px;
        }

        .footer {
            font-size: 8px;
            text-align: center;
            margin-top: 10px;
            line-height: 1.3;
        }
        .footer p {
            margin: 2px 0;
        }
    </style>
</head>
<body>

<div class="ticket">
    <!-- HEADER TOKO (DINAMIS DARI STORE SETTINGS) -->
    <div class="header text-center border-bottom p-y">
        @if($storeLogoData)
            <div style="margin-bottom: 4px;">
                <img src="{{ $storeLogoData }}" alt="{{ $storeName }}" style="max-height: 36px; width: auto;">
            </div>
        @endif
        <h2 class="uppercase">{{ $storeName }}</h2>
        <p>{{ $storeAddress }}</p>
        @if($storePhone)
            <p>WhatsApp: {{ $storePhone }}</p>
        @endif
        <div class="receipt-type">{{ $receiptTitle }}</div>
    </div>

    <!-- INFORMASI NOTA -->
    <div class="border-bottom p-y">
        <table>
            <tr>
                <td class="w-32 bold">NO. NOTA</td>
                <td class="w-5">:</td>
                <td class="w-63 bold">{{ $order->order_number }}</td>
            </tr>
            <tr>
                <td>Tgl Masuk</td>
                <td>:</td>
                <td>{{ $createdAtFormatted }}</td>
            </tr>
            @if($isHandedOver)
            <tr>
                <td>{{ $isTaken ? 'Tgl Diambil' : 'Tgl Kembali' }}</td>
                <td>:</td>
                <td>{{ $handedOverAtFormatted }}</td>
            </tr>
            @endif
        </table>
    </div>

    <!-- INFORMASI PELANGGAN & UNIT -->
    <div class="border-bottom p-y">
        <table>
            <tr>
                <td class="w-32">Pelanggan</td>
                <td class="w-5">:</td>
                <td class="w-63 bold">{{ $customerName }}</td>
            </tr>
            <tr>
                <td>No. WA</td>
                <td>:</td>
                <td>{{ $customerPhone }}</td>
            </tr>
            <tr>
                <td>Unit</td>
                <td>:</td>
                <td class="bold">{{ $fullDevice }}</td>
            </tr>
            <tr>
                <td>Keluhan</td>
                <td>:</td>
                <td>{{ $order->complaint }}</td>
            </tr>
            @if(count($equipments) > 0)
            <tr>
                <td>Kelengkapan</td>
                <td>:</td>
                <td>{{ implode(', ', $equipments) }}</td>
            </tr>
            @endif
        </table>
    </div>

    <!-- STATUS SAAT INI -->
    <div class="text-center border-bottom p-y">
        <span style="font-size: 8.5px;">Status Unit Saat Ini:</span><br>
        <span class="bold uppercase" style="font-size: 11px;">*** {{ $order->status->label() }} ***</span>
    </div>

    <!-- RINCIAN SPAREPART TERPASANG (JIKA ADA) -->
    @if($spareParts->count() > 0)
    <div class="border-bottom p-y">
        <div class="section-title">Sparepart Terpasang</div>
        <table>
            @foreach($spareParts as $sp)
                @php
                    $qty = (int) ($sp->pivot->quantity ?? 1);
                    $price = (float) ($sp->pivot->price ?? 0);
                    $subtotal = $qty * $price;
                @endphp
                <tr class="part-row">
                    <td style="width: 65%; padding-right: 4px;">
                        <div class="bold">{{ $sp->name }}</div>
                        <div class="muted">{{ $qty }} x Rp {{ number_format($price, 0, ',', '.') }}</div>
                    </td>
                    <td class="text-right nowrap" style="width: 35%;">
                        Rp {{ number_format($subtotal, 0, ',', '.') }}
                    </td>
                </tr>
            @endforeach
            @if($spareParts->count() > 1)
                <tr>
                    <td class="bold" style="padding-top: 3px; border-top: 1px dotted #666;">Subtotal Part</td>
                    <td class="text-right bold nowrap" style="padding-top: 3px; border-top: 1px dotted #666;">
                        Rp {{ number_format($sparePartsTotal, 0, ',', '.') }}
                    </td>
                </tr>
            @endif
        </table>
    </div>
    @endif

    <!-- RINCIAN BIAYA & PEMBAYARAN -->
    <div class="border-bottom p-y">
        <table class="cost-table">
            @if($isTaken)
                {{-- KONDISI 1: SUDAH DIAMBIL & LUNAS --}}
                <tr>
                    <td style="width: 58%;">Total Biaya Servis</td>
                    <td style="width: 4%;">:</td>
                    <td class="text-right nowrap" style="width: 38%;">
                        @if($isWarrantyClaim && $totalBill <= 0)
                            Rp 0 (Garansi)
                        @else
                            Rp {{ number_format($totalBill, 0, ',', '.') }}
                        @endif
                    </td>
                </tr>
                @if($dp > 0)
                <tr>
                    <td>Uang Muka (DP)</td>
                    <td>:</td>
                    <td class="text-right nowrap">Rp {{ number_format($dp, 0, ',', '.') }}</td>
                </tr>
                @endif
                @if($pelunasan > 0)
                <tr>
                    <td>Pelunasan</td>
                    <td>:</td>
                    <td class="text-right nowrap">Rp {{ number_format($pelunasan, 0, ',', '.') }}</td>
                </tr>
                @endif
                @if($paymentMethodLabel)
                <tr>
                    <td>Metode Bayar</td>
                    <td>:</td>
                    <td class="text-right nowrap">{{ $paymentMethodLabel }}</td>
                </tr>
                @endif
                <tr class="total-row">
                    <td>SISA TAGIHAN</td>
                    <td>:</td>
                    <td class="text-right nowrap">Rp 0</td>
                </tr>
            @elseif($isCancelledOrReturned)
                {{-- KONDISI 2: DIBATALKAN / DIKEMBALIKAN --}}
                <tr>
                    <td style="width: 58%;">Biaya Pengecekan</td>
                    <td style="width: 4%;">:</td>
                    <td class="text-right nowrap" style="width: 38%;">
                        {{ $checkingFee > 0 ? 'Rp ' . number_format($checkingFee, 0, ',', '.') : 'Rp 0 (Gratis)' }}
                    </td>
                </tr>
                @if($dp > 0)
                <tr>
                    <td>DP Awal Diterima</td>
                    <td>:</td>
                    <td class="text-right nowrap">Rp {{ number_format($dp, 0, ',', '.') }}</td>
                </tr>
                @endif
                @if($refundAmount > 0)
                <tr>
                    <td>Refund DP Pelanggan</td>
                    <td>:</td>
                    <td class="text-right nowrap">Rp {{ number_format($refundAmount, 0, ',', '.') }}</td>
                </tr>
                @endif
                @if($paidCheckingFee > 0)
                <tr>
                    <td>Bayar Biaya Cek</td>
                    <td>:</td>
                    <td class="text-right nowrap">Rp {{ number_format($paidCheckingFee, 0, ',', '.') }}</td>
                </tr>
                @endif
                @if($paymentMethodLabel && ($refundAmount > 0 || $paidCheckingFee > 0 || $dp > 0))
                <tr>
                    <td>Metode Kas</td>
                    <td>:</td>
                    <td class="text-right nowrap">{{ $paymentMethodLabel }}</td>
                </tr>
                @endif
                <tr class="total-row">
                    @if($isCancelled && $remainingCheckingFee > 0 && $paidCheckingFee <= 0)
                        <td>SISA BIAYA CEK</td>
                        <td>:</td>
                        <td class="text-right nowrap">Rp {{ number_format($remainingCheckingFee, 0, ',', '.') }}</td>
                    @else
                        <td>SISA TAGIHAN</td>
                        <td>:</td>
                        <td class="text-right nowrap">Rp 0</td>
                    @endif
                </tr>
            @else
                {{-- KONDISI 3: SERVIS MASIH AKTIF / PROSES --}}
                @if($isWarrantyClaim && $cost <= 0)
                    <tr>
                        <td style="width: 58%;">Biaya Servis</td>
                        <td style="width: 4%;">:</td>
                        <td class="text-right nowrap" style="width: 38%;">Rp 0 (Garansi)</td>
                    </tr>
                    <tr class="total-row">
                        <td>SISA TAGIHAN</td>
                        <td>:</td>
                        <td class="text-right nowrap">Rp 0</td>
                    </tr>
                @elseif($cost <= 0 && $dp <= 0)
                    <tr>
                        <td style="width: 52%;">Estimasi Biaya</td>
                        <td style="width: 4%;">:</td>
                        <td class="text-right nowrap" style="width: 44%;">Menunggu Cek</td>
                    </tr>
                    <tr>
                        <td>Telah Dibayar (DP)</td>
                        <td>:</td>
                        <td class="text-right nowrap">Rp 0</td>
                    </tr>
                    <tr class="total-row">
                        <td>SISA TAGIHAN</td>
                        <td>:</td>
                        <td class="text-right nowrap">Menunggu Cek</td>
                    </tr>
                @else
                    <tr>
                        <td style="width: 58%;">{{ $hasFinal ? 'Biaya Akhir (Final)' : 'Estimasi Biaya' }}</td>
                        <td style="width: 4%;">:</td>
                        <td class="text-right nowrap" style="width: 38%;">Rp {{ number_format($cost, 0, ',', '.') }}</td>
                    </tr>
                    <tr>
                        <td>Telah Dibayar (DP)</td>
                        <td>:</td>
                        <td class="text-right nowrap">Rp {{ number_format($dp, 0, ',', '.') }}</td>
                    </tr>
                    @if($dp > 0 && $paymentMethodLabel)
                    <tr>
                        <td>Metode Bayar DP</td>
                        <td>:</td>
                        <td class="text-right nowrap">{{ $paymentMethodLabel }}</td>
                    </tr>
                    @endif
                    <tr class="total-row">
                        <td>SISA TAGIHAN</td>
                        <td>:</td>
                        <td class="text-right nowrap">Rp {{ number_format($remaining, 0, ',', '.') }}</td>
                    </tr>
                @endif
            @endif
        </table>

        @if($isTaken)
            <div class="status-stamp">
                STATUS PEMBAYARAN: LUNAS
            </div>
        @elseif($isReturned)
            <div class="status-stamp">
                {{ $refundAmount > 0 ? 'UNIT DIKEMBALIKAN (REFUND DP)' : 'UNIT DIKEMBALIKAN (BATAL)' }}
            </div>
        @endif
    </div>

    <!-- CATATAN TEKNISI -->
    @if($order->technician_notes)
    <div class="notes-box">
        <div class="bold" style="margin-bottom: 2px;">Catatan Teknisi:</div>
        {{ $order->technician_notes }}
    </div>
    @endif

    <!-- INFORMASI GARANSI -->
    @if($isTaken && $warranty)
        @if($warrantyStatus === 'void')
        <div class="notes-box text-center" style="border: 1px dashed #000;">
            <div class="bold uppercase">*** GARANSI HANGUS (VOID) ***</div>
            <div style="margin-top: 2px;">Kode: <span class="bold">{{ $warranty->warranty_code }}</span></div>
        </div>
        @else
        <div class="notes-box text-center" style="border: 1px dashed #000;">
            <div class="bold uppercase">*** BUKTI GARANSI ***</div>
            <div style="margin: 2px 0;">Kode: <span class="bold">{{ $warranty->warranty_code }}</span></div>
            <div>Berlaku s/d: <span class="bold">{{ $warrantyEndFormatted }}</span></div>
        </div>
        @endif
    @endif

    <!-- BLOK TANDA TANGAN (SERAH TERIMA) -->
    <table class="signature-block">
        <tr>
            <td>
                Pelanggan,
                <br><br><br>
                ( {{ $customerName }} )
            </td>
            <td>
                {{ $picRole }}
                <br><br><br>
                ( {{ $picName }} )
            </td>
        </tr>
    </table>

    <!-- FOOTER SYARAT & KETENTUAN -->
    <div class="footer">
        <div class="border-bottom" style="margin-bottom: 6px;"></div>
        <p class="bold" style="font-size: 9.5px;">TERIMA KASIH</p>
        <p>1. Harap bawa nota digital/fisik ini saat pengambilan barang.</p>
        <p>2. Barang yang tidak diambil dalam 3 bulan sejak selesai di luar tanggung jawab kami.</p>
        <p>3. Garansi berlaku sesuai ketentuan dengan menyertakan nota &amp; kode garansi.</p>
        <p style="margin-top: 6px;">-- Digenerate oleh Sistem --</p>
    </div>
</div>

</body>
</html>
