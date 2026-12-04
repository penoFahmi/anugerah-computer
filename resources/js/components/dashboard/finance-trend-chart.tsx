import * as React from "react";
import { Bar, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { BarChart3, SlidersHorizontal, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FinanceChartItem {
    label: string;
    date: string;
    income: number;
    expense: number;
    profit?: number;
    pos_sales?: number;
    service_revenue?: number;
    service_in?: number;
    service_done?: number;
    pos_count?: number;
}

export type FinancePeriod = 'today' | 'week' | 'month' | 'year';

type MetricKey =
    | 'income'
    | 'expense'
    | 'service_revenue'
    | 'pos_sales'
    | 'profit'
    | 'service_in'
    | 'service_done'
    | 'pos_count';

type PresetKey = 'summary' | 'finance' | 'operational' | 'all' | 'custom';

interface MetricDefinition {
    key: MetricKey;
    label: string;
    shortLabel: string;
    color: string;
    axis: 'money' | 'count';
    kind: 'bar' | 'line';
    unit?: string;
}

const METRICS: MetricDefinition[] = [
    { key: 'income', label: 'Total Pemasukan', shortLabel: 'Pemasukan', color: '#10b981', axis: 'money', kind: 'bar' },
    { key: 'expense', label: 'Total Pengeluaran', shortLabel: 'Pengeluaran', color: '#f43f5e', axis: 'money', kind: 'bar' },
    { key: 'service_revenue', label: 'Pendapatan Servis', shortLabel: 'Omset Servis', color: '#0ea5e9', axis: 'money', kind: 'bar' },
    { key: 'pos_sales', label: 'Penjualan POS', shortLabel: 'Penjualan POS', color: '#8b5cf6', axis: 'money', kind: 'bar' },
    { key: 'profit', label: 'Laba Bersih', shortLabel: 'Laba Bersih', color: '#4f46e5', axis: 'money', kind: 'line' },
    { key: 'service_in', label: 'Servisan Masuk', shortLabel: 'Servis Masuk', color: '#2563eb', axis: 'count', kind: 'line', unit: 'Unit' },
    { key: 'service_done', label: 'Servisan Selesai', shortLabel: 'Servis Selesai', color: '#f59e0b', axis: 'count', kind: 'line', unit: 'Unit' },
    { key: 'pos_count', label: 'Transaksi POS', shortLabel: 'Trx POS', color: '#ec4899', axis: 'count', kind: 'line', unit: 'Trx' },
];

const METRIC_MAP = Object.fromEntries(METRICS.map((m) => [m.key, m])) as Record<MetricKey, MetricDefinition>;

const PRESETS: Array<{ key: Exclude<PresetKey, 'custom'>; label: string; metrics: MetricKey[] }> = [
    { key: 'summary', label: 'Ringkasan', metrics: ['income', 'expense', 'service_in'] },
    { key: 'finance', label: 'Keuangan', metrics: ['income', 'expense', 'service_revenue', 'pos_sales', 'profit'] },
    { key: 'operational', label: 'Operasional', metrics: ['service_in', 'service_done', 'pos_count'] },
    { key: 'all', label: 'Semua', metrics: ['income', 'expense', 'pos_sales', 'service_in', 'service_done', 'pos_count'] },
];

const chartConfig = Object.fromEntries(
    METRICS.map((m) => [m.key, { label: m.label, color: m.color }])
);

interface FinanceTrendChartProps {
    data?: FinanceChartItem[];
    period: FinancePeriod;
    periodLabel: string;
    onPeriodChange?: (period: FinancePeriod) => void;
}

export function FinanceTrendChart({
    data = [],
    periodLabel,
}: FinanceTrendChartProps) {
    const [activePreset, setActivePreset] = React.useState<PresetKey>('summary');
    const [activeMetrics, setActiveMetrics] = React.useState<MetricKey[]>([
        'income',
        'expense',
        'service_in',
    ]);

    const handleSelectPreset = (presetKey: Exclude<PresetKey, 'custom'>) => {
        const preset = PRESETS.find((p) => p.key === presetKey);
        if (!preset) return;
        setActivePreset(presetKey);
        setActiveMetrics(preset.metrics);
    };

    const toggleMetric = (key: MetricKey) => {
        setActivePreset('custom');
        setActiveMetrics((prev) => {
            if (prev.includes(key)) {
                // Pastikan minimal 1 metrik tetap aktif agar grafik tidak kosong
                if (prev.length === 1) return prev;
                return prev.filter((item) => item !== key);
            }
            return [...prev, key];
        });
    };

    const hasMoneySeries = activeMetrics.some((k) => METRIC_MAP[k].axis === 'money');
    const hasCountSeries = activeMetrics.some((k) => METRIC_MAP[k].axis === 'count');

    const formatCurrency = (val: number) =>
        new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0,
        }).format(val);

    const formatCompactCurrency = (value: number) => {
        const abs = Math.abs(value);
        const sign = value < 0 ? '-' : '';
        if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1)}jt`;
        if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(0)}rb`;
        return `${value}`;
    };

    // Hitung ringkasan total untuk tiap metrik yang sedang aktif
    const activeTotals = React.useMemo(() => {
        return activeMetrics.map((key) => {
            const def = METRIC_MAP[key];
            const total = data.reduce((sum, row) => sum + Number(row[key] ?? 0), 0);
            return { ...def, total };
        });
    }, [activeMetrics, data]);

    return (
        <Card className="flex flex-col shadow-sm border-slate-200/80 dark:border-slate-800">
            <CardHeader className="flex flex-col items-stretch gap-4 pb-3 border-b border-border/60">
                <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <CardTitle className="text-base font-bold flex items-center gap-2 text-foreground">
                            <BarChart3 className="w-5 h-5 text-primary" />
                            Grafik Terpadu Keuangan & Operasional
                        </CardTitle>
                        <CardDescription className="text-xs text-muted-foreground mt-0.5">
                            Pantau pemasukan, pengeluaran, penjualan POS, dan trafik servis dalam satu grafik &bull;{' '}
                            <span className="font-semibold text-foreground">{periodLabel}</span>
                        </CardDescription>
                    </div>

                    {/* Preset Mode Grafik */}
                    <div className="flex shrink-0 items-center gap-1 self-start rounded-xl border border-border/70 bg-muted/70 p-1 sm:ml-auto sm:self-auto">
                        {PRESETS.map((preset) => {
                            const isSelected = activePreset === preset.key;
                            return (
                                <button
                                    key={preset.key}
                                    type="button"
                                    onClick={() => handleSelectPreset(preset.key)}
                                    className={cn(
                                        "px-3 py-1.5 text-xs font-medium rounded-lg transition-all cursor-pointer",
                                        isSelected
                                            ? "bg-background text-foreground shadow-xs font-semibold"
                                            : "text-muted-foreground hover:text-foreground"
                                    )}
                                >
                                    {preset.label}
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Filter Metrik Interaktif (Multi-Toggle Chip) */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground mr-1">
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        Filter Grafik:
                    </span>
                    {METRICS.map((metric) => {
                        const isOn = activeMetrics.includes(metric.key);
                        return (
                            <button
                                key={metric.key}
                                type="button"
                                onClick={() => toggleMetric(metric.key)}
                                className={cn(
                                    "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-all cursor-pointer",
                                    isOn
                                        ? "bg-background text-foreground shadow-2xs"
                                        : "bg-muted/30 text-muted-foreground border-transparent opacity-60 hover:opacity-100 hover:border-border"
                                )}
                                style={isOn ? { borderColor: metric.color } : undefined}
                            >
                                <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: metric.color }}
                                />
                                <span>{metric.shortLabel}</span>
                                {isOn && <Check className="w-3 h-3 opacity-70" />}
                            </button>
                        );
                    })}
                </div>
            </CardHeader>

            <CardContent className="pt-5 pb-4 space-y-4">
                <ChartContainer config={chartConfig} className="h-[320px] w-full">
                    <ComposedChart
                        accessibilityLayer
                        data={data}
                        margin={{
                            top: 10,
                            right: hasCountSeries ? 10 : 12,
                            left: hasMoneySeries ? -6 : 6,
                            bottom: 0,
                        }}
                    >
                        <CartesianGrid
                            vertical={false}
                            strokeDasharray="3 3"
                            className="stroke-slate-200 dark:stroke-slate-800"
                        />
                        <XAxis
                            dataKey="label"
                            tickLine={false}
                            tickMargin={10}
                            axisLine={false}
                            className="text-xs text-muted-foreground"
                        />

                        {hasMoneySeries && (
                            <YAxis
                                yAxisId="money"
                                orientation="left"
                                tickLine={false}
                                axisLine={false}
                                tickMargin={6}
                                tickFormatter={formatCompactCurrency}
                                className="text-xs text-muted-foreground"
                            />
                        )}

                        {hasCountSeries && (
                            <YAxis
                                yAxisId="count"
                                orientation={hasMoneySeries ? "right" : "left"}
                                allowDecimals={false}
                                tickLine={false}
                                axisLine={false}
                                tickMargin={6}
                                tickFormatter={(v) => `${v}`}
                                className="text-xs text-muted-foreground"
                            />
                        )}

                        <ChartTooltip
                            content={
                                <ChartTooltipContent
                                    formatter={(value, name) => {
                                        const def = METRIC_MAP[name as MetricKey];
                                        if (!def) return null;
                                        const numericVal = Number(value ?? 0);
                                        const formatted =
                                            def.axis === 'money'
                                                ? formatCurrency(numericVal)
                                                : `${numericVal} ${def.unit ?? ''}`.trim();

                                        return (
                                            <div className="flex min-w-[175px] items-center justify-between gap-3 text-xs">
                                                <div className="flex items-center gap-2 text-muted-foreground">
                                                    <span
                                                        className="w-2.5 h-2.5 rounded-full shrink-0"
                                                        style={{ backgroundColor: def.color }}
                                                    />
                                                    <span>{def.label}</span>
                                                </div>
                                                <span className="font-mono font-semibold tabular-nums text-foreground">
                                                    {formatted}
                                                </span>
                                            </div>
                                        );
                                    }}
                                />
                            }
                        />

                        {/* Render Bars terlebih dahulu agar garis berada di atas bar */}
                        {METRICS.filter((m) => m.kind === 'bar' && activeMetrics.includes(m.key)).map((m) => (
                            <Bar
                                key={m.key}
                                yAxisId={m.axis}
                                dataKey={m.key}
                                fill={m.color}
                                radius={[4, 4, 0, 0]}
                                maxBarSize={28}
                            />
                        ))}

                        {/* Render Lines (Laba Bersih, Servisan Masuk, Servisan Selesai, Transaksi POS) */}
                        {METRICS.filter((m) => m.kind === 'line' && activeMetrics.includes(m.key)).map((m) => (
                            <Line
                                key={m.key}
                                yAxisId={m.axis}
                                type="monotone"
                                dataKey={m.key}
                                stroke={m.color}
                                strokeWidth={2.5}
                                dot={{ r: 3.5, fill: m.color, strokeWidth: 0 }}
                                activeDot={{ r: 5.5 }}
                            />
                        ))}
                    </ComposedChart>
                </ChartContainer>

                {/* Ringkasan Total Metrik Aktif */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-border/60">
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                        {activeTotals.map((item) => (
                            <div key={item.key} className="flex items-center gap-2">
                                <span
                                    className={cn(
                                        "shrink-0",
                                        item.kind === 'bar' ? "w-3 h-3 rounded-xs" : "w-3.5 h-0.5 rounded-full"
                                    )}
                                    style={{ backgroundColor: item.color }}
                                />
                                <span className="text-muted-foreground">{item.shortLabel}:</span>
                                <span className="font-mono font-bold text-foreground">
                                    {item.axis === 'money'
                                        ? formatCurrency(item.total)
                                        : `${item.total} ${item.unit ?? ''}`}
                                </span>
                            </div>
                        ))}
                    </div>
                    {hasMoneySeries && hasCountSeries && (
                        <span className="text-xs text-muted-foreground">
                            Kiri: Rupiah (Rp) &bull; Kanan: Jumlah Unit/Trx
                        </span>
                    )}
                </div>
            </CardContent>
        </Card>
    );
}
