<?php

namespace App\Http\Controllers;

use App\Enums\BookingStatus;
use App\Models\OnlineBooking;
use App\Models\ServiceOrder;
use App\Models\SparePart;
use App\Models\Testimonial;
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
     * Tampilkan halaman dashboard utama beserta ringkasan statistik, grafik terpadu,
     * dan radar operasional "Perlu Perhatian".
     */
    public function index(Request $request): Response
    {
        $period = (string) $request->input('period', 'today');
        $summary = $this->dashboardService->getSummary($period, true);

        $alerts = [
            'pending_bookings' => (int) OnlineBooking::where('status', BookingStatus::PENDING->value)->count(),
            'ready_pickup_services' => (int) ServiceOrder::where('status', 'completed')->count(),
            'overdue_services' => (int) ServiceOrder::whereNotIn('status', ['completed', 'taken', 'cancelled', 'returned'])
                ->where('created_at', '<=', now()->subDays(3))
                ->count(),
            'low_stock_spareparts' => (int) SparePart::where('is_always_indent', false)
                ->where('stock', '<=', 5)
                ->count(),
            'pending_testimonials' => (int) Testimonial::where('status', 'pending')->count(),
        ];

        return Inertia::render('dashboard', [
            ...$summary,
            'alerts' => $alerts,
        ]);
    }
}
