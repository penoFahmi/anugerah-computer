# 📱 Product Requirements Document (PRD)
## Aplikasi Mobile Dashboard Operasional — Anugerah Computer (Flutter)

- **Versi Dokumen**: `1.0.0`
- **Tanggal Penyusunan**: `1 Desember 2026`
- **Platform Target**: Android & iOS (Flutter)
- **Backend API**: Laravel 13 + Laravel Sanctum (`/api/v1`)
- **Pengguna Target**: `administrator`, `teknisi`, `pegawai` (Kasir / Frontdesk)
- **Dokumen Terkait**: [`API_SPEC_MOBILE.md`](./API_SPEC_MOBILE.md) | [`PROGRESS_TRACKER.md`](./PROGRESS_TRACKER.md) | [`DAFTAR_FITUR.md`](./DAFTAR_FITUR.md)

---

## 1. Ringkasan Eksekutif & Tujuan Produk

### 1.1 Latar Belakang
Sistem operasional **Anugerah Computer** saat ini telah berjalan pada platform Web (Laravel 13 + Inertia.js + React) untuk mengelola seluruh proses bisnis toko komputer: penerimaan servis, papan Kanban teknisi, kasir POS, pembelian laptop bekas (*trade-in*), stok gudang, garansi, buku kas, laporan laba rugi, hingga integrasi Live Chat WhatsApp berbasis Hybrid AI.

Untuk meningkatkan mobilitas di lapangan — khususnya bagi **Teknisi** yang bekerja di meja reparasi (memperbarui diagnosa, memasang sparepart, foto perangkat), **Pegawai/Kasir** saat melayani pelanggan secara cepat, dan **Administrator/Owner** yang ingin memantau arus kas & performa toko dari mana saja — dibutuhkan **Aplikasi Mobile Dashboard** berbasis **Flutter** yang terhubung langsung ke backend yang sama melalui REST API (`/api/v1`).

### 1.2 Tujuan Utama
1. **Satu Sumber Kebenaran (*Single Source of Truth*)**: Seluruh logika bisnis (pembukuan DP vs Pelunasan, Refund Pembatalan Fleksibel, Rollback Idempoten, pemotongan stok POS, penerbitan garansi) berjalan identik antara Web dan Mobile.
2. **Akses Berbasis Peran (*Role-Based Access Control*)**: Menyajikan menu dan hak akses sesuai peran (`administrator`, `teknisi`, `pegawai`) baik di sisi UI Flutter maupun proteksi ketat di Backend API.
3. **Kecepatan Operasional Mobile-First**: Memudahkan update status servis, pengecekan tagihan kasir, membalas WhatsApp pelanggan (*Human-in-the-loop*), dan mencetak/membagikan nota PDF atau struk thermal Bluetooth langsung dari HP.
4. **Pemantauan Real-Time**: Pemilik toko dan staf menerima pembaruan instan (notifikasi servis baru, chat WA masuk, perubahan status) melalui WebSocket (Laravel Reverb) dan Push Notification (FCM).

---

## 2. Arsitektur Tingkat Tinggi

```mermaid
flowchart LR
    subgraph Mobile["📱 Aplikasi Flutter (Android / iOS)"]
        UI["UI Layer (Role-Based Menu)"]
        State["State Management (Riverpod / Bloc)"]
        Net["Dio HTTP Client + Sanctum Interceptor"]
        WS["Reverb WebSocket + FCM Push"]
        Print["PDF Share & Bluetooth Thermal Print"]
    end

    subgraph Backend["⚙️ Backend Laravel 13 (Anugerah Computer)"]
        API["REST API /api/v1 (Sanctum + RBAC)"]
        Services["Shared Service Layer<br/>(ServiceOrder, POS, Finance, Dashboard)"]
        Reverb["Laravel Reverb Server"]
        DB[("MySQL Database")]
        WA["WA Gateway (Baileys) + Hybrid AI"]
    end

    Net <-->|JSON HTTPS + Bearer Token| API
    WS <-->|WSS / FCM| Reverb
    API --> Services
    Services --> DB
    Services --> WA
    Services --> Reverb
```

---

## 3. Profil Pengguna (*User Personas*) & Matriks Hak Akses (RBAC)

Sistem menggunakan 3 role resmi dari `spatie/laravel-permission` (`RoleSeeder.php`):

