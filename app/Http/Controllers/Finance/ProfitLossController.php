<?php

namespace App\Http\Controllers\Finance;

use App\Enums\TransactionCategory;
use App\Http\Controllers\Controller;
use App\Models\StoreSetting;
use App\Models\Transaction;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ProfitLossController extends Controller
{
    /**
     * Tampilkan Laporan Laba Rugi Tahunan lengkap dengan pemilih tahun, grafik 12 bulan, dan breakdown kategori.
     */
    public function index(Request $request): Response
    {
        $year = (int) $request->input('year', Carbon::now()->year);
        $data = $this->buildReportData($year);

        return Inertia::render('finance/profit-loss/report', $data);
    }

    /**
     * Export Laporan Laba Rugi Tahunan ke CSV (Excel-ready UTF-8 BOM).
     */
    public function export(Request $request): StreamedResponse
    {
        $year = (int) $request->input('year', Carbon::now()->year);
        $data = $this->buildReportData($year);

        $filename = "Laporan_Laba_Rugi_{$year}.csv";

        return response()->streamDownload(function () use ($data, $year) {
            $handle = fopen('php://output', 'w');
            fwrite($handle, "\xEF\xBB\xBF");

            fputcsv($handle, ["LAPORAN LABA RUGI TAHUN {$year} - ANUGERAH COMPUTER"]);
            fputcsv($handle, []);
            fputcsv($handle, ['Bulan', 'Pemasukan (Rp)', 'Pengeluaran (Rp)', 'Laba / Rugi Bersih (Rp)']);

            foreach ($data['reports'] as $row) {
                fputcsv($handle, [
                    $row['month'],
                    $row['income'],
                    $row['expense'],
                    $row['profit'],
                ]);
            }

            fputcsv($handle, [
                'TOTAL TAHUNAN',
                $data['summary']['total_income'],
                $data['summary']['total_expense'],
                $data['summary']['total_profit'],
            ]);

            fputcsv($handle, []);
            fputcsv($handle, ['RINCIAN PER KATEGORI', 'Tipe', 'Total (Rp)']);
            foreach ($data['category_breakdown']['incomes'] as $item) {
                fputcsv($handle, [$item['label'], 'Pemasukan', $item['total']]);
            }
            foreach ($data['category_breakdown']['expenses'] as $item) {
                fputcsv($handle, [$item['label'], 'Pengeluaran', $item['total']]);
            }

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * Cetak PDF Laporan Laba Rugi Tahunan (A4).
     */
    public function exportPdf(Request $request): HttpResponse
    {
        $year = (int) $request->input('year', Carbon::now()->year);
        $data = $this->buildReportData($year);
        $store = StoreSetting::first();

        $pdf = Pdf::loadView('pdf.profit_loss_report', array_merge($data, [
            'store' => $store,
            'printedAt' => now()->translatedFormat('d M Y, H:i'),
            'printedBy' => $request->user()?->name ?? 'Administrator',
        ]))->setPaper('a4', 'portrait');

        return $pdf->stream("Laporan_Laba_Rugi_{$year}.pdf");
    }

    /**
     * Susun data 12 bulan lengkap, breakdown per kategori, summary, dan daftar tahun tersedia.
     */
    protected function buildReportData(int $year): array
    {
        // 1. Agregasi per bulan (1..12)
        $monthlyRaw = Transaction::select(
            DB::raw('MONTH(transaction_date) as month'),
            DB::raw("SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as income"),
            DB::raw("SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as expense")
        )
            ->whereYear('transaction_date', $year)
            ->groupBy(DB::raw('MONTH(transaction_date)'))
            ->get()
            ->keyBy('month');

        $reports = [];
        for ($m = 1; $m <= 12; $m++) {
            $row = $monthlyRaw->get($m);
            $income = (float) ($row->income ?? 0);
            $expense = (float) ($row->expense ?? 0);

            $reports[] = [
                'month' => Carbon::create($year, $m, 1)->translatedFormat('F'),
                'short_month' => Carbon::create($year, $m, 1)->translatedFormat('M'),
                'month_number' => $m,
                'income' => $income,
                'expense' => $expense,
                'profit' => $income - $expense,
            ];
        }

        // 2. Breakdown per Kategori
        $categoryRaw = Transaction::select(
            'type',
            'category',
            DB::raw('SUM(amount) as total'),
            DB::raw('COUNT(*) as count')
        )
            ->whereYear('transaction_date', $year)
            ->groupBy('type', 'category')
            ->orderByDesc('total')
            ->get();

        $incomesByCategory = [];
        $expensesByCategory = [];

        foreach ($categoryRaw as $item) {
            $catValue = $item->category instanceof TransactionCategory ? $item->category->value : (string) $item->category;
            $catEnum = TransactionCategory::tryFrom($catValue);
            $entry = [
                'category' => $catValue,
                'label' => $catEnum ? $catEnum->label() : ucwords(str_replace('_', ' ', $catValue)),
                'total' => (float) $item->total,
                'count' => (int) $item->count,
            ];

            $typeVal = is_object($item->type) ? $item->type->value : (string) $item->type;
            if ($typeVal === 'income') {
                $incomesByCategory[] = $entry;
            } else {
                $expensesByCategory[] = $entry;
            }
        }

        // 3. Summary & Profit Margin
        $totalIncome = array_sum(array_column($reports, 'income'));
        $totalExpense = array_sum(array_column($reports, 'expense'));
        $totalProfit = $totalIncome - $totalExpense;
        $profitMargin = $totalIncome > 0 ? round(($totalProfit / $totalIncome) * 100, 1) : 0.0;

        // 4. Daftar tahun yang tersedia (minimal 3 tahun terakhir + tahun data)
        $dbYears = Transaction::selectRaw('DISTINCT YEAR(transaction_date) as y')
            ->pluck('y')
            ->filter()
            ->map(fn ($y) => (int) $y)
            ->all();

        $currentYear = (int) Carbon::now()->year;
        $availableYears = array_values(array_unique(array_merge(
            [$currentYear, $currentYear - 1, $currentYear - 2, $year],
            $dbYears
        )));
        rsort($availableYears);

        return [
            'reports' => $reports,
            'year' => $year,
            'available_years' => $availableYears,
            'summary' => [
                'total_income' => $totalIncome,
                'total_expense' => $totalExpense,
                'total_profit' => $totalProfit,
                'profit_margin' => $profitMargin,
            ],
            'category_breakdown' => [
                'incomes' => $incomesByCategory,
                'expenses' => $expensesByCategory,
            ],
        ];
    }
}
