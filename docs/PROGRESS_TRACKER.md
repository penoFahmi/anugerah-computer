# 📊 Progress Tracker & Status Fitur

*Terakhir Diperbarui: 5 Desember 2026*  
*Status Keseluruhan Proyek: **100% Feature-Complete (Web v1.0 — Siap Tahap QA & Automated Testing) | Fase 1 Selesai (Mobile API — Dijeda)***

---

## 📌 Indikator Status
- 🟢 **Selesai (Done)**: Fitur telah selesai diimplementasikan (frontend + backend) dan siap digunakan.
- 🟡 **Parsial / Dalam Pengerjaan (In Progress)**: UI atau backend sudah ada sebagian, namun alur proses belum 100% tuntas.
- 🔴 **Belum Dikerjakan (To-Do)**: Fitur direncanakan tetapi belum diimplementasikan.

---

## 1. 🔧 Modul Layanan Servis & Kanban
| ID | Fitur | Status | Catatan Teknis / Detail |
| :---: | :--- | :---: | :--- |
| SRV-01 | Pendaftaran Tiket Servis Baru (+ Backdate Tanggal) | 🟢 Selesai | Auto-create Pelanggan & Perangkat (*firstOrCreate*), input tanggal masuk (`service_date` / backdate), no nota `SRV-YYYYMMDD-XXX` ikut tanggal, pencatatan otomatis DP ke buku kas. |
| SRV-02 | Daftar Antrean, KPI, Counter Tab, Fast-Track & Filter Servis (`/services`) | 🟢 Selesai | 4 KPI operasional, counter di tiap tab status, filter periode (termasuk *Menginap > 3 Hari*), tipe unit, teknisi, badge SLA aging, mode **Fast-Track Selesai** (1 langkah dari status awal + pilih teknisi & sparepart), serta standarisasi form sesuai `STANDAR_UI_UX.md`. |
| SRV-03 | Papan Operasi Kanban & Smart Drag-to-Complete (`/kanban`) | 🟢 Selesai | Drag-and-drop antar kolom status, *Smart Drag* ke kolom `Selesai` langsung membuka modal Fast-Track, WebSocket real-time, pencarian cepat & filter teknisi, sync modal sparepart (`pivot_id`), dan badge SLA aging. |
| SRV-04 | Pasang & Copot Sparepart di Servisan | 🟢 Selesai | Integrasi `attachSparepart` (potong stok) dan `detachSparepart` (kembalikan stok fisik). |
| SRV-05 | Cetak Nota Penerimaan & Lunas (PDF) | 🟢 Selesai | Template Blade `DomPDF` ukuran kertas termal 80mm (`226.77 x 600 pt`). |
| SRV-06 | Pemicu Penawaran Estimasi via WhatsApp | 🟢 Selesai | Tombol kirim penawaran estimasi langsung via `WaGateway::sendMessage`. |
| SRV-07 | Ekspor & Impor Servis via Excel | 🟢 Selesai | Template CSV dan ekspor/impor massal format `.xlsx`. |
| SRV-08 | Pengiriman Otomatis Struk PDF Lunas ke WA | 🟢 Selesai | Job antrean `SendFinalReceiptPdf` menyimpan ke storage publik lalu kirim link dokumen via WA. |
| SRV-09 | Integritas Kas Cash-Basis, Proteksi DP & Rollback Idempoten | 🟢 Selesai | Terpusat di `ServiceOrderService` (`docs/SOP_ALUR_SERVIS.md`): metode bayar DP tidak tertimpa pelunasan, kas batal hanya dicatat saat `RETURNED`, auto-refund kelebihan DP saat `TAKEN`, dan rollback bersih. |
| SRV-10 | Pembatalan Fleksibel, Proteksi Sparepart & Refund DP Kasir | 🟢 Selesai | Pembatalan gratis/berbayar, validasi `refund <= DP`, proteksi blokir `RETURNED` jika masih ada sparepart terpasang (tombol Copot langsung di modal), dan pemulihan stok saat hapus nota. |
| SRV-11 | Pemisahan Jelas DP vs Pelunasan Servis di Kasir | 🟢 Selesai | Eliminasi input rancu DP di modal serahkan unit, kalkulasi otomatis sisa pelunasan, badge warna kategori arus kas, dan koreksi histori pembukuan. |

---

