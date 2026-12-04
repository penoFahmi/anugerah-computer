export interface LandingProductImage {
    id: number;
    url: string;
    caption: string | null;
    is_primary: boolean;
}

export interface LandingProduct {
    id: number;
    slug: string;
    name: string;
    brand?: string | null;
    specs: string;
    price: string;
    status: string;
    warranty_days?: number;
    image: string | null;
    images_count?: number;
}

export interface LandingProductDetail extends LandingProduct {
    processor: string | null;
    ram: string | null;
    storage: string | null;
    vga: string | null;
    condition_notes: string | null;
    raw_price: number;
    warranty_days: number;
    images: LandingProductImage[];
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
