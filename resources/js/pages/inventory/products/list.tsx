import { Head, router, usePage } from '@inertiajs/react';
import { useEcho } from '@laravel/echo-react';
import {
    Bookmark,
    CheckCircle2,
    FilterX,
    Laptop,
    Plus,
    Search,
    ShoppingBag,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useDebouncedCallback } from 'use-debounce';

import { ProductForm } from '@/components/inventory/products/product-form';
import { ProductTable } from '@/components/inventory/products/product-table';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import Heading from '@/components/ui/heading';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import type { ProductPageProps } from '@/types/product';

export default function ProductList({ products, summary, filters }: ProductPageProps) {
    const [open, setOpen] = useState(false);
    const { flash, auth } = usePage<any>().props;
    const roles: string[] = auth?.user?.roles ?? [];
    const isAdmin = roles.includes('administrator');
    const canManage = isAdmin || roles.includes('pegawai');

    const [filterState, setFilterState] = useState({
        search: filters.search ?? '',
        filter_status: filters.filter_status ?? 'all',
    });

    // Auto-refresh status unit (Ready / Di-Booking / Terjual) & KPI secara real-time
    useEcho('admin.notifications', '.booking.crud', () => {
        router.reload({
            preserveScroll: true,
            preserveState: true,
        });
    });

    useEffect(() => {
        if (flash?.toast) {
            const { type, message } = flash.toast;
            if (type && type in toast && typeof (toast as any)[type] === 'function') {
                (toast as any)[type](message);
            } else {
                toast(message);
            }
        }
    }, [flash]);

    const formatCurrency = (amount: number) =>
        new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0,
        }).format(amount);

    const applyFilters = (newFilters: typeof filterState) => {
        const query: Record<string, string> = {};
        if (newFilters.search) query.search = newFilters.search;
        if (newFilters.filter_status !== 'all') query.filter_status = newFilters.filter_status;
        if (typeof window !== 'undefined') {
            const perPage = new URLSearchParams(window.location.search).get('per_page');
            if (perPage && perPage !== '10') query.per_page = perPage;
        }
        router.get('/inventory/products', query, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const handleSearchDebounce = useDebouncedCallback((value: string) => {
        applyFilters({ ...filterState, search: value });
    }, 350);

    const handleFilterChange = (key: keyof typeof filterState, value: string) => {
        const newFilters = { ...filterState, [key]: value };
        setFilterState(newFilters);
        applyFilters(newFilters);
    };

    const resetFilters = () => {
        const defaultFilters = { search: '', filter_status: 'all' };
        setFilterState(defaultFilters);
        router.get('/inventory/products', {}, { preserveState: true, replace: true });
    };

    const isFiltered = Boolean(filterState.search || filterState.filter_status !== 'all');

    return (
        <>
            <Head title="Katalog Produk Laptop" />
            <div className="flex flex-col gap-6 p-4 md:p-6">
                {/* Header */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <Heading
                        title="Katalog Produk Laptop"
                        description="Kelola etalase unit laptop siap jual untuk Kasir POS dan Katalog Web Publik."
                    />
                    {canManage && (
                        <Dialog open={open} onOpenChange={setOpen}>
                            <DialogTrigger asChild>
                                <Button size="sm">
                                    <Plus className="mr-2 h-4 w-4" />
                                    Tambah Laptop
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[780px]">
                                <DialogHeader>
                                    <DialogTitle>Input Data Laptop Bekas</DialogTitle>
                                </DialogHeader>
                                <ProductForm onSuccess={() => setOpen(false)} />
                            </DialogContent>
                        </Dialog>
                    )}
                </div>

                {/* 4 Clickable KPI Cards */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card
                        className="cursor-pointer transition-colors hover:border-primary/40"
                        onClick={() => handleFilterChange('filter_status', 'all')}
                    >
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                Total Unit Katalog
                            </CardTitle>
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
                                <Laptop className="h-4 w-4" />
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="font-mono text-2xl font-bold">{summary.total_units}</div>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Seluruh unit tercatat di sistem
                            </p>
                        </CardContent>
                    </Card>

                    <Card
                        className="cursor-pointer transition-colors hover:border-emerald-400"
                        onClick={() => handleFilterChange('filter_status', 'ready')}
                    >
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                Tersedia (Ready)
                            </CardTitle>
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                                <CheckCircle2 className="h-4 w-4" />
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                                {summary.ready_count}
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                                {isAdmin && summary.ready_asset_value !== null
                                    ? `Nilai modal: ${formatCurrency(summary.ready_asset_value)}`
                                    : 'Unit siap dijual di POS & Web'}
                            </p>
                        </CardContent>
                    </Card>

                    <Card
                        className="cursor-pointer transition-colors hover:border-amber-400"
                        onClick={() => handleFilterChange('filter_status', 'booked')}
                    >
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                Di-Booking
                            </CardTitle>
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
                                <Bookmark className="h-4 w-4" />
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="font-mono text-2xl font-bold text-amber-600 dark:text-amber-400">
                                {summary.booked_count}
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Unit sedang dipesan pelanggan
                            </p>
                        </CardContent>
                    </Card>

                    <Card
                        className="cursor-pointer transition-colors hover:border-slate-400"
                        onClick={() => handleFilterChange('filter_status', 'sold')}
                    >
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                Terjual (Sold)
                            </CardTitle>
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                <ShoppingBag className="h-4 w-4" />
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="font-mono text-2xl font-bold">{summary.sold_count}</div>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Unit telah terjual melalui POS
                            </p>
                        </CardContent>
                    </Card>
                </div>

                {/* Filter Bar */}
                <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                    <div className="relative w-full sm:w-80">
                        <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Cari nama, merek, prosesor, RAM..."
                            className="bg-background pl-9"
                            value={filterState.search}
                            onChange={(e) => {
                                setFilterState((prev) => ({ ...prev, search: e.target.value }));
                                handleSearchDebounce(e.target.value);
                            }}
                        />
                    </div>

                    <Select
                        value={filterState.filter_status}
                        onValueChange={(val) => handleFilterChange('filter_status', val)}
                    >
                        <SelectTrigger className="w-full bg-background sm:w-[180px]">
                            <SelectValue placeholder="Status Produk" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Semua Status</SelectItem>
                            <SelectItem value="ready">Tersedia (Ready)</SelectItem>
                            <SelectItem value="booked">Di-Booking</SelectItem>
                            <SelectItem value="sold">Terjual</SelectItem>
                        </SelectContent>
                    </Select>

                    {isFiltered && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={resetFilters}
                            className="text-muted-foreground hover:text-foreground"
                        >
                            <FilterX className="mr-1.5 h-4 w-4" />
                            Reset
                        </Button>
                    )}
                </div>

                {/* Table */}
                <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
                    <ProductTable products={products} />
                </div>
            </div>
        </>
    );
}

ProductList.layout = (page: React.ReactNode) => (
    <AppLayout
        breadcrumbs={[
            { title: 'Inventaris', href: '/inventory/products' },
            { title: 'Katalog Produk', href: '/inventory/products' },
        ]}
    >
        {page}
    </AppLayout>
);