## 2. 🛡️ Modul Garansi (Warranty)
| ID | Fitur | Status | Catatan Teknis / Detail |
| :---: | :--- | :---: | :--- |
| WRN-01 | Penerbitan Kartu Garansi Otomatis | 🟢 Selesai | Terbit otomatis saat servis ditandai `completed` / `taken` dengan masa aktif yang ditentukan. |
| WRN-02 | Monitoring Status Garansi, KPI & Sisa Hari (`/garansi`) | 🟢 Selesai | 4 KPI (Aktif, Akan Habis ≤7 Hari, Pernah Diklaim, Kedaluwarsa/Void), fix deteksi expired enum & filter `claimed`, pencarian HP `08`↔`62`, indikator sisa hari, dan alasan Void. |
| WRN-03 | Klaim Garansi (`/garansi/{id}/claim`) | 🟢 Selesai | Validasi status aktif & belum kedaluwarsa di backend, membuat servis baru berbiaya Rp 0 yang mereferensikan kartu garansi asal. |
| WRN-04 | Pembatalan Garansi (*Void*) | 🟢 Selesai | Aksi pembatalan jika segel rusak atau human error pengguna. |
| WRN-05 | Refund Garansi Penuh / Parsial (`/garansi` & Tiket Klaim Batal) | 🟢 Selesai | Refund langsung dari `/garansi` (`Full 100%` / `50%` / parsial) maupun dari tiket `KLAIM GARANSI` batal di `/services`, otomatis catat Kas Keluar `Refund Pelanggan` sesuai metode bayar & tutup (`VOID`) kartu garansi asal (reversible saat rollback). |

---

## 3. 🛒 Modul Penjualan & Kasir (POS)
| ID | Fitur | Status | Catatan Teknis / Detail |
| :---: | :--- | :---: | :--- |
| POS-01 | Antarmuka Kasir Retail (`/sales/pos`) | 🟢 Selesai | Cari produk/sparepart (foto thumbnail, SKU, badge qty di keranjang, auto-refresh stok pasca checkout), metode bayar (`Tunai`/`Transfer`/`QRIS`), tautan opsional Pelanggan CRM, auto-clamp diskon, `Enter` bayar, shortcut `F1`/`F2`/`Esc` aman, dan proteksi stok kosong/minus. |
| POS-02 | Pemrosesan Transaksi Atomik POS & Garansi Laptop | 🟢 Selesai | `DB::transaction` + `lockForUpdate()`: hitung ulang 100% harga & subtotal dari DB, anti duplikat laptop, nomor faktur `INV-`, potong stok sparepart, update laptop `sold`, terbit **Kartu Garansi otomatis** (`warranty_days > 0`), catat kas masuk (`POS_RETAIL`), dan proteksi RBAC `administrator\|pegawai`. |
| POS-03 | Cetak Struk Belanja Termal 80mm & Riwayat Kasir Hari Ini | 🟢 Selesai | Listener `router.on('flash')` untuk auto-buka struk dinamis (`StoreSetting`, kasir, pelanggan, metode bayar, item asli, kode garansi), CSS `@media print` 80mm bersih di `app.css`, + modal **Riwayat POS Hari Ini** (`withTrashed`) untuk cetak ulang struk. |
| POS-04 | Pembelian Laptop Bekas / Trade-In (`/sales/trade-in`) | 🟢 Selesai | Catat unit bekas (`TRD-`), 3 KPI, filter metode/tanggal/pencarian HP (`08`↔`62`), modal detail, integrasi kas keluar (`TRADE_IN`), dan aksi **"Masukkan ke Katalog Laptop"** (HPP & foto otomatis). |
| POS-05 | Antrean Pesanan Daring (`/sales/online`) | 🟢 Selesai | 4 KPI klik-filter, pencarian HP ternormalisasi, notifikasi real-time Reverb + suara + auto-refresh, aksi **Konfirmasi** (perpanjang 24 jam), **Selesaikan & Bayar** (terbit `INV-`, masuk Arus Kas `POS_RETAIL`, laptop jadi `sold`), **Batalkan** (kembalikan laptop ke `ready`), dan pintasan Chat WA. |
| POS-06 | Formulir Booking Online & Detail Unit Publik (`/katalog`, `/katalog/{slug}`, `/`) | 🟢 Selesai | Halaman detail `/katalog/{slug}` dengan galeri swipe multi-angle + Fullscreen Lightbox (Portal), dual pemesanan (Booking Web kunci 24 jam `BKG-YYYYMMDD-XXX` + Pesan/Tanya WA otomatis), salin link unit, dan sticky bottom CTA mobile. |

