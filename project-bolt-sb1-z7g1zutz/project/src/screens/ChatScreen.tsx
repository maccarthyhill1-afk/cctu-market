import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Send,
  ShieldCheck,
  Package,
  Loader2,
  MessageSquare,
  Store,
  User as UserIcon,
} from 'lucide-react';
import type { Product } from '@/lib/supabase';
import { formatGhs } from '@/lib/supabase';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { VerifiedBadge } from '@/components/ProductCard';
import type { ConversationRow, MessageRow } from '@/lib/messaging';
import {
  fetchMessages,
  sendMessage,
  markConversationRead,
  subscribeToMessages,
  fetchPartnerName,
} from '@/lib/messaging';

type Props = {
  conversation: ConversationRow;
  onBack: () => void;
  onViewProduct: (product: Product) => void;
  onTrackOrder: (productId: string) => void;
};

export function ChatScreen({ conversation, onBack, onViewProduct, onTrackOrder }: Props) {
  const { session, profile } = useAuth();
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [partnerName, setPartnerName] = useState('Loading...');
  const bottomRef = useRef<HTMLDivElement>(null);
  const userId = session!.user.id;
  const isBuyer = conversation.buyer_id === userId;
  const product = conversation.product;

  useEffect(() => {
    void (async () => {
      try {
        setMessages(await fetchMessages(conversation.id));
      } catch {
        setMessages([]);
      }
      setPartnerName(await fetchPartnerName(conversation, userId));
      await markConversationRead(conversation.id, isBuyer);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversation.id]);

  useEffect(() => {
    const channel = subscribeToMessages(conversation.id, (m) => {
      setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
      void markConversationRead(conversation.id, isBuyer);
    });
    return () => {
      void channel.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversation.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      await sendMessage(conversation.id, userId, body);
      setDraft('');
    } catch {
      // keep the draft so the user can retry
    } finally {
      setSending(false);
    }
  };

  const shopVerified = !!product?.shop?.verified;

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col md:h-[calc(100vh-10rem)]">
      {/* Chat header */}
      <div className="sticky top-[4.5rem] z-20 flex items-center gap-3 border-b border-ash-200 bg-white px-4 py-3 md:top-0">
        <button type="button" onClick={onBack} aria-label="Back" className="rounded-full p-1.5 hover:bg-ash-100">
          <ArrowLeft className="h-5 w-5 text-ink" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <p className="truncate text-sm font-bold text-ink">{partnerName}</p>
            {shopVerified && <VerifiedBadge compact />}
          </div>
          <p className="truncate text-[11px] text-ink-mute">
            {isBuyer ? 'Seller - responds within minutes' : 'Buyer - interested in your item'}
          </p>
        </div>
        {isBuyer && product && (
          <button
            type="button"
            onClick={() => onTrackOrder(product.id)}
            className="flex items-center gap-1 rounded-full bg-ash-100 px-3 py-1.5 text-[11px] font-bold text-ink"
          >
            <Package className="h-3.5 w-3.5" /> Track Order
          </button>
        )}
      </div>

      {/* Pinned product summary card */}
      {product && (
        <button
          type="button"
          onClick={() => onViewProduct(product)}
          className="mx-4 mt-3 flex items-center gap-3 rounded-xl border border-ash-200 bg-white p-3 text-left"
        >
          <img src={product.media_urls[0]} alt="" className="h-12 w-12 rounded-lg object-cover" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-ink">{product.title}</p>
            <p className="text-sm font-extrabold text-flame-600">{formatGhs(product.price)}</p>
          </div>
          <span className="rounded-full bg-flame-50 px-2 py-1 text-[10px] font-bold text-flame-600">
            {isBuyer ? 'Pay on Delivery' : 'Your Listing'}
          </span>
        </button>
      )}

      {/* Messages */}
      <div className="flex-1 space-y-2 overflow-y-auto px-4 py-4">
        {messages.length === 0 && (
          <div className="mt-8 text-center text-sm text-ink-mute">
            <MessageSquare className="mx-auto h-8 w-8 text-ash-300" />
            <p className="mt-2">No messages yet. Say hello and negotiate your handover spot.</p>
          </div>
        )}
        {messages.map((m) => {
          const mine = m.sender_id === userId;
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${
                  mine
                    ? 'rounded-br-md bg-flame-500 text-white'
                    : 'rounded-bl-md border border-ash-200 bg-white text-ink'
                }`}
              >
                <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
                <p className={`mt-1 text-right text-[10px] ${mine ? 'text-white/70' : 'text-ink-mute'}`}>
                  {new Date(m.created_at).toLocaleTimeString('en-GB', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <div className="pb-safe border-t border-ash-200 bg-white px-4 py-3">
        <form onSubmit={submit} className="flex items-center gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Type a message..."
            className="flex-1 rounded-full border border-ash-300 bg-ash-50 px-4 py-2.5 text-sm outline-none focus:border-flame-500"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            aria-label="Send"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-flame-500 text-white disabled:opacity-50"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </button>
        </form>
        <p className="mt-2 flex items-center gap-1 text-center text-[10px] text-ink-mute">
          <ShieldCheck className="h-3 w-3" /> Chat stays in-app. Pay only at handover - cash or
          Mobile Money.
        </p>
      </div>
    </div>
  );
}

export function InboxList({
  conversations,
  userId,
  isSeller,
  onOpen,
}: {
  conversations: ConversationRow[];
  userId: string;
  isSeller: boolean;
  onOpen: (c: ConversationRow) => void;
}) {
  const [names, setNames] = useState<Record<string, string>>({});
  const [unreadMap, setUnreadMap] = useState<Record<string, boolean>>({});

  const isBuyer = conversations.every((c) => c.buyer_id === userId);

  useEffect(() => {
    void (async () => {
      const entries: [string, string][] = await Promise.all(
        conversations.map(async (c) => {
          const id = c.buyer_id === userId ? c.seller_id : c.buyer_id;
          const { data } = await supabase
            .from('profiles')
            .select('full_name')
            .eq('id', id)
            .maybeSingle();
          return [c.id, data?.full_name ?? 'CCTU User'] as [string, string];
        })
      );
      setNames(Object.fromEntries(entries));

      // Last message per conversation decides the unread dot.
      const unreadEntries: [string, boolean][] = await Promise.all(
        conversations.map(async (c) => {
          const { data } = await supabase
            .from('messages')
            .select('read_by_buyer, read_by_seller, sender_id')
            .eq('conversation_id', c.id)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          if (!data || data.sender_id === userId) return [c.id, false] as [string, boolean];
          const buyer = c.buyer_id === userId;
          return [c.id, buyer ? !data.read_by_buyer : !data.read_by_seller] as [string, boolean];
        })
      );
      setUnreadMap(Object.fromEntries(unreadEntries));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversations.length]);

  if (conversations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ash-100">
          <MessageSquare className="h-7 w-7 text-ink-mute" />
        </div>
        <h2 className="mt-4 text-lg font-extrabold text-ink">No conversations yet</h2>
        <p className="mt-1 max-w-xs text-sm text-ink-mute">
          {isSeller
            ? 'When buyers message you about your listings, chats appear here.'
            : 'Tap "Message Seller" on any product to start negotiating in-app.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3 px-4 py-4">
      <p className="text-xs font-bold uppercase tracking-wide text-ink-mute">
        {isSeller ? 'Buyers messaging you' : 'Verified sellers you chat with'}
      </p>
      {conversations.map((c) => {
        const product = c.product;
        const unread = unreadMap[c.id] ?? false;
        return (
          <button
            key={c.id}
            type="button"
            onClick={() => onOpen(c)}
            className="flex w-full items-center gap-3 rounded-xl border border-ash-200 bg-white p-3 text-left transition hover:border-ink"
          >
            {product?.media_urls[0] ? (
              <img src={product.media_urls[0]} alt="" className="h-12 w-12 rounded-lg object-cover" />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-ash-100">
                <Store className="h-5 w-5 text-ink-mute" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-sm font-bold text-ink">{names[c.id] ?? 'CCTU User'}</p>
                {product?.shop?.verified && <VerifiedBadge compact />}
              </div>
              <p className="truncate text-xs text-ink-mute">{product?.title ?? 'Product'}</p>
              <p className="text-[11px] text-ink-mute">
                {new Date(c.last_message_at).toLocaleDateString('en-GB', {
                  day: 'numeric',
                  month: 'short',
                })}
                {' - '}
                {product ? formatGhs(product.price) : ''}
              </p>
            </div>
            {unread && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-flame-500" />}
          </button>
        );
      })}
    </div>
  );
}
