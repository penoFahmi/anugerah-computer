<?php

use App\Http\Controllers\Admin\PegawaiController;
use App\Http\Controllers\Admin\TestimonialController;
use App\Http\Controllers\Admin\TrashController;
use App\Http\Controllers\Api\AiCopilotController;
use App\Http\Controllers\Api\ProductApiController;
use App\Http\Controllers\Api\SparePartApiController;
use App\Http\Controllers\Communication\ChatController;
use App\Http\Controllers\Communication\ConfigWaController;
use App\Http\Controllers\CRM\CustomerController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\Finance\CashflowController;
use App\Http\Controllers\Finance\ProfitLossController;
use App\Http\Controllers\Inventory\ProcurementController;
use App\Http\Controllers\Inventory\ProductController;
use App\Http\Controllers\Inventory\SparePartController;
use App\Http\Controllers\LandingController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\PublicTestimonialController;
use App\Http\Controllers\Sales\OnlineBookingController;
use App\Http\Controllers\Sales\PosController;
use App\Http\Controllers\Sales\TradeInController;
/*
|--------------------------------------------------------------------------
| Public Routes
|--------------------------------------------------------------------------
*/
use App\Http\Controllers\Services\ServiceOrderController;
use App\Http\Controllers\Services\WarrantyController;
use App\Http\Controllers\Settings\LogController;
use App\Http\Controllers\Settings\StoreSettingController;
use Illuminate\Support\Facades\Route;

Route::get('/', [LandingController::class, 'index'])->name('home');
Route::get('/katalog', [LandingController::class, 'catalog'])->name('katalog');
Route::post('/katalog/book', [LandingController::class, 'bookProduct'])
    ->middleware('throttle:10,1')
    ->name('public.booking.store');
Route::get('/katalog/{slug}', [LandingController::class, 'showProduct'])->name('katalog.show');

