# 📝 Catatan Riwayat Revisi & Pengerjaan (Changelog)

Dokumen ini mencatat setiap perubahan, perbaikan bug, penyesuaian logika bisnis, dan instruksi revisi (baik dari evaluasi mandiri maupun masukan dosen pembimbing/stakeholder).

---

### [2026-12-04] - Perbaikan Logika Biaya, Data Dinamis & Layout PDF Nota Servis Termal 80mm (`service_receipt.blade.php`)
- **Kategori**: Layanan Servis, PDF Nota Termal 80mm & Integritas Informasi Pelanggan
- **Masalah yang Diperbaiki**:
  1. Nota berstatus **LUNAS (`taken`)** sebelumnya masih menghitung `cost - dp` dan menampilkan **`SISA TAGIHAN`** sebesar pelunasan.
  2. Nota berstatus **Batal / Dikembalikan (`cancelled` / `returned`)** salah fallback ke `estimated_cost` saat batal gratis (`final_cost = 0`), tidak menampilkan rincian **Refund DP** maupun **Biaya Cek**, serta melabeli petugas penyerahan dengan `Penerima / Kasir` (`createdBy`).
  3. Header toko (nama, alamat, dan nomor WA `0812-3456-7890`) masih hardcode dan tidak sinkron dengan `StoreSetting`.
  4. Rincian **Sparepart Terpasang** tidak muncul di PDF, status garansi **VOID** tidak dicek, tinggi kertas dikunci `600pt` (rawan pecah ke halaman 2), dan kolom nominal belum memakai `white-space: nowrap`.
