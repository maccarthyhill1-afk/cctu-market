import { useState } from 'react';
import { X, ShieldCheck, User, Store, GraduationCap, AlertCircle, Loader2 } from 'lucide-react';
import { buyerSignUp, signInWithPhone, sellerRegister } from '@/lib/accounts';
import { CAMPUS_LOCATIONS } from '@/lib/supabase';

type Mode = 'signin' | 'buyer' | 'seller';

type Props = {
  onClose: () => void;
  initialMode?: Mode;
};

const inputCls =
  'w-full rounded-xl border border-ash-300 bg-white px-3.5 py-2.5 text-sm outline-none placeholder:text-ink-mute focus:border-flame-500';

export function AuthModal({ onClose, initialMode = 'buyer' }: Props) {
  const [mode, setMode] = useState<Mode>(initialMode);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // buyer/signin fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [hostel, setHostel] = useState('');
  const [password, setPassword] = useState('');

  // seller fields
  const [indexNumber, setIndexNumber] = useState('');
  const [shopName, setShopName] = useState('');
  const [campusLocation, setCampusLocation] = useState<string>('Campus');
  const [referenceCode, setReferenceCode] = useState('');

  const run = async (fn: () => Promise<string | null | { error: string | null }>) => {
    setBusy(true);
    setError(null);
    const result = await fn();
    const err = typeof result === 'string' ? result : result?.error ?? null;
    setBusy(false);
    if (err) setError(err);
    else onClose();
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'signin') {
      if (!phone || !password) return setError('Enter your phone number and password.');
      void run(() => signInWithPhone(phone, password));
    } else if (mode === 'buyer') {
      if (fullName.trim().length < 3) return setError('Enter your full name.');
      if (!/^[0-9+\s-]{9,15}$/.test(phone.trim())) return setError('Enter a valid Ghanaian phone number.');
      if (!hostel.trim()) return setError('Enter your hostel or hall location.');
      if (password.length < 6) return setError('Password must be at least 6 characters.');
      void run(() =>
        buyerSignUp({ fullName, phone, hostel, password })
      );
    } else {
      if (fullName.trim().length < 3) return setError('Enter your full name.');
      if (!indexNumber.trim()) return setError('Enter your student index number.');
      if (shopName.trim().length < 3) return setError('Enter your shop or brand name.');
      if (!/^[0-9+\s-]{9,15}$/.test(phone.trim())) return setError('Enter a valid Ghanaian phone number.');
      if (password.length < 6) return setError('Password must be at least 6 characters.');
      if (!/^CCTU-[A-Z0-9]{4}$/.test(referenceCode.trim().toUpperCase()))
        return setError('Reference codes look like CCTU-XXXX. Check and try again.');
      void run(() =>
        sellerRegister({
          fullName,
          indexNumber,
          shopName,
          campusLocation,
          phone,
          password,
          referenceCode: referenceCode.toUpperCase(),
        })
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-4 sm:items-center">
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6">
        <div className="flex items-start justify-between">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-ink">
            <ShieldCheck className="h-6 w-6 text-flame-500" />
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1 text-ink-mute hover:bg-ash-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <h2 className="mt-4 text-xl font-extrabold text-ink">
          {mode === 'signin' ? 'Welcome back' : mode === 'buyer' ? 'Create your free account' : 'Become a Verified Seller'}
        </h2>
        <p className="mt-1 text-sm text-ink-mute">
          {mode === 'signin'
            ? 'Sign in with the phone number and password you registered with.'
            : mode === 'buyer'
              ? 'Message sellers, react to items and order with Pay on Delivery.'
              : 'Every seller is vetted with a one-time Admin Reference Code - that is why your shop gets the CCTU Market Verified badge.'}
        </p>

        {/* Mode switch */}
        <div className="mt-4 grid grid-cols-3 gap-1 rounded-xl bg-ash-100 p-1">
          {([
            ['signin', 'Sign In', <User key="u" className="h-3.5 w-3.5" />],
            ['buyer', 'Buyer', <GraduationCap key="g" className="h-3.5 w-3.5" />],
            ['seller', 'Seller', <Store key="s" className="h-3.5 w-3.5" />],
          ] as [Mode, string, React.ReactNode][]).map(([m, label, icon]) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMode(m);
                setError(null);
              }}
              className={`flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-bold transition ${
                mode === m ? 'bg-ink text-white' : 'text-ink-mute'
              }`}
            >
              {icon} {label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
          </div>
        )}

        <form onSubmit={submit} className="mt-4 space-y-3">
          {mode !== 'signin' && (
            <input
              className={inputCls}
              placeholder="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              autoComplete="name"
            />
          )}

          {mode === 'seller' && (
            <>
              <input
                className={inputCls}
                placeholder="Student Index Number (e.g. CET/22/0913)"
                value={indexNumber}
                onChange={(e) => setIndexNumber(e.target.value)}
              />
              <input
                className={inputCls}
                placeholder="Shop / Brand Name"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
              />
              <select
                className={inputCls}
                value={campusLocation}
                onChange={(e) => setCampusLocation(e.target.value)}
              >
                {CAMPUS_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
              <input
                className={`${inputCls} font-mono uppercase tracking-widest`}
                placeholder="Admin Reference Code (CCTU-XXXX)"
                value={referenceCode}
                onChange={(e) => setReferenceCode(e.target.value.toUpperCase())}
              />
            </>
          )}

          <input
            className={inputCls}
            placeholder="Phone Number (e.g. 0551 234 567)"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            inputMode="tel"
            autoComplete="tel"
          />

          <input
            className={inputCls}
            type="password"
            placeholder={mode === 'buyer' || mode === 'seller' ? 'Create a password (6+ characters)' : 'Password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
          />

          {mode === 'buyer' && (
            <input
              className={inputCls}
              placeholder="Hostel / Hall (e.g. Amamoma Hostel B)"
              value={hostel}
              onChange={(e) => setHostel(e.target.value)}
            />
          )}

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-flame-500 py-3 text-sm font-bold text-white transition hover:bg-flame-600 disabled:opacity-60"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'signin'
              ? 'Sign In'
              : mode === 'buyer'
                ? 'Create Account'
                : 'Register Verified Shop'}
          </button>
        </form>

        <p className="mt-3 text-center text-[11px] leading-relaxed text-ink-mute">
          By continuing you agree that all payments happen in person on campus - cash or Mobile
          Money on delivery.
        </p>
      </div>
    </div>
  );
}
