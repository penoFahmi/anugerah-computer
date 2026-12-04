# 📊 Progress Tracker & Status Fitur

*Terakhir Diperbarui: 4 Desember 2026*  
*Status Keseluruhan Proyek: **~95% Selesai (Web) | Fase 1 Selesai (Mobile API — Dijeda)***

---

## 📌 Indikator Status
- 🟢 **Selesai (Done)**: Fitur telah selesai diimplementasikan (frontend + backend) dan siap digunakan.
- 🟡 **Parsial / Dalam Pengerjaan (In Progress)**: UI atau backend sudah ada sebagian, namun alur proses belum 100% tuntas.
- 🔴 **Belum Dikerjakan (To-Do)**: Fitur direncanakan tetapi belum diimplementasikan.

---

## 1. 🔧 Modul Layanan Servis & Kanban
| ID | Fitur | Status | Catatan Teknis / Detail |
| :---: | :--- | :---: | :--- |
| SRV-01 | Pendaftaran Tiket Servis Baru | 🟢 Selesai | Auto-create Pelanggan & Perangkat (*firstOrCreate*), no nota `SRV-YYYYMMDD-XXX`, pencatatan otomatis kas masuk DP ke buku kas. |
| SRV-02 | Daftar Antrean & Filter Servis (`/services`) | 🟢 Selesai | Filter status, teknisi, pencarian nota/pelanggan/perangkat, paginasi dinamis. |
| SRV-03 | Papan Operasi Kanban (`/kanban`) | 🟢 Selesai | Drag-and-drop antar kolom status, integrasi WebSocket/event broadcast. |
| SRV-04 | Pasang & Copot Sparepart di Servisan | 🟢 Selesai | Integrasi `attachSparepart` (potong stok) dan `detachSparepart` (kembalikan stok fisik). |
| SRV-05 | Cetak Nota Penerimaan & Lunas (PDF) | 🟢 Selesai | Template Blade `DomPDF` ukuran kertas termal 80mm (`226.77 x 600 pt`). |
| SRV-06 | Pemicu Penawaran Estimasi via WhatsApp | 🟢 Selesai | Tombol kirim penawaran estimasi langsung via `WaGateway::sendMessage`. |
| SRV-07 | Ekspor & Impor Servis via Excel | 🟢 Selesai | Template CSV dan ekspor/impor massal format `.xlsx`. |
| SRV-08 | Pengiriman Otomatis Struk PDF Lunas ke WA | 🟢 Selesai | Job antrean `SendFinalReceiptPdf` menyimpan ke storage publik lalu kirim link dokumen via WA. |
| SRV-09 | Integritas Kas & Rollback Idempoten | 🟢 Selesai | Logika `syncServiceFinancials`: pelunasan hanya mencatat sisa tagihan (`final - DP`), auto-rollback kas masuk fiktif dan garansi saat salah klik status mundur dari `taken`/`returned`. |
| SRV-10 | Pembatalan Fleksibel & Refund DP Kasir | 🟢 Selesai | Pembatalan gratis/berbayar, opsi refund DP (full, potong cek, hangus), petunjuk visual fisik kasir (Kas Keluar vs Kas Masuk), dan rollback bebas bug. |
| SRV-11 | Pemisahan Jelas DP vs Pelunasan Servis di Kasir | 🟢 Selesai | Eliminasi input rancu DP di modal serahkan unit, kalkulasi otomatis sisa pelunasan, badge warna kategori arus kas, dan koreksi histori pembukuan. |

---

