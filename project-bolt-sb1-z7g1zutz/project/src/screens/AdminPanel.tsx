import { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Loader2,
  LogOut,
  Plus,
  Copy,
  Check,
  Ban,
  BadgeCheck,
  Package,
  Image as ImageIcon,
  MessagesSquare,
  ShoppingCart,
  X,
} from 'lucide-react';
import {
  adminApi,
  adminListOrders,
  adminListConversations,
  adminReadMessages,
  adminListShops,
  adminListProducts,
  adminListFlyers,
  type AdminOrderRow,
  type AdminConversationRow,
  type AdminMessageRow,
  type CodeRow,
} from '@/lib/admin';
import { formatGhs } from '@/lib/supabase';

const SESSION_KEY = 'cctu-admin-session';

export function AdminPanel({ onExit }: { onExit: () => void }) {
  const [passkey, setPasskey] = useState<string | null>(() =>
    sessionStorage.getItem(SESSION_KEY)
  );
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const tryLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setChecking(true);
    setError(null);
    try {
      const ok = await adminApi.checkPasskey(input);
      if (ok) {
        sessionStorage.setItem(SESSION_KEY, input);
        setPasskey(input);
      } else {
        setError('Invalid admin passkey.');
      }
    } catch {
      setError('Could not verify. Try again.');
    } finally {
      setChecking(false);
    }
  };

  if (!passkey) {
    return (
      <div className="flex flex-col items-center justify-center px-6 py-20">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-ink">
          <ShieldCheck className="h-8 w-8 text-flame-500" />
        </div>
        <h2 className="mt-4 text-xl font-extrabold text-ink">Admin Control Panel</h2>
        <p className="mt-1 max-w-sm text-center text-sm text-ink-mute">
          Master oversight of reference codes, seller verification, product approvals, orders,
          reviews and chats.
        </p>
        <form onSubmit={tryLogin} className="mt-6 w-full max-w-xs space-y-3">
          {error && <p className="text-center text-sm text-red-600">{error}</p>}
          <input
            type="password"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Admin master passkey"
            className="w-full rounded-xl border border-ash-300 bg-white px-4 py-3 text-sm outline-none focus:border-flame-500"
          />
          <button
            type="submit"
            disabled={checking || !input}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-flame-500 py-3 text-sm font-bold text-white disabled:opacity-60"
          >
            {checking && <Loader2 className="h-4 w-4 animate-spin" />} Unlock Panel
          </button>
          <button type="button" onClick={onExit} className="w-full py-2 text-sm font-semibold text-ink-mute">
            Back to marketplace
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="px-4 py-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-extrabold text-ink">Admin Control Panel</h2>
          <p className="text-xs text-ink-mute">Master oversight unlocked</p>
        </div>
        <button
          type="button"
          onClick={() => {
            sessionStorage.removeItem(SESSION_KEY);
            onExit();
          }}
          className="flex items-center gap-1.5 rounded-xl border-2 border-ash-300 px-3 py-2 text-xs font-bold text-ink-mute hover:text-red-600"
        >
          <LogOut className="h-3.5 w-3.5" /> Lock Panel
        </button>
      </div>

      <div className="mt-4 space-y-4">
        <CodesSection passkey={passkey} />
        <VerificationSection passkey={passkey} />
        <ApprovalSection passkey={passkey} />
        <FlyerSection passkey={passkey} />
        <OrdersSection passkey={passkey} />
        <ChatMonitorSection passkey={passkey} />
      </div>
    </div>
  );
}

function Section({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: typeof Package;
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-ash-200 bg-white">
      <p className="flex items-center gap-2 border-b border-ash-200 bg-ash-50 px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-ink-mute">
        <Icon className="h-4 w-4 text-flame-500" /> {title}
      </p>
      <div className="p-4">{children}</div>
    </div>
  );
}

