# 🔌 Spesifikasi Teknis & Kontrak Backend REST API (`/api/v1`)
## Persiapan Backend Laravel 13 untuk Aplikasi Mobile Flutter — Anugerah Computer

- **Versi API**: `v1` (`/api/v1`)
- **Framework Backend**: Laravel 13 (PHP 8.3+)
- **Autentikasi**: Laravel Sanctum (Personal Access Token / Bearer Token)
- **Otorisasi**: Spatie Laravel Permission v7 (`administrator`, `teknisi`, `pegawai`)
- **Real-Time**: Laravel Reverb (WebSocket) + FCM (Push Notification)
- **Dokumen Terkait**: [`PRD_MOBILE_FLUTTER.md`](./PRD_MOBILE_FLUTTER.md)

---

## 1. Daftar Perubahan & Persiapan Wajib pada Backend Eksisting

Sebelum membuat endpoint API, ada **6 persiapan pondasi** yang harus dieksekusi di backend:

### 1.1 Instalasi Laravel Sanctum & Dokumentasi OpenAPI
```bash
php artisan install:api
# Atau: composer require laravel/sanctum && php artisan vendor:publish --provider="Laravel\Sanctum\SanctumServiceProvider" && php artisan migrate

# Opsional (Sangat Direkomendasikan untuk kolaborasi dengan Flutter):
composer require dedoc/scramble
```
- Tambahkan trait `Laravel\Sanctum\HasApiTokens` ke [app/Models/User.php](../app/Models/User.php).
- Dengan `dedoc/scramble`, dokumentasi interaktif OpenAPI/Swagger otomatis tersedia di `/docs/api`.

### 1.2 Refactor Middleware `CheckUserIsActive` (Stateless Safe)
Di [app/Http/Middleware/CheckUserIsActive.php](../app/Http/Middleware/CheckUserIsActive.php), saat ini masih memanggil `$request->session()->invalidate()` dan `redirect()->route('login')`.
Perlu diubah menjadi **dual-mode**:
- Jika `$request->expectsJson()` atau `$request->is('api/*')`:
  1. Hapus token aktif: `$request->user()?->currentAccessToken()?->delete();`
  2. Kembalikan JSON `403 Forbidden`:
     ```json
     {
       "success": false,
       "message": "Akun Anda telah dinonaktifkan. Hubungi administrator.",
       "error_code": "ACCOUNT_INACTIVE"
     }
     ```
- Jika request Web biasa (Inertia): tetap jalankan logout session + redirect ke login seperti sebelumnya.

### 1.3 Global JSON Exception Handler di `bootstrap/app.php`
Pada [bootstrap/app.php](../bootstrap/app.php) bagian `withExceptions(...)`, paksa seluruh route `api/*` agar **selalu merespons JSON** (tidak pernah membocorkan halaman HTML error):
- `AuthenticationException` → `401 Unauthorized` (`TOKEN_UNAUTHENTICATED`)
- `UnauthorizedException` (Spatie Role) / `AccessDeniedHttpException` → `403 Forbidden` (`FORBIDDEN_ROLE`)
- `ModelNotFoundException` / `NotFoundHttpException` → `404 Not Found` (`RESOURCE_NOT_FOUND`)
- `ValidationException` → `422 Unprocessable Entity` (sertakan `errors` map per field)
- `ThrottleRequestsException` → `429 Too Many Requests`
- Exception lain → `500 Internal Server Error` (pesan aman di production)

### 1.4 Ekstrak Logika Bisnis ke *Shared Service Layer*
Untuk mencegah duplikasi logika antara Web Controller (Inertia) dan API Controller (JSON), pisahkan logika bisnis inti ke folder `app/Services/`:

