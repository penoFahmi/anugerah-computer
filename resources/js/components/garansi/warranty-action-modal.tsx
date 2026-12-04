import { useForm } from '@inertiajs/react';
import {
    AlertCircle,
    Ban,
    Banknote,
    CreditCard,
    Loader2,
    QrCode,
    ShieldAlert,
} from 'lucide-react';
import { useEffect } from 'react';
import { toast } from 'sonner';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import type { WarrantyListItem } from '@/types/warranty';
import { formatNumberWithDots, formatRupiah, getCleanNumber } from '@/utils/currency';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    warranty: WarrantyListItem | null;
    type: 'claim' | 'refund' | 'void' | null;
}

export function WarrantyActionModal({ isOpen, onClose, warranty, type }: Props) {
    const formVoid = useForm({
        status: 'void',
        notes: '',
    });

    const formClaim = useForm({
        complaint: '',
    });

    const formRefund = useForm({
        refund_amount: '',
        payment_method: 'cash' as 'cash' | 'transfer' | 'qris',
        notes: '',
    });

    const maxRefundable = Number(warranty?.refundable_amount ?? 0);

    useEffect(() => {
        if (isOpen && warranty) {
            if (type === 'void') {
                formVoid.reset();
                formVoid.clearErrors();
            } else if (type === 'claim') {
                formClaim.reset();
                formClaim.clearErrors();
                formClaim.setData(
                    'complaint',
                    `[KLAIM GARANSI #${warranty.claim_count + 1} DARI NOTA: ${warranty.order_number}]\n\nKeluhan saat ini: `,
                );
            } else if (type === 'refund') {
                formRefund.clearErrors();
                formRefund.setData({
                    refund_amount: maxRefundable > 0 ? String(Math.round(maxRefundable)) : '',
                    payment_method: 'cash',
                    notes: '',
                });
            }
        }
    }, [isOpen, type, warranty?.id]);

    if (!warranty || !type) return null;

    const isClaim = type === 'claim';
    const isRefund = type === 'refund';
    const isProcessing = formVoid.processing || formClaim.processing || formRefund.processing;

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        if (isRefund) {
            const amount = Number(formRefund.data.refund_amount || 0);
            if (amount <= 0) {
                toast.error('Nominal refund harus lebih dari Rp 0.');
                return;
            }
            if (amount > maxRefundable) {
                toast.error(`Nominal refund tidak boleh melebihi ${formatRupiah(maxRefundable)}.`);
                return;
            }
            if (!formRefund.data.notes.trim()) {
                toast.error('Alasan refund garansi wajib diisi.');
                return;
            }

            formRefund.post(`/garansi/${warranty.id}/refund`, {
                preserveScroll: true,
                onSuccess: () => {
                    formRefund.reset();
                    onClose();
                },
            });
            return;
        }

        if (!isClaim) {
            if (!formVoid.data.notes.trim()) {
                toast.error('Catatan alasan wajib diisi jika menghanguskan garansi.');
                return;
            }

            formVoid.patch(`/garansi/${warranty.id}`, {
                preserveScroll: true,
                onSuccess: () => {
                    formVoid.reset();
                    onClose();
                },
            });
            return;
        }

        if (
            formClaim.data.complaint.trim() ===
            `[KLAIM GARANSI #${warranty.claim_count + 1} DARI NOTA: ${warranty.order_number}]\n\nKeluhan saat ini:`
        ) {
            toast.error('Silakan tulis keluhan kerusakan yang baru.');
            return;
        }

        formClaim.post(`/garansi/${warranty.id}/claim`, {
            preserveScroll: true,
            onSuccess: () => {
                onClose();
            },
        });
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="overflow-hidden rounded-xl border-border p-0 sm:max-w-[500px]">
                <div className="border-b bg-muted/40 px-5 py-4">
                    <DialogHeader className="space-y-1 text-left sm:text-left">
                        <DialogTitle
                            className={cn(
                                'flex items-center gap-2 text-base font-bold',
                                isClaim
                                    ? 'text-blue-600 dark:text-blue-400'
                                    : isRefund
                                      ? 'text-amber-600 dark:text-amber-400'
                                      : 'text-destructive',
                            )}
                        >
                            {isClaim ? (
                                <ShieldAlert className="h-5 w-5" />
                            ) : isRefund ? (
                                <Banknote className="h-5 w-5" />
                            ) : (
                                <Ban className="h-5 w-5" />
                            )}
                            {isClaim
                                ? 'Proses Klaim Garansi'
                                : isRefund
                                  ? 'Refund Garansi & Tutup Kartu'
                                  : 'Hanguskan Garansi (Void)'}
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Kode: <span className="font-mono font-semibold">{warranty.warranty_code}</span> • Nota:{' '}
                            <span className="font-mono">{warranty.order_number}</span> • {warranty.device_name}
                        </DialogDescription>
                    </DialogHeader>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4 p-5">
                    {isClaim ? (
                        <>
                            <Alert className="border-blue-200 bg-blue-50/70 py-2.5 dark:border-blue-900 dark:bg-blue-950/30">
                                <AlertCircle className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                                <AlertDescription className="text-xs text-blue-800 dark:text-blue-300">
                                    Sistem akan menerbitkan <strong>Nota Servis Baru (Rp 0)</strong> untuk pelanggan ini. Masa garansi utama tidak berubah. Ini adalah klaim ke-{warranty.claim_count + 1}.
                                </AlertDescription>
                            </Alert>

                            <div className="space-y-1.5">
                                <Label className="text-xs font-medium text-foreground">
                                    Keluhan Saat Ini <span className="text-destructive">*</span>
                                </Label>
                                <Textarea
                                    className="min-h-[110px] bg-background text-sm"
                                    value={formClaim.data.complaint}
                                    onChange={(e) => formClaim.setData('complaint', e.target.value)}
                                    required
                                />
                            </div>
                        </>
                    ) : isRefund ? (
                        <>
                            <div className="space-y-3 rounded-xl border bg-muted/40 p-4">
                                <div className="flex items-center justify-between border-b pb-2.5 text-xs">
                                    <span className="text-muted-foreground">
                                        Total Bayar Nota Asal ({warranty.order_number})
                                    </span>
                                    <span className="font-mono text-sm font-bold text-foreground">
                                        {formatRupiah(maxRefundable)}
                                    </span>
                                </div>

                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <Label className="text-xs font-medium text-foreground">
                                            Nominal Refund (Rp) <span className="text-destructive">*</span>
                                        </Label>
                                        <div className="flex gap-1.5">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant={
                                                    Number(formRefund.data.refund_amount) ===
                                                    Math.round(maxRefundable)
                                                        ? 'default'
                                                        : 'outline'
                                                }
                                                className="h-7 px-2.5 text-xs"
                                                onClick={() =>
                                                    formRefund.setData(
                                                        'refund_amount',
                                                        String(Math.round(maxRefundable)),
                                                    )
                                                }
                                            >
                                                Full 100%
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                className="h-7 px-2.5 text-xs"
                                                onClick={() =>
                                                    formRefund.setData(
                                                        'refund_amount',
                                                        String(Math.round(maxRefundable / 2)),
                                                    )
                                                }
                                            >
                                                50%
                                            </Button>
                                        </div>
                                    </div>
                                    <div className="relative">
                                        <span className="absolute top-2.5 left-3 font-mono text-xs font-semibold text-rose-600">
                                            Rp
                                        </span>
                                        <Input
                                            type="text"
                                            className="h-9 bg-background pl-9 text-right font-mono text-sm font-bold text-rose-600 dark:text-rose-400"
                                            value={formatNumberWithDots(formRefund.data.refund_amount)}
                                            onChange={(e) =>
                                                formRefund.setData(
                                                    'refund_amount',
                                                    getCleanNumber(e.target.value),
                                                )
                                            }
                                            placeholder="0"
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="space-y-1.5 pt-1">
                                    <Label className="text-xs font-medium text-muted-foreground">
                                        Metode Pengembalian Dana
                                    </Label>
                                    <div className="grid grid-cols-3 gap-2">
                                        {[
                                            { id: 'cash' as const, label: 'Tunai', icon: Banknote },
                                            { id: 'transfer' as const, label: 'Transfer', icon: CreditCard },
                                            { id: 'qris' as const, label: 'QRIS', icon: QrCode },
                                        ].map((m) => {
                                            const Icon = m.icon;
                                            const active = formRefund.data.payment_method === m.id;
                                            return (
                                                <button
                                                    key={m.id}
                                                    type="button"
                                                    onClick={() =>
                                                        formRefund.setData('payment_method', m.id)
                                                    }
                                                    className={cn(
                                                        'flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors',
                                                        active
                                                            ? 'border-primary bg-primary/10 text-primary'
                                                            : 'border-input bg-background text-muted-foreground hover:bg-muted',
                                                    )}
                                                >
                                                    <Icon className="h-3.5 w-3.5" />
                                                    {m.label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <Label className="text-xs font-medium text-foreground">
                                    Alasan Refund Garansi <span className="text-destructive">*</span>
                                </Label>
                                <Textarea
                                    className="min-h-[80px] resize-none bg-background text-sm"
                                    placeholder="Misal: Unit kambuh kembali setelah perbaikan, disepakati refund penuh & garansi ditutup."
                                    value={formRefund.data.notes}
                                    onChange={(e) => formRefund.setData('notes', e.target.value)}
                                    required
                                />
                            </div>

                            <Alert className="border-amber-200 bg-amber-50/70 py-2.5 dark:border-amber-900 dark:bg-amber-950/30">
                                <AlertDescription className="text-xs text-amber-800 dark:text-amber-300">
                                    Dana keluar otomatis tercatat di <strong>Arus Kas (Refund Pelanggan)</strong> dan kartu garansi <strong>{warranty.warranty_code}</strong> otomatis ditutup (<strong>VOID</strong>).
                                </AlertDescription>
                            </Alert>
                        </>
                    ) : (
                        <div className="space-y-1.5">
                            <Label className="text-xs font-medium text-foreground">
                                Alasan Dihanguskan <span className="text-destructive">*</span>
                            </Label>
                            <Textarea
                                className="min-h-[96px] resize-none bg-background text-sm"
                                placeholder="Misal: Segel toko rusak atau kesalahan pengguna."
                                value={formVoid.data.notes}
                                onChange={(e) => formVoid.setData('notes', e.target.value)}
                                required
                            />
                        </div>
                    )}

                    <div className="flex justify-end gap-2 border-t pt-3">
                        <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={onClose}
                            disabled={isProcessing}
                        >
                            Batal
                        </Button>
                        <Button
                            type="submit"
                            size="sm"
                            variant={isClaim ? 'default' : 'destructive'}
                            disabled={isProcessing}
                        >
                            {isProcessing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {isClaim
                                ? 'Terbitkan Nota Klaim'
                                : isRefund
                                  ? 'Catat Refund & Tutup Garansi'
                                  : 'Ya, Hanguskan'}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}
