import { Head, router, usePage } from '@inertiajs/react';
import axios from 'axios';
import { History, Printer } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { PosCart } from '@/components/sales/pos/pos-cart';
import { PosCatalog } from '@/components/sales/pos/pos-catalog';
import { ReceiptModal } from '@/components/sales/pos/receipt-modal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import AppLayout from '@/layouts/app-layout';
import type {
    CartItem,
    PosInvoiceData,
    PosPageProps,
    PosProduct,
    PosSparepart,
} from '@/types/pos';

export default function PosIndex({
    todayTransactions = [],
    storeInfo,
}: PosPageProps) {
    const { flash } = usePage<any>().props;

    const [searchQuery, setSearchQuery] = useState('');
    const [refreshKey, setRefreshKey] = useState(0);
    const [cart, setCart] = useState<CartItem[]>([]);
    const [discount, setDiscount] = useState<number>(0);
    const [paidAmount, setPaidAmount] = useState<number>(0);
    const [paymentMethod, setPaymentMethod] = useState<'cash' | 'transfer' | 'qris'>('cash');
    const [selectedCustomer, setSelectedCustomer] = useState<{
        id: number;
        name: string;
        phone: string;
    } | null>(null);
    const [processing, setProcessing] = useState(false);

    const [receiptData, setReceiptData] = useState<PosInvoiceData | null>(null);
    const [isReceiptOpen, setIsReceiptOpen] = useState(false);
    const [isHistoryOpen, setIsHistoryOpen] = useState(false);

    const [filteredProducts, setFilteredProducts] = useState<PosProduct[]>([]);
    const [filteredSpareparts, setFilteredSpareparts] = useState<PosSparepart[]>([]);

    // Perhitungan otomatis
    const totalAmount = useMemo(
        () => cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
        [cart],
    );
    const finalAmount = Math.max(0, totalAmount - discount);
    const change = Math.max(0, paidAmount - finalAmount);
    const isPaymentValid = paidAmount >= finalAmount && cart.length > 0;

    // Otomatis samakan nominal bayar jika non-tunai (Transfer/QRIS) dan total berubah
    useEffect(() => {
        if (paymentMethod !== 'cash') {
            setPaidAmount(finalAmount);
        }
    }, [finalAmount, paymentMethod]);

    // Menangani Flash Message dan Data Invoice
    useEffect(() => {
        if (flash?.invoice_data) {
            setReceiptData(flash.invoice_data);
            setIsReceiptOpen(true);
            setCart([]);
            setDiscount(0);
            setPaidAmount(0);
            setPaymentMethod('cash');
            setSelectedCustomer(null);
            setSearchQuery('');
            // Refresh stok & hilangkan laptop terjual dari katalog POS
            setRefreshKey((k) => k + 1);
        }
        if (flash?.toast) {
            const { type, message } = flash.toast;
            if (type && type in toast && typeof (toast as any)[type] === 'function') {
                (toast as any)[type](message);
            } else {
                toast(message);
            }
        }
    }, [flash]);

    // Fetch barang secara asinkron
    useEffect(() => {
        const fetchItems = async () => {
            try {
                const [prodRes, spareRes] = await Promise.all([
                    axios.get(`/api/products/search?q=${encodeURIComponent(searchQuery)}`),
                    axios.get(`/api/spare-parts/search?q=${encodeURIComponent(searchQuery)}`),
                ]);
                setFilteredProducts(prodRes.data);
                setFilteredSpareparts(spareRes.data);
            } catch (error) {
                console.error('Gagal memuat barang', error);
            }
        };

        const timeoutId = setTimeout(fetchItems, 250);
        return () => clearTimeout(timeoutId);
    }, [searchQuery, refreshKey]);

    const handleCheckout = useCallback(() => {
        if (!isPaymentValid || processing) return;

        setProcessing(true);
        router.post(
            '/sales/pos',
            {
                customer_id: selectedCustomer?.id ?? null,
                cart_items: cart,
                total_amount: totalAmount,
                discount,
                final_amount: finalAmount,
                paid_amount: paidAmount,
                payment_method: paymentMethod,
            },
            {
                preserveState: true,
                onFinish: () => setProcessing(false),
            },
        );
    }, [
        isPaymentValid,
        processing,
        selectedCustomer,
        cart,
        totalAmount,
        discount,
        finalAmount,
        paidAmount,
        paymentMethod,
    ]);

    // Keyboard Shortcuts Global (bebas stale closure)
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (isReceiptOpen || isHistoryOpen) return;

            if (e.key === 'F1') {
                e.preventDefault();
                document.getElementById('pos-search-input')?.focus();
            } else if (e.key === 'F2' || e.key === 'F4') {
                e.preventDefault();
                handleCheckout();
            } else if (e.key === 'Escape') {
                const searchInput = document.getElementById('pos-search-input');
                if (document.activeElement === searchInput) {
                    searchInput?.blur();
                    setSearchQuery('');
                } else if (cart.length > 0) {
                    setCart([]);
                    setDiscount(0);
                    setPaidAmount(0);
                    toast.info('Keranjang dikosongkan.');
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [cart.length, isReceiptOpen, isHistoryOpen, handleCheckout]);

    const addToCart = (item: PosProduct | PosSparepart) => {
        if (item.type === 'sparepart' && !item.is_always_indent && item.stock <= 0) {
            toast.error(`Stok ${item.name} sedang kosong (0).`);
            return;
        }

        setCart((prev) => {
            const existing = prev.find((i) => i.id === item.id && i.type === item.type);

            if (item.type === 'product') {
                if (existing) {
                    toast.info('Laptop ini sudah ada di keranjang.');
                    return prev;
                }
                return [
                    ...prev,
                    {
                        id: item.id,
                        type: 'product',
                        name: item.name,
                        price: Number(item.selling_price),
                        quantity: 1,
                        maxStock: 1,
                    },
                ];
            }

            if (item.type === 'sparepart') {
                const maxStock = item.is_always_indent ? 99 : item.stock;
                if (existing) {
                    if (existing.quantity >= maxStock) {
                        toast.error('Gagal: Stok tidak mencukupi.');
                        return prev;
                    }
                    return prev.map((i) =>
                        i.id === item.id && i.type === 'sparepart'
                            ? { ...i, quantity: i.quantity + 1 }
                            : i,
                    );
                }
                return [
                    ...prev,
                    {
                        id: item.id,
                        type: 'sparepart',
                        name: item.name,
                        price: Number(item.selling_price),
                        quantity: 1,
                        maxStock,
                    },
                ];
            }
            return prev;
        });
    };

    const updateQuantity = (id: number, type: 'product' | 'sparepart', delta: number) => {
        setCart((prev) =>
            prev.map((item) => {
                if (item.id === id && item.type === type) {
                    const newQty = item.quantity + delta;
                    if (newQty > 0 && newQty <= item.maxStock) {
                        return { ...item, quantity: newQty };
                    }
                }
                return item;
            }),
        );
    };

    const removeFromCart = (id: number, type: 'product' | 'sparepart') => {
        setCart((prev) => prev.filter((item) => !(item.id === id && item.type === type)));
    };

    const formatRupiah = (amount: number) =>
        new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0,
        }).format(amount);

    return (
        <>
            <Head title="Mesin Kasir (POS)" />
            <div className="flex h-[calc(100vh-4rem)] w-full flex-col overflow-hidden bg-slate-100 md:h-screen lg:flex-row dark:bg-slate-950">
                <PosCatalog
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                    filteredProducts={filteredProducts}
                    filteredSpareparts={filteredSpareparts}
                    addToCart={addToCart}
                />

                <PosCart
                    cart={cart}
                    updateQuantity={updateQuantity}
                    removeFromCart={removeFromCart}
                    totalAmount={totalAmount}
                    discount={discount}
                    setDiscount={setDiscount}
                    finalAmount={finalAmount}
                    paidAmount={paidAmount}
                    setPaidAmount={setPaidAmount}
                    paymentMethod={paymentMethod}
                    setPaymentMethod={setPaymentMethod}
                    selectedCustomer={selectedCustomer}
                    setSelectedCustomer={setSelectedCustomer}
                    change={change}
                    isPaymentValid={isPaymentValid}
                    handleCheckout={handleCheckout}
                    processing={processing}
                    todayCount={todayTransactions.length}
                    onOpenHistory={() => setIsHistoryOpen(true)}
                />

                <ReceiptModal
                    isOpen={isReceiptOpen}
                    onClose={() => setIsReceiptOpen(false)}
                    invoice={receiptData}
                    storeInfo={storeInfo}
                />

                {/* Modal Riwayat Transaksi Hari Ini (Cetak Ulang Struk) */}
                <Dialog open={isHistoryOpen} onOpenChange={setIsHistoryOpen}>
                    <DialogContent className="flex max-h-[85vh] flex-col overflow-hidden sm:max-w-[600px]">
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2 text-base">
                                <History className="h-4 w-4 text-primary" />
                                Riwayat Penjualan POS Hari Ini
                            </DialogTitle>
                            <DialogDescription className="text-xs">
                                Klik tombol cetak untuk membuka kembali struk transaksi hari ini.
                            </DialogDescription>
                        </DialogHeader>

                        <div className="flex-1 space-y-2.5 overflow-y-auto py-2">
                            {todayTransactions.length === 0 ? (
                                <p className="py-10 text-center text-sm text-muted-foreground">
                                    Belum ada transaksi POS hari ini.
                                </p>
                            ) : (
                                todayTransactions.map((tx) => (
                                    <div
                                        key={tx.invoice_number}
                                        className="flex items-center justify-between gap-3 rounded-lg border p-3"
                                    >
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="font-mono text-sm font-semibold">
                                                    {tx.invoice_number}
                                                </span>
                                                <Badge variant="outline" className="text-xs uppercase">
                                                    {tx.payment_method}
                                                </Badge>
                                            </div>
                                            <div className="mt-0.5 text-xs text-muted-foreground">
                                                {tx.date} • {tx.customer_name} • {tx.items.length} item
                                            </div>
                                        </div>
                                        <div className="flex shrink-0 items-center gap-2">
                                            <span className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400">
                                                {formatRupiah(tx.final_amount)}
                                            </span>
                                            <Button
                                                type="button"
                                                size="icon"
                                                variant="outline"
                                                className="h-8 w-8"
                                                onClick={() => {
                                                    setIsHistoryOpen(false);
                                                    setReceiptData(tx);
                                                    setIsReceiptOpen(true);
                                                }}
                                            >
                                                <Printer className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </DialogContent>
                </Dialog>
            </div>
        </>
    );
}

PosIndex.layout = (page: React.ReactNode) => (
    <AppLayout
        breadcrumbs={[
            { title: 'Transaksi', href: '/sales/pos' },
            { title: 'Kasir POS', href: '/sales/pos' },
        ]}
    >
        {page}
    </AppLayout>
);
