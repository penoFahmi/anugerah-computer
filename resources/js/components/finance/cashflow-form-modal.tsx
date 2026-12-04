import { useForm } from '@inertiajs/react';
import { ArrowDownRight, ArrowUpRight, Banknote, CreditCard, Loader2, QrCode } from 'lucide-react';
import { useEffect } from 'react';

import InputError from '@/components/ui/input-error';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import type { CashflowTransaction } from '@/types/finance';

interface CashflowFormModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    transaction?: CashflowTransaction | null;
}

const EXPENSE_QUICK_NOTES = [
    'Token Listrik PLN',
    'Wi-Fi / Internet Toko',
    'Kertas Thermal & ATK',
    'Uang Makan / Minum Staf',
    'Gaji Pegawai / Teknisi',
    'Ongkir Sparepart',
    'Sewa Ruko / Kebersihan',
];

const INCOME_QUICK_NOTES = [
    'Jasa Instalasi Ringan (Tanpa Nota)',
    'Jual Komponen / Kanibalan',
    'Setor Modal Kasir',
    'Cashback / Komisi Supplier',
];

const PAYMENT_METHODS = [
    { id: 'cash', label: 'Tunai', icon: Banknote },
    { id: 'transfer', label: 'Transfer', icon: CreditCard },
    { id: 'qris', label: 'QRIS', icon: QrCode },
] as const;

