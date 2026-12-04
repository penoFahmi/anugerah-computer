import { router } from '@inertiajs/react';
import { FilterX, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useDebouncedCallback } from 'use-debounce';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { ServiceIndexProps, ServiceSummary, TechnicianOption } from '@/types/service';
import { ServiceStatusTabs } from './service-status-tabs';

interface ServiceFiltersProps {
    filters: ServiceIndexProps['filters'];
    counts?: ServiceSummary['counts'];
    technicians?: TechnicianOption[];
    children?: React.ReactNode;
}

export function ServiceFilters({
    filters,
    counts,
    technicians = [],
    children,
}: ServiceFiltersProps) {
    const [filterState, setFilterState] = useState({
        search: filters.search ?? '',
        status: filters.status ?? 'all',
        date: filters.date || 'all',
        type: filters.type || 'all',
        technician_id: filters.technician_id || 'all',
    });

    useEffect(() => {
        setFilterState({
            search: filters.search ?? '',
            status: filters.status ?? 'all',
            date: filters.date || 'all',
            type: filters.type || 'all',
            technician_id: filters.technician_id || 'all',
        });
    }, [filters.search, filters.status, filters.date, filters.type, filters.technician_id]);

    const applyFilters = (newFilters: typeof filterState) => {
        const query: Record<string, string> = {};

        if (newFilters.search) query.search = newFilters.search;
        if (newFilters.status && newFilters.status !== 'all') query.status = newFilters.status;
        if (newFilters.date && newFilters.date !== 'all') query.date = newFilters.date;
        if (newFilters.type && newFilters.type !== 'all') query.type = newFilters.type;
        if (newFilters.technician_id && newFilters.technician_id !== 'all') {
            query.technician_id = newFilters.technician_id;
        }

        if (typeof window !== 'undefined') {
            const perPage = new URLSearchParams(window.location.search).get('per_page');
            if (perPage && perPage !== '10') query.per_page = perPage;
        }

        router.get('/services', query, {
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
        const defaultFilters = {
            search: '',
            status: 'all',
            date: 'all',
            type: 'all',
            technician_id: 'all',
        };
        setFilterState(defaultFilters);
        router.get('/services', {}, { preserveState: true, replace: true });
    };

    const isFiltered = Boolean(
        filterState.search ||
            filterState.status !== 'all' ||
            filterState.date !== 'all' ||
            filterState.type !== 'all' ||
            filterState.technician_id !== 'all',
    );

    return (
        <div className="flex w-full flex-col gap-4">
            {/* TABS STATUS DENGAN COUNTER */}
            <ServiceStatusTabs
                status={filterState.status}
                counts={counts}
                onStatusChange={(val) => handleFilterChange('status', val)}
            />

            {/* BAR PENCARIAN, FILTER PERIODE/TIPE/TEKNISI & AKSI */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
                <div className="relative w-full sm:w-64">
                    <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                    <Input
                        placeholder="Cari nota, nama, WA..."
                        className="bg-background pl-9"
                        value={filterState.search}
                        onChange={(e) => {
                            setFilterState((prev) => ({ ...prev, search: e.target.value }));
                            handleSearchDebounce(e.target.value);
                        }}
                    />
                </div>

                <Select
                    value={filterState.date}
                    onValueChange={(val) => handleFilterChange('date', val)}
                >
                    <SelectTrigger className="w-full bg-background sm:w-[155px]">
                        <SelectValue placeholder="Periode" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">Semua Waktu</SelectItem>
                        <SelectItem value="today">Hari Ini</SelectItem>
                        <SelectItem value="this_week">Minggu Ini</SelectItem>
                        <SelectItem value="this_month">Bulan Ini</SelectItem>
                        <SelectItem value="overdue">Menginap &gt; 3 Hari</SelectItem>
                    </SelectContent>
                </Select>

                <Select
                    value={filterState.type}
                    onValueChange={(val) => handleFilterChange('type', val)}
                >
                    <SelectTrigger className="w-full bg-background sm:w-[145px]">
                        <SelectValue placeholder="Tipe Unit" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="all">Semua Unit</SelectItem>
                        <SelectItem value="laptop">Laptop</SelectItem>
                        <SelectItem value="pc">PC Desktop</SelectItem>
                        <SelectItem value="printer">Printer</SelectItem>
                    </SelectContent>
                </Select>

                {technicians.length > 0 && (
                    <Select
                        value={filterState.technician_id}
                        onValueChange={(val) => handleFilterChange('technician_id', val)}
                    >
                        <SelectTrigger className="w-full bg-background sm:w-[165px]">
                            <SelectValue placeholder="Teknisi" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Semua Teknisi</SelectItem>
                            <SelectItem value="unassigned">Belum Ada Teknisi</SelectItem>
                            {technicians.map((tech) => (
                                <SelectItem key={tech.id} value={String(tech.id)}>
                                    {tech.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                )}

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

                <div className="hidden flex-1 sm:block" />
                {children}
            </div>
        </div>
    );
}