---

## 4. 📦 Modul Inventaris & Stok
| ID | Fitur | Status | Catatan Teknis / Detail |
| :---: | :--- | :---: | :--- |
| INV-01 | Katalog Unit Laptop/PC, Multi-Foto 4:3 Cropper & Preview (`/inventory/products`) | 🟢 Selesai | CRUD laptop (RBAC Admin/Pegawai), multi-upload hingga 8 angle (`product_images`) dengan auto-crop `4:3` WebP + modal crop interaktif (geser/zoom/putar `90°`), pilih cover & urutan, 4 KPI, pencarian spesifikasi, HPP/margin khusus Admin (tanpa blur), serta preview galeri multi-foto. |
| INV-02 | Manajemen Sparepart, Pemakaian & Stock Opname (`/inventory/spareparts`) | 🟢 Selesai | 4 KPI (termasuk Nilai Aset HPP khusus Admin), badge `Minus (-X)` dari servis, filter Menipis/Habis/Minus, jejak pemakaian Servis & POS, dan fitur **Stock Opname** khusus Admin. |
| INV-03 | Peringatan Stok Menipis & Proteksi POS (*Low Stock & Anti Double-Sell*) | 🟢 Selesai | Deteksi otomatis stok menipis (1–5) & minus (`< 0`), fix bug `orWhere` pencarian produk POS, serta penguncian `lockForUpdate` stok sparepart & status `ready` laptop saat checkout POS. |
| INV-04 | Pengadaan Barang / Procurement (`/inventory/procurement`) | 🟢 Selesai | 3 KPI, filter pencarian/metode/tanggal, form restock berformat Rupiah + auto-fill HPP + metode bayar (`Tunai`/`Transfer`/`QRIS`), modal detail pengadaan, dan integrasi kas toko. |

---

## 5. 💵 Modul Keuangan (Finance) & Arus Kas
| ID | Fitur | Status | Catatan Teknis / Detail |
| :---: | :--- | :---: | :--- |
| FIN-01 | Buku Kas Harian & Transaksi Manual (`/finance/cashflow`) | 🟢 Selesai | Akses Admin & Pegawai (Kasir), modal catat transaksi manual (`operasional_toko` & `pendapatan_lain`) dengan quick-tag, kunci transaksi otomatis, edit/hapus manual (Admin + `AlertDialog`), filter lengkap (periode, rentang tanggal, tipe, kategori, metode, search), dan kartu Cek Laci Tunai vs Rekening/QRIS. |
| FIN-02 | Laporan Laba Rugi Tahunan (`/finance/profit-loss`) | 🟢 Selesai | Khusus Admin: filter tahun dinamis, 4 KPI (Pemasukan, Pengeluaran, Laba Bersih, Profit Margin %), grafik perbandingan 12 bulan, breakdown per kategori 2 kolom, dan tabel 12 bulan dengan baris total tahunan. |
| FIN-03 | Grafik Terpadu Multi-Metrik Dashboard | 🟢 Selesai | Dual Y-Axis `ComposedChart` di dashboard dengan filter periode global, 4 preset cepat, dan 8 chip filter metrik keuangan & operasional. |
| FIN-04 | KPI Finansial Dinamis Dashboard | 🟢 Selesai | Total Pemasukan, Pengeluaran, dan Laba Bersih dengan sub-rincian Servis & POS yang otomatis menyesuaikan periode filter. |
| FIN-05 | Export Excel (CSV) & Cetak PDF Laporan Keuangan | 🟢 Selesai | Download Excel (UTF-8 BOM CSV) dan cetak PDF A4 (DomPDF) pada halaman Arus Kas Harian (mengikuti filter aktif) dan Laporan Laba Rugi (per tahun). |

---

