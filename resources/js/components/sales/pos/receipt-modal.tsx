import { CheckCircle2, Printer } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import type { PosInvoiceData, PosStoreInfo } from '@/types/pos';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    invoice: PosInvoiceData | null;
    storeInfo?: PosStoreInfo;
}

const getMethodLabel = (method?: string) => {
    switch (method) {
        case 'transfer':
            return 'Transfer Bank';
        case 'qris':
            return 'QRIS';
        default:
            return 'Tunai';
    }
};

export function ReceiptModal({ isOpen, onClose, invoice, storeInfo }: Props) {
    if (!invoice) return null;

    const formatRupiah = (angka: number) =>
        new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0,
        }).format(angka);

    const handlePrint = () => {
        window.print();
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="print-content sm:max-w-[425px]">
                <DialogHeader className="print-hide text-center sm:text-center">
                    <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/30">
                        <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <DialogTitle className="text-lg font-bold">Struk Pembayaran POS</DialogTitle>
                    <DialogDescription>
                        Transaksi tercatat di Arus Kas dan stok gudang telah diperbarui.
                    </DialogDescription>
                </DialogHeader>

                {/* Struk Area */}
                <div className="mt-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 font-mono text-xs dark:border-slate-700 dark:bg-slate-900/50">
                    <div className="mb-3 border-b border-dashed border-slate-300 pb-3 text-center dark:border-slate-700">
                        {storeInfo?.logo_path && (
                            <img
                                src={storeInfo.logo_path}
                                alt={storeInfo.name}
                                className="mx-auto mb-1.5 max-h-10 w-auto object-contain"
                            />
                        )}
                        <div className="text-sm font-bold tracking-wider uppercase">
                            {storeInfo?.name || 'Anugerah Computer'}
                        </div>
                        {storeInfo?.address && (
                            <div className="mt-0.5 text-xs text-muted-foreground">
                                {storeInfo.address}
                            </div>
                        )}
                        {storeInfo?.phone && (
                            <div className="text-xs text-muted-foreground">
                                WA: {storeInfo.phone}
                            </div>
                        )}
                        <div className="mt-2 font-semibold text-foreground">
                            {invoice.invoice_number}
                        </div>
                        {invoice.date && (
                            <div className="text-xs text-muted-foreground">{invoice.date}</div>
                        )}
                    </div>

                    <div className="mb-3 space-y-0.5 border-b border-dashed border-slate-300 pb-2 text-xs text-muted-foreground dark:border-slate-700">
                        <div className="flex justify-between">
                            <span>Kasir</span>
                            <span className="text-foreground">{invoice.cashier_name || 'Kasir'}</span>
                        </div>
                        <div className="flex justify-between">
                            <span>Pelanggan</span>
                            <span className="text-foreground">
                                {invoice.customer_name || 'Pelanggan Umum'}
                            </span>
                        </div>
                    </div>

                    <div className="mb-3 space-y-2.5">
                        {invoice.items.map((item, i) => (
                            <div key={i} className="flex justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                    <div className="line-clamp-2 font-medium text-foreground">
                                        {item.name}
                                    </div>
                                    <div className="text-muted-foreground">
                                        {item.quantity} x {formatRupiah(item.price)}
                                    </div>
                                </div>
                                <div className="shrink-0 font-semibold text-foreground">
                                    {formatRupiah(item.subtotal)}
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="space-y-1 border-t border-dashed border-slate-300 pt-3 pb-3 dark:border-slate-700">
                        <div className="flex justify-between">
                            <span>Subtotal</span>
                            <span>{formatRupiah(invoice.total_amount)}</span>
                        </div>
                        {invoice.discount > 0 && (
                            <div className="flex justify-between text-rose-600 dark:text-rose-400">
                                <span>Diskon</span>
                                <span>-{formatRupiah(invoice.discount)}</span>
                            </div>
                        )}
                        <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 text-sm font-bold dark:border-slate-800">
                            <span>TOTAL</span>
                            <span>{formatRupiah(invoice.final_amount)}</span>
                        </div>
                    </div>

                    <div className="space-y-1 pt-1">
                        <div className="flex justify-between">
                            <span>Bayar ({getMethodLabel(invoice.payment_method)})</span>
                            <span>{formatRupiah(invoice.paid_amount)}</span>
                        </div>
                        <div className="flex justify-between font-semibold">
                            <span>Kembali</span>
                            <span>{formatRupiah(invoice.change)}</span>
                        </div>
                    </div>

                    {invoice.warranties && invoice.warranties.length > 0 && (
                        <div className="mt-3 space-y-1 border-t border-dashed border-slate-300 pt-2.5 text-xs dark:border-slate-700">
                            <div className="font-bold uppercase">Garansi Unit Laptop</div>
                            {invoice.warranties.map((w) => (
                                <div key={w.warranty_code} className="flex justify-between">
                                    <span className="font-semibold">{w.warranty_code}</span>
                                    <span className="text-muted-foreground">s/d {w.end_date}</span>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="mt-4 border-t border-dashed border-slate-300 pt-3 text-center text-xs text-muted-foreground dark:border-slate-700">
                        Terima Kasih Atas Kunjungan Anda!
                    </div>
                </div>

                <DialogFooter className="print-hide mt-4 sm:justify-between">
                    <Button type="button" variant="outline" onClick={onClose}>
                        Tutup (ESC)
                    </Button>
                    <Button type="button" onClick={handlePrint} className="gap-2">
                        <Printer className="h-4 w-4" />
                        Cetak Struk
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
