# 📐 Standarisasi UI/UX, Tabel, Pagination & Tombol Aksi (Web)

Dokumen ini menjadi **panduan baku (*Design System & Component Rules*)** untuk seluruh modul web **Anugerah Computer** agar tampilan, jumlah baris tabel, tata letak tombol aksi, dan tipografi konsisten di setiap halaman.

- **Berlaku Untuk**: Seluruh halaman & komponen di `resources/js/pages/**` dan `resources/js/components/**`, serta paginasi controller di `app/Http/Controllers/**`.
- **Tanggal Penetapan**: `4 Desember 2026`

---

## 1. Standar Jumlah Baris Tabel (`per_page`) & Pagination

### 1.1 Aturan Baku Jumlah Baris
Untuk menggantikan kondisi sebelumnya yang tidak seragam (5, 10, 15, dan `all` tanpa batas):

| Parameter | Standar Baku | Keterangan |
| :--- | :--- | :--- |
| **Default Baris (`per_page`)** | **`10` baris** | Berlaku seragam untuk seluruh tabel data web (`Controller::resolvePerPage()`). |
| **Pilihan Dropdown Baris** | **`10`, `25`, `50`, `100`, `Semua`** | Seragam di footer komponen global `Pagination` (`components/ui/pagination.tsx`). |
| **Rem Pengaman Backend (`all`)** | **`1.000` baris** | Selama data $\le 1.000$ baris, opsi `Semua` menampilkan 100% data. Batas `1.000` menjaga server tetap aman dari *Out of Memory*. |
| **Validasi Backend (Controller)** | `Controller::resolvePerPage($request)` | Menerima `10`, `25`, `50`, `100`, `all` (default fallback `10`). |

### 1.2 Standar Footer Pagination (`components/ui/pagination.tsx`)
- Footer tabel **tetap tampil** meskipun hanya ada 1 halaman (selama `total > 0`), dengan layout 2 sisi:
  - **Sisi Kiri**: Informasi *"Menampilkan 1 - 10 dari 42 data"* + Dropdown **`10 / 25 / 50 / 100 / Semua`** (memindahkan pemilih baris dari filter atas ke footer tabel agar toolbar filter lebih bersih).
  - **Sisi Kanan**: Tombol navigasi halaman (`‹ Sebelumnya`, nomor halaman, `Selanjutnya ›`) — tombol navigasi hanya muncul jika `last_page > 1`.

---

## 2. Standar Tombol Aksi di Baris Tabel (*Rule of 2 + More Options*)

Aturan tegas untuk menentukan kapan tombol ditampilkan langsung vs dimasukkan ke dalam menu **`More Options` (`⋯` / `MoreHorizontal`)**:

### 2.1 Ambang Batas Jumlah Tombol
1. **Total Aksi = `1` atau `2` tombol**:
   - Tampilkan **langsung semua tombol** di kolom `Aksi` (`flex justify-end gap-1`).
   - Tidak perlu membuat dropdown `MoreHorizontal`.
2. **Total Aksi $\ge$ `3` tombol** (**Rule of 2 + `⋯`**):
   - Tampilkan maksimal **2 tombol aksi paling sering dipakai (*Primary Quick Actions*)** secara langsung di baris tabel.
   - Seluruh **aksi sekunder** dan **aksi berbahaya/destruktif** (`Hapus`, `Buang ke Sampah`, `Void`, `Reset Password`, `Nonaktifkan`) **WAJIB dimasukkan ke dalam dropdown `MoreHorizontal` (`⋯`)**.
   - Di dalam dropdown, pisahkan aksi destruktif di bagian paling bawah menggunakan `<DropdownMenuSeparator />` dengan gaya `text-destructive focus:text-destructive focus:bg-destructive/10`.

> [!IMPORTANT]
> **Alasan UX**: Maksimal 2 tombol cepat + 1 ikon `⋯` menjaga lebar kolom `Aksi` tetap rapi (~110px), mencegah baris tabel meluber di layar laptop 13–14 inci, dan mencegah staf salah klik tombol *Hapus* / *Nonaktifkan* saat bekerja cepat.

