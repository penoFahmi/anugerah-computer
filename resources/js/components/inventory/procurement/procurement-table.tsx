import { Link } from '@inertiajs/react';
import { Banknote, CreditCard, ExternalLink, QrCode, ReceiptText } from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import Pagination from '@/components/ui/pagination';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import type { PaginatedData } from '@/types/global';
import type { Procurement } from '@/types/procurement';

interface Props {
    procurements: PaginatedData<Procurement>;
}

const getPaymentBadge = (method?: string) => {
    switch (method) {
        case 'transfer':
            return {
                label: 'Transfer',
                Icon: CreditCard,
                className:
                    'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-300',
            };
        case 'qris':
            return {
                label: 'QRIS',
                Icon: QrCode,
                className:
                    'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-800 dark:bg-violet-950/40 dark:text-violet-300',
            };
        default:
            return {
                label: 'Tunai',
                Icon: Banknote,
                className:
                    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300',
            };
    }
};

export function ProcurementTable({ procurements }: Props) {
    const [detailItem, setDetailItem] = useState<Procurement | null>(null);

    const formatRupiah = (angka: string | number) =>
        new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0,
        }).format(Number(angka));

    const formatDate = (dateString: string) =>
        new Intl.DateTimeFormat('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        }).format(new Date(dateString));

    return (
        <TooltipProvider>
            <Table>
                <TableHeader>
                    <TableRow className="bg-muted/50">
                        <TableHead className="w-[55px] text-center">No</TableHead>
                        <TableHead>Tanggal</TableHead>
                        <TableHead>Keterangan &amp; Supplier</TableHead>
                        <TableHead>Metode</TableHead>
                        <TableHead>Petugas</TableHead>
                        <TableHead className="text-right">Total Uang Keluar</TableHead>
                        <TableHead className="w-[70px] text-right">Detail</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {procurements.data.length === 0 ? (
                        <TableRow>
                            <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                                Tidak ada riwayat pengadaan stok barang yang sesuai filter.
                            </TableCell>
                        </TableRow>
                    ) : (
                        procurements.data.map((p, index) => {
                            const pm = getPaymentBadge(p.payment_method);
                            const MethodIcon = pm.Icon;

                            return (
                                <TableRow key={p.id}>
                                    <TableCell className="text-center text-sm text-muted-foreground">
                                        {(procurements.current_page - 1) * procurements.per_page + index + 1}
                                    </TableCell>
                                    <TableCell className="whitespace-nowrap font-mono text-xs text-muted-foreground">
                                        {formatDate(p.transaction_date)}
                                    </TableCell>
                                    <TableCell className="max-w-[320px]">
                                        <button
                                            type="button"
                                            onClick={() => setDetailItem(p)}
                                            className="block w-full truncate text-left text-sm font-medium text-foreground hover:text-primary"
                                            title={p.notes}
                                        >
                                            {p.notes}
                                        </button>
                                    </TableCell>
                                    <TableCell>
                                        <Badge
                                            variant="outline"
                                            className={`gap-1 text-xs font-normal ${pm.className}`}
                                        >
                                            <MethodIcon className="h-3 w-3" />
                                            {pm.label}
                                        </Badge>
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant="secondary" className="text-xs font-normal capitalize">
                                            {p.user?.name ?? 'Admin'}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="text-right font-mono text-sm font-bold text-rose-600 dark:text-rose-400">
                                        - {formatRupiah(p.amount)}
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <Button
                                                    type="button"
                                                    size="icon"
                                                    variant="ghost"
                                                    className="h-8 w-8 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                                                    onClick={() => setDetailItem(p)}
                                                >
                                                    <ReceiptText className="h-4 w-4" />
                                                </Button>
                                            </TooltipTrigger>
                                            <TooltipContent className="text-xs">
                                                Lihat Detail Pengadaan
                                            </TooltipContent>
                                        </Tooltip>
                                    </TableCell>
                                </TableRow>
                            );
                        })
                    )}
                </TableBody>
            </Table>

            <Pagination
                links={procurements.links}
                from={procurements.from}
                to={procurements.to}
                total={procurements.total}
            />

            {/* Modal Detail Pengadaan */}
            <Dialog
                open={Boolean(detailItem)}
                onOpenChange={(open) => !open && setDetailItem(null)}
            >
                <DialogContent className="sm:max-w-[480px]">
                    {detailItem && (
                        <>
                            <DialogHeader>
                                <DialogTitle className="flex items-center gap-2 text-base">
                                    <ReceiptText className="h-4 w-4 text-primary" />
                                    Detail Transaksi Pengadaan #{detailItem.id}
                                </DialogTitle>
                                <DialogDescription className="text-xs">
                                    Dicatat pada {formatDate(detailItem.transaction_date)}
                                </DialogDescription>
                            </DialogHeader>

                            <div className="space-y-4">
                                <div className="rounded-lg border bg-rose-50/50 p-3.5 text-center dark:bg-rose-950/20">
                                    <div className="text-xs text-muted-foreground">
                                        Total Uang Keluar
                                    </div>
                                    <div className="mt-1 font-mono text-2xl font-bold text-rose-600 dark:text-rose-400">
                                        - {formatRupiah(detailItem.amount)}
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3 text-xs">
                                    <div className="rounded-lg border p-2.5">
                                        <div className="text-muted-foreground">Metode Pembayaran</div>
                                        <div className="mt-1 font-medium text-foreground">
                                            {getPaymentBadge(detailItem.payment_method).label}
                                        </div>
                                    </div>
                                    <div className="rounded-lg border p-2.5">
                                        <div className="text-muted-foreground">Petugas Pencatat</div>
                                        <div className="mt-1 font-medium text-foreground">
                                            {detailItem.user?.name ?? 'Admin'}
                                        </div>
                                    </div>
                                </div>

                                <div className="rounded-lg border p-3 text-xs">
                                    <div className="mb-1 font-semibold text-foreground">
                                        Keterangan Barang &amp; Supplier
                                    </div>
                                    <p className="leading-relaxed whitespace-pre-wrap text-muted-foreground">
                                        {detailItem.notes}
                                    </p>
                                </div>

                                <div className="flex justify-end border-t pt-3">
                                    <Button asChild variant="outline" size="sm">
                                        <Link href="/finance/cashflow?category=pembelian_stok_sparepart">
                                            Lihat di Arus Kas
                                            <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                                        </Link>
                                    </Button>
                                </div>
                            </div>
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </TooltipProvider>
    );
}
