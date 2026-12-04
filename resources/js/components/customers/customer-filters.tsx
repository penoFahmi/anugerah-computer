import { router } from '@inertiajs/react';
import { Search, FilterX } from 'lucide-react';
import { useState } from 'react';
import { useDebouncedCallback } from 'use-debounce';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { CustomersPageProps } from '@/types/customer';

export function CustomerFilters({ filters }: { filters: CustomersPageProps['filters'] }) {
    const [search, setSearch] = useState(filters.search ?? '');

    const applyFilters = (value: string) => {
        const query: Record<string, string> = {};

        if (value) query.search = value;
        if (typeof window !== 'undefined') {
            const perPage = new URLSearchParams(window.location.search).get('per_page');
            if (perPage && perPage !== '10') query.per_page = perPage;
        }

        router.get('/customers', query, { preserveState: true, replace: true });
    };

    const handleSearchDebounce = useDebouncedCallback((value: string) => {
        applyFilters(value);
    }, 400);

    const resetFilters = () => {
        setSearch('');
        router.get('/customers', {}, { preserveState: true, replace: true });
    };

    return (
        <div className="flex flex-col items-center gap-3 sm:flex-row">
            <div className="relative w-full sm:w-72">
                <Search className="absolute top-2.5 left-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder="Cari pelanggan atau no HP..."
                    className="pl-8"
                    value={search}
                    onChange={(e) => {
                        setSearch(e.target.value);
                        handleSearchDebounce(e.target.value);
                    }}
                />
            </div>

            {search && (
                <Button variant="ghost" size="icon" onClick={resetFilters} title="Reset Filter">
                    <FilterX className="h-4 w-4 text-muted-foreground" />
                </Button>
            )}
        </div>
    );
}
