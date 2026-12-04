import { Clock, ExternalLink, MapPin, MessageCircle, Phone } from 'lucide-react';

import { Button } from '@/components/ui/button';

export function LocationSection({ store }: { store?: any }) {
    const address = store?.address || 'Alamat toko belum diatur';
    const phone = store?.phone || '-';
    const openHours = store?.open_hours || 'Hubungi kami untuk jam operasional';
    const whatsappUrl = store?.whatsapp_url || null;
    const mapEmbedUrl = store?.map_embed_url || null;

    const googleMapsSearchUrl = store?.address
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
              `${store?.store_name || ''} ${store.address}`.trim(),
          )}`
        : null;

    return (
        <section id="lokasi" className="relative z-10 py-16 sm:py-24 lg:py-28">
            <div className="container mx-auto px-4 md:px-6">
                <div className="overflow-hidden rounded-3xl border border-white/10 bg-white/5 shadow-[0_0_50px_-12px_rgba(0,0,0,0.75)] backdrop-blur-3xl lg:rounded-[2.5rem]">
                    <div className="grid grid-cols-1 lg:grid-cols-12">
                        {/* Kiri: Informasi Toko */}
                        <div className="flex flex-col justify-center p-6 sm:p-8 lg:col-span-5 lg:p-12 xl:p-14">
                            <span className="mb-2 text-xs font-bold tracking-widest text-primary uppercase">
                                Lokasi &amp; Kontak
                            </span>
                            <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                                Kunjungi Kami
                            </h2>
                            <p className="mt-2.5 text-sm leading-relaxed text-zinc-400 sm:text-base">
                                Datang langsung untuk cek unit laptop, konsultasi servis, atau tukar tambah di tempat.
                            </p>

                            <ul className="mt-6 space-y-4 sm:mt-8 sm:space-y-5">
                                <li className="flex items-start gap-3.5 sm:gap-4">
                                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-primary shadow-inner sm:h-12 sm:w-12">
                                        <MapPin className="h-5 w-5" />
                                    </div>
                                    <div className="min-w-0 pt-0.5">
                                        <h3 className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                                            Alamat Toko
                                        </h3>
                                        <p className="mt-0.5 text-sm leading-relaxed break-words text-white sm:text-base">
                                            {address}
                                        </p>
                                    </div>
                                </li>

                                <li className="flex items-start gap-3.5 sm:gap-4">
                                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-primary shadow-inner sm:h-12 sm:w-12">
                                        <Phone className="h-5 w-5" />
                                    </div>
                                    <div className="min-w-0 pt-0.5">
                                        <h3 className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                                            Telepon &amp; WhatsApp
                                        </h3>
                                        <p className="mt-0.5 font-mono text-sm text-white sm:text-base">
                                            {phone}
                                        </p>
                                    </div>
                                </li>

                                <li className="flex items-start gap-3.5 sm:gap-4">
                                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-primary shadow-inner sm:h-12 sm:w-12">
                                        <Clock className="h-5 w-5" />
                                    </div>
                                    <div className="min-w-0 pt-0.5">
                                        <h3 className="text-xs font-semibold tracking-wider text-zinc-400 uppercase">
                                            Jam Operasional
                                        </h3>
                                        <p className="mt-0.5 text-sm text-white sm:text-base">
                                            {openHours}
                                        </p>
                                    </div>
                                </li>
                            </ul>

                            {/* CTA Responsif */}
                            <div className="mt-7 flex flex-col gap-2.5 sm:mt-9 sm:flex-row sm:flex-wrap">
                                {whatsappUrl && (
                                    <Button
                                        size="lg"
                                        asChild
                                        className="h-12 w-full rounded-full bg-emerald-600 px-6 text-sm font-bold text-white shadow-lg transition-all hover:bg-emerald-500 hover:shadow-emerald-500/25 sm:w-auto sm:flex-1"
                                    >
                                        <a
                                            href={whatsappUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex items-center justify-center gap-2"
                                        >
                                            <MessageCircle className="h-4 w-4 shrink-0" />
                                            Chat via WhatsApp
                                        </a>
                                    </Button>
                                )}

                                {googleMapsSearchUrl && (
                                    <Button
                                        size="lg"
                                        variant="outline"
                                        asChild
                                        className="h-12 w-full rounded-full border-white/15 bg-white/5 px-5 text-sm font-semibold text-white hover:bg-white/15 hover:text-white sm:w-auto"
                                    >
                                        <a
                                            href={googleMapsSearchUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex items-center justify-center gap-2"
                                        >
                                            <ExternalLink className="h-4 w-4 shrink-0" />
                                            Petunjuk Arah
                                        </a>
                                    </Button>
                                )}
                            </div>
                        </div>

                        {/* Kanan: Google Maps Embed */}
                        <div className="border-t border-white/10 bg-black/25 p-3 sm:p-5 lg:col-span-7 lg:border-t-0 lg:border-l lg:p-6">
                            {mapEmbedUrl ? (
                                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-white/10 bg-zinc-900 shadow-2xl sm:aspect-[16/10] lg:aspect-auto lg:h-full lg:min-h-[440px]">
                                    <iframe
                                        src={mapEmbedUrl}
                                        title={`Peta Lokasi ${store?.store_name || 'Toko'}`}
                                        className="h-full w-full border-0"
                                        allowFullScreen
                                        loading="lazy"
                                        referrerPolicy="no-referrer-when-downgrade"
                                    />
                                </div>
                            ) : (
                                <div className="flex aspect-[4/3] w-full items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/5 p-6 sm:aspect-[16/10] lg:aspect-auto lg:h-full lg:min-h-[440px]">
                                    <div className="text-center text-muted-foreground">
                                        <MapPin className="mx-auto mb-3 h-10 w-10 opacity-50" />
                                        <p className="text-sm font-medium text-zinc-300">
                                            Lokasi Peta Belum Diatur
                                        </p>
                                        <p className="mt-1 text-xs text-zinc-500">
                                            Tambahkan link embed Google Maps di menu Pengaturan Toko.
                                        </p>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
