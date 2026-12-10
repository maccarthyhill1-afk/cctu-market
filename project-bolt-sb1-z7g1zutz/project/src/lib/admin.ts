import { supabase } from './supabase';

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export type CodeRow = { code: string; used: boolean; used_at: string | null; expires_at: string };

export const adminApi = {
  checkPasskey: (passkey: string) => rpc<boolean>('admin_check_passkey', { p_passkey: passkey }),

  generateCode: (passkey: string) => rpc<string>('admin_generate_code', { p_passkey: passkey }),

  listCodes: (passkey: string) => rpc<CodeRow[]>('admin_list_codes', { p_passkey: passkey }),

  toggleShopVerified: (passkey: string, shopId: string, verified: boolean) =>
    rpc<void>('admin_toggle_shop_verified', {
      p_passkey: passkey,
      p_shop_id: shopId,
      p_verified: verified,
    }),

  setProductStatus: (passkey: string, productId: string, status: 'pending' | 'approved' | 'rejected') =>
    rpc<void>('admin_set_product_status', {
      p_passkey: passkey,
      p_product_id: productId,
      p_status: status,
    }),

  addFlyer: (passkey: string, title: string, imageUrl: string) =>
    rpc<void>('admin_add_flyer', { p_passkey: passkey, p_title: title, p_image_url: imageUrl }),

  setFlyerActive: (passkey: string, flyerId: string, active: boolean) =>
    rpc<void>('admin_set_flyer_active', {
      p_passkey: passkey,
      p_flyer_id: flyerId,
      p_active: active,
    }),
};

export type AdminOrderRow = {
  id: string;
  status: string;
  price: number;
  product_title: string | null;
  buyer_name: string | null;
  seller_name: string | null;
  created_at: string;
};

export type AdminConversationRow = {
  id: string;
  product_title: string | null;
  buyer_name: string | null;
  seller_name: string | null;
  last_message_at: string;
};

export type AdminMessageRow = { body: string; sender_name: string | null; created_at: string };

export async function adminListOrders(passkey: string): Promise<AdminOrderRow[]> {
  const { data, error } = await supabase.rpc('admin_list_orders', { p_passkey: passkey });
  if (error) throw new Error(error.message);
  return (data ?? []) as AdminOrderRow[];
}

export async function adminListConversations(passkey: string): Promise<AdminConversationRow[]> {
  const { data, error } = await supabase.rpc('admin_list_conversations', { p_passkey: passkey });
  if (error) throw new Error(error.message);
  return (data ?? []) as AdminConversationRow[];
}

export async function adminReadMessages(
  passkey: string,
  conversationId: string
): Promise<AdminMessageRow[]> {
  const { data, error } = await supabase.rpc('admin_read_messages', {
    p_passkey: passkey,
    p_conversation_id: conversationId,
  });
  if (error) throw new Error(error.message);
  return (data ?? []) as AdminMessageRow[];
}

export async function adminListShops(passkey: string) {
  // Verified-shops listing rides on the public catalog read; the passkey
  // check happens first so this listing is admin-only in practice.
  const ok = await adminApi.checkPasskey(passkey);
  if (!ok) throw new Error('Invalid admin passkey.');
  const { data, error } = await supabase.from('shops').select('id, name, campus_location, verified');
  if (error) throw new Error(error.message);
  return (data ?? []) as { id: string; name: string; campus_location: string; verified: boolean }[];
}

export async function adminListProducts(passkey: string) {
  const ok = await adminApi.checkPasskey(passkey);
  if (!ok) throw new Error('Invalid admin passkey.');
  const { data, error } = await supabase
    .from('products')
    .select('id, title, price, status, created_at, shop:shops(name)')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map((p) => ({
    id: p.id,
    title: p.title,
    price: p.price,
    status: p.status,
    created_at: p.created_at,
    shop: Array.isArray(p.shop) ? (p.shop[0] ?? null) : p.shop,
  })) as {
    id: string;
    title: string;
    price: number;
    status: 'pending' | 'approved' | 'rejected';
    created_at: string;
    shop: { name: string } | null;
  }[];
}

export async function adminListFlyers(passkey: string) {
  const ok = await adminApi.checkPasskey(passkey);
  if (!ok) throw new Error('Invalid admin passkey.');
  const { data, error } = await supabase
    .from('flyers')
    .select('id, title, image_url, active')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as { id: string; title: string; image_url: string; active: boolean }[];
}

// ============ REACTIONS ============

export type MyReaction = { product_id: string; reaction: 'like' | 'fire' };

export async function fetchMyReactions(userId: string): Promise<MyReaction[]> {
  const { data, error } = await supabase
    .from('product_reactions')
    .select('product_id, reaction')
    .eq('user_id', userId);
  if (error) throw error;
  return (data ?? []) as MyReaction[];
}

export async function toggleReaction(
  productId: string,
  userId: string,
  reaction: 'like' | 'fire',
  active: boolean
) {
  if (active) {
    const { error } = await supabase
      .from('product_reactions')
      .delete()
      .match({ product_id: productId, user_id: userId, reaction });
    if (error) throw error;
  } else {
    const { error } = await supabase
      .from('product_reactions')
      .upsert({ product_id: productId, user_id: userId, reaction });
    if (error) throw error;
  }
}
