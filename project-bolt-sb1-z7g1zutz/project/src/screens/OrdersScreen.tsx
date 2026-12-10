import { useEffect, useState } from 'react';
import {
  Package,
  CheckCircle2,
  Circle,
  Star,
  Loader2,
  ArrowLeft,
  MessageSquare,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { formatGhs, type Product } from '@/lib/supabase';
import { VerifiedBadge } from '@/components/ProductCard';
import type { OrderRow } from '@/lib/messaging';
import {
  ORDER_STEPS,
  fetchMyOrders,
  advanceOrderStatus,
  submitVerifiedReview,
  subscribeToOrders,
} from '@/lib/messaging';

type Props = {
  onOpenChat: (productId: string) => void;
  onViewProduct: (product: Product) => void;
};

export function OrdersScreen(_props: Props) {
  const { session, profile } = useAuth();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!session?.user) return;
    try {
      setOrders(await fetchMyOrders(session.user.id, profile?.role === 'seller'));
      setError(null);
    } catch {
      setError('Could not load your orders. Check your connection.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id, profile?.role]);

  useEffect(() => {
    if (!session?.user) return;
    const channel = subscribeToOrders(session.user.id, profile?.role === 'seller', () => void load());
    return () => {
      void channel.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id, profile?.role]);

  if (!session) {
    return (
      <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ash-100">
          <Package className="h-7 w-7 text-ink-mute" />
        </div>
        <h2 className="mt-4 text-lg font-extrabold text-ink">Track your orders</h2>
        <p className="mt-1 max-w-xs text-sm text-ink-mute">
          Sign in and place a Pay-on-Delivery order to follow it through the 4-step tracker.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-flame-500" />
      </div>
    );
  }

  if (error) {
    return <p className="px-6 py-16 text-center text-sm text-ink-mute">{error}</p>;
  }

  if (orders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ash-100">
          <Package className="h-7 w-7 text-ink-mute" />
        </div>
        <h2 className="mt-4 text-lg font-extrabold text-ink">No orders yet</h2>
        <p className="mt-1 max-w-xs text-sm text-ink-mute">
          Tap "Order Now (Pay on Delivery)" on any product to place your first order.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4 px-4 py-4">
      <p className="text-xs font-bold uppercase tracking-wide text-ink-mute">
        {profile?.role === 'seller' ? 'Orders on your listings' : 'Your Pay-on-Delivery orders'}
      </p>
      {orders.map((o) => (
        <OrderCard
          key={o.id}
          order={o}
          isSeller={profile?.role === 'seller'}
          onOpenChat={() => _props.onOpenChat(o.product_id)}
          onViewProduct={_props.onViewProduct}
          onChanged={() => void load()}
        />
      ))}
    </div>
  );
}

function OrderCard({
  order,
  isSeller,
  onOpenChat,
  onViewProduct,
  onChanged,
}: {
  order: OrderRow;
  isSeller: boolean;
  onOpenChat: () => void;
  onViewProduct: (p: Product) => void;
  onChanged: () => void;
}) {
  const [advancing, setAdvancing] = useState(false);
  const [showReview, setShowReview] = useState(false);
  const stepIndex = ORDER_STEPS.findIndex((s) => s.key === order.status);
  const delivered = order.status === 'delivered_paid';
  const product = order.product;

  const advance = async () => {
    if (advancing || stepIndex >= ORDER_STEPS.length - 1) return;
    setAdvancing(true);
    try {
      await advanceOrderStatus(order, ORDER_STEPS[stepIndex + 1].key);
      onChanged();
    } finally {
      setAdvancing(false);
    }
  };

  return (
    <div className="rounded-2xl border border-ash-200 bg-white p-4">
      {product && (
        <button type="button" onClick={() => onViewProduct(product)} className="flex w-full items-center gap-3 text-left">
          <img src={product.media_urls[0]} alt="" className="h-14 w-14 rounded-lg object-cover" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-sm font-bold text-ink">{product.title}</p>
              {product.shop?.verified && <VerifiedBadge compact />}
            </div>
            <p className="text-sm font-extrabold text-flame-600">{formatGhs(order.price)}</p>
            <p className="text-[11px] text-ink-mute">
              {new Date(order.created_at).toLocaleDateString('en-GB', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </p>
          </div>
        </button>
      )}

      {/* 4-step tracker */}
      <div className="mt-4 flex items-center">
        {ORDER_STEPS.map((step, i) => (
          <div key={step.key} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center">
              {i <= stepIndex ? (
                <CheckCircle2 className="h-5 w-5 text-green-600" />
              ) : (
                <Circle className="h-5 w-5 text-ash-300" />
              )}
              <span
                className={`mt-1 w-16 text-center text-[9px] font-semibold leading-tight ${
                  i <= stepIndex ? 'text-ink' : 'text-ink-mute'
                }`}
              >
                {step.label}
              </span>
            </div>
            {i < ORDER_STEPS.length - 1 && (
              <div className={`mx-1 mb-4 h-0.5 flex-1 ${i < stepIndex ? 'bg-green-600' : 'bg-ash-200'}`} />
            )}
          </div>
        ))}
      </div>

      {/* Actions */}
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={onOpenChat}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border-2 border-ink py-2.5 text-xs font-bold text-ink hover:bg-ash-100"
        >
          <MessageSquare className="h-3.5 w-3.5" /> Open Chat
        </button>

        {isSeller && !delivered && (
          <button
            type="button"
            onClick={advance}
            disabled={advancing}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-flame-500 py-2.5 text-xs font-bold text-white hover:bg-flame-600 disabled:opacity-60"
          >
            {advancing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Mark "{ORDER_STEPS[stepIndex + 1]?.label}"
          </button>
        )}

        {delivered && !order.reviewed && !isSeller && (
          <button
            type="button"
            onClick={() => setShowReview(true)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-green-600 py-2.5 text-xs font-bold text-white hover:bg-green-700"
          >
            <Star className="h-3.5 w-3.5" /> Rate & Review
          </button>
        )}

        {delivered && order.reviewed && (
          <span className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-green-50 py-2.5 text-xs font-bold text-green-700">
            <CheckCircle2 className="h-3.5 w-3.5" /> Reviewed
          </span>
        )}
      </div>

      {!delivered && !isSeller && (
        <p className="mt-3 text-[11px] text-ink-mute">
          Your verified review unlocks once the seller ticks "Delivered & Paid".
        </p>
      )}

      {showReview && product && (
        <ReviewModal
          orderId={order.id}
          productId={product.id}
          productTitle={product.title}
          buyerName="You"
          onClose={() => setShowReview(false)}
          onSubmitted={onChanged}
        />
      )}
    </div>
  );
}

function ReviewModal({
  orderId,
  productId,
  productTitle,
  buyerName,
  onClose,
  onSubmitted,
}: {
  orderId: string;
  productId: string;
  productTitle: string;
  buyerName: string;
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const { session } = useAuth();
  const [rating, setRating] = useState(5);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    if (!session?.user) return;
    setBusy(true);
    setErr(null);
    const error = await submitVerifiedReview({
      orderId,
      productId,
      buyerId: session.user.id,
      buyerName,
      rating,
      comment,
    });
    setBusy(false);
    if (error) setErr(error);
    else {
      onClose();
      onSubmitted();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-4 sm:items-center">
      <div className="w-full max-w-md rounded-2xl bg-white p-6">
        <h3 className="text-lg font-extrabold text-ink">Write a Verified Review</h3>
        <p className="mt-1 text-sm text-ink-mute">
          {productTitle} - your rating comes from a confirmed Pay-on-Delivery purchase.
        </p>

        {err && <p className="mt-3 text-sm text-red-600">{err}</p>}

        <div className="mt-4 flex justify-center gap-2" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onMouseEnter={() => setHover(n)}
              onClick={() => setRating(n)}
              aria-label={`${n} star${n > 1 ? 's' : ''}`}
            >
              <Star
                className={`h-9 w-9 transition ${
                  n <= (hover || rating) ? 'fill-flame-500 text-flame-500' : 'text-ash-300'
                }`}
              />
            </button>
          ))}
        </div>

        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={4}
          placeholder="How was the product quality and the seller's delivery?"
          className="mt-4 w-full rounded-xl border border-ash-300 bg-white p-3 text-sm outline-none focus:border-flame-500"
        />

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border-2 border-ash-300 py-2.5 text-sm font-bold text-ink-mute"
          >
            Later
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={busy || comment.trim().length < 3}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-flame-500 py-2.5 text-sm font-bold text-white disabled:opacity-60"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Submit Review
          </button>
        </div>
      </div>
    </div>
  );
}

