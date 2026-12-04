import { router, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { PaginatedData } from '@/types/global';

// Mengambil tipe properti yang dibutuhkan langsung dari PaginatedData
type PaginationProps = Pick<
    PaginatedData<any>,
    'links' | 'from' | 'to' | 'total'
> & {
    perPage?: number | string;
    showPerPageSelector?: boolean;
};

const VALID_PER_PAGE = ['10', '25', '50', '100', 'all'];

const PER_PAGE_OPTIONS = [
    { value: '10', label: '10 Baris' },
    { value: '25', label: '25 Baris' },
    { value: '50', label: '50 Baris' },
    { value: '100', label: '100 Baris' },
    { value: 'all', label: 'Semua' },
];

function resolvePerPageFromSources(
    pageUrl: string,
    filterPerPage?: string | number | null,
    propPerPage?: string | number | null,
): string {
    try {
        const parsed = new URL(pageUrl, 'http://localhost');
        const fromUrl = parsed.searchParams.get('per_page');
        if (fromUrl && VALID_PER_PAGE.includes(fromUrl)) {
            return fromUrl;
        }
    } catch {
        // ignore invalid URL
    }

    if (filterPerPage !== undefined && filterPerPage !== null) {
        const val = String(filterPerPage);
        if (VALID_PER_PAGE.includes(val)) return val;
        if (Number(filterPerPage) >= 500) return 'all';
    }

    if (propPerPage !== undefined && propPerPage !== null) {
        const val = String(propPerPage);
        if (VALID_PER_PAGE.includes(val)) return val;
        if (Number(propPerPage) >= 500) return 'all';
    }

    return '10';
}

export default function Pagination({
    links,
    from,
    to,
    total,
    perPage,
    showPerPageSelector = true,
}: PaginationProps) {
    const page = usePage<any>();
    const filterPerPage = page.props?.filters?.per_page ?? null;

    const resolvedPerPage = resolvePerPageFromSources(
        page.url,
        filterPerPage,
        perPage,
    );

    const [currentPerPage, setCurrentPerPage] = useState<string>(resolvedPerPage);

    useEffect(() => {
        setCurrentPerPage(resolvedPerPage);
    }, [resolvedPerPage]);

    const handlePerPageChange = (value: string) => {
        setCurrentPerPage(value);

        const parsed = new URL(
            page.url || (typeof window !== 'undefined' ? window.location.href : '/'),
            'http://localhost',
        );
        const params = new URLSearchParams(parsed.search);
        params.delete('page');

        if (value === '10') {
            params.delete('per_page');
        } else {
            params.set('per_page', value);
        }

        const queryObj: Record<string, string> = {};
        params.forEach((v, k) => {
            queryObj[k] = v;
        });

        router.get(parsed.pathname, queryObj, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const getRelativeUrl = (absoluteUrl: string | null) => {
        if (!absoluteUrl) return null;
        try {
            const url = new URL(absoluteUrl);
            return url.pathname + url.search;
        } catch {
            return absoluteUrl;
        }
    };

    const parseLabel = (label: string) => {
        const lowerLabel = label.toLowerCase();
        if (lowerLabel.includes('prev')) return '‹ Sebelumnya';
        if (lowerLabel.includes('next')) return 'Selanjutnya ›';
        return label
            .replace(/&laquo;/g, '')
            .replace(/&raquo;/g, '')
            .trim();
    };

    const safeLinks =
        links && links.length > 0
            ? links
            : [
                  { url: null, label: 'Previous', active: false },
                  { url: null, label: '1', active: true },
                  { url: null, label: 'Next', active: false },
              ];

    return (
        <div className="flex flex-col items-center justify-between gap-3 border-t px-4 py-3 text-sm text-muted-foreground sm:flex-row">
            <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs sm:text-sm">
                    {total > 0 ? (
                        <>
                            Menampilkan <strong className="text-foreground">{from || 0}</strong> -{' '}
                            <strong className="text-foreground">{to || 0}</strong> dari{' '}
                            <strong className="text-foreground">{total}</strong> data
                        </>
                    ) : (
                        <>Menampilkan <strong className="text-foreground">0</strong> data</>
                    )}
                </span>

                {showPerPageSelector && (
                    <div className="flex items-center gap-2">
                        <span className="hidden text-xs text-muted-foreground sm:inline">|</span>
                        <Select value={currentPerPage} onValueChange={handlePerPageChange}>
                            <SelectTrigger className="h-8 w-[112px] bg-background text-xs">
                                <SelectValue placeholder="Baris" />
                            </SelectTrigger>
                            <SelectContent>
                                {PER_PAGE_OPTIONS.map((opt) => (
                                    <SelectItem key={opt.value} value={opt.value} className="text-xs">
                                        {opt.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                )}
            </div>

            <div className="flex flex-wrap gap-1">
                {safeLinks.map((link, idx) => {
                    const relativeUrl = getRelativeUrl(link.url);
                    const labelHtml = parseLabel(link.label);

                    return (
                        <Button
                            key={idx}
                            variant={link.active ? 'default' : 'outline'}
                            size="sm"
                            disabled={!relativeUrl || total === 0}
                            onClick={() =>
                                relativeUrl &&
                                router.get(
                                    relativeUrl,
                                    {},
                                    {
                                        preserveState: true,
                                        preserveScroll: true,
                                    },
                                )
                            }
                            className={`h-8 px-3 text-xs ${link.active ? 'pointer-events-none' : ''}`}
                        >
                            <span
                                dangerouslySetInnerHTML={{ __html: labelHtml }}
                            />
                        </Button>
                    );
                })}
            </div>
        </div>
    );
}
