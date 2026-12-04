import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import Pagination from '@/components/ui/pagination';
import { PackageOpen } from 'lucide-react';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';
import type { PaginatedData } from '@/types/global';
import type { TradeIn } from '@/types/sales';

interface TradeInTableProps {
    tradeIns: PaginatedData<TradeIn>;
}

export function TradeInTable({ tradeIns }: TradeInTableProps) {
    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0
        }).format(amount);
    };

    return (
        <div>
            <Table>
                <TableHeader>
                    <TableRow className="bg-muted/50">
                        <TableHead>No. Pembelian</TableHead>
                        <TableHead>Pelanggan</TableHead>
                        <TableHead>Barang / Spesifikasi</TableHead>
                        <TableHead>Harga Beli</TableHead>
                        <TableHead>Tanggal</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {tradeIns.data.length === 0 ? (
                        <TableRow>
                            <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                                <div className="flex flex-col items-center justify-center">
                                    <PackageOpen className="h-10 w-10 mb-2 opacity-20" />
                                    <span className="text-sm">Belum ada transaksi pembelian barang bekas yang dicatat.</span>
                                </div>
                            </TableCell>
                        </TableRow>
                    ) : (
                        tradeIns.data.map((item) => (
                            <TableRow key={item.id}>
                                <TableCell className="font-mono font-medium text-sm">{item.purchase_number}</TableCell>
                                <TableCell className="text-sm">{item.customer?.name || 'Umum'}</TableCell>
                                <TableCell>
                                    <div className="font-medium text-sm">{item.item_name}</div>
                                    <div className="text-xs text-muted-foreground line-clamp-1">{item.specification_summary}</div>
                                </TableCell>
                                <TableCell className="text-red-500 font-mono font-semibold text-sm">{formatCurrency(item.purchase_price)}</TableCell>
                                <TableCell className="text-sm">{format(new Date(item.created_at), 'dd MMM yyyy', { locale: id })}</TableCell>
                            </TableRow>
                        ))
                    )}
                </TableBody>
            </Table>

            <Pagination
                links={tradeIns.links}
                from={tradeIns.from}
                to={tradeIns.to}
                total={tradeIns.total}
                perPage={tradeIns.per_page}
            />
        </div>
    );
}