| Role | Fokus Operasional di Mobile |
| :--- | :--- |
| **`administrator`** | Pemilik / Manager toko. Akses penuh 100% ke seluruh modul finansial, operasional, manajemen pegawai, *recycle bin*, konfigurasi WhatsApp, log AI, testimoni, dan pengaturan toko. |
| **`pegawai`** | Staf Frontdesk / Kasir. Fokus menerima servis baru, serah terima & pelunasan unit, pembatalan & refund DP, kasir retail POS, *trade-in*, garansi, stok barang, buku kas harian, dan membalas Live Chat WA. |
| **`teknisi`** | Teknisi reparasi. Fokus pada daftar antrean servis, papan Kanban, diagnosa kerusakan, pemasangan/pelepasan sparepart, catatan perbaikan, serta pengecekan stok sparepart dan garansi. |

### 3.1 Matriks Hak Akses Modul Mobile

> [!IMPORTANT]
> **Aturan Keamanan Berlapis**: Flutter wajib menyembunyikan menu yang tidak sesuai role berdasarkan `user.roles` dari endpoint `/api/v1/auth/me`, **DAN** Backend API wajib memvalidasi role melalui middleware `role:...` pada setiap endpoint.

| Modul / Fitur | `administrator` | `pegawai` (Kasir) | `teknisi` | Catatan Kebijakan Akses |
| :--- | :---: | :---: | :---: | :--- |
| **Login, Logout, Profil & Ganti Password** | ✅ | ✅ | ✅ | Otomatis terblokir & logout jika `is_active = false` |
| **Dashboard KPI & Grafik Arus Kas** | ✅ Penuh | ✅ Operasional* | ✅ Antrean Servis* | *Teknisi difokuskan ke ringkasan antrean servis; angka Laba Bersih dapat dibatasi khusus Admin/Pegawai |
| **AI Copilot Analisis Bisnis** | ✅ | ✅ | ❌ | Analisis performa toko & finansial |
| **Daftar Servis & Papan Kanban** | ✅ Penuh | ✅ Penuh | ✅ Penuh | Teknisi fokus status cek/progres; Kasir fokus registrasi & serah terima |
| **Tambah Servis Baru (+ DP)** | ✅ | ✅ | ✅ | Mencatat DP otomatis ke buku kas (`dp_servis`) |
| **Proses Servis (Diagnosa, Sparepart, Selesai)** | ✅ | ✅ | ✅ | Update estimasi, pasang/copot sparepart, catatan teknisi |
| **Pelunasan (`taken`) & Batal/Refund (`returned`)** | ✅ | ✅ | ⚠️ Opsional | Disarankan dipegang Admin & Pegawai Kasir agar laci kas sinkron |
| **Rollback Status (Salah Klik)** | ✅ | ✅ | ❌ | Mencegah perubahan transaksi kas sembarangan |
| **Hapus Servis (Soft Delete)** | ✅ | ✅ | ❌ | Servis aktif/lunas tetap diproteksi dari penghapusan |
| **Cetak / Share Nota PDF & Thermal Print** | ✅ | ✅ | ✅ | PDF 80mm & JSON Struk Bluetooth |
| **Garansi (Monitor, Klaim, Void)** | ✅ | ✅ | ✅ (Lihat & Klaim) | Aksi *Void* (hanguskan garansi) idealnya Admin & Pegawai |
| **Kasir Retail (POS) & Trade-In** | ✅ | ✅ | ❌ | Pembelian & penjualan retail |
| **Antrean Booking Online** | ✅ | ✅ | ❌ | Konfirmasi/batal pesanan dari katalog publik |
| **Inventory Produk (Laptop/PC) + Upload Foto** | ✅ | ✅ | ✅ (Read-Only) | CRUD penuh untuk Admin & Pegawai |
| **Inventory Sparepart & Pengadaan** | ✅ | ✅ | ✅ (Lihat Stok) | Pengadaan (Procurement) khusus Admin & Pegawai |
| **Keuangan: Buku Kas Harian (`cashflow`)** | ✅ | ✅ | ❌ | Transaksi masuk/keluar dengan badge kategori warna |
| **Keuangan: Laporan Laba Rugi (`profit-loss`)** | ✅ | ❌ | ❌ | Informasi sensitif margin keuntungan bulanan |
| **CRM Pelanggan (Daftar & Pencarian)** | ✅ (+ Hapus) | ✅ | ✅ (Read-Only) | Hapus pelanggan (`DELETE`) khusus `administrator` |
| **Live Chat WhatsApp Pelanggan** | ✅ | ✅ | ✅ | Intervensi manual (*Human-in-the-loop* FSM) |
| **Notifikasi In-App & Push** | ✅ | ✅ | ✅ | Real-time via Reverb / FCM |
| **Manajemen Pegawai (CRUD, Status, Reset PW)** | ✅ | ❌ | ❌ | Khusus `administrator` |
| **Recycle Bin / Sampah (Restore & Force Delete)** | ✅ | ❌ | ❌ | Khusus `administrator` |
| **Config WA Gateway (QR, Status, Logout)** | ✅ | ❌ | ❌ | Khusus `administrator` |
| **Monitoring Logs & Evaluasi AI** | ✅ | ❌ | ❌ | Khusus `administrator` |
| **Manajemen Testimoni & Store Settings** | ✅ | ⚠️ Store Settings | ❌ | Sesuai `routes/web.php` |

