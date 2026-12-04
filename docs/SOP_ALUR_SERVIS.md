# 📋 SOP Alur Bisnis Layanan Servis (Anugerah Computer)

Dokumen ini menjadi **Standar Operasional Prosedur (SOP)** resmi yang mengatur alur kerja harian bengkel, pembagian hak akses peran, pencatatan buku kas (*Cash-Basis*), kontrol stok sparepart, dan integrasi Bot WhatsApp AI pada sistem web & mobile **Anugerah Computer**.

- **Referensi Implementasi Utama**:
  - `app/Services/ServiceOrderService.php` (*Single Source of Truth* Web & Mobile API)
  - `app/Http/Requests/StoreServiceOrderRequest.php` & `UpdateServiceOrderRequest.php`
  - `resources/js/components/services/service-process-modal.tsx` & `kanban-board.tsx`
- **Berlaku Efektif**: `5 Desember 2026`

---

## 1. Prinsip Arsitektur SOP: 2 Zona & Gerbang Keuangan

Seluruh siklus hidup nota servis dibagi menjadi **2 zona** agar operasional bengkel tetap cepat di lapangan namun 100% aman secara akuntansi dan stok gudang:

```mermaid
flowchart LR
    A["1. Penerimaan Unit\n(Frontdesk)"] -->|Perlu Cek| B["Menunggu Dicek"]
    A -->|Deal di Tempat| D["Disetujui\n(+DP jika ada)"]
    B -->|Kirim Penawaran WA| C["Menunggu Konfirmasi\n(Bot WA Siaga)"]
    C -->|Setuju WA / Lisan| D
    D -->|Teknisi Kerjakan| E["Sedang Diperbaiki\n(Pasang Sparepart)"]
    E -->|Beres| F["Selesai / Siap Ambil\n(Kunci Harga & Teknisi)"]
    B -.->|Fast-Track| F
    C -.->|Fast-Track| F
    D -.->|Fast-Track| F
    F ==>|Gerbang Kasir| G["Sudah Diambil\n(Pelunasan / Refund DP + Garansi + PDF)"]
    B & C & D & E -->|Batal| H["Dibatalkan\n(Unit Masih di Toko)"]
    H ==>|Gerbang Kasir\n(Wajib Copot Sparepart)| I["Dikembalikan\n(Biaya Cek / Refund DP)"]
```

1. **Zona 1 — Operasional Teknis (`waiting_checking` → `waiting_approval` → `approved` → `in_progress` → `completed`)**
   - **Boleh *Fast-Track* maju**: staf dapat langsung menandai unit `Selesai` dari status awal jika teknisi lupa update progres di bengkel dan unit sudah siap di rak depan.
   - **Syarat wajib**: melalui formulir verifikasi **Teknisi Pengerja**, **Sparepart Terpakai**, dan **Biaya Akhir**.
   - **Status Kas**: belum mencatat transaksi pelunasan akhir maupun penerbitan garansi.
2. **Zona 2 — Gerbang Kasir & Serah Terima (`completed` → `taken`, `cancelled` → `returned`)**
   - **Wajib 2 langkah (*Two-Step Financial Gate*)**: non-administrator dilarang loncat langsung dari status awal ke `taken` tanpa melewati `completed`.
   - **Status Kas**: inilah **satu-satunya titik pencatatan arus kas akhir** (*Cash-Basis Accounting*) — pelunasan, refund kelebihan DP, biaya pengecekan, penerbitan kartu garansi, dan pengiriman nota PDF 80mm.

---

## 2. SOP Detail per Tahap

### Tahap 1 — Penerimaan Unit (`Frontdesk / Pegawai / Admin`)
1. Cari pelanggan dengan nomor WhatsApp (`08...` otomatis dinormalisasi ke `628...`) agar histori perangkat tidak duplikat.
2. Pilih 1 dari 2 skenario penerimaan:
   - **Perlu Cek Dulu**: status otomatis `Menunggu Dicek`, estimasi `Rp 0`, unit ditinggal di toko.
   - **Pengecekan Langsung & Deal di Tempat**: status langsung `Disetujui`, wajib mengisi Estimasi Biaya, boleh menerima Uang Muka (DP) dengan pilihan metode bayar (`Tunai` / `Transfer` / `QRIS`).
