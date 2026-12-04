import type { GlobalPageProps, PaginatedData } from './global';

export interface WarrantyListItem {
    id: number;
    warranty_code: string;
    service_order_id?: number | null;
    order_number: string;
    customer_name: string;
    customer_phone: string;
    device_name: string;
    start_date: string;
    end_date: string;
    days_remaining: number;
    status: 'active' | 'expired' | 'claimed' | 'void';
    claim_count: number;
    notes: string | null;
    refundable_amount?: number;
}

export type PaginatedWarranties = PaginatedData<WarrantyListItem>;

export interface WarrantySummary {
    active_count: number;
    expiring_soon_count: number;
    claimed_count: number;
    expired_or_void_count: number;
}

export interface WarrantyIndexProps extends GlobalPageProps {
    warranties: PaginatedWarranties;
    summary: WarrantySummary;
    filters: {
        search: string;
        status: string;
        per_page: string | number;
    };
}
