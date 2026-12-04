import { Head, Link, router, usePage } from '@inertiajs/react';
import { useEcho } from '@laravel/echo-react';
import {
    AlertTriangle,
    ArrowDownRight,
    ArrowUpRight,
    Bookmark,
    Calendar,
    CheckCircle2,
    Clock,
    Moon,
    Package,
    Sun,
    Sunset,
    Wallet,
    Wrench,
} from 'lucide-react';
import { useDebouncedCallback } from 'use-debounce';

import { AiBusinessInsightWidget } from '@/components/dashboard/ai-business-insight-widget';
import {
    FinanceTrendChart,
    type FinanceChartItem,
    type FinancePeriod,
} from '@/components/dashboard/finance-trend-chart';
import { QuickActions } from '@/components/dashboard/quick-actions';
import { ServiceStatusChart } from '@/components/dashboard/service-status-chart';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import { cn } from '@/lib/utils';

interface DashboardProps {
    period: FinancePeriod;
    period_label: string;
    stats: {
        income: number;
        expense: number;
        profit: number;
        pos_sales?: number;
        service_revenue?: number;
        active_services: number;
        service_in?: number;
        service_done?: number;
        pos_count?: number;
    };
    chart_data?: {
        finance: FinanceChartItem[];
        services: Array<{ status: string; count: number }>;
    };
    alerts?: {
        pending_bookings: number;
        ready_pickup_services: number;
        overdue_services: number;
        low_stock_spareparts: number;
        pending_testimonials: number;
    };
}

const periodTabs: Array<{ value: FinancePeriod; label: string }> = [
    { value: 'today', label: 'Hari Ini' },
    { value: 'week', label: '7 Hari' },
    { value: 'month', label: 'Bulan Ini' },
    { value: 'year', label: 'Tahun Ini' },
];