3. **Aturan Validasi Wajib**:
   - **DP tidak boleh melebihi Estimasi Biaya** (`down_payment <= estimated_cost`).
   - Jika servis berstatus **Inden & Unit Dibawa Pulang Pelanggan**, **wajib mengisi DP > Rp 0**.
   - Jika mencatat servisan lama yang lupa diinput, gunakan kolom **Tanggal & Jam Masuk Servis (*Backdate*)** — No. Nota (`SRV-YYYYMMDD-XXX`) dan tanggal transaksi DP di Buku Kas otomatis mengikuti tanggal tersebut.

### Tahap 2 — Diagnosa & Persetujuan Pelanggan (`Menunggu Dicek` → `Menunggu Konfirmasi` → `Disetujui`)
1. Teknisi melakukan pengecekan fisik, mengisi **Estimasi Biaya** & **Catatan Pengecekan**, lalu menekan **Kirim Penawaran WA**.
2. Status berubah ke `Menunggu Konfirmasi` dan **Bot WhatsApp AI** otomatis siaga menangkap balasan *Setuju* / *Batal* dari pelanggan.
3. Jika pelanggan menyetujui secara lisan / telepon / datang ke toko, staf dapat langsung menekan **Setuju & Mulai Kerjakan** (1 klik langsung masuk `Sedang Diperbaiki`).

### Tahap 3 — Pengerjaan, Pemasangan Sparepart & Jalur Cepat (*Fast-Track*)
1. **Pemasangan Sparepart**: setiap sparepart yang dipasang langsung memotong stok gudang (kecuali barang bertanda *Inden*).
   - Peringatan kuning **"Stok Minus"** hanya muncul jika stok aktual setelah dipotong benar-benar `< 0` (bukan saat stok tepat `0`).
2. **Penunjukan Teknisi Pengerja**:
   - Jika **Teknisi** yang menekan `Mulai Kerjakan` / `Selesai`, namanya otomatis tercatat sebagai `technician_id`.
   - Jika **Admin/Pegawai depan** yang merapikan status, wajib memilih nama teknisi sebenarnya dari dropdown **Teknisi Pengerja** agar laporan kinerja teknisi tidak salah tercatat atas nama Admin.
3. **Jalur Cepat (*Fast-Track Selesai*)**:
   - Jika unit ternyata sudah beres di rak depan namun status masih di `Menunggu Dicek`, `Menunggu Konfirmasi`, atau `Disetujui`, Admin/Teknisi cukup klik **Langsung Selesai** di modal proses (atau *drag* kartu langsung ke kolom **Selesai** di `/kanban`).
   - Verifikasi Teknisi, Sparepart Terpakai, dan Biaya Akhir dalam 1 layar → klik **Selesai & WA** (atau **Selesai Tanpa WA**).
   - Lokasi fisik unit otomatis disinkronkan ke **Di Toko (`true`)** dan `final_cost` otomatis mengikuti `estimated_cost` jika belum diubah.

### Tahap 4 — Titik Kunci Teknis (`Selesai` / `Dibatalkan`)
1. **Status `Selesai (Siap Diambil)`**:
   - Harga akhir dan sparepart terkunci. WA pemberitahuan unit siap diambil dikirim ke pelanggan.
   - Belum ada pemasukan kas pelunasan dan belum ada kartu garansi.
2. **Status `Dibatalkan (Unit Masih di Toko)`**:
   - Sistem hanya menyimpan rencana biaya pengecekan & catatan alasan batal.
   - **SOP Cash-Basis**: **belum** mencatat Kas Keluar (Refund DP) maupun Kas Masuk (Biaya Cek) ke Buku Kas karena pelanggan belum datang mengambil unit.
   - **SOP Proteksi Fisik Sparepart**: jika masih ada sparepart terpasang di unit yang batal, sistem menampilkan daftar sparepart tersebut beserta tombol **Copot** dan **memblokir pengembalian unit (`RETURNED`)** sampai seluruh sparepart dicabut secara fisik & dihapus dari nota.

### Tahap 5 — Gerbang Kasir & Serah Terima (`Sudah Diambil` / `Dikembalikan`)
1. **Serah Terima Sukses (`TAKEN` — Sudah Diambil / Lunas)**:
   - **Pelunasan (`Biaya Akhir > DP`)**: mencatat Kas Masuk `Pelunasan Servis` sebesar `Biaya Akhir − DP` sesuai metode bayar pelunasan (**tanpa mengubah metode bayar transaksi DP hari pertama**).
   - **Lunas di Awal (`Biaya Akhir == DP`)**: tidak ada transaksi kas tambahan.
   - **Kelebihan Bayar DP (`DP > Biaya Akhir`)**: otomatis mencatat Kas Keluar `Refund Pelanggan` sebesar `DP − Biaya Akhir` agar laci kasir cocok dengan Buku Kas.
   - **Garansi**: menerbitkan kartu garansi `GAR-YYYYMMDD-XXX` (kecuali unit bertanda `KLAIM GARANSI`). Durasi garansi tetap dapat dikoreksi oleh Admin dari halaman Detail Servis (`/services/{id}`).
   - **Dokumen**: mengirim pesan WA + Struk Nota PDF 80mm.
