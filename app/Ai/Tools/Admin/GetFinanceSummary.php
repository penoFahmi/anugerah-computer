<?php

namespace App\Ai\Tools\Admin;

use App\Enums\TransactionCategory;
use App\Enums\TransactionType;
use App\Models\Transaction;
use Carbon\Carbon;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Ai\Contracts\Tool;
use Laravel\Ai\Tools\Request;
use Stringable;

/**
 * Tool Read-Only khusus Administrator & Pegawai untuk membaca ringkasan Arus Kas / Omzet dari database.
 */
class GetFinanceSummary implements Tool
{
    public function description(): Stringable|string
    {
        return 'Mengambil data resmi Pemasukan (Servis vs POS), Pengeluaran (Belanja Stok, Trade-In, Operasional, Refund), Laba/Arus Kas Bersih, serta rincian Tunai vs Transfer/QRIS berdasarkan periode.';
    }

    public function handle(Request $request): Stringable|string
    {
        $period = (string) ($request['period'] ?? 'today');
        $today = Carbon::today();

        [$start, $end, $label] = match ($period) {
            'yesterday' => [$today->copy()->subDay()->startOfDay(), $today->copy()->subDay()->endOfDay(), 'Kemarin ('.$today->copy()->subDay()->translatedFormat('d M Y').')'],
            'week' => [$today->copy()->subDays(6)->startOfDay(), $today->copy()->endOfDay(), '7 Hari Terakhir'],
            'month' => [now()->copy()->startOfMonth(), now()->copy()->endOfMonth(), 'Bulan Ini ('.now()->translatedFormat('F Y').')'],
            'year' => [now()->copy()->startOfYear(), now()->copy()->endOfYear(), 'Tahun Ini ('.now()->format('Y').')'],
            default => [$today->copy()->startOfDay(), $today->copy()->endOfDay(), 'Hari Ini ('.$today->translatedFormat('d M Y').')'],
        };

        $txs = Transaction::whereBetween('transaction_date', [$start, $end])->get();

        $income = (float) $txs->where('type', TransactionType::INCOME)->sum('amount');
        $expense = (float) $txs->where('type', TransactionType::EXPENSE)->sum('amount');
        $net = $income - $expense;

        $serviceRev = (float) $txs->where('type', TransactionType::INCOME)
            ->filter(fn ($t) => in_array($t->category, [
                TransactionCategory::DP_SERVICE,
                TransactionCategory::FINAL_SERVICE,
                TransactionCategory::CHECKING_FEE,
            ], true))
            ->sum('amount');

        $posRev = (float) $txs->where('type', TransactionType::INCOME)
            ->where('category', TransactionCategory::POS_RETAIL)
            ->sum('amount');

        $refundOut = (float) $txs->where('type', TransactionType::EXPENSE)
            ->where('category', TransactionCategory::REFUND)
            ->sum('amount');

        $cashNet = (float) $txs->where('payment_method', 'cash')->where('type', TransactionType::INCOME)->sum('amount')
            - (float) $txs->where('payment_method', 'cash')->where('type', TransactionType::EXPENSE)->sum('amount');

        $nonCashNet = (float) $txs->whereIn('payment_method', ['transfer', 'qris'])->where('type', TransactionType::INCOME)->sum('amount')
            - (float) $txs->whereIn('payment_method', ['transfer', 'qris'])->where('type', TransactionType::EXPENSE)->sum('amount');

        $fmt = fn (float $n) => 'Rp '.number_format($n, 0, ',', '.');

        return "DATA KEUANGAN RESMI ({$label} — {$txs->count()} transaksi):\n"
            ."- Total Pemasukan: {$fmt($income)} (Servis: {$fmt($serviceRev)} | POS Retail: {$fmt($posRev)})\n"
            ."- Total Pengeluaran: {$fmt($expense)} (termasuk Refund: {$fmt($refundOut)})\n"
            ."- Arus Kas Bersih (Net): {$fmt($net)}\n"
            ."- Cek Laci Tunai (Cash Net): {$fmt($cashNet)} | Non-Tunai (Transfer/QRIS Net): {$fmt($nonCashNet)}";
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'period' => $schema->string()
                ->description('Periode laporan: "today", "yesterday", "week", "month", atau "year". Default "today".'),
        ];
    }
}

