import { Head, router } from '@inertiajs/react';
import {
    ArrowDownRight,
    ArrowUpRight,
    BarChart3,
    Calendar,
    Download,
    Percent,
    Printer,
    TrendingDown,
    TrendingUp,
    Wallet,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';

import { ProfitLossTable } from '@/components/finance/profit-loss-table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart';
import Heading from '@/components/ui/heading';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import { cn } from '@/lib/utils';
import type { ProfitLossCategoryItem, ProfitLossPageProps } from '@/types/finance';

const chartConfig = {
    income: {
        label: 'Pemasukan',
        color: '#10b981',
    },
    expense: {
        label: 'Pengeluaran',
        color: '#f43f5e',
    },
};

export default function ProfitLossReport({
    reports,
    year,
    available_years,
    summary,
    category_breakdown,
}: ProfitLossPageProps) {
    const formatCurrency = (amount: number) =>
        new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0,
        }).format(amount);

    const formatCompactAxis = (val: number) => {
        if (val === 0) return '0';
        const abs = Math.abs(val);
        if (abs >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)}M`;
        if (abs >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}Jt`;
        if (abs >= 1_000) return `${Math.round(val / 1_000)}Rb`;
        return String(val);
    };

    const handleYearChange = (selectedYear: string) => {
        router.get(
            '/finance/profit-loss',
            { year: selectedYear },
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            },
        );
    };

    const handleExportExcel = () => {
        window.location.href = `/finance/profit-loss/export?year=${year}`;
    };

    const handleExportPdf = () => {
        window.open(`/finance/profit-loss/pdf?year=${year}`, '_blank');
    };

    const yearOptions =
        available_years && available_years.length > 0 ? available_years : [year];

    const chartData = reports.map((item) => ({
        short_month: item.short_month ?? item.month.slice(0, 3),
        month: item.month,
        income: item.income,
        expense: item.expense,
        profit: item.profit,
    }));

    const renderCategoryList = (
        items: ProfitLossCategoryItem[],
        total: number,
        variant: 'income' | 'expense',
    ) => {
        if (!items || items.length === 0) {
            return (
                <div className="flex flex-col items-center justify-center py-8 text-center text-muted-foreground">
                    <p className="text-sm">
                        Belum ada data {variant === 'income' ? 'pemasukan' : 'pengeluaran'} di tahun {year}.
                    </p>
                </div>
            );
        }

        return (
            <div className="space-y-4">
                {items.map((item) => {
                    const pct = total > 0 ? Math.min(100, Math.round((item.total / total) * 1000) / 10) : 0;
                    return (
                        <div key={item.category} className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-sm">
                                <div className="flex min-w-0 items-center gap-2">
                                    <span className="truncate font-medium text-foreground">
                                        {item.label}
                                    </span>
                                    <Badge variant="secondary" className="shrink-0 text-xs font-normal">
                                        {item.count}x
                                    </Badge>
                                </div>
                                <div className="flex shrink-0 items-baseline gap-2">
                                    <span
                                        className={cn(
                                            'font-mono text-sm font-semibold',
                                            variant === 'income'
                                                ? 'text-emerald-600 dark:text-emerald-400'
                                                : 'text-rose-600 dark:text-rose-400',
                                        )}
                                    >
                                        {formatCurrency(item.total)}
                                    </span>
                                    <span className="w-12 text-right font-mono text-xs text-muted-foreground">
                                        {pct}%
                                    </span>
                                </div>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                                <div
                                    className={cn(
                                        'h-full rounded-full transition-all',
                                        variant === 'income' ? 'bg-emerald-500' : 'bg-rose-500',
                                    )}
                                    style={{ width: `${Math.max(pct, item.total > 0 ? 2 : 0)}%` }}
                                />
                            </div>
                        </div>
                    );
                })}
            </div>
        );
    };

    const marginLabel =
        summary.total_income === 0
            ? 'Belum ada omset tercatat'
            : summary.profit_margin >= 25
              ? 'Performa laba sangat sehat'
              : summary.profit_margin >= 10
                ? 'Performa laba stabil'
                : summary.profit_margin >= 0
                  ? 'Margin tipis, pantau beban'
                  : 'Pengeluaran melebihi omset';

    return (
        <>
            <Head title={`Laporan Laba Rugi ${year}`} />
            <div className="flex flex-col gap-6 p-4 md:p-6">
                {/* Header & Toolbar */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <Heading
                        title="Laporan Laba Rugi"
                        description={`Analisis pendapatan, beban operasional, margin laba, dan rincian kategori tahun ${year}.`}
                    />

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-2">
                            <Calendar className="h-4 w-4 text-muted-foreground" />
                            <Select value={String(year)} onValueChange={handleYearChange}>
                                <SelectTrigger className="h-9 w-[120px] bg-background">
                                    <SelectValue placeholder="Pilih Tahun" />
                                </SelectTrigger>
                                <SelectContent>
                                    {yearOptions.map((y) => (
                                        <SelectItem key={y} value={String(y)}>
                                            Tahun {y}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleExportExcel}
                        >
                            <Download className="mr-2 h-4 w-4" />
                            Export Excel
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleExportPdf}
                        >
                            <Printer className="mr-2 h-4 w-4" />
                            Cetak PDF
                        </Button>
                    </div>
                </div>

                {/* 4 KPI Summary Cards */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                Total Pemasukan ({year})
                            </CardTitle>
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                                <TrendingUp className="h-4 w-4" />
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                                {formatCurrency(summary.total_income)}
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Akumulasi omset servis, POS & pendapatan lain
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                Total Pengeluaran ({year})
                            </CardTitle>
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
                                <TrendingDown className="h-4 w-4" />
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="font-mono text-2xl font-bold text-rose-600 dark:text-rose-400">
                                {formatCurrency(summary.total_expense)}
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Belanja stok, trade-in & operasional toko
                            </p>
                        </CardContent>
                    </Card>

                    <Card
                        className={cn(
                            'border',
                            summary.total_profit >= 0
                                ? 'border-indigo-200 bg-indigo-50/50 dark:border-indigo-900 dark:bg-indigo-950/20'
                                : 'border-rose-200 bg-rose-50/50 dark:border-rose-900 dark:bg-rose-950/20',
                        )}
                    >
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                Laba / Rugi Bersih
                            </CardTitle>
                            <div
                                className={cn(
                                    'flex h-8 w-8 items-center justify-center rounded-lg',
                                    summary.total_profit >= 0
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
                                    'font-mono text-2xl font-bold',
                                    summary.total_profit >= 0
                                        ? 'text-indigo-700 dark:text-indigo-400'
                                        : 'text-rose-600 dark:text-rose-400',
                                )}
                            >
                                {formatCurrency(summary.total_profit)}
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Selisih pemasukan dikurangi pengeluaran
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                Profit Margin
                            </CardTitle>
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
                                <Percent className="h-4 w-4" />
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div
                                className={cn(
                                    'font-mono text-2xl font-bold',
                                    summary.profit_margin >= 0
                                        ? 'text-foreground'
                                        : 'text-rose-600 dark:text-rose-400',
                                )}
                            >
                                {summary.profit_margin}%
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">{marginLabel}</p>
                        </CardContent>
                    </Card>
                </div>

                {/* Monthly Comparison Chart */}
                <Card>
                    <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <CardTitle className="flex items-center gap-2 text-base">
                                <BarChart3 className="h-4 w-4 text-primary" />
                                Perbandingan Pemasukan vs Pengeluaran ({year})
                            </CardTitle>
                            <CardDescription>
                                Visualisasi arus omset dan beban setiap bulan sepanjang tahun {year}.
                            </CardDescription>
                        </div>
                        <div className="flex items-center gap-4 text-xs">
                            <span className="flex items-center gap-1.5 text-muted-foreground">
                                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                                Pemasukan
                            </span>
                            <span className="flex items-center gap-1.5 text-muted-foreground">
                                <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
                                Pengeluaran
                            </span>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <ChartContainer config={chartConfig} className="h-[300px] w-full">
                            <BarChart
                                data={chartData}
                                margin={{ top: 10, right: 12, left: 4, bottom: 0 }}
                            >
                                <CartesianGrid strokeDasharray="3 3" vertical={false} className="stroke-muted" />
                                <XAxis
                                    dataKey="short_month"
                                    tickLine={false}
                                    axisLine={false}
                                    tickMargin={8}
                                    className="text-xs"
                                />
                                <YAxis
                                    tickLine={false}
                                    axisLine={false}
                                    tickFormatter={formatCompactAxis}
                                    width={56}
                                    className="text-xs"
                                />
                                <ChartTooltip
                                    content={
                                        <ChartTooltipContent
                                            labelFormatter={(_, payload) =>
                                                payload?.[0]?.payload?.month ?? ''
                                            }
                                            formatter={(value, name) => (
                                                <div className="flex w-full items-center justify-between gap-4">
                                                    <span className="text-muted-foreground">
                                                        {name === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                                                    </span>
                                                    <span className="font-mono font-semibold text-foreground">
                                                        {formatCurrency(Number(value))}
                                                    </span>
                                                </div>
                                            )}
                                        />
                                    }
                                />
                                <Bar
                                    dataKey="income"
                                    name="income"
                                    fill="var(--color-income)"
                                    radius={[4, 4, 0, 0]}
                                    maxBarSize={28}
                                />
                                <Bar
                                    dataKey="expense"
                                    name="expense"
                                    fill="var(--color-expense)"
                                    radius={[4, 4, 0, 0]}
                                    maxBarSize={28}
                                />
                            </BarChart>
                        </ChartContainer>
                    </CardContent>
                </Card>

                {/* Category Breakdown (2 Columns) */}
                <div className="grid gap-4 lg:grid-cols-2">
                    <Card>
                        <CardHeader className="pb-4">
                            <CardTitle className="flex items-center gap-2 text-base">
                                <ArrowUpRight className="h-4 w-4 text-emerald-600" />
                                Sumber Pendapatan
                            </CardTitle>
                            <CardDescription>
                                Proporsi pemasukan berdasarkan kategori transaksi tahun {year}.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {renderCategoryList(
                                category_breakdown.incomes,
                                summary.total_income,
                                'income',
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-4">
                            <CardTitle className="flex items-center gap-2 text-base">
                                <ArrowDownRight className="h-4 w-4 text-rose-600" />
                                Rincian Beban & Pengeluaran
                            </CardTitle>
                            <CardDescription>
                                Proporsi pengeluaran berdasarkan kategori transaksi tahun {year}.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {renderCategoryList(
                                category_breakdown.expenses,
                                summary.total_expense,
                                'expense',
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* Monthly Detail Table */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Rincian Laba Rugi Bulanan</CardTitle>
                        <CardDescription>
                            Rekap kalkulasi omset, beban, laba bersih, dan margin per bulan pada tahun {year}.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <ProfitLossTable reports={reports} year={year} summary={summary} />
                    </CardContent>
                </Card>
            </div>
        </>
    );
}

ProfitLossReport.layout = (page: React.ReactNode) => (
    <AppLayout
        breadcrumbs={[
            { title: 'Keuangan', href: '/finance/cashflow' },
            { title: 'Laporan Laba Rugi', href: '/finance/profit-loss' },
        ]}
    >
        {page}
    </AppLayout>
);
