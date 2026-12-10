import { supabase, type Product } from './supabase';

// ============ MESSAGING ============

export type ConversationRow = {
  id: string;
  product_id: string;
  buyer_id: string;
  seller_id: string;
  last_message_at: string;
  product?: Product;
};

export type MessageRow = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  read_by_buyer: boolean;
  read_by_seller: boolean;
  created_at: string;
};

export async function fetchMyConversations(userId: string): Promise<ConversationRow[]> {
  const { data, error } = await supabase
    .from('conversations')
    .select('*, product:products(*, shop:shops(*))')
    .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)
    .order('last_message_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as ConversationRow[];
}

export async function fetchOrCreateConversation(productId: string, sellerId: string, buyerId: string): Promise<ConversationRow> {
  const { data: existing } = await supabase
    .from('conversations')
    .select('*, product:products(*, shop:shops(*))')
    .eq('product_id', productId)
    .eq('buyer_id', buyerId)
    .maybeSingle();
  if (existing) return existing as ConversationRow;

  const { data: created, error } = await supabase
    .from('conversations')
    .insert({ product_id: productId, buyer_id: buyerId, seller_id: sellerId })
    .select('*, product:products(*, shop:shops(*))')
    .single();
  if (error) throw error;
  return created as ConversationRow;
}

export async function fetchMessages(conversationId: string): Promise<MessageRow[]> {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as MessageRow[];
}

export async function sendMessage(conversationId: string, senderId: string, body: string) {
  const { error } = await supabase.from('messages').insert({
    conversation_id: conversationId,
    sender_id: senderId,
    body: body.trim(),
  });
  if (error) throw error;
  await supabase
    .from('conversations')
    .update({ last_message_at: new Date().toISOString() })
    .eq('id', conversationId);
}

export async function markConversationRead(conversationId: string, isBuyer: boolean) {
  const patch = isBuyer ? { read_by_buyer: true } : { read_by_seller: true };
  await supabase.from('messages').update(patch).eq('conversation_id', conversationId);
}

export function subscribeToMessages(conversationId: string, onInsert: (m: MessageRow) => void) {
  return supabase
    .channel(`messages-${conversationId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `conversation_id=eq.${conversationId}`,
      },
      (payload) => onInsert(payload.new as MessageRow)
    )
    .subscribe();
}

export function subscribeToConversationList(userId: string, onChange: () => void) {
  return supabase
    .channel(`conversations-${userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'conversations' },
      (payload) => {
        const row = payload.new as ConversationRow | null;
        if (row && (row.buyer_id === userId || row.seller_id === userId)) onChange();
      }
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages' },
      () => onChange()
    )
    .subscribe();
}

export async function fetchPartnerName(conversation: ConversationRow, userId: string): Promise<string> {
  const partnerId = conversation.buyer_id === userId ? conversation.seller_id : conversation.buyer_id;
  if (!partnerId) return 'CCTU User';
  const { data } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('id', partnerId)
    .maybeSingle();
  return data?.full_name ?? 'CCTU User';
}

// ============ ORDERS ============

export type OrderRow = {
  id: string;
  product_id: string;
  buyer_id: string | null;
  seller_id: string | null;
  status: 'order_placed' | 'confirmed' | 'out_for_delivery' | 'delivered_paid';
  price: number;
  delivery_notes: string | null;
  reviewed: boolean;
  created_at: string;
  product?: Product;
};

export const ORDER_STEPS = [
  { key: 'order_placed', label: 'Order Placed' },
  { key: 'confirmed', label: 'Confirmed by Seller' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'delivered_paid', label: 'Delivered & Paid' },
] as const;

export async function fetchMyOrders(userId: string, isSeller: boolean): Promise<OrderRow[]> {
  const col = isSeller ? 'seller_id' : 'buyer_id';
  const { data, error } = await supabase
    .from('orders')
    .select('*, product:products(*, shop:shops(*))')
    .eq(col, userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as OrderRow[];
}

export async function placeOrder(product: Product, buyerId: string): Promise<OrderRow> {
  const { data, error } = await supabase
    .from('orders')
    .insert({
      product_id: product.id,
      buyer_id: buyerId,
      seller_id: product.seller_id,
      price: product.price,
      status: 'order_placed',
    })
    .select('*, product:products(*, shop:shops(*))')
    .single();
  if (error) throw error;
  return data as OrderRow;
}

export async function advanceOrderStatus(order: OrderRow, nextStatus: OrderRow['status']) {
  const { error } = await supabase.from('orders').update({ status: nextStatus }).eq('id', order.id);
  if (error) throw error;
}

export function subscribeToOrders(userId: string, isSeller: boolean, onChange: () => void) {
  const col = isSeller ? 'seller_id' : 'buyer_id';
  return supabase
    .channel(`orders-${userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'orders', filter: `${col}=eq.${userId}` },
      () => onChange()
    )
    .subscribe();
}

// ============ REVIEWS ============

export async function submitVerifiedReview(input: {
  productId: string;
  orderId: string;
  buyerId: string;
  buyerName: string;
  rating: number;
  comment: string;
}): Promise<string | null> {
  const { error } = await supabase.from('reviews').insert({
    product_id: input.productId,
    order_id: input.orderId,
    buyer_id: input.buyerId,
    buyer_name: input.buyerName,
    rating: input.rating,
    comment: input.comment.trim(),
  });
  if (error) return error.message;
  await supabase.from('orders').update({ reviewed: true }).eq('id', input.orderId);
  return null;
}
