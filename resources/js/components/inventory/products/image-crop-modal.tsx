import { Crop, Loader2, Move, RotateCw, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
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
import { renderManualCrop4x3 } from '@/utils/image-crop';

interface ImageCropModalProps {
    open: boolean;
    imageSrc: string | null;
    fileName?: string;
    onClose: () => void;
    onApply: (result: { file: File; previewUrl: string }) => void;
}

export function ImageCropModal({
    open,
    imageSrc,
    fileName,
    onClose,
    onApply,
}: ImageCropModalProps) {
    const viewportRef = useRef<HTMLDivElement>(null);
    const dragRef = useRef<{
        pointerId: number;
        startX: number;
        startY: number;
        origOffsetX: number;
        origOffsetY: number;
    } | null>(null);

    const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
    const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({ w: 480, h: 360 });
    const [zoom, setZoom] = useState(1);
    const [rotation, setRotation] = useState(0);
    const [offset, setOffset] = useState({ x: 0, y: 0 });
    const [saving, setSaving] = useState(false);

    // Reset state setiap kali gambar baru dibuka
    useEffect(() => {
        if (!open) return;
        setZoom(1);
        setRotation(0);
        setOffset({ x: 0, y: 0 });
        setNaturalSize(null);
    }, [open, imageSrc]);

    // Ukur viewport responsif (HP & Desktop)
    useEffect(() => {
        if (!open) return;
        const measure = () => {
            if (!viewportRef.current) return;
            const rect = viewportRef.current.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
                setViewportSize({ w: rect.width, h: rect.height });
            }
        };

        const frame = requestAnimationFrame(measure);
        window.addEventListener('resize', measure);
        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener('resize', measure);
        };
    }, [open]);

    const getDisplayMetrics = useCallback(
        (z: number, rot: number) => {
            if (!naturalSize) {
                return { displayScale: 1, maxOffsetX: 0, maxOffsetY: 0 };
            }
            const normRot = ((rot % 360) + 360) % 360;
            const isRotated = normRot === 90 || normRot === 270;
            const rotW = isRotated ? naturalSize.h : naturalSize.w;
            const rotH = isRotated ? naturalSize.w : naturalSize.h;
            const baseScale = Math.max(viewportSize.w / rotW, viewportSize.h / rotH);
            const displayScale = baseScale * z;
            const maxOffsetX = Math.max(0, (rotW * displayScale - viewportSize.w) / 2);
            const maxOffsetY = Math.max(0, (rotH * displayScale - viewportSize.h) / 2);

            return { displayScale, maxOffsetX, maxOffsetY };
        },
        [naturalSize, viewportSize],
    );

    const clampOffset = useCallback(
        (x: number, y: number, z: number, rot: number) => {
            const { maxOffsetX, maxOffsetY } = getDisplayMetrics(z, rot);
            return {
                x: Math.max(-maxOffsetX, Math.min(maxOffsetX, x)),
                y: Math.max(-maxOffsetY, Math.min(maxOffsetY, y)),
            };
        },
        [getDisplayMetrics],
    );

    const handleZoomChange = (nextZoom: number) => {
        const clampedZoom = Math.max(1, Math.min(3, Number(nextZoom.toFixed(2))));
        setZoom(clampedZoom);
        setOffset((prev) => clampOffset(prev.x, prev.y, clampedZoom, rotation));
    };

    const handleRotate = () => {
        const nextRot = (rotation + 90) % 360;
        setRotation(nextRot);
        setOffset((prev) => clampOffset(prev.x, prev.y, zoom, nextRot));
    };

    const handleReset = () => {
        setZoom(1);
        setRotation(0);
        setOffset({ x: 0, y: 0 });
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        dragRef.current = {
            pointerId: e.pointerId,
            startX: e.clientX,
            startY: e.clientY,
            origOffsetX: offset.x,
            origOffsetY: offset.y,
        };
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!dragRef.current || dragRef.current.pointerId !== e.pointerId) return;
        const dx = e.clientX - dragRef.current.startX;
        const dy = e.clientY - dragRef.current.startY;
        setOffset(
            clampOffset(
                dragRef.current.origOffsetX + dx,
                dragRef.current.origOffsetY + dy,
                zoom,
                rotation,
            ),
        );
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
        if (dragRef.current?.pointerId === e.pointerId) {
            e.currentTarget.releasePointerCapture(e.pointerId);
            dragRef.current = null;
        }
    };

    const handleApply = async () => {
        if (!imageSrc || !viewportRef.current) return;
        const rect = viewportRef.current.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;

        setSaving(true);
        try {
            const result = await renderManualCrop4x3(imageSrc, {
                offsetX: offset.x,
                offsetY: offset.y,
                zoom,
                rotation,
                viewportWidth: rect.width,
                viewportHeight: rect.height,
                fileName,
            });
            onApply(result);
            onClose();
        } catch {
            toast.error('Gagal menerapkan crop gambar. Coba pilih ulang gambar.');
        } finally {
            setSaving(false);
        }
    };

    const { displayScale } = getDisplayMetrics(zoom, rotation);

    return (
        <Dialog open={open} onOpenChange={(val) => !val && !saving && onClose()}>
            <DialogContent className="sm:max-w-[540px]">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-base">
                        <Crop className="h-4 w-4 text-primary" />
                        Sesuaikan Crop Foto (4:3)
                    </DialogTitle>
                    <DialogDescription className="text-xs">
                        Geser foto untuk mengatur fokus unit laptop, atur zoom, atau putar jika posisi miring.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                    {/* Interactive 4:3 Viewport */}
                    <div
                        ref={viewportRef}
                        onPointerDown={handlePointerDown}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerUp}
                        onPointerCancel={handlePointerUp}
                        className="relative aspect-[4/3] w-full cursor-grab touch-none overflow-hidden rounded-xl border bg-slate-950 select-none active:cursor-grabbing"
                    >
                        {imageSrc && (
                            <img
                                src={imageSrc}
                                alt="Crop preview"
                                draggable={false}
                                crossOrigin="anonymous"
                                onLoad={(e) => {
                                    const img = e.currentTarget;
                                    setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
                                    if (viewportRef.current) {
                                        const rect = viewportRef.current.getBoundingClientRect();
                                        if (rect.width > 0 && rect.height > 0) {
                                            setViewportSize({ w: rect.width, h: rect.height });
                                        }
                                    }
                                }}
                                style={
                                    naturalSize
                                        ? {
                                              position: 'absolute',
                                              left: '50%',
                                              top: '50%',
                                              width: `${naturalSize.w}px`,
                                              height: `${naturalSize.h}px`,
                                              maxWidth: 'none',
                                              maxHeight: 'none',
                                              transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px)) rotate(${rotation}deg) scale(${displayScale})`,
                                              transformOrigin: 'center center',
                                          }
                                        : { opacity: 0 }
                                }
                            />
                        )}

                        {/* Rule-of-thirds overlay */}
                        <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                            {Array.from({ length: 9 }).map((_, idx) => (
                                <div key={idx} className="border border-white/15" />
                            ))}
                        </div>

                        <div className="pointer-events-none absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white/90 backdrop-blur-sm">
                            <Move className="h-3 w-3" />
                            Geser untuk posisikan
                        </div>
                    </div>

                    {/* Controls */}
                    <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
                        <div className="flex items-center gap-2">
                            <Button
                                type="button"
                                size="icon"
                                variant="outline"
                                className="h-8 w-8 shrink-0"
                                onClick={() => handleZoomChange(zoom - 0.15)}
                                disabled={zoom <= 1}
                            >
                                <ZoomOut className="h-3.5 w-3.5" />
                            </Button>
                            <input
                                type="range"
                                min={1}
                                max={3}
                                step={0.02}
                                value={zoom}
                                onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
                                aria-label="Zoom gambar"
                                className="h-2 flex-1 cursor-pointer accent-primary"
                            />
                            <Button
                                type="button"
                                size="icon"
                                variant="outline"
                                className="h-8 w-8 shrink-0"
                                onClick={() => handleZoomChange(zoom + 0.15)}
                                disabled={zoom >= 3}
                            >
                                <ZoomIn className="h-3.5 w-3.5" />
                            </Button>
                            <span className="w-11 text-right font-mono text-xs text-muted-foreground">
                                {Math.round(zoom * 100)}%
                            </span>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                                <Button type="button" size="sm" variant="outline" onClick={handleRotate}>
                                    <RotateCw className="mr-1.5 h-3.5 w-3.5" />
                                    Putar 90°
                                </Button>
                                <Button type="button" size="sm" variant="ghost" onClick={handleReset}>
                                    <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                                    Reset
                                </Button>
                            </div>
                            <span className="text-xs text-muted-foreground">
                                Output: 1200×900 WebP
                            </span>
                        </div>
                    </div>
                </div>

                <DialogFooter className="gap-2 sm:gap-0">
                    <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
                        Batal
                    </Button>
                    <Button type="button" onClick={handleApply} disabled={saving || !naturalSize}>
                        {saving ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Memproses...
                            </>
                        ) : (
                            'Terapkan Crop'
                        )}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

