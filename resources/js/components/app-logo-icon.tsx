import { usePage } from '@inertiajs/react';
import { Laptop } from 'lucide-react';
import type { ImgHTMLAttributes } from 'react';

export default function AppLogoIcon(props: ImgHTMLAttributes<HTMLImageElement>) {
    const page = usePage<any>();
    const logoPath: string | null = page.props?.storeBranding?.logo_path || null;
    const storeName: string = page.props?.storeBranding?.name || page.props?.name || 'Anugerah Computer';

    if (logoPath) {
        return (
            <img
                {...props}
                src={logoPath}
                alt={props.alt || storeName}
                className={props.className || 'h-9 w-auto object-contain'}
            />
        );
    }

    return <Laptop className={props.className || 'h-6 w-6'} />;
}