function CodesSection({ passkey }: { passkey: string }) {
  const [codes, setCodes] = useState<CodeRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const load = async () => {
    try {
      setCodes(await adminApi.listCodes(passkey));
    } catch {
      setCodes([]);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const generate = async () => {
    setBusy(true);
    try {
      await adminApi.generateCode(passkey);
      await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="Reference Code Manager" icon={ShieldCheck}>
      <button
        type="button"
        onClick={() => void generate()}
        disabled={busy}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-ink py-2.5 text-sm font-bold text-white disabled:opacity-60"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
        Generate One-Time Code
      </button>
      <div className="mt-3 space-y-2">
        {codes.slice(0, 8).map((c) => (
          <div key={c.code} className="flex items-center justify-between rounded-xl bg-ash-50 px-3 py-2">
            <div>
              <p className="font-mono text-sm font-bold tracking-widest text-ink">{c.code}</p>
              <p className="text-[10px] text-ink-mute">
                {c.used
                  ? `Used ${c.used_at ? new Date(c.used_at).toLocaleDateString('en-GB') : ''}`
                  : `Expires ${new Date(c.expires_at).toLocaleDateString('en-GB')}`}
              </p>
            </div>
            {c.used ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-ash-200 px-2 py-1 text-[10px] font-bold text-ink-mute">
                <Ban className="h-3 w-3" /> Used
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(c.code);
                  setCopied(c.code);
                  setTimeout(() => setCopied(null), 1500);
                }}
                className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-1 text-[10px] font-bold text-green-700"
              >
                {copied === c.code ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copied === c.code ? 'Copied' : 'Unused - Copy'}
              </button>
            )}
          </div>
        ))}
      </div>
    </Section>
  );
}

