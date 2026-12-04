import type { GlobalPageProps, PaginatedData } from './global';

export interface SparePart {
    id: number;
    sku: string | null;
    name: string;
    purchase_price: string | null;
    selling_price: string;
    stock: number;
    is_always_indent: boolean;
    service_orders_count?: number;
    pos_transaction_items_count?: number;
}

export interface SparepartSummary {
    total_sku: number;
    available_count: number;
    low_stock_count: number;
    empty_count: number;
    minus_count: number;
    total_asset_value: number | null;
}

export interface SparepartPageProps extends GlobalPageProps {
    spareparts: PaginatedData<SparePart>;
    summary: SparepartSummary;
    filters: {
        search: string | null;
        filter_stock: string | null;
        filter_type: string | null;
        per_page: string | null;
    };
}
