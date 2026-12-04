import {
    AlertCircle,
    Banknote,
    CheckCircle2,
    CreditCard,
    Loader2,
    QrCode,
    Receipt,
    User,
} from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';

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
import { cn } from '@/lib/utils';

interface PaymentModalProps {
    isOpen: boolean;
    onClose: () => void;
    itemCount: number;
    customerName: string;
    totalAmount: number;
    discount: number;
    finalAmount: number;
    paidAmount: number;
    setPaidAmount: (val: number) => void;
    paymentMethod: 'cash' | 'transfer' | 'qris';
    setPaymentMethod: (val: 'cash' | 'transfer' | 'qris') => void;
    change: number;
    isPaymentValid: boolean;
    processing: boolean;
    onConfirm: () => void;
}

/**
 * Menghasilkan daftar saran nominal tunai pintar sesuai total belanja.
 * Contoh: Rp 385.000 -> [385.000 (Pas), 400.000, 450.000, 500.000]
 * Contoh: Rp 4.350.000 -> [4.350.000 (Pas), 4.400.000, 4.500.000, 5.000.000]
 */
function buildSmartCashSuggestions(finalAmount: number): number[] {
    if (finalAmount <= 0) return [];

    const candidates = new Set<number>();
    const steps =
        finalAmount < 100000
            ? [10000, 20000, 50000, 100000]
            : finalAmount < 500000
              ? [50000, 100000, 200000, 500000]
              : finalAmount < 2000000
                ? [50000, 100000, 500000, 1000000]
                : [100000, 500000, 1000000];

    for (const step of steps) {
        const rounded = Math.ceil(finalAmount / step) * step;
        if (rounded > finalAmount) {
            candidates.add(rounded);
        }
    }

    // Tambahkan +50rb / +100rb jika kandidat masih sedikit
    if (candidates.size < 3) {
        const bump = finalAmount >= 1000000 ? 100000 : 50000;
        candidates.add(Math.ceil((finalAmount + 1) / bump) * bump);
        candidates.add(Math.ceil((finalAmount + bump) / bump) * bump);
    }

    return Array.from(candidates)
        .sort((a, b) => a - b)
        .slice(0, 3);
}

