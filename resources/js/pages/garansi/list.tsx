import { Head, router, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    Ban,
    Clock,
    FilterX,
    Search,
    ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useDebouncedCallback } from 'use-debounce';

import { WarrantyActionModal } from '@/components/garansi/warranty-action-modal';
import { WarrantyTable } from '@/components/garansi/warranty-table';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import Heading from '@/components/ui/heading';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import type { WarrantyIndexProps, WarrantyListItem } from '@/types/warranty';

export default function WarrantiesIndex({ warranties, summary, filters }: WarrantyIndexProps) {
    const { flash } = usePage<any>().props;

    const [selectedWarranty, setSelectedWarranty] = useState<WarrantyListItem | null>(null);
    const [actionType, setActionType] = useState<'claim' | 'refund' | 'void' | null>(null);

    const [filterState, setFilterState] = useState({
        search: filters.search ?? '',
        status: filters.status ?? 'all',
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

    const applyFilters = (newFilters: typeof filterState) => {
        const query: Record<string, string> = {};
        if (newFilters.search) query.search = newFilters.search;
        if (newFilters.status !== 'all') query.status = newFilters.status;
        if (typeof window !== 'undefined') {
            const perPage = new URLSearchParams(window.location.search).get('per_page');
            if (perPage && perPage !== '10') query.per_page = perPage;
        }

        router.get('/garansi', query, {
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
        setFilterState({ search: '', status: 'all' });
        router.get('/garansi', {}, { preserveState: true, replace: true });
    };

    const openModal = (warranty: WarrantyListItem, type: 'claim' | 'refund' | 'void') => {
        setSelectedWarranty(warranty);
        setActionType(type);
    };

    const isFiltered = Boolean(filterState.search || filterState.status !== 'all');

    return (
        <>
            <Head title="Manajemen Garansi" />

            <div className="flex flex-col gap-6 p-4 md:p-6">
                <Heading
                    title="Manajemen Garansi"
                    description="Pusat pelacakan masa berlaku, klaim garansi (Rp 0), dan pembatalan garansi purna jual."
                />

                {/* 4 Clickable KPI Cards */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card
                        className="cursor-pointer transition-colors hover:border-emerald-400"
                        onClick={() => handleFilterChange('status', 'active')}
                    >
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                Garansi Aktif
                            </CardTitle>
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                                <ShieldCheck className="h-4 w-4" />
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                                {summary.active_count}
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Masih dalam masa perlindungan
                            </p>
                        </CardContent>
                    </Card>

                    <Card
                        className="cursor-pointer transition-colors hover:border-amber-400"
                        onClick={() => handleFilterChange('status', 'expiring_soon')}
                    >
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                Akan Habis (≤ 7 Hari)
                            </CardTitle>
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
                                <Clock className="h-4 w-4" />
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="font-mono text-2xl font-bold text-amber-600 dark:text-amber-400">
                                {summary.expiring_soon_count}
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Masa garansi segera berakhir
                            </p>
                        </CardContent>
                    </Card>

                    <Card
                        className="cursor-pointer transition-colors hover:border-blue-400"
                        onClick={() => handleFilterChange('status', 'claimed')}
                    >
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                Pernah Diklaim
                            </CardTitle>
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
                                <AlertTriangle className="h-4 w-4" />
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="font-mono text-2xl font-bold text-blue-600 dark:text-blue-400">
                                {summary.claimed_count}
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Kartu dengan riwayat klaim servis
                            </p>
                        </CardContent>
                    </Card>

                    <Card
                        className="cursor-pointer transition-colors hover:border-slate-400"
                        onClick={() => handleFilterChange('status', 'expired')}
                    >
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                Kedaluwarsa / Hangus
                            </CardTitle>
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                <Ban className="h-4 w-4" />
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="font-mono text-2xl font-bold">
                                {summary.expired_or_void_count}
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Sudah lewat tanggal atau di-void
                            </p>
                        </CardContent>
                    </Card>
                </div>

                {/* Filter Bar */}
                <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                    <div className="relative w-full sm:w-80">
                        <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Cari Kode Garansi, Nota, Nama, WA (08/62)..."
                            className="bg-background pl-9"
                            value={filterState.search}
                            onChange={(e) => {
                                setFilterState((prev) => ({ ...prev, search: e.target.value }));
                                handleSearchDebounce(e.target.value);
                            }}
                        />
                    </div>

                    <Select
                        value={filterState.status}
                        onValueChange={(val) => handleFilterChange('status', val)}
                    >
                        <SelectTrigger className="w-full bg-background sm:w-[190px]">
                            <SelectValue placeholder="Semua Status" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Semua Status</SelectItem>
                            <SelectItem value="active">Aktif (Berlaku)</SelectItem>
                            <SelectItem value="expiring_soon">Akan Habis (≤ 7 Hari)</SelectItem>
                            <SelectItem value="claimed">Pernah Diklaim</SelectItem>
                            <SelectItem value="expired">Kedaluwarsa</SelectItem>
                            <SelectItem value="void">Hangus (Void)</SelectItem>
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

                <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
                    <WarrantyTable warranties={warranties} onActionClick={openModal} />
                </div>
            </div>

            <WarrantyActionModal
                isOpen={Boolean(selectedWarranty)}
                onClose={() => setSelectedWarranty(null)}
                warranty={selectedWarranty}
                type={actionType}
            />
        </>
    );
}

WarrantiesIndex.layout = (page: React.ReactNode) => (
    <AppLayout
        breadcrumbs={[
            { title: 'Layanan Servis', href: '/services' },
            { title: 'Manajemen Garansi', href: '/garansi' },
        ]}
    >
        {page}
    </AppLayout>
);