/*
|--------------------------------------------------------------------------
| Authenticated User Routes (Pegawai, Teknisi, Administrator)
|--------------------------------------------------------------------------
| Berlaku untuk semua user yang sudah login, email terverifikasi, dan akun aktif.
*/
Route::middleware(['auth', 'verified', 'is_active'])->group(function () {
    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');

    // Modul Chat & Whatsapp
    Route::get('/api/chats/contacts', [ChatController::class, 'getContacts'])->name('chat.contacts');
    Route::get('/api/chats/{phone}', [ChatController::class, 'getHistoryByPhone'])->name('chat.history.phone');
    Route::post('/api/chats/{phone}', [ChatController::class, 'sendManualByPhone'])->name('chat.send.phone');
    Route::post('/services/{serviceOrder}/trigger-wa', [ServiceOrderController::class, 'triggerWhatsappOffer'])->name('services.trigger-wa');
    Route::get('/services/{serviceOrder}/print-ticket', [ServiceOrderController::class, 'printTicketPDF'])->name('services.print-ticket');
    Route::get('/services/{serviceOrder}/print-receipt', [ServiceOrderController::class, 'printTicketPDF'])->name('services.print-receipt');

    // API & Resource Service Orders
    Route::get('/api/search-customer', [ServiceOrderController::class, 'searchCustomer'])->name('api.search-customer');
    Route::get('/api/spare-parts/search', [SparePartApiController::class, 'search'])->name('api.spare-parts.search');
    Route::get('/api/products/search', [ProductApiController::class, 'search'])->name('api.products.search');

    // AI Copilot Endpoints
    Route::get('/api/ai/business-insight', [AiCopilotController::class, 'businessInsight'])->name('api.ai.business-insight');
    Route::post('/api/ai/admin-chat', [AiCopilotController::class, 'chat'])
        ->middleware('throttle:25,1')
        ->name('api.ai.admin-chat');
    Route::post('/api/ai/draft-wa-reply', [AiCopilotController::class, 'draftWaReply'])
        ->middleware('throttle:25,1')
        ->name('api.ai.draft-wa-reply');
    Route::post('/services/{serviceOrder}/spareparts', [ServiceOrderController::class, 'attachSparepart'])
        ->name('services.spareparts.attach');
    Route::delete('/services/{serviceOrder}/spareparts/{pivotId}', [ServiceOrderController::class, 'detachSparepart'])
        ->name('services.spareparts.detach');
    
    // Modul Servis
    Route::get('/services/export', [ServiceOrderController::class, 'exportExcel'])->name('services.export');
    Route::post('/services/import', [ServiceOrderController::class, 'importExcel'])->name('services.import');
    
    Route::resource('services', ServiceOrderController::class)
        ->parameters(['services' => 'serviceOrder'])
        ->only(['index', 'store', 'show', 'update', 'destroy']);

    // Kanban Board
    Route::get('/kanban', [ServiceOrderController::class, 'kanban'])->name('kanban.index');

    // Modul POS (Point of Sale) & Sales (Administrator & Pegawai/Kasir)
    Route::middleware('role:administrator|pegawai')->group(function () {
        Route::resource('sales/pos', PosController::class)
            ->parameters(['pos' => 'posTransaction'])
            ->only(['index', 'store']);
        Route::get('sales/trade-in', [TradeInController::class, 'index'])->name('sales.trade-in.index');
        Route::post('sales/trade-in', [TradeInController::class, 'store'])->name('sales.trade-in.store');
        Route::post('sales/trade-in/{purchaseOrder}/promote', [TradeInController::class, 'promoteToCatalog'])->name('sales.trade-in.promote');
        Route::get('sales/online', [OnlineBookingController::class, 'index'])->name('sales.online.index');
        Route::patch('sales/online/{onlineBooking}/status', [OnlineBookingController::class, 'updateStatus'])->name('sales.online.status');
    });

    // Modul Keuangan — Arus Kas Harian (Administrator & Pegawai/Kasir)
    Route::middleware('role:administrator|pegawai')->group(function () {
        Route::get('finance/cashflow', [CashflowController::class, 'index'])->name('finance.cashflow.index');
        Route::post('finance/cashflow', [CashflowController::class, 'store'])->name('finance.cashflow.store');
        Route::get('finance/cashflow/export', [CashflowController::class, 'export'])->name('finance.cashflow.export');
        Route::get('finance/cashflow/pdf', [CashflowController::class, 'exportPdf'])->name('finance.cashflow.pdf');
    });

    // Modul Garansi
    Route::resource('garansi', WarrantyController::class)
        ->parameters(['garansi' => 'warranty'])
        ->only(['index', 'update']);
    Route::post('/garansi/{warranty}/claim', [WarrantyController::class, 'claim'])->name('garansi.claim');
    Route::post('/garansi/{warranty}/refund', [WarrantyController::class, 'refund'])
        ->middleware('role:administrator|pegawai')
        ->name('garansi.refund');

    // Modul Pelanggan / CRM (Administrator & Pegawai)
    Route::middleware('role:administrator|pegawai')->group(function () {
        Route::get('/customers', [CustomerController::class, 'index'])->name('customers.index');
        Route::post('/customers', [CustomerController::class, 'store'])->name('customers.store');
        Route::get('/customers/export', [CustomerController::class, 'export'])->name('customers.export');
        Route::get('/customers/{customer}', [CustomerController::class, 'show'])->name('customers.show');
        Route::put('/customers/{customer}', [CustomerController::class, 'update'])->name('customers.update');
    });

    // Modul Sparepart & Katalog Produk (Semua staf dapat melihat)
    Route::get('inventory/spareparts', [SparePartController::class, 'index'])->name('spareparts.index');
    Route::get('inventory/products', [ProductController::class, 'index'])->name('products.index');

    // Tambah & Edit Katalog Produk/Sparepart + Pengadaan Barang (Administrator & Pegawai/Kasir)
    Route::middleware('role:administrator|pegawai')->group(function () {
        Route::post('inventory/spareparts', [SparePartController::class, 'store'])->name('spareparts.store');
        Route::put('inventory/spareparts/{sparepart}', [SparePartController::class, 'update'])->name('spareparts.update');
        Route::post('inventory/products', [ProductController::class, 'store'])->name('products.store');
        Route::put('inventory/products/{product}', [ProductController::class, 'update'])->name('products.update');
        Route::resource('inventory/procurement', ProcurementController::class)->only(['index', 'store']);
    });

    // Modul Notifikasi
    Route::post('/notifications/{id}/read', [NotificationController::class, 'markAsRead'])->name('notifications.read');
    Route::post('/notifications/read-all', [NotificationController::class, 'markAllAsRead'])->name('notifications.read-all');
    Route::delete('/notifications/{id}', [NotificationController::class, 'destroy'])->name('notifications.destroy');

});