## 6. 👥 Modul Pelanggan (CRM)
| ID | Fitur | Status | Catatan Teknis / Detail |
| :---: | :--- | :---: | :--- |
| CRM-01 | Daftar Pelanggan, KPI, Filter Segmen & Sorting (`/customers`) | 🟢 Selesai | Menampilkan 4 KPI (Total, Baru Bulan Ini, Loyal, Perangkat), pencarian pintar nama/alamat/no. HP (`08`↔`62`), filter segmen, sorting, dan paginasi standar. |
| CRM-02 | Hapus Data Pelanggan (*Soft Delete* Khusus Admin) | 🟢 Selesai | Soft delete aman via `AlertDialog`, proteksi RBAC backend & UI khusus `administrator`. |
| CRM-03 | Formulir Tambah & Edit Manual Data Pelanggan | 🟢 Selesai | Modal Tambah/Edit nama, no. WhatsApp (`+62`), dan alamat dengan validasi unik ternormalisasi & deteksi arsip sampah. |
| CRM-04 | Profil Pelanggan 360°, Pintasan WA & Export Excel (CSV) | 🟢 Selesai | Modal detail riwayat Servis, Perangkat, POS, Trade-In + Lifetime Value, tombol Chat WA, dan export CSV mengikuti filter aktif. |

---

## 7. 🤖 Modul WhatsApp Bot & Hybrid AI (Inti Skripsi)
| ID | Fitur | Status | Catatan Teknis / Detail |
| :---: | :--- | :---: | :--- |
| WAI-01 | Webhook Listener WhatsApp (`/api/message`) | 🟢 Selesai | Otentikasi token `X-Token`, filter *Echo Cancellation*, dan dispatch ke Queue. |
| WAI-02 | Integrasi Microservice Python NLP (FastText SVM) | 🟢 Selesai | Panggilan HTTP ke endpoint klasifikasi intent lokal dengan skor keyakinan (*confidence score*). |
| WAI-03 | Evaluasi Ambang Batas NLP ($\ge 0.75$) | 🟢 Selesai | Jika skor tinggi, langsung eksekusi respon sistem/database tanpa membuang token LLM. |
| WAI-04 | Fallback Intent Analyzer LLM (Groq API) | 🟢 Selesai | Jika skor NLP $< 0.75$, LLM Groq menganalisis intent kritis (*setuju*, *batal*, *lainnya*). |
| WAI-05 | Agen AI Generatif (`CustomerService`) | 🟢 Selesai | Menjawab pertanyaan umum pelanggan dengan SOP santai, ringkas, dan anti-halusinasi harga. |
| WAI-06 | Tool AI: `CheckServiceStatus` | 🟢 Selesai | Mengekstrak nomor nota dari chat untuk mengecek status unit langsung ke MySQL. |
| WAI-07 | Tool AI: `SearchServiceHistory` | 🟢 Selesai | Mencari referensi harga/keluhan historis untuk menjawab estimasi biaya servis. |
| WAI-08 | Mekanisme Human Handoff | 🟢 Selesai | Menyerahkan percakapan ke admin toko dan memicu notifikasi jika bot tidak mampu menjawab. |
| WAI-09 | Floating Chatbot Web Publik (`/api/chatbot/ask`) | 🟢 Selesai | Widget obrolan mengambang di landing page publik dan katalog laptop. |
| WAI-10 | Widget Live Chat Admin (`GlobalChatWidget`) | 🟢 Selesai | Admin/staf dapat membaca chat masuk dan membalas manual via antarmuka web. |
| WAI-11 | AI Copilot Analisis Bisnis Toko | 🟢 Selesai | Menghasilkan ringkasan kesehatan finansial & servis toko di dashboard (di-cache 6 jam). |
| WAI-12 | Monitoring, Analitik AI & Export Data Skripsi (`/logs`) | 🟢 Selesai | 4 KPI skripsi (Akurasi SVM, Otonomi, Penghematan Token, Inbound), 2 pie chart interaktif, filter lengkap (`resolver`, `intent`, `status`, `direction`, rentang tanggal, pencarian HP), modal detail pesan, dan Export Excel (CSV). |

---

## 8. 👨‍💼 Modul Staf, Role & Hak Akses
| ID | Fitur | Status | Catatan Teknis / Detail |
| :---: | :--- | :---: | :--- |
| USR-01 | Manajemen Staf / Pegawai, KPI & Aktivitas Kerja (`/pegawai`) | 🟢 Selesai | 4 KPI tim, tambah/edit pegawai (password awal opsional, normalisasi WA `+62`, deteksi arsip sampah), Spatie Roles (*administrator*, *teknisi*, *pegawai*), ringkasan aktivitas kerja, dan pintasan Chat WA. |
| USR-02 | Reset Kata Sandi Staf | 🟢 Selesai | Kembalikan password ke default (`password`) sekaligus mencabut token login aktif (diblokir untuk akun sendiri). |
| USR-03 | Toggle Status Aktif Pegawai | 🟢 Selesai | Menonaktifkan/mengaktifkan staf tanpa menghapus akun + otomatis mencabut token Sanctum saat dinonaktifkan. |
| USR-04 | Proteksi Tindakan Mandiri | 🟢 Selesai | Administrator dicegah menghapus, menonaktifkan, menurunkan role, atau mereset password akunnya sendiri (badge *Anda* & role terkunci di UI). |

