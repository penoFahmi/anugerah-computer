import type { GlobalPageProps, PaginatedData } from './global';

export interface Customer {
    id: number;
    name: string;
    phone: string | null;
    address: string;
    devices_count: number;
    service_orders_count: number;
    pos_transactions_count: number;
    purchase_orders_count: number;
    last_service_date: string;
    created_at_formatted: string;
}

export interface CustomerSummary {
    total_customers: number;
    new_this_month: number;
    loyal_customers: number;
    total_devices: number;
}

export interface CustomerDetailResponse {
    customer: {
        id: number;
        name: string;
        phone: string | null;
        address: string;
        created_at: string;
    };
    stats: {
        total_spent: number;
        total_service_spent: number;
        total_pos_spent: number;
        total_trade_in: number;
        service_count: number;
        pos_count: number;
        trade_in_count: number;
        device_count: number;
    };
    devices: Array<{
        id: number;
        device_type: string;
        brand: string;
        model: string;
        serial_number: string | null;
        service_orders_count: number;
    }>;
    service_orders: Array<{
        id: number;
        order_number: string;
        device_name: string;
        complaint: string;
        status: string;
        status_label: string;
        cost: number;
        date: string;
    }>;
    pos_transactions: Array<{
        id: number;
        invoice_number: string;
        items_count: number;
        final_amount: number;
        payment_method: string;
        date: string;
    }>;
    purchase_orders: Array<{
        id: number;
        purchase_number: string;
        item_name: string;
        purchase_price: number;
        date: string;
    }>;
}

export interface CustomersPageProps extends GlobalPageProps {
    customers: PaginatedData<Customer>;
    summary: CustomerSummary;
    filters: {
        search: string | null;
        segment: string | null;
        sort: string | null;
        per_page: string | null;
    };
}
