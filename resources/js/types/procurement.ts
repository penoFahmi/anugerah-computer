import type { GlobalPageProps, PaginatedData } from './global';

export interface Procurement {
    id: number;
    user: { id: number; name: string } | null;
    amount: string;
    payment_method?: 'cash' | 'transfer' | 'qris' | string;
    notes: string;
    transaction_date: string;
}

export interface ProcurementSummary {
    total_count: number;
    filtered_expense: number;
    month_expense: number;
}

export interface ProcurementPageProps extends GlobalPageProps {
    procurements: PaginatedData<Procurement>;
    summary: ProcurementSummary;
    filters: {
        search: string | null;
        payment_method: string | null;
        date_from: string | null;
        date_to: string | null;
        per_page: string | null;
    };
}
