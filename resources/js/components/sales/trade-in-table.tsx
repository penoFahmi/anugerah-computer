import { useForm } from '@inertiajs/react';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';
import {
    Banknote,
    CreditCard,
    Eye,
    Loader2,
    PackageOpen,
    QrCode,
    Store,
} from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import InputError from '@/components/ui/input-error';
import { Label } from '@/components/ui/label';
import Pagination from '@/components/ui/pagination';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { formatIndonesianPhone } from '@/lib/utils';
import type { PaginatedData } from '@/types/global';
import type { TradeIn } from '@/types/sales';

interface TradeInTableProps {
    tradeIns: PaginatedData<TradeIn>;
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

const formatNumberWithDots = (val: string) => {
    const clean = val.replace(/\D/g, '');
    return clean ? new Intl.NumberFormat('id-ID').format(Number(clean)) : '';
};

export function TradeInTable({ tradeIns }: TradeInTableProps) {
    const [detailItem, setDetailItem] = useState<TradeIn | null>(null);
    const [promoteItem, setPromoteItem] = useState<TradeIn | null>(null);

    const { data, setData, post, processing, errors, clearErrors } = useForm({
        name: '',
        brand: '',
        processor: '',
        ram: '',
        storage: '',
        vga: '',
        selling_price: '',
        warranty_days: '30',
        condition_notes: '',
    });

    const formatCurrency = (amount: number) =>
        new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0,
        }).format(amount);

    const openPromoteModal = (item: TradeIn) => {
        clearErrors();
        // Estimasi harga jual awal +20% (pembulatan 50rb)
        const suggestedPrice = Math.ceil((item.purchase_price * 1.2) / 50000) * 50000;
        setData({
            name: item.item_name,
            brand: item.item_name.split(' ')[0] ?? '',
            processor: '',
            ram: '',
            storage: '',
            vga: '',
            selling_price: String(suggestedPrice),
            warranty_days: '30',
            condition_notes: [item.specification_summary, item.condition_notes]
                .filter(Boolean)
                .join('\n'),
        });
        setPromoteItem(item);
    };

    const submitPromote = (e: React.FormEvent) => {
        e.preventDefault();
        if (!promoteItem) return;
        post(`/sales/trade-in/${promoteItem.id}/promote`, {
            preserveScroll: true,
            onSuccess: () => setPromoteItem(null),
        });
    };

    return (
        <TooltipProvider>
            <div>
                <Table>
                    <TableHeader>
                        <TableRow className="bg-muted/50">
                            <TableHead className="w-[56px] text-center">No</TableHead>
                            <TableHead>No. Pembelian</TableHead>
                            <TableHead>Pelanggan</TableHead>
                            <TableHead>Barang &amp; Spesifikasi</TableHead>
                            <TableHead>Metode</TableHead>
                            <TableHead className="text-right">Harga Beli</TableHead>
                            <TableHead>Tanggal</TableHead>
                            <TableHead className="w-[100px] text-right">Aksi</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {tradeIns.data.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                                    <div className="flex flex-col items-center justify-center">
                                        <PackageOpen className="mb-2 h-10 w-10 opacity-20" />
                                        <span className="text-sm">
                                            Belum ada transaksi pembelian barang bekas yang sesuai filter.
                                        </span>
                                    </div>
                                </TableCell>
                            </TableRow>
                        ) : (
                            tradeIns.data.map((item, index) => {
                                const pm = getPaymentBadge(item.payment_method);
                                const MethodIcon = pm.Icon;
                                const rowNumber =
                                    (tradeIns.current_page - 1) * tradeIns.per_page + index + 1;

                                return (
                                    <TableRow key={item.id}>
                                        <TableCell className="text-center font-mono text-xs text-muted-foreground">
                                            {rowNumber}
                                        </TableCell>
                                        <TableCell className="font-mono text-sm font-medium">
                                            {item.purchase_number}
                                        </TableCell>
                                        <TableCell>
                                            <div className="text-sm font-medium text-foreground">
                                                {item.customer?.name || 'Umum'}
                                            </div>
                                            {item.customer?.phone && (
                                                <div className="font-mono text-xs text-muted-foreground">
                                                    {formatIndonesianPhone(item.customer.phone)}
                                                </div>
                                            )}
                                        </TableCell>
                                        <TableCell className="max-w-[260px]">
                                            <div className="truncate text-sm font-medium text-foreground">
                                                {item.item_name}
                                            </div>
                                            <div className="line-clamp-1 text-xs text-muted-foreground">
                                                {item.specification_summary}
                                            </div>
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
                                        <TableCell className="text-right font-mono text-sm font-semibold text-rose-600 dark:text-rose-400">
                                            - {formatCurrency(item.purchase_price)}
                                        </TableCell>
                                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                                            <div>
                                                {format(new Date(item.created_at), 'dd MMM yyyy', {
                                                    locale: id,
                                                })}
                                            </div>
                                            {item.user_name && (
                                                <div className="text-xs opacity-80">
                                                    oleh {item.user_name}
                                                </div>
                                            )}
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <div className="flex items-center justify-end gap-1">
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <Button
                                                            type="button"
                                                            size="icon"
                                                            variant="ghost"
                                                            className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                                            onClick={() => setDetailItem(item)}
                                                        >
                                                            <Eye className="h-4 w-4" />
                                                        </Button>
                                                    </TooltipTrigger>
                                                    <TooltipContent className="text-xs">
                                                        Detail Pembelian
                                                    </TooltipContent>
                                                </Tooltip>

                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <Button
                                                            type="button"
                                                            size="icon"
                                                            variant="ghost"
                                                            className="h-8 w-8 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                                                            onClick={() => openPromoteModal(item)}
                                                        >
                                                            <Store className="h-4 w-4" />
                                                        </Button>
                                                    </TooltipTrigger>
                                                    <TooltipContent className="text-xs">
                                                        Masukkan ke Katalog Laptop
                                                    </TooltipContent>
                                                </Tooltip>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                );
                            })
                        )}
                    </TableBody>
                </Table>

                <Pagination
                    links={tradeIns.links}
                    from={tradeIns.from}
                    to={tradeIns.to}
                    total={tradeIns.total}
                />
            </div>

            {/* Modal Detail Trade-In */}
            <Dialog open={Boolean(detailItem)} onOpenChange={(o) => !o && setDetailItem(null)}>
                <DialogContent className="sm:max-w-[500px]">
                    {detailItem && (
                        <>
                            <DialogHeader>
                                <DialogTitle className="text-base">
                                    Detail Pembelian {detailItem.purchase_number}
                                </DialogTitle>
                                <DialogDescription className="text-xs">
                                    Penjual: {detailItem.customer?.name || 'Umum'} •{' '}
                                    {format(new Date(detailItem.created_at), 'dd MMM yyyy, HH:mm', {
                                        locale: id,
                                    })}
                                </DialogDescription>
                            </DialogHeader>

                            <div className="space-y-3 text-xs">
                                <div className="rounded-lg border bg-rose-50/50 p-3 text-center dark:bg-rose-950/20">
                                    <div className="text-muted-foreground">Harga Beli Disetujui</div>
                                    <div className="mt-0.5 font-mono text-xl font-bold text-rose-600 dark:text-rose-400">
                                        {formatCurrency(detailItem.purchase_price)}
                                    </div>
                                    <div className="mt-0.5 text-muted-foreground">
                                        Metode: {getPaymentBadge(detailItem.payment_method).label} •
                                        Petugas: {detailItem.user_name || 'Admin'}
                                    </div>
                                </div>

                                <div className="rounded-lg border p-3">
                                    <div className="font-semibold text-foreground">
                                        {detailItem.item_name}
                                    </div>
                                    {detailItem.serial_number && (
                                        <div className="mt-0.5 font-mono text-muted-foreground">
                                            SN/IMEI: {detailItem.serial_number}
                                        </div>
                                    )}
                                </div>

                                <div className="rounded-lg border p-3">
                                    <div className="mb-1 font-semibold text-foreground">
                                        Ringkasan Spesifikasi
                                    </div>
                                    <p className="whitespace-pre-wrap text-muted-foreground">
                                        {detailItem.specification_summary || '-'}
                                    </p>
                                </div>

                                <div className="rounded-lg border p-3">
                                    <div className="mb-1 font-semibold text-foreground">
                                        Kondisi &amp; Kelengkapan
                                    </div>
                                    <p className="whitespace-pre-wrap text-muted-foreground">
                                        {detailItem.condition_notes || '-'}
                                    </p>
                                </div>
                            </div>

                            <DialogFooter>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setDetailItem(null)}
                                >
                                    Tutup
                                </Button>
                                <Button
                                    type="button"
                                    onClick={() => {
                                        const target = detailItem;
                                        setDetailItem(null);
                                        openPromoteModal(target);
                                    }}
                                >
                                    <Store className="mr-2 h-4 w-4" />
                                    Masukkan ke Katalog
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </DialogContent>
            </Dialog>

            {/* Modal Promosi Unit Trade-In ke Katalog Laptop */}
            <Dialog open={Boolean(promoteItem)} onOpenChange={(o) => !o && setPromoteItem(null)}>
                <DialogContent className="sm:max-w-[540px]">
                    <form onSubmit={submitPromote}>
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2 text-base">
                                <Store className="h-4 w-4 text-emerald-600" />
                                Masukkan ke Katalog Laptop (Ready)
                            </DialogTitle>
                            <DialogDescription className="text-xs">
                                Harga modal (HPP) otomatis terisi dari harga beli Trade-In:{' '}
                                <strong className="font-mono text-foreground">
                                    {promoteItem ? formatCurrency(promoteItem.purchase_price) : '-'}
                                </strong>
                            </DialogDescription>
                        </DialogHeader>

                        <div className="my-4 space-y-3">
                            <div className="grid grid-cols-2 gap-3">
                                <div className="col-span-2 space-y-1.5">
                                    <Label>Nama Unit di Katalog *</Label>
                                    <Input
                                        value={data.name}
                                        onChange={(e) => setData('name', e.target.value)}
                                        required
                                    />
                                    <InputError message={errors.name} />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Merek (Brand)</Label>
                                    <Input
                                        value={data.brand}
                                        onChange={(e) => setData('brand', e.target.value)}
                                        placeholder="Asus / Lenovo / HP"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Prosesor</Label>
                                    <Input
                                        value={data.processor}
                                        onChange={(e) => setData('processor', e.target.value)}
                                        placeholder="Intel Core i5 / Ryzen 5"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>RAM</Label>
                                    <Input
                                        value={data.ram}
                                        onChange={(e) => setData('ram', e.target.value)}
                                        placeholder="8GB / 16GB"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Storage</Label>
                                    <Input
                                        value={data.storage}
                                        onChange={(e) => setData('storage', e.target.value)}
                                        placeholder="512GB SSD NVMe"
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Harga Jual (Rp) *</Label>
                                    <div className="relative">
                                        <span className="absolute top-2 left-3 text-xs text-muted-foreground">
                                            Rp
                                        </span>
                                        <Input
                                            className="pl-8 font-mono"
                                            value={formatNumberWithDots(data.selling_price)}
                                            onChange={(e) =>
                                                setData(
                                                    'selling_price',
                                                    e.target.value.replace(/\D/g, ''),
                                                )
                                            }
                                            required
                                        />
                                    </div>
                                    <InputError message={errors.selling_price} />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Garansi Toko (Hari) *</Label>
                                    <Input
                                        type="number"
                                        min={0}
                                        className="font-mono"
                                        value={data.warranty_days}
                                        onChange={(e) => setData('warranty_days', e.target.value)}
                                        required
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <Label>Catatan Kondisi</Label>
                                <Textarea
                                    rows={3}
                                    className="resize-none text-xs"
                                    value={data.condition_notes}
                                    onChange={(e) => setData('condition_notes', e.target.value)}
                                />
                            </div>
                        </div>

                        <DialogFooter className="gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setPromoteItem(null)}
                                disabled={processing}
                            >
                                Batal
                            </Button>
                            <Button type="submit" disabled={processing}>
                                {processing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Terbitkan ke Katalog
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </TooltipProvider>
    );
}
