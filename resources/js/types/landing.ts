export interface LandingProduct {
    id: number;
    name: string;
    specs: string;
    price: string;
    status: string;
    image: string | null;
}

export interface BookingSuccessPayload {
    booking_number: string;
    product_name: string;
    product_price: string;
    customer_name: string;
    customer_phone: string;
    expires_at: string;
}

export interface LandingProps {
    products?: LandingProduct[];
    store?: any;
}
