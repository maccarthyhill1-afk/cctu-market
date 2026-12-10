import { ShieldCheck, Star, Eye, Flame, Heart } from 'lucide-react';
import type { Product } from '@/lib/supabase';
import { formatGhs } from '@/lib/supabase';
import { ReactionButtons } from '@/components/ReactionButtons';

export function VerifiedBadge({ compact = false }: { compact?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-ink text-white font-semibold ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-xs'
      }`}
      title="This seller is vetted with an admin reference code"
    >
      <ShieldCheck className={compact ? 'h-2.5 w-2.5' : 'h-3 w-3'} />
      {!compact && 'CCTU Market Verified'}
    </span>
  );
}

export function RatingSummary({
  avg,
  count,
  onClick,
  compact = false,
}: {
  avg: number;
  count: number;
  onClick?: () => void;
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1 ${onClick ? 'hover:opacity-75' : 'cursor-default'}`}
    >
      <Star className={`${compact ? 'h-3 w-3' : 'h-4 w-4'} fill-flame-500 text-flame-500`} />
      <span className={`${compact ? 'text-xs' : 'text-sm'} font-bold text-ink`}>
        {Number(avg).toFixed(1)}
      </span>
      <span className={`${compact ? 'text-[11px]' : 'text-xs'} text-ink-mute`}>
        ({count} Verified)
      </span>
    </button>
  );
}

export function ProductCard({
  product,
  onOpen,
  myLikes = false,
  myFires = false,
  onReacted,
}: {
  product: Product;
  onOpen: () => void;
  myLikes?: boolean;
  myFires?: boolean;
  onReacted?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex h-full flex-col overflow-hidden rounded-xl border border-ash-200 bg-white text-left shadow-sm transition hover:shadow-md"
    >
      <div className="relative aspect-square bg-ash-100">
        <img
          src={product.media_urls[0]}
          alt={product.title}
          loading="lazy"
          className="h-full w-full object-cover"
        />
        <span className="absolute left-2 top-2 rounded-full bg-flame-500 px-2 py-0.5 text-[10px] font-bold text-white">
          Pay on Delivery
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-2.5">
        <p className="line-clamp-2 text-sm font-medium leading-snug text-ink">{product.title}</p>
        <p className="text-base font-extrabold text-flame-600">{formatGhs(product.price)}</p>
        <div className="flex items-center gap-1">
          <span className="truncate text-[11px] text-ink-mute">{product.shop?.name}</span>
          {product.shop?.verified && <VerifiedBadge compact />}
        </div>
        <RatingSummary avg={product.rating_avg} count={product.rating_count} compact />
        <div className="mt-auto flex items-center justify-between pt-1 text-[11px] text-ink-mute">
          <span className="inline-flex items-center gap-1">
            <Eye className="h-3 w-3" />
            {product.views_count}
          </span>
          <ReactionButtons
            productId={product.id}
            likes={product.likes_count}
            fires={product.fires_count}
            myLikes={myLikes}
            myFires={myFires}
            onChanged={onReacted}
          />
        </div>
      </div>
    </button>
  );
}
