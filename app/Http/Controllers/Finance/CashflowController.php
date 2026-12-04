<?php

namespace App\Http\Controllers\Finance;

use App\Enums\TransactionCategory;
use App\Enums\TransactionType;
use App\Http\Controllers\Controller;
use App\Models\StoreSetting;
use App\Models\Transaction;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CashflowController extends Controller
{
    /**
     * Tampilkan Buku Kas / Arus Kas Harian dengan filter lengkap & ringkasan saldo Tunai vs Non-Tunai.
     */
    public function index(Request $request): Response
    {
        $query = $this->buildFilteredQuery($request);

        // Hitung ringkasan dinamis mengikuti filter aktif
        $summary = $this->calculateSummary(clone $query);

        $transactions = $query
            ->with(['user:id,name', 'serviceOrder:id,order_number'])
            ->latest('transaction_date')
            ->latest('id')
            ->paginate($this->resolvePerPage($request))
            ->withQueryString()
            ->through(fn (Transaction $t) => [
                'id' => $t->id,
                'transaction_date' => $t->transaction_date?->toIso8601String(),
                'transaction_date_input' => $t->transaction_date?->format('Y-m-d\TH:i'),
                'type' => $t->type->value,
                'category' => $t->category->value,
                'category_label' => $t->category->label(),
                'amount' => (float) $t->amount,
                'payment_method' => $t->payment_method ?? 'cash',
                'notes' => $t->notes,
                'user_name' => $t->user?->name ?? 'Sistem',
                'service_order_number' => $t->serviceOrder?->order_number,
                'is_manual' => $this->isManualTransaction($t),
                'created_at' => $t->created_at?->toIso8601String(),
                'updated_at' => $t->updated_at?->toIso8601String(),
            ]);

        return Inertia::render('finance/cashflow/list', [
            'transactions' => $transactions,
            'summary' => $summary,
            'filters' => [
                'search' => $request->input('search', ''),
                'type' => $request->input('type', 'all'),
                'category' => $request->input('category', 'all'),
                'payment_method' => $request->input('payment_method', 'all'),
                'period' => $request->input('period', 'all'),
                'date_from' => $request->input('date_from', ''),
                'date_to' => $request->input('date_to', ''),
                'per_page' => $this->resolvePerPageParam($request),
            ],
        ]);
    }

    /**
     * Catat transaksi manual (Pengeluaran Operasional atau Pemasukan Lain).
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'type' => ['required', 'in:income,expense'],
            'amount' => ['required', 'numeric', 'min:1'],
            'payment_method' => ['required', 'in:cash,transfer,qris'],
            'transaction_date' => ['required', 'date'],
            'notes' => ['required', 'string', 'max:500'],
        ], [
            'amount.min' => 'Nominal harus lebih dari Rp 0.',
            'notes.required' => 'Keterangan transaksi wajib diisi (misal: Token listrik, Kertas thermal, dll).',
        ]);

        $category = $validated['type'] === 'income'
            ? TransactionCategory::OTHER_INCOME
            : TransactionCategory::OPERATIONAL;

        Transaction::create([
            'user_id' => $request->user()->id,
            'type' => TransactionType::from($validated['type']),
            'category' => $category,
            'amount' => $validated['amount'],
            'payment_method' => $validated['payment_method'],
            'notes' => trim($validated['notes']),
            'transaction_date' => Carbon::parse($validated['transaction_date']),
        ]);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => $validated['type'] === 'income'
                ? 'Pemasukan manual berhasil dicatat ke Buku Kas.'
                : 'Pengeluaran operasional berhasil dicatat ke Buku Kas.',
        ]);

        return back();
    }

    /**
     * Perbarui transaksi manual (Khusus Administrator).
     */
    public function update(Request $request, Transaction $transaction): RedirectResponse
    {
        if (! $this->isManualTransaction($transaction)) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'Transaksi otomatis (Servis/POS/Trade-In) tidak dapat diedit dari Buku Kas. Ubah melalui modul asalnya.',
            ]);

            return back();
        }

        $validated = $request->validate([
            'type' => ['required', 'in:income,expense'],
            'amount' => ['required', 'numeric', 'min:1'],
            'payment_method' => ['required', 'in:cash,transfer,qris'],
            'transaction_date' => ['required', 'date'],
            'notes' => ['required', 'string', 'max:500'],
        ]);

        $category = $validated['type'] === 'income'
            ? TransactionCategory::OTHER_INCOME
            : TransactionCategory::OPERATIONAL;

        $transaction->update([
            'type' => TransactionType::from($validated['type']),
            'category' => $category,
            'amount' => $validated['amount'],
            'payment_method' => $validated['payment_method'],
            'notes' => trim($validated['notes']),
            'transaction_date' => Carbon::parse($validated['transaction_date']),
        ]);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Transaksi manual berhasil diperbarui.',
        ]);

        return back();
    }

    /**
     * Hapus transaksi manual (Khusus Administrator).
     */
    public function destroy(Transaction $transaction): RedirectResponse
    {
        if (! $this->isManualTransaction($transaction)) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => 'Transaksi otomatis (Servis/POS/Trade-In) tidak dapat dihapus dari Buku Kas.',
            ]);

            return back();
        }

        $transaction->delete();

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Transaksi manual berhasil dihapus dari Buku Kas.',
        ]);

        return back();
    }

    /**
     * Export Buku Kas ke Excel-ready CSV (UTF-8 BOM) mengikuti filter aktif.
     */
    public function export(Request $request): StreamedResponse
    {
        $query = $this->buildFilteredQuery($request)
            ->with('user:id,name')
            ->latest('transaction_date')
            ->latest('id');

        $filename = 'Buku_Kas_Anugerah_'.now()->format('Ymd_His').'.csv';

        return response()->streamDownload(function () use ($query) {
            $handle = fopen('php://output', 'w');
            // UTF-8 BOM agar Excel langsung membaca karakter & pemisah dengan benar
            fwrite($handle, "\xEF\xBB\xBF");

            fputcsv($handle, [
                'Tanggal & Waktu',
                'Tipe',
                'Kategori',
                'Metode Bayar',
                'Sumber',
                'Petugas',
                'Keterangan',
                'Nominal (Rp)',
            ]);

            $query->chunk(500, function ($rows) use ($handle) {
                foreach ($rows as $row) {
                    $signedAmount = $row->type === TransactionType::INCOME
                        ? (float) $row->amount
                        : -(float) $row->amount;

                    fputcsv($handle, [
                        $row->transaction_date?->format('Y-m-d H:i'),
                        $row->type->label(),
                        $row->category->label(),
                        strtoupper($row->payment_method ?? 'cash'),
                        $this->isManualTransaction($row) ? 'Manual' : 'Otomatis',
                        $row->user?->name ?? 'Sistem',
                        $row->notes ?? '-',
                        $signedAmount,
                    ]);
                }
            });

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * Cetak PDF Laporan Buku Kas (A4) mengikuti filter aktif.
     */
    public function exportPdf(Request $request): HttpResponse
    {
        $query = $this->buildFilteredQuery($request);
        $summary = $this->calculateSummary(clone $query);

        $transactions = $query
            ->with('user:id,name')
            ->latest('transaction_date')
            ->latest('id')
            ->limit(1000)
            ->get();

        $store = StoreSetting::first();
        $periodLabel = $this->resolveFilterPeriodLabel($request);

        $pdf = Pdf::loadView('pdf.cashflow_report', [
            'store' => $store,
            'transactions' => $transactions,
            'summary' => $summary,
            'periodLabel' => $periodLabel,
            'printedAt' => now()->translatedFormat('d M Y, H:i'),
            'printedBy' => $request->user()?->name ?? 'Admin',
        ])->setPaper('a4', 'portrait');

        return $pdf->stream('Laporan_Buku_Kas_'.now()->format('Ymd').'.pdf');
    }

    /**
     * Bangun query terfilter yang digunakan seragam oleh Index, Export CSV, dan Export PDF.
     */
    protected function buildFilteredQuery(Request $request): Builder
    {
        $query = Transaction::query();

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function (Builder $q) use ($search) {
                $q->where('notes', 'like', "%{$search}%")
                    ->orWhereHas('user', fn ($qu) => $qu->where('name', 'like', "%{$search}%"));
            });
        }

        if (($type = $request->input('type')) && $type !== 'all') {
            $query->where('type', $type);
        }

        if (($category = $request->input('category')) && $category !== 'all') {
            $query->where('category', $category);
        }

        if (($method = $request->input('payment_method')) && $method !== 'all') {
            $query->where('payment_method', $method);
        }

        $period = $request->input('period', 'all');
        $dateFrom = $request->input('date_from');
        $dateTo = $request->input('date_to');

        if ($period === 'today') {
            $query->whereDate('transaction_date', Carbon::today());
        } elseif ($period === 'week') {
            $query->whereBetween('transaction_date', [
                Carbon::today()->subDays(6)->startOfDay(),
                Carbon::today()->endOfDay(),
            ]);
        } elseif ($period === 'month') {
            $query->whereBetween('transaction_date', [
                Carbon::now()->startOfMonth(),
                Carbon::now()->endOfMonth(),
            ]);
        } elseif ($dateFrom || $dateTo) {
            if ($dateFrom) {
                $query->where('transaction_date', '>=', Carbon::parse($dateFrom)->startOfDay());
            }
            if ($dateTo) {
                $query->where('transaction_date', '<=', Carbon::parse($dateTo)->endOfDay());
            }
        } elseif ($date = $request->input('date')) {
            $query->whereDate('transaction_date', Carbon::parse($date));
        }

        return $query;
    }

    /**
     * Hitung ringkasan total pemasukan, pengeluaran, arus kas bersih, serta pemisahan Tunai vs Non-Tunai.
     */
    protected function calculateSummary(Builder $query): array
    {
        $row = $query->selectRaw("
            COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as total_income,
            COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as total_expense,
            COALESCE(SUM(CASE WHEN type = 'income' AND payment_method = 'cash' THEN amount ELSE 0 END), 0) as cash_in,
            COALESCE(SUM(CASE WHEN type = 'expense' AND payment_method = 'cash' THEN amount ELSE 0 END), 0) as cash_out,
            COALESCE(SUM(CASE WHEN type = 'income' AND payment_method = 'transfer' THEN amount ELSE 0 END), 0) as transfer_in,
            COALESCE(SUM(CASE WHEN type = 'expense' AND payment_method = 'transfer' THEN amount ELSE 0 END), 0) as transfer_out,
            COALESCE(SUM(CASE WHEN type = 'income' AND payment_method = 'qris' THEN amount ELSE 0 END), 0) as qris_in,
            COALESCE(SUM(CASE WHEN type = 'expense' AND payment_method = 'qris' THEN amount ELSE 0 END), 0) as qris_out
        ")->first();

        $totalIncome = (float) ($row->total_income ?? 0);
        $totalExpense = (float) ($row->total_expense ?? 0);
        $cashIn = (float) ($row->cash_in ?? 0);
        $cashOut = (float) ($row->cash_out ?? 0);
        $transferNet = (float) ($row->transfer_in ?? 0) - (float) ($row->transfer_out ?? 0);
        $qrisNet = (float) ($row->qris_in ?? 0) - (float) ($row->qris_out ?? 0);

        return [
            'total_income' => $totalIncome,
            'total_expense' => $totalExpense,
            'net_cashflow' => $totalIncome - $totalExpense,
            'cash_in' => $cashIn,
            'cash_out' => $cashOut,
            'cash_net' => $cashIn - $cashOut,
            'transfer_net' => $transferNet,
            'qris_net' => $qrisNet,
            'non_cash_net' => $transferNet + $qrisNet,
        ];
    }

    /**
     * Cek apakah transaksi berasal dari input manual (tidak terkait nota Servis/POS/Trade-In/Procurement).
     */
    protected function isManualTransaction(Transaction $transaction): bool
    {
        return is_null($transaction->service_order_id)
            && is_null($transaction->pos_transaction_id)
            && is_null($transaction->purchase_order_id)
            && in_array($transaction->category, [
                TransactionCategory::OPERATIONAL,
                TransactionCategory::OTHER_INCOME,
            ], true);
    }

    protected function resolveFilterPeriodLabel(Request $request): string
    {
        $period = $request->input('period', 'all');

        return match ($period) {
            'today' => 'Hari Ini ('.Carbon::today()->translatedFormat('d M Y').')',
            'week' => '7 Hari Terakhir ('.Carbon::today()->subDays(6)->translatedFormat('d M').' - '.Carbon::today()->translatedFormat('d M Y').')',
            'month' => 'Bulan Ini ('.Carbon::now()->translatedFormat('F Y').')',
            default => ($request->filled('date_from') || $request->filled('date_to'))
                ? trim(($request->input('date_from') ?: 'Awal').' s/d '.($request->input('date_to') ?: 'Sekarang'))
                : 'Semua Periode',
        };
    }
}
