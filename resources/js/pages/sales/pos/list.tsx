import { Head, router } from '@inertiajs/react';
import axios from 'axios';
import { History, Printer, TrendingUp } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { PaymentModal } from '@/components/sales/pos/payment-modal';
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
import Heading from '@/components/ui/heading';
import AppLayout from '@/layouts/app-layout';
import type {
    CartItem,
    PosInvoiceData,
    PosPageProps,
    PosProduct,
    PosSparepart,
} from '@/types/pos';

export default function PosIndex({ todayTransactions = [], storeInfo }: PosPageProps) {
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

    const [isPaymentOpen, setIsPaymentOpen] = useState(false);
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
    const totalItems = useMemo(
        () => cart.reduce((sum, item) => sum + item.quantity, 0),
        [cart],
    );
    const finalAmount = Math.max(0, totalAmount - discount);
    const change = Math.max(0, paidAmount - finalAmount);
    const isPaymentValid = paidAmount >= finalAmount && cart.length > 0;

    const todayRevenue = useMemo(
        () => todayTransactions.reduce((sum, tx) => sum + Number(tx.final_amount || 0), 0),
        [todayTransactions],
    );

    // Clamp diskon otomatis & reset saat keranjang kosong
    useEffect(() => {
        if (cart.length === 0) {
            if (discount !== 0) setDiscount(0);
            if (paidAmount !== 0) setPaidAmount(0);
        } else if (discount > totalAmount) {
            setDiscount(totalAmount);
        }
    }, [cart.length, totalAmount, discount, paidAmount]);

    // Samakan nominal bayar otomatis untuk metode non-tunai (Transfer/QRIS)
    useEffect(() => {
        if (paymentMethod !== 'cash') {
            setPaidAmount(finalAmount);
        }
    }, [finalAmount, paymentMethod]);

    // Dengarkan event flash Inertia untuk menampilkan Struk & refresh katalog pasca checkout
    useEffect(() => {
        return router.on('flash', (event) => {
            const flashData = (event as CustomEvent).detail?.flash;
            const invoice = flashData?.invoice_data as PosInvoiceData | undefined;
            if (invoice) {
                setIsPaymentOpen(false);
                setReceiptData(invoice);
                setIsReceiptOpen(true);
                setCart([]);
                setDiscount(0);
                setPaidAmount(0);
                setPaymentMethod('cash');
                setSelectedCustomer(null);
                setSearchQuery('');
                setRefreshKey((k) => k + 1);
            }
        });
    }, []);

    // Fetch katalog barang secara asinkron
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

    const handleOpenPayment = useCallback(() => {
        if (cart.length === 0) {
            toast.info('Pilih minimal 1 barang terlebih dahulu.');
            return;
        }
        // Default nominal bayar ke Uang Pas agar kasir tinggal tekan Enter jika pas
        setPaidAmount(finalAmount);
        setIsPaymentOpen(true);
    }, [cart.length, finalAmount]);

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

    // Keyboard Shortcuts Global (Standar Kasir POS)
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (isReceiptOpen || isHistoryOpen || isPaymentOpen) return;

            if (e.key === 'F1') {
                e.preventDefault();
                document.getElementById('pos-search-input')?.focus();
            } else if (e.key === 'F2' || e.key === 'F4') {
                e.preventDefault();
                handleOpenPayment();
            } else if (e.key === 'Escape') {
                const activeEl = document.activeElement as HTMLElement | null;
                const isTyping =
                    activeEl &&
                    (activeEl.tagName === 'INPUT' ||
                        activeEl.tagName === 'TEXTAREA' ||
                        activeEl.isContentEditable);

                if (isTyping) {
                    activeEl.blur();
                    if (activeEl.id === 'pos-search-input') {
                        setSearchQuery('');
                    }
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
    }, [cart.length, isReceiptOpen, isHistoryOpen, isPaymentOpen, handleOpenPayment]);

    const addToCart = (item: PosProduct | PosSparepart) => {
        if (item.type === 'sparepart' && !item.is_always_indent && item.stock <= 0) {
            toast.error(`Stok ${item.name} sedang kosong (0).`);
            return;
        }

        setCart((prev) => {
            const existing = prev.find((i) => i.id === item.id && i.type === item.type);

            if (item.type === 'product') {
                if (existing) {
                    toast.info('Laptop ini sudah ada di pesanan.');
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

    const clearCart = () => {
        setCart([]);
        setDiscount(0);
        setPaidAmount(0);
    };

    const formatRupiah = (amount: number) =>
        new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            maximumFractionDigits: 0,
        }).format(amount);

    return (
        <>
            <Head title="Kasir Retail (POS)" />
            <div className="flex flex-col gap-4 p-4 md:p-6 lg:h-[calc(100vh-4.5rem)] lg:min-h-[560px]">
                {/* Header Standar + Ringkasan Omzet Hari Ini */}
                <div className="flex shrink-0 flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <Heading
                        title="Kasir Retail (POS)"
                        description="Pilih barang di kiri, atur pesanan di kanan, lalu tekan F2 atau klik Bayar."
                    />
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="inline-flex h-8 items-center gap-2 rounded-lg border bg-card px-3 text-xs shadow-2xs">
                            <TrendingUp className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span className="text-muted-foreground">Omzet Hari Ini:</span>
                            <span className="font-mono font-bold text-foreground">
                                {formatRupiah(todayRevenue)}
                            </span>
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setIsHistoryOpen(true)}
                        >
                            <History className="mr-2 h-4 w-4" />
                            Riwayat ({todayTransactions.length})
                        </Button>
                    </div>
                </div>

                {/* Split Workspace 2 Panel Standar POS */}
                <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row">
                    <PosCatalog
                        searchQuery={searchQuery}
                        setSearchQuery={setSearchQuery}
                        filteredProducts={filteredProducts}
                        filteredSpareparts={filteredSpareparts}
                        cart={cart}
                        addToCart={addToCart}
                    />

                    <PosCart
                        cart={cart}
                        updateQuantity={updateQuantity}
                        removeFromCart={removeFromCart}
                        clearCart={clearCart}
                        totalAmount={totalAmount}
                        discount={discount}
                        setDiscount={setDiscount}
                        finalAmount={finalAmount}
                        selectedCustomer={selectedCustomer}
                        setSelectedCustomer={setSelectedCustomer}
                        onOpenPayment={handleOpenPayment}
                        processing={processing}
                    />
                </div>

                {/* Modal Pembayaran Kasir */}
                <PaymentModal
                    isOpen={isPaymentOpen}
                    onClose={() => setIsPaymentOpen(false)}
                    itemCount={totalItems}
                    customerName={selectedCustomer?.name ?? 'Pelanggan Umum'}
                    totalAmount={totalAmount}
                    discount={discount}
                    finalAmount={finalAmount}
                    paidAmount={paidAmount}
                    setPaidAmount={setPaidAmount}
                    paymentMethod={paymentMethod}
                    setPaymentMethod={setPaymentMethod}
                    change={change}
                    isPaymentValid={isPaymentValid}
                    processing={processing}
                    onConfirm={handleCheckout}
                />

                {/* Modal Struk Pembayaran */}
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
