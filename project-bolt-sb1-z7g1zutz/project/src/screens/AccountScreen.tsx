import { useEffect, useState } from 'react';
import {
  ShieldCheck,
  LogOut,
  Store,
  ShoppingBag,
  MessageSquare,
  Star,
  Loader2,
  Pencil,
  Check,
} from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { signOut, updateProfileEdits, fetchShopById } from '@/lib/accounts';

type Props = {
  onSignIn: (mode?: 'buyer' | 'seller' | 'signin') => void;
};

export function AccountScreen({ onSignIn }: Props) {
  const { session, profile, refreshProfile } = useAuth();
  const [shop, setShop] = useState<{ name: string; verified: boolean } | null>(null);
  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [hostel, setHostel] = useState(profile?.hostel ?? '');
  const [saveErr, setSaveErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setFullName(profile?.full_name ?? '');
    setPhone(profile?.phone ?? '');
    setHostel(profile?.hostel ?? '');
  }, [profile?.full_name, profile?.phone, profile?.hostel]);

  useEffect(() => {
    if (!profile?.shop_id) {
      setShop(null);
      return;
    }
    void (async () => {
      if (!profile?.shop_id) return;
      setShop(await fetchShopById(profile.shop_id));
    })();
  }, [profile?.shop_id]);

  if (!session || !profile) {
    return (
      <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-ink">
          <ShieldCheck className="h-8 w-8 text-flame-500" />
        </div>
        <h2 className="mt-4 text-xl font-extrabold text-ink">Join CCTU Market</h2>
        <p className="mt-1 max-w-sm text-sm text-ink-mute">
          Browse freely without an account. Create one to message sellers, react to products and
          place Pay-on-Delivery orders.
        </p>
        <div className="mt-6 flex flex-col gap-2 w-full max-w-xs">
          <button
            type="button"
            onClick={() => onSignIn('buyer')}
            className="w-full rounded-xl bg-flame-500 py-3 text-sm font-bold text-white hover:bg-flame-600"
          >
            Quick Sign-Up as Buyer
          </button>
          <button
            type="button"
            onClick={() => onSignIn('seller')}
            className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-ink py-3 text-sm font-bold text-ink hover:bg-ash-100"
          >
            <Store className="h-4 w-4" /> Register as a Verified Seller
          </button>
          <button
            type="button"
            onClick={() => onSignIn('signin')}
            className="w-full py-2 text-sm font-semibold text-ink-mute hover:text-ink"
          >
            I already have an account
          </button>
        </div>
      </div>
    );
  }

  const save = async () => {
    setBusy(true);
    setSaveErr(null);
    const err = await updateProfileEdits({ full_name: fullName, phone, hostel });
    setBusy(false);
    if (err) setSaveErr(err);
    else {
      setEditing(false);
      await refreshProfile();
    }
  };

  const isSeller = profile.role === 'seller';

  return (
    <div className="px-4 py-6">
      {/* Profile card */}
      <div className="rounded-2xl border border-ash-200 bg-white p-5">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-ink text-xl font-extrabold text-white">
            {profile.full_name?.[0]?.toUpperCase() ?? '?'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-extrabold text-ink">{profile.full_name}</p>
            <p className="text-sm text-ink-mute">{profile.phone}</p>
            {isSeller && shop && (
              <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-ink px-2 py-0.5 text-[10px] font-bold text-white">
                <ShieldCheck className="h-3 w-3 text-flame-500" /> {shop.name} - CCTU Market
                Verified
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            aria-label="Edit profile"
            className="rounded-full border border-ash-300 p-2 text-ink-mute hover:text-ink"
          >
            {editing ? <Check className="h-4 w-4" /> : <Pencil className="h-4 w-4" />}
          </button>
        </div>

        {editing ? (
          <div className="mt-4 space-y-2">
            {saveErr && <p className="text-xs text-red-600">{saveErr}</p>}
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Full name"
              className="w-full rounded-xl border border-ash-300 px-3 py-2 text-sm outline-none focus:border-flame-500"
            />
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Phone"
              className="w-full rounded-xl border border-ash-300 px-3 py-2 text-sm outline-none focus:border-flame-500"
            />
            <input
              value={hostel}
              onChange={(e) => setHostel(e.target.value)}
              placeholder="Hostel / Hall"
              className="w-full rounded-xl border border-ash-300 px-3 py-2 text-sm outline-none focus:border-flame-500"
            />
            <button
              type="button"
              onClick={save}
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-ink py-2.5 text-sm font-bold text-white disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              Save changes
            </button>
          </div>
        ) : (
          profile.hostel && <p className="mt-3 text-sm text-ink-mute">Hostel: {profile.hostel}</p>
        )}
      </div>

      {/* Role + quick stats */}
      <div className="mt-4 grid grid-cols-3 gap-3">
        <StatCard icon={ShoppingBag} label="Orders" value="Coming soon" />
        <StatCard icon={MessageSquare} label="Chats" value="Coming soon" />
        <StatCard icon={Star} label="Reviews" value="Coming soon" />
      </div>

      {/* Seller info */}
      {isSeller && shop && (
        <div className="mt-4 rounded-2xl border border-ash-200 bg-white p-5">
          <p className="flex items-center gap-2 text-sm font-bold text-ink">
            <Store className="h-4 w-4 text-flame-500" /> Your Shopfront
          </p>
          <div className="mt-3 flex items-center justify-between">
            <div>
              <p className="font-bold text-ink">{shop.name}</p>
              <p className="text-xs text-ink-mute">
                {shop.verified ? 'CCTU Market Verified' : 'Not verified'}
              </p>
            </div>
            {shop.verified && (
              <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-1 text-[11px] font-bold text-green-700">
                <ShieldCheck className="h-3.5 w-3.5" /> Verified
              </span>
            )}
          </div>
          <p className="mt-3 text-xs text-ink-mute">
            Listing management, order notifications and chat replies arrive in the next build
            steps.
          </p>
        </div>
      )}

      <button
        type="button"
        onClick={() => void signOut()}
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-ash-300 py-3 text-sm font-bold text-ink-mute hover:border-red-300 hover:text-red-600"
      >
        <LogOut className="h-4 w-4" /> Sign Out
      </button>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof ShoppingBag;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl border border-ash-200 bg-white p-3 text-center">
      <Icon className="mx-auto h-4 w-4 text-flame-500" />
      <p className="mt-1.5 text-sm font-bold text-ink">{value}</p>
      <p className="text-[10px] uppercase tracking-wide text-ink-mute">{label}</p>
    </div>
  );
}
