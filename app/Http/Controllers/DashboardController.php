<?php

namespace App\Http\Controllers;

use App\Services\DashboardService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __construct(
        protected DashboardService $dashboardService
    ) {}

    /**
     * Tampilkan halaman dashboard utama beserta ringkasan statistik dan arus kas filterable.
     * Mendukung filter periode: 'today' (hari ini), 'week' (minggu ini), 'month' (per bulan), 'year' (per tahun).
     */
    public function index(Request $request): Response
    {
        $period = (string) $request->input('period', 'today');
        $summary = $this->dashboardService->getSummary($period, true);

        return Inertia::render('dashboard', $summary);
    }
}
