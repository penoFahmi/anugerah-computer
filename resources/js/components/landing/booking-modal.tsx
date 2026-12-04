import { router, useForm } from '@inertiajs/react';
import {
    Check,
    CheckCircle2,
    Clock,
    Copy,
    Laptop,
    Loader2,
    MessageCircle,
    ShieldCheck,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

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
import { formatIndonesianPhone } from '@/lib/utils';
import type { BookingSuccessPayload, LandingProduct } from '@/types/landing';

interface BookingModalProps {
    laptop: LandingProduct | null;
    store?: {
        store_name?: string;
        phone?: string;
        whatsapp_url?: string;
    };
    onClose: () => void;
}

function extractStoreWaPhone(store?: BookingModalProps['store']): string {
    if (store?.whatsapp_url) {
        const match = store.whatsapp_url.match(/(\d{9,15})/);
        if (match) return match[1];
    }
    if (store?.phone) {
        let digits = store.phone.replace(/\D/g, '');
        if (digits.startsWith('0')) digits = '62' + digits.substring(1);
        else if (digits.startsWith('8')) digits = '62' + digits;
        if (digits.length >= 9) return digits;
    }
    return '6282154853612';
}

export function BookingModal({ laptop, store, onClose }: BookingModalProps) {
    const [bookingResult, setBookingResult] = useState<BookingSuccessPayload | null>(null);
    const [copied, setCopied] = useState(false);

    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({
        product_id: laptop?.id ?? 0,
        customer_name: '',
        customer_phone: '',
    });

    useEffect(() => {
        if (laptop) {
            setData('product_id', laptop.id);
            setBookingResult(null);
            setCopied(false);
            clearErrors();
        }
    }, [laptop?.id]);

    useEffect(() => {
        return router.on('flash', (event) => {
            const flash = (event as CustomEvent).detail?.flash;
            const successData = flash?.booking_success as BookingSuccessPayload | undefined;
            if (successData) {
                setBookingResult(successData);
                reset('customer_name', 'customer_phone');
            }
        });
    }, []);

    const isOpen = laptop !== null || bookingResult !== null;

    const handleClose = () => {
        if (processing) return;
        setBookingResult(null);
        setCopied(false);
        clearErrors();
        onClose();
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!laptop) return;

        post('/katalog/book', {
            preserveScroll: true,
        });
    };

    const handleCopyCode = async () => {
        if (!bookingResult) return;
        try {
            await navigator.clipboard.writeText(bookingResult.booking_number);
            setCopied(true);
            toast.success('Kode booking disalin ke clipboard');
            setTimeout(() => setCopied(false), 2000);
        } catch {
            toast.error('Gagal menyalin kode booking');
        }
    };

    const buildWhatsappLink = (result: BookingSuccessPayload) => {
        const waPhone = extractStoreWaPhone(store);
        const storeName = store?.store_name || 'Anugerah Computer';
        const message = [
            `Halo ${storeName}, saya *${result.customer_name}* baru saja melakukan booking laptop melalui website.`,
            '',
            `Kode Booking: *${result.booking_number}*`,
            `Unit: *${result.product_name}*`,
            `Harga: *${result.product_price}*`,
            '',
            'Mohon konfirmasinya, saya berencana datang untuk cek unit dan transaksi di toko. Terima kasih!',
        ].join('\n');

        return `https://wa.me/${waPhone}?text=${encodeURIComponent(message)}`;
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
            <DialogContent className="dark border-white/15 bg-zinc-950 text-white sm:max-w-lg">
                {bookingResult ? (
                    <div className="space-y-5 py-2">
                        <div className="flex flex-col items-center text-center">
                            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
                                <CheckCircle2 className="h-7 w-7" />
                            </div>
                            <DialogHeader className="items-center text-center">
                                <DialogTitle className="text-xl font-bold text-white">
                                    Unit Berhasil Di-Booking!
                                </DialogTitle>
                                <DialogDescription className="text-zinc-400">
                                    Simpan kode booking Anda dan konfirmasi via WhatsApp agar tim kami segera menyiapkan unitnya.
                                </DialogDescription>
                            </DialogHeader>
                        </div>

                        {/* Kode Booking */}
                        <div className="flex items-center justify-between rounded-2xl border border-primary/30 bg-primary/10 px-4 py-3.5">
                            <div>
                                <p className="text-xs font-medium text-zinc-400">Kode Booking Anda</p>
                                <p className="font-mono text-lg font-extrabold tracking-wider text-primary">
                                    {bookingResult.booking_number}
                                </p>
                            </div>
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={handleCopyCode}
                                className="gap-1.5 border-white/15 bg-white/5 text-white hover:bg-white/15 hover:text-white"
                            >
                                {copied ? (
                                    <>
                                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                                        Tersalin
                                    </>
                                ) : (
                                    <>
                                        <Copy className="h-3.5 w-3.5" />
                                        Salin
                                    </>
                                )}
                            </Button>
                        </div>

                        {/* Detail Booking */}
                        <div className="space-y-2.5 rounded-2xl border border-white/10 bg-white/5 p-4 text-sm">
                            <div className="flex items-start justify-between gap-3">
                                <span className="text-zinc-400">Unit Laptop</span>
                                <span className="text-right font-semibold text-white">
                                    {bookingResult.product_name}
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                                <span className="text-zinc-400">Harga</span>
                                <span className="font-bold text-primary">
                                    {bookingResult.product_price}
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                                <span className="text-zinc-400">Atas Nama</span>
                                <span className="font-medium text-white">
                                    {bookingResult.customer_name}
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-2.5">
                                <span className="inline-flex items-center gap-1.5 text-zinc-400">
                                    <Clock className="h-3.5 w-3.5 text-amber-400" />
                                    Berlaku Hingga
                                </span>
                                <span className="font-medium text-amber-300">
                                    {bookingResult.expires_at}
                                </span>
                            </div>
                        </div>

                        <DialogFooter className="flex-col gap-2 sm:flex-col">
                            <Button
                                asChild
                                className="h-11 w-full rounded-xl bg-emerald-600 font-semibold text-white hover:bg-emerald-500"
                            >
                                <a
                                    href={buildWhatsappLink(bookingResult)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    <MessageCircle className="mr-2 h-4 w-4" />
                                    Konfirmasi via WhatsApp Toko
                                </a>
                            </Button>
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={handleClose}
                                className="w-full rounded-xl text-zinc-400 hover:bg-white/10 hover:text-white"
                            >
                                Tutup
                            </Button>
                        </DialogFooter>
                    </div>
                ) : laptop ? (
                    <form onSubmit={handleSubmit} className="space-y-5">
                        <DialogHeader>
                            <DialogTitle className="text-xl font-bold text-white">
                                Booking Unit Laptop
                            </DialogTitle>
                            <DialogDescription className="text-zinc-400">
                                Isi data singkat di bawah ini untuk mengamankan unit selama 24 jam tanpa biaya DP online.
                            </DialogDescription>
                        </DialogHeader>

                        {/* Preview Laptop */}
                        <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-3.5">
                            {laptop.image ? (
                                <img
                                    src={laptop.image}
                                    alt={laptop.name}
                                    className="h-16 w-20 shrink-0 rounded-xl object-cover"
                                />
                            ) : (
                                <div className="flex h-16 w-20 shrink-0 items-center justify-center rounded-xl bg-white/5 text-zinc-500">
                                    <Laptop className="h-6 w-6" />
                                </div>
                            )}
                            <div className="min-w-0 flex-1">
                                <p className="truncate font-bold text-white">{laptop.name}</p>
                                <p className="line-clamp-1 text-xs text-zinc-400">{laptop.specs}</p>
                                <p className="mt-1 text-base font-extrabold text-primary">{laptop.price}</p>
                            </div>
                        </div>

                        {/* Info Hold 24 Jam */}
                        <div className="flex items-start gap-2.5 rounded-xl border border-primary/20 bg-primary/10 px-3.5 py-2.5 text-xs text-zinc-200">
                            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                            <span>
                                Unit akan langsung ditandai <strong>Di-Booking</strong> selama <strong>24 jam</strong>. Pembayaran dilakukan di toko setelah Anda cek fisik langsung.
                            </span>
                        </div>

                        {/* Input Fields */}
                        <div className="space-y-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="booking_customer_name" className="text-zinc-200">
                                    Nama Lengkap <span className="text-red-400">*</span>
                                </Label>
                                <Input
                                    id="booking_customer_name"
                                    value={data.customer_name}
                                    onChange={(e) => setData('customer_name', e.target.value)}
                                    placeholder="Contoh: Budi Santoso"
                                    required
                                    autoFocus
                                    className="h-11 rounded-xl border-white/15 bg-black/40 text-white placeholder:text-zinc-500"
                                />
                                {errors.customer_name && (
                                    <p className="text-xs text-red-400">{errors.customer_name}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="booking_customer_phone" className="text-zinc-200">
                                    Nomor WhatsApp Aktif <span className="text-red-400">*</span>
                                </Label>
                                <Input
                                    id="booking_customer_phone"
                                    type="tel"
                                    value={data.customer_phone}
                                    onChange={(e) =>
                                        setData('customer_phone', formatIndonesianPhone(e.target.value))
                                    }
                                    placeholder="+62 812-3456-7890"
                                    required
                                    className="h-11 rounded-xl border-white/15 bg-black/40 text-white placeholder:text-zinc-500"
                                />
                                {errors.customer_phone && (
                                    <p className="text-xs text-red-400">{errors.customer_phone}</p>
                                )}
                                {errors.product_id && (
                                    <p className="text-xs text-red-400">{errors.product_id}</p>
                                )}
                            </div>
                        </div>

                        <DialogFooter className="gap-2 sm:gap-2">
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={handleClose}
                                disabled={processing}
                                className="rounded-xl text-zinc-400 hover:bg-white/10 hover:text-white"
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={processing}
                                className="h-11 rounded-xl bg-primary px-6 font-bold text-primary-foreground hover:bg-primary/90"
                            >
                                {processing ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        Memproses...
                                    </>
                                ) : (
                                    'Konfirmasi Booking'
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                ) : null}
            </DialogContent>
        </Dialog>
    );
}