2. **Serah Terima Batal (`RETURNED` — Dikembalikan ke Pelanggan)**:
   - Hanya dapat dieksekusi setelah seluruh sparepart terpasang dicopot (stok otomatis kembali ke gudang).
   - Mencatat Kas Keluar `Refund Pelanggan` (nominal refund tidak boleh melebihi DP awal) dan/atau Kas Masuk `Biaya Pengecekan` (jika biaya cek melebihi DP).

### Tahap 6 — Aturan Koreksi, Rollback, Refund Garansi & Penghapusan Nota
1. **Refund Garansi Penuh / Sebagian (Unit Kambuh & Tidak Diperbaiki Lagi)**:
   - **Prinsip Akuntansi**: nota servis lama **tidak** dihapus/diedit agar tutup buku sebelumnya tidak rusak. Pengembalian dana dicatat sebagai transaksi **Kas Keluar baru (`Refund Pelanggan`)** pada tanggal refund sesuai metode bayar keluar (`Tunai`/`Transfer`/`QRIS`), dengan batas maksimal sebesar total uang yang pernah dibayar pelanggan pada nota asal.
   - **Skenario A (Langsung dari `/garansi`)**: Admin/Pegawai memilih **Refund Garansi** di menu `⋯` → pilih `Full 100%` / `50%` / nominal manual, metode bayar, dan alasan → sistem mencatat Kas Keluar & otomatis menutup kartu garansi menjadi **`VOID`** agar tidak bisa diklaim dua kali.
   - **Skenario B (Dari Tiket `KLAIM GARANSI` yang Dibatalkan di `/services`)**: saat tiket klaim dibatalkan (`CANCELLED`) dan akan dikembalikan (`RETURNED`), modal otomatis menarik total bayar nota asal dan menyediakan tombol cepat **`Refund Full Garansi`** → saat dikembalikan, sistem mencatat Kas Keluar `Refund Pelanggan` & otomatis menandai kartu garansi asal **`VOID`** *(jika di-rollback dari `RETURNED`, transaksi refund dibersihkan & kartu garansi asal diaktifkan kembali jika masa berlakunya masih berjalan)*.
2. **Rollback dari `TAKEN` / `RETURNED` ke Status Aktif**:
   - Transaksi kas akhir (`Pelunasan Servis`, `Biaya Pengecekan`, `Refund Pelanggan`) dan kartu garansi yang terlanjur terbit otomatis dibersihkan.
   - Transaksi **DP Awal** (beserta metode bayar aslinya) tetap dipertahankan utuh.
3. **Penghapusan Nota (`destroy` — Khusus Administrator)**:
   - Hanya diperbolehkan untuk nota yang belum masuk tahap `Sedang Diperbaiki`, `Selesai`, `Sudah Diambil`, atau `Dikembalikan`.
   - Sebelum nota di-*soft-delete*, sistem otomatis memulihkan stok seluruh sparepart non-inden yang pernah terpasang serta membersihkan transaksi kas dan garansi terkait.

---

## 3. Matriks Pembagian Peran (RBAC)

| Aktivitas Operasional | Administrator | Pegawai / Frontdesk | Teknisi | Bot WA AI |
| :--- | :---: | :---: | :---: | :---: |
| Daftar Servis Baru & Input DP / Backdate | ✅ | ✅ | ✅ | ❌ |
| Edit Penuh Data Pelanggan, Perangkat & Tanggal | ✅ | ✅ | ❌ | ❌ |
| Update Progres, Pasang/Copot Sparepart & Fast-Track Selesai | ✅ | ✅ | ✅ | ❌ |
| Ubah `Menunggu Konfirmasi` → `Disetujui` / `Dibatalkan` otomatis | ✅ | ✅ | ✅ | ✅ |
| Serah Terima Kasir (`TAKEN` / `RETURNED`) & Cetak PDF | ✅ | ✅ | ✅ *(sesuai fleksibilitas toko)* | ❌ |
| Loncat Bebas Status / Hapus Nota Servis | ✅ | ❌ | ❌ | ❌ |

