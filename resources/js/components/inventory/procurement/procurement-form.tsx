import { useForm } from '@inertiajs/react';
import axios from 'axios';
import { Banknote, CheckCircle2, CreditCard, Loader2, QrCode, Search } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import InputError from '@/components/ui/input-error';
import { Label } from '@/components/ui/label';

const formatNumberWithDots = (val: string) => {
    const clean = val.replace(/\D/g, '');
    return clean ? new Intl.NumberFormat('id-ID').format(Number(clean)) : '';
};

export function ProcurementForm({ onSuccess }: { onSuccess: () => void }) {
    const [searchQuery, setSearchQuery] = useState('');
    const [fetchedParts, setFetchedParts] = useState<any[]>([]);
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [selectedPartName, setSelectedPartName] = useState('');

    const { data, setData, post, processing, errors, reset } = useForm({
        spare_part_id: '',
        quantity: '1',
        new_purchase_price: '',
        new_selling_price: '',
        total_expense: '0',
        supplier_note: '',
        payment_method: 'cash' as 'cash' | 'transfer' | 'qris',
    });

    useEffect(() => {
        const delay = setTimeout(() => {
            if (searchQuery.trim() && searchQuery !== selectedPartName) {
                axios
                    .get(`/api/spare-parts/search?q=${encodeURIComponent(searchQuery)}`)
                    .then((res) => setFetchedParts(res.data))
                    .catch(() => setFetchedParts([]));
            } else if (!searchQuery.trim()) {
                setFetchedParts([]);
            }
        }, 250);
        return () => clearTimeout(delay);
    }, [searchQuery, selectedPartName]);

    const handlePartChange = (part: any) => {
        const purchase = Number(part.purchase_price ?? 0);
        const selling = Number(part.selling_price ?? 0);
        const qty = Number(data.quantity) || 1;

        setData({
            ...data,
            spare_part_id: String(part.id),
            new_purchase_price: String(purchase),
            new_selling_price: String(selling),
            total_expense: String(qty * purchase),
        });
        setSelectedPartName(part.name);
        setSearchQuery(part.name);
        setDropdownOpen(false);
    };

    const handleCalc = (key: 'quantity' | 'new_purchase_price', rawVal: string) => {
        const cleanVal = rawVal.replace(/\D/g, '');
        const qty = key === 'quantity' ? Number(cleanVal) : Number(data.quantity);
        const price = key === 'new_purchase_price' ? Number(cleanVal) : Number(data.new_purchase_price);

        setData({
            ...data,
            [key]: cleanVal,
            total_expense: String(qty * price),
        });
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/inventory/procurement', {
            preserveScroll: true,
            onSuccess: () => {
                reset();
                setSearchQuery('');
                setSelectedPartName('');
                onSuccess();
            },
        });
    };

    return (
        <form onSubmit={submit} className="space-y-4">
            <div className="relative grid gap-2">
                <Label>
                    Cari &amp; Pilih Sparepart <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                    <Search className="absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                    <Input
                        placeholder="Ketik nama barang atau SKU..."
                        className="pl-9"
                        value={searchQuery}
                        onChange={(e) => {
                            setSearchQuery(e.target.value);
                            setDropdownOpen(true);
                            if (data.spare_part_id) {
                                setData('spare_part_id', '');
                                setSelectedPartName('');
                            }
                        }}
                        onFocus={() => setDropdownOpen(true)}
                    />
                </div>
                {data.spare_part_id && (
                    <p className="flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Terpilih: {selectedPartName}
                    </p>
                )}
                <InputError message={errors.spare_part_id} />

                {dropdownOpen && fetchedParts.length > 0 && (
                    <div className="absolute top-16 z-50 max-h-[210px] w-full overflow-y-auto rounded-md border bg-popover shadow-md">
                        {fetchedParts.map((p) => (
                            <button
                                key={p.id}
                                type="button"
                                className="w-full border-b px-3 py-2 text-left text-sm last:border-0 hover:bg-muted"
                                onClick={() => handlePartChange(p)}
                            >
                                <div className="font-semibold text-foreground">{p.name}</div>
                                <div className="mt-0.5 flex flex-wrap gap-2 text-xs text-muted-foreground">
                                    <span>SKU: {p.sku || '-'}</span>
                                    <span>• Stok: {p.stock}</span>
                                    <span>
                                        • Modal: Rp{' '}
                                        {Number(p.purchase_price ?? 0).toLocaleString('id-ID')}
                                    </span>
                                </div>
                            </button>
                        ))}
                    </div>
                )}
            </div>

            <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                    <Label>
                        Jumlah Beli (Pcs) <span className="text-destructive">*</span>
                    </Label>
                    <Input
                        type="number"
                        min={1}
                        className="font-mono"
                        value={data.quantity}
                        onChange={(e) => handleCalc('quantity', e.target.value)}
                        required
                    />
                    <InputError message={errors.quantity} />
                </div>
                <div className="grid gap-2">
                    <Label>
                        Harga Beli / Pcs <span className="text-destructive">*</span>
                    </Label>
                    <div className="relative">
                        <span className="absolute top-2 left-3 text-xs text-muted-foreground">Rp</span>
                        <Input
                            className="pl-8 font-mono"
                            value={formatNumberWithDots(data.new_purchase_price)}
                            onChange={(e) => handleCalc('new_purchase_price', e.target.value)}
                            required
                        />
                    </div>
                    <InputError message={errors.new_purchase_price} />
                </div>
            </div>

            <div className="grid gap-2">
                <Label>
                    Harga Jual Baru / Pcs <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                    <span className="absolute top-2 left-3 text-xs text-muted-foreground">Rp</span>
                    <Input
                        className="pl-8 font-mono"
                        value={formatNumberWithDots(data.new_selling_price)}
                        onChange={(e) =>
                            setData('new_selling_price', e.target.value.replace(/\D/g, ''))
                        }
                        required
                    />
                </div>
                <InputError message={errors.new_selling_price} />
            </div>

            <div className="rounded-lg border bg-muted/50 p-3 text-center">
                <div className="text-xs text-muted-foreground">Total Pengeluaran Kas</div>
                <div className="mt-0.5 font-mono text-lg font-bold text-rose-600 dark:text-rose-400">
                    Rp {Number(data.total_expense || 0).toLocaleString('id-ID')}
                </div>
            </div>

            <div className="grid gap-2">
                <Label>Sumber Dana / Metode Bayar</Label>
                <div className="grid grid-cols-3 gap-2">
                    {[
                        { value: 'cash' as const, label: 'Tunai', icon: Banknote },
                        { value: 'transfer' as const, label: 'Transfer', icon: CreditCard },
                        { value: 'qris' as const, label: 'QRIS', icon: QrCode },
                    ].map((opt) => {
                        const Icon = opt.icon;
                        const active = data.payment_method === opt.value;
                        return (
                            <button
                                key={opt.value}
                                type="button"
                                onClick={() => setData('payment_method', opt.value)}
                                className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                                    active
                                        ? 'border-primary bg-primary/10 text-primary'
                                        : 'border-input bg-background text-muted-foreground hover:bg-muted'
                                }`}
                            >
                                <Icon className="h-3.5 w-3.5" />
                                {opt.label}
                            </button>
                        );
                    })}
                </div>
                <InputError message={errors.payment_method} />
            </div>

            <div className="grid gap-2">
                <Label>Catatan / Supplier (Opsional)</Label>
                <Input
                    value={data.supplier_note}
                    onChange={(e) => setData('supplier_note', e.target.value)}
                    placeholder="Cth: Toko Jaya Part / No. Nota 123"
                />
                <InputError message={errors.supplier_note} />
            </div>

            <Button className="w-full" disabled={processing || !data.spare_part_id}>
                {processing ? (
                    <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Memproses...
                    </>
                ) : (
                    'Catat Pengadaan & Tambah Stok'
                )}
            </Button>
        </form>
    );
}