| Service Class | Tanggung Jawab Utama (Dipakai Web & Mobile API) |
| :--- | :--- |
| `App\Services\DashboardService` | Agregasi KPI & grafik arus kas (`today`, `week`, `month`, `year`) + ringkasan antrean servis. |
| `App\Services\ServiceOrderService` | Registrasi servis + DP, `syncServiceFinancials` (Pelunasan, Pembatalan Fleksibel, Refund DP, Rollback Idempoten), attach/detach sparepart, penerbitan garansi. |
| `App\Services\PosService` | Transaksi atomik POS (`DB::transaction`), pemotongan stok sparepart, update status laptop `sold`, pencatatan transaksi kas `penjualan_kasir`. |
| `App\Services\TradeInService` | Pembelian laptop bekas, pembuatan unit produk baru, pencatatan kas keluar `pembelian_bekas`. |
| `App\Services\WarrantyService` | Penerbitan garansi, aksi Void, dan Klaim Garansi (auto-create servis Rp 0). |

### 1.5 Struktur Direktori Baru di Backend
```text
app/
├── Http/
│   ├── Controllers/
│   │   └── Api/
│   │       └── V1/
│   │           ├── AuthController.php
│   │           ├── DashboardController.php
│   │           ├── ServiceOrderController.php
│   │           ├── WarrantyController.php
│   │           ├── PosController.php
│   │           ├── TradeInController.php
│   │           ├── OnlineBookingController.php
│   │           ├── ProductController.php
│   │           ├── SparePartController.php
│   │           ├── ProcurementController.php
│   │           ├── CashflowController.php
│   │           ├── ProfitLossController.php
│   │           ├── CustomerController.php
│   │           ├── ChatController.php
│   │           ├── NotificationController.php
│   │           └── Admin/
│   │               ├── PegawaiController.php
│   │               ├── TrashController.php
│   │               ├── ConfigWaController.php
│   │               ├── LogController.php
│   │               ├── TestimonialController.php
│   │               └── StoreSettingController.php
│   └── Resources/
│       └── V1/
│           ├── UserResource.php
│           ├── ServiceOrderResource.php
│           ├── WarrantyResource.php
│           ├── ProductResource.php
│           ├── SparePartResource.php
│           ├── TransactionResource.php
│           ├── CustomerResource.php
│           └── NotificationResource.php
├── Services/
│   ├── DashboardService.php
│   ├── ServiceOrderService.php
│   ├── PosService.php
│   └── ...
└── Traits/
    └── ApiResponse.php
```

### 1.6 Standar Aset Gambar & Broadcasting Auth
- **Full URL Gambar**: Semua resource yang memuat foto (`ProductResource`, `StoreSettingResource`) wajib mengembalikan URL penuh menggunakan `Storage::disk('public')->url($path)` / `asset('storage/' . $path)` sehingga Flutter langsung bisa merender via `CachedNetworkImage`.
- **Broadcasting Auth untuk Mobile**: Aktifkan rute autentikasi channel Reverb di `routes/api.php` atau `Broadcast::routes(['prefix' => 'api', 'middleware' => ['auth:sanctum']])` agar Flutter dapat terhubung ke channel private.

---

## 2. Standar Format Response JSON (`ApiResponse` Trait)

Seluruh endpoint `/api/v1/*` menggunakan amplop respons konsisten agar di sisi Flutter cukup menggunakan 1 generic model `ApiResponse<T>`:

### 2.1 Response Sukses (Single Object)
```json
{
  "success": true,
  "message": "Data berhasil diambil.",
  "data": { ... }
}
```

### 2.2 Response Sukses (List dengan Paginasi)
```json
{
  "success": true,
  "message": "Daftar servis berhasil dimuat.",
  "data": [ ... ],
  "meta": {
    "current_page": 1,
    "last_page": 5,
    "per_page": 15,
    "total": 72
  }
}
```

### 2.3 Response Error Validasi (`422 Unprocessable Entity`)
```json
{
  "success": false,
  "message": "Validasi gagal. Periksa kembali data yang dimasukkan.",
  "errors": {
    "final_cost": ["Biaya akhir harus berupa angka minimal 0."],
    "phone": ["Nomor WhatsApp wajib diisi."]
  }
}
```

### 2.4 Referensi Enum Baku (Kontrak Backend ↔ Flutter)

**`ServiceStatus`**:
- `waiting_checking` (Menunggu Dicek)
- `waiting_approval` (Menunggu Konfirmasi)
- `approved` (Disetujui)
- `in_progress` (Sedang Diperbaiki)
- `completed` (Selesai)
- `taken` (Sudah Diambil / Sukses)
- `cancelled` (Dibatalkan)
- `returned` (Dikembalikan / Batal)

