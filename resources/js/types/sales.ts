import type { GlobalPageProps, PaginatedData } from './global';
import type { Product } from './product';

export interface TradeIn {
    id: number;
    purchase_number: string;
    customer_id: number | null;
    item_name: string;
    serial_number?: string | null;
    specification_summary: string | null;
    condition_notes?: string | null;
    purchase_price: number;
    payment_method?: 'cash' | 'transfer' | 'qris' | string;
    user_name?: string;
    created_at: string;
    customer?: {
        id: number;
        name: string;
        phone: string | null;
    } | null;
}

export interface TradeInSummary {
    total_count: number;
    month_expense: number;
    filtered_expense: number;
}

export interface TradeInPageProps extends GlobalPageProps {
    tradeIns: PaginatedData<TradeIn>;
    summary: TradeInSummary;
    filters: {
        search: string | null;
        payment_method?: string | null;
        date_from?: string | null;
        date_to?: string | null;
        per_page?: string | null;
    };
}

export interface OnlineBooking {
    id: number;
    booking_number: string;
    customer_name: string;
    customer_phone: string;
    product_id: number | null;
    status: 'pending' | 'confirmed' | 'success' | 'cancelled';
    status_label?: string;
    is_expired?: boolean;
    expires_at: string | null;
    expires_at_formatted?: string;
    created_at: string;
    created_at_formatted?: string;
    product?: Pick<Product, 'id' | 'name' | 'brand' | 'selling_price' | 'status' | 'image_path'> | null;
}

export interface OnlineBookingSummary {
    pending_count: number;
    confirmed_count: number;
    success_count: number;
    cancelled_count: number;
}

export interface OnlineBookingPageProps extends GlobalPageProps {
    bookings: PaginatedData<OnlineBooking>;
    summary: OnlineBookingSummary;
    filters: {
        search: string | null;
        status?: string | null;
        per_page?: string | null;
    };
}
