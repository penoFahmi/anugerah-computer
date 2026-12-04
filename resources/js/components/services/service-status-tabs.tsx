import { cn } from '@/lib/utils';
import type { ServiceSummary } from '@/types/service';

interface ServiceStatusTabsProps {
    status: string;
    counts?: ServiceSummary['counts'];
    onStatusChange: (status: string) => void;
}

export function ServiceStatusTabs({ status, counts, onStatusChange }: ServiceStatusTabsProps) {
    const cancelledTotal = (counts?.cancelled ?? 0) + (counts?.returned ?? 0);

    const tabs = [
        {
            value: 'all',
            label: 'Semua',
            count: counts?.all,
            dotClass: 'bg-muted-foreground',
        },
        {
            value: 'waiting_checking',
            label: 'Antrean Baru',
            count: counts?.waiting_checking,
            dotClass: 'bg-pink-500',
        },
        {
            value: 'waiting_approval',
            label: 'Konfirmasi',
            count: counts?.waiting_approval,
            dotClass: 'bg-amber-500',
        },
        {
            value: 'approved',
            label: 'Disetujui',
            count: counts?.approved,
            dotClass: 'bg-teal-500',
        },
        {
            value: 'in_progress',
            label: 'Dikerjakan',
            count: counts?.in_progress,
            dotClass: 'bg-blue-500',
        },
        {
            value: 'completed',
            label: 'Selesai',
            count: counts?.completed,
            dotClass: 'bg-emerald-500',
        },
        {
            value: 'taken',
            label: 'Diambil',
            count: counts?.taken,
            dotClass: 'bg-slate-500',
        },
        {
            value: 'cancelled_all',
            label: 'Batal',
            count: cancelledTotal,
            dotClass: 'bg-rose-500',
        },
    ];

    return (
        <div className="custom-scrollbar w-full overflow-x-auto">
            <div className="inline-flex min-w-full items-center gap-1 rounded-xl border bg-muted/40 p-1 sm:min-w-0">
                {tabs.map((tab) => {
                    const isActive =
                        status === tab.value ||
                        (tab.value === 'cancelled_all' &&
                            (status === 'cancelled' || status === 'returned'));

                    return (
                        <button
                            key={tab.value}
                            type="button"
                            onClick={() => onStatusChange(tab.value)}
                            className={cn(
                                'inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                isActive
                                    ? 'bg-background text-foreground shadow-xs ring-1 ring-border'
                                    : 'text-muted-foreground hover:bg-background/60 hover:text-foreground',
                            )}
                        >
                            {tab.value !== 'all' && (
                                <span
                                    className={cn('h-2 w-2 shrink-0 rounded-full', tab.dotClass)}
                                />
                            )}
                            <span>{tab.label}</span>
                            {typeof tab.count === 'number' && (
                                <span
                                    className={cn(
                                        'rounded-md px-1.5 py-0.5 font-mono text-xs leading-none font-semibold',
                                        isActive
                                            ? 'bg-primary/10 text-primary'
                                            : 'bg-muted text-muted-foreground',
                                    )}
                                >
                                    {tab.count}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