---

## 4. Spesifikasi Fungsional & Alur Layar Flutter

### 4.1 Navigasi Utama Aplikasi (Role-Adaptive)
- **Bottom Navigation Bar** (4–5 tab utama yang cepat dijangkau ibu jari):
  - **Administrator**: `Beranda` | `Servis` | `POS / Kasir` | `Chat WA` | `Lainnya (Drawer/Menu)`
  - **Pegawai (Kasir)**: `Beranda` | `Servis` | `POS / Kasir` | `Chat WA` | `Lainnya`
  - **Teknisi**: `Beranda` | `Kanban / Servis` | `Sparepart` | `Chat WA` | `Profil`
- **AppBar Global**: Lonceng Notifikasi (dengan badge angka *unread*), indikator status koneksi (Online/Offline), dan akses cepat Profil.

---

### 4.2 Modul 1: Autentikasi & Manajemen Sesi
- **Layar Login**: Input Email & Password, tombol *show/hide password*, validasi error per-field dari API (`422`), dan pesan jelas jika akun dinonaktifkan (`403`).
- **Auto-Login & Splash Screen**: Membaca Bearer Token dari `flutter_secure_storage`, memanggil `GET /api/v1/auth/me`. Jika token valid & `is_active == true`, langsung masuk ke Beranda sesuai role; jika `401`/`403`, hapus token dan arahkan ke Login.
- **Layar Profil**: Menampilkan Nama, Email, No HP, Role Badge, ubah data profil, ganti password, tema (Light/Dark Mode), dan tombol Logout (revoke token di server).

---

### 4.3 Modul 2: Dashboard Utama & AI Copilot
- **Filter Periode Interaktif** (Chip/Segmented Button): `Hari Ini` (`today`) | `7 Hari` (`week`) | `Bulan Ini` (`month`) | `Tahun Ini` (`year`).
- **Kartu KPI Finansial** *(Admin & Pegawai)*:
  - Total Pemasukan, Total Pengeluaran, Laba Bersih / Arus Kas Bersih, dan Total Servis Berjalan.
- **Grafik Arus Kas Multi-Periode** (menggunakan `fl_chart`):
  - `today`: Grafik per jam operasional (`08:00` – `21:00`).
  - `week`: 7 hari terakhir.
  - `month`: Harian dari tanggal 1 s/d akhir bulan.
  - `year`: 12 bulan (Januari – Desember).
- **Ringkasan Antrean Servis** *(Semua Role, utama bagi Teknisi)*: Jumlah unit per status (`Menunggu Dicek`, `Menunggu Konfirmasi`, `Sedang Diperbaiki`, `Selesai Siap Diambil`).
- **Kartu AI Copilot Insight**: Menampilkan ringkasan analisis bisnis toko yang di-cache 6 jam dari `GET /api/v1/ai/business-insight`, disertai tombol *Refresh*.

---

### 4.4 Modul 3: Layanan Servis & Papan Kanban (Core Operational)
Ini adalah modul terpenting di aplikasi mobile dan **harus menjaga 100% integritas akuntansi** yang sudah diterapkan di web:

1. **Tampilan Daftar Servis & Papan Kanban**:
   - Toggle tampilan antara **List View** (dengan filter Status, Pencarian Nota/Pelanggan/Unit, *Infinite Scroll Pagination*) dan **Kanban View** (Tab/Horizontal swipe per kolom status).
   - Badge visual: Nomor Nota (`SRV-...`), status lokasi unit (`Di Toko` / `Dibawa Pulang`), label `KLAIM GARANSI`, dan ringkasan biaya/DP.