---

## 9. 🗑️ Modul Tempat Sampah & Arsip Data (`/sampah`)
| ID | Fitur | Status | Catatan Teknis / Detail |
| :---: | :--- | :---: | :--- |
| TSH-01 | Pengarsipan Data Terhapus (*Recycle Bin* 5 Entitas) | 🟢 Selesai | Menampung soft deletes dari Pegawai, Pelanggan, Nota Servis, Produk Laptop, dan Sparepart dengan 5 kartu ringkasan klik-filter. |
| TSH-02 | Aksi Pulihkan Data (*Restore* Aman) | 🟢 Selesai | Mengembalikan record dengan validasi keunikan `email`, `phone`, `slug`, dan `sku` agar tidak bentrok dengan data aktif. |
| TSH-03 | Hapus Permanen (*Force Delete* + Proteksi FK) | 🟢 Selesai | Menghapus tuntas data (beserta file foto produk) dengan proteksi `QueryException` jika masih terhubung transaksi/servis. |
| TSH-04 | Dukungan Produk & Sparepart di Tempat Sampah | 🟢 Selesai | `Product` dan `SparePart` kini terintegrasi penuh di `/sampah` (filter, pencarian SKU/slug, restore, dan force delete). |

---

## 10. 🌐 Pengaturan Toko, Landing Page & Testimoni
| ID | Fitur | Status | Catatan Teknis / Detail |
| :---: | :--- | :---: | :--- |
| SET-01 | Konfigurasi Informasi & Branding Toko (`/settings/store`) | 🟢 Selesai | Khusus Administrator (RBAC), nama toko, logo (preview + hapus + sinkron global ke Sidebar, Login, Favicon, Landing, Struk POS & Kop PDF), kontak WA/sosmed, jam operasional, alamat, maps embed, dan pemilih ikon visual untuk Layanan & Keunggulan. |
| SET-02 | Banner Slider Hero Landing Page | 🟢 Selesai | Upload multiple gambar slider dengan penyimpanan di disk public. |
| SET-03 | Manajemen Testimoni Publik (`/testimonials`) | 🟢 Selesai | 4 KPI moderasi (Total, Menunggu, Disetujui, Rating Rata-Rata), filter status/rating/pencarian, paginasi standar, setujui/tolak/tunda, dan hapus via `AlertDialog`. |
| SET-04 | Formulir Kirim Ulasan Publik | 🟢 Selesai | Form rating bintang dan komentar langsung dari landing page (`/`). |
| SET-05 | Katalog Publik & Booking Online (`/katalog`) | 🟢 Selesai | Daftar laptop ready/booked/sold dengan label bahasa Indonesia, filter merk & pencarian spesifikasi, serta modal **Booking Sekarang** terhubung langsung ke `/sales/online` dan konfirmasi WA toko. |
| SET-06 | Konfigurasi WhatsApp Baileys (`/config/wa`) | 🟢 Selesai | Deteksi 3 status (Terhubung / Menunggu QR / Server Offline), diagnostik URL & Token, polling adaptif, 4 KPI aktivitas WA harian, logout dengan feedback toast, dan form Uji Kirim Pesan WA. |

---

## 11. 🧪 Pengujian & Kualitas Kode (QA)
| ID | Aspek Pengujian | Status | Catatan Teknis / Detail |
| :---: | :--- | :---: | :--- |
| TST-01 | Build Frontend Produksi (`npm run build`) | 🟢 Lolos | Vite/Rolldown berhasil build 100% tanpa kegagalan fatal. |
| TST-02 | Strict Type Checking (`tsc --noEmit`) | 🟡 75 Warning | Perlu penyesuaian tipe `PageProps` Inertia dan export interface. |
| TST-03 | Automated Feature Tests (`php artisan test`) | 🟢 Selesai | 4 suite Pest v4 dibuat: `ServiceOrderFlowTest`, `PosAndWarrantyFlowTest`, `OnlineBookingAndCatalogMediaTest`, dan `RbacAndStoreSettingsTest`. |
| TST-04 | Demo Seeder Komprehensif | 🔴 Belum | Perlu seeder sampel data operasional untuk presentasi/sidang skripsi. |

