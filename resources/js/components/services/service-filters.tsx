import { router } from '@inertiajs/react';
import { Search, FilterX } from 'lucide-react';
import { useState } from 'react';
import { useDebouncedCallback } from 'use-debounce';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { ServiceIndexProps } from '@/types/service';
import { ServiceStatusTabs } from './service-status-tabs';

export function ServiceFilters({ filters, children }: { filters: ServiceIndexProps['filters'], children?: React.ReactNode }) {
    const [filterState, setFilterState] = useState({
        search: filters.search ?? '',
        status: filters.status ?? 'all',
    });

    const applyFilters = (newFilters: typeof filterState) => {
        const query: Record<string, string> = {};

        if (newFilters.search) query.search = newFilters.search;
        if (newFilters.status !== 'all') query.status = newFilters.status;

        if (typeof window !== 'undefined') {
            const perPage = new URLSearchParams(window.location.search).get('per_page');
            if (perPage && perPage !== '10') query.per_page = perPage;
        }

        router.get('/services', query, { preserveState: true, replace: true });
    };

    const handleSearchDebounce = useDebouncedCallback((value: string) => {
        applyFilters({ ...filterState, search: value });
    }, 400);

    const handleFilterChange = (key: keyof typeof filterState, value: string) => {
        const newFilters = { ...filterState, [key]: value };
        setFilterState(newFilters);
        applyFilters(newFilters);
    };

    const resetFilters = () => {
        const defaultFilters = { search: '', status: 'all' };
        setFilterState(defaultFilters);
        router.get('/services', {}, { preserveState: true, replace: true });
    };

    const isFiltered = Boolean(filterState.search || filterState.status !== 'all');

    return (
        <div className="flex flex-col gap-4 w-full">
            {/* TABS STATUS */}
            <ServiceStatusTabs
                status={filterState.status}
                onStatusChange={(val) => handleFilterChange('status', val)}
            />

            {/* INPUT PENCARIAN & AKSI PENDUKUNG */}
            <div className="flex flex-col items-center gap-3 sm:flex-row">
                <div className="relative w-full sm:w-72">
                    <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                        placeholder="Cari nota, nama, WA..."
                        className="bg-background pl-8"
                        value={filterState.search}
                        onChange={(e) => {
                            setFilterState((prev) => ({ ...prev, search: e.target.value }));
                            handleSearchDebounce(e.target.value);
                        }}
                    />
                </div>

                {isFiltered && (
                    <Button variant="ghost" size="icon" onClick={resetFilters} title="Reset Filter">
                        <FilterX className="h-4 w-4 text-muted-foreground" />
                    </Button>
                )}
                <div className="flex-1" />
                {children}
            </div>
        </div>
    );
}