function VerificationSection({ passkey }: { passkey: string }) {
  const [shops, setShops] = useState<{ id: string; name: string; campus_location: string; verified: boolean }[]>([]);

  const load = async () => {
    try {
      setShops(await adminListShops(passkey));
    } catch {
      setShops([]);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = async (id: string, verified: boolean) => {
    await adminApi.toggleShopVerified(passkey, id, !verified);
    await load();
  };

  return (
    <Section title="CCTU Market Verified - Seller Badges" icon={BadgeCheck}>
      <div className="space-y-2">
        {shops.map((s) => (
          <div key={s.id} className="flex items-center justify-between rounded-xl bg-ash-50 px-3 py-2">
            <div>
              <p className="text-sm font-bold text-ink">{s.name}</p>
              <p className="text-[10px] text-ink-mute">{s.campus_location}</p>
            </div>
            <button
              type="button"
              onClick={() => void toggle(s.id, s.verified)}
              className={`rounded-full px-3 py-1 text-[10px] font-bold ${
                s.verified ? 'bg-green-100 text-green-700' : 'bg-ash-200 text-ink-mute'
              }`}
            >
              {s.verified ? 'Verified - click to revoke' : 'Unverified - click to verify'}
            </button>
          </div>
        ))}
        {shops.length === 0 && <p className="text-sm text-ink-mute">No shops registered yet.</p>}
      </div>
    </Section>
  );
}

function ApprovalSection({ passkey }: { passkey: string }) {
  const [products, setProducts] = useState<
    { id: string; title: string; price: number; status: string; shop: { name: string } | null }[]
  >([]);

  const load = async () => {
    try {
      setProducts(await adminListProducts(passkey));
    } catch {
      setProducts([]);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = async (id: string, status: 'approved' | 'rejected') => {
    await adminApi.setProductStatus(passkey, id, status);
    await load();
  };

  return (
    <Section title="Product Approval Queue" icon={Package}>
      <div className="space-y-2">
        {products.map((p) => (
          <div key={p.id} className="flex items-center justify-between rounded-xl bg-ash-50 px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink">{p.title}</p>
              <p className="text-[10px] text-ink-mute">
                {p.shop?.name ?? 'Unknown shop'} - {formatGhs(p.price)}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {p.status === 'approved' ? (
                <span className="rounded-full bg-green-100 px-2.5 py-1 text-[10px] font-bold text-green-700">
                  Live
                </span>
              ) : p.status === 'pending' ? (
                <>
                  <button
                    type="button"
                    onClick={() => void set(p.id, 'approved')}
                    className="rounded-full bg-ink px-2.5 py-1 text-[10px] font-bold text-white"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => void set(p.id, 'rejected')}
                    className="rounded-full bg-red-100 px-2.5 py-1 text-[10px] font-bold text-red-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => void set(p.id, 'approved')}
                  className="rounded-full bg-ink px-2.5 py-1 text-[10px] font-bold text-white"
                >
                  Reinstate
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}

function FlyerSection({ passkey }: { passkey: string }) {
  const [flyers, setFlyers] = useState<{ id: string; title: string; image_url: string; active: boolean }[]>([]);
  const [title, setTitle] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      setFlyers(await adminListFlyers(passkey));
    } catch {
      setFlyers([]);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const add = async () => {
    if (!title.trim() || !imageUrl.trim()) return;
    setBusy(true);
    try {
      await adminApi.addFlyer(passkey, title.trim(), imageUrl.trim());
      setTitle('');
      setImageUrl('');
      await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="Homepage Promo Flyers" icon={ImageIcon}>
      <div className="space-y-2">
        {flyers.map((f) => (
          <div key={f.id} className="flex items-center gap-3 rounded-xl bg-ash-50 p-2">
            <img src={f.image_url} alt="" className="h-10 w-16 rounded-lg object-cover" />
            <p className="min-w-0 flex-1 truncate text-sm font-medium text-ink">{f.title}</p>
            <button
              type="button"
              onClick={async () => {
                await adminApi.setFlyerActive(passkey, f.id, !f.active);
                await load();
              }}
              className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                f.active ? 'bg-green-100 text-green-700' : 'bg-ash-200 text-ink-mute'
              }`}
            >
              {f.active ? 'Live' : 'Hidden'}
            </button>
          </div>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Flyer title"
          className="flex-1 rounded-xl border border-ash-300 px-3 py-2 text-sm outline-none focus:border-flame-500"
        />
        <input
          value={imageUrl}
          onChange={(e) => setImageUrl(e.target.value)}
          placeholder="Image URL"
          className="flex-1 rounded-xl border border-ash-300 px-3 py-2 text-sm outline-none focus:border-flame-500"
        />
        <button
          type="button"
          onClick={() => void add()}
          disabled={busy}
          className="rounded-xl bg-flame-500 px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Add'}
        </button>
      </div>
    </Section>
  );
}

function OrdersSection({ passkey }: { passkey: string }) {
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);

  useEffect(() => {
    void (async () => {
      try {
        setOrders(await adminListOrders(passkey));
      } catch {
        setOrders([]);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Section title="All Orders" icon={ShoppingCart}>
      <div className="space-y-2">
        {orders.map((o) => (
          <div key={o.id} className="rounded-xl bg-ash-50 px-3 py-2">
            <div className="flex items-center justify-between">
              <p className="truncate text-sm font-bold text-ink">{o.product_title ?? 'Product'}</p>
              <span className="shrink-0 text-sm font-extrabold text-flame-600">
                {formatGhs(o.price)}
              </span>
            </div>
            <p className="text-[10px] text-ink-mute">
              {o.buyer_name ?? 'Guest'} buying from {o.seller_name ?? 'shop'} -{' '}
              {o.status.replace(/_/g, ' ')}
            </p>
          </div>
        ))}
        {orders.length === 0 && <p className="text-sm text-ink-mute">No orders yet.</p>}
      </div>
    </Section>
  );
}

function ChatMonitorSection({ passkey }: { passkey: string }) {
  const [threads, setThreads] = useState<AdminConversationRow[]>([]);
  const [reading, setReading] = useState<{ title: string; messages: AdminMessageRow[] } | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        setThreads(await adminListConversations(passkey));
      } catch {
        setThreads([]);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const open = async (t: AdminConversationRow) => {
    try {
      const messages = await adminReadMessages(passkey, t.id);
      setReading({ title: `${t.buyer_name ?? 'Buyer'} & ${t.seller_name ?? 'Seller'}`, messages });
    } catch {
      setReading(null);
    }
  };

  return (
    <Section title="Live Conversation Monitor" icon={MessagesSquare}>
      <div className="space-y-2">
        {threads.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => void open(t)}
            className="w-full rounded-xl bg-ash-50 px-3 py-2 text-left"
          >
            <p className="text-sm font-bold text-ink">{t.product_title ?? 'Product'}</p>
            <p className="text-[10px] text-ink-mute">
              {t.buyer_name ?? 'Buyer'} & {t.seller_name ?? 'Seller'} - tap to read thread
            </p>
          </button>
        ))}
        {threads.length === 0 && <p className="text-sm text-ink-mute">No conversations yet.</p>}
      </div>

      {reading && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-4 sm:items-center">
          <div className="max-h-[80vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-extrabold text-ink">{reading.title}</p>
              <button
                type="button"
                onClick={() => setReading(null)}
                className="rounded-full bg-ash-100 px-3 py-1 text-xs font-bold"
              >
                Close
              </button>
            </div>
            <div className="space-y-2">
              {reading.messages.map((m, i) => (
                <div key={i} className="rounded-lg bg-ash-50 p-2.5">
                  <p className="text-[10px] font-bold text-ink-mute">{m.sender_name ?? 'User'}</p>
                  <p className="text-sm text-ink">{m.body}</p>
                </div>
              ))}
              {reading.messages.length === 0 && (
                <p className="text-sm text-ink-mute">No messages in this thread yet.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </Section>
  );
}
