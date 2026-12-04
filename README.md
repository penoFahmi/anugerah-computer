# Anugerah Computer — Enterprise ERP, Service, POS & Hybrid AI System

Sistem manajemen operasional terpadu (*all-in-one*) untuk toko komputer & pusat layanan servis **Anugerah Computer**. Mencakup **Landing Page & Katalog Laptop Publik**, **Point of Sale (POS)**, **Manajemen Servis & Kanban Board**, **Garansi & Refund**, **Inventaris & Stock Opname**, **Akuntansi Arus Kas & Laba Rugi**, **CRM Pelanggan**, serta **WhatsApp Bot Cerdas berbasis Hybrid AI (FastText SVM NLP + Groq LLM)** dan notifikasi real-time **Laravel Reverb**.

> **Status Rilis:** Web v1.0 (*Feature-Complete*, siap tahap QA/Testing) &bull; Mobile API (`/api/v1`) Fase 1 selesai (*dijeda*).

---

## Arsitektur Sistem

Aplikasi mengadopsi arsitektur terdistribusi dengan **Laravel 13 + Inertia/React 19** sebagai *Core Orchestrator*:

1. **Core Web App (Laravel 13 + React 19 + Inertia v3 + Tailwind CSS v4):** Menangani operasional toko, RBAC (`administrator`, `pegawai`, `teknisi`), akuntansi *cash-basis*, katalog publik, dan cetak struk/PDF.
2. **Real-Time WebSocket (Laravel Reverb + `@laravel/echo-react`):** Notifikasi lonceng + suara ala WA/IG Web, sinkronisasi live antrean Servis, Kanban, Live Chat WA, Pesanan Daring, Kasir POS, Katalog Admin, dan Dashboard.
3. **WhatsApp Gateway (Node.js / Baileys):** Jembatan pengiriman/penerimaan pesan WhatsApp ke webhook Laravel (`/api/message`) dengan *echo-cancellation* dan panel diagnostik di `/config/wa`.
4. **Hybrid AI Customer Service (Python SVM NLP + Groq LLM):**
   - Pesan masuk dianalisis oleh microservice Python (*Support Vector Machine*).
   - **Skor NLP $\ge 0.75$:** Laravel langsung mengeksekusi aksi deterministik dari database (cek status servis, persetujuan/pembatalan estimasi) tanpa memakan token LLM.
   - **Skor NLP $< 0.75$:** Dialihkan ke Agen LLM (`CustomerService` via Groq) dengan *tool calling* (`CheckServiceStatus`, `SearchServiceHistory`) dan mekanisme *Human Handoff* otomatis ke Live Chat Admin.

---

## Modul & Fitur Utama (Web v1.0)

### 1. Landing Page & Katalog Publik (`/`, `/katalog`, `/katalog/{slug}`)
- **Halaman Depan Dinamis:** Logo, nama toko, hero slider, keunggulan, layanan, testimoni, lokasi + Google Maps + tombol Petunjuk Arah, serta Floating AI Chatbot — seluruhnya dikelola dari `/settings/store`.
- **Katalog Laptop Responsif:** Pencarian spesifikasi, filter merek & status (`Tersedia`, `Di-Booking`, `Terjual`), serta halaman detail unit `/katalog/{slug}` dengan galeri swipe multi-angle (`embla-carousel-react`), **Fullscreen Lightbox**, dan tombol bagikan link unit.
- **Pemesanan Dual-Channel:** Booking langsung via Web (mengunci stok `BOOKED` 24 jam + kode `BKG-YYYYMMDD-XXX` + tombol konfirmasi WA) atau pesan/tanya langsung via WhatsApp dengan template pesan & link unit otomatis.

### 2. Layanan Servis, Kanban & Garansi (`/services`, `/kanban`, `/garansi`)
- **Alur Servis 2-Zona (`docs/SOP_ALUR_SERVIS.md`):** Registrasi nota (`SRV-YYYYMMDD-XXX`, mendukung *backdate*), mode **Fast-Track Selesai**, penunjukan teknisi, pasang/copot sparepart real-time, proteksi fisik sparepart saat batal, pemisahan DP vs Pelunasan, auto-refund kelebihan DP, dan cetak **Nota Termal 80mm PDF** (otomatis kirim ke WA saat lunas).
- **Kanban Operasional (`/kanban`):** Tampilan bersih *full-canvas* drag-and-drop antar status dengan *Smart Drag-to-Complete* dan sinkronisasi real-time via Reverb.
- **Garansi & Refund (`/garansi`):** Penerbitan kartu garansi otomatis (`GAR-YYYYMMDD-XXX`) untuk servis maupun penjualan laptop POS, klaim garansi Rp 0, *void*, serta **Refund Garansi Penuh/Parsial** (langsung dari `/garansi` maupun dari tiket klaim batal).

### 3. Transaksi & Penjualan (`/sales/pos`, `/sales/trade-in`, `/sales/online`)
- **Kasir Retail POS (`/sales/pos`):** Tampilan full-canvas standar POS (katalog kiri + keranjang kanan + `PaymentModal` dengan tombol pecahan uang pintar), perhitungan harga 100% tervalidasi dari DB (`lockForUpdate`), dukungan `Tunai`/`Transfer`/`QRIS`, shortcut `F1`/`F2`/`Esc`, struk termal 80mm, riwayat cetak ulang hari ini, dan penerbitan garansi otomatis untuk laptop.
- **Pembelian Bekas / Trade-In (`/sales/trade-in`):** Pencatatan pembelian unit bekas (`TRD-`) yang terintegrasi ke Arus Kas dan tombol 1-klik **"Masukkan ke Katalog Laptop"**.
- **Pesanan Daring (`/sales/online`):** Antrean booking online real-time (notif suara + lonceng via Reverb) dengan aksi Konfirmasi (+24 jam), Selesaikan & Bayar (terbit faktur `INV-` & masuk Arus Kas), atau Batalkan (kembalikan unit ke `Ready`).

