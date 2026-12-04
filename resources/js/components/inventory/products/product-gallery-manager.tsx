import {
    ArrowLeft,
    ArrowRight,
    Crop,
    ImagePlus,
    Loader2,
    Star,
    Trash2,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { autoCropImageTo4x3 } from '@/utils/image-crop';
import { ImageCropModal } from './image-crop-modal';

export const MAX_PRODUCT_IMAGES = 8;

const ANGLE_PRESETS = [
    'Tampak Depan',
    'Keyboard & Trackpad',
    'Layar Menyala',
    'Port Samping Kiri',
    'Port Samping Kanan',
    'Body Belakang',
    'Kelengkapan',
    'Detail Minus',
];

export interface GalleryDraftItem {
    key: string;
    existingId?: number;
    file?: File;
    sourceUrl: string;
    previewUrl: string;
    caption: string;
    is_primary: boolean;
}

interface ProductGalleryManagerProps {
    items: GalleryDraftItem[];
    onChange: (items: GalleryDraftItem[]) => void;
    error?: string;
}

export function ProductGalleryManager({ items, onChange, error }: ProductGalleryManagerProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [processingUpload, setProcessingUpload] = useState(false);
    const [isDraggingOver, setIsDraggingOver] = useState(false);
    const [croppingKey, setCroppingKey] = useState<string | null>(null);

    const remainingSlots = Math.max(0, MAX_PRODUCT_IMAGES - items.length);

    const processFiles = async (fileList: FileList | File[]) => {
        const incoming = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
        if (incoming.length === 0) {
            toast.error('Pilih file gambar (JPG, PNG, atau WebP).');
            return;
        }

        if (remainingSlots <= 0) {
            toast.warning(`Maksimal ${MAX_PRODUCT_IMAGES} foto per unit laptop.`);
            return;
        }

        const accepted = incoming.slice(0, remainingSlots);
        if (incoming.length > remainingSlots) {
            toast.warning(
                `Hanya ${remainingSlots} foto pertama yang ditambahkan (maks ${MAX_PRODUCT_IMAGES} foto).`,
            );
        }

        setProcessingUpload(true);
        try {
            const processed: GalleryDraftItem[] = [];
            for (let i = 0; i < accepted.length; i++) {
                const rawFile = accepted[i];
                const { file, previewUrl, sourceUrl } = await autoCropImageTo4x3(rawFile);
                const nextIndex = items.length + i;
                processed.push({
                    key: `new-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
                    file,
                    sourceUrl,
                    previewUrl,
                    caption: ANGLE_PRESETS[nextIndex] ?? '',
                    is_primary: items.length === 0 && i === 0,
                });
            }

            onChange([...items, ...processed]);
        } catch {
            toast.error('Sebagian foto gagal diproses. Pastikan format gambar valid.');
        } finally {
            setProcessingUpload(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        }
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDraggingOver(false);
        if (e.dataTransfer.files?.length) {
            void processFiles(e.dataTransfer.files);
        }
    };

    const handleSetPrimary = (key: string) => {
        const next = items.map((item) => ({
            ...item,
            is_primary: item.key === key,
        }));
        onChange(next);
    };

    const handleMove = (index: number, direction: -1 | 1) => {
        const target = index + direction;
        if (target < 0 || target >= items.length) return;
        const next = [...items];
        const [moved] = next.splice(index, 1);
        next.splice(target, 0, moved);
        onChange(next);
    };

    const handleRemove = (key: string) => {
        const filtered = items.filter((item) => item.key !== key);
        if (filtered.length > 0 && !filtered.some((item) => item.is_primary)) {
            filtered[0] = { ...filtered[0], is_primary: true };
        }
        onChange(filtered);
    };

    const handleCaptionChange = (key: string, caption: string) => {
        onChange(items.map((item) => (item.key === key ? { ...item, caption } : item)));
    };

    const croppingItem = items.find((item) => item.key === croppingKey) ?? null;

    const handleApplyCrop = ({ file, previewUrl }: { file: File; previewUrl: string }) => {
        if (!croppingKey) return;
        onChange(
            items.map((item) =>
                item.key === croppingKey
                    ? {
                          ...item,
                          // Bila foto lama di-crop ulang, jadikan file baru agar backend mengganti file lama secara bersih
                          existingId: undefined,
                          file,
                          previewUrl,
                      }
                    : item,
            ),
        );
    };

    return (
        <TooltipProvider>
            <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <p className="text-sm font-semibold text-foreground">
                            Galeri Foto Unit ({items.length}/{MAX_PRODUCT_IMAGES})
                        </p>
                        <p className="text-xs text-muted-foreground">
                            Auto-crop 4:3 &amp; WebP saat upload. Klik icon crop untuk sesuaikan posisi, atau bintang untuk foto cover.
                        </p>
                    </div>
                    {remainingSlots > 0 && (
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={processingUpload}
                            onClick={() => fileInputRef.current?.click()}
                        >
                            {processingUpload ? (
                                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                            ) : (
                                <ImagePlus className="mr-1.5 h-3.5 w-3.5" />
                            )}
                            Tambah Foto
                        </Button>
                    )}
                </div>

                <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept="image/png,image/jpeg,image/jpg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                        if (e.target.files?.length) {
                            void processFiles(e.target.files);
                        }
                    }}
                />

                {/* Empty / Dropzone */}
                {items.length === 0 ? (
                    <div
                        role="button"
                        tabIndex={0}
                        onClick={() => !processingUpload && fileInputRef.current?.click()}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                fileInputRef.current?.click();
                            }
                        }}
                        onDragOver={(e) => {
                            e.preventDefault();
                            setIsDraggingOver(true);
                        }}
                        onDragLeave={() => setIsDraggingOver(false)}
                        onDrop={handleDrop}
                        className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors ${
                            isDraggingOver
                                ? 'border-primary bg-primary/5'
                                : 'border-muted-foreground/25 bg-muted/20 hover:border-primary/50 hover:bg-muted/40'
                        }`}
                    >
                        {processingUpload ? (
                            <>
                                <Loader2 className="mb-2 h-8 w-8 animate-spin text-primary" />
                                <p className="text-sm font-medium text-foreground">
                                    Memproses &amp; auto-crop 4:3...
                                </p>
                            </>
                        ) : (
                            <>
                                <ImagePlus className="mb-2 h-8 w-8 text-muted-foreground" />
                                <p className="text-sm font-medium text-foreground">
                                    Klik atau seret hingga {MAX_PRODUCT_IMAGES} foto laptop dari berbagai angle
                                </p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                    Depan, keyboard, layar, port samping, belakang, atau detail minus (JPG/PNG/WebP)
                                </p>
                            </>
                        )}
                    </div>
                ) : (
                    <div
                        onDragOver={(e) => {
                            e.preventDefault();
                            setIsDraggingOver(true);
                        }}
                        onDragLeave={() => setIsDraggingOver(false)}
                        onDrop={handleDrop}
                        className={`rounded-xl border p-3 transition-colors ${
                            isDraggingOver ? 'border-primary bg-primary/5' : 'bg-muted/20'
                        }`}
                    >
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                            {items.map((item, idx) => (
                                <div
                                    key={item.key}
                                    className={`flex flex-col overflow-hidden rounded-lg border bg-card shadow-xs ${
                                        item.is_primary ? 'ring-2 ring-primary' : ''
                                    }`}
                                >
                                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
                                        <img
                                            src={item.previewUrl}
                                            alt={item.caption || `Foto ${idx + 1}`}
                                            className="h-full w-full object-cover"
                                        />
                                        {item.is_primary && (
                                            <Badge className="absolute top-1.5 left-1.5 gap-1 px-1.5 py-0.5 text-xs">
                                                <Star className="h-3 w-3 fill-current" />
                                                Cover
                                            </Badge>
                                        )}
                                        <span className="absolute right-1.5 bottom-1.5 rounded bg-black/65 px-1.5 py-0.5 font-mono text-xs text-white">
                                            #{idx + 1}
                                        </span>
                                    </div>

                                    {/* Label angle */}
                                    <div className="p-1.5">
                                        <Input
                                            value={item.caption}
                                            onChange={(e) => handleCaptionChange(item.key, e.target.value)}
                                            placeholder="Label angle..."
                                            list="product-angle-presets"
                                            maxLength={80}
                                            className="h-7 px-2 text-xs"
                                        />
                                    </div>

                                    {/* Action bar (selalu terlihat, ramah mobile & desktop) */}
                                    <div className="flex items-center justify-between border-t bg-muted/40 px-1 py-1">
                                        <div className="flex items-center gap-0.5">
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <Button
                                                        type="button"
                                                        size="icon"
                                                        variant="ghost"
                                                        className={`h-7 w-7 ${
                                                            item.is_primary
                                                                ? 'text-amber-500'
                                                                : 'text-muted-foreground hover:text-amber-500'
                                                        }`}
                                                        onClick={() => handleSetPrimary(item.key)}
                                                    >
                                                        <Star
                                                            className={`h-3.5 w-3.5 ${
                                                                item.is_primary ? 'fill-current' : ''
                                                            }`}
                                                        />
                                                    </Button>
                                                </TooltipTrigger>
                                                <TooltipContent className="text-xs">
                                                    Jadikan Foto Cover
                                                </TooltipContent>
                                            </Tooltip>

                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <Button
                                                        type="button"
                                                        size="icon"
                                                        variant="ghost"
                                                        className="h-7 w-7 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                                                        onClick={() => setCroppingKey(item.key)}
                                                    >
                                                        <Crop className="h-3.5 w-3.5" />
                                                    </Button>
                                                </TooltipTrigger>
                                                <TooltipContent className="text-xs">
                                                    Sesuaikan Crop 4:3
                                                </TooltipContent>
                                            </Tooltip>
                                        </div>

                                        <div className="flex items-center gap-0.5">
                                            <Button
                                                type="button"
                                                size="icon"
                                                variant="ghost"
                                                className="h-7 w-7 text-muted-foreground"
                                                disabled={idx === 0}
                                                onClick={() => handleMove(idx, -1)}
                                                aria-label="Geser ke kiri"
                                            >
                                                <ArrowLeft className="h-3.5 w-3.5" />
                                            </Button>
                                            <Button
                                                type="button"
                                                size="icon"
                                                variant="ghost"
                                                className="h-7 w-7 text-muted-foreground"
                                                disabled={idx === items.length - 1}
                                                onClick={() => handleMove(idx, 1)}
                                                aria-label="Geser ke kanan"
                                            >
                                                <ArrowRight className="h-3.5 w-3.5" />
                                            </Button>
                                            <Tooltip>
                                                <TooltipTrigger asChild>
                                                    <Button
                                                        type="button"
                                                        size="icon"
                                                        variant="ghost"
                                                        className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                                        onClick={() => handleRemove(item.key)}
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </Button>
                                                </TooltipTrigger>
                                                <TooltipContent className="text-xs">
                                                    Hapus Foto
                                                </TooltipContent>
                                            </Tooltip>
                                        </div>
                                    </div>
                                </div>
                            ))}

                            {/* Slot Tambah Cepat */}
                            {remainingSlots > 0 && (
                                <button
                                    type="button"
                                    disabled={processingUpload}
                                    onClick={() => fileInputRef.current?.click()}
                                    className="flex min-h-[140px] flex-col items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/25 bg-background/60 p-3 text-center text-xs text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
                                >
                                    {processingUpload ? (
                                        <Loader2 className="mb-1.5 h-5 w-5 animate-spin text-primary" />
                                    ) : (
                                        <ImagePlus className="mb-1.5 h-5 w-5" />
                                    )}
                                    <span>Tambah Angle</span>
                                    <span className="mt-0.5 text-xs opacity-75">
                                        Sisa {remainingSlots}
                                    </span>
                                </button>
                            )}
                        </div>
                    </div>
                )}

                <datalist id="product-angle-presets">
                    {ANGLE_PRESETS.map((preset) => (
                        <option key={preset} value={preset} />
                    ))}
                </datalist>

                {error && <p className="text-xs text-destructive">{error}</p>}
            </div>

            <ImageCropModal
                open={Boolean(croppingItem)}
                imageSrc={croppingItem?.sourceUrl ?? null}
                fileName={croppingItem?.caption || 'laptop'}
                onClose={() => setCroppingKey(null)}
                onApply={handleApplyCrop}
            />
        </TooltipProvider>
    );
}

