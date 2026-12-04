export type NotificationSoundType = 'message' | 'booking' | 'alert';

const STORAGE_KEY = 'anugerah_notif_sound';
const COOLDOWN_MS = 450;

let sharedAudioCtx: AudioContext | null = null;
let unlockBound = false;
let lastPlayedAt = 0;

function getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

    if (!AudioCtx) return null;

    if (!sharedAudioCtx) {
        sharedAudioCtx = new AudioCtx();
    }

    return sharedAudioCtx;
}

/**
 * Meng-unlock AudioContext pada interaksi pertama user (klik/ketik),
 * mengikuti kebijakan Autoplay browser modern (sama seperti WhatsApp Web & Instagram Web).
 */
export function initNotificationAudioUnlock(): void {
    if (typeof window === 'undefined' || unlockBound) return;
    unlockBound = true;

    const unlock = () => {
        const ctx = getAudioContext();
        if (ctx && ctx.state === 'suspended') {
            void ctx.resume().catch(() => {});
        }
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
    };

    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
}

export function isNotificationSoundEnabled(): boolean {
    if (typeof window === 'undefined') return true;
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        return raw === null ? true : raw === '1';
    } catch {
        return true;
    }
}

export function setNotificationSoundEnabled(enabled: boolean): void {
    if (typeof window === 'undefined') return;
    try {
        window.localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
    } catch {
        // ignore storage errors
    }
}

function scheduleTone(
    ctx: AudioContext,
    freq: number,
    startOffset: number,
    duration: number,
    peakGain: number,
    wave: OscillatorType = 'sine',
) {
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now);

    // Envelope ADSR halus agar terdengar seperti chime modern, bukan bunyi beep kasar
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
}

/**
 * Memutar suara notifikasi lembut ala WA Web / IG Web menggunakan Web Audio API.
 * @param type 'message' (chat/notif umum), 'booking' (booking laptop baru), 'alert' (darurat/batal)
 * @param force abaikan preferensi mute (misal saat tombol tes suara diklik)
 */
export function playNotificationSound(
    type: NotificationSoundType = 'message',
    force = false,
): void {
    if (typeof window === 'undefined') return;
    if (!force && !isNotificationSoundEnabled()) return;

    const nowMs = Date.now();
    if (!force && nowMs - lastPlayedAt < COOLDOWN_MS) return;
    lastPlayedAt = nowMs;

    const ctx = getAudioContext();
    if (!ctx) return;

    const play = () => {
        try {
            if (type === 'booking') {
                // Bright 3-note chime (D5 -> G5 -> C6) — jernih untuk booking laptop masuk
                scheduleTone(ctx, 587.33, 0.0, 0.16, 0.14, 'sine');
                scheduleTone(ctx, 783.99, 0.09, 0.18, 0.15, 'sine');
                scheduleTone(ctx, 1046.5, 0.18, 0.28, 0.16, 'triangle');
            } else if (type === 'alert') {
                // Soft attention double-tone (F#5 -> C#5)
                scheduleTone(ctx, 739.99, 0.0, 0.15, 0.14, 'triangle');
                scheduleTone(ctx, 554.37, 0.13, 0.22, 0.13, 'sine');
            } else {
                // Soft ascending pop (E5 -> A5) — ringan & elegan seperti WA/IG Web
                scheduleTone(ctx, 659.25, 0.0, 0.11, 0.12, 'sine');
                scheduleTone(ctx, 880.0, 0.075, 0.19, 0.14, 'sine');
            }
        } catch {
            // abaikan bila browser memblokir audio sebelum interaksi user
        }
    };

    if (ctx.state === 'suspended') {
        void ctx.resume().then(play).catch(() => {});
    } else {
        play();
    }
}