2. **Form Pendaftaran Servis Baru (`+ Servis Baru`)**:
   - *Autocomplete* pencarian pelanggan lama (`GET /api/v1/customers/search`) atau input pelanggan baru otomatis.
   - Auto-format nomor HP Indonesia (`08...` → `628...`).
   - Detail Perangkat (Kategori, Merek, Model, Keluhan Kerusakan, Checklist Kelengkapan, Checkbox Unit Dibawa Pulang).
   - Input Estimasi Biaya Awal, **Uang Muka (DP) Awal**, dan Metode Pembayaran DP (`cash`, `transfer`, `qris`).
3. **Layar / BottomSheet Proses Servis (Per Status)**:
   - Selalu menampilkan **Kartu Ringkasan Keluhan Awal & Tombol Chat WA** di bagian atas agar teknisi/kasir tidak kehilangan konteks.
   - **`waiting_checking` (Menunggu Dicek)**: Input Estimasi Biaya & Catatan Diagnosa → tombol *"Kirim Penawaran WA"* atau *"Lanjut Tanpa WA"* atau *"Batalkan"*.
   - **`waiting_approval` / `approved`**: Info kesepakatan biaya → tombol *"Disetujui Pelanggan"* / *"Mulai Kerjakan"*.
   - **`in_progress` (Sedang Diperbaiki)**:
     - Pencarian & tambah/hapus **Sparepart** secara real-time (stok habis dinonaktifkan otomatis).
     - Input **Biaya Akhir (Final Cost)** berdampingan dengan Estimasi Awal.
     - Catatan Tindakan Teknisi → tombol *"Selesai & WA"* / *"Simpan Progres"*.
   - **`completed` (Selesai & Kasir Pelunasan)**:
     - Menampilkan **Biaya Akhir** dan **DP Awal** (*read-only* dengan tombol opsional *"Koreksi DP"* — **dilarang** menyediakan input DP terbuka agar kasir tidak salah input).
     - **Kartu Instruksi Kasir (Highlight Hijau Emerald)**: Menampilkan nominal `Tagihan Pelunasan (Kas Masuk) = max(0, final_cost - dp)` secara sangat jelas. Jika sudah lunas penuh di awal, tampil kotak Biru (`SUDAH LUNAS Rp 0`).
     - Pilihan Metode Bayar Pelunasan (`Tunai`, `Transfer`, `QRIS`) & Masa Berlaku Garansi (`0`, `7`, `14`, `30`, `90` hari).
     - Tombol utama: **"Serahkan Unit & WA (Lunas)"**.
   - **`cancelled` (Pembatalan Fleksibel & Refund DP)**:
     - Input **Biaya Pengecekan** (default `Rp 0` / gratis).
     - Jika ada DP, tampilkan **3 Tombol Pintas Kebijakan Toko**: `Refund 100% (Full)`, `Potong Biaya Cek`, `DP Hangus (Rp 0)` + input manual nominal Refund.
     - **Kartu Instruksi Fisik Kasir**:
       - 🟥 **KAS KELUAR (Refund)**: *"Kembalikan uang fisik ke pelanggan: Rp X"*
       - 🟩 **KAS MASUK (Biaya Cek)**: *"Terima pembayaran dari pelanggan: Rp X"*
       - 🟦 **BEBAS BIAYA (Rp 0)**: *"Tidak ada pertukaran uang kas"*
     - Tombol utama: **"Kembalikan Unit & WA"** atau **"Buka Kembali Servis"**.
   - **`taken` / `returned` (Selesai Diambil / Dikembalikan)**:
     - Tampilan struk rincian lengkap (Total Biaya, DP, Pelunasan/Refund).
     - Tombol **Opsi Koreksi / Rollback** *(Admin & Pegawai)* untuk mengembalikan status jika salah klik (otomatis menghapus transaksi kas & garansi fiktif secara idempoten).
4. **Cetak & Bagikan Nota**:
   - **Unduh / Share PDF 80mm**: Langsung *preview* atau kirim file PDF ke WhatsApp pelanggan.
   - **Cetak Langsung Thermal Bluetooth (Opsional)**: Mengambil payload JSON struk untuk dicetak ke printer thermal 58mm/80mm via Bluetooth.

---

