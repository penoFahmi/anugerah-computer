<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Laporan Buku Kas - {{ $store?->store_name ?? 'Anugerah Computer' }}</title>
    <style>
        @page { margin: 24px 28px; }
        body { font-family: 'Helvetica', 'Arial', sans-serif; font-size: 10.5px; color: #1e293b; line-height: 1.45; }
        .header { border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 14px; }
        .header h1 { margin: 0; font-size: 16px; color: #0f172a; text-transform: uppercase; letter-spacing: 0.5px; }
        .header p { margin: 2px 0; font-size: 10px; color: #475569; }
        .meta { width: 100%; margin-bottom: 14px; }
        .meta td { font-size: 10px; padding: 2px 0; }
        .summary-grid { width: 100%; border-collapse: separate; border-spacing: 8px 0; margin: 0 -8px 16px -8px; }
        .summary-card { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; background: #f8fafc; width: 25%; vertical-align: top; }
        .summary-label { font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: bold; }
        .summary-val { font-size: 13px; font-weight: bold; margin-top: 4px; }
        .summary-sub { font-size: 8.5px; color: #64748b; margin-top: 2px; }
        .text-green { color: #059669; }
        .text-red { color: #dc2626; }
        .text-indigo { color: #4338ca; }
        table.data { width: 100%; border-collapse: collapse; margin-top: 6px; }
        table.data th { background: #0f172a; color: #ffffff; text-align: left; padding: 7px 8px; font-size: 9.5px; text-transform: uppercase; }
        table.data td { border-bottom: 1px solid #e2e8f0; padding: 6px 8px; font-size: 10px; vertical-align: top; }
        table.data tr:nth-child(even) td { background: #f8fafc; }
        .text-right { text-align: right; }
        .badge { display: inline-block; padding: 2px 6px; border-radius: 4px; font-size: 8.5px; font-weight: bold; }
        .badge-in { background: #dcfce7; color: #166534; }
        .badge-out { background: #fee2e2; color: #991b1b; }
        .footer { margin-top: 18px; font-size: 9px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 8px; }
    </style>
</head>
<body>
    @php($storeLogoData = $store?->logoBase64())
    <div class="header">
        <table style="width: 100%; border-collapse: collapse;">
            <tr>
                @if($storeLogoData)
                    <td style="width: 52px; vertical-align: middle; padding-right: 10px;">
                        <img src="{{ $storeLogoData }}" alt="{{ $store?->store_name }}" style="max-height: 40px; max-width: 48px; width: auto;">
                    </td>
                @endif
                <td style="vertical-align: middle;">
                    <h1>{{ $store?->store_name ?? 'Anugerah Computer' }} — Laporan Buku Kas</h1>
                    <p>{{ $store?->address ?? 'Pontianak, Kalimantan Barat' }} @if($store?->phone) &bull; {{ $store->phone }} @endif</p>
                </td>
            </tr>
        </table>
    </div>

    <table class="meta">
        <tr>
            <td><strong>Periode Filter:</strong> {{ $periodLabel }}</td>
            <td class="text-right"><strong>Dicetak:</strong> {{ $printedAt }} oleh {{ $printedBy }}</td>
        </tr>
    </table>

    <table class="summary-grid">
        <tr>
            <td class="summary-card">
                <div class="summary-label">Total Pemasukan</div>
                <div class="summary-val text-green">Rp {{ number_format($summary['total_income'], 0, ',', '.') }}</div>
            </td>
            <td class="summary-card">
                <div class="summary-label">Total Pengeluaran</div>
                <div class="summary-val text-red">Rp {{ number_format($summary['total_expense'], 0, ',', '.') }}</div>
            </td>
            <td class="summary-card">
                <div class="summary-label">Arus Kas Bersih</div>
                <div class="summary-val text-indigo">Rp {{ number_format($summary['net_cashflow'], 0, ',', '.') }}</div>
            </td>
            <td class="summary-card">
                <div class="summary-label">Laci Tunai vs Non-Tunai</div>
                <div class="summary-val">Rp {{ number_format($summary['cash_net'], 0, ',', '.') }}</div>
                <div class="summary-sub">Transfer/QRIS: Rp {{ number_format($summary['non_cash_net'], 0, ',', '.') }}</div>
            </td>
        </tr>
    </table>

    <table class="data">
        <thead>
            <tr>
                <th style="width: 15%;">Tanggal</th>
                <th style="width: 9%;">Tipe</th>
                <th style="width: 18%;">Kategori</th>
                <th style="width: 10%;">Metode</th>
                <th style="width: 24%;">Keterangan</th>
                <th style="width: 10%;">Petugas</th>
                <th style="width: 14%;" class="text-right">Nominal</th>
            </tr>
        </thead>
        <tbody>
            @forelse($transactions as $tx)
                @php $isIncome = $tx->type->value === 'income'; @endphp
                <tr>
                    <td>{{ $tx->transaction_date?->format('d/m/Y H:i') }}</td>
                    <td>
                        <span class="badge {{ $isIncome ? 'badge-in' : 'badge-out' }}">
                            {{ $isIncome ? 'Masuk' : 'Keluar' }}
                        </span>
                    </td>
                    <td>{{ $tx->category->label() }}</td>
                    <td>{{ strtoupper($tx->payment_method ?? 'cash') }}</td>
                    <td>{{ $tx->notes ?? '-' }}</td>
                    <td>{{ $tx->user?->name ?? 'Sistem' }}</td>
                    <td class="text-right {{ $isIncome ? 'text-green' : 'text-red' }}" style="font-weight: bold;">
                        {{ $isIncome ? '+' : '-' }}Rp {{ number_format($tx->amount, 0, ',', '.') }}
                    </td>
                </tr>
            @empty
                <tr>
                    <td colspan="7" style="text-align: center; padding: 18px; color: #64748b;">Tidak ada transaksi pada periode ini.</td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <div class="footer">
        Dokumen ini digenerate otomatis oleh Sistem Keuangan {{ $store?->store_name ?? 'Anugerah Computer' }}. Total {{ $transactions->count() }} baris transaksi ditampilkan.
    </div>
</body>
</html>

