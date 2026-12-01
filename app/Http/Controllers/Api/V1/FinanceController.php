<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\V1\TransactionResource;
use App\Models\Transaction;
use App\Traits\ApiResponse;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class FinanceController extends Controller
{
    use ApiResponse;

    /**
     * Daftar transaksi buku kas harian beserta ringkasan hari ini.
     */
    public function cashflow(Request $request): JsonResponse
    {
        $perPage = min(max((int) $request->query('per_page', 15), 1), 100);
        $query = Transaction::with(['user:id,name'])->latest('transaction_date');

        if ($search = $request->query('search')) {
            $query->where('notes', 'like', "%{$search}%");
        }

        if (($type = $request->query('type')) && $type !== 'all') {
            $query->where('type', $type);
        }

        if (($category = $request->query('category')) && $category !== 'all') {
            $query->where('category', $category);
        }

        if ($date = $request->query('date')) {
            $query->whereDate('transaction_date', Carbon::parse($date));
        }

        $transactions = $query->paginate($perPage);
        $today = Carbon::today();

        $incomeToday = (float) Transaction::incomes()->whereDate('transaction_date', $today)->sum('amount');
        $expenseToday = (float) Transaction::expenses()->whereDate('transaction_date', $today)->sum('amount');

        return $this->paginatedResponse(
            TransactionResource::collection($transactions),
            'Data buku kas berhasil dimuat.',
            [
                'summary' => [
                    'income_today' => $incomeToday,
                    'expense_today' => $expenseToday,
                    'net_today' => $incomeToday - $expenseToday,
                ],
            ]
        );
    }

    /**
     * Laporan Laba Rugi bulanan per tahun (Khusus Administrator).
     */
    public function profitLoss(Request $request): JsonResponse
    {
        $year = (int) $request->query('year', Carbon::now()->year);

        $reports = Transaction::select(
            DB::raw('MONTH(transaction_date) as month'),
            DB::raw("SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as income"),
            DB::raw("SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as expense")
        )
            ->whereYear('transaction_date', $year)
            ->groupBy(DB::raw('MONTH(transaction_date)'))
            ->orderBy('month', 'asc')
            ->get()
            ->map(function ($item) {
                $income = (float) $item->income;
                $expense = (float) $item->expense;

                return [
                    'month' => Carbon::create()->month((int) $item->month)->translatedFormat('F'),
                    'month_number' => (int) $item->month,
                    'income' => $income,
                    'expense' => $expense,
                    'profit' => $income - $expense,
                ];
            })
            ->values();

        return $this->successResponse([
            'year' => $year,
            'total_income' => (float) $reports->sum('income'),
            'total_expense' => (float) $reports->sum('expense'),
            'total_profit' => (float) $reports->sum('profit'),
            'months' => $reports,
        ], "Laporan laba rugi tahun {$year} berhasil dimuat.");
    }
}

