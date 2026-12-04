export const PRODUCT_IMAGE_ASPECT = 4 / 3;
export const PRODUCT_IMAGE_WIDTH = 1200;
export const PRODUCT_IMAGE_HEIGHT = 900;
export const PRODUCT_IMAGE_QUALITY = 0.86;

export function loadImageElement(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Gagal memuat gambar.'));
        img.src = src;
    });
}

function canvasToOptimizedFile(canvas: HTMLCanvasElement, baseName = 'laptop'): Promise<File> {
    const cleanBase = baseName.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_') || 'laptop';

    return new Promise((resolve, reject) => {
        const finish = (blob: Blob | null, ext: string, mime: string) => {
            if (!blob) {
                reject(new Error('Gagal memproses gambar.'));
                return;
            }
            resolve(new File([blob], `${cleanBase}_${Date.now()}.${ext}`, { type: mime }));
        };

        canvas.toBlob(
            (webpBlob) => {
                if (webpBlob && webpBlob.type === 'image/webp') {
                    finish(webpBlob, 'webp', 'image/webp');
                    return;
                }
                canvas.toBlob(
                    (jpegBlob) => finish(jpegBlob, 'jpg', 'image/jpeg'),
                    'image/jpeg',
                    PRODUCT_IMAGE_QUALITY,
                );
            },
            'image/webp',
            PRODUCT_IMAGE_QUALITY,
        );
    });
}

/**
 * Auto center-crop gambar ke rasio 4:3 dan compress ke WebP (maks 1200x900px)
 * agar tampilan seluruh katalog seragam dan ringan di mobile maupun desktop.
 */
export async function autoCropImageTo4x3(
    file: File,
): Promise<{ file: File; previewUrl: string; sourceUrl: string }> {
    const sourceUrl = URL.createObjectURL(file);
    const img = await loadImageElement(sourceUrl);

    const srcW = img.naturalWidth;
    const srcH = img.naturalHeight;
    const srcAspect = srcW / srcH;

    let cropW = srcW;
    let cropH = srcH;
    let cropX = 0;
    let cropY = 0;

    if (srcAspect > PRODUCT_IMAGE_ASPECT) {
        cropW = srcH * PRODUCT_IMAGE_ASPECT;
        cropX = (srcW - cropW) / 2;
    } else if (srcAspect < PRODUCT_IMAGE_ASPECT) {
        cropH = srcW / PRODUCT_IMAGE_ASPECT;
        cropY = (srcH - cropH) / 2;
    }

    const outW = Math.min(PRODUCT_IMAGE_WIDTH, Math.round(cropW));
    const outH = Math.round(outW / PRODUCT_IMAGE_ASPECT);

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
        throw new Error('Browser tidak mendukung HTML5 Canvas.');
    }

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, outW, outH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, outW, outH);

    const croppedFile = await canvasToOptimizedFile(canvas, file.name);
    const previewUrl = URL.createObjectURL(croppedFile);

    return { file: croppedFile, previewUrl, sourceUrl };
}

export interface ManualCropParams {
    offsetX: number;
    offsetY: number;
    zoom: number;
    rotation: number; // 0 | 90 | 180 | 270
    viewportWidth: number;
    viewportHeight: number;
    fileName?: string;
}

/**
 * Render hasil penyesuaian crop manual (drag posisi, zoom, rotate 90°)
 * yang 100% sinkron dengan tampilan viewport cropper.
 */
export async function renderManualCrop4x3(
    src: string,
    params: ManualCropParams,
): Promise<{ file: File; previewUrl: string }> {
    const img = await loadImageElement(src);
    const { offsetX, offsetY, zoom, rotation, viewportWidth, viewportHeight, fileName } = params;

    const normalizedRotation = ((rotation % 360) + 360) % 360;
    const isRotated90 = normalizedRotation === 90 || normalizedRotation === 270;
    const rotW = isRotated90 ? img.naturalHeight : img.naturalWidth;
    const rotH = isRotated90 ? img.naturalWidth : img.naturalHeight;

    const baseScale = Math.max(viewportWidth / rotW, viewportHeight / rotH);
    const displayScale = baseScale * zoom;

    const outW = PRODUCT_IMAGE_WIDTH;
    const outH = PRODUCT_IMAGE_HEIGHT;
    const ratio = outW / viewportWidth;

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
        throw new Error('Browser tidak mendukung HTML5 Canvas.');
    }

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, outW, outH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    ctx.save();
    ctx.translate(outW / 2 + offsetX * ratio, outH / 2 + offsetY * ratio);
    ctx.rotate((normalizedRotation * Math.PI) / 180);
    ctx.scale(displayScale * ratio, displayScale * ratio);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    ctx.restore();

    const croppedFile = await canvasToOptimizedFile(canvas, fileName ?? 'laptop');
    const previewUrl = URL.createObjectURL(croppedFile);

    return { file: croppedFile, previewUrl };
}

