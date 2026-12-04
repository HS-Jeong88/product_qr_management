import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export interface Product {
  id: string;
  seller_id: string;
  title: string;
  price: number;
  stock: number;
  image_url: string | null;
  created_at: string;
}

export interface Order {
  id: string;
  product_id: string;
  quantity: number;
  total_price: number;
  payment_id: string;
  status: string;
  created_at: string;
}

let browserClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (browserClient) return browserClient;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Supabase 환경변수가 없습니다. NEXT_PUBLIC_SUPABASE_URL과 NEXT_PUBLIC_SUPABASE_ANON_KEY를 설정해 주세요.",
    );
  }

  browserClient = createClient(url, anonKey);
  return browserClient;
}
