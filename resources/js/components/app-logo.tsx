import { usePage } from '@inertiajs/react';
import { Laptop } from 'lucide-react';

export default function AppLogo() {
    const { name, storeBranding } = usePage<any>().props;
    const storeName: string = storeBranding?.name || name || 'Anugerah Computer';
    const logoPath: string | null = storeBranding?.logo_path || null;

    return (
        <>
            {logoPath ? (
                <div className="flex aspect-square size-8 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-background p-0.5">
                    <img
                        src={logoPath}
                        alt={storeName}
                        className="h-full w-full object-contain"
                    />
                </div>
            ) : (
                <div className="flex aspect-square size-8 shrink-0 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
                    <Laptop className="size-4" />
                </div>
            )}
            <div className="ml-1 grid flex-1 text-left text-sm">
                <span className="truncate leading-none font-bold tracking-tight">
                    {storeName}
                </span>
                <span className="mt-0.5 truncate text-xs font-medium text-muted-foreground">
                    ERP Workspace
                </span>
            </div>
        </>
    );
}
