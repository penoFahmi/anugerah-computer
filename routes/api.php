<?php

use App\Http\Controllers\Api\ChatbotController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\ChatController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\FinanceController;
use App\Http\Controllers\Api\V1\InventorySearchController;
use App\Http\Controllers\Api\V1\NotificationController;
use App\Http\Controllers\Api\V1\ServiceOrderController;
use App\Http\Controllers\Api\V1\WarrantyController;
use App\Http\Controllers\Api\WhatsappWebhookController;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Legacy / External Webhook & Public Chatbot Routes
|--------------------------------------------------------------------------
*/

// Entry point untuk Webhook WhatsApp (Baileys)
Route::post('/message', [WhatsappWebhookController::class, 'handle']);

// Endpoint untuk AI Chatbot (Landing Page)
Route::middleware('throttle:10,1')->group(function () {
    Route::post('/chatbot/ask', [ChatbotController::class, 'ask'])->name('api.chatbot.ask');
});

// Autentikasi Channel WebSocket (Laravel Reverb) untuk Mobile (Flutter Sanctum)
Broadcast::routes(['middleware' => ['auth:sanctum', 'is_active']]);

/*
|--------------------------------------------------------------------------
| Mobile & External REST API v1 (/api/v1)
|--------------------------------------------------------------------------
*/
Route::prefix('v1')->name('api.v1.')->group(function () {
    // 1. Public Auth Routes
    Route::middleware('throttle:10,1')->group(function () {
        Route::post('/auth/login', [AuthController::class, 'login'])->name('auth.login');
    });

    // 2. Authenticated Routes (Semua Role: administrator, pegawai, teknisi)
    Route::middleware(['auth:sanctum', 'is_active'])->group(function () {
        // Profil & Sesi Token
        Route::get('/auth/me', [AuthController::class, 'me'])->name('auth.me');
        Route::post('/auth/logout', [AuthController::class, 'logout'])->name('auth.logout');
        Route::put('/auth/profile', [AuthController::class, 'updateProfile'])->name('auth.profile.update');
        Route::put('/auth/password', [AuthController::class, 'updatePassword'])->name('auth.password.update');

        // Dashboard Utama (Filter: today, week, month, year)
        Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');

        // Pencarian Cepat (Autocomplete Mobile)
        Route::get('/customers/search', [ServiceOrderController::class, 'searchCustomer'])->name('customers.search');
        Route::get('/inventory/spareparts/search', [InventorySearchController::class, 'searchSpareparts'])->name('spareparts.search');
        Route::get('/inventory/products/search', [InventorySearchController::class, 'searchProducts'])->name('products.search');

        // Modul Servis & Papan Kanban
        Route::get('/kanban', [ServiceOrderController::class, 'kanban'])->name('kanban');
        Route::get('/services', [ServiceOrderController::class, 'index'])->name('services.index');
        Route::post('/services', [ServiceOrderController::class, 'store'])->name('services.store');
        Route::get('/services/{serviceOrder}', [ServiceOrderController::class, 'show'])->name('services.show');
        Route::put('/services/{serviceOrder}', [ServiceOrderController::class, 'update'])->name('services.update');
        Route::post('/services/{serviceOrder}/spareparts', [ServiceOrderController::class, 'attachSparepart'])->name('services.spareparts.attach');
        Route::delete('/services/{serviceOrder}/spareparts/{pivotId}', [ServiceOrderController::class, 'detachSparepart'])->name('services.spareparts.detach');
        Route::post('/services/{serviceOrder}/trigger-wa', [ServiceOrderController::class, 'triggerWhatsapp'])->name('services.trigger-wa');
        Route::get('/services/{serviceOrder}/receipt-pdf', [ServiceOrderController::class, 'receiptPdf'])->name('services.receipt-pdf');
        Route::get('/services/{serviceOrder}/receipt-data', [ServiceOrderController::class, 'receiptData'])->name('services.receipt-data');

        // Modul Garansi (Monitoring & Klaim)
        Route::get('/warranties', [WarrantyController::class, 'index'])->name('warranties.index');
        Route::post('/warranties/{warranty}/claim', [WarrantyController::class, 'claim'])->name('warranties.claim');

        // Modul Live Chat WhatsApp (Human-in-the-loop)
        Route::get('/chats/contacts', [ChatController::class, 'contacts'])->name('chats.contacts');
        Route::get('/chats/{phone}', [ChatController::class, 'history'])->name('chats.history');
        Route::post('/chats/{phone}', [ChatController::class, 'send'])->name('chats.send');

        // Modul Notifikasi In-App
        Route::get('/notifications', [NotificationController::class, 'index'])->name('notifications.index');
        Route::post('/notifications/read-all', [NotificationController::class, 'markAllAsRead'])->name('notifications.read-all');
        Route::post('/notifications/{id}/read', [NotificationController::class, 'markAsRead'])->name('notifications.read');
        Route::delete('/notifications/{id}', [NotificationController::class, 'destroy'])->name('notifications.destroy');

        // 3. Hak Akses Khusus Administrator & Pegawai (Kasir)
        Route::middleware('role:administrator|pegawai')->group(function () {
            Route::get('/ai/business-insight', [DashboardController::class, 'businessInsight'])->name('ai.business-insight');
            Route::put('/warranties/{warranty}', [WarrantyController::class, 'update'])->name('warranties.update');
            Route::get('/finance/cashflow', [FinanceController::class, 'cashflow'])->name('finance.cashflow');
        });

        // 4. Hak Akses Khusus Administrator
        Route::middleware('role:administrator')->group(function () {
            Route::delete('/services/{serviceOrder}', [ServiceOrderController::class, 'destroy'])->name('services.destroy');
            Route::get('/finance/profit-loss', [FinanceController::class, 'profitLoss'])->name('finance.profit-loss');
        });
    });
});
