import useEmblaCarousel from 'embla-carousel-react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Expand, Laptop, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import type { LandingProductImage } from '@/types/landing';

interface ProductGalleryCarouselProps {
    images: LandingProductImage[];
    productName: string;
}

export function ProductGalleryCarousel({ images, productName }: ProductGalleryCarouselProps) {
    const [selectedIndex, setSelectedIndex] = useState(0);
    const [lightboxOpen, setLightboxOpen] = useState(false);
    const touchStartX = useRef<number | null>(null);

    const [emblaRef, emblaApi] = useEmblaCarousel({ loop: images.length > 1 });
    const [thumbRef, thumbApi] = useEmblaCarousel({
        containScroll: 'keepSnaps',
        dragFree: true,
    });

    // Reset slide saat daftar gambar berubah (misal pindah unit dari rekomendasi)
    useEffect(() => {
        setSelectedIndex(0);
        setLightboxOpen(false);
        emblaApi?.scrollTo(0, true);
    }, [images, emblaApi]);

    const onSelect = useCallback(() => {
        if (!emblaApi) return;
        const idx = emblaApi.selectedScrollSnap();
        setSelectedIndex(idx);
        thumbApi?.scrollTo(idx);
    }, [emblaApi, thumbApi]);

    useEffect(() => {
        if (!emblaApi) return;
        onSelect();
        emblaApi.on('select', onSelect);
        emblaApi.on('reInit', onSelect);
        return () => {
            emblaApi.off('select', onSelect);
            emblaApi.off('reInit', onSelect);
        };
    }, [emblaApi, onSelect]);

    const scrollPrev = useCallback(() => {
        if (images.length <= 1) return;
        if (emblaApi) {
            emblaApi.scrollPrev();
        } else {
            setSelectedIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
        }
    }, [emblaApi, images.length]);

    const scrollNext = useCallback(() => {
        if (images.length <= 1) return;
        if (emblaApi) {
            emblaApi.scrollNext();
        } else {
            setSelectedIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
        }
    }, [emblaApi, images.length]);

    const scrollTo = useCallback(
        (idx: number) => {
            emblaApi?.scrollTo(idx);
            setSelectedIndex(idx);
        },
        [emblaApi],
    );

    // Keyboard navigation & body scroll lock saat Lightbox terbuka
    useEffect(() => {
        if (!lightboxOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setLightboxOpen(false);
            if (e.key === 'ArrowLeft' && images.length > 1) {
                const prev = selectedIndex === 0 ? images.length - 1 : selectedIndex - 1;
                scrollTo(prev);
            }
            if (e.key === 'ArrowRight' && images.length > 1) {
                const next = selectedIndex === images.length - 1 ? 0 : selectedIndex + 1;
                scrollTo(next);
            }
        };
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        window.addEventListener('keydown', onKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [lightboxOpen, images.length, selectedIndex, scrollTo]);

    if (images.length === 0) {
        return (
            <div className="flex aspect-[4/3] w-full flex-col items-center justify-center rounded-3xl border border-white/10 bg-white/5 text-zinc-500">
                <Laptop className="mb-3 h-14 w-14 opacity-40" />
                <p className="text-sm">Belum ada foto untuk unit ini</p>
            </div>
        );
    }

    const safeIndex = Math.min(selectedIndex, images.length - 1);
    const activeImage = images[safeIndex] ?? images[0];

    const handleLightboxTouchStart = (e: React.TouchEvent) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
    };

    const handleLightboxTouchEnd = (e: React.TouchEvent) => {
        if (touchStartX.current === null || images.length <= 1) return;
        const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
        const delta = endX - touchStartX.current;
        touchStartX.current = null;

        if (Math.abs(delta) > 45) {
            if (delta < 0) {
                scrollTo(safeIndex === images.length - 1 ? 0 : safeIndex + 1);
            } else {
                scrollTo(safeIndex === 0 ? images.length - 1 : safeIndex - 1);
            }
        }
    };

    const lightboxNode = (
        <AnimatePresence>
            {lightboxOpen && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    onClick={() => setLightboxOpen(false)}
                    onTouchStart={handleLightboxTouchStart}
                    onTouchEnd={handleLightboxTouchEnd}
                    className="dark fixed inset-0 z-[200] flex h-dvh w-screen flex-col bg-black/95 text-white backdrop-blur-xl"
                >
                    {/* Header Bar */}
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-black/60 px-4 py-3 sm:px-6"
                    >
                        <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-white sm:text-base">
                                {productName}
                            </p>
                            <p className="text-xs text-zinc-400">
                                {activeImage.caption || `Foto ${safeIndex + 1}`} &bull;{' '}
                                <span className="font-mono">
                                    {safeIndex + 1} / {images.length}
                                </span>
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setLightboxOpen(false)}
                            aria-label="Tutup pratinjau"
                            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/25"
                        >
                            <X className="h-5 w-5" />
                        </button>
                    </div>

                    {/* Area Gambar Utama (klik area kosong untuk tutup) */}
                    <div className="relative flex min-h-0 flex-1 items-center justify-center p-4 sm:p-8">
                        <img
                            src={activeImage.url}
                            alt={activeImage.caption || productName}
                            onClick={(e) => e.stopPropagation()}
                            className="max-h-full max-w-full rounded-xl object-contain shadow-2xl select-none"
                        />

                        {images.length > 1 && (
                            <>
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        scrollTo(safeIndex === 0 ? images.length - 1 : safeIndex - 1);
                                    }}
                                    aria-label="Foto sebelumnya"
                                    className="absolute top-1/2 left-3 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/75 text-white transition-all hover:scale-105 hover:bg-black sm:left-6 sm:h-12 sm:w-12"
                                >
                                    <ChevronLeft className="h-6 w-6" />
                                </button>
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        scrollTo(safeIndex === images.length - 1 ? 0 : safeIndex + 1);
                                    }}
                                    aria-label="Foto berikutnya"
                                    className="absolute top-1/2 right-3 flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-black/75 text-white transition-all hover:scale-105 hover:bg-black sm:right-6 sm:h-12 sm:w-12"
                                >
                                    <ChevronRight className="h-6 w-6" />
                                </button>
                            </>
                        )}
                    </div>

                    {/* Thumbnail Strip di Bawah Lightbox */}
                    {images.length > 1 && (
                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="shrink-0 border-t border-white/10 bg-black/60 px-4 py-3"
                        >
                            <div className="mx-auto flex max-w-3xl items-center justify-center gap-2 overflow-x-auto pb-0.5">
                                {images.map((img, idx) => (
                                    <button
                                        key={`lb-thumb-${img.id}-${idx}`}
                                        type="button"
                                        onClick={() => scrollTo(idx)}
                                        className={`aspect-[4/3] w-14 shrink-0 cursor-pointer overflow-hidden rounded-lg border-2 transition-all sm:w-16 ${
                                            idx === safeIndex
                                                ? 'border-primary opacity-100'
                                                : 'border-white/15 opacity-50 hover:opacity-90'
                                        }`}
                                    >
                                        <img
                                            src={img.url}
                                            alt={img.caption || `Foto ${idx + 1}`}
                                            className="h-full w-full object-cover"
                                        />
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </motion.div>
            )}
        </AnimatePresence>
    );

    return (
        <div className="space-y-3 sm:space-y-4">
            {/* Main Swipeable Viewport (4:3) */}
            <div className="group relative overflow-hidden rounded-2xl border border-white/10 bg-black/60 shadow-2xl sm:rounded-3xl">
                <div ref={emblaRef} className="overflow-hidden">
                    <div className="flex">
                        {images.map((img, idx) => (
                            <div
                                key={`${img.id}-${idx}`}
                                className="relative aspect-[4/3] min-w-0 flex-[0_0_100%] select-none"
                            >
                                <img
                                    src={img.url}
                                    alt={img.caption ? `${productName} - ${img.caption}` : productName}
                                    draggable={false}
                                    onClick={() => setLightboxOpen(true)}
                                    className="h-full w-full cursor-zoom-in object-cover"
                                />
                            </div>
                        ))}
                    </div>
                </div>

                {/* Tombol Panah Kiri/Kanan */}
                {images.length > 1 && (
                    <>
                        <button
                            type="button"
                            onClick={scrollPrev}
                            aria-label="Foto sebelumnya"
                            className="absolute top-1/2 left-3 z-10 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/65 text-white backdrop-blur-md transition-all hover:scale-105 hover:bg-black/85 sm:h-10 sm:w-10"
                        >
                            <ChevronLeft className="h-5 w-5" />
                        </button>
                        <button
                            type="button"
                            onClick={scrollNext}
                            aria-label="Foto berikutnya"
                            className="absolute top-1/2 right-3 z-10 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-black/65 text-white backdrop-blur-md transition-all hover:scale-105 hover:bg-black/85 sm:h-10 sm:w-10"
                        >
                            <ChevronRight className="h-5 w-5" />
                        </button>
                    </>
                )}

                {/* Tombol Fullscreen Lightbox */}
                <button
                    type="button"
                    onClick={() => setLightboxOpen(true)}
                    aria-label="Perbesar foto"
                    className="absolute top-3 right-3 z-10 flex cursor-pointer items-center gap-1.5 rounded-full border border-white/15 bg-black/65 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md transition-colors hover:bg-black/85"
                >
                    <Expand className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Perbesar</span>
                </button>

                {/* Caption Angle & Counter */}
                <div className="pointer-events-none absolute right-3 bottom-3 left-3 z-10 flex items-center justify-between gap-2">
                    {activeImage.caption ? (
                        <span className="rounded-full border border-white/15 bg-black/70 px-3 py-1 text-xs font-medium text-white backdrop-blur-md">
                            {activeImage.caption}
                        </span>
                    ) : (
                        <span />
                    )}
                    <span className="rounded-full border border-white/15 bg-black/70 px-2.5 py-1 font-mono text-xs font-semibold text-white backdrop-blur-md">
                        {safeIndex + 1} / {images.length}
                    </span>
                </div>
            </div>

            {/* Thumbnail Strip (Swipeable di Mobile & Clickable di Desktop) */}
            {images.length > 1 && (
                <div ref={thumbRef} className="overflow-hidden">
                    <div className="flex gap-2.5 sm:gap-3">
                        {images.map((img, idx) => {
                            const isActive = idx === safeIndex;
                            return (
                                <button
                                    key={`thumb-${img.id}-${idx}`}
                                    type="button"
                                    onClick={() => scrollTo(idx)}
                                    aria-label={`Lihat foto ${idx + 1}`}
                                    className={`relative aspect-[4/3] w-20 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 transition-all sm:w-24 ${
                                        isActive
                                            ? 'border-primary opacity-100 shadow-[0_0_15px_-3px_rgba(var(--primary),0.6)]'
                                            : 'border-white/10 opacity-55 hover:border-white/30 hover:opacity-90'
                                    }`}
                                >
                                    <img
                                        src={img.url}
                                        alt={img.caption || `Angle ${idx + 1}`}
                                        loading="lazy"
                                        className="h-full w-full object-cover"
                                    />
                                </button>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Render Lightbox langsung di document.body via Portal agar tidak pernah terpotong sticky/navbar */}
            {typeof document !== 'undefined' && createPortal(lightboxNode, document.body)}
        </div>
    );
}