### 4.5 Modul 4: Garansi (*Warranty*)
- Daftar kartu garansi dengan filter status (`Aktif`, `Kedaluwarsa`, `Hangus/Void`) dan pencarian kode garansi/nota/pelanggan.
- Aksi **Klaim Garansi**: Input keluhan klaim → otomatis menerbitkan tiket servis baru berbiaya `Rp 0`.
- Aksi **Hanguskan Garansi (*Void*)**: Input alasan (misal segel rusak) dengan konfirmasi dialog.

---

### 4.6 Modul 5: Penjualan (POS Retail, Trade-In, Booking Online)
- **Kasir POS Mobile**:
  - Cari & pilih Produk Laptop/PC atau Sparepart/Aksesoris (termasuk dukungan scan barcode/SKU kamera HP di masa depan).
  - Keranjang belanja (*Cart*), atur kuantitas, diskon, pilih pelanggan opsional, metode bayar, hitung kembalian otomatis.
  - Checkout atomik (potong stok, ubah status laptop `sold`, catat kas `penjualan_kasir`, tampilkan struk siap cetak/share).
- **Pembelian Laptop Bekas (*Trade-In*)**: Form input unit bekas dari pelanggan + upload foto unit + catat kas keluar `pembelian_bekas`.
- **Antrean Booking Online**: Daftar pesanan dari halaman katalog publik (`/katalog`) beserta aksi konfirmasi/batal.

---

### 4.7 Modul 6: Inventaris & Pengadaan (*Inventory*)
- **Katalog Laptop/PC**: Daftar unit (`ready`, `booked`, `sold`), tambah/edit unit lengkap dengan **upload foto dari Kamera/Galeri HP**, spesifikasi, harga beli/jual.
- **Manajemen Sparepart**: Daftar suku cadang, indikator stok menipis ($\le 5$), tambah/edit/hapus sparepart.
- **Pengadaan / Restock (*Procurement*)**: Catat belanja stok dari supplier yang otomatis menambah stok gudang & membukukan pengeluaran kas (`pembelian_stok_sparepart`).

---

### 4.8 Modul 7: Keuangan (*Finance*)
- **Buku Kas Harian (`cashflow`)**:
  - Ringkasan Pemasukan & Pengeluaran Hari Ini.
  - Filter tanggal, tipe (`Pemasukan`/`Pengeluaran`), dan pencarian catatan.
  - Daftar transaksi dengan **Badge Kategori Berwarna** konsisten dengan web:
    - 🔵 `DP Servis` | 🟢 `Pelunasan Servis` | 🔴 `Refund Pelanggan` | 🟡 `Biaya Cek (Batal)` | 🟣 `Penjualan POS` | 🔵 `Beli Laptop Bekas` | 🟠 `Stok Sparepart` | ⚫ `Operasional Toko`.
- **Laporan Laba Rugi (`profit-loss`)** *(Khusus Admin)*:
  - Pemilih tahun, grafik perbandingan pemasukan vs pengeluaran bulanan, serta rincian *net profit* tiap bulan.

---

### 4.9 Modul 8: Pelanggan (CRM) & Live Chat WhatsApp
- **Daftar Pelanggan**: Nama, No HP, alamat, frekuensi servis, tanggal terakhir berkunjung, tombol langsung telepon/chat WA, dan tombol hapus *(khusus Admin)*.
- **Live Chat WhatsApp (Human-in-the-loop)**:
  - Daftar kontak chat terbaru dengan indikator jumlah pesan belum dibaca (*unread badge* untuk pesan berstatus `pending`/`human`).
  - Ruang percakapan (*Chat Room*) real-time: membedakan balon pesan pelanggan (`inbound`), balasan otomatis Bot AI, dan balasan manual Admin/Staf.
  - Mengirim balasan manual dari HP secara otomatis meng-override FSM Bot (menandai kueri ditangani manusia).

---

### 4.10 Modul 9: Panel Khusus Administrator
Hanya tampil dan dapat diakses oleh role `administrator`:
- **Manajemen Pegawai**: Daftar staf, tambah pegawai baru (password default `password`), edit data & role, *toggle* status Aktif/Nonaktif (langsung me-revoke token API jika dinonaktifkan), dan reset password.
- **Recycle Bin (Sampah)**: Filter tipe (`pegawai`, `customer`, `servis`), aksi *Restore* dan *Force Delete* dengan konfirmasi ganda.
- **Konfigurasi WhatsApp Gateway**: Cek status koneksi bot, tampilkan QR Code untuk scan ulang jika terputus, dan tombol Logout WA.
- **Logs & Evaluasi AI**: Metrik skor keyakinan SVM, penghematan token LLM, dan tingkat otonomi bot.
- **Manajemen Testimoni & Pengaturan Toko**: Approve/tolak testimoni publik dan edit profil toko (nama, alamat, jam buka, kontak).