## 2. 🛡️ Modul Garansi (Warranty)
| ID | Fitur | Status | Catatan Teknis / Detail |
| :---: | :--- | :---: | :--- |
| WRN-01 | Penerbitan Kartu Garansi Otomatis | 🟢 Selesai | Terbit otomatis saat servis ditandai `completed` / `taken` dengan masa aktif yang ditentukan. |
| WRN-02 | Monitoring Status Garansi (`/garansi`) | 🟢 Selesai | Status: *Aktif*, *Klaim*, *Kedaluwarsa*, *Hangus (Void)*. |
| WRN-03 | Klaim Garansi (`/garansi/{id}/claim`) | 🟢 Selesai | Membuat servis baru berbiaya Rp 0 yang mereferensikan kartu garansi asal. |
| WRN-04 | Pembatalan Garansi (*Void*) | 🟢 Selesai | Aksi pembatalan jika segel rusak atau human error pengguna. |

---

## 3. 🛒 Modul Penjualan & Kasir (POS)
| ID | Fitur | Status | Catatan Teknis / Detail |
| :---: | :--- | :---: | :--- |
| POS-01 | Antarmuka Kasir Retail (`/sales/pos`) | 🟢 Selesai | Cari produk/sparepart, keranjang belanja, hitung diskon, uang bayar & kembalian. |
| POS-02 | Pemrosesan Transaksi Atomik POS | 🟢 Selesai | `DB::transaction`: nomor faktur `INV-`, potong stok sparepart, update laptop `sold`, catat kas masuk. |
| POS-03 | Cetak Struk Belanja Kasir | 🟢 Selesai | Data struk dipancarkan via flash session untuk preview & cetak struk kasir. |
| POS-04 | Pembelian Laptop Bekas / Trade-In (`/sales/trade-in`) | 🟢 Selesai | Catat unit bekas dari pelanggan, no faktur `TRD-`, pilihan metode bayar (`Tunai`/`Transfer`/`QRIS`), catat pengeluaran kas (`TransactionCategory::TRADE_IN`). |
| POS-05 | Antrean Pesanan Daring (`/sales/online`) | 🟡 Parsial | Tampilan tabel antrean booking ada, **namun** tombol aksi konfirmasi/batal oleh admin belum tersedia. |
| POS-06 | Formulir Booking Online dari Katalog Publik | 🔴 Belum | Belum ada form/modal "Pesan / Booking Unit" di halaman katalog (`/katalog`) untuk pelanggan. |

---

## 4. 📦 Modul Inventaris & Stok
| ID | Fitur | Status | Catatan Teknis / Detail |
| :---: | :--- | :---: | :--- |
| INV-01 | Katalog Unit Laptop/PC (`/inventory/products`) | 🟢 Selesai | CRUD laptop, upload foto, status (*ready*, *booked*, *sold*), spesifikasi (RAM, storage, dll). |
| INV-02 | Manajemen Sparepart (`/inventory/spareparts`) | 🟢 Selesai | CRUD suku cadang, penomoran SKU, kategori, harga jual/beli, stok gudang. |
| INV-03 | Peringatan Stok Menipis (*Low Stock Alert*) | 🟢 Selesai | Deteksi otomatis sparepart dengan stok $\le 5$ di menu inventory (dieliminasi dari dashboard agar terfokus ke arus kas). |
| INV-04 | Pengadaan Barang / Procurement (`/inventory/procurement`) | 🟢 Selesai | Form restock barang dari supplier dengan pilihan metode bayar (`Tunai`/`Transfer`/`QRIS`) dan integrasi beban pengeluaran kas toko. |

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
| CRM-01 | Daftar Pelanggan & Analitik Kunjungan (`/customers`) | 🟢 Selesai | Menampilkan nama, kontak HP, alamat, total frekuensi servis, dan tanggal servis terakhir. |
| CRM-02 | Hapus Data Pelanggan (*Soft Delete*) | 🟢 Selesai | Soft delete aman terintegrasi dengan proteksi relasi data servis. |
| CRM-03 | Formulir Edit Manual Data Pelanggan | 🔴 Belum | Belum ada modal untuk edit nama, no telepon, atau alamat pelanggan langsung dari menu CRM. |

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
| WAI-12 | Monitoring & Metrik Evaluasi Skripsi (`/logs`) | 🟢 Selesai | Menghitung rata-rata skor keyakinan SVM, penghematan token LLM, dan tingkat otonomi bot. |

