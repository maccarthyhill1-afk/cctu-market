import { useEffect, useState } from 'react';
import {
  Search,
  ShoppingCart,
  Bell,
  Home,
  LayoutGrid,
  MessageSquare,
  Package,
  User,
  MapPin,
  Flame,
} from 'lucide-react';
import type { Product, Flyer } from '@/lib/supabase';
import { CATEGORIES, fetchProducts, fetchFlyers } from '@/lib/supabase';
import { ProductCard } from '@/components/ProductCard';
import { fetchMyReactions, type MyReaction } from '@/lib/admin';
import { useAuth } from '@/lib/auth';

type Props = {
  onOpenProduct: (product: Product) => void;
  goTab: (tab: string) => void;
  installSlot?: React.ReactNode;
};

export function HomeScreen({ onOpenProduct, goTab, installSlot }: Props) {
  const [products, setProducts] = useState<Product[]>([]);
  const [flyers, setFlyers] = useState<Flyer[]>([]);
  const [category, setCategory] = useState<string>('All');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [flyerIndex, setFlyerIndex] = useState(0);
  const { session } = useAuth();
  const [myReactions, setMyReactions] = useState<MyReaction[]>([]);

  const loadReactions = async () => {
    if (!session?.user) {
      setMyReactions([]);
      return;
    }
    try {
      setMyReactions(await fetchMyReactions(session.user.id));
    } catch {
      /* reactions stay unhighlighted */
    }
  };

  useEffect(() => {
    void loadReactions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id]);

  useEffect(() => {
    const load = async () => {
      try {
        const [p, f] = await Promise.all([fetchProducts(category), fetchFlyers()]);
        setProducts(p);
        setFlyers(f);
        setError(null);
      } catch {
        setError('Could not load the marketplace. Check your connection and try again.');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [category]);

  useEffect(() => {
    if (flyers.length < 2) return;
    const t = setInterval(() => setFlyerIndex((i) => (i + 1) % flyers.length), 4000);
    return () => clearInterval(t);
  }, [flyers.length]);

  const visible = products.filter((p) =>
    search.trim() ? p.title.toLowerCase().includes(search.trim().toLowerCase()) : true
  );

  return (
    <div className="pb-4">
      <div className="px-4 pt-4">{installSlot}</div>

      {/* Promo carousel */}
      {flyers.length > 0 && (
        <div className="mt-3 px-4">
          <div className="relative h-36 overflow-hidden rounded-2xl bg-ink">
            {flyers.map((f, i) => (
              <img
                key={f.id}
                src={f.image_url}
                alt={f.title}
                className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
                  i === flyerIndex ? 'opacity-100' : 'opacity-0'
                }`}
              />
            ))}
            <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/30 to-transparent" />
            <div className="absolute bottom-3 left-4 right-4">
              <span className="inline-flex items-center gap-1 rounded-full bg-flame-500 px-2 py-0.5 text-[10px] font-bold text-white">
                <Flame className="h-3 w-3" /> PROMO
              </span>
              <p className="mt-1 text-sm font-bold text-white">{flyers[flyerIndex]?.title}</p>
            </div>
            <div className="absolute bottom-3 right-4 flex gap-1">
              {flyers.map((f, i) => (
                <span
                  key={f.id}
                  className={`h-1.5 rounded-full transition-all ${
                    i === flyerIndex ? 'w-4 bg-flame-500' : 'w-1.5 bg-white/60'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Category strip */}
      <div className="no-scrollbar mt-4 flex gap-2 overflow-x-auto px-4">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCategory(c)}
            className={`whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
              category === c
                ? 'border-ink bg-ink text-white'
                : 'border-ash-300 bg-white text-ink-soft hover:border-ink'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Feed */}
      <div className="mt-4 px-4">
        {loading ? (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="aspect-[3/4] animate-pulse rounded-xl bg-ash-200" />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-xl border border-ash-200 bg-white p-6 text-center text-sm text-ink-mute">
            {error}
          </div>
        ) : visible.length === 0 ? (
          <div className="rounded-xl border border-ash-200 bg-white p-6 text-center text-sm text-ink-mute">
            No products found{search ? ` for "${search}"` : ' in this category yet'}.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {visible.map((p) => {
              const mine = myReactions.filter((r) => r.product_id === p.id);
              return (
                <ProductCard
                  key={p.id}
                  product={p}
                  onOpen={() => onOpenProduct(p)}
                  myLikes={mine.some((r) => r.reaction === 'like')}
                  myFires={mine.some((r) => r.reaction === 'fire')}
                  onReacted={() => void loadReactions()}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Live view counter demo note */}
      <p className="mt-6 flex items-center justify-center gap-1 text-center text-[11px] text-ink-mute">
        <MapPin className="h-3 w-3" /> Campus, Abura, Pedu & Amamoma deliveries - Payment on
        Delivery only
      </p>
    </div>
  );
}

export function HomeSearchBar({
  search,
  setSearch,
  unread,
  installSlot,
}: {
  search: string;
  setSearch: (v: string) => void;
  unread: number;
  installSlot?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2 px-4 py-3">
      <div className="relative flex-1">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-mute" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search chargers, cookers, calculators..."
          className="w-full rounded-full border border-ash-200 bg-white py-2.5 pl-9 pr-4 text-sm outline-none placeholder:text-ink-mute focus:border-flame-500"
        />
      </div>
      {installSlot}
      <button
        type="button"
        onClick={() => goTabUnread()}
        className="relative rounded-full border border-ash-200 bg-white p-2.5"
        aria-label="Messages"
      >
        <Bell className="h-4 w-4 text-ink" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-flame-500 px-1 text-[9px] font-bold text-white">
            {unread}
          </span>
        )}
      </button>
      <button
        type="button"
        onClick={() => goTabOrders()}
        className="rounded-full border border-ash-200 bg-white p-2.5"
        aria-label="Orders"
      >
        <ShoppingCart className="h-4 w-4 text-ink" />
      </button>
    </div>
  );
}

// placeholder navigation triggers wired in App shell
function goTabUnread() {
  window.dispatchEvent(new CustomEvent('cctu:tab', { detail: 'Messages' }));
}
function goTabOrders() {
  window.dispatchEvent(new CustomEvent('cctu:tab', { detail: 'Orders' }));
}