---

## 5. Kebutuhan Non-Fungsional (*Non-Functional Requirements*)

| Aspek | Standar Target |
| :--- | :--- |
| **Keamanan Autentikasi** | Token Sanctum disimpan terenkripsi (`flutter_secure_storage`). Wajib HTTPS di production (Cloudflare Tunnel / TLS). Revoke token instan saat user dinonaktifkan admin. |
| **Integritas Data Keuangan** | Semua operasi transaksi finansial (Servis, POS, Trade-In, Procurement) dijalankan di dalam `DB::transaction` pada *Shared Service Layer* di backend. |
| **Performa API** | Waktu respons rata-rata endpoint daftar `< 300ms`, wajib menggunakan *eager loading* (bebas N+1 query) dan paginasi (`per_page` default 15–20 item). |
| **Ketahanan Jaringan Mobile** | Flutter wajib menangani kondisi timeout/tanpa sinyal dengan tombol *Retry*, *Pull-to-Refresh* di setiap daftar, dan *loading skeleton/shimmer*. |
| **Kenyamanan UX** | Support Light & Dark Mode, format mata uang `Rp X.XXX.XXX` konsisten, pencegahan *double-submit* (tombol *disabled* + *spinner* saat request berjalan). |

---

## 6. Roadmap Pengerjaan Bertahap

Pengerjaan dilakukan dalam **3 Fase Terstruktur** agar aplikasi cepat bisa diuji di HP (*early testable build*):

### 🟦 Fase 1: Pondasi Backend API & Operasional Inti (Prioritas Utama)
- [ ] Instalasi & konfigurasi **Laravel Sanctum** + `HasApiTokens` + `dedoc/scramble` (Docs OpenAPI).
- [ ] Refactor middleware `CheckUserIsActive` (support JSON & auto-revoke token) + global API JSON Exception Handler di `bootstrap/app.php`.
- [ ] Ekstrak *Shared Service Layer* (`DashboardService`, `ServiceOrderService`) agar Web & Mobile berbagi 1 logika bisnis.
- [ ] Implementasi API `/api/v1/auth/*` (Login, Me, Logout, Profile, Password).
- [ ] Implementasi API Dashboard (`today`/`week`/`month`/`year`) + AI Business Insight.
- [ ] Implementasi API Servis & Kanban lengkap (CRUD, Sparepart attach/detach, Pelunasan, Pembatalan Fleksibel + Refund, Rollback, Trigger WA, PDF/Struk JSON).
- [ ] Implementasi API Garansi (List, Void, Claim) & Live Chat WA + Notifikasi.
- [ ] Inisialisasi proyek Flutter (Clean Architecture + Dio + Sanctum Interceptor + Role-Based Routing) & implementasi layar Fase 1.

### 🟨 Fase 2: Kasir Retail (POS), Inventaris & Keuangan
- [ ] Ekstrak `PosService` & `TradeInService`.
- [ ] Implementasi API POS Checkout, Trade-In, & Online Booking.
- [ ] Implementasi API Inventory (Products dengan upload foto multipart, Spareparts, Procurement).
- [ ] Implementasi API Keuangan (`cashflow` + kategori badge, `profit-loss` khusus Admin) & CRM Pelanggan.
- [ ] Implementasi layar Flutter untuk POS, Inventaris, Keuangan, dan CRM + integrasi Cetak PDF / Thermal Bluetooth.

### 🟩 Fase 3: Panel Administrator, Real-Time & Push Notification
- [ ] Implementasi API Khusus Admin: Pegawai, Recycle Bin (`/trash`), Config WA, Logs AI, Testimoni, Store Settings.
- [ ] Konfigurasi autentikasi WebSocket Reverb untuk mobile (`/api/broadcasting/auth` dengan Sanctum).
- [ ] Penambahan tabel `device_tokens` (`fcm_token`) & integrasi Firebase Cloud Messaging (FCM) untuk Push Notification saat aplikasi di background.
- [ ] Implementasi layar Admin di Flutter, QA End-to-End per Role (`administrator`, `pegawai`, `teknisi`), dan build rilis APK/AAB.

