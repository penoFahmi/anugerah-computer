import { Head, router, usePage } from '@inertiajs/react';
import { useEcho } from '@laravel/echo-react';
import {
    ArrowUpRight,
    ArrowDownRight,
    Wrench,
    Wallet,
    Sun,
    Moon,
    Sunset,
    Calendar,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useDebouncedCallback } from 'use-debounce';

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import AppLayout from '@/layouts/app-layout';

import { QuickActions } from '@/components/dashboard/quick-actions';
import { ServiceStatusChart } from '@/components/dashboard/service-status-chart';
import { FinanceTrendChart, type FinancePeriod, type FinanceChartItem } from '@/components/dashboard/finance-trend-chart';
import { AiBusinessInsightWidget } from '@/components/dashboard/ai-business-insight-widget';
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
}

const periodTabs: Array<{ value: FinancePeriod; label: string }> = [
    { value: 'today', label: 'Hari Ini' },
    { value: 'week', label: 'Minggu Ini' },
    { value: 'month', label: 'Bulan Ini' },
    { value: 'year', label: 'Tahun Ini' },
];

export default function Dashboard({
    period = 'today',
    period_label = 'Hari Ini',
    stats,
    chart_data
}: DashboardProps) {
    const user = usePage().props.auth.user;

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

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0
        }).format(amount);
    };

    const handlePeriodChange = (newPeriod: FinancePeriod) => {
        if (newPeriod === period) return;
        router.get('/dashboard', { period: newPeriod }, {
            preserveState: true,
            preserveScroll: true,
            replace: true
        });
    };

    // Greeting logic
    const hour = new Date().getHours();
    let greeting = "Selamat Malam";
    let GreetingIcon = Moon;
    if (hour >= 5 && hour < 12) {
        greeting = "Selamat Pagi";
        GreetingIcon = Sun;
    } else if (hour >= 12 && hour < 15) {
        greeting = "Selamat Siang";
        GreetingIcon = Sun;
    } else if (hour >= 15 && hour < 18) {
        greeting = "Selamat Sore";
        GreetingIcon = Sunset;
    }

    const containerVariants = {
        hidden: { opacity: 0 },
        show: {
            opacity: 1,
            transition: { staggerChildren: 0.06 }
        }
    };

    const itemVariants = {
        hidden: { opacity: 0, y: 12 },
        show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 320, damping: 26 } }
    };

    const isProfitPositive = (stats?.profit ?? 0) >= 0;

    return (
        <>
            <Head title="Dashboard" />
            <motion.div
                className="flex flex-1 flex-col gap-6 p-4 md:p-6"
                variants={containerVariants}
                initial="hidden"
                animate="show"
            >
                {/* BARIS 1: Header Sapaan & Filter Periode Global Tunggal */}
                <motion.div variants={itemVariants} className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
                            <GreetingIcon className="h-6 w-6 text-amber-500 shrink-0" />
                            <span>{greeting}, {user.name.split(' ')[0]}!</span>
                        </h1>
                        <p className="text-muted-foreground text-sm mt-0.5">
                            Ringkasan performa finansial &amp; operasional toko &bull;{' '}
                            <span className="font-medium text-foreground">{period_label}</span>
                        </p>
                    </div>

                    {/* Filter Periode Tunggal */}
                    <div className="flex items-center gap-1 bg-muted/70 p-1 rounded-xl border border-border self-start sm:self-auto shadow-2xs">
                        <Calendar className="w-4 h-4 ml-2 mr-1 text-muted-foreground shrink-0" />
                        {periodTabs.map((tab) => {
                            const active = period === tab.value;
                            return (
                                <button
                                    key={tab.value}
                                    type="button"
                                    onClick={() => handlePeriodChange(tab.value)}
                                    className={cn(
                                        "px-3 py-1.5 text-xs font-medium rounded-lg transition-all cursor-pointer",
                                        active
                                            ? "bg-background text-foreground shadow-xs font-semibold"
                                            : "text-muted-foreground hover:text-foreground"
                                    )}
                                >
                                    {tab.label}
                                </button>
                            );
                        })}
                    </div>
                </motion.div>

                {/* BARIS 2: 4 Kartu KPI Utama (Finansial & Aktivitas Operasional) */}
                <motion.div variants={itemVariants} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {/* Kartu 1: Total Pemasukan */}
                    <Card className="hover:shadow-md transition-shadow border-slate-200/80 dark:border-slate-800">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium text-muted-foreground">
                                Total Pemasukan
                            </CardTitle>
                            <div className="p-2 bg-emerald-100 dark:bg-emerald-950/50 rounded-xl">
                                <ArrowUpRight className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold font-mono tracking-tight text-foreground">
                                {formatCurrency(stats?.income || 0)}
                            </div>
                            <p className="text-xs text-muted-foreground mt-1.5 truncate">
                                Servis <span className="font-semibold text-foreground">{formatCurrency(stats?.service_revenue || 0)}</span> &bull; POS <span className="font-semibold text-foreground">{formatCurrency(stats?.pos_sales || 0)}</span>
                            </p>
                        </CardContent>
                    </Card>

                    {/* Kartu 2: Total Pengeluaran */}
                    <Card className="hover:shadow-md transition-shadow border-slate-200/80 dark:border-slate-800">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium text-muted-foreground">
                                Total Pengeluaran
                            </CardTitle>
                            <div className="p-2 bg-rose-100 dark:bg-rose-950/50 rounded-xl">
                                <ArrowDownRight className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold font-mono tracking-tight text-foreground">
                                {formatCurrency(stats?.expense || 0)}
                            </div>
                            <p className="text-xs text-muted-foreground mt-1.5 flex items-center">
                                <span className="inline-block w-1.5 h-1.5 rounded-full bg-rose-500 mr-1.5 shrink-0" />
                                Belanja stok, unit bekas &amp; refund DP
                            </p>
                        </CardContent>
                    </Card>

                    {/* Kartu 3: Arus Kas Bersih (Laba) */}
                    <Card className={cn(
                        "hover:shadow-md transition-shadow border",
                        isProfitPositive
                            ? "bg-gradient-to-br from-indigo-50/70 to-emerald-50/40 dark:from-slate-900 dark:to-emerald-950/20 border-indigo-100 dark:border-indigo-950/50"
                            : "bg-gradient-to-br from-rose-50/70 to-orange-50/40 dark:from-slate-900 dark:to-rose-950/20 border-rose-200 dark:border-rose-950/50"
                    )}>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className={cn(
                                "text-sm font-semibold",
                                isProfitPositive ? "text-indigo-950 dark:text-indigo-300" : "text-rose-950 dark:text-rose-300"
                            )}>
                                Arus Kas Bersih (Laba)
                            </CardTitle>
                            <div className={cn(
                                "p-2 rounded-xl",
                                isProfitPositive ? "bg-indigo-100 dark:bg-indigo-900/40" : "bg-rose-100 dark:bg-rose-900/40"
                            )}>
                                <Wallet className={cn(
                                    "h-4 w-4",
                                    isProfitPositive ? "text-indigo-600 dark:text-indigo-400" : "text-rose-600 dark:text-rose-400"
                                )} />
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className={cn(
                                "text-2xl font-black font-mono tracking-tight",
                                isProfitPositive ? "text-indigo-900 dark:text-indigo-200" : "text-rose-700 dark:text-rose-400"
                            )}>
                                {(stats?.profit ?? 0) > 0 ? '+' : ''}{formatCurrency(stats?.profit || 0)}
                            </div>
                            <p className={cn(
                                "text-xs mt-1.5 font-medium",
                                isProfitPositive ? "text-indigo-600/80 dark:text-indigo-400/80" : "text-rose-600/80 dark:text-rose-400/80"
                            )}>
                                {isProfitPositive ? "Surplus operasional positif" : "Pengeluaran melebihi pemasukan"}
                            </p>
                        </CardContent>
                    </Card>

                    {/* Kartu 4: Aktivitas Servis & POS */}
                    <Card className="hover:shadow-md transition-shadow border-slate-200/80 dark:border-slate-800">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium text-muted-foreground">
                                Aktivitas Servis &amp; POS
                            </CardTitle>
                            <div className="p-2 bg-blue-100 dark:bg-blue-950/50 rounded-xl">
                                <Wrench className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold font-mono tracking-tight text-foreground">
                                {stats?.active_services || 0}{' '}
                                <span className="text-sm font-sans font-normal text-muted-foreground">Unit Aktif</span>
                            </div>
                            <p className="text-xs text-muted-foreground mt-1.5">
                                <span className="font-semibold text-blue-600 dark:text-blue-400">+{stats?.service_in || 0} Masuk</span> &bull;{' '}
                                <span className="font-semibold text-emerald-600 dark:text-emerald-400">{stats?.service_done || 0} Selesai</span> &bull;{' '}
                                <span className="font-semibold text-purple-600 dark:text-purple-400">{stats?.pos_count || 0} POS</span>
                            </p>
                        </CardContent>
                    </Card>
                </motion.div>

                {/* BARIS 3: Grafik Utama Terpadu Full-Width (Keuangan + Servisan Masuk + POS + Filter Metrik) */}
                <motion.div variants={itemVariants}>
                    <FinanceTrendChart
                        data={chart_data?.finance || []}
                        period={period}
                        periodLabel={period_label}
                        onPeriodChange={handlePeriodChange}
                    />
                </motion.div>

                {/* BARIS 4: Panel Bawah 2 Kolom Seimbang (AI Insight & Aksi Cepat | Distribusi Status Servis) */}
                <motion.div variants={itemVariants} className="grid gap-6 lg:grid-cols-12 items-stretch">
                    {/* Kolom Kiri (7 col): AI Copilot + Quick Actions */}
                    <div className="lg:col-span-7 flex flex-col gap-6">
                        <AiBusinessInsightWidget />
                        <QuickActions />
                    </div>

                    {/* Kolom Kanan (5 col): Distribusi Status Servis */}
                    <div className="lg:col-span-5">
                        <ServiceStatusChart data={chart_data?.services || []} />
                    </div>
                </motion.div>
            </motion.div>
        </>
    );
}

Dashboard.layout = (page: React.ReactNode) => (
    <AppLayout breadcrumbs={[{ title: 'Dashboard', href: '/dashboard' }]}>
        {page}
    </AppLayout>
);
