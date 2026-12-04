import type { GlobalPageProps, PaginatedData } from './global';

export interface ProductImageItem {
    id: number;
    image_path: string;
    url: string;
    caption: string | null;
    sort_order: number;
    is_primary: boolean;
}

export interface Product {
    id: number;
    slug: string;
    name: string;
    brand: string | null;
    processor: string | null;
    ram: string | null;
    storage: string | null;
    vga: string | null;
    condition_notes: string | null;
    purchase_price: string | null;
    selling_price: string;
    image_path: string | null;
    images?: ProductImageItem[];
    warranty_days: number;
    status: 'ready' | 'booked' | 'sold';
}

export interface ProductSummary {
    total_units: number;
    ready_count: number;
    booked_count: number;
    sold_count: number;
    ready_asset_value: number | null;
}

export interface ProductPageProps extends GlobalPageProps {
    products: PaginatedData<Product>;
    summary: ProductSummary;
    filters: {
        search: string | null;
        filter_status: string | null;
        per_page: string | null;
    };
}