**`TransactionType`**:
- `income` (Pemasukan)
- `expense` (Pengeluaran)

**`TransactionCategory`**:
- `dp_servis` | `pelunasan_servis` | `penjualan_kasir` | `pembelian_bekas` | `pembelian_stok_sparepart` | `operasional_toko` | `pengembalian_dana` | `biaya_pengecekan` | `pendapatan_lain`

**`PaymentMethod`**:
- `cash` (Tunai) | `transfer` (Transfer Bank) | `qris` (QRIS)

---

## 3. Katalog Lengkap Endpoint REST API (`/api/v1`)

> **Header Wajib (Authenticated Routes)**:
> - `Accept: application/json`
> - `Authorization: Bearer {sanctum_token}`

---

### 3.1 Autentikasi & Profil (`/api/v1/auth`)

| Method | Endpoint | Auth / Role | Deskripsi |
| :---: | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/login` | Public (Throttle `10,1`) | Login email & password → return token, user, roles, permissions |
| `GET` | `/api/v1/auth/me` | `auth:sanctum`, `is_active` | Ambil data user aktif & daftar role terbaru |
| `POST` | `/api/v1/auth/logout` | `auth:sanctum` | Revoke token aktif saat ini |
| `PUT` | `/api/v1/auth/profile` | `auth:sanctum`, `is_active` | Update nama, email, nomor HP |
| `PUT` | `/api/v1/auth/password` | `auth:sanctum`, `is_active` | Ganti password (validasi `current_password`) |
| `POST` | `/api/v1/auth/device-token` | `auth:sanctum`, `is_active` | Simpan/update `fcm_token` perangkat HP untuk Push Notification *(Fase 3)* |

**Contoh Payload `POST /api/v1/auth/login`:**
```json
{
  "email": "penofahmi@gmail.com",
  "password": "password",
  "device_name": "Samsung S24 - Peno"
}
```

**Contoh Response `200 OK`:**
```json
{
  "success": true,
  "message": "Login berhasil.",
  "data": {
    "token": "1|aBcDeFgHiJkLmNoPqRsTuVwXyZ...",
    "token_type": "Bearer",
    "user": {
      "id": 1,
      "name": "Peno",
      "email": "penofahmi@gmail.com",
      "phone_number": "081234567890",
      "is_active": true,
      "roles": ["administrator"]
    }
  }
}
```

---

### 3.2 Dashboard & AI Copilot

| Method | Endpoint | Role | Query / Payload |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/dashboard` | Semua Role | `?period=today\|week\|month\|year` → KPI, grafik arus kas, ringkasan antrean servis |
| `GET` | `/api/v1/ai/business-insight` | `administrator`, `pegawai` | `?refresh=true\|false` → Analisis bisnis AI (di-cache 6 jam) |

---

### 3.3 Servis & Papan Kanban (`/api/v1/services`)

