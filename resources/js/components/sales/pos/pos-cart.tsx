import {
    Banknote,
    CreditCard,
    History,
    Minus,
    Plus,
    QrCode,
    ShoppingCart,
    Trash2,
    User,
    X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import type { CartItem } from '@/types/pos';

interface CustomerOption {
    id: number;
    name: string;
    phone: string;
}

interface Props {
    cart: CartItem[];
    updateQuantity: (id: number, type: 'product' | 'sparepart', delta: number) => void;
    removeFromCart: (id: number, type: 'product' | 'sparepart') => void;
    totalAmount: number;
    discount: number;
    setDiscount: (val: number) => void;
    finalAmount: number;
    paidAmount: number;
    setPaidAmount: (val: number) => void;
    paymentMethod: 'cash' | 'transfer' | 'qris';
    setPaymentMethod: (val: 'cash' | 'transfer' | 'qris') => void;
    selectedCustomer: CustomerOption | null;
    setSelectedCustomer: (cust: CustomerOption | null) => void;
    change: number;
    isPaymentValid: boolean;
    handleCheckout: () => void;
    processing: boolean;
    todayCount: number;
    onOpenHistory: () => void;
}

export function PosCart({
    cart,
    updateQuantity,
    removeFromCart,
    totalAmount,
    discount,
    setDiscount,
    finalAmount,
    paidAmount,
    setPaidAmount,
    paymentMethod,
    setPaymentMethod,
    selectedCustomer,
    setSelectedCustomer,
    change,
    isPaymentValid,
    handleCheckout,
    processing,
    todayCount,
    onOpenHistory,
}: Props) {
    const [custQuery, setCustQuery] = useState('');
    const [custSuggestions, setCustSuggestions] = useState<CustomerOption[]>([]);
    const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        if (!custQuery.trim() || custQuery.trim().length < 3) {
            setCustSuggestions([]);
            return;
        }

        if (searchTimer.current) clearTimeout(searchTimer.current);
        searchTimer.current = setTimeout(async () => {
            try {
                let q = custQuery.trim();
                const numeric = q.replace(/\D/g, '');
                if (numeric.length >= 4 && numeric === q.replace(/[\s+-]/g, '')) {
                    if (numeric.startsWith('0')) q = '62' + numeric.substring(1);
                    else if (numeric.startsWith('8')) q = '62' + numeric;
                    else q = numeric;
                }
                const res = await fetch(`/api/search-customer?phone=${encodeURIComponent(q)}`);
                if (res.ok) {
                    const data = await res.json();
                    setCustSuggestions(Array.isArray(data) ? data.slice(0, 5) : []);
                }
            } catch {
                setCustSuggestions([]);
            }
        }, 300);

        return () => {
            if (searchTimer.current) clearTimeout(searchTimer.current);
        };
    }, [custQuery]);

    const formatRupiah = (angka: number) =>
        new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0,
        }).format(angka);

    const handleMethodChange = (method: 'cash' | 'transfer' | 'qris') => {
        setPaymentMethod(method);
        if (method !== 'cash' && finalAmount > 0) {
            setPaidAmount(finalAmount);
        }
    };

    return (
        <div className="relative z-20 flex h-full w-full flex-col border-l border-border bg-background shadow-xl lg:w-[37%]">
            {/* Header Keranjang */}
            <div className="flex h-14 shrink-0 items-center justify-between border-b bg-slate-900 px-4 text-white">
                <h2 className="flex items-center gap-2 text-base font-bold">
                    <ShoppingCart className="h-5 w-5 text-blue-400" />
                    Keranjang ({cart.length})
                </h2>
                <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={onOpenHistory}
                    className="h-8 bg-slate-800 text-xs text-slate-100 hover:bg-slate-700"
                >
                    <History className="mr-1.5 h-3.5 w-3.5" />
                    Hari Ini ({todayCount})
                </Button>
            </div>

            {/* Pelanggan Opsional */}
            <div className="relative shrink-0 border-b bg-muted/30 px-4 py-2.5">
                {selectedCustomer ? (
                    <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-1.5 text-xs dark:border-emerald-900 dark:bg-emerald-950/30">
                        <div className="flex min-w-0 items-center gap-2">
                            <User className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                            <span className="truncate font-semibold text-foreground">
                                {selectedCustomer.name}
                            </span>
                            <span className="font-mono text-muted-foreground">
                                ({selectedCustomer.phone})
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                setSelectedCustomer(null);
                                setCustQuery('');
                            }}
                            className="text-muted-foreground hover:text-destructive"
                            title="Hapus pelanggan"
                        >
                            <X className="h-3.5 w-3.5" />
                        </button>
                    </div>
                ) : (
                    <div className="relative">
                        <User className="absolute top-2 left-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Tautkan pelanggan (ketik no. HP — opsional)..."
                            className="h-8 bg-background pl-8 text-xs"
                            value={custQuery}
                            onChange={(e) => setCustQuery(e.target.value)}
                        />
                        {custSuggestions.length > 0 && (
                            <div className="absolute top-9 left-0 z-50 w-full overflow-hidden rounded-md border bg-popover shadow-md">
                                {custSuggestions.map((c) => (
                                    <button
                                        key={c.id}
                                        type="button"
                                        onClick={() => {
                                            setSelectedCustomer(c);
                                            setCustSuggestions([]);
                                            setCustQuery('');
                                        }}
                                        className="flex w-full items-center justify-between border-b px-3 py-2 text-left text-xs last:border-0 hover:bg-muted"
                                    >
                                        <span className="font-semibold text-foreground">{c.name}</span>
                                        <span className="font-mono text-muted-foreground">{c.phone}</span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Daftar Item */}
            <div className="custom-scrollbar flex-1 space-y-2.5 overflow-y-auto bg-muted/20 p-3.5">
                {cart.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center text-muted-foreground">
                        <ShoppingCart className="mb-3 h-12 w-12 opacity-25" />
                        <p className="text-sm font-medium">Keranjang masih kosong</p>
                        <p className="mt-0.5 text-xs">Klik produk atau sparepart di kiri untuk menambahkan</p>
                    </div>
                ) : (
                    cart.map((item) => (
                        <div
                            key={`${item.type}-${item.id}`}
                            className="flex items-center justify-between rounded-xl border bg-card p-3 shadow-xs"
                        >
                            <div className="min-w-0 flex-1 pr-3">
                                <h4 className="line-clamp-2 text-sm leading-tight font-semibold text-foreground">
                                    {item.name}
                                </h4>
                                <p className="mt-1 font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                                    {formatRupiah(item.price)}
                                </p>
                            </div>
                            <div className="flex shrink-0 flex-col items-end gap-2">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6 text-muted-foreground hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30"
                                    onClick={() => removeFromCart(item.id, item.type)}
                                >
                                    <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                                <div className="flex items-center gap-1 rounded-lg border bg-muted/50 p-0.5">
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="h-6 w-6 rounded-md"
                                        onClick={() => updateQuantity(item.id, item.type, -1)}
                                        disabled={item.quantity <= 1}
                                    >
                                        <Minus className="h-3 w-3" />
                                    </Button>
                                    <span className="w-7 text-center font-mono text-xs font-bold">
                                        {item.quantity}
                                    </span>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="h-6 w-6 rounded-md"
                                        onClick={() => updateQuantity(item.id, item.type, 1)}
                                        disabled={item.quantity >= item.maxStock}
                                    >
                                        <Plus className="h-3 w-3" />
                                    </Button>
                                </div>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* Ringkasan & Pembayaran */}
            <div className="shrink-0 space-y-3 border-t bg-background p-4 shadow-[0_-6px_24px_rgba(0,0,0,0.04)]">
                <div className="space-y-1.5 text-sm">
                    <div className="flex justify-between text-muted-foreground">
                        <span>Subtotal</span>
                        <span className="font-mono font-medium text-foreground">
                            {formatRupiah(totalAmount)}
                        </span>
                    </div>
                    <div className="flex items-center justify-between text-muted-foreground">
                        <span>Diskon (Rp)</span>
                        <Input
                            className="h-8 w-32 bg-muted/40 text-right font-mono text-sm"
                            value={discount === 0 ? '' : new Intl.NumberFormat('id-ID').format(discount)}
                            onChange={(e) => {
                                const clean = e.target.value.replace(/\D/g, '');
                                setDiscount(Number(clean));
                            }}
                            placeholder="0"
                        />
                    </div>
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                    <span className="text-base font-bold text-foreground">Total Akhir</span>
                    <span className="font-mono text-2xl font-black tracking-tight text-blue-600 dark:text-blue-400">
                        {formatRupiah(finalAmount)}
                    </span>
                </div>

                {/* Metode Pembayaran */}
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
                                onClick={() => handleMethodChange(opt.value)}
                                className={cn(
                                    'flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-semibold transition-colors',
                                    active
                                        ? 'border-primary bg-primary/10 text-primary'
                                        : 'border-input bg-background text-muted-foreground hover:bg-muted',
                                )}
                            >
                                <Icon className="h-3.5 w-3.5" />
                                {opt.label}
                            </button>
                        );
                    })}
                </div>

                {/* Nominal Bayar */}
                <div>
                    <div className="mb-1.5 flex items-center justify-between">
                        <Label className="text-xs font-semibold text-muted-foreground">
                            Nominal Bayar
                        </Label>
                        <div className="flex gap-1">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-6 px-2 text-xs"
                                onClick={() => setPaidAmount(finalAmount)}
                            >
                                Uang Pas
                            </Button>
                            {paymentMethod === 'cash' && (
                                <>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="h-6 px-2 text-xs"
                                        onClick={() => setPaidAmount(50000)}
                                    >
                                        50K
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        className="h-6 px-2 text-xs"
                                        onClick={() => setPaidAmount(100000)}
                                    >
                                        100K
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>
                    <div className="relative">
                        <Banknote className="absolute top-3 left-3 h-5 w-5 text-muted-foreground" />
                        <Input
                            className="h-12 rounded-xl bg-muted/40 pl-10 text-right font-mono text-xl font-bold"
                            value={
                                paidAmount === 0
                                    ? ''
                                    : new Intl.NumberFormat('id-ID').format(paidAmount)
                            }
                            onChange={(e) => {
                                const clean = e.target.value.replace(/\D/g, '');
                                setPaidAmount(Number(clean));
                            }}
                            placeholder="0"
                        />
                    </div>
                </div>

                <div className="flex items-center justify-between text-sm font-bold">
                    <span className="text-muted-foreground">Kembalian</span>
                    <span
                        className={cn(
                            'font-mono text-lg',
                            change > 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-muted-foreground',
                        )}
                    >
                        {formatRupiah(change)}
                    </span>
                </div>

                <Button
                    type="button"
                    className="h-12 w-full rounded-xl text-base font-bold shadow-md"
                    disabled={!isPaymentValid || processing}
                    onClick={handleCheckout}
                >
                    {processing ? (
                        'Memproses...'
                    ) : (
                        <>
                            <CreditCard className="mr-2 h-5 w-5" />
                            BAYAR SEKARANG (F2)
                        </>
                    )}
                </Button>
            </div>
        </div>
    );
}
