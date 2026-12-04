<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\ChatLog;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class LogController extends Controller
{
    /**
     * Normalisasi nomor HP untuk pencarian (08... -> 628...).
     */
    private function normalizePhone(?string $value): string
    {
        if (! $value) {
            return '';
        }

        $clean = preg_replace('/[^0-9]/', '', $value) ?? '';

        if ($clean === '') {
            return '';
        }

        if (str_starts_with($clean, '0')) {
            return '62'.substr($clean, 1);
        }

        if (str_starts_with($clean, '8')) {
            return '62'.$clean;
        }

        return $clean;
    }

    /**
     * Query builder terpusat untuk tabel log dan export CSV.
     */
    private function buildFilteredQuery(Request $request, bool $includeAllFilters = true): Builder
    {
        $query = ChatLog::query();

        if ($request->filled('search')) {
            $search = trim((string) $request->input('search'));
            $normalizedPhone = $this->normalizePhone($search);

            $query->where(function (Builder $q) use ($search, $normalizedPhone) {
                $q->where('message', 'like', "%{$search}%")
                    ->orWhere('final_intent', 'like', "%{$search}%")
                    ->orWhere('sender_name', 'like', "%{$search}%")
                    ->orWhere('resolved_by', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%");

                if ($normalizedPhone !== '' && $normalizedPhone !== $search) {
                    $q->orWhere('phone', 'like', "%{$normalizedPhone}%");
                }
            });
        }

        if ($request->filled('date_from')) {
            $query->whereDate('created_at', '>=', $request->input('date_from'));
        }

        if ($request->filled('date_to')) {
            $query->whereDate('created_at', '<=', $request->input('date_to'));
        }

        if ($request->filled('direction') && $request->input('direction') !== 'all') {
            $query->where('direction', $request->input('direction'));
        }

        if ($includeAllFilters) {
            if ($request->filled('intent') && $request->input('intent') !== 'all') {
                $query->where('final_intent', $request->input('intent'));
            }

            if ($request->filled('status') && $request->input('status') !== 'all') {
                $query->where('handling_status', $request->input('status'));
            }

            if ($request->filled('resolver') && $request->input('resolver') !== 'all') {
                $resolver = $request->input('resolver');
                if ($resolver === 'pending') {
                    $query->where(function (Builder $q) {
                        $q->whereNull('resolved_by')->orWhere('resolved_by', 'pending');
                    });
                } else {
                    $query->where('resolved_by', $resolver);
                }
            }
        }

        return $query;
    }

    /**
     * Menampilkan halaman Log Sistem, Analitik Hybrid AI, dan Metrik Skripsi.
     */
    public function index(Request $request): Response
    {
        $perPage = $this->resolvePerPageParam($request);
        $logs = $this->buildFilteredQuery($request, true)
            ->with(['customer:id,name,phone', 'serviceOrder:id,order_number,status'])
            ->latest()
            ->paginate($this->resolvePerPage($request))
            ->withQueryString();

        // Data Agregasi untuk Grafik & Metrik Skripsi (mengikuti pencarian & rentang tanggal)
        $aggregateQuery = $this->buildFilteredQuery($request, false);

        $intentStats = (clone $aggregateQuery)
            ->selectRaw('final_intent as name, count(*) as value')
            ->whereNotNull('final_intent')
            ->where('direction', 'inbound')
            ->groupBy('final_intent')
            ->get();

        $sourceStats = (clone $aggregateQuery)
            ->selectRaw('resolved_by as name, count(*) as value')
            ->whereNotNull('resolved_by')
            ->where('resolved_by', '!=', 'pending')
            ->where('direction', 'inbound')
            ->groupBy('resolved_by')
            ->get();

        // --- METRIK SKRIPSI ---
        $avgConfidence = (clone $aggregateQuery)
            ->where('direction', 'inbound')
            ->whereNotNull('svm_confidence_score')
            ->avg('svm_confidence_score') ?? 0;

        $nlpHandledCount = (clone $aggregateQuery)
            ->where('direction', 'inbound')
            ->where('resolved_by', 'nlp_model')
            ->count();

        $avgLlmTokens = (clone $aggregateQuery)
            ->where('direction', 'inbound')
            ->where('resolved_by', 'llm_model')
            ->whereNotNull('llm_prompt_tokens')
            ->selectRaw('AVG(COALESCE(llm_prompt_tokens, 0) + COALESCE(llm_completion_tokens, 0)) as avg_tokens')
            ->value('avg_tokens');

        $avgLlmTokens = $avgLlmTokens ? (float) $avgLlmTokens : 800.0;
        $savedTokens = $nlpHandledCount * $avgLlmTokens;

        $totalInbound = (clone $aggregateQuery)->where('direction', 'inbound')->count();
        $humanInbound = (clone $aggregateQuery)
            ->where('direction', 'inbound')
            ->where(function (Builder $q) {
                $q->whereIn('resolved_by', ['human', 'pending'])->orWhereNull('resolved_by');
            })
            ->count();
        $aiInbound = max(0, $totalInbound - $humanInbound);
        $autonomyRate = $totalInbound > 0 ? ($aiInbound / $totalInbound) * 100 : 0;

        return Inertia::render('logs/list', [
            'logs' => $logs,
            'filters' => [
                'search' => $request->input('search', ''),
                'intent' => $request->input('intent', 'all'),
                'status' => $request->input('status', 'all'),
                'direction' => $request->input('direction', 'all'),
                'resolver' => $request->input('resolver', 'all'),
                'date_from' => $request->input('date_from', ''),
                'date_to' => $request->input('date_to', ''),
                'per_page' => $perPage,
            ],
            'intentStats' => $intentStats,
            'sourceStats' => $sourceStats,
            'academicMetrics' => [
                'avgConfidence' => round((float) $avgConfidence * 100, 1),
                'savedTokens' => round($savedTokens),
                'autonomyRate' => round($autonomyRate, 1),
                'totalInbound' => $totalInbound,
            ],
        ]);
    }

    /**
     * Export Log Sistem & Metrik AI (CSV UTF-8 BOM) untuk analisis / laporan skripsi.
     */
    public function export(Request $request): StreamedResponse
    {
        $logs = $this->buildFilteredQuery($request, true)
            ->with('serviceOrder:id,order_number')
            ->latest()
            ->get();

        $fileName = 'Log-Sistem-AI-'.now()->format('Y-m-d').'.csv';

        return response()->streamDownload(function () use ($logs) {
            $handle = fopen('php://output', 'w');
            fprintf($handle, chr(0xEF).chr(0xBB).chr(0xBF));

            fputcsv($handle, [
                'Waktu',
                'Arah',
                'Pengirim',
                'No. WhatsApp',
                'Pesan',
                'Proses FSM',
                'Intent',
                'Skor SVM (%)',
                'SVM Lolos',
                'LLM Prompt Tokens',
                'LLM Completion Tokens',
                'Total LLM Tokens',
                'Ditangani Oleh',
                'No. Nota Servis',
            ]);

            foreach ($logs as $log) {
                $promptTokens = (int) ($log->llm_prompt_tokens ?? 0);
                $completionTokens = (int) ($log->llm_completion_tokens ?? 0);

                fputcsv($handle, [
                    $log->created_at ? Carbon::parse($log->created_at)->format('Y-m-d H:i:s') : '-',
                    $log->direction === 'inbound' ? 'Masuk' : 'Keluar',
                    $log->sender_name ?? '-',
                    $log->phone ? "'".$log->phone : '-',
                    $log->message ?? '',
                    $log->handling_status ?? '-',
                    $log->final_intent ?? '-',
                    $log->svm_confidence_score !== null ? round((float) $log->svm_confidence_score * 100, 2) : '',
                    $log->svm_confidence_score !== null ? ($log->is_svm_successful ? 'Ya' : 'Tidak') : '',
                    $promptTokens ?: '',
                    $completionTokens ?: '',
                    ($promptTokens + $completionTokens) ?: '',
                    $log->resolved_by ?? 'pending',
                    $log->serviceOrder?->order_number ?? '-',
                ]);
            }

            fclose($handle);
        }, $fileName, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }
}