### 2.2 Penerapan *Rule of 2 + `⋯`* pada Setiap Modul Web

| Modul Web | Total Aksi | Tampil Langsung (Maks 2) | Di Dalam More Options (`⋯`) | Status Saat Ini |
| :--- | :---: | :--- | :--- | :--- |
| **Servis (`/services`)** | 6 | 1. `Live Chat WA`<br>2. `Proses Operasional` | `Cetak Nota`, `Lihat/Edit Lengkap`, `Kirim Update WA`, ---, `Buang ke Sampah` *(Admin)* | ✅ Sudah sesuai standar |
| **Pegawai (`/pegawai`)** | 4 | 1. `Edit Data` | `Reset Password`, `Nonaktifkan/Aktifkan Akun`, ---, `Hapus Akun` | ✅ Sudah diseragamkan |
| **Pelanggan (`/customers`)** | 2 *(3 saat ada Edit)* | 1. `Lihat Riwayat Servis`<br>2. `Hapus` *(nanti Edit + `⋯`)* | `Hapus Pelanggan` *(saat fitur Edit ditambahkan)* | 🟡 Menunggu fitur Edit CRM |
| **Garansi (`/garansi`)** | 3 | 1. `Klaim Garansi` | `Lacak Nota Servis`, ---, `Hanguskan (Void)` | ✅ Sudah diseragamkan |
| **Katalog Produk (`/inventory/products`)** | 2 | 1. `Edit`<br>2. `Hapus` | *(Tidak perlu `⋯`, total $\le 2$)* | ✅ Sudah sesuai standar |
| **Sparepart (`/inventory/spareparts`)** | 2 | 1. `Edit`<br>2. `Hapus` | *(Tidak perlu `⋯`, total $\le 2$)* | ✅ Sudah sesuai standar |
| **Tempat Sampah (`/sampah`)** | 2 | 1. `Pulihkan`<br>2. `Hapus Permanen` | *(Icon button + tooltip seragam)* | ✅ Sudah diseragamkan |
| **Booking Online (`/sales/online`)** | 3 | 1. `Konfirmasi`<br>2. `Chat WA` | `Batalkan Booking` | 🔴 Menunggu aksi booking |
| **Testimoni (`/testimonials`)** | 3 | 1. `Terima`<br>2. `Tolak` | `Hapus Testimoni` *(+ `AlertDialog`)* | ✅ Sudah diseragamkan |

---

## 3. Standar Gaya, Ukuran & Semantik Warna Tombol

### 3.1 Tombol Header Halaman (Page CTA)
- **Maksimal 1 tombol Primary (`variant="default"`)** di pojok kanan atas untuk aksi pembuatan utama (contoh: `+ Terima Servisan`, `+ Tambah Produk`, `+ Catat Transaksi`).
- Tombol pendukung (`Export`, `Import`, `Cetak Laporan`) wajib memakai `variant="outline"` dengan `size="sm"`.
- Ukuran ikon standar di dalam tombol: `h-4 w-4`.

### 3.2 Tombol Aksi di Dalam Baris Tabel
- Wajib seragam menggunakan: `variant="ghost" size="icon" className="h-8 w-8"` dengan ikon `h-4 w-4`.
- **Wajib dibungkus `<Tooltip>`** dengan `<TooltipContent className="text-xs">` agar fungsi ikon selalu jelas saat di-hover.

### 3.3 Semantik Warna Ikon & Badge (Konsisten di Semua Modul)

| Warna | Kelas Tailwind | Penggunaan Standar |
| :--- | :--- | :--- |
| **Biru** | `text-blue-600` | Edit, Proses Operasional, Lihat Detail, Riwayat, Badge `DP Servis` |
| **Hijau Emerald** | `text-emerald-600` | Live Chat WA, Kirim WA, Pulihkan (*Restore*), Setujui, Lunas, Badge `Pelunasan Servis` |
| **Oranye / Amber** | `text-amber-600` | Peringatan, Nonaktifkan Akun, Stok Menipis, Badge `Biaya Cek (Batal)` |
| **Merah / Destructive** | `text-destructive` / `text-rose-600` | Hapus, Hapus Permanen, Tolak, Hanguskan (*Void*), Badge `Refund Pelanggan` |
| **Abu-abu Netral** | `text-slate-500` / `text-muted-foreground` | Ikon `MoreHorizontal` (`⋯`), Cetak Dokumen, Reset Password, Reset Filter |

