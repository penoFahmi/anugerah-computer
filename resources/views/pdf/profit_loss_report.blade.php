<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Laporan Laba Rugi {{ $year }} - {{ $store?->store_name ?? 'Anugerah Computer' }}</title>
    <style>
        @page { margin: 24px 28px; }
        body { font-family: 'Helvetica', 'Arial', sans-serif; font-size: 10.5px; color: #1e293b; line-height: 1.45; }
        .header { border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 14px; }
        .header h1 { margin: 0; font-size: 16px; color: #0f172a; text-transform: uppercase; letter-spacing: 0.5px; }
        .header p { margin: 2px 0; font-size: 10px; color: #475569; }
        .meta { width: 100%; margin-bottom: 14px; }
        .meta td { font-size: 10px; }
        .summary-grid { width: 100%; border-collapse: separate; border-spacing: 8px 0; margin: 0 -8px 16px -8px; }
        .summary-card { border: 1px solid #cbd5e1; border-radius: 6px; padding: 9px 10px; background: #f8fafc; width: 25%; }
        .summary-label { font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: bold; }
        .summary-val { font-size: 13.5px; font-weight: bold; margin-top: 4px; }
        .text-green { color: #059669; }
        .text-red { color: #dc2626; }
        .text-indigo { color: #4338ca; }
        .text-right { text-align: right; }
        h3 { font-size: 11.5px; margin: 14px 0 6px 0; color: #0f172a; text-transform: uppercase; border-left: 3px solid #0f766e; padding-left: 8px; }
        table.data { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
        table.data th { background: #0f172a; color: #ffffff; text-align: left; padding: 7px 8px; font-size: 9.5px; text-transform: uppercase; }
        table.data td { border-bottom: 1px solid #e2e8f0; padding: 6px 8px; font-size: 10px; }
        table.data tr.total-row td { background: #f1f5f9; font-weight: bold; border-top: 2px solid #0f172a; border-bottom: 2px solid #0f172a; }
        .two-col { width: 100%; border-collapse: separate; border-spacing: 12px 0; margin: 0 -12px; }
        .two-col td { width: 50%; vertical-align: top; }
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
                    <h1>{{ $store?->store_name ?? 'Anugerah Computer' }} — Laporan Laba Rugi ({{ $year }})</h1>
                    <p>{{ $store?->address ?? 'Pontianak, Kalimantan Barat' }} @if($store?->phone) &bull; {{ $store->phone }} @endif</p>
                </td>
            </tr>
        </table>
    </div>

    <table class="meta">
        <tr>
            <td><strong>Tahun Buku:</strong> {{ $year }}</td>
            <td class="text-right"><strong>Dicetak:</strong> {{ $printedAt }} oleh {{ $printedBy }}</td>
        </tr>
    </table>

    <table class="summary-grid">
        <tr>
            <td class="summary-card">
                <div class="summary-label">Total Omset / Pemasukan</div>
                <div class="summary-val text-green">Rp {{ number_format($summary['total_income'], 0, ',', '.') }}</div>
            </td>
            <td class="summary-card">
                <div class="summary-label">Total Beban / Pengeluaran</div>
                <div class="summary-val text-red">Rp {{ number_format($summary['total_expense'], 0, ',', '.') }}</div>
            </td>
            <td class="summary-card">
                <div class="summary-label">Laba / Rugi Bersih</div>
                <div class="summary-val {{ $summary['total_profit'] >= 0 ? 'text-indigo' : 'text-red' }}">Rp {{ number_format($summary['total_profit'], 0, ',', '.') }}</div>
            </td>
            <td class="summary-card">
                <div class="summary-label">Profit Margin</div>
                <div class="summary-val">{{ $summary['profit_margin'] }}%</div>
            </td>
        </tr>
    </table>

    <h3>Rincian Per Kategori</h3>
    <table class="two-col">
        <tr>
            <td>
                <table class="data">
                    <thead>
                        <tr>
                            <th>Sumber Pendapatan</th>
                            <th class="text-right">Nominal</th>
                        </tr>
                    </thead>
                    <tbody>
                        @forelse($category_breakdown['incomes'] as $item)
                            <tr>
                                <td>{{ $item['label'] }} ({{ $item['count'] }}x)</td>
                                <td class="text-right text-green" style="font-weight: bold;">Rp {{ number_format($item['total'], 0, ',', '.') }}</td>
                            </tr>
                        @empty
                            <tr><td colspan="2" style="color: #64748b;">Belum ada pemasukan.</td></tr>
                        @endforelse
                    </tbody>
                </table>
            </td>
            <td>
                <table class="data">
                    <thead>
                        <tr>
                            <th>Rincian Pengeluaran</th>
                            <th class="text-right">Nominal</th>
                        </tr>
                    </thead>
                    <tbody>
                        @forelse($category_breakdown['expenses'] as $item)
                            <tr>
                                <td>{{ $item['label'] }} ({{ $item['count'] }}x)</td>
                                <td class="text-right text-red" style="font-weight: bold;">Rp {{ number_format($item['total'], 0, ',', '.') }}</td>
                            </tr>
                        @empty
                            <tr><td colspan="2" style="color: #64748b;">Belum ada pengeluaran.</td></tr>
                        @endforelse
                    </tbody>
                </table>
            </td>
        </tr>
    </table>

    <h3>Rekapitulasi Bulanan Tahun {{ $year }}</h3>
    <table class="data">
        <thead>
            <tr>
                <th>Bulan</th>
                <th class="text-right">Pemasukan (Omset)</th>
                <th class="text-right">Pengeluaran (Beban)</th>
                <th class="text-right">Laba / Rugi Bersih</th>
            </tr>
        </thead>
        <tbody>
            @foreach($reports as $row)
                <tr>
                    <td style="font-weight: bold;">{{ $row['month'] }}</td>
                    <td class="text-right text-green">Rp {{ number_format($row['income'], 0, ',', '.') }}</td>
                    <td class="text-right text-red">Rp {{ number_format($row['expense'], 0, ',', '.') }}</td>
                    <td class="text-right {{ $row['profit'] >= 0 ? 'text-indigo' : 'text-red' }}" style="font-weight: bold;">
                        Rp {{ number_format($row['profit'], 0, ',', '.') }}
                    </td>
                </tr>
            @endforeach
            <tr class="total-row">
                <td>TOTAL TAHUN {{ $year }}</td>
                <td class="text-right text-green">Rp {{ number_format($summary['total_income'], 0, ',', '.') }}</td>
                <td class="text-right text-red">Rp {{ number_format($summary['total_expense'], 0, ',', '.') }}</td>
                <td class="text-right {{ $summary['total_profit'] >= 0 ? 'text-indigo' : 'text-red' }}">
                    Rp {{ number_format($summary['total_profit'], 0, ',', '.') }}
                </td>
            </tr>
        </tbody>
    </table>

    <div class="footer">
        Dokumen resmi Laporan Laba Rugi {{ $store?->store_name ?? 'Anugerah Computer' }} — dicetak otomatis dari sistem.
    </div>
</body>
</html>