| Method | Endpoint | Role | Deskripsi & Parameter |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/services` | Semua Role | List paginasi (`?search=&status=&technician_id=&per_page=15`) |
| `GET` | `/api/v1/kanban` | Semua Role | Data antrean servis dikelompokkan per kolom status aktif |
| `POST` | `/api/v1/services` | Semua Role | Registrasi tiket servis baru (+ auto-create customer/device + catat kas DP jika `down_payment > 0`) |
| `GET` | `/api/v1/services/{serviceOrder}` | Semua Role | Detail lengkap 1 servis (customer, device, spareparts, transactions, warranty, refund_amount) |
| `PUT` | `/api/v1/services/{serviceOrder}` | Semua Role* | Update status operasional, estimasi, biaya akhir, DP, refund, garansi, metode bayar, `send_wa` *(Rollback dari `taken`/`returned` dibatasi Admin/Pegawai)* |
| `DELETE` | `/api/v1/services/{serviceOrder}` | `administrator`, `pegawai` | Soft delete servis (diblokir jika sedang aktif diproses/sudah diambil) |
| `POST` | `/api/v1/services/{serviceOrder}/spareparts` | Semua Role | Pasang sparepart (`spare_part_id`, `quantity`) → otomatis potong stok |
| `DELETE` | `/api/v1/services/{serviceOrder}/spareparts/{pivotId}` | Semua Role | Copot sparepart → otomatis kembalikan stok |
| `POST` | `/api/v1/services/{serviceOrder}/trigger-wa` | Semua Role | Kirim penawaran estimasi / update manual ke WA pelanggan |
| `GET` | `/api/v1/services/{serviceOrder}/receipt-pdf` | Semua Role | Download stream PDF nota termal 80mm (`application/pdf`) |
| `GET` | `/api/v1/services/{serviceOrder}/receipt-data` | Semua Role | Data JSON terstruktur struk nota (siap untuk **Bluetooth Thermal Printer** Flutter) |

**Contoh Payload `PUT /api/v1/services/{id}` (Pelunasan / Serah Terima Unit):**
```json
{
  "status": "taken",
  "final_cost": 700000,
  "down_payment": 200000,
  "payment_method": "qris",
  "warranty_days": 30,
  "technician_notes": "Ganti SSD NVMe 512GB + Install OS",
  "is_full_update": false,
  "send_wa": true
}
```

**Contoh Payload `PUT /api/v1/services/{id}` (Pembatalan Fleksibel & Refund DP):**
```json
{
  "status": "returned",
  "final_cost": 50000,
  "down_payment": 200000,
  "refund_amount": 150000,
  "payment_method": "cash",
  "technician_notes": "Batal - potong biaya pengecekan Rp 50.000, sisa DP dikembalikan.",
  "is_full_update": false,
  "send_wa": true
}
```

---

### 3.4 Garansi (`/api/v1/warranties`)

| Method | Endpoint | Role | Deskripsi |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/warranties` | Semua Role | Daftar garansi (`?search=&status=all\|active\|expired\|void&per_page=15`) |
| `PUT` | `/api/v1/warranties/{warranty}` | `administrator`, `pegawai` | Update status garansi (`status: active\|void`, `notes`) |
| `POST` | `/api/v1/warranties/{warranty}/claim` | Semua Role | Klaim garansi (`complaint`) → buat `ServiceOrder` baru Rp 0 |

---

### 3.5 Penjualan: POS, Trade-In & Booking Online

| Method | Endpoint | Role | Deskripsi |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/pos/transactions` | `administrator`, `pegawai` | Riwayat transaksi POS (paginasi + filter tanggal/invoice) |
| `POST` | `/api/v1/pos/checkout` | `administrator`, `pegawai` | Checkout keranjang (`cart_items`, `total_amount`, `discount`, `final_amount`, `paid_amount`, `payment_method`) → return detail struk & kembalian |
| `GET` | `/api/v1/sales/trade-ins` | `administrator`, `pegawai` | Daftar riwayat pembelian laptop bekas |
| `POST` | `/api/v1/sales/trade-ins` | `administrator`, `pegawai` | Catat transaksi trade-in (`multipart/form-data` jika ada foto) |
| `GET` | `/api/v1/sales/online-bookings` | `administrator`, `pegawai` | Daftar antrean booking online dari katalog publik |
| `PATCH` | `/api/v1/sales/online-bookings/{booking}` | `administrator`, `pegawai` | Konfirmasi / batalkan booking online |

---

### 3.6 Inventaris & Pengadaan (`/api/v1/inventory`)

| Method | Endpoint | Role | Deskripsi |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/inventory/products` | Semua Role | Daftar laptop/PC (`?search=&status=ready\|booked\|sold`) |
| `GET` | `/api/v1/inventory/products/search` | Semua Role | Pencarian cepat untuk POS (`?q=`) |
| `POST` | `/api/v1/inventory/products` | `administrator`, `pegawai` | Tambah produk laptop (`multipart/form-data` untuk upload foto) |
| `POST` / `PUT` | `/api/v1/inventory/products/{product}` | `administrator`, `pegawai` | Edit produk (gunakan `POST` + `_method=PUT` jika ada upload foto dari Flutter Dio) |
| `DELETE` | `/api/v1/inventory/products/{product}` | `administrator`, `pegawai` | Hapus produk |
| `GET` | `/api/v1/inventory/spareparts` | Semua Role | Daftar sparepart (`?search=&low_stock=true`) |
| `GET` | `/api/v1/inventory/spareparts/search` | Semua Role | Pencarian cepat untuk Servis & POS (`?q=`) |
| `POST` | `/api/v1/inventory/spareparts` | `administrator`, `pegawai` | Tambah sparepart baru |
| `PUT` | `/api/v1/inventory/spareparts/{sparepart}` | `administrator`, `pegawai` | Edit sparepart |
| `DELETE` | `/api/v1/inventory/spareparts/{sparepart}` | `administrator`, `pegawai` | Hapus sparepart |
| `GET` | `/api/v1/inventory/procurements` | `administrator`, `pegawai` | Riwayat pengadaan / restock barang |
| `POST` | `/api/v1/inventory/procurements` | `administrator`, `pegawai` | Catat pengadaan barang + beban kas keluar |