---

## 4. Standar Layout Halaman, Filter Bar, Tabel & Modal

### 4.1 Struktur Halaman Daftar (*List Page Template*)
```text
<div className="flex flex-col space-y-6 p-4 md:p-6">
  1. Page Header  -> Kiri: <Heading title="..." description="..." /> | Kanan: 1 Primary CTA
  2. KPI Cards    -> (Opsional, khusus modul dengan ringkasan seperti Cashflow / Profit-Loss / Logs)
  3. Filter Bar   -> Kiri: Search (w-full sm:w-72, debounce 400ms) + Select Filters + Tombol Reset FilterX
                     Kanan: Secondary Actions (Export / Import)
  4. Table Card   -> <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
                       <Table>...</Table>
                       <Pagination ... perPage={...} onPerPageChange={...} />
                     </div>
</div>
```

### 4.2 Standar Tabel & Tipografi
- **Header Tabel**: `bg-muted/50`, teks jelas dan rapi, kolom angka/uang rata kanan atau monospace (`font-mono`), kolom `Aksi` selalu `text-right`.
- **Kolom `No`**: `w-[56px] text-center` menggunakan rumus `(current_page - 1) * per_page + index + 1` (dikecualikan hanya pada tabel berfoto thumbnail besar seperti Katalog Produk).
- **Empty State**: `py-10 text-center text-muted-foreground` dengan pesan kontekstual yang jelas.
- **Ukuran Font Minimum**:
  - Teks isi tabel & input: **`text-sm`** (14px).
  - Sub-teks, label, badge, tooltip: **`text-xs`** (12px).
  - **Dilarang** menggunakan font mikroskopis (`text-[9px]`, `text-[10px]`) agar nyaman dibaca kasir/teknisi di layar toko.

### 4.3 Standar Ukuran Modal & Konfirmasi
- **Modal Form Ringkas (1 Kolom)**: `sm:max-w-[500px] rounded-xl`.
- **Modal Operasional / Form 2 Kolom**: `sm:max-w-[700px]` (seperti Modal Proses Servis) hingga `sm:max-w-[850px]` (seperti Form Terima Servisan).
- **Konfirmasi Aksi Kritis** (Hapus, Hapus Permanen, Void, Reset Password, Serahkan Unit): Wajib memakai komponen **`AlertDialog`** (dilarang menggunakan `window.confirm` bawaan browser).
- **Notifikasi Umpan Balik**: Wajib memakai **`toast`** dari `sonner` melalui Inertia flash message (`flash.toast`).

---

## 5. Checklist Penerapan Standarisasi ke Seluruh Modul Web
- [x] Perbarui komponen global `components/ui/pagination.tsx` agar mendukung dropdown **`per_page` (`10 / 25 / 50 / 100 / Semua`)** dan selalu menampilkan ringkasan jumlah data.
- [x] Seragamkan default `per_page = 10` & batas aman `all = 1.000` via `Controller::resolvePerPage()` di seluruh 12 controller web (`ServiceOrder`, `Warranty`, `Pegawai`, `Trash`, `Customer`, `Product`, `SparePart`, `Procurement`, `TradeIn`, `OnlineBooking`, `Cashflow`, `Log`).
- [x] Tambahkan `<Pagination />` pada tabel yang sebelumnya tidak memilikinya (`CashflowTable`, `TradeInTable`, `OnlineBookingTable`) serta hapus pagination duplikat di `WarrantyTable` dan dropdown `per_page` duplikat di 6 filter bar atas.
- [x] Terapkan **Rule of 2 + More Options (`⋯`)** pada `PegawaiTable`, `WarrantyTable`, dan `TestimonialIndex` (sekaligus menambah `AppLayout` & `AlertDialog` hapus).
- [x] Seragamkan tombol aksi `TrashTable` ke gaya icon button + tooltip.

