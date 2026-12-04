import type { PaginatedData, GlobalPageProps } from './global';

export interface CashflowTransaction {
    id: number;
    transaction_date: string;
    transaction_date_input?: string;
    type: 'income' | 'expense';
    category: string;
    category_label?: string;
    amount: number;
    payment_method: 'cash' | 'transfer' | 'qris' | string;
    notes: string | null;
    user_name?: string;
    service_order_number?: string | null;
    is_manual?: boolean;
    created_at: string;
    updated_at: string;
}

export interface CashflowSummary {
    total_income: number;
    total_expense: number;
    net_cashflow: number;
    cash_in: number;
    cash_out: number;
    cash_net: number;
    transfer_net: number;
    qris_net: number;
    non_cash_net: number;
}

export interface CashflowPageProps extends GlobalPageProps {
    transactions: PaginatedData<CashflowTransaction>;
    summary: CashflowSummary;
    filters: {
        search?: string | null;
        type?: string | null;
        category?: string | null;
        payment_method?: string | null;
        period?: string | null;
        date_from?: string | null;
        date_to?: string | null;
        per_page?: string | null;
    };
}

export interface ProfitLossReportItem {
    month: string;
    short_month?: string;
    month_number: number;
    income: number;
    expense: number;
    profit: number;
}

export interface ProfitLossCategoryItem {
    category: string;
    label: string;
    total: number;
    count: number;
}

export interface ProfitLossPageProps extends GlobalPageProps {
    reports: ProfitLossReportItem[];
    year: number;
    available_years: number[];
    summary: {
        total_income: number;
        total_expense: number;
        total_profit: number;
        profit_margin: number;
    };
    category_breakdown: {
        incomes: ProfitLossCategoryItem[];
        expenses: ProfitLossCategoryItem[];
    };
}