- **Perubahan yang Dilakukan**:
  - Memperbarui [service_receipt.blade.php](file:///home/penofahmi/Projects/anugerah-computer/resources/views/pdf/service_receipt.blade.php):
    - Memisahkan logika rincian biaya secara tegas untuk 3 kondisi: **Lunas (`taken`)** dengan stempel `STATUS PEMBAYARAN: LUNAS` & `SISA TAGIHAN: Rp 0`, **Batal/Dikembalikan (`cancelled`/`returned`)** dengan rincian `Biaya Pengecekan`, `DP Awal`, `Refund DP`, dan stempel status pengembalian, serta **Servis Aktif** (termasuk deteksi `"Menunggu Cek"` & `"Klaim Garansi"`).
    - Mengambil identitas toko secara dinamis dari `StoreSetting`, menampilkan daftar `spareParts` terpasang, metode bayar (`Tunai`/`Transfer Bank`/`QRIS`), tanggal bahasa Indonesia (`Tgl Masuk` & `Tgl Diambil/Kembali`), pengecekan garansi `void`, akses relasi null-safe, serta CSS thermal 80mm yang rapi (`nowrap` pada angka Rupiah).
  - Menambahkan helper terpusat `ServiceOrderService::buildReceiptPdf()` dengan eager-loading lengkap (`withTrashed`, `spareParts`, `transactions`, `warranty`) dan **kalkulasi tinggi kertas dinamis** (`540pt`–`1200pt`), lalu menggunakannya pada `ServiceOrderController::printTicketPDF`, `Api\V1\ServiceOrderController::receiptPdf`, dan `SendFinalReceiptPdf`.
- **Dampak**: Seluruh nota PDF servis (cetak langsung, API mobile, maupun pengiriman otomatis ke WhatsApp) kini akurat 100% di semua status, rapi di kertas termal 80mm, dan tidak membingungkan pelanggan.

---

### [2026-12-04] - Penyempurnaan Menyeluruh Modul Keuangan Web (Arus Kas, Laba Rugi, RBAC Kasir, Export/PDF & Akurasi Laci Kas)
- **Kategori**: Modul Keuangan (Finance), RBAC, Pelaporan & Akurasi Pembukuan
- **Perubahan yang Dilakukan**:
  1. **RBAC & Akses Kasir (`routes/web.php`, `resources/js/components/dashboard/app-sidebar.tsx`)**:
     - Memberikan akses menu **Arus Kas Harian (`/finance/cashflow`)** kepada role **`pegawai` (Kasir)** untuk mencatat transaksi manual operasional, memantau saldo laci kas saat tutup toko, serta export Excel & cetak PDF.
     - Membatasi aksi **Edit/Hapus transaksi manual** serta akses penuh **Laporan Laba Rugi (`/finance/profit-loss`)** khusus untuk **`administrator`**.
  2. **Arus Kas Harian Lengkap (`app/Http/Controllers/Finance/CashflowController.php`, `resources/js/pages/finance/cashflow/list.tsx`, `cashflow-form-modal.tsx`, `cashflow-table.tsx`)**:
     - **Input Transaksi Manual**: Modal tambah & edit transaksi manual untuk `operasional_toko` (pengeluaran) dan `pendapatan_lain` (pemasukan) dengan detail keterangan wajib + quick-tag chips (Listrik, Internet, Gaji, ATK, Kebersihan, dll.), pilihan metode bayar (`Tunai`, `Transfer`, `QRIS`), dan tanggal/jam transaksi.
     - **Proteksi Integritas Akuntansi**: Transaksi otomatis dari Servis, POS, maupun Trade-In dikunci (`read-only`) di Arus Kas agar tidak merusak kesesuaian nota/stok; penghapusan manual oleh admin menggunakan konfirmasi `AlertDialog`.
     - **Filter Lengkap & Dinamis**: Preset periode (`Semua`, `Hari Ini`, `7 Hari`, `Bulan Ini`), rentang tanggal kustom (`date_from`–`date_to`), pencarian keterangan/petugas, filter tipe, kategori, dan metode pembayaran.
     - **Kartu Ringkasan Laci Kas**: 4 KPI dinamis mengikuti filter aktif termasuk perbandingan **Cek Laci Tunai (`cash_net`) vs Rekening/QRIS (`non_cash_net`)**.
  3. **Laporan Laba Rugi Interaktif (`app/Http/Controllers/Finance/ProfitLossController.php`, `resources/js/pages/finance/profit-loss/report.tsx`, `profit-loss-table.tsx`)**:
     - Menambahkan **Pemilih Tahun (`available_years`)**, 4 KPI utama (**Total Pemasukan**, **Total Pengeluaran**, **Laba/Rugi Bersih**, **Profit Margin %**).
     - Menambahkan **Grafik Bar Perbandingan Pemasukan vs Pengeluaran (12 Bulan)** dengan tooltip Rupiah.
     - Menambahkan **Breakdown per Kategori** 2 kolom (**Sumber Pendapatan** vs **Rincian Beban & Pengeluaran**) lengkap dengan jumlah transaksi dan bar proporsi persentase.
     - Memperbarui tabel 12 bulan lengkap dengan kolom margin per bulan dan baris ringkasan **`TOTAL TAHUN`**.
  4. **Export Excel (CSV UTF-8 BOM) & Cetak PDF A4 (`resources/views/pdf/cashflow_report.blade.php`, `profit_loss_report.blade.php`)**:
     - Menyediakan tombol **Export Excel** dan **Cetak PDF** (DomPDF A4) pada Arus Kas (mengikuti filter aktif) maupun Laporan Laba Rugi (per tahun terpilih).
  5. **Akurasi Sumber Dana di Trade-In & Pengadaan Stok**:
     - Menghapus hardcode `'payment_method' => 'cash'` dan menambahkan pemilih **`Tunai` / `Transfer` / `QRIS`** pada `TradeInController` + `trade-in-form-modal.tsx` serta `ProcurementController` + `procurement-form.tsx`.
- **Dampak**: Pembukuan toko kini operasional 100% dari ujung ke ujung—kasir bisa mencatat biaya harian & mencocokkan uang fisik laci kas dengan akurat, sementara pemilik toko memperoleh laporan Laba Rugi visual per tahun dan dokumen Excel/PDF siap arsip.

---

### [2026-12-04] - Tata Ulang Layout Dashboard Utama & Grafik Terpadu Multi-Metrik dengan Filter Interaktif
- **Kategori**: Dashboard Utama, Visualisasi Data & UX Eksekutif
- **Perubahan yang Dilakukan**:
  1. **Agregasi Multi-Metrik Sinkron (`app/Services/DashboardService.php`)**:
     - Memperluas kueri time-series (per jam / 7 hari / harian / 12 bulan) untuk menggabungkan metrik keuangan & operasional secara serempak: `income` (Pemasukan), `expense` (Pengeluaran), `service_revenue` (Pendapatan Servis), `pos_sales` (Penjualan POS), `profit` (Laba Bersih), `service_in` (Servisan Masuk), `service_done` (Servisan Selesai), dan `pos_count` (Jumlah Transaksi POS).
     - Memperkaya kartu KPI `stats` dengan rincian `service_revenue`, `pos_sales`, `service_in`, `service_done`, dan `pos_count` pada periode terpilih.
  2. **Satu Grafik Terpadu dengan Filter Metrik (`resources/js/components/dashboard/finance-trend-chart.tsx`)**:
     - Mengubah grafik dari `BarChart` biasa menjadi **`ComposedChart` Dual Y-Axis** (Sumbu Y Kiri untuk Rupiah, Sumbu Y Kanan untuk Jumlah Unit/Transaksi — otomatis menyesuaikan metrik yang aktif).
     - Menambahkan **4 Preset Mode Cepat**: `Ringkasan`, `Keuangan`, `Operasional`, dan `Semua`.
     - Menambahkan **8 Chip Filter Multi-Pilih** sehingga user bisa menyalakan/mematikan metrik secara bebas (`Pemasukan`, `Pengeluaran`, `Omset Servis`, `Penjualan POS`, `Laba Bersih`, `Servis Masuk`, `Servis Selesai`, `Trx POS`) lengkap dengan ringkasan total metrik aktif di bagian bawah grafik dan tooltip pintar (Rp vs Unit/Trx).
  3. **Tata Ulang Hierarki Layout (`resources/js/pages/dashboard.tsx`)**:
     - Menghapus duplikasi filter periode (kini 1 kontrol periode global bersih di header).
     - Susunan vertikal eksekutif: **Header + Filter Periode → 4 Kartu KPI (dengan sub-rincian Servis & POS) → Grafik Utama Full-Width 12 Kolom → Panel Bawah 2 Kolom Seimbang (7:5 untuk AI Business Insight + Quick Actions | Distribusi Status Servis)**.
  4. **Penyempurnaan `ServiceStatusChart`**:
     - Menampilkan angka **Total Nota** tepat di tengah donut chart serta daftar legend terstruktur 2-kolom dengan angka per status.
- **Dampak**: Dashboard utama jauh lebih bersih, informatif, tidak terasa sempit, dan memungkinkan pemilik toko membandingkan tren uang masuk/keluar sekaligus volume servisan masuk & transaksi POS dalam satu grafik yang dapat difilter bebas.

---

### [2026-12-04] - Penerapan Standarisasi UI/UX Global: Pagination (`10/25/50/100/Semua`) & Rule of 2 + More Options (`⋯`)
- **Kategori**: Standarisasi UI/UX & Konsistensi Komponen Web
- **Perubahan yang Dilakukan**:
  1. **Standar Paginasi Backend Terpusat (`app/Http/Controllers/Controller.php`)**:
     - Menambahkan helper `resolvePerPage()` & `resolvePerPageParam()` dengan default seragam **`10` baris**, opsi `10`, `25`, `50`, `100`, dan `all` (batas pengaman `1.000` baris).
     - Diterapkan ke seluruh 12 controller web (`ServiceOrder`, `Warranty`, `Pegawai`, `Trash`, `Customer`, `Product`, `SparePart`, `Procurement`, `TradeIn`, `OnlineBooking`, `Cashflow`, `Log`).
  2. **Komponen Global `Pagination` (`resources/js/components/ui/pagination.tsx`)**:
     - Tetap menampilkan footer ringkasan *"Menampilkan X - Y dari Z data"* + dropdown pemilih **`10 / 25 / 50 / 100 / Semua`** otomatis membaca & menjaga parameter URL aktif.
     - Memasang `<Pagination />` di `CashflowTable`, `TradeInTable`, `OnlineBookingTable` (sebelumnya hilang!), mengganti pagination duplikat di `WarrantyTable`, dan menghapus dropdown `per_page` duplikat dari 6 filter bar atas (`ServiceFilters`, `PegawaiList`, `TrashFilters`, `CustomerFilters`, `WarrantiesIndex`, `LogList`).
  3. **Penerapan *Rule of 2 + More Options (`⋯`)* & Konsistensi Tombol**:
     - **`PegawaiTable`**: Dirapikan dari 4 tombol berjejer menjadi 1 tombol utama (`Edit Data`) + dropdown `⋯` (`Reset Password`, `Nonaktifkan/Aktifkan Akun`, `Hapus Akun`).
     - **`WarrantyTable`**: Dirapikan menjadi 1 tombol utama (`Klaim Garansi`) + dropdown `⋯` (`Lacak Nota Servis`, `Hanguskan (Void)`) serta mengeliminasi font mikroskopis `9px`/`10px`.
     - **`TrashTable`**: Diseragamkan ke gaya icon button (`h-8 w-8`) + tooltip (Hijau `Pulihkan`, Merah `Hapus Permanen`).
     - **`TestimonialIndex`**: Menambahkan `AppLayout` yang hilang, flash toast handler, dropdown `⋯` untuk hapus, dan mengganti `window.confirm` browser dengan `AlertDialog`.
- **Dampak**: Seluruh tabel web kini tampil seragam, rapi, bebas salah klik aksi destruktif, dan mendukung pengaturan jumlah baris yang konsisten dari satu tempat.

---

### [2026-12-04] - Penetapan Standarisasi UI/UX, Jumlah Baris Tabel (`per_page`) & Aturan Tombol Aksi Web
- **Kategori**: Standarisasi UI/UX & Konsistensi Komponen Web
- **Temuan Audit Inkonstistensi**:
  1. Default baris tabel berbeda-beda antar modul (`5` di Pegawai & Sampah, `10` di Servis/Garansi/Inventaris, `15` di Cashflow/Logs), sebagian modul belum punya selector `per_page`, dan opsi `all` berisiko membebani performa.
  2. Pola tombol aksi baris tabel tidak seragam (di `PegawaiTable` 4 ikon berjejer langsung tanpa dropdown, di `TrashTable` mencampur tombol teks & ikon merah, sedangkan `ServiceTable` sudah memakai pola 2 ikon + `MoreHorizontal`).
  3. Header halaman dan padding antar modul masih bervariasi.
- **Standar yang Ditetapkan ([`docs/STANDAR_UI_UX.md`](./STANDAR_UI_UX.md))**:
  1. **Pagination & Baris**: Default seragam **`10` baris** (opsi `10`, `25`, `50`, `100`, batas aman max `100` tanpa `all`), dengan pemilih baris terintegrasi di footer `Pagination`.
  2. **Rule of 2 + More Options (`⋯`)**:
     - Total aksi $\le 2$ → tampilkan langsung semua tombol ikon + tooltip.
     - Total aksi $\ge 3$ → tampilkan maksimal **2 tombol aksi paling sering dipakai**, sisanya + aksi destruktif (`Hapus`, `Void`, `Reset Password`, `Nonaktifkan`) masuk ke dropdown `MoreHorizontal` (`⋯`).
  3. **Standar Gaya Tombol, Semantik Warna, Tipografi (min `text-xs`), dan Ukuran Modal**.
- **Dampak**: Seluruh pengembangan dan perapihan modul web kini memiliki pedoman tunggal yang konsisten dan profesional.

---

### [2026-12-01] - Implementasi Backend REST API v1 Fase 1 (`/api/v1`) & Postman Collection Siap Uji
- **Kategori**: Backend Mobile API (Flutter), Keamanan Sanctum/RBAC & Pengujian Postman
- **Perubahan yang Dilakukan**:
  1. **Pondasi API & Keamanan (`MOB-01`)**:
     - Membuat `app/Traits/ApiResponse.php` untuk menyeragamkan respons JSON (`success`, `message`, `data`, `meta`, `errors`, `error_code`).
     - Menambahkan trait `Laravel\Sanctum\HasApiTokens` ke `app/Models/User.php`.
     - Merefaktor `app/Http/Middleware/CheckUserIsActive.php` agar mendukung mode Web (session) dan API stateless (langsung mencabut token Sanctum + mengembalikan JSON `403 ACCOUNT_INACTIVE`).
     - Menambahkan Global JSON Exception Handler pada `bootstrap/app.php` untuk seluruh rute `/api/*` (`401`, `403`, `404`, `422`, `429`).
  2. **Shared Service Layer & API Resources (`MOB-03`)**:
     - Mengekstrak `app/Services/DashboardService.php` (kini digunakan bersama oleh Web `DashboardController` dan Mobile `Api\V1\DashboardController`) serta `app/Services/ServiceOrderService.php` (registrasi servis + DP, update operasional/penuh, `syncServiceFinancials` idempoten & reversible, garansi, attach/detach sparepart).
     - Membuat 5 API Resource di `app/Http/Resources/V1/`: `UserResource`, `ServiceOrderResource`, `WarrantyResource`, `TransactionResource`, `NotificationResource`.
  3. **Controller & Routing `/api/v1` (`MOB-02`, `MOB-04`, `MOB-05`, `MOB-06`, sebagian `MOB-08`/`MOB-09`)**:
     - `Api\V1\AuthController`: Login (Bearer Token + roles), `me`, `logout`, update profil & password.
     - `Api\V1\DashboardController`: Dashboard multi-periode (`today`/`week`/`month`/`year`) dengan proteksi angka keuangan berdasarkan role + AI Business Insight.
     - `Api\V1\ServiceOrderController`: Daftar servis, Kanban grouped, CRUD, attach/detach sparepart, trigger WA, download PDF 80mm, JSON struk thermal printer, autocomplete pelanggan.
     - `Api\V1\WarrantyController`: List, Void (Admin/Pegawai), Claim (buat nota Rp 0).
     - `Api\V1\FinanceController`: Cashflow (Admin/Pegawai) dan Profit & Loss (Administrator only).
     - `Api\V1\ChatController`, `NotificationController`, `InventorySearchController`.
     - Pendaftaran seluruh endpoint terproteksi RBAC di `routes/api.php` beserta `Broadcast::routes` Sanctum untuk Reverb WebSocket.
  4. **Postman Collection v2.1**:
     - Membuat [`docs/postman/anugerah-computer-api-v1.postman_collection.json`](./postman/anugerah-computer-api-v1.postman_collection.json) lengkap dengan skrip otomatis penyimpan `{{token}}` & `{{service_id}}` serta 3 skenario login role (`administrator`, `pegawai`, `teknisi`) untuk pengujian RBAC langsung di Postman.
- **Catatan Eksekusi Terminal**: Jalankan `composer require laravel/sanctum && php artisan vendor:publish --provider="Laravel\Sanctum\SanctumServiceProvider" && php artisan migrate` pada direktori proyek sebelum mulai menguji di Postman.

---

### [2026-12-01] - Penyusunan PRD Aplikasi Mobile (Flutter) & Spesifikasi Teknis Backend REST API (`/api/v1`)
- **Kategori**: Perencanaan Arsitektur, Mobile API & Dokumentasi
- **Latar Belakang**: Rencana ekspansi dashboard operasional toko ke platform mobile menggunakan **Flutter** untuk 3 peran (`administrator`, `teknisi`, `pegawai`) yang berbagi satu backend Laravel 13.
- **Dokumen yang Dibuat & Diperbarui**:
  1. **[`docs/PRD_MOBILE_FLUTTER.md`](./PRD_MOBILE_FLUTTER.md)**:
     - Merumuskan arsitektur tingkat tinggi (Flutter ↔ Laravel 13 REST API `/api/v1` + Reverb WebSocket + FCM).
     - Menetapkan **Matriks Hak Akses Role (RBAC)** terperinci untuk `administrator`, `pegawai` (Kasir), dan `teknisi`.
     - Merinci alur layar & spesifikasi fungsional seluruh modul (Auth, Dashboard & AI Insight, Servis & Kanban dengan proteksi DP/Pelunasan/Refund/Rollback, Garansi, POS/Trade-In, Inventaris, Keuangan, CRM & Live Chat WA, serta Panel Admin).
     - Menyusun roadmap implementasi 3 fase yang terukur.
  2. **[`docs/API_SPEC_MOBILE.md`](./API_SPEC_MOBILE.md)**:
     - Mendokumentasikan 6 persiapan pondasi backend wajib: instalasi `laravel/sanctum`, trait `HasApiTokens`, refactor `CheckUserIsActive` agar stateless-safe (JSON `403` + revoke token), Global JSON Exception Handler di `bootstrap/app.php`, ekstraksi *Shared Service Layer* (`app/Services/`), serta standar *Full URL* gambar & Reverb auth.
     - Menetapkan standar amplop JSON (`success`, `message`, `data`, `meta`, `errors`) serta kontrak enum baku (`ServiceStatus`, `TransactionType`, `TransactionCategory`, `PaymentMethod`).
     - Menyusun katalog lengkap seluruh endpoint `/api/v1/*`, payload contoh, channel Reverb, skema FCM, dan panduan integrasi `Dio` di Flutter.
  3. **Pembaruan Indeks & Tracker**: Mendaftarkan kedua dokumen di `docs/README.md` dan menambahkan daftar checklist modul **Mobile API (`MOB-01` s/d `MOB-12`)** di `docs/PROGRESS_TRACKER.md`.
- **Dampak**: Pengembangan backend API dan aplikasi Flutter kini memiliki cetak biru (*blueprint*) tunggal yang jelas, terarah, dan bebas ambiguitas antar-modul.

---

### [2026-11-14] - Perbaikan Pembukuan Pelunasan vs DP di Arus Kas & Penyempurnaan UI Kasir Penyerahan Unit
- **Kategori**: Integritas Keuangan & Antarmuka Kasir (UI/UX)
- **Masalah yang Ditemukan (Root Causes)**:
  1. **Input Rancu "Uang Muka / Dibayar" di Modal Selesai**: Pada modal proses servis (`service-process-modal.tsx`), ketika servisan selesai dan siap diserahkan, terdapat kolom input bertuliskan "Uang Muka / Dibayar" yang terikat ke state `down_payment`.
  2. **Salah Tafsir Kasir**: Kasir mengira kolom tersebut adalah tempat mengetik "Uang yang dibayar pelanggan saat ambil unit" (misal Rp 700.000). Kasir mengetik Rp 700.000 ke kolom itu.
  3. **Efek Fatal di Arus Kas**: Nilai `down_payment` berubah menjadi Rp 700.000 sehingga sisa tagihan pelunasan dihitung Rp 0 (`final_cost - down_payment = 0`). Akibatnya, seluruh nominal Rp 700.000 dibukukan di sistem sebagai kategori `dp_servis` (Uang Muka), bukan `pelunasan_servis`.
  4. **Studi Kasus Data Riil**: Pada nota `SRV-20261110-001` (Order ID: 2), transaksi ID 4 tercatat sebagai `dp_servis` Rp 700.000 saat unit diambil, padahal pelanggan tidak ada DP awal dan melunasi penuh di akhir.
  5. **Kurangnya Kejelasan Visual di Buku Kas**: Di halaman `/finance/cashflow`, kolom kategori transaksi masih berupa teks mentah tanpa penanda visual, sehingga kasir/owner sulit membedakan secara instan transaksi DP vs Pelunasan vs Refund.
- **Perubahan yang Dilakukan**:
  1. **Pemisahan Tegas DP vs Pelunasan di Modal Selesai (`service-process-modal.tsx`)**:
     - Menghapus input rancu `Uang Muka / Dibayar` dari panel selesai.
     - Biaya Akhir Perbaikan dan Uang Muka (DP) Awal ditampilkan secara rapi dan read-only (dengan tombol `[Koreksi DP]` jika kasir memang perlu mengoreksi DP pendaftaran).
     - Menambahkan **Kotak Tagihan Pelunasan (Kasir Directive)** berlatar hijau terang (*Emerald*) yang otomatis menghitung sisa tagihan (`Tagihan Pelunasan (Kas Masuk): Rp X`) dengan instruksi eksplisit: *"✓ Saat tombol 'Serahkan Unit' ditekan, nominal Rp X otomatis dibukukan sebagai Pelunasan Servis (LUNAS) di Buku Kas."*
     - Menangani kondisi jika DP sudah lunas (`remaining === 0`) atau kelebihan DP (`remaining < 0`).
     - Menyediakan pilihan metode bayar pelunasan (Tunai, Transfer, QRIS).
     - Tombol aksi penyerahan dipertegas menjadi `"Serahkan Unit & WA (Lunas)"`.
  2. **Rincian Finansial Lengkap di Status Diambil (`taken`)**:
     - Pada kartu status `taken`, modal menampilkan ringkasan struk pelunasan lengkap: Total Biaya, DP Awal, dan Pelunasan Saat Diambil.
  3. **Penyempurnaan Formulir Edit Lengkap (`service-detail-form.tsx`)**:
     - Melabeli kolom secara presisi sebagai `"Uang Muka (DP) Awal"`.
     - Memberikan helper text dinamis yang memperlihatkan nilai pelunasan saat unit diambil.
  4. **Penyempurnaan Visual Badge di Buku Kas (`cashflow-table.tsx`)**:
     - Menambahkan helper `getCategoryBadge` dengan warna representatif:
       - `dp_servis` -> 🔵 Badge Biru `[DP Servis]`
       - `pelunasan_servis` -> 🟢 Badge Hijau Emerald `[Pelunasan Servis]`
       - `pengembalian_dana` -> 🔴 Badge Merah Rose `[Refund Pelanggan]`
       - `biaya_pengecekan` -> 🟡 Badge Kuning Amber `[Biaya Cek (Batal)]`
       - `penjualan_kasir` -> 🟣 Badge Ungu `[Penjualan POS]`
       - `pembelian_bekas` -> 🔵 Badge Indigo `[Beli Laptop Bekas]`
       - `pembelian_stok_sparepart` -> 🟠 Badge Oranye `[Stok Sparepart]`
       - `operasional_toko` -> ⚫ Badge Abu-abu `[Operasional Toko]`
  5. **Koreksi Data Riil di Database**:
     - Memperbaiki data nota `SRV-20261110-001` (Order ID: 2): mengembalikan `down_payment = 0` dan mengoreksi transaksi ID 4 menjadi kategori `pelunasan_servis` senilai Rp 700.000.
- **Dampak**: Pembukuan di Buku Kas 100% akurat: DP tercatat sebagai DP Servis saat pendaftaran, dan pelunasan tercatat sebagai Pelunasan Servis saat unit diambil. Kasir tidak akan keliru menginput data, dan laporan kas harian mudah dipantau.

---

### [2026-11-14] - Implementasi Alur Pembatalan Fleksibel & Pengembalian Dana (Refund DP) Kasir
- **Kategori**: Alur Bisnis Servis & Integritas Keuangan Kasir
- **Kebutuhan Bisnis (Konteks Toko Pontianak)**:
  - Pembatalan servis memiliki alur fleksibel: kadang gratis (bebas biaya Rp 0), kadang dikenakan biaya pengecekan/analisa teknisi (*checking fee*).
  - Jika pelanggan pernah membayar Uang Muka (DP), pengembalian dana harus fleksibel:
    1. **Kembalikan DP Penuh (100% Refund)**: Kasir mengembalikan seluruh DP ke pelanggan.
    2. **Potong Biaya Cek, Sisa Dibalikkan (Refund Sebagian)**: DP dipotong biaya cek, selisihnya dikembalikan ke pelanggan.
    3. **DP Hangus / Tanpa Refund (Refund Rp 0)**: DP hangus atau dianggap biaya pengecekan, kasir tidak mengeluarkan uang.
    4. **Biaya Cek Melebihi DP**: Pelanggan membayar sisa kekurangan biaya cek kepada kasir.
  - Kasir membutuhkan instruksi fisik yang jelas dan mencolok di antarmuka agar tidak bingung apakah harus mengeluarkan uang kas dari laci (*Kas Keluar / Refund*) atau menerima uang dari pelanggan (*Kas Masuk / Biaya Cek*).
- **Perubahan yang Dilakukan**:
  1. **Backend Validation (`app/Http/Requests/UpdateServiceOrderRequest.php`)**:
     - Menambahkan aturan validasi `'refund_amount' => ['nullable', 'numeric', 'min:0']`.
     - Mengecualikan validasi batas DP (`down_payment <= maxCost`) untuk status `CANCELLED` dan `RETURNED` agar tidak memblokir pembatalan servis yang biaya akhirnya Rp 0.
     - Memperluas matriks transisi status (`after()` hook) agar pegawai/teknisi dapat membatalkan servis dari semua status aktif (`WAITING_CHECKING`, `WAITING_APPROVAL`, `APPROVED`, `IN_PROGRESS`, `COMPLETED`), memproses pengembalian unit (`RETURNED`), serta melakukan *rollback* status jika terjadi salah klik.
  2. **Logika Pembukuan Kas Idempoten (`ServiceOrderController::syncServiceFinancials`)**:
     - Menambahkan parameter `refundAmount`.
     - Jika status `RETURNED` atau `CANCELLED`:
       - **Kas Keluar (Refund)**: Jika `refundAmount > 0`, sistem mencatat/memperbarui transaksi bertipe `EXPENSE` dengan kategori `TransactionCategory::REFUND`.
       - **Kas Masuk (Checking Fee)**: Jika ada biaya cek yang melebihi DP (`finalCost - downPayment > 0`), sistem mencatat transaksi bertipe `INCOME` dengan kategori `TransactionCategory::CHECKING_FEE`.
       - Mencegah *double-counting*: Nilai DP yang ditahan toko tidak dicatat ulang sebagai checking fee karena uang fisiknya sudah tercatat di kas masuk saat pendaftaran awal.
       - Otomatis menghapus transaksi pelunasan `FINAL_SERVICE`.
     - **Rollback Bersih**: Jika status diubah kembali ke status aktif (`in_progress`, `completed`, dll.), semua transaksi `REFUND`, `CHECKING_FEE`, dan garansi otomatis dihapus bersih.
  3. **Data Eager-Loading (`ServiceOrderController.php`)**:
     - Memuat relasi `transactions` pada `index()` dan `show()` untuk mengekstrak `refund_amount` tanpa kueri tambahan (N+1 safe).
  4. **Antarmuka Modal Proses Servis (`service-process-modal.tsx`)**:
     - Menambahkan state `refund_amount`.
     - Merombak total tampilan untuk status `cancelled` menjadi **Panel Penyelesaian Batal & Pengembalian Unit**:
       - Ringkasan DP yang pernah dibayar.
       - Input fleksibel Biaya Pengecekan (default Rp 0 / Bebas Biaya).
       - Tombol jalan pintas 1-klik kebijakan toko: *Refund Full (100%)*, *Potong Biaya Cek*, *DP Hangus (Rp 0)*.
       - Input manual nominal refund.
       - **Kartu Petunjuk Aksi Kasir**: Menampilkan instruksi visual besar berlatar belakang warna mencolok:
         - 🟥 **KAS KELUAR (Refund)**: "Kembalikan uang fisik ke pelanggan: Rp X"
         - 🟩 **KAS MASUK (Biaya Cek)**: "Terima pembayaran dari pelanggan: Rp X"
         - 🟦 **BEBAS BIAYA (Rp 0)**: "Tidak ada pertukaran uang kas"
       - Pilihan metode bayar kasir (Tunai, Transfer, QRIS).
       - Input catatan teknisi / alasan pembatalan.
       - Tombol aksi: "Kembalikan & WA", dropdown "Kembalikan (Tanpa WA)", dan "Lanjut Servis (Buka Kembali)".
     - Menambahkan menu **Opsi Koreksi / Rollback** pada status `taken` dan `returned` agar pegawai dapat membatalkan kesalahan klik status tanpa hambatan.
  5. **Formulir Edit Lengkap (`service-detail-form.tsx`)**:
     - Menambahkan input "Pengembalian Dana (Refund DP)" yang otomatis muncul saat status diubah ke `cancelled` atau `returned`.
     - Mengubah label `final_cost` menjadi "Biaya Pengecekan" ketika berada pada status batal.
- **Dampak**: Alur pembatalan servis toko di Pontianak terlayani secara 100% fleksibel, kasir memiliki panduan visual fisik yang presisi tanpa risiko salah hitung kas, dan pembukuan uang masuk/keluar di sistem sinkron sempurna dengan laci kasir riil.

---

### [2026-11-14] - Audit & Perbaikan Menyeluruh Alur Servis & Pembukuan Kas Masuk
- **Kategori**: Alur Bisnis Servis & Integritas Keuangan
- **Masalah yang Ditemukan (Root Causes)**:
  1. **Uang Muka (DP) Tidak Pernah Masuk Buku Kas**: Saat penerimaan servis di awal (`store`), nilai DP tersimpan di data servis tetapi `Transaction` kas masuk tidak dibuat sama sekali. Uang fisik ada di laci, tapi laporan kas harian 0.
  2. **Pelunasan Menghitung Biaya Penuh (Double Count DP)**: Saat status diubah ke `taken`, sistem mencatat transaksi sebesar `final_cost` penuh, padahal pelanggan hanya membayar sisa tagihan (`final_cost - down_payment`).
  3. **Duplikasi Transaksi Akibat Salah Klik Status**: Jika pegawai salah klik status menjadi `taken`, transaksi dicatat. Saat diedit kembali ke status belum diambil (`completed`/`in_progress`), transaksi tidak dihapus. Ketika unit benar-benar diambil nanti, transaksi dibuat ulang (tercatat 2x lipat/fiktif).
  4. **Edit Nominal Tidak Memperbarui Transaksi**: Jika unit sudah berstatus `taken` lalu nominal biaya diperbaiki, transaksi lama tidak diperbarui sehingga buku kas tidak cocok dengan nota.
  5. **Crash Fatal pada Servis Batal (`RETURNED`)**: Pemanggilan `TransactionCategory::OTHER_INCOME` memicu fatal error karena enum tersebut belum dideklarasikan di `TransactionCategory.php`.
  6. **Metode Pembayaran Hilang di Modal**: Di `service-process-modal.tsx`, pilihan metode bayar (Tunai/Transfer/QRIS) tidak diteruskan ke payload request sehingga selalu jatuh ke default 'cash'.
- **Solusi & Perubahan yang Dilakukan**:
  1. **Enum `TransactionCategory`**: Menambahkan enum `CHECKING_FEE` ('biaya_pengecekan') dan `OTHER_INCOME` ('pendapatan_lain').
  2. **Pencatatan DP Otomatis di Pendaftaran Awal (`store`)**: Jika ada DP saat registrasi servis, sistem langsung mencatat transaksi `DP_SERVICE`. Formulir frontdesk juga dilengkapi pilihan metode bayar DP (Tunai, Transfer, QRIS).
  3. **Mekanisme `syncServiceFinancials` (Idempoten & Reversible)**:
     - **DP Sinkron**: Otomatis memperbarui atau membuat transaksi DP jika ada perubahan DP saat perbaikan.
     - **Pelunasan Presisi**: Saat `taken`, transaksi `FINAL_SERVICE` yang dicatat HANYA sisa tagihan riil (`max(0, final_cost - down_payment)`).
     - **Rollback Otomatis saat Salah Klik**: Jika status diubah mundur dari `taken`/`returned` ke status aktif, transaksi pelunasan/checking fee **otomatis dihapus**, garansi yang terlanjur terbit **otomatis dihapus**, status penyerah unit di-reset, dan lokasi unit dikembalikan menjadi di toko (`is_unit_left_at_store = true`).
     - **Sinkronisasi Edit Nominal**: Jika biaya akhir diedit saat unit sudah berstatus `taken`, nominal transaksi yang ada langsung diperbarui (tidak membuat transaksi baru).
  4. **Pencegahan Duplikasi Garansi**: Garansi menggunakan pengecekan `updateOrCreate` pada record yang sudah ada.
  5. **Payload Frontend**: Memperbaiki `service-process-modal.tsx` agar meneruskan `payment_method` dengan benar.
- **Dampak**: Pembukuan kas toko 100% presisi, tidak ada lagi selisih uang masuk di kasir, dan pegawai bebas mengedit/memperbaiki salah klik tanpa merusak laporan keuangan.

---

### [2026-11-09] - Pembaruan Dashboard: Filter Arus Kas & Eliminasi Widget Tidak Perlu
- **Kategori**: Dashboard & Visualisasi Keuangan
- **Perubahan yang Dilakukan**:
  1. **Eliminasi Widget Sesuai Arahan**:
     - Menghapus widget **Stok Menipis** (`LowStockWidget`) dan **Servisan Terbaru** (`RecentServicesWidget`) dari tampilan dashboard utama (`resources/js/pages/dashboard.tsx`).
     - Mengeliminasi kueri database `$lowStockSpareparts` dan `$recentServices` pada `app/Http/Controllers/DashboardController.php` untuk efisiensi beban kerja server.
  2. **Implementasi Filter Arus Kas Multi-Periode**:
     - Menambahkan filter periode `period`: `today` (Hari Ini), `week` (7 Hari / Minggu Ini), `month` (Bulan Ini), dan `year` (Tahun Ini) pada `DashboardController.php`.
     - Keempat kartu KPI utama (Total Pemasukan, Total Pengeluaran, Arus Kas Bersih / Laba, dan Servis Berjalan) kini dinamis dan responsif mengikuti rentang periode yang dipilih.
  3. **Penyempurnaan Grafik Arus Kas (`FinanceTrendChart`)**:
     - Menyediakan tombol pemilih periode interaktif di bagian atas dashboard dan header kartu grafik.
     - Agregasi data grafik otomatis menyesuaikan rentang waktu:
       - **Hari Ini**: Distribusi per jam operasional toko (08:00 - 21:00).
       - **Minggu Ini**: Distribusi 7 hari terakhir (hari & tanggal).
       - **Bulan Ini**: Distribusi harian sepanjang bulan berjalan (tanggal 1 s/d akhir bulan).
       - **Tahun Ini**: Distribusi 12 bulan (Januari - Desember).
     - Tooltip moneter interaktif berformat Rupiah (`Rp X.XXX.XXX`).
- **Dampak**: Tampilan dashboard lebih rapi, terfokus pada kesehatan arus kas toko, dan memudahkan owner menganalisis performa finansial secara cepat.

---

### [2026-11-09] - Audit Sistem & Inisialisasi Dokumentasi Terpusat
- **Kategori**: Dokumentasi, Routing & Bug Fix
- **Perubahan yang Dilakukan**:
  1. **Dokumentasi Terpusat**: Membentuk folder `docs/` berisi panduan master progress tracker, daftar spesifikasi fitur, catatan teknis, dan log revisi ini.
  2. **Perbaikan Case-Sensitive Middleware (`bootstrap/app.php`)**:
     - *Masalah*: Import middleware `use App\Http\Middleware\Checkuserisactive;` berpotensi memicu error *Class Not Found* pada server Linux karena perbedaan huruf besar-kecil.
     - *Solusi*: Diperbaiki menjadi `use App\Http\Middleware\CheckUserIsActive;`.
  3. **Penyelarasan Rute Garansi (`resources/js/pages/garansi/list.tsx`)**:
     - *Masalah*: Terdapat sisa pemanggilan rute `/warranties` saat melakukan reset filter dan breadcrumb, padahal rute resmi sistem adalah `/garansi`.
     - *Solusi*: Mengubah seluruh pemanggilan rute ke `/garansi`.
  4. **Pencegahan Runtime Crash pada Toast (`resources/js/pages/garansi/list.tsx`)**:
     - Menambahkan validasi keberadaan fungsi tipe toast sebelum dieksekusi agar tidak terjadi TypeError saat flash message kosong atau tidak berformat baku.
- **Dampak**: Navigasi halaman garansi stabil dan aplikasi siap dijalankan di lingkungan Linux production tanpa masalah case-sensitivity.

---

### [2026-11-07] - Integrasi Metrik Skripsi & Penyempurnaan AI Pipeline
- **Kategori**: Fitur Inti (Skripsi), Log Sistem & Chatbot
- **Perubahan yang Dilakukan**:
  1. **Halaman Log Sistem & Analitik Skripsi (`/logs`)**:
     - Menambahkan kalkulasi metrik kuantitatif evaluasi skripsi:
       - Rata-rata Skor Keyakinan (*Average Confidence Score*) FastText SVM.
       - Estimasi Penghematan Token LLM (*Token Savings*) berkat penanganan mandiri oleh NLP lokal.
       - Tingkat Otonomi Sistem (*Autonomy Rate*) = % percakapan yang selesai tanpa intervensi manusia.
     - Visualisasi distribusi intent masuk (*inbound*) dan resolver (*nlp_model*, *llm_model*, *system*, *human*).
  2. **Pipeline Hybrid AI Cerdas (`ChatbotPipeline` & `IntentHandler`)**:
     - Integrasi FastText NLP Microservice (Python) dengan ambang batas keyakinan ($\ge 0.75$).
     - Mekanisme *fallback* ke Groq LLM (`IntentAnalyzer`) untuk mengklasifikasikan intent kritis (*setuju*, *batal*, *lainnya*).
     - Agen AI Generatif (`CustomerService`) dengan panduan respons singkat (maksimal 2-3 kalimat) dan larangan halusinasi harga.
     - Penyediaan 2 tools internal bagi LLM: `CheckServiceStatus` dan `SearchServiceHistory`.
  3. **Mekanisme Anti-Echo Loop pada Webhook WhatsApp**:
     - Mencegah pesan *outbound* yang dikirimkan bot atau sistem diproses ulang sebagai pesan *inbound* baru jika diterima kembali dalam rentang waktu 15 detik.
  4. **Live Chat Global Widget (`GlobalChatWidget`)**:
     - Menambahkan widget obrolan di pojok antarmuka admin/staf untuk membaca histori chat WhatsApp pelanggan dan membalas secara langsung dari web.

---

### [2026-11-06] - Modul Kasir Retail (POS) & Pembelian Unit Bekas (Trade-In)
- **Kategori**: Modul Transaksi & Keuangan
- **Perubahan yang Dilakukan**:
  1. **Kasir POS (`/sales/pos`)**:
     - Pembangunan antarmuka kasir cepat untuk suku cadang dan produk fisik (laptop).
     - Eksekusi transaksi atomik via `DB::transaction`: mencatat `PosTransaction`, `PosTransactionItem`, memotong stok fisik gudang, dan otomatis membukukan kas masuk di tabel `transactions`.
     - Dukungan struk kasir termal langsung setelah pembayaran sukses.
  2. **Tukar Tambah / Pembelian Bekas (`/sales/trade-in`)**:
     - Formulir pembelian laptop bekas dari pelanggan dengan pencatatan spesifikasi, nomor seri, dan catatan kondisi.
     - Auto-generate kode `TRD-YYYYMMDD-XXXX` dan pencatatan kas keluar toko.

---

### [2026-11-05] - Modul Inti Servis, Papan Kanban, dan Cetak Dokumen PDF
- **Kategori**: Modul Operasional Toko
- **Perubahan yang Dilakukan**:
  1. **Manajemen Tiket Servis (`/services`) & Kanban Board (`/kanban`)**:
     - Alur lengkap status servis: *Menunggu Pengecekan* ➔ *Tunggu Konfirmasi WA* ➔ *Sedang Dikerjakan* ➔ *Selesai* ➔ *Diambil/Dikembalikan*.
  2. **Cetak Dokumen PDF**:
     - Nota digital tiket servis baru dan nota lunas menggunakan kertas kasir termal ukuran 80mm berbasis `barryvdh/laravel-dompdf`.
  3. **Otomatisasi Garansi**:
     - Pembuatan record `warranties` secara otomatis saat unit servis selesai dikerjakan atau diserahkan ke pelanggan.