/*
|--------------------------------------------------------------------------
| Administrator Only Routes
|--------------------------------------------------------------------------
| Hanya bisa diakses oleh user dengan role 'administrator'.
*/
Route::middleware(['auth', 'verified', 'is_active', 'role:administrator'])->group(function () {

    // Manajemen Pegawai
    Route::resource('pegawai', PegawaiController::class)->except(['create', 'edit']);
    Route::patch('pegawai/{pegawai}/toggle-status', [PegawaiController::class, 'toggleStatus'])->name('pegawai.toggle-status');
    Route::patch('/pegawai/{pegawai}/reset-password', [PegawaiController::class, 'resetPassword'])->name('pegawai.reset-password');

    // Hak Akses Ekstra Administrator (Hapus Pelanggan, Hapus & Opname Inventaris)
    Route::delete('/customers/{customer}', [CustomerController::class, 'destroy'])->name('customers.destroy');
    Route::delete('inventory/spareparts/{sparepart}', [SparePartController::class, 'destroy'])->name('spareparts.destroy');
    Route::patch('inventory/spareparts/{sparepart}/adjust-stock', [SparePartController::class, 'adjustStock'])->name('spareparts.adjust-stock');
    Route::delete('inventory/products/{product}', [ProductController::class, 'destroy'])->name('products.destroy');

    // Modul Keuangan Khusus Administrator (Edit/Hapus Transaksi Manual & Laporan Laba Rugi)
    Route::put('finance/cashflow/{transaction}', [CashflowController::class, 'update'])->name('finance.cashflow.update');
    Route::delete('finance/cashflow/{transaction}', [CashflowController::class, 'destroy'])->name('finance.cashflow.destroy');
    Route::get('finance/profit-loss', [ProfitLossController::class, 'index'])->name('finance.profit-loss.index');
    Route::get('finance/profit-loss/export', [ProfitLossController::class, 'export'])->name('finance.profit-loss.export');
    Route::get('finance/profit-loss/pdf', [ProfitLossController::class, 'exportPdf'])->name('finance.profit-loss.pdf');

    // Recycle Bin / Trash Management
    Route::get('/sampah', [TrashController::class, 'index'])->name('trash.index');
    Route::post('/sampah/{type}/{id}/restore', [TrashController::class, 'restore'])->name('trash.restore');
    Route::delete('/sampah/{type}/{id}/force-delete', [TrashController::class, 'forceDelete'])->name('trash.force-delete');

    // Konfigurasi WhatsApp API & Logs
    Route::get('config/wa', [ConfigWaController::class, 'index'])->name('config.wa');
    Route::post('config/wa/logout', [ConfigWaController::class, 'logout'])->name('config.wa.logout');
    Route::post('config/wa/test-message', [ConfigWaController::class, 'sendTestMessage'])->name('config.wa.test-message');
    Route::get('logs', [LogController::class, 'index'])->name('logs.index');
    Route::get('logs/export', [LogController::class, 'export'])->name('logs.export');

    // Manajemen Testimoni
    Route::get('testimonials', [TestimonialController::class, 'index'])->name('admin.testimonials.index');
    Route::patch('testimonials/{testimonial}/status', [TestimonialController::class, 'updateStatus'])->name('admin.testimonials.status');
    Route::delete('testimonials/{testimonial}', [TestimonialController::class, 'destroy'])->name('admin.testimonials.destroy');

    // Konfigurasi Toko & Landing Page (Khusus Administrator)
    Route::get('settings/store', [StoreSettingController::class, 'index'])->name('settings.store.index');
    Route::post('settings/store', [StoreSettingController::class, 'update'])->name('settings.store.update');
});

Route::post('/testimonials', [PublicTestimonialController::class, 'store'])->name('public.testimonials.store');

require __DIR__.'/settings.php';
