import { useForm } from '@inertiajs/react';
import { Loader2, MapPin, Phone, User } from 'lucide-react';
import { useEffect } from 'react';

import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatIndonesianPhone } from '@/lib/utils';
import type { Customer } from '@/types/customer';

interface CustomerFormModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    customer: Customer | null;
}

export function CustomerFormModal({
    open,
    onOpenChange,
    customer,
}: CustomerFormModalProps) {
    const isEdit = Boolean(customer);

    const { data, setData, post, put, processing, errors, reset, clearErrors, transform } = useForm({
        name: '',
        phone: '',
        address: '',
    });

    useEffect(() => {
        if (open) {
            clearErrors();
            if (customer) {
                setData({
                    name: customer.name ?? '',
                    phone: customer.phone ? formatIndonesianPhone(customer.phone) : '',
                    address: customer.address ?? '',
                });
            } else {
                reset();
            }
        }
    }, [open, customer]);

    const handlePhoneChange = (val: string) => {
        setData('phone', formatIndonesianPhone(val));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        let cleanPhone = data.phone.replace(/\D/g, '');
        if (cleanPhone.startsWith('0')) cleanPhone = '62' + cleanPhone.substring(1);
        else if (cleanPhone.startsWith('8')) cleanPhone = '62' + cleanPhone;

        transform((current) => ({
            ...current,
            phone: cleanPhone,
        }));

        if (isEdit && customer) {
            put(`/customers/${customer.id}`, {
                preserveScroll: true,
                onSuccess: () => {
                    onOpenChange(false);
                },
            });
        } else {
            post('/customers', {
                preserveScroll: true,
                onSuccess: () => {
                    reset();
                    onOpenChange(false);
                },
            });
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[480px]">
                <form onSubmit={handleSubmit}>
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit ? 'Edit Data Pelanggan' : 'Tambah Pelanggan Baru'}
                        </DialogTitle>
                        <DialogDescription>
                            {isEdit
                                ? 'Perbarui nama, nomor WhatsApp, atau alamat pelanggan.'
                                : 'Tambahkan data pelanggan baru ke buku kontak CRM toko.'}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="my-5 space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="customer-name">
                                Nama Lengkap <span className="text-destructive">*</span>
                            </Label>
                            <div className="relative">
                                <User className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                                <Input
                                    id="customer-name"
                                    placeholder="Cth: Budi Santoso"
                                    className={`pl-9 ${errors.name ? 'border-destructive' : ''}`}
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    autoFocus
                                />
                            </div>
                            {errors.name && (
                                <p className="text-xs font-medium text-destructive">{errors.name}</p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="customer-phone">
                                Nomor WhatsApp <span className="text-destructive">*</span>
                            </Label>
                            <div className="relative">
                                <Phone className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                                <Input
                                    id="customer-phone"
                                    type="tel"
                                    placeholder="0812-3456-7890"
                                    className={`pl-9 font-mono ${errors.phone ? 'border-destructive' : ''}`}
                                    value={data.phone}
                                    onChange={(e) => handlePhoneChange(e.target.value)}
                                />
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Otomatis disimpan dalam format internasional (+62) untuk integrasi WA.
                            </p>
                            {errors.phone && (
                                <p className="text-xs font-medium text-destructive">{errors.phone}</p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="customer-address">Alamat (Opsional)</Label>
                            <div className="relative">
                                <MapPin className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                                <Textarea
                                    id="customer-address"
                                    placeholder="Cth: Jl. Ahmad Yani II, Pontianak"
                                    rows={3}
                                    className={`resize-none pl-9 ${errors.address ? 'border-destructive' : ''}`}
                                    value={data.address}
                                    onChange={(e) => setData('address', e.target.value)}
                                />
                            </div>
                            {errors.address && (
                                <p className="text-xs font-medium text-destructive">{errors.address}</p>
                            )}
                        </div>
                    </div>

                    <DialogFooter className="gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={processing}
                        >
                            Batal
                        </Button>
                        <Button type="submit" disabled={processing}>
                            {processing ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Menyimpan...
                                </>
                            ) : isEdit ? (
                                'Simpan Perubahan'
                            ) : (
                                'Simpan Pelanggan'
                            )}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

