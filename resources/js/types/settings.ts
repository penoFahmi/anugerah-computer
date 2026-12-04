import type { Customer } from './customer';
import type { PaginatedData } from './global';

export interface ChatLog {
    id: number;
    sender_name: string;
    phone: string;
    message: string;
    final_intent: string | null;
    handling_status: string | null;
    svm_confidence_score: number | null;
    is_svm_successful: boolean;
    direction: 'inbound' | 'outbound';
    resolved_by: 'system' | 'nlp_model' | 'llm_model' | 'human' | string | null;
    llm_prompt_tokens?: number | null;
    llm_completion_tokens?: number | null;
    created_at: string;
    updated_at: string;
    customer?: Customer;
    service_order?: {
        id: number;
        order_number: string;
        status?: string;
    } | null;
}

export interface LogsPageProps {
    logs: PaginatedData<ChatLog>;
    filters: {
        search?: string;
        intent?: string;
        status?: string;
        direction?: string;
        resolver?: string;
        date_from?: string;
        date_to?: string;
        per_page?: string;
    };
    intentStats: Array<{ name: string; value: number }>;
    sourceStats: Array<{ name: string; value: number }>;
    academicMetrics: {
        avgConfidence: number;
        savedTokens: number;
        autonomyRate: number;
        totalInbound: number;
    };
}
