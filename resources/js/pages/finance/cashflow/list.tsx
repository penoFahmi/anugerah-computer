import { Head, router, usePage } from '@inertiajs/react';
import {
    ArrowDownRight,
    ArrowUpRight,
    Banknote,
    Download,
    FilterX,
    Plus,
    Printer,
    Search,
    Wallet,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useDebouncedCallback } from 'use-debounce';

import { CashflowFormModal } from '@/components/finance/cashflow-form-modal';
import { CashflowTable } from '@/components/finance/cashflow-table';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import Heading from '@/components/ui/heading';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { cn } from '@/lib/utils';
import type { CashflowPageProps, CashflowTransaction } from '@/types/finance';

const PERIOD_PRESETS = [
    { value: 'all', label: 'Semua' },
    { value: 'today', label: 'Hari Ini' },
    { value: 'week', label: '7 Hari' },
    { value: 'month', label: 'Bulan Ini' },
];

export default function CashflowList({ transactions, summary, filters }: CashflowPageProps) {
    const { flash } = usePage<any>().props;

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editTransaction, setEditTransaction] = useState<CashflowTransaction | null>(null);

    const [filterState, setFilterState] = useState({
        search: filters.search ?? '',
        type: filters.type ?? 'all',
        category: filters.category ?? 'all',
        payment_method: filters.payment_method ?? 'all',
        period: filters.period ?? 'all',
        date_from: filters.date_from ?? '',
        date_to: filters.date_to ?? '',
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

    const buildQueryParams = (state: typeof filterState, includePerPage = true) => {
        const query: Record<string, string> = {};
        if (state.search) query.search = state.search;
        if (state.type !== 'all') query.type = state.type;
        if (state.category !== 'all') query.category = state.category;
        if (state.payment_method !== 'all') query.payment_method = state.payment_method;
        if (state.period !== 'all') query.period = state.period;
        if (state.date_from) query.date_from = state.date_from;
        if (state.date_to) query.date_to = state.date_to;
        if (includePerPage && typeof window !== 'undefined') {
            const perPage = new URLSearchParams(window.location.search).get('per_page');
            if (perPage && perPage !== '10') query.per_page = perPage;
        }
        return query;
    };

    const applyFilters = (nextState: typeof filterState) => {
        router.get('/finance/cashflow', buildQueryParams(nextState), {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const handleSearchDebounce = useDebouncedCallback((val: string) => {
        applyFilters({ ...filterState, search: val });
    }, 400);

    const updateFilter = (patch: Partial<typeof filterState>) => {
        const next = { ...filterState, ...patch };
        setFilterState(next);
        applyFilters(next);
    };

    const resetFilters = () => {
        const clean = {
            search: '',
            type: 'all',
            category: 'all',
            payment_method: 'all',
            period: 'all',
            date_from: '',
            date_to: '',
        };
        setFilterState(clean);
        router.get('/finance/cashflow', {}, { preserveState: true, replace: true });
    };

    const isFiltered = Boolean(
        filterState.search ||
            filterState.type !== 'all' ||
            filterState.category !== 'all' ||
            filterState.payment_method !== 'all' ||
            filterState.period !== 'all' ||
            filterState.date_from ||
            filterState.date_to,
    );

    const exportUrl = (base: string) => {
        const params = new URLSearchParams(buildQueryParams(filterState, false));
        const qs = params.toString();
        return qs ? `${base}?${qs}` : base;
    };

    const openCreateModal = () => {
        setEditTransaction(null);
        setIsModalOpen(true);
    };

    const openEditModal = (tx: CashflowTransaction) => {
        setEditTransaction(tx);
        setIsModalOpen(true);
    };

    return (
        <>
            <Head title="Arus Kas Harian" />
            <div className="flex flex-col space-y-6 p-4 md:p-6">
                {/* Header & Aksi Utama */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <Heading
                        title="Arus Kas Harian (Buku Kas)"
                        description="Pantau uang masuk & keluar, cek saldo laci tunai vs rekening, serta catat operasional harian."
                    />

                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => (window.location.href = exportUrl('/finance/cashflow/export'))}
                        >
                            <Download className="mr-2 h-4 w-4 text-emerald-600" /> Export Excel
                        </Button>
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => window.open(exportUrl('/finance/cashflow/pdf'), '_blank')}
                        >
                            <Printer className="mr-2 h-4 w-4 text-blue-600" /> Cetak PDF
                        </Button>
                        <Button size="sm" onClick={openCreateModal}>
                            <Plus className="mr-2 h-4 w-4" /> Catat Transaksi
                        </Button>
                    </div>
                </div>

                {/* 4 Kartu Ringkasan Keuangan + Cek Laci Kas (Dinamis mengikuti filter) */}
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <Card className="border-emerald-200/70 bg-emerald-50/40 dark:border-emerald-900/60 dark:bg-emerald-950/20">
                        <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                            <CardTitle className="text-sm font-medium text-emerald-800 dark:text-emerald-400">
                                Total Pemasukan
                            </CardTitle>
                            <ArrowUpRight className="h-4 w-4 text-emerald-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold font-mono text-emerald-700 dark:text-emerald-400">
                                {formatCurrency(summary.total_income)}
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">Sesuai filter periode aktif</p>
                        </CardContent>
                    </Card>

                    <Card className="border-rose-200/70 bg-rose-50/40 dark:border-rose-900/60 dark:bg-rose-950/20">
                        <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                            <CardTitle className="text-sm font-medium text-rose-800 dark:text-rose-400">
                                Total Pengeluaran
                            </CardTitle>
                            <ArrowDownRight className="h-4 w-4 text-rose-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold font-mono text-rose-700 dark:text-rose-400">
                                {formatCurrency(summary.total_expense)}
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">Belanja, refund &amp; operasional</p>
                        </CardContent>
                    </Card>

                    <Card className="border-indigo-200/70 bg-indigo-50/40 dark:border-indigo-900/60 dark:bg-indigo-950/20">
                        <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                            <CardTitle className="text-sm font-medium text-indigo-800 dark:text-indigo-400">
                                Arus Kas Bersih
                            </CardTitle>
                            <Wallet className="h-4 w-4 text-indigo-600" />
                        </CardHeader>
                        <CardContent>
                            <div
                                className={cn(
                                    'text-2xl font-black font-mono',
                                    summary.net_cashflow >= 0
                                        ? 'text-indigo-700 dark:text-indigo-300'
                                        : 'text-rose-600 dark:text-rose-400',
                                )}
                            >
                                {summary.net_cashflow > 0 ? '+' : ''}
                                {formatCurrency(summary.net_cashflow)}
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">Selisih pemasukan &amp; pengeluaran</p>
                        </CardContent>
                    </Card>

                    {/* Kartu Closing Kasir: Tunai di Laci vs Rekening (Transfer + QRIS) */}
                    <Card className="border-amber-200/80 bg-amber-50/40 dark:border-amber-900/60 dark:bg-amber-950/20">
                        <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                            <CardTitle className="text-sm font-medium text-amber-900 dark:text-amber-300">
                                Cek Laci Tunai vs Rekening
                            </CardTitle>
                            <Banknote className="h-4 w-4 text-amber-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-xl font-bold font-mono text-foreground">
                                {formatCurrency(summary.cash_net)}{' '}
                                <span className="text-xs font-sans font-semibold text-amber-700 dark:text-amber-400">
                                    Tunai
                                </span>
                            </div>
                            <p className="text-xs text-muted-foreground mt-1 truncate">
                                Transfer <strong className="text-foreground">{formatCurrency(summary.transfer_net)}</strong> &bull; QRIS{' '}
                                <strong className="text-foreground">{formatCurrency(summary.qris_net)}</strong>
                            </p>
                        </CardContent>
                    </Card>
                </div>

                {/* Toolbar Filter Lengkap */}
                <div className="flex flex-col gap-3">
                    {/* Baris 1 Filter: Preset Periode + Rentang Tanggal Custom */}
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1 rounded-xl border bg-muted/60 p-1">
                            {PERIOD_PRESETS.map((p) => {
                                const active = filterState.period === p.value && !filterState.date_from && !filterState.date_to;
                                return (
                                    <button
                                        key={p.value}
                                        type="button"
                                        onClick={() =>
                                            updateFilter({
                                                period: p.value,
                                                date_from: '',
                                                date_to: '',
                                            })
                                        }
                                        className={cn(
                                            'rounded-lg px-3 py-1 text-xs font-medium transition-all cursor-pointer',
                                            active
                                                ? 'bg-background text-foreground shadow-2xs font-semibold'
                                                : 'text-muted-foreground hover:text-foreground',
                                        )}
                                    >
                                        {p.label}
                                    </button>
                                );
                            })}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <Input
                                type="date"
                                className="h-9 w-[148px] bg-background text-xs"
                                value={filterState.date_from}
                                onChange={(e) =>
                                    updateFilter({
                                        period: 'all',
                                        date_from: e.target.value,
                                    })
                                }
                                title="Dari Tanggal"
                            />
                            <span className="text-xs text-muted-foreground">s/d</span>
                            <Input
                                type="date"
                                className="h-9 w-[148px] bg-background text-xs"
                                value={filterState.date_to}
                                onChange={(e) =>
                                    updateFilter({
                                        period: 'all',
                                        date_to: e.target.value,
                                    })
                                }
                                title="Sampai Tanggal"
                            />
                        </div>
                    </div>

                    {/* Baris 2 Filter: Search + Tipe + Kategori + Metode Bayar */}
                    <div className="flex flex-col items-center gap-3 sm:flex-row sm:flex-wrap">
                        <div className="relative w-full sm:w-72">
                            <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Cari keterangan atau petugas..."
                                className="pl-8 bg-background"
                                value={filterState.search}
                                onChange={(e) => {
                                    setFilterState((prev) => ({ ...prev, search: e.target.value }));
                                    handleSearchDebounce(e.target.value);
                                }}
                            />
                        </div>

                        <Select value={filterState.type} onValueChange={(val) => updateFilter({ type: val })}>
                            <SelectTrigger className="w-full sm:w-[140px] bg-background">
                                <SelectValue placeholder="Semua Tipe" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Semua Tipe</SelectItem>
                                <SelectItem value="income">Pemasukan</SelectItem>
                                <SelectItem value="expense">Pengeluaran</SelectItem>
                            </SelectContent>
                        </Select>

                        <Select value={filterState.category} onValueChange={(val) => updateFilter({ category: val })}>
                            <SelectTrigger className="w-full sm:w-[180px] bg-background">
                                <SelectValue placeholder="Semua Kategori" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Semua Kategori</SelectItem>
                                <SelectItem value="dp_servis">DP Servis</SelectItem>
                                <SelectItem value="pelunasan_servis">Pelunasan Servis</SelectItem>
                                <SelectItem value="biaya_pengecekan">Biaya Cek (Batal)</SelectItem>
                                <SelectItem value="penjualan_kasir">Penjualan POS</SelectItem>
                                <SelectItem value="pendapatan_lain">Pendapatan Lain</SelectItem>
                                <SelectItem value="operasional_toko">Operasional Toko</SelectItem>
                                <SelectItem value="pembelian_stok_sparepart">Stok Sparepart</SelectItem>
                                <SelectItem value="pembelian_bekas">Beli Laptop Bekas</SelectItem>
                                <SelectItem value="pengembalian_dana">Refund Pelanggan</SelectItem>
                            </SelectContent>
                        </Select>

                        <Select
                            value={filterState.payment_method}
                            onValueChange={(val) => updateFilter({ payment_method: val })}
                        >
                            <SelectTrigger className="w-full sm:w-[145px] bg-background">
                                <SelectValue placeholder="Metode Bayar" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Semua Metode</SelectItem>
                                <SelectItem value="cash">Tunai</SelectItem>
                                <SelectItem value="transfer">Transfer</SelectItem>
                                <SelectItem value="qris">QRIS</SelectItem>
                            </SelectContent>
                        </Select>

                        {isFiltered && (
                            <Button variant="ghost" size="icon" onClick={resetFilters} title="Reset Filter">
                                <FilterX className="h-4 w-4 text-muted-foreground" />
                            </Button>
                        )}
                    </div>
                </div>

                {/* Tabel Buku Kas */}
                <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
                    <CashflowTable transactions={transactions} onEditManual={openEditModal} />
                </div>
            </div>

            <CashflowFormModal
                open={isModalOpen}
                onOpenChange={setIsModalOpen}
                transaction={editTransaction}
            />
        </>
    );
}

CashflowList.layout = (page: React.ReactNode) => (
    <AppLayout breadcrumbs={[{ title: 'Keuangan' }, { title: 'Arus Kas Harian', href: '/finance/cashflow' }]}>
        {page}
    </AppLayout>
);
