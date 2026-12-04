import { Head, router } from '@inertiajs/react';
import {
    BrainCircuit,
    Download,
    FilterX,
    MessageSquare,
    Search,
    ShieldCheck,
    Zap,
} from 'lucide-react';
import { useState } from 'react';
import {
    Cell,
    Legend,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip as RechartsTooltip,
} from 'recharts';
import { useDebouncedCallback } from 'use-debounce';

import { LogTable } from '@/components/settings/logs-table';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import Heading from '@/components/ui/heading';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import type { LogsPageProps } from '@/types/settings';

const COLORS = ['#0ea5e9', '#10b981', '#f59e0b', '#f43f5e', '#8b5cf6', '#6366f1'];

export default function LogList({
    logs,
    filters,
    intentStats = [],
    sourceStats = [],
    academicMetrics,
}: LogsPageProps) {
    const [filterState, setFilterState] = useState({
        search: filters.search ?? '',
        intent: filters.intent ?? 'all',
        status: filters.status ?? 'all',
        direction: filters.direction ?? 'all',
        resolver: filters.resolver ?? 'all',
        date_from: filters.date_from ?? '',
        date_to: filters.date_to ?? '',
    });

    const intentLabelMap: Record<string, string> = {
        setuju: 'Setuju',
        batal: 'Batal',
        tanya_status: 'Tanya Status',
        lainnya: 'Lainnya',
    };

    const sourceLabelMap: Record<string, string> = {
        nlp_model: 'NLP Klasifikasi',
        llm_model: 'LLM Generatif',
        human: 'Manusia Admin',
        system: 'System',
        pending: 'Menunggu Antrean',
    };

    const mappedIntentStats = intentStats.map((item) => ({
        ...item,
        originalName: item.name,
        name: intentLabelMap[item.name] || item.name.replace(/_/g, ' '),
    }));

    const mappedSourceStats = sourceStats.map((item) => ({
        ...item,
        originalName: item.name,
        name: sourceLabelMap[item.name] || item.name.replace(/_/g, ' '),
    }));

    const buildQuery = (next: typeof filterState, includePerPage = true) => {
        const query: Record<string, string> = {};
        if (next.search) query.search = next.search;
        if (next.intent !== 'all') query.intent = next.intent;
        if (next.status !== 'all') query.status = next.status;
        if (next.direction !== 'all') query.direction = next.direction;
        if (next.resolver !== 'all') query.resolver = next.resolver;
        if (next.date_from) query.date_from = next.date_from;
        if (next.date_to) query.date_to = next.date_to;
        if (includePerPage && typeof window !== 'undefined') {
            const perPage = new URLSearchParams(window.location.search).get('per_page');
            if (perPage && perPage !== '10') query.per_page = perPage;
        }
        return query;
    };

    const applyFilters = (next: typeof filterState) => {
        router.get('/logs', buildQuery(next), {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const handleSearchDebounce = useDebouncedCallback((value: string) => {
        applyFilters({ ...filterState, search: value });
    }, 350);

    const handleFilterChange = (key: keyof typeof filterState, value: string) => {
        const next = { ...filterState, [key]: value };
        setFilterState(next);
        applyFilters(next);
    };

    const resetFilters = () => {
        const clean = {
            search: '',
            intent: 'all',
            status: 'all',
            direction: 'all',
            resolver: 'all',
            date_from: '',
            date_to: '',
        };
        setFilterState(clean);
        router.get('/logs', {}, { preserveState: true, replace: true });
    };

    const handleExportCsv = () => {
        const params = new URLSearchParams(buildQuery(filterState, false)).toString();
        window.location.href = params ? `/logs/export?${params}` : '/logs/export';
    };

    const isFiltered = Boolean(
        filterState.search ||
            filterState.intent !== 'all' ||
            filterState.status !== 'all' ||
            filterState.direction !== 'all' ||
            filterState.resolver !== 'all' ||
            filterState.date_from ||
            filterState.date_to,
    );

    return (
        <>
            <Head title="Log Sistem & Analitik AI" />
            <div className="flex flex-col gap-6 p-4 md:p-6">
                {/* Header & Export */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <Heading
                        title="Log Sistem & Analitik AI"
                        description="Pantau interaksi Hybrid AI (FastText SVM + Groq LLM), percakapan WhatsApp, dan metrik evaluasi."
                    />
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleExportCsv}
                    >
                        <Download className="mr-2 h-4 w-4" />
                        Export Excel (CSV)
                    </Button>
                </div>

                {/* 4 Academic & System Metrics KPI Cards */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                Akurasi NLP (SVM)
                            </CardTitle>
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600 dark:bg-indigo-950/50 dark:text-indigo-400">
                                <BrainCircuit className="h-4 w-4" />
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="font-mono text-2xl font-bold">
                                {academicMetrics.avgConfidence}%
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Rata-rata Confidence Score NLP
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                Otonomi Sistem
                            </CardTitle>
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
                                <ShieldCheck className="h-4 w-4" />
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                                {academicMetrics.autonomyRate}%
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Pesan selesai tanpa Human Handoff
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                Efisiensi Token LLM
                            </CardTitle>
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
                                <Zap className="h-4 w-4" />
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="font-mono text-2xl font-bold text-amber-600 dark:text-amber-400">
                                ~{academicMetrics.savedTokens.toLocaleString('id-ID')}
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Est. token API dihemat oleh NLP
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                Pesan Masuk (Inbound)
                            </CardTitle>
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
                                <MessageSquare className="h-4 w-4" />
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="font-mono text-2xl font-bold">
                                {academicMetrics.totalInbound.toLocaleString('id-ID')}
                            </div>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Total pesan pelanggan dievaluasi
                            </p>
                        </CardContent>
                    </Card>
                </div>

                {/* 2 Pie Charts */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Distribusi Niat (Intent)</CardTitle>
                            <CardDescription>
                                Klik irisan grafik untuk langsung memfilter tabel berdasarkan intent.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="h-[280px]">
                            {intentStats.length > 0 ? (
                                <ResponsiveContainer width="100%" height={260}>
                                    <PieChart>
                                        <Pie
                                            data={mappedIntentStats}
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={55}
                                            outerRadius={80}
                                            paddingAngle={4}
                                            dataKey="value"
                                            nameKey="name"
                                            label
                                            onClick={(data) => {
                                                if (data?.originalName) {
                                                    handleFilterChange('intent', data.originalName);
                                                }
                                            }}
                                            className="cursor-pointer"
                                        >
                                            {mappedIntentStats.map((_, index) => (
                                                <Cell
                                                    key={`cell-intent-${index}`}
                                                    fill={COLORS[index % COLORS.length]}
                                                    className="transition-opacity hover:opacity-80"
                                                />
                                            ))}
                                        </Pie>
                                        <RechartsTooltip />
                                        <Legend
                                            wrapperStyle={{ cursor: 'pointer', fontSize: '12px' }}
                                            onClick={(data: any) => {
                                                if (data?.payload?.originalName) {
                                                    handleFilterChange(
                                                        'intent',
                                                        data.payload.originalName,
                                                    );
                                                }
                                            }}
                                        />
                                    </PieChart>
                                </ResponsiveContainer>
                            ) : (
                                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                                    Belum ada data klasifikasi intent.
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Resolusi Beban Kerja</CardTitle>
                            <CardDescription>
                                Proporsi pesan masuk yang ditangani NLP, LLM, Sistem, atau Admin.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="h-[280px]">
                            {sourceStats.length > 0 ? (
                                <ResponsiveContainer width="100%" height={260}>
                                    <PieChart>
                                        <Pie
                                            data={mappedSourceStats}
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={55}
                                            outerRadius={80}
                                            paddingAngle={4}
                                            dataKey="value"
                                            nameKey="name"
                                            label
                                            onClick={(data) => {
                                                if (data?.originalName) {
                                                    handleFilterChange('resolver', data.originalName);
                                                }
                                            }}
                                            className="cursor-pointer"
                                        >
                                            {mappedSourceStats.map((entry, index) => {
                                                const sourceColors: Record<string, string> = {
                                                    'NLP Klasifikasi': '#6366f1',
                                                    'LLM Generatif': '#0ea5e9',
                                                    'Manusia Admin': '#f59e0b',
                                                    System: '#64748b',
                                                    'Menunggu Antrean': '#94a3b8',
                                                };
                                                return (
                                                    <Cell
                                                        key={`cell-source-${index}`}
                                                        fill={
                                                            sourceColors[entry.name] ||
                                                            COLORS[index % COLORS.length]
                                                        }
                                                        className="transition-opacity hover:opacity-80"
                                                    />
                                                );
                                            })}
                                        </Pie>
                                        <RechartsTooltip />
                                        <Legend
                                            wrapperStyle={{ cursor: 'pointer', fontSize: '12px' }}
                                            onClick={(data: any) => {
                                                if (data?.payload?.originalName) {
                                                    handleFilterChange(
                                                        'resolver',
                                                        data.payload.originalName,
                                                    );
                                                }
                                            }}
                                        />
                                    </PieChart>
                                </ResponsiveContainer>
                            ) : (
                                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                                    Belum ada data resolusi beban kerja.
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>

                {/* Filter Bar */}
                <div className="flex flex-col gap-3 rounded-xl border bg-card p-3.5 shadow-xs">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
                            <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Cari pesan, pengirim, no. HP (08/62)..."
                                className="bg-background pl-9"
                                value={filterState.search}
                                onChange={(e) => {
                                    setFilterState((prev) => ({ ...prev, search: e.target.value }));
                                    handleSearchDebounce(e.target.value);
                                }}
                            />
                        </div>

                        <Select
                            value={filterState.direction}
                            onValueChange={(val) => handleFilterChange('direction', val)}
                        >
                            <SelectTrigger className="w-full bg-background sm:w-[155px]">
                                <SelectValue placeholder="Arah Pesan" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Semua Arah</SelectItem>
                                <SelectItem value="inbound">Masuk (Pelanggan)</SelectItem>
                                <SelectItem value="outbound">Keluar (Sistem/Bot)</SelectItem>
                            </SelectContent>
                        </Select>

                        <Select
                            value={filterState.resolver}
                            onValueChange={(val) => handleFilterChange('resolver', val)}
                        >
                            <SelectTrigger className="w-full bg-background sm:w-[165px]">
                                <SelectValue placeholder="Ditangani Oleh" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Semua Penangan</SelectItem>
                                <SelectItem value="nlp_model">NLP Klasifikasi</SelectItem>
                                <SelectItem value="llm_model">LLM Generatif</SelectItem>
                                <SelectItem value="human">Manusia Admin</SelectItem>
                                <SelectItem value="system">System</SelectItem>
                                <SelectItem value="pending">Menunggu Antrean</SelectItem>
                            </SelectContent>
                        </Select>

                        <Select
                            value={filterState.intent}
                            onValueChange={(val) => handleFilterChange('intent', val)}
                        >
                            <SelectTrigger className="w-full bg-background sm:w-[150px]">
                                <SelectValue placeholder="Semua Intent" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Semua Intent</SelectItem>
                                <SelectItem value="tanya_status">Tanya Status</SelectItem>
                                <SelectItem value="setuju">Setuju Servis</SelectItem>
                                <SelectItem value="batal">Batal Servis</SelectItem>
                                <SelectItem value="lainnya">Lainnya</SelectItem>
                            </SelectContent>
                        </Select>

                        <Select
                            value={filterState.status}
                            onValueChange={(val) => handleFilterChange('status', val)}
                        >
                            <SelectTrigger className="w-full bg-background sm:w-[185px]">
                                <SelectValue placeholder="Semua Siklus FSM" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Semua Siklus FSM</SelectItem>
                                <SelectItem value="analyzing">Menganalisa</SelectItem>
                                <SelectItem value="processed">Diproses (OK)</SelectItem>
                                <SelectItem value="handoff_triggered">Handoff (Butuh Admin)</SelectItem>
                                <SelectItem value="muted_waiting_for_admin">Mute (Tunggu Admin)</SelectItem>
                                <SelectItem value="muted_due_to_admin_activity">Mute (Admin Aktif)</SelectItem>
                                <SelectItem value="manual_reply">Balasan Admin</SelectItem>
                                <SelectItem value="notification">Notifikasi Sistem</SelectItem>
                                <SelectItem value="test_message">Tes Gateway</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 border-t pt-2.5">
                        <span className="text-xs font-medium text-muted-foreground">
                            Rentang Tanggal:
                        </span>
                        <Input
                            type="date"
                            value={filterState.date_from}
                            onChange={(e) => handleFilterChange('date_from', e.target.value)}
                            className="h-8 w-[150px] bg-background text-xs"
                        />
                        <span className="text-xs text-muted-foreground">s/d</span>
                        <Input
                            type="date"
                            value={filterState.date_to}
                            onChange={(e) => handleFilterChange('date_to', e.target.value)}
                            className="h-8 w-[150px] bg-background text-xs"
                        />

                        {isFiltered && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={resetFilters}
                                className="ml-auto h-8 text-xs text-muted-foreground hover:text-foreground"
                            >
                                <FilterX className="mr-1.5 h-3.5 w-3.5" />
                                Reset Filter
                            </Button>
                        )}
                    </div>
                </div>

                {/* Log Table */}
                <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
                    <LogTable logs={logs} />
                </div>
            </div>
        </>
    );
}

LogList.layout = (page: React.ReactNode) => (
    <AppLayout breadcrumbs={[{ title: 'Log Sistem', href: '/logs' }]}>
        {page}
    </AppLayout>
);
