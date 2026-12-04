/**
 * Format angka atau string numerik dengan pemisah ribuan titik (format Indonesia).
 * Contoh: "1500000" -> "1.500.000"
 */
export function formatNumberWithDots(value: string | number | null | undefined): string {
    if (value === null || value === undefined || value === '') return '';
    const clean = String(value).replace(/\D/g, '');
    if (!clean) return '';
    return new Intl.NumberFormat('id-ID').format(Number(clean));
}

/**
 * Mengambil hanya digit angka (menghapus titik, koma, simbol mata uang, dan spasi).
 * Contoh: "Rp 1.500.000" -> "1500000"
 */
export function getCleanNumber(value: string | number | null | undefined): string {
    if (value === null || value === undefined) return '';
    return String(value).replace(/\D/g, '');
}

/**
 * Format nominal menjadi mata uang Rupiah (IDR) tanpa desimal.
 * Contoh: 1500000 -> "Rp 1.500.000"
 */
export function formatRupiah(value: string | number | null | undefined): string {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(Number(value || 0));
}

