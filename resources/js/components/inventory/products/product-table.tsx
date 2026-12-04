import { usePage } from '@inertiajs/react';
import {
    ChevronLeft,
    ChevronRight,
    ExternalLink,
    Eye,
    Image as ImageIcon,
    Pencil,
    ShieldCheck,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import Pagination from '@/components/ui/pagination';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import type { PaginatedData } from '@/types/global';
import type { Product } from '@/types/product';
import { ProductAlert } from './product-alert';
import { ProductForm } from './product-form';

export function ProductTable({ products }: { products: PaginatedData<Product> }) {
    const { auth } = usePage<any>().props;
    const roles: string[] = auth?.user?.roles ?? [];
    const isAdmin = roles.includes('administrator');
    const canManage = isAdmin || roles.includes('pegawai');

    const [previewProduct, setPreviewProduct] = useState<Product | null>(null);
    const [previewImageIdx, setPreviewImageIdx] = useState(0);
    const [editProduct, setEditProduct] = useState<Product | null>(null);

    const openPreview = (p: Product) => {
        setPreviewImageIdx(0);
        setPreviewProduct(p);
    };

    const getProductGallery = (p: Product) => {
        if (p.images && p.images.length > 0) {
            return p.images;
        }
        if (p.image_path) {
            return [
                {
                    id: 0,
                    image_path: p.image_path,
                    url: `/storage/${p.image_path}`,
                    caption: 'Tampak Depan',
                    sort_order: 0,
                    is_primary: true,
                },
            ];
        }
        return [];
    };
    const [alertConfig, setAlertConfig] = useState<{
        open: boolean;
        type: 'delete' | null;
        product: Product | null;
    }>({ open: false, type: null, product: null });

    const triggerAlert = (type: typeof alertConfig.type, product: Product) => {
        setAlertConfig({ open: true, type, product });
    };

    const formatRupiah = (angka: string | number | null) =>
        new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0,
        }).format(Number(angka ?? 0));

    const getStatusBadge = (status: Product['status']) => {
        if (status === 'ready') {
            return (
                <Badge
                    variant="outline"
                    className="border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                >
                    Tersedia
                </Badge>
            );
        }
        if (status === 'booked') {
            return (
                <Badge
                    variant="outline"
                    className="border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                >
                    Di-Booking
                </Badge>
            );
        }
        return (
            <Badge variant="secondary" className="text-muted-foreground">
                Terjual
            </Badge>
        );
    };

    const colSpan = 5 + (isAdmin ? 1 : 0);

    return (
        <TooltipProvider>
            <Table>
                <TableHeader className="bg-muted/50">
                    <TableRow>
                        <TableHead className="w-[80px] text-center">Foto</TableHead>
                        <TableHead>Produk &amp; Spesifikasi</TableHead>
                        {isAdmin && <TableHead>HPP (Modal)</TableHead>}
                        <TableHead>Harga Jual</TableHead>
                        <TableHead className="text-center">Status</TableHead>
                        <TableHead className="w-[120px] text-right">Aksi</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {products.data.length === 0 ? (
                        <TableRow>
                            <TableCell colSpan={colSpan} className="py-12 text-center text-sm text-muted-foreground">
                                Tidak ada produk yang cocok dengan filter.
                            </TableCell>
                        </TableRow>
                    ) : (
                        products.data.map((p) => {
                            const margin =
                                p.purchase_price !== null
                                    ? Number(p.selling_price) - Number(p.purchase_price)
                                    : null;
                            const specs = [p.brand, p.processor, p.ram, p.storage, p.vga]
                                .filter(Boolean)
                                .join(' • ');

                            return (
                                <TableRow key={p.id}>
                                    <TableCell>
                                        <button
                                            type="button"
                                            onClick={() => openPreview(p)}
                                            className="relative flex aspect-[4/3] w-16 items-center justify-center overflow-hidden rounded-md border bg-muted transition-opacity hover:opacity-80"
                                        >
                                            {p.image_path ? (
                                                <img
                                                    src={`/storage/${p.image_path}`}
                                                    alt={p.name}
                                                    className="h-full w-full object-cover"
                                                />
                                            ) : (
                                                <ImageIcon className="h-5 w-5 text-muted-foreground/50" />
                                            )}
                                            {(p.images?.length ?? 0) > 1 && (
                                                <span className="absolute right-0.5 bottom-0.5 rounded bg-black/75 px-1 font-mono text-xs leading-4 text-white">
                                                    {p.images?.length}
                                                </span>
                                            )}
                                        </button>
                                    </TableCell>
                                    <TableCell className="max-w-[300px]">
                                        <button
                                            type="button"
                                            onClick={() => openPreview(p)}
                                            className="text-left text-sm font-semibold text-foreground hover:text-primary hover:underline"
                                        >
                                            {p.name}
                                        </button>
                                        <div className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                                            {specs || 'Spesifikasi belum dilengkapi'}
                                        </div>
                                        {p.warranty_days > 0 && (
                                            <div className="mt-1 inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                                                <ShieldCheck className="h-3 w-3" />
                                                Garansi {p.warranty_days} hari
                                            </div>
                                        )}
                                    </TableCell>
                                    {isAdmin && (
                                        <TableCell>
                                            <div className="font-mono text-sm text-foreground">
                                                {formatRupiah(p.purchase_price)}
                                            </div>
                                            {margin !== null && (
                                                <div
                                                    className={`mt-0.5 font-mono text-xs ${
                                                        margin >= 0
                                                            ? 'text-emerald-600 dark:text-emerald-400'
                                                            : 'text-rose-600'
                                                    }`}
                                                >
                                                    Margin: {margin >= 0 ? '+' : ''}
                                                    {formatRupiah(margin)}
                                                </div>
                                            )}
                                        </TableCell>
                                    )}
                                    <TableCell>
                                        <div className="font-mono text-sm font-bold text-blue-600 dark:text-blue-400">
                                            {formatRupiah(p.selling_price)}
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-center">{getStatusBadge(p.status)}</TableCell>
                                    <TableCell className="text-right">
                                        <div className="flex items-center justify-end gap-1">
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <Button
                                                        type="button"
                                                        size="icon"
                                                        variant="ghost"
                                                        className="h-8 w-8 text-muted-foreground hover:text-foreground"
                                                        onClick={() => openPreview(p)}
                                                    >
                                                        <Eye className="h-4 w-4" />
                                                    </Button>
                                                </TooltipTrigger>
                                                <TooltipContent className="text-xs">
                                                    Lihat Detail Unit
                                                </TooltipContent>
                                            </Tooltip>

                                            {canManage && (
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <Button
                                                            type="button"
                                                            size="icon"
                                                            variant="ghost"
                                                            className="h-8 w-8 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                                                            onClick={() => setEditProduct(p)}
                                                        >
                                                            <Pencil className="h-4 w-4" />
                                                        </Button>
                                                    </TooltipTrigger>
                                                    <TooltipContent className="text-xs">
                                                        Edit Produk
                                                    </TooltipContent>
                                                </Tooltip>
                                            )}

                                            {isAdmin && (
                                                <Tooltip>
                                                    <TooltipTrigger asChild>
                                                        <Button
                                                            type="button"
                                                            size="icon"
                                                            variant="ghost"
                                                            className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                                            onClick={() => triggerAlert('delete', p)}
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                        </Button>
                                                    </TooltipTrigger>
                                                    <TooltipContent className="text-xs">
                                                        Hapus Produk
                                                    </TooltipContent>
                                                </Tooltip>
                                            )}
                                        </div>
                                    </TableCell>
                                </TableRow>
                            );
                        })
                    )}
                </TableBody>
            </Table>

            <Pagination
                links={products.links}
                from={products.from}
                to={products.to}
                total={products.total}
            />

            {/* Modal Preview Unit */}
            <Dialog
                open={Boolean(previewProduct)}
                onOpenChange={(val) => !val && setPreviewProduct(null)}
            >
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[600px]">
                    {previewProduct && (() => {
                        const gallery = getProductGallery(previewProduct);
                        const activeImg = gallery[previewImageIdx] ?? gallery[0] ?? null;

                        return (
                            <>
                                <DialogHeader>
                                    <div className="flex items-center justify-between gap-2 pr-6">
                                        <DialogTitle className="text-base">{previewProduct.name}</DialogTitle>
                                        {getStatusBadge(previewProduct.status)}
                                    </div>
                                    <DialogDescription className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                        <span>
                                            {previewProduct.brand || 'Unit Laptop'} • Garansi{' '}
                                            {previewProduct.warranty_days} hari
                                        </span>
                                        <a
                                            href={`/katalog/${previewProduct.slug}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                                        >
                                            Lihat di Katalog Publik
                                            <ExternalLink className="h-3 w-3" />
                                        </a>
                                    </DialogDescription>
                                </DialogHeader>

                                <div className="space-y-4">
                                    {activeImg ? (
                                        <div className="space-y-2">
                                            <div className="relative aspect-[4/3] overflow-hidden rounded-lg border bg-muted">
                                                <img
                                                    src={activeImg.url}
                                                    alt={activeImg.caption || previewProduct.name}
                                                    className="h-full w-full object-cover"
                                                />
                                                {gallery.length > 1 && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setPreviewImageIdx((prev) =>
                                                                    prev === 0 ? gallery.length - 1 : prev - 1,
                                                                )
                                                            }
                                                            className="absolute top-1/2 left-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                                                            aria-label="Foto sebelumnya"
                                                        >
                                                            <ChevronLeft className="h-4 w-4" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setPreviewImageIdx((prev) =>
                                                                    prev === gallery.length - 1 ? 0 : prev + 1,
                                                                )
                                                            }
                                                            className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                                                            aria-label="Foto berikutnya"
                                                        >
                                                            <ChevronRight className="h-4 w-4" />
                                                        </button>
                                                    </>
                                                )}
                                                <div className="absolute right-2 bottom-2 left-2 flex items-center justify-between gap-2">
                                                    {activeImg.caption ? (
                                                        <span className="rounded bg-black/65 px-2 py-0.5 text-xs text-white">
                                                            {activeImg.caption}
                                                        </span>
                                                    ) : (
                                                        <span />
                                                    )}
                                                    <span className="rounded bg-black/65 px-2 py-0.5 font-mono text-xs text-white">
                                                        {previewImageIdx + 1} / {gallery.length}
                                                    </span>
                                                </div>
                                            </div>

                                            {gallery.length > 1 && (
                                                <div className="flex gap-2 overflow-x-auto pb-1">
                                                    {gallery.map((img, i) => (
                                                        <button
                                                            key={`${img.id}-${i}`}
                                                            type="button"
                                                            onClick={() => setPreviewImageIdx(i)}
                                                            className={`aspect-[4/3] w-16 shrink-0 overflow-hidden rounded-md border transition-all ${
                                                                i === previewImageIdx
                                                                    ? 'ring-2 ring-primary'
                                                                    : 'opacity-65 hover:opacity-100'
                                                            }`}
                                                        >
                                                            <img
                                                                src={img.url}
                                                                alt={img.caption || `Angle ${i + 1}`}
                                                                className="h-full w-full object-cover"
                                                            />
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="flex h-36 items-center justify-center rounded-lg border bg-muted/40 text-xs text-muted-foreground">
                                            <ImageIcon className="mr-2 h-5 w-5 opacity-50" />
                                            Belum ada foto unit
                                        </div>
                                    )}

                                    <div className="grid grid-cols-2 gap-3 text-xs">
                                        <div className="rounded-lg border p-2.5">
                                            <div className="text-muted-foreground">Prosesor</div>
                                            <div className="mt-0.5 font-medium text-foreground">
                                                {previewProduct.processor || '-'}
                                            </div>
                                        </div>
                                        <div className="rounded-lg border p-2.5">
                                            <div className="text-muted-foreground">RAM</div>
                                            <div className="mt-0.5 font-medium text-foreground">
                                                {previewProduct.ram || '-'}
                                            </div>
                                        </div>
                                        <div className="rounded-lg border p-2.5">
                                            <div className="text-muted-foreground">Storage</div>
                                            <div className="mt-0.5 font-medium text-foreground">
                                                {previewProduct.storage || '-'}
                                            </div>
                                        </div>
                                        <div className="rounded-lg border p-2.5">
                                            <div className="text-muted-foreground">VGA / Grafis</div>
                                            <div className="mt-0.5 font-medium text-foreground">
                                                {previewProduct.vga || '-'}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between rounded-lg border bg-muted/40 p-3">
                                        <div>
                                            <div className="text-xs text-muted-foreground">Harga Jual</div>
                                            <div className="font-mono text-lg font-bold text-blue-600 dark:text-blue-400">
                                                {formatRupiah(previewProduct.selling_price)}
                                            </div>
                                        </div>
                                        {isAdmin && previewProduct.purchase_price !== null && (
                                            <div className="text-right">
                                                <div className="text-xs text-muted-foreground">
                                                    HPP / Est. Margin
                                                </div>
                                                <div className="font-mono text-sm font-medium text-foreground">
                                                    {formatRupiah(previewProduct.purchase_price)} (
                                                    <span className="text-emerald-600 dark:text-emerald-400">
                                                        +
                                                        {formatRupiah(
                                                            Number(previewProduct.selling_price) -
                                                                Number(previewProduct.purchase_price),
                                                        )}
                                                    </span>
                                                    )
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {previewProduct.condition_notes && (
                                        <div className="rounded-lg border p-3 text-xs">
                                            <div className="mb-1 font-semibold text-foreground">
                                                Catatan Kondisi / Kelengkapan
                                            </div>
                                            <p className="leading-relaxed whitespace-pre-wrap text-muted-foreground">
                                                {previewProduct.condition_notes}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </>
                        );
                    })()}
                </DialogContent>
            </Dialog>

            {/* Modal Edit */}
            <Dialog open={Boolean(editProduct)} onOpenChange={(val) => !val && setEditProduct(null)}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-[780px]">
                    <DialogHeader>
                        <DialogTitle>Edit Data Laptop Bekas</DialogTitle>
                    </DialogHeader>
                    {editProduct && (
                        <ProductForm product={editProduct} onSuccess={() => setEditProduct(null)} />
                    )}
                </DialogContent>
            </Dialog>

            <ProductAlert
                open={alertConfig.open}
                onOpenChange={(val) => setAlertConfig((prev) => ({ ...prev, open: val }))}
                type={alertConfig.type}
                product={alertConfig.product}
            />
        </TooltipProvider>
    );
}
