import { router, usePage } from '@inertiajs/react';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import type { FormEventHandler } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import InputError from '@/components/ui/input-error';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { Product } from '@/types/product';
import {
    ProductGalleryManager,
    type GalleryDraftItem,
} from './product-gallery-manager';

interface Props {
    product?: Product | null;
    onSuccess?: () => void;
}

function buildInitialGallery(product?: Product | null): GalleryDraftItem[] {
    if (!product) return [];

    if (product.images && product.images.length > 0) {
        return product.images.map((img, idx) => ({
            key: `existing-${img.id}-${idx}`,
            existingId: img.id,
            sourceUrl: img.url,
            previewUrl: img.url,
            caption: img.caption ?? '',
            is_primary: img.is_primary,
        }));
    }

    if (product.image_path) {
        const url = `/storage/${product.image_path}`;
        return [
            {
                key: `legacy-${product.id}`,
                existingId: 0,
                sourceUrl: url,
                previewUrl: url,
                caption: 'Tampak Depan',
                is_primary: true,
            },
        ];
    }

    return [];
}

export function ProductForm({ product, onSuccess }: Props) {
    const isEdit = !!product;
    const { auth } = usePage<any>().props;
    const isAdmin = Boolean(auth?.user?.roles?.includes('administrator'));
    const showHppInput = isAdmin || !isEdit;

    const [formValues, setFormValues] = useState({
        name: product?.name ?? '',
        brand: product?.brand ?? '',
        processor: product?.processor ?? '',
        ram: product?.ram ?? '',
        storage: product?.storage ?? '',
        vga: product?.vga ?? '',
        condition_notes: product?.condition_notes ?? '',
        purchase_price: product?.purchase_price ? Number(product.purchase_price).toString() : '',
        selling_price: product?.selling_price ? Number(product.selling_price).toString() : '',
        warranty_days: product?.warranty_days?.toString() ?? '30',
        status: product?.status ?? 'ready',
    });

    const [gallery, setGallery] = useState<GalleryDraftItem[]>(() => buildInitialGallery(product));
    const [processing, setProcessing] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const setField = <K extends keyof typeof formValues>(key: K, value: (typeof formValues)[K]) => {
        setFormValues((prev) => ({ ...prev, [key]: value }));
    };

    const formatNumberWithDots = (val: string) =>
        val.replace(/\D/g, '')
            ? new Intl.NumberFormat('id-ID').format(Number(val.replace(/\D/g, '')))
            : '';

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        setErrors({});
        setProcessing(true);

        const fd = new FormData();
        if (isEdit) {
            fd.append('_method', 'put');
        }

        fd.append('name', formValues.name);
        fd.append('brand', formValues.brand);
        fd.append('processor', formValues.processor);
        fd.append('ram', formValues.ram);
        fd.append('storage', formValues.storage);
        fd.append('vga', formValues.vga);
        fd.append('condition_notes', formValues.condition_notes);
        if (showHppInput) {
            fd.append('purchase_price', formValues.purchase_price);
        }
        fd.append('selling_price', formValues.selling_price);
        fd.append('warranty_days', formValues.warranty_days);
        fd.append('status', formValues.status);
        fd.append('sync_gallery', '1');

        let existingIdx = 0;
        let newIdx = 0;

        gallery.forEach((item, globalOrder) => {
            if (item.existingId !== undefined && !item.file) {
                fd.append(`existing_images[${existingIdx}][id]`, String(item.existingId));
                fd.append(`existing_images[${existingIdx}][caption]`, item.caption);
                fd.append(`existing_images[${existingIdx}][sort_order]`, String(globalOrder));
                fd.append(`existing_images[${existingIdx}][is_primary]`, item.is_primary ? '1' : '0');
                existingIdx++;
            } else if (item.file) {
                fd.append(`new_images[${newIdx}]`, item.file);
                fd.append(`new_images_meta[${newIdx}][caption]`, item.caption);
                fd.append(`new_images_meta[${newIdx}][sort_order]`, String(globalOrder));
                fd.append(`new_images_meta[${newIdx}][is_primary]`, item.is_primary ? '1' : '0');
                newIdx++;
            }
        });

        const url = isEdit ? `/inventory/products/${product.id}` : '/inventory/products';

        router.post(url, fd, {
            preserveScroll: true,
            onError: (serverErrors) => {
                setErrors(serverErrors as Record<string, string>);
            },
            onSuccess: () => {
                onSuccess?.();
            },
            onFinish: () => {
                setProcessing(false);
            },
        });
    };

    const galleryError =
        errors.new_images ||
        errors['new_images.0'] ||
        errors.existing_images ||
        errors.image;

    return (
        <form onSubmit={submit} className="space-y-5 py-2">
            {/* Galeri Multi-Foto & Cropper */}
            <ProductGalleryManager items={gallery} onChange={setGallery} error={galleryError} />

            {/* Data Spesifikasi */}
            <div className="space-y-4 border-t pt-4">
                <div className="grid gap-2">
                    <Label>
                        Nama Produk / Seri Laptop <span className="text-destructive">*</span>
                    </Label>
                    <Input
                        value={formValues.name}
                        onChange={(e) => setField('name', e.target.value)}
                        placeholder="Cth: Asus ROG Strix G513"
                        required
                    />
                    <InputError message={errors.name} />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="grid gap-2">
                        <Label>Merek (Brand)</Label>
                        <Input
                            value={formValues.brand}
                            onChange={(e) => setField('brand', e.target.value)}
                            placeholder="Cth: Asus"
                        />
                    </div>
                    <div className="grid gap-2">
                        <Label>Prosesor</Label>
                        <Input
                            value={formValues.processor}
                            onChange={(e) => setField('processor', e.target.value)}
                            placeholder="Cth: AMD Ryzen 7"
                        />
                    </div>
                    <div className="grid gap-2">
                        <Label>Kapasitas RAM</Label>
                        <Input
                            value={formValues.ram}
                            onChange={(e) => setField('ram', e.target.value)}
                            placeholder="Cth: 16GB DDR4"
                        />
                    </div>
                    <div className="grid gap-2">
                        <Label>Penyimpanan (Storage)</Label>
                        <Input
                            value={formValues.storage}
                            onChange={(e) => setField('storage', e.target.value)}
                            placeholder="Cth: 512GB SSD NVMe"
                        />
                    </div>
                </div>

                <div className="grid gap-2">
                    <Label>VGA / Kartu Grafis (Opsional)</Label>
                    <Input
                        value={formValues.vga}
                        onChange={(e) => setField('vga', e.target.value)}
                        placeholder="Cth: NVIDIA RTX 3050 4GB / Intel Iris Xe"
                    />
                </div>
            </div>

            {/* Harga & Garansi */}
            <div
                className={`grid gap-4 border-t pt-4 ${
                    showHppInput ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
                }`}
            >
                {showHppInput && (
                    <div className="grid gap-2">
                        <Label>
                            Harga Modal (HPP) <span className="text-destructive">*</span>
                        </Label>
                        <Input
                            className="font-mono"
                            value={formatNumberWithDots(formValues.purchase_price)}
                            onChange={(e) =>
                                setField('purchase_price', e.target.value.replace(/\D/g, ''))
                            }
                            required
                        />
                        <InputError message={errors.purchase_price} />
                    </div>
                )}
                <div className="grid gap-2">
                    <Label>
                        Harga Jual <span className="text-destructive">*</span>
                    </Label>
                    <Input
                        className="font-mono"
                        value={formatNumberWithDots(formValues.selling_price)}
                        onChange={(e) =>
                            setField('selling_price', e.target.value.replace(/\D/g, ''))
                        }
                        required
                    />
                    <InputError message={errors.selling_price} />
                </div>
                <div className="grid gap-2">
                    <Label>Masa Garansi (Hari)</Label>
                    <Input
                        type="number"
                        min={0}
                        value={formValues.warranty_days}
                        onChange={(e) => setField('warranty_days', e.target.value)}
                        required
                    />
                </div>
            </div>

            {/* Kondisi & Status */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="grid gap-2 sm:col-span-2">
                    <Label>Catatan Kondisi / Kelengkapan / Minus</Label>
                    <Textarea
                        value={formValues.condition_notes}
                        onChange={(e) => setField('condition_notes', e.target.value)}
                        placeholder="Cth: Fisik mulus 95%, baret halus di casing atas, baterai tahan ±3 jam, bonus charger original & tas."
                        rows={3}
                    />
                </div>
                <div className="grid gap-2 sm:col-span-1">
                    <Label>Status Ketersediaan</Label>
                    <Select
                        value={formValues.status}
                        onValueChange={(val) =>
                            setField('status', val as 'ready' | 'booked' | 'sold')
                        }
                    >
                        <SelectTrigger>
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="ready">Tersedia (Ready)</SelectItem>
                            <SelectItem value="booked">Di-Booking</SelectItem>
                            <SelectItem value="sold">Terjual</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
            </div>

            <div className="flex flex-col-reverse justify-end gap-2 border-t pt-4 sm:flex-row">
                <Button
                    type="button"
                    variant="outline"
                    onClick={() => onSuccess?.()}
                    disabled={processing}
                >
                    Batal
                </Button>
                <Button type="submit" disabled={processing}>
                    {processing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {isEdit ? 'Simpan Perubahan' : 'Tambah Laptop'}
                </Button>
            </div>
        </form>
    );
}