export function PaymentModal({
    isOpen,
    onClose,
    itemCount,
    customerName,
    totalAmount,
    discount,
    finalAmount,
    paidAmount,
    setPaidAmount,
    paymentMethod,
    setPaymentMethod,
    change,
    isPaymentValid,
    processing,
    onConfirm,
}: PaymentModalProps) {
    const cashInputRef = useRef<HTMLInputElement>(null);

    const formatRupiah = (angka: number) =>
        new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0,
        }).format(angka);

    const smartSuggestions = useMemo(
        () => buildSmartCashSuggestions(finalAmount),
        [finalAmount],
    );

    useEffect(() => {
        if (isOpen && paymentMethod === 'cash') {
            const t = setTimeout(() => {
                cashInputRef.current?.focus();
                cashInputRef.current?.select();
            }, 80);
            return () => clearTimeout(t);
        }
    }, [isOpen, paymentMethod]);

    const handleSelectMethod = (method: 'cash' | 'transfer' | 'qris') => {
        setPaymentMethod(method);
        if (method !== 'cash') {
            setPaidAmount(finalAmount);
        }
    };

    const shortage = Math.max(0, finalAmount - paidAmount);

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && !processing && onClose()}>
            <DialogContent className="overflow-hidden rounded-xl border-border p-0 sm:max-w-[500px]">
                {/* Header Ringkasan Tagihan */}
                <div className="border-b bg-muted/40 px-5 py-4">
                    <DialogHeader className="space-y-1 text-left sm:text-left">
                        <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
                            <Receipt className="h-4 w-4 text-primary" />
                            Pembayaran Kasir
                        </DialogTitle>
                        <DialogDescription className="flex flex-wrap items-center gap-x-2 text-xs">
                            <span className="inline-flex items-center gap-1">
                                <User className="h-3.5 w-3.5" />
                                {customerName}
                            </span>
                            <span>•</span>
                            <span>{itemCount} item</span>
                            {discount > 0 && (
                                <>
                                    <span>•</span>
                                    <span className="text-rose-600 dark:text-rose-400">
                                        Diskon {formatRupiah(discount)}
                                    </span>
                                </>
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    {/* Total Besar */}
                    <div className="mt-3 flex items-baseline justify-between rounded-xl border bg-background px-4 py-3">
                        <div>
                            <span className="block text-xs font-medium text-muted-foreground">
                                Total Tagihan
                            </span>
                            {discount > 0 && (
                                <span className="font-mono text-xs text-muted-foreground line-through">
                                    {formatRupiah(totalAmount)}
                                </span>
                            )}
                        </div>
                        <span className="font-mono text-2xl font-extrabold tracking-tight text-primary">
                            {formatRupiah(finalAmount)}
                        </span>
                    </div>
                </div>

                {/* Body Metode & Nominal */}
                <div className="space-y-4 p-5">
                    {/* Pilihan Metode Pembayaran */}
                    <div className="space-y-2">
                        <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                            Metode Pembayaran
                        </Label>
                        <div className="grid grid-cols-3 gap-2">
                            {[
                                { value: 'cash' as const, label: 'Tunai', icon: Banknote },
                                { value: 'transfer' as const, label: 'Transfer', icon: CreditCard },
                                { value: 'qris' as const, label: 'QRIS', icon: QrCode },
                            ].map((opt) => {
                                const Icon = opt.icon;
                                const active = paymentMethod === opt.value;
                                return (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => handleSelectMethod(opt.value)}
                                        className={cn(
                                            'flex flex-col items-center justify-center gap-1.5 rounded-xl border py-3 text-xs font-semibold transition-all',
                                            active
                                                ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/30'
                                                : 'border-input bg-background text-muted-foreground hover:bg-muted',
                                        )}
                                    >
                                        <Icon className="h-5 w-5" />
                                        {opt.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {paymentMethod === 'cash' ? (
                        <div className="space-y-3">
                            {/* Input Uang Diterima */}
                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="pos-cash-received"
                                    className="text-xs font-semibold text-muted-foreground uppercase tracking-wider"
                                >
                                    Uang Diterima (Tunai)
                                </Label>
                                <div className="relative">
                                    <span className="absolute top-3 left-3.5 font-mono text-sm font-bold text-muted-foreground">
                                        Rp
                                    </span>
                                    <Input
                                        ref={cashInputRef}
                                        id="pos-cash-received"
                                        type="text"
                                        className="h-12 bg-background pl-11 text-right font-mono text-2xl font-bold"
                                        value={
                                            paidAmount === 0
                                                ? ''
                                                : new Intl.NumberFormat('id-ID').format(paidAmount)
                                        }
                                        onChange={(e) => {
                                            const clean = e.target.value.replace(/\D/g, '');
                                            setPaidAmount(Number(clean));
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' && isPaymentValid && !processing) {
                                                e.preventDefault();
                                                onConfirm();
                                            }
                                        }}
                                        placeholder="0"
                                    />
                                </div>
                            </div>

                            {/* Tombol Pecahan Uang Pintar */}
                            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                <Button
                                    type="button"
                                    variant={paidAmount === finalAmount ? 'default' : 'outline'}
                                    size="sm"
                                    className="h-9 text-xs font-semibold"
                                    onClick={() => setPaidAmount(finalAmount)}
                                >
                                    Uang Pas
                                </Button>
                                {smartSuggestions.map((nominal) => (
                                    <Button
                                        key={nominal}
                                        type="button"
                                        variant={paidAmount === nominal ? 'default' : 'outline'}
                                        size="sm"
                                        className="h-9 font-mono text-xs font-medium"
                                        onClick={() => setPaidAmount(nominal)}
                                    >
                                        {new Intl.NumberFormat('id-ID').format(nominal)}
                                    </Button>
                                ))}
                            </div>

                            {/* Indikator Kembalian / Kurang */}
                            {shortage > 0 ? (
                                <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 dark:border-amber-900 dark:bg-amber-950/30">
                                    <span className="flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300">
                                        <AlertCircle className="h-4 w-4" />
                                        Nominal Kurang
                                    </span>
                                    <span className="font-mono text-lg font-bold text-amber-700 dark:text-amber-300">
                                        {formatRupiah(shortage)}
                                    </span>
                                </div>
                            ) : (
                                <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 dark:border-emerald-900 dark:bg-emerald-950/30">
                                    <span className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                                        <CheckCircle2 className="h-4 w-4" />
                                        Kembalian
                                    </span>
                                    <span className="font-mono text-xl font-bold text-emerald-700 dark:text-emerald-300">
                                        {formatRupiah(change)}
                                    </span>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="space-y-3">
                            <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
                                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                <div className="space-y-1">
                                    <p className="font-semibold">
                                        Pembayaran {paymentMethod === 'transfer' ? 'Transfer Bank' : 'QRIS'} (Nominal Pas)
                                    </p>
                                    <p className="text-emerald-800/80 dark:text-emerald-300/80">
                                        Pastikan dana sebesar{' '}
                                        <strong className="font-mono">
                                            {formatRupiah(finalAmount)}
                                        </strong>{' '}
                                        sudah masuk ke rekening/merchant toko sebelum menekan tombol konfirmasi.
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer Aksi */}
                <DialogFooter className="border-t bg-muted/30 px-5 py-3.5 sm:justify-between">
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={onClose}
                        disabled={processing}
                    >
                        Batal (ESC)
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        className="h-10 px-6 font-semibold"
                        disabled={!isPaymentValid || processing}
                        onClick={onConfirm}
                    >
                        {processing ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Memproses...
                            </>
                        ) : (
                            <>
                                <CheckCircle2 className="mr-2 h-4 w-4" />
                                Selesaikan &amp; Struk (Enter)
                            </>
                        )}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