---

### 3.7 Keuangan (`/api/v1/finance`)

| Method | Endpoint | Role | Deskripsi |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/finance/cashflow` | `administrator`, `pegawai` | Daftar transaksi buku kas (`?search=&type=all\|income\|expense&date=YYYY-MM-DD&category=&per_page=15`) + summary hari ini |
| `GET` | `/api/v1/finance/profit-loss` | `administrator` | Laporan laba rugi bulanan per tahun (`?year=2026`) |

---

### 3.8 Pelanggan (CRM), Live Chat WA & Notifikasi

| Method | Endpoint | Role | Deskripsi |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/customers` | Semua Role | Daftar pelanggan & analitik kunjungan (`?search=&per_page=15`) |
| `GET` | `/api/v1/customers/search` | Semua Role | Autocomplete pelanggan untuk pendaftaran servis (`?q=`) |
| `PUT` | `/api/v1/customers/{customer}` | `administrator`, `pegawai` | Edit data pelanggan manual (nama, telepon, alamat) |
| `DELETE` | `/api/v1/customers/{customer}` | `administrator` | Soft delete pelanggan |
| `GET` | `/api/v1/chats/contacts` | Semua Role | Daftar 30 kontak chat terbaru + `unread_count` |
| `GET` | `/api/v1/chats/{phone}` | Semua Role | Histori 50 pesan terakhir berdasarkan nomor HP |
| `POST` | `/api/v1/chats/{phone}` | Semua Role | Kirim balasan WA manual (`message`) → override FSM ke human |
| `GET` | `/api/v1/notifications` | Semua Role | Daftar notifikasi user + `unread_count` |
| `POST` | `/api/v1/notifications/{id}/read` | Semua Role | Tandai 1 notifikasi telah dibaca |
| `POST` | `/api/v1/notifications/read-all` | Semua Role | Tandai semua notifikasi telah dibaca |
| `DELETE` | `/api/v1/notifications/{id}` | Semua Role | Hapus notifikasi |

---

### 3.9 Panel Khusus Administrator (`/api/v1/admin/*`)
*Seluruh grup endpoint ini wajib memakai middleware `['auth:sanctum', 'is_active', 'role:administrator']`.*

