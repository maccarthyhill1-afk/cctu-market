import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Eye,
  ShieldCheck,
  Star,
  BadgeCheck,
  Store,
  MessageSquare,
  ShoppingBag,
  MapPin,
  Flame,
  Heart,
  Lock,
} from 'lucide-react';
import type { Product, Review } from '@/lib/supabase';
import { formatGhs, countProductView, CATEGORIES, fetchReviews, fetchProduct } from '@/lib/supabase';
import { fetchMyReactions } from '@/lib/admin';
import { useAuth } from '@/lib/auth';
import { VerifiedBadge } from '@/components/ProductCard';
import { ReactionButtons } from '@/components/ReactionButtons';

type Props = {
  product: Product;
  onBack: () => void;
  onRequireAuth: () => void;
  onMessageSeller: (p: Product) => void;
  onOrderNow: (p: Product) => void;
};

export function ProductDetail({ product: initial, onBack, onMessageSeller, onOrderNow }: Props) {
  const [product, setProduct] = useState(initial);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [showReviews, setShowReviews] = useState(false);
  const [mediaIndex, setMediaIndex] = useState(0);
  const { session } = useAuth();
  const [myReactions, setMyReactions] = useState({ like: false, fire: false });

  // Load this user's existing reactions on the product.
  useEffect(() => {
    if (!session?.user) {
      setMyReactions({ like: false, fire: false });
      return;
    }
    void (async () => {
      try {
        const mine = await fetchMyReactions(session.user.id);
        const hit = mine.find((r) => r.product_id === initial.id);
        setMyReactions({ like: hit?.reaction === 'like', fire: hit?.reaction === 'fire' });
      } catch {
        setMyReactions({ like: false, fire: false });
      }
    })();
  }, [session?.user?.id, initial.id]);

  const refreshProduct = async () => {
    const fresh = await fetchProduct(initial.id);
    if (fresh) setProduct(fresh);
  };

  // Every-visit view counting: runs on every open of the detail page.
  useEffect(() => {
    let cancelled = false;
    const visit = async () => {
      await countProductView(initial.id);
      if (cancelled) return;
      setProduct((p) => ({ ...p, views_count: p.views_count + 1 }));
    };
    void visit();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial.id]);

  useEffect(() => {
    void (async () => {
      try {
        setReviews(await fetchReviews(initial.id));
      } catch {
        setReviews([]);
      }
    })();
  }, [initial.id]);

  const categoryLabel = CATEGORIES.find((c) => c === product.category) ?? product.category;

  return (
    <div className="pb-24">
      <div className="sticky top-0 z-30 flex items-center gap-3 bg-white/95 px-4 py-3 backdrop-blur">
        <button type="button" onClick={onBack} aria-label="Back" className="rounded-full p-1.5 hover:bg-ash-100">
          <ArrowLeft className="h-5 w-5 text-ink" />
        </button>
        <p className="truncate text-sm font-bold text-ink">{product.title}</p>
      </div>

      {/* Media gallery */}
      <div className="relative aspect-[4/3] bg-ash-100">
        <img
          src={product.media_urls[mediaIndex]}
          alt={product.title}
          className="h-full w-full object-cover"
        />
        {product.media_urls.length > 1 && (
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
            {product.media_urls.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Image ${i + 1}`}
                onClick={() => setMediaIndex(i)}
                className={`h-1.5 rounded-full transition-all ${
                  i === mediaIndex ? 'w-5 bg-flame-500' : 'w-1.5 bg-white/80'
                }`}
              />
            ))}
          </div>
        )}
        <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-flame-500 px-2.5 py-1 text-[11px] font-bold text-white">
          <Lock className="h-3 w-3" /> Strictly Payment on Delivery
        </span>
      </div>

      <div className="space-y-4 px-4 pt-4">
        {/* Title, price, live counters */}
        <div>
          <h1 className="text-lg font-extrabold leading-snug text-ink">{product.title}</h1>
          <p className="mt-1 text-2xl font-extrabold text-flame-600">{formatGhs(product.price)}</p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-mute">
              <span className="inline-flex items-center gap-1">
                <Eye className="h-4 w-4" /> {product.views_count} views
              </span>
            </div>
            <ReactionButtons
              productId={product.id}
              likes={product.likes_count}
              fires={product.fires_count}
              myLikes={myReactions.like}
              myFires={myReactions.fire}
              size="lg"
              onChanged={refreshProduct}
            />
          </div>
          <button
            type="button"
            onClick={() => setShowReviews(true)}
            className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-ash-100 px-3 py-1.5"
          >
            <Star className="h-4 w-4 fill-flame-500 text-flame-500" />
            <span className="text-sm font-bold text-ink">{Number(product.rating_avg).toFixed(1)}</span>
            <span className="text-xs text-ink-mute">
              Tap to see {product.rating_count} Verified Reviews
            </span>
          </button>
        </div>

        {/* Seller storefront card */}
        <div className="flex items-center gap-3 rounded-xl border border-ash-200 bg-white p-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-ash-100">
            <Store className="h-5 w-5 text-ink" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-sm font-bold text-ink">{product.shop?.name}</p>
              {product.shop?.verified && <VerifiedBadge />}
            </div>
            <p className="flex items-center gap-1 text-xs text-ink-mute">
              <MapPin className="h-3 w-3" /> {product.campus_location} - responds within minutes
            </p>
          </div>
          <BadgeCheck className="h-5 w-5 text-flame-500" />
        </div>

        {/* Specifications */}
        <div className="overflow-hidden rounded-xl border border-ash-200 bg-white">
          <p className="border-b border-ash-200 bg-ash-50 px-4 py-2 text-xs font-bold uppercase tracking-wide text-ink-mute">
            Specifications
          </p>
          <dl className="divide-y divide-ash-100 text-sm">
            {[
              ['Category', categoryLabel],
              ['Condition', product.condition],
              ['Brand', product.brand],
              ['Delivery Zone', product.delivery_zone],
              ['Handover Terms', product.handover_terms],
            ].map(([k, v]) => (
              <div key={k} className="flex gap-4 px-4 py-2.5">
                <dt className="w-32 shrink-0 text-ink-mute">{k}</dt>
                <dd className="font-medium text-ink">{v}</dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Description */}
        <div className="rounded-xl border border-ash-200 bg-white p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-ink-mute">Description</p>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-soft">
            {product.description}
          </p>
        </div>

        {/* Verified buyer reviews */}
        <div className="rounded-xl border border-ash-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wide text-ink-mute">
              Verified Buyer Reviews
            </p>
            <button
              type="button"
              onClick={() => setShowReviews(true)}
              className="text-xs font-semibold text-flame-600"
            >
              See all ({product.rating_count})
            </button>
          </div>
          {reviews.slice(0, 2).map((r) => (
            <ReviewItem key={r.id} review={r} />
          ))}
          {reviews.length === 0 && (
            <p className="mt-2 text-sm text-ink-mute">
              No reviews yet - reviews unlock only after a confirmed delivery.
            </p>
          )}
        </div>
      </div>

      {/* Reviews sheet */}
      {showReviews && (
        <div className="fixed inset-0 z-50 flex items-end bg-ink/60 sm:items-center sm:justify-center">
          <div className="max-h-[80vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 sm:max-w-lg sm:rounded-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-lg font-extrabold text-ink">Ratings & Reviews</p>
                <p className="text-sm text-ink-mute">
                  {Number(product.rating_avg).toFixed(1)} ★ ({product.rating_count} Verified
                  Reviews)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowReviews(false)}
                className="rounded-full bg-ash-100 px-3 py-1 text-sm font-semibold text-ink"
              >
                Close
              </button>
            </div>
            <div className="space-y-3">
              {reviews.map((r) => (
                <ReviewItem key={r.id} review={r} />
              ))}
              {reviews.length === 0 && (
                <p className="text-sm text-ink-mute">No verified reviews yet.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Sticky bottom action bar */}
      <div className="pb-safe fixed bottom-0 left-0 right-0 z-40 flex gap-3 border-t border-ash-200 bg-white px-4 py-3">
        <button
          type="button"
          onClick={() => onMessageSeller(product)}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl border-2 border-ink px-4 py-3 text-sm font-bold text-ink transition hover:bg-ash-100"
        >
          <MessageSquare className="h-4 w-4" /> Message Seller
        </button>
        <button
          type="button"
          onClick={() => onOrderNow(product)}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-flame-500 px-4 py-3 text-sm font-bold text-white transition hover:bg-flame-600"
        >
          <ShoppingBag className="h-4 w-4" /> Order Now (Pay on Delivery)
        </button>
      </div>
    </div>
  );
}

function ReviewItem({ review }: { review: Review }) {
  const date = new Date(review.created_at);
  return (
    <div className="mt-3 rounded-lg bg-ash-50 p-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold text-ink">{review.buyer_name}</p>
        <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-bold text-green-700">
          <ShieldCheck className="h-3 w-3" /> Verified CCTU Purchase
        </span>
      </div>
      <div className="mt-1 flex items-center gap-1">
        {Array.from({ length: 5 }).map((_, i) => (
          <Star
            key={i}
            className={`h-3.5 w-3.5 ${
              i < review.rating ? 'fill-flame-500 text-flame-500' : 'text-ash-300'
            }`}
          />
        ))}
        <span className="ml-1 text-[11px] text-ink-mute">
          {date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
        </span>
      </div>
      <p className="mt-1.5 text-sm text-ink-soft">{review.comment}</p>
    </div>
  );
}
