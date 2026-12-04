import { AlertCircle, CheckCircle, Clock, ListTodo, Wrench } from 'lucide-react';
import type { ServiceSummary } from '@/types/service';

interface ServiceStatusTabsProps {
    status: string;
    counts?: ServiceSummary['counts'];
    onStatusChange: (status: string) => void;
}

export function ServiceStatusTabs({ status, counts, onStatusChange }: ServiceStatusTabsProps) {
    const tabs = [
        {
            value: 'all',
            label: 'Semua',
            desc: 'Tampilkan semua',
            count: counts?.all,
            icon: ListTodo,
            activeClass: 'border-slate-800 bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900',
            inactiveClass: 'border-border bg-card text-foreground hover:bg-muted/60',
            iconClass: 'text-muted-foreground',
        },
        {
            value: 'waiting_checking',
            label: 'Antrean Baru',
            desc: 'Belum dicek',
            count: counts?.waiting_checking,
            icon: AlertCircle,
            activeClass: 'border-pink-500 bg-pink-50 text-pink-700 dark:bg-pink-950/40 dark:text-pink-300 dark:border-pink-700',
            inactiveClass: 'border-border bg-card text-foreground hover:bg-pink-50/50 dark:hover:bg-pink-950/20',
            iconClass: 'text-pink-500',
        },
        {
            value: 'waiting_approval',
            label: 'Konfirmasi',
            desc: 'Tunggu balasan WA',
            count: counts?.waiting_approval,
            icon: Clock,
            activeClass: 'border-orange-500 bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-700',
            inactiveClass: 'border-border bg-card text-foreground hover:bg-orange-50/50 dark:hover:bg-orange-950/20',
            iconClass: 'text-orange-500',
        },
        {
            value: 'in_progress',
            label: 'Dikerjakan',
            desc: 'Sedang dieksekusi',
            count: counts?.in_progress,
            icon: Wrench,
            activeClass: 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-700',
            inactiveClass: 'border-border bg-card text-foreground hover:bg-blue-50/50 dark:hover:bg-blue-950/20',
            iconClass: 'text-blue-500',
        },
        {
            value: 'completed',
            label: 'Selesai',
            desc: 'Siap diambil/bayar',
            count: counts?.completed,
            icon: CheckCircle,
            activeClass: 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-700',
            inactiveClass: 'border-border bg-card text-foreground hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20',
            iconClass: 'text-emerald-500',
        },
    ];

    return (
        <div className="grid h-auto w-full grid-cols-2 gap-2 sm:gap-3 md:grid-cols-5">
            {tabs.map((tab) => {
                const isActive = status === tab.value;
                const Icon = tab.icon;
                return (
                    <button
                        key={tab.value}
                        type="button"
                        onClick={() => onStatusChange(tab.value)}
                        className={`flex flex-col items-start justify-start rounded-lg border p-3 text-left transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                            isActive
                                ? `${tab.activeClass} shadow-sm ring-1 ring-ring/50`
                                : `${tab.inactiveClass} shadow-xs`
                        }`}
                    >
                        <div className="flex w-full items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 text-sm font-bold">
                                <Icon className={`h-4 w-4 ${isActive ? 'text-current' : tab.iconClass}`} />
                                <span className="truncate">{tab.label}</span>
                            </div>
                            {typeof tab.count === 'number' && (
                                <span
                                    className={`rounded-full px-2 py-0.5 font-mono text-xs font-semibold ${
                                        isActive
                                            ? 'bg-black/10 text-current dark:bg-white/15'
                                            : 'bg-muted text-foreground'
                                    }`}
                                >
                                    {tab.count}
                                </span>
                            )}
                        </div>
                        <span
                            className={`mt-1 text-xs leading-tight font-medium ${
                                isActive ? 'opacity-90' : 'text-muted-foreground'
                            }`}
                        >
                            {tab.desc}
                        </span>
                    </button>
                );
            })}
        </div>
    );
}