| Method | Endpoint | Deskripsi |
| :---: | :--- | :--- |
| `GET` | `/api/v1/admin/pegawai` | Daftar pegawai (`?search=&status=&role=&per_page=15`) + daftar `roles` |
| `POST` | `/api/v1/admin/pegawai` | Daftarkan pegawai baru (`name`, `email`, `phone_number`, `role`) |
| `PUT` | `/api/v1/admin/pegawai/{pegawai}` | Update informasi & role pegawai |
| `DELETE` | `/api/v1/admin/pegawai/{pegawai}` | Soft delete pegawai + revoke semua token API-nya |
| `PATCH` | `/api/v1/admin/pegawai/{pegawai}/toggle-status` | Aktifkan/Nonaktifkan akun (jika nonaktif → revoke token Sanctum instan) |
| `PATCH` | `/api/v1/admin/pegawai/{pegawai}/reset-password` | Reset password ke default |
| `GET` | `/api/v1/admin/trash` | Daftar item di Recycle Bin (`?search=&type=all\|pegawai\|customer\|servis`) |
| `POST` | `/api/v1/admin/trash/{type}/{id}/restore` | Pulihkan data terhapus |
| `DELETE` | `/api/v1/admin/trash/{type}/{id}/force-delete` | Hapus permanen data |
| `GET` | `/api/v1/admin/config/wa` | Status koneksi WA Gateway & QR Code |
| `POST` | `/api/v1/admin/config/wa/logout` | Putuskan sesi WhatsApp Gateway |
| `GET` | `/api/v1/admin/logs` | Metrik evaluasi AI (skor SVM, penghematan token LLM, log chat) |
| `GET` | `/api/v1/admin/testimonials` | Daftar testimoni pelanggan |
| `PATCH` | `/api/v1/admin/testimonials/{testimonial}/status` | Setujui / sembunyikan testimoni |
| `DELETE` | `/api/v1/admin/testimonials/{testimonial}` | Hapus testimoni |
| `GET` / `POST` | `/api/v1/admin/settings/store` | Baca & perbarui konfigurasi profil toko (`StoreSetting`) |

---

## 4. Integrasi Real-Time (Laravel Reverb) & Push Notification (FCM)

### 4.1 Channel WebSocket Eksisting ([routes/channels.php](../routes/channels.php))
Backend sudah mendeklarasikan 3 private channel yang siap dipakai oleh Flutter:
1. `private-App.Models.User.{id}` — Notifikasi personal untuk user tertentu.
2. `private-admin.notifications` — Lonceng notifikasi global (servis baru, handoff AI ke admin) untuk `administrator`, `pegawai`, `teknisi`.
3. `private-chat.service.{serviceOrderId}` — Pesan Live Chat real-time per nomor servis.

- **Auth Endpoint untuk Flutter**: `POST /api/broadcasting/auth` dengan header `Authorization: Bearer {token}`.

### 4.2 Skema Push Notification (FCM — Fase 3)
- Migrasi baru tabel `user_device_tokens`:
  - `id`, `user_id` (FK), `fcm_token` (string unique), `platform` (`android`/`ios`), `device_name`, `last_used_at`, `timestamps`.
- Trigger FCM dikirim melalui Queue Job saat:
  - Ada tiket servis baru masuk (untuk teknisi & admin).
  - Ada pesan WA pelanggan yang memerlukan intervensi manusia (*Human Handoff*).
  - Status servis disetujui pelanggan via Bot WA.

---

## 5. Panduan Integrasi Sisi Flutter (Best Practices)

1. **HTTP Client (`dio`) & Auth Interceptor**:
   - Selalu sertakan header `Accept: application/json` dan `Authorization: Bearer <token>`.
   - Pasang `InterceptorsWrapper` pada `onError`: jika menerima status `401` atau `403` dengan `error_code: "ACCOUNT_INACTIVE"`, otomatis hapus token dari `flutter_secure_storage` dan navigasikan ke `LoginPage`.
2. **Upload Foto Multipart (Update Data)**:
   - Di PHP/Laravel, request `PUT` dengan `multipart/form-data` sering tidak terbaca payload-nya oleh PHP. Gunakan `POST` ke endpoint update dengan menyertakan field `_method: "PUT"` di dalam `FormData`.
3. **Koneksi Pengembangan Lokal (HP Fisik / Emulator)**:
   - Jalankan Laravel agar bisa diakses dari jaringan lokal:
     ```bash
     php artisan serve --host=0.0.0.0 --port=8000
     ```
   - Android Emulator: gunakan `http://10.0.2.2:8000/api/v1`.
   - HP Fisik (satu Wi-Fi): gunakan `http://<IP-LAPTOP>:8000/api/v1` atau URL HTTPS Cloudflare Tunnel (backend sudah mengaktifkan `$middleware->trustProxies(at: '*')`).
4. **Penanganan Angka Moneter**:
   - Seluruh angka rupiah dari backend dikirim sebagai numerik murni (`int`/`double`), pemformatan `Rp X.XXX.XXX` dilakukan di layer UI Flutter menggunakan package `intl` (`NumberFormat.currency(locale: 'id_ID', symbol: 'Rp ', decimalDigits: 0)`).