---

## 12. 📱 Modul Backend REST API Mobile (`/api/v1` untuk Flutter)
*Referensi Lengkap: [`PRD_MOBILE_FLUTTER.md`](./PRD_MOBILE_FLUTTER.md) & [`API_SPEC_MOBILE.md`](./API_SPEC_MOBILE.md)*

| ID | Fitur / Komponen Backend API | Fase | Status | Catatan Teknis / Detail |
| :---: | :--- | :---: | :---: | :--- |
| MOB-00 | PRD & Spesifikasi Kontrak API (`/api/v1`) | Persiapan | 🟢 Selesai | Dokumen `PRD_MOBILE_FLUTTER.md` dan `API_SPEC_MOBILE.md` selesai disusun. |
| MOB-01 | Pondasi Sanctum, RBAC & Global JSON Error Handler | Fase 1 | 🟢 Selesai | `laravel/sanctum` terpasang & termigrasi, `ApiResponse` trait, `User::HasApiTokens`, `CheckUserIsActive` dual-mode (JSON 403 + revoke token), global JSON Exception Handler di `bootstrap/app.php`. Lolos uji Postman. |
| MOB-02 | API Autentikasi & Profil (`/api/v1/auth/*`) | Fase 1 | 🟢 Selesai | `Api\V1\AuthController` (Login Bearer Token + Roles, `me`, `logout`, update profil & ganti password). |
| MOB-03 | Shared Service Layer (Servis, Dashboard) | Fase 1 | 🟢 Selesai | `DashboardService` & `ServiceOrderService` diekstrak agar Web & Mobile berbagi 1 sumber logika bisnis (DP, pelunasan, refund, rollback). |
| MOB-04 | API Dashboard & AI Business Insight | Fase 1 | 🟢 Selesai | `Api\V1\DashboardController`: filter periode `today`/`week`/`month`/`year`, pembatasan angka keuangan untuk teknisi, AI Copilot. |
| MOB-05 | API Servis, Kanban, Sparepart & Nota PDF/Thermal | Fase 1 | 🟢 Selesai | `Api\V1\ServiceOrderController` & `InventorySearchController`: CRUD Servis, Kanban grouped, attach/detach sparepart, DP/Pelunasan/Refund/Rollback, trigger WA, stream PDF 80mm & JSON struk thermal. |
| MOB-06 | API Garansi, Live Chat WA & Notifikasi | Fase 1 | 🟢 Selesai | `Api\V1\WarrantyController`, `ChatController`, `NotificationController` + Postman Collection v2.1 siap import (`docs/postman/anugerah-computer-api-v1.postman_collection.json`). |
| MOB-07 | API Penjualan (POS Checkout, Trade-In, Online Booking) | Fase 2 | 🔴 Belum | Transaksi POS atomik, pembelian unit bekas (multipart foto), manajemen booking online. |
| MOB-08 | API Inventaris & Pengadaan (Products, Spareparts, Procurement) | Fase 2 | 🟡 Parsial | Search sparepart & product (Full URL) selesai di Fase 1; CRUD lengkap & procurement di Fase 2. |
| MOB-09 | API Keuangan & CRM (`cashflow`, `profit-loss`, `customers`) | Fase 2 | 🟡 Parsial | `Api\V1\FinanceController` (`cashflow` Admin/Pegawai & `profit-loss` Admin-only) + `customers/search` selesai; CRUD CRM penuh di Fase 2. |
| MOB-10 | API Panel Khusus Administrator (`/api/v1/admin/*`) | Fase 3 | 🔴 Belum | Pegawai (CRUD/toggle status + revoke token/reset PW), Recycle Bin, Config WA, Logs AI, Testimoni, Store Settings. |
| MOB-11 | Real-Time Reverb WebSocket Auth & FCM Push Notification | Fase 3 | 🔴 Belum | `/api/broadcasting/auth` dengan Sanctum + tabel `user_device_tokens` & integrasi FCM. |

