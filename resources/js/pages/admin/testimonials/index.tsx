import { Head, router, usePage } from '@inertiajs/react';
import { CheckCircle2, XCircle, Trash2, Star, MoreHorizontal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import Heading from '@/components/ui/heading';
import AppLayout from '@/layouts/app-layout';

export default function TestimonialIndex({ testimonials }: { testimonials: any[] }) {
    const { flash } = usePage<any>().props;
    const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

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

    const updateStatus = (id: number, status: string) => {
        router.patch(`/testimonials/${id}/status`, { status }, {
            preserveScroll: true,
        });
    };

    const confirmDelete = () => {
        if (!deleteTarget) return;
        router.delete(`/testimonials/${deleteTarget.id}`, {
            preserveScroll: true,
            onFinish: () => setDeleteTarget(null),
        });
    };

    return (
        <>
            <Head title="Manajemen Testimoni" />

            <div className="flex flex-col space-y-6 p-4 md:p-6">
                <Heading
                    title="Manajemen Testimoni"
                    description="Pilih testimoni pelanggan yang ingin ditampilkan di halaman depan."
                />

                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {testimonials.map((testi: any) => (
                        <Card key={testi.id} className="flex flex-col">
                            <CardHeader className="pb-4">
                                <div className="flex items-center justify-between gap-2">
                                    <CardTitle className="text-base">{testi.name}</CardTitle>
                                    <Badge
                                        variant={
                                            testi.status === 'approved'
                                                ? 'default'
                                                : testi.status === 'rejected'
                                                  ? 'destructive'
                                                  : 'secondary'
                                        }
                                        className="capitalize shadow-none"
                                    >
                                        {testi.status === 'approved'
                                            ? 'Disetujui'
                                            : testi.status === 'rejected'
                                              ? 'Ditolak'
                                              : 'Menunggu'}
                                    </Badge>
                                </div>
                                <CardDescription>{testi.role || 'Pelanggan'}</CardDescription>
                            </CardHeader>
                            <CardContent className="flex-1 flex flex-col justify-between">
                                <div>
                                    <div className="flex gap-1 text-amber-400 mb-4">
                                        {[...Array(5)].map((_, i) => (
                                            <Star
                                                key={i}
                                                className={`h-4 w-4 ${i < testi.rating ? 'fill-current' : 'text-slate-300'}`}
                                            />
                                        ))}
                                    </div>
                                    <p className="text-sm text-muted-foreground mb-6 italic leading-relaxed">
                                        "{testi.text}"
                                    </p>
                                </div>

                                <div className="flex items-center justify-end gap-1.5 pt-4 border-t mt-auto">
                                    {testi.status !== 'approved' && (
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => updateStatus(testi.id, 'approved')}
                                            className="h-8 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                                        >
                                            <CheckCircle2 className="h-4 w-4 mr-1.5" /> Terima
                                        </Button>
                                    )}
                                    {testi.status !== 'rejected' && (
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => updateStatus(testi.id, 'rejected')}
                                            className="h-8 text-amber-600 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                                        >
                                            <XCircle className="h-4 w-4 mr-1.5" /> Tolak
                                        </Button>
                                    )}
                                    <DropdownMenu>
                                        <DropdownMenuTrigger asChild>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="h-8 w-8 text-slate-500"
                                            >
                                                <MoreHorizontal className="h-4 w-4" />
                                            </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end" className="w-44">
                                            <DropdownMenuItem
                                                onClick={() => setDeleteTarget(testi)}
                                                className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                                            >
                                                <Trash2 className="mr-2 h-4 w-4" />
                                                <span>Hapus Testimoni</span>
                                            </DropdownMenuItem>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </div>
                            </CardContent>
                        </Card>
                    ))}

                    {testimonials.length === 0 && (
                        <div className="col-span-full py-12 text-center text-muted-foreground border-2 border-dashed rounded-xl">
                            Belum ada ulasan dari pengunjung.
                        </div>
                    )}
                </div>
            </div>

            <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
                <AlertDialogContent className="rounded-xl border-border">
                    <AlertDialogHeader>
                        <AlertDialogTitle>Hapus Testimoni?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Testimoni dari <strong>{deleteTarget?.name}</strong> akan dihapus permanen dan tidak lagi tampil di halaman depan.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Batal</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={confirmDelete}
                            className="bg-destructive text-white hover:bg-destructive/90"
                        >
                            Ya, Hapus
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}

TestimonialIndex.layout = (page: React.ReactNode) => (
    <AppLayout breadcrumbs={[{ title: 'Testimoni', href: '/testimonials' }]}>
        {page}
    </AppLayout>
);