### 4. Inventaris & Pengadaan (`/inventory/products`, `/inventory/spareparts`, `/inventory/procurement`)
- **Katalog Produk Multi-Foto & Cropper `4:3`:** Upload hingga 8 angle per laptop, **auto center-crop `4:3` + kompres WebP (`1200×900px`)** di browser, modal crop interaktif ramah HP/desktop (geser, zoom, putar `90°`), pilih cover, urutan angle, dan label kondisi.
- **Data Sparepart & Stock Opname:** Pemantauan stok menipis & stok minus dari bengkel, jejak pemakaian Servis/POS, proteksi HPP khusus Administrator, dan fitur **Stock Opname**.
- **Pengadaan Barang:** Pencatatan restock supplier dengan auto-fill HPP dan integrasi sumber dana ke Arus Kas.

### 5. Keuangan, CRM & Panel Administrator
- **Arus Kas Harian (`/finance/cashflow`) & Laba Rugi (`/finance/profit-loss`):** Pencatatan otomatis + transaksi manual operasional, cek perbandingan **Laci Tunai vs Rekening/QRIS**, grafik perbandingan 12 bulan, breakdown kategori, serta **Export Excel (CSV UTF-8) & Cetak PDF A4**.
- **CRM Pelanggan (`/customers`):** Profil 360° (riwayat Servis, Perangkat, POS, Trade-In, Lifetime Value), pencarian nomor HP ternormalisasi (`08` ↔ `62`), pintasan Chat WA, dan export CSV.
- **Dashboard Eksekutif (`/dashboard`):** Pintasan aksi cepat sadar RBAC, 4 kartu KPI klikable, grafik terpadu multi-metrik (8 chip filter + 4 preset), radar **Perlu Perhatian Hari Ini**, AI Business Insight, dan distribusi status servis.
- **Administrasi Sistem:** Manajemen Pegawai & RBAC (`/pegawai`), Integrasi WA Baileys (`/config/wa`), Moderasi Testimoni (`/testimonials`), Log Analitik AI & Export Data Skripsi (`/logs`), Arsip Data / Recycle Bin 5 entitas (`/sampah`), dan **Pengaturan Toko Terpusat** (`/settings/store`) yang otomatis menyinkronkan logo & identitas ke Sidebar, Login, Favicon, Landing Page, Struk POS, dan Kop PDF.

---

## Stack Teknologi

- **Backend:** Laravel 13, PHP 8.3+, Laravel Fortify, Laravel Sanctum, Spatie Laravel Permission, DomPDF, Maatwebsite Excel
- **Frontend:** React 19, TypeScript, Inertia.js v3, Tailwind CSS v4, shadcn/ui (Radix), Framer Motion, Recharts, Embla Carousel, `@hello-pangea/dnd`
- **Real-Time:** Laravel Reverb, `@laravel/echo-react`, Web Audio API (chime notifikasi)
- **Database:** MySQL / SQLite
- **AI & Messaging:** Groq API (LLM), Python SVM NLP Microservice, Baileys WhatsApp Gateway
- **Testing & Quality:** Pest PHP v4, Laravel Pint, ESLint, Prettier, TypeScript

---

## Panduan Instalasi (Development)

1. **Clone repositori:**
   ```bash
   git clone https://github.com/penoFahmi/anugerah-computer.git
   cd anugerah-computer
   ```

2. **Install dependensi backend & frontend:**
   ```bash
   composer install
   npm install
   ```

3. **Konfigurasi environment & storage link:**
   ```bash
   cp .env.example .env
   php artisan key:generate
   php artisan storage:link
   ```
   *Atur koneksi database, `REVERB_*`, `WA_GATEWAY_URL`, `WA_GATEWAY_TOKEN`, `NLP_SERVICE_URL`, dan `GROQ_API_KEY` pada file `.env`.*

4. **Migrasi & seeding database:**
   ```bash
   php artisan migrate --seed
   ```

5. **Jalankan layanan development:**
   - **App + Queue + Vite sekaligus:** `composer run dev`
   - **WebSocket Real-Time (terminal terpisah):** `php artisan reverb:start`

6. **Build produksi & pengujian:**
   ```bash
   npm run build
   npm run types:check
   php artisan test
   ```

---

## Dokumentasi Internal

- [`docs/PROGRESS_TRACKER.md`](./docs/PROGRESS_TRACKER.md) — Status kelengkapan seluruh fitur Web & Mobile API
- [`docs/REVISI_LOG.md`](./docs/REVISI_LOG.md) — Catatan lengkap riwayat perubahan & perbaikan bug
- [`docs/SOP_ALUR_SERVIS.md`](./docs/SOP_ALUR_SERVIS.md) — Standar Operasional Prosedur alur servis, kas, sparepart, dan garansi
- [`docs/STANDAR_UI_UX.md`](./docs/STANDAR_UI_UX.md) — Pedoman konsistensi UI/UX, paginasi, dan tombol aksi
- [`docs/PRD_MOBILE_FLUTTER.md`](./docs/PRD_MOBILE_FLUTTER.md) & [`docs/API_SPEC_MOBILE.md`](./docs/API_SPEC_MOBILE.md) — Spesifikasi integrasi aplikasi mobile Flutter

---

*Dikembangkan untuk operasional Anugerah Computer & keperluan akademis skripsi.*
