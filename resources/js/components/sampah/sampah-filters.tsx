import { router } from '@inertiajs/react';
import { Search, FilterX } from 'lucide-react';
import { useState } from 'react';
import { useDebouncedCallback } from 'use-debounce';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { TrashPageProps } from '@/types/sampah';

export function TrashFilters({
    filters,
}: {
    filters: TrashPageProps['filters'];
}) {
    // Sinkronisasi state lokal dengan parameter URL saat inisialisasi
    const [filterState, setFilterState] = useState({
        search: filters.search ?? '',
        type: filters.type ?? 'all',
    });

    const applyFilters = (newFilters: typeof filterState) => {
        const query: Record<string, string> = {};

        // Abaikan parameter default agar URL tidak kotor
        if (newFilters.search) query.search = newFilters.search;
        if (newFilters.type !== 'all') query.type = newFilters.type;
        if (typeof window !== 'undefined') {
            const perPage = new URLSearchParams(window.location.search).get('per_page');
            if (perPage && perPage !== '10') query.per_page = perPage;
        }

        router.get('/sampah', query, { preserveState: true, replace: true });
    };

    const handleSearchDebounce = useDebouncedCallback((value: string) => {
        applyFilters({ ...filterState, search: value });
    }, 400);

    const handleFilterChange = (
        key: keyof typeof filterState,
        value: string,
    ) => {
        const newFilters = { ...filterState, [key]: value };
        setFilterState(newFilters);
        applyFilters(newFilters);
    };

    const resetFilters = () => {
        const defaultFilters = { search: '', type: 'all' };
        setFilterState(defaultFilters);
        router.get('/sampah', {}, { preserveState: true, replace: true });
    };

    // Deteksi apakah ada filter yang sedang aktif
    const isFiltered = Boolean(filterState.search || filterState.type !== 'all');

    return (
        <div className="flex flex-col items-center gap-3 sm:flex-row">
            <div className="relative w-full sm:w-72">
                <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="Cari data terhapus..."
                    className="pl-8"
                    value={filterState.search}
                    onChange={(e) => {
                        setFilterState((prev) => ({
                            ...prev,
                            search: e.target.value,
                        }));
                        handleSearchDebounce(e.target.value);
                    }}
                />
            </div>

            <Select
                value={filterState.type}
                onValueChange={(val) => handleFilterChange('type', val)}
            >
                <SelectTrigger className="w-full sm:w-[160px]">
                    <SelectValue placeholder="Semua Kategori" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="all">Semua Kategori</SelectItem>
                    <SelectItem value="pegawai">Pegawai</SelectItem>
                    <SelectItem value="customer">Pelanggan</SelectItem>
                    <SelectItem value="servis">Servis</SelectItem>
                </SelectContent>
            </Select>

            {isFiltered && (
                <Button
                    variant="ghost"
                    size="icon"
                    onClick={resetFilters}
                    title="Reset Filter"
                >
                    <FilterX className="h-4 w-4 text-muted-foreground" />
                </Button>
            )}
        </div>
    );
}
