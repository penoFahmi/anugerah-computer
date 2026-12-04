import { Head, router, usePage } from '@inertiajs/react';
import { useEcho } from '@laravel/echo-react';
import { FilterX, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { KanbanBoard } from '@/components/services/kanban-board';
import { Button } from '@/components/ui/button';
import Heading from '@/components/ui/heading';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import AppLayout from '@/layouts/app-layout';
import type { GlobalPageProps } from '@/types/global';
import type { ServiceListItem, TechnicianOption } from '@/types/service';

interface KanbanPageProps extends GlobalPageProps {
    services: ServiceListItem[];
    technicians?: TechnicianOption[];
    available_spare_parts?: any[];
}

export default function KanbanPage({
    services,
    technicians = [],
    available_spare_parts,
}: KanbanPageProps) {
    const { flash } = usePage<any>().props;
    const [searchQuery, setSearchQuery] = useState('');
    const [techFilter, setTechFilter] = useState('all');

    useEcho('admin.notifications', '.service.crud', (e: any) => {
        if (e.action === 'updated' && e.serviceOrder) {
            const status = e.serviceOrder.status;
            const nota = e.serviceOrder.order_number;

            if (status === 'approved') {
                toast.success(
                    `🎉 Pelanggan (Nota: ${nota}) baru saja MENYETUJUI biaya servis!`,
                    { duration: 6000 },
                );
            } else if (status === 'cancelled') {
                toast.error(`❌ Pelanggan (Nota: ${nota}) MEMBATALKAN servis.`, {
                    duration: 6000,
                });
            }
        }

        router.reload({
            preserveScroll: true,
            preserveState: true,
        });
    });

    useEffect(() => {
        if (flash?.toast) {
            const { type, message } = flash.toast;
            if (type && type in toast && typeof (toast as any)[type] === 'function') {
                (toast as any)[type](message);
            } else {
                toast(message);
            }
        }
    }, [flash]);

    const filteredServices = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return services.filter((item) => {
            if (techFilter === 'unassigned' && item.technician_id) return false;
            if (
                techFilter !== 'all' &&
                techFilter !== 'unassigned' &&
                String(item.technician_id ?? '') !== techFilter
            ) {
                return false;
            }
            if (!q) return true;
            return (
                item.order_number.toLowerCase().includes(q) ||
                item.customer_name.toLowerCase().includes(q) ||
                item.device_name.toLowerCase().includes(q) ||
                item.complaint.toLowerCase().includes(q) ||
                (item.customer_phone ?? '').toLowerCase().includes(q)
            );
        });
    }, [services, searchQuery, techFilter]);

    const isFiltered = Boolean(searchQuery.trim() || techFilter !== 'all');

    return (
        <>
            <Head title="Kanban Operasional Teknisi" />

            <div className="flex h-[calc(100vh-6.5rem)] min-h-[500px] flex-col gap-4 overflow-hidden px-4 pt-4 pb-0 md:px-6 md:pt-6">
                <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
                    <Heading
                        title="Kanban Operasional"
                        description="Pindahkan kartu antar kolom untuk memperbarui status pengerjaan teknisi."
                    />

                    {/* Pencarian Cepat & Filter Teknisi */}
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative w-full sm:w-64">
                            <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Cari nota, pelanggan, laptop..."
                                className="h-9 bg-background pl-9"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>

                        {technicians.length > 0 && (
                            <Select value={techFilter} onValueChange={setTechFilter}>
                                <SelectTrigger className="h-9 w-full bg-background sm:w-[175px]">
                                    <SelectValue placeholder="Semua Teknisi" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">Semua Teknisi</SelectItem>
                                    <SelectItem value="unassigned">Belum Ada Teknisi</SelectItem>
                                    {technicians.map((tech) => (
                                        <SelectItem key={tech.id} value={String(tech.id)}>
                                            {tech.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        )}

                        {isFiltered && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                    setSearchQuery('');
                                    setTechFilter('all');
                                }}
                                className="h-9 text-muted-foreground hover:text-foreground"
                            >
                                <FilterX className="mr-1.5 h-4 w-4" />
                                Reset
                            </Button>
                        )}
                    </div>
                </div>

                {/* Papan Kanban */}
                <KanbanBoard
                    services={filteredServices}
                    available_spare_parts={available_spare_parts}
                />
            </div>
        </>
    );
}

KanbanPage.layout = (page: React.ReactNode) => (
    <AppLayout
        breadcrumbs={[
            { title: 'Layanan Servis', href: '/services' },
            { title: 'Kanban Board', href: '/kanban' },
        ]}
    >
        {page}
    </AppLayout>
);