export default function Dashboard({
    period = 'today',
    period_label = 'Hari Ini',
    stats,
    chart_data,
    alerts,
}: DashboardProps) {
    const { auth } = usePage<any>().props;
    const user = auth?.user;
    const roles: string[] = user?.roles ?? [];
    const isAdmin = roles.includes('administrator');
    const canTransact = isAdmin || roles.includes('pegawai');

    // Auto-refresh ringan (debounce 2 detik) saat ada update servis atau booking online
    const refreshDashboard = useDebouncedCallback(() => {
        router.reload({
            preserveScroll: true,
            preserveState: true,
        });
    }, 2000);

    useEcho('admin.notifications', '.service.crud', () => {
        refreshDashboard();
    });

    useEcho('admin.notifications', '.booking.crud', () => {
        refreshDashboard();
    });

    const formatCurrency = (amount: number) =>
        new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0,
        }).format(amount);

    const handlePeriodChange = (newPeriod: FinancePeriod) => {
        if (newPeriod === period) return;
        router.get(
            '/dashboard',
            { period: newPeriod },
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            },
        );
    };

    const hour = new Date().getHours();
    let greeting = 'Selamat Malam';
    let GreetingIcon = Moon;
    if (hour >= 5 && hour < 12) {
        greeting = 'Selamat Pagi';
        GreetingIcon = Sun;
    } else if (hour >= 12 && hour < 15) {
        greeting = 'Selamat Siang';
        GreetingIcon = Sun;
    } else if (hour >= 15 && hour < 18) {
        greeting = 'Selamat Sore';
        GreetingIcon = Sunset;
    }

    const isProfitPositive = (stats?.profit ?? 0) >= 0;

    const attentionItems = [
        {
            label: 'Booking Online Baru',
            desc: 'Menunggu konfirmasi kasir',
            count: alerts?.pending_bookings ?? 0,
            href: '/sales/online?status=pending',
            icon: Bookmark,
            tone: 'amber' as const,
            show: canTransact,
        },
        {
            label: 'Servis Siap Diambil',
            desc: 'Unit selesai, tunggu pelunasan',
            count: alerts?.ready_pickup_services ?? 0,
            href: '/services?status=completed',
            icon: CheckCircle2,
            tone: 'emerald' as const,
            show: true,
        },
        {
            label: 'Servis Menginap > 3 Hari',
            desc: 'Perlu diprioritaskan teknisi',
            count: alerts?.overdue_services ?? 0,
            href: '/services?period=overdue',
            icon: Clock,
            tone: 'rose' as const,
            show: true,
        },
        {
            label: 'Sparepart Menipis / Habis',
            desc: 'Stok non-inden ≤ 5 pcs',
            count: alerts?.low_stock_spareparts ?? 0,
            href: '/inventory/spareparts?filter_stock=low',
            icon: Package,
            tone: 'amber' as const,
            show: true,
        },
    ].filter((item) => item.show);

    return (
        <>
            <Head title="Dashboard" />
            <div className="flex flex-1 flex-col gap-5 p-4 md:p-6">
                {/* BARIS 1: Header Sapaan & Filter Periode Global */}
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                        <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-foreground md:text-2xl">
                            <GreetingIcon className="h-5 w-5 shrink-0 text-amber-500" />
                            <span>
                                {greeting}, {user?.name?.split(' ')[0] || 'Tim'}!
                            </span>
                        </h1>
                        <p className="mt-0.5 text-sm text-muted-foreground">
                            Ringkasan operasional &amp; finansial toko &bull;{' '}
                            <span className="font-medium text-foreground">{period_label}</span>
                        </p>
                    </div>

                    <div className="flex items-center gap-1 self-start rounded-xl border bg-muted/60 p-1 shadow-2xs sm:self-auto">
                        <Calendar className="mr-1 ml-2 hidden h-3.5 w-3.5 shrink-0 text-muted-foreground sm:block" />
                        {periodTabs.map((tab) => {
                            const active = period === tab.value;
                            return (
                                <button
                                    key={tab.value}
                                    type="button"
                                    onClick={() => handlePeriodChange(tab.value)}
                                    className={cn(
                                        'cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-all',
                                        active
                                            ? 'bg-background font-semibold text-foreground shadow-xs'
                                            : 'text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    {tab.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* BARIS 2: Pintasan Aksi Cepat 1 Baris (Sadar RBAC) */}
                <QuickActions />

                {/* BARIS 3: 4 Kartu KPI Standar Seragam */}
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <Link href={canTransact ? '/finance/cashflow?type=income' : '#'} className="block">
                        <Card className="h-full transition-colors hover:border-emerald-400/60">
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                                    Total Pemasukan
                                </CardTitle>
                                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                                    <ArrowUpRight className="h-4 w-4" />
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="font-mono text-2xl font-bold tracking-tight text-foreground">
                                    {formatCurrency(stats?.income || 0)}
                                </div>
                                <p className="mt-1.5 truncate text-xs text-muted-foreground">
                                    Servis{' '}
                                    <span className="font-semibold text-foreground">
                                        {formatCurrency(stats?.service_revenue || 0)}
                                    </span>{' '}
                                    &bull; POS{' '}
                                    <span className="font-semibold text-foreground">
                                        {formatCurrency(stats?.pos_sales || 0)}
                                    </span>
                                </p>
                            </CardContent>
                        </Card>
                    </Link>

                    <Link href={canTransact ? '/finance/cashflow?type=expense' : '#'} className="block">
                        <Card className="h-full transition-colors hover:border-rose-400/60">
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                                    Total Pengeluaran
                                </CardTitle>
                                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                                    <ArrowDownRight className="h-4 w-4" />
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="font-mono text-2xl font-bold tracking-tight text-foreground">
                                    {formatCurrency(stats?.expense || 0)}
                                </div>
                                <p className="mt-1.5 text-xs text-muted-foreground">
                                    Belanja stok, trade-in &amp; refund
                                </p>
                            </CardContent>
                        </Card>
                    </Link>

                    <Link
                        href={
                            isAdmin
                                ? '/finance/profit-loss'
                                : canTransact
                                  ? '/finance/cashflow'
                                  : '#'
                        }
                        className="block"
                    >
                        <Card className="h-full transition-colors hover:border-primary/50">
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                                    Arus Kas Bersih
                                </CardTitle>
                                <div
                                    className={cn(
                                        'flex h-8 w-8 items-center justify-center rounded-lg',
                                        isProfitPositive
                                            ? 'bg-indigo-100 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400'
                                            : 'bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400',
                                    )}
                                >
                                    <Wallet className="h-4 w-4" />
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div
                                    className={cn(
                                        'font-mono text-2xl font-bold tracking-tight',
                                        isProfitPositive
                                            ? 'text-emerald-600 dark:text-emerald-400'
                                            : 'text-rose-600 dark:text-rose-400',
                                    )}
                                >
                                    {(stats?.profit ?? 0) > 0 ? '+' : ''}
                                    {formatCurrency(stats?.profit || 0)}
                                </div>
                                <p className="mt-1.5 text-xs text-muted-foreground">
                                    {isProfitPositive
                                        ? 'Surplus operasional positif'
                                        : 'Pengeluaran melebihi pemasukan'}
                                </p>
                            </CardContent>
                        </Card>
                    </Link>

                    <Link href="/services" className="block">
                        <Card className="h-full transition-colors hover:border-blue-400/60">
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                                    Antrean Servis Aktif
                                </CardTitle>
                                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                                    <Wrench className="h-4 w-4" />
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="font-mono text-2xl font-bold tracking-tight text-foreground">
                                    {stats?.active_services || 0}{' '}
                                    <span className="font-sans text-sm font-normal text-muted-foreground">
                                        Unit
                                    </span>
                                </div>
                                <p className="mt-1.5 text-xs text-muted-foreground">
                                    <span className="font-semibold text-blue-600 dark:text-blue-400">
                                        +{stats?.service_in || 0} Masuk
                                    </span>{' '}
                                    &bull;{' '}
                                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                                        {stats?.service_done || 0} Selesai
                                    </span>{' '}
                                    &bull;{' '}
                                    <span className="font-semibold text-purple-600 dark:text-purple-400">
                                        {stats?.pos_count || 0} POS
                                    </span>
                                </p>
                            </CardContent>
                        </Card>
                    </Link>
                </div>

                {/* BARIS 4: Grafik Terpadu Full-Width (Tetap Utuh) */}
                <FinanceTrendChart
                    data={chart_data?.finance || []}
                    period={period}
                    periodLabel={period_label}
                    onPeriodChange={handlePeriodChange}
                />

                {/* BARIS 5: Panel Bawah 2 Kolom Seimbang (Radar Operasional + AI Insight | Distribusi Servis) */}
                <div className="grid items-stretch gap-5 lg:grid-cols-12">
                    <div className="flex flex-col gap-5 lg:col-span-7">
                        {/* Radar Operasional: Perlu Perhatian */}
                        <Card className="shadow-sm">
                            <CardHeader className="pb-3">
                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <CardTitle className="flex items-center gap-2 text-base font-bold text-foreground">
                                            <AlertTriangle className="h-4 w-4 text-amber-500" />
                                            Perlu Perhatian Hari Ini
                                        </CardTitle>
                                        <CardDescription className="text-xs">
                                            Klik salah satu item untuk langsung menindaklanjuti antrean.
                                        </CardDescription>
                                    </div>
                                    {isAdmin && (alerts?.pending_testimonials ?? 0) > 0 && (
                                        <Link href="/testimonials?status=pending">
                                            <Badge
                                                variant="outline"
                                                className="border-amber-300 bg-amber-50 text-xs text-amber-700 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                                            >
                                                {alerts?.pending_testimonials} Ulasan Baru
                                            </Badge>
                                        </Link>
                                    )}
                                </div>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                    {attentionItems.map((item) => {
                                        const Icon = item.icon;
                                        const hasAlert = item.count > 0;
                                        const badgeStyles =
                                            !hasAlert
                                                ? 'bg-muted text-muted-foreground'
                                                : item.tone === 'rose'
                                                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                                  : item.tone === 'emerald'
                                                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                                    : 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300';

                                        return (
                                            <Link
                                                key={item.href}
                                                href={item.href}
                                                className="flex items-center justify-between gap-3 rounded-xl border bg-muted/20 p-3.5 transition-colors hover:border-primary/40 hover:bg-muted/40"
                                            >
                                                <div className="flex min-w-0 items-center gap-3">
                                                    <div
                                                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${badgeStyles}`}
                                                    >
                                                        <Icon className="h-4 w-4" />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="truncate text-sm font-semibold text-foreground">
                                                            {item.label}
                                                        </p>
                                                        <p className="truncate text-xs text-muted-foreground">
                                                            {item.desc}
                                                        </p>
                                                    </div>
                                                </div>
                                                <span
                                                    className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-sm font-bold ${badgeStyles}`}
                                                >
                                                    {item.count}
                                                </span>
                                            </Link>
                                        );
                                    })}
                                </div>
                            </CardContent>
                        </Card>

                        {/* AI Business Insight (Semantik Light/Dark + tombol Refresh) */}
                        <AiBusinessInsightWidget />
                    </div>

                    {/* Distribusi Status Servis */}
                    <div className="lg:col-span-5">
                        <ServiceStatusChart data={chart_data?.services || []} />
                    </div>
                </div>
            </div>
        </>
    );
}

Dashboard.layout = (page: React.ReactNode) => (
    <AppLayout breadcrumbs={[{ title: 'Dashboard', href: '/dashboard' }]}>
        {page}
    </AppLayout>
);
