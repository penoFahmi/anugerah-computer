import { Link, usePage } from '@inertiajs/react';
import { AnimatePresence, motion } from 'framer-motion';
import { Laptop, Menu, X } from 'lucide-react';
import { useState } from 'react';

export function Navbar({ store }: { store?: any }) {
    const { url, props } = usePage<any>();
    const [mobileOpen, setMobileOpen] = useState(false);

    const isHome = url === '/' || url.startsWith('/#') || url.startsWith('/?');
    const isCatalog = url.startsWith('/katalog');
    const basePath = isHome ? '' : '/';

    const storeName = store?.store_name || props?.storeBranding?.name || 'Anugerah Computer';
    const logoPath = store?.logo_path || props?.storeBranding?.logo_path || null;

    const closeMenu = () => setMobileOpen(false);

    return (
        <motion.header
            initial={{ y: -80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="fixed top-4 left-1/2 z-50 w-[92%] max-w-6xl -translate-x-1/2 sm:top-6"
        >
            <nav className="rounded-full border border-white/10 bg-zinc-950/75 px-4 py-3 shadow-[0_8px_32px_rgba(0,0,0,0.6)] backdrop-blur-2xl sm:px-6 sm:py-3.5">
                <div className="flex items-center justify-between gap-3">
                    <Link
                        href="/"
                        onClick={closeMenu}
                        className="flex min-w-0 items-center gap-2.5 text-base font-bold tracking-tight text-white sm:gap-3 sm:text-lg"
                    >
                        {logoPath ? (
                            <img
                                src={logoPath}
                                alt={storeName}
                                className="h-7 w-auto max-w-[120px] shrink-0 object-contain sm:h-8 sm:max-w-[140px]"
                            />
                        ) : (
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/50 text-primary-foreground shadow-lg shadow-primary/20 sm:h-9 sm:w-9">
                                <Laptop className="h-4 w-4 sm:h-5 sm:w-5" />
                            </div>
                        )}
                        <span className="truncate bg-gradient-to-r from-white via-white/90 to-zinc-400 bg-clip-text text-transparent">
                            {storeName}
                        </span>
                    </Link>

                    {/* Desktop Links */}
                    <div className="hidden items-center gap-7 text-sm font-medium text-zinc-300 md:flex">
                        <a
                            href={`${basePath}#keunggulan`}
                            className="transition-colors hover:text-white"
                        >
                            Keunggulan
                        </a>
                        <a
                            href={`${basePath}#layanan`}
                            className="transition-colors hover:text-white"
                        >
                            Layanan
                        </a>
                        <Link
                            href="/katalog"
                            className={`transition-colors ${
                                isCatalog ? 'font-bold text-primary' : 'hover:text-white'
                            }`}
                        >
                            Katalog
                        </Link>
                        <a
                            href={`${basePath}#lokasi`}
                            className="transition-colors hover:text-white"
                        >
                            Lokasi
                        </a>
                    </div>

                    {/* Mobile Toggle Button */}
                    <button
                        type="button"
                        onClick={() => setMobileOpen((prev) => !prev)}
                        aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-white transition-colors hover:bg-white/15 md:hidden"
                    >
                        {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
                    </button>
                </div>
            </nav>

            {/* Mobile Dropdown Menu */}
            <AnimatePresence>
                {mobileOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: -8, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8, scale: 0.98 }}
                        transition={{ duration: 0.18 }}
                        className="mt-2 overflow-hidden rounded-3xl border border-white/10 bg-zinc-950/95 p-3 shadow-2xl backdrop-blur-2xl md:hidden"
                    >
                        <div className="flex flex-col gap-1 text-sm font-medium">
                            <Link
                                href="/"
                                onClick={closeMenu}
                                className={`rounded-2xl px-4 py-3 transition-colors ${
                                    isHome
                                        ? 'bg-primary/15 font-semibold text-primary'
                                        : 'text-zinc-200 hover:bg-white/10'
                                }`}
                            >
                                Beranda
                            </Link>
                            <a
                                href={`${basePath}#keunggulan`}
                                onClick={closeMenu}
                                className="rounded-2xl px-4 py-3 text-zinc-200 transition-colors hover:bg-white/10"
                            >
                                Keunggulan
                            </a>
                            <a
                                href={`${basePath}#layanan`}
                                onClick={closeMenu}
                                className="rounded-2xl px-4 py-3 text-zinc-200 transition-colors hover:bg-white/10"
                            >
                                Layanan
                            </a>
                            <Link
                                href="/katalog"
                                onClick={closeMenu}
                                className={`rounded-2xl px-4 py-3 transition-colors ${
                                    isCatalog
                                        ? 'bg-primary/15 font-semibold text-primary'
                                        : 'text-zinc-200 hover:bg-white/10'
                                }`}
                            >
                                Katalog Laptop
                            </Link>
                            <a
                                href={`${basePath}#lokasi`}
                                onClick={closeMenu}
                                className="rounded-2xl px-4 py-3 text-zinc-200 transition-colors hover:bg-white/10"
                            >
                                Lokasi &amp; Kontak
                            </a>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.header>
    );
}
