import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

export type Profile = {
  id: string;
  full_name: string;
  phone: string;
  hostel: string | null;
  role: 'buyer' | 'seller' | 'admin';
  index_number: string | null;
  shop_id: string | null;
};

export type Shop = {
  id: string;
  owner_id: string | null;
  name: string;
  campus_location: string;
  verified: boolean;
};

export type Product = {
  id: string;
  seller_id: string | null;
  shop_id: string | null;
  title: string;
  description: string;
  price: number;
  category: string;
  campus_location: string;
  condition: string;
  brand: string;
  delivery_zone: string;
  handover_terms: string;
  media_urls: string[];
  status: 'pending' | 'approved' | 'rejected';
  views_count: number;
  likes_count: number;
  fires_count: number;
  rating_avg: number;
  rating_count: number;
  created_at: string;
  shop?: Shop;
};

export type Review = {
  id: string;
  product_id: string;
  order_id: string;
  buyer_name: string;
  rating: number;
  comment: string;
  created_at: string;
};

export type Flyer = {
  id: string;
  title: string;
  image_url: string;
  active: boolean;
};

export const CATEGORIES = [
  'All',
  'Electronics & Gadgets',
  'Hostel Essentials',
  'Food & Snacks',
  'Fashion & Clothing',
  'Books & Stationery',
  'Services & Repairs',
] as const;

export const CAMPUS_LOCATIONS = ['Campus', 'Abura', 'Pedu', 'Amamoma'] as const;

export async function fetchProducts(category?: string): Promise<Product[]> {
  let query = supabase
    .from('products')
    .select('*, shop:shops(*)')
    .eq('status', 'approved')
    .order('created_at', { ascending: true });
  if (category && category !== 'All') query = query.eq('category', category);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Product[];
}

export async function fetchProduct(id: string): Promise<Product | null> {
  const { data, error } = await supabase
    .from('products')
    .select('*, shop:shops(*)')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return (data as Product) ?? null;
}

export async function fetchReviews(productId: string): Promise<Review[]> {
  const { data, error } = await supabase
    .from('reviews')
    .select('*')
    .eq('product_id', productId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Review[];
}

export async function fetchFlyers(): Promise<Flyer[]> {
  const { data, error } = await supabase
    .from('flyers')
    .select('*')
    .eq('active', true)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Flyer[];
}

export async function countProductView(productId: string): Promise<void> {
  const { error } = await supabase.rpc('increment_product_views', { p_id: productId });
  if (error) console.error('view count failed', error.message);
}

export function formatGhs(price: number): string {
  return `\u20B5${Number(price).toLocaleString('en-GH', { minimumFractionDigits: 0 })}`;
}
