import { router } from '@inertiajs/react';
import { ShieldAlert, Ban, FileText, MoreHorizontal } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import Pagination from '@/components/ui/pagination';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import type { PaginatedWarranties, WarrantyListItem } from '@/types/warranty';

interface WarrantyTableProps {
    warranties: PaginatedWarranties;
    onActionClick: (warranty: WarrantyListItem, type: 'claim' | 'void') => void;
}

export function WarrantyTable({
    warranties,
    onActionClick,
}: WarrantyTableProps) {
    const renderStatusBadge = (status: string, claimCount: number) => {
        const claimBadge =
            claimCount > 0 ? (
                <span className="ml-1 text-xs font-bold">
                    ({claimCount}x Klaim)
                </span>
            ) : null;

        switch (status) {
            case 'active':
                return (
                    <Badge className="border-emerald-300 bg-emerald-100 text-emerald-700 shadow-none">
                        Aktif {claimBadge}
                    </Badge>
                );
            case 'expired':
                return (
                    <Badge className="border-slate-300 bg-slate-100 text-slate-500 shadow-none">
                        Kedaluwarsa {claimBadge}
                    </Badge>
                );
            case 'void':
                return (
                    <Badge className="border-red-300 bg-red-100 text-red-700 shadow-none">
                        Hangus (Void)
                    </Badge>
                );
            default:
                return <Badge variant="outline">{status}</Badge>;
        }
    };

    return (
        <TooltipProvider>
            <div className="flex h-full w-full flex-col">
                <div className="w-full overflow-x-auto">
                    <Table className="w-full border-collapse">
                        <TableHeader>
                            <TableRow className="bg-muted/50">
                                <TableHead className="w-[60px] text-center font-bold">
                                    No
                                </TableHead>
                                <TableHead className="font-bold whitespace-nowrap">
                                    Kode Garansi
                                </TableHead>
                                <TableHead className="font-bold whitespace-nowrap">
                                    Pelanggan
                                </TableHead>
                                <TableHead className="font-bold whitespace-nowrap">
                                    Perangkat
                                </TableHead>
                                <TableHead className="font-bold whitespace-nowrap">
                                    Masa Berlaku
                                </TableHead>
                                <TableHead className="text-center font-bold whitespace-nowrap">
                                    Status
                                </TableHead>
                                <TableHead className="pr-4 text-right font-bold">
                                    Aksi
                                </TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {warranties.data.length === 0 ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={7}
                                        className="py-10 text-center text-muted-foreground"
                                    >
                                        Tidak ada data garansi ditemukan.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                warranties.data.map((item, index) => {
                                    const rowNumber =
                                        (warranties.current_page - 1) *
                                            warranties.per_page +
                                        index +
                                        1;
                                    const isActive = item.status === 'active';

                                    return (
                                        <TableRow
                                            key={item.id}
                                            className="hover:bg-muted/30"
                                        >
                                            <TableCell className="text-center font-medium text-muted-foreground">
                                                {rowNumber}
                                            </TableCell>
                                            <TableCell className="py-2.5">
                                                <div className="text-sm font-bold text-emerald-600">
                                                    {item.warranty_code}
                                                </div>
                                                <div className="mt-0.5 font-mono text-xs text-muted-foreground">
                                                    Nota: {item.order_number}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="text-sm font-bold">
                                                    {item.customer_name}
                                                </div>
                                                <div className="text-xs text-muted-foreground">
                                                    {item.customer_phone}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="text-sm font-semibold">
                                                    {item.device_name}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="text-xs font-medium">
                                                    {item.start_date}
                                                </div>
                                                <div className="text-xs text-muted-foreground">
                                                    s/d {item.end_date}
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-center">
                                                {renderStatusBadge(
                                                    item.status,
                                                    item.claim_count,
                                                )}
                                            </TableCell>
                                            <TableCell className="pr-4 text-right">
                                                <div className="flex items-center justify-end gap-1">
                                                    {isActive ? (
                                                        <>
                                                            <Tooltip>
                                                                <TooltipTrigger asChild>
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        className="h-8 w-8 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50"
                                                                        onClick={() =>
                                                                            onActionClick(
                                                                                item,
                                                                                'claim',
                                                                            )
                                                                        }
                                                                    >
                                                                        <ShieldAlert className="h-4 w-4" />
                                                                    </Button>
                                                                </TooltipTrigger>
                                                                <TooltipContent className="text-xs">
                                                                    Klaim Garansi
                                                                </TooltipContent>
                                                            </Tooltip>

                                                            <DropdownMenu>
                                                                <DropdownMenuTrigger asChild>
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        className="h-8 w-8 text-slate-500"
                                                                    >
                                                                        <MoreHorizontal className="h-4 w-4" />
                                                                    </Button>
                                                                </DropdownMenuTrigger>
                                                                <DropdownMenuContent
                                                                    align="end"
                                                                    className="w-48"
                                                                >
                                                                    <DropdownMenuItem
                                                                        onClick={() =>
                                                                            router.get(
                                                                                `/services?search=${item.order_number}`,
                                                                            )
                                                                        }
                                                                    >
                                                                        <FileText className="mr-2 h-4 w-4 text-slate-500" />
                                                                        <span>Lacak Nota Servis</span>
                                                                    </DropdownMenuItem>
                                                                    <DropdownMenuSeparator />
                                                                    <DropdownMenuItem
                                                                        onClick={() =>
                                                                            onActionClick(
                                                                                item,
                                                                                'void',
                                                                            )
                                                                        }
                                                                        className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                                                                    >
                                                                        <Ban className="mr-2 h-4 w-4" />
                                                                        <span>Hanguskan (Void)</span>
                                                                    </DropdownMenuItem>
                                                                </DropdownMenuContent>
                                                            </DropdownMenu>
                                                        </>
                                                    ) : (
                                                        <Tooltip>
                                                            <TooltipTrigger asChild>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    className="h-8 w-8 text-slate-500"
                                                                    onClick={() =>
                                                                        router.get(
                                                                            `/services?search=${item.order_number}`,
                                                                        )
                                                                    }
                                                                >
                                                                    <FileText className="h-4 w-4" />
                                                                </Button>
                                                            </TooltipTrigger>
                                                            <TooltipContent className="text-xs">
                                                                Lacak ke Nota Servis
                                                            </TooltipContent>
                                                        </Tooltip>
                                                    )}
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>
                </div>

                <Pagination
                    links={warranties.links}
                    from={warranties.from}
                    to={warranties.to}
                    total={warranties.total}
                    perPage={warranties.per_page}
                />
            </div>
        </TooltipProvider>
    );
}