function getCurrentLocalDateTime(): string {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

export function CashflowFormModal({ open, onOpenChange, transaction }: CashflowFormModalProps) {
    const isEdit = Boolean(transaction);

    const { data, setData, post, put, processing, errors, clearErrors, transform } = useForm({
        type: 'expense' as 'income' | 'expense',
        amount: '',
        payment_method: 'cash',
        transaction_date: getCurrentLocalDateTime(),
        notes: '',
    });

    useEffect(() => {
        if (open) {
            if (transaction) {
                setData({
                    type: transaction.type,
                    amount: Math.round(Number(transaction.amount || 0)).toString(),
                    payment_method: transaction.payment_method || 'cash',
                    transaction_date: transaction.transaction_date_input || getCurrentLocalDateTime(),
                    notes: transaction.notes || '',
                });
            } else {
                setData({
                    type: 'expense',
                    amount: '',
                    payment_method: 'cash',
                    transaction_date: getCurrentLocalDateTime(),
                    notes: '',
                });
            }
            clearErrors();
        }
    }, [open, transaction?.id]);

    const formatRupiahInput = (raw: string) => {
        const clean = raw.replace(/\D/g, '');
        if (!clean) return '';
        return new Intl.NumberFormat('id-ID').format(Number(clean));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        transform((current) => ({
            ...current,
            amount: current.amount ? Number(current.amount) : 0,
        }));

        if (isEdit && transaction) {
            put(`/finance/cashflow/${transaction.id}`, {
                preserveScroll: true,
                onSuccess: () => onOpenChange(false),
            });
        } else {
            post('/finance/cashflow', {
                preserveScroll: true,
                onSuccess: () => onOpenChange(false),
            });
        }
    };

    const quickTags = data.type === 'expense' ? EXPENSE_QUICK_NOTES : INCOME_QUICK_NOTES;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[540px] rounded-2xl p-0 overflow-hidden">
                <div className="border-b bg-muted/20 p-5">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-bold">
                            {isEdit ? 'Edit Transaksi Manual' : 'Catat Transaksi Kas Manual'}
                        </DialogTitle>
                        <DialogDescription className="text-xs sm:text-sm">
                            Gunakan form ini untuk mencatat pengeluaran operasional toko atau pemasukan di luar nota servis/POS.
                        </DialogDescription>
                    </DialogHeader>
                </div>

                <form onSubmit={handleSubmit} className="p-5 space-y-5">
                    {/* Pilihan Tipe Transaksi */}
                    <div className="grid grid-cols-2 gap-3">
                        <button
                            type="button"
                            onClick={() => setData('type', 'expense')}
                            className={cn(
                                'flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold transition-all cursor-pointer',
                                data.type === 'expense'
                                    ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 shadow-xs'
                                    : 'border-border bg-background text-muted-foreground hover:bg-muted/40',
                            )}
                        >
                            <ArrowDownRight className="h-4 w-4" />
                            <span>Pengeluaran Operasional</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setData('type', 'income')}
                            className={cn(
                                'flex items-center justify-center gap-2 rounded-xl border p-3 text-sm font-semibold transition-all cursor-pointer',
                                data.type === 'income'
                                    ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 shadow-xs'
                                    : 'border-border bg-background text-muted-foreground hover:bg-muted/40',
                            )}
                        >
                            <ArrowUpRight className="h-4 w-4" />
                            <span>Pemasukan Lain</span>
                        </button>
                    </div>

                    {/* Nominal & Tanggal */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <Label className="text-xs sm:text-sm font-semibold">Nominal (Rp)</Label>
                            <div className="relative">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-muted-foreground">
                                    Rp
                                </span>
                                <Input
                                    type="text"
                                    inputMode="numeric"
                                    placeholder="0"
                                    className="pl-10 h-11 font-mono text-base font-bold"
                                    value={formatRupiahInput(data.amount)}
                                    onChange={(e) => setData('amount', e.target.value.replace(/\D/g, ''))}
                                />
                            </div>
                            <InputError message={errors.amount} />
                        </div>

                        <div className="space-y-1.5">
                            <Label className="text-xs sm:text-sm font-semibold">Tanggal &amp; Waktu</Label>
                            <Input
                                type="datetime-local"
                                className="h-11 text-sm"
                                value={data.transaction_date}
                                onChange={(e) => setData('transaction_date', e.target.value)}
                            />
                            <InputError message={errors.transaction_date} />
                        </div>
                    </div>

                    {/* Metode Pembayaran */}
                    <div className="space-y-2">
                        <Label className="text-xs sm:text-sm font-semibold">
                            {data.type === 'expense' ? 'Sumber Dana Pengeluaran' : 'Metode Uang Masuk'}
                        </Label>
                        <div className="grid grid-cols-3 gap-2.5">
                            {PAYMENT_METHODS.map((m) => {
                                const Icon = m.icon;
                                const active = data.payment_method === m.id;
                                return (
                                    <button
                                        key={m.id}
                                        type="button"
                                        onClick={() => setData('payment_method', m.id)}
                                        className={cn(
                                            'flex flex-col items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold transition-all cursor-pointer',
                                            active
                                                ? 'border-primary bg-primary/10 text-primary shadow-2xs'
                                                : 'border-border bg-background text-muted-foreground hover:bg-muted/40',
                                        )}
                                    >
                                        <Icon className="h-4 w-4" />
                                        <span>{m.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                        <InputError message={errors.payment_method} />
                    </div>

                    {/* Keterangan + Quick Tags */}
                    <div className="space-y-2">
                        <Label className="text-xs sm:text-sm font-semibold">
                            Detail Keterangan <span className="text-destructive">*</span>
                        </Label>
                        <Textarea
                            rows={3}
                            placeholder={
                                data.type === 'expense'
                                    ? 'Contoh: Beli token listrik 200rb, Kertas thermal 5 roll, Uang makan teknisi...'
                                    : 'Contoh: Jasa install Windows ringan tanpa nota, Jual casing bekas...'
                            }
                            className="text-sm resize-none"
                            value={data.notes}
                            onChange={(e) => setData('notes', e.target.value)}
                        />
                        <div className="flex flex-wrap gap-1.5 pt-1">
                            {quickTags.map((tag) => (
                                <button
                                    key={tag}
                                    type="button"
                                    onClick={() => setData('notes', tag)}
                                    className="rounded-full border border-border bg-muted/40 px-2.5 py-0.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                                >
                                    + {tag}
                                </button>
                            ))}
                        </div>
                        <InputError message={errors.notes} />
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-3 border-t">
                        <Button
                            type="button"
                            variant="ghost"
                            onClick={() => onOpenChange(false)}
                            disabled={processing}
                        >
                            Batal
                        </Button>
                        <Button
                            type="submit"
                            disabled={processing}
                            className={cn(
                                data.type === 'expense'
                                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                                    : 'bg-emerald-600 hover:bg-emerald-700 text-white',
                            )}
                        >
                            {processing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {isEdit ? 'Simpan Perubahan' : 'Simpan ke Buku Kas'}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}