---

## 8. 👨‍💼 Modul Staf, Role & Hak Akses
| ID | Fitur | Status | Catatan Teknis / Detail |
| :---: | :--- | :---: | :--- |
| USR-01 | Manajemen Staf / Pegawai (`/pegawai`) | 🟢 Selesai | Tambah pegawai baru, update profil, Spatie Roles (*administrator*, *teknisi*, *pegawai*). |
| USR-02 | Reset Kata Sandi Staf | 🟢 Selesai | Kembalikan password ke default (`password`). |
| USR-03 | Toggle Status Aktif Pegawai | 🟢 Selesai | Menonaktifkan staf yang cuti/keluar tanpa menghapus akunnya. |
| USR-04 | Proteksi Tindakan Mandiri | 🟢 Selesai | Administrator dicegah menghapus atau menonaktifkan akunnya sendiri. |

---

## 9. 🗑️ Modul Tempat Sampah & Arsip Data (`/sampah`)
| ID | Fitur | Status | Catatan Teknis / Detail |
| :---: | :--- | :---: | :--- |
| TSH-01 | Pengarsipan Data Terhapus (*Recycle Bin*) | 🟢 Selesai | Menampung soft deletes dari Staf (User), Pelanggan (Customer), dan Nota Servis. |
| TSH-02 | Aksi Pulihkan Data (*Restore*) | 🟢 Selesai | Mengembalikan record yang terhapus ke tabel asalnya. |
| TSH-03 | Hapus Permanen (*Force Delete*) | 🟢 Selesai | Menghapus tuntas data dari database. |
| TSH-04 | Dukungan Produk & Sparepart di Tempat Sampah | 🟡 Parsial | Model `Product` & `SparePart` sudah soft-delete, namun belum dimasukkan ke filter `/sampah`. |

---

## 10. 🌐 Pengaturan Toko, Landing Page & Testimoni
| ID | Fitur | Status | Catatan Teknis / Detail |
| :---: | :--- | :---: | :--- |
| SET-01 | Konfigurasi Informasi Toko (`/settings/store`) | 🟢 Selesai | Nama toko, kontak WA/sosmed, jam operasional, alamat, maps embed, dan upload logo toko. |
| SET-02 | Banner Slider Hero Landing Page | 🟢 Selesai | Upload multiple gambar slider dengan penyimpanan di disk public. |
| SET-03 | Manajemen Testimoni Publik (`/testimonials`) | 🟢 Selesai | Moderasi ulasan dari publik: setujui (*approved*), tolak (*rejected*), atau hapus (*destroy*). |
| SET-04 | Formulir Kirim Ulasan Publik | 🟢 Selesai | Form rating bintang dan komentar langsung dari landing page (`/`). |
| SET-05 | Katalog Publik (`/katalog`) | 🟢 Selesai | Daftar laptop ready, detail spesifikasi, filter pencarian, dan tombol kontak WhatsApp toko. |
| SET-06 | Konfigurasi WhatsApp Baileys (`/config/wa`) | 🟢 Selesai | QR Code scanner status koneksi server Node.js dan tombol logout sesi. |

---

## 11. 🧪 Pengujian & Kualitas Kode (QA)
| ID | Aspek Pengujian | Status | Catatan Teknis / Detail |
| :---: | :--- | :---: | :--- |
| TST-01 | Build Frontend Produksi (`npm run build`) | 🟢 Lolos | Vite/Rolldown berhasil build 100% tanpa kegagalan fatal. |
| TST-02 | Strict Type Checking (`tsc --noEmit`) | 🟡 75 Warning | Perlu penyesuaian tipe `PageProps` Inertia dan export interface. |
| TST-03 | Automated Feature Tests (`php artisan test`) | 🔴 Belum | Perlu penambahan suite pengujian khusus alur Servis, POS, Garansi, dan Webhook AI. |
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

