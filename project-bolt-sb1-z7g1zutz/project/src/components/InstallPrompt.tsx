import { useEffect, useState } from 'react';
import { X, ShieldCheck, Download, Share, PlusSquare } from 'lucide-react';
import { useInstallPrompt } from '@/lib/useInstallPrompt';

const DISMISS_KEY = 'cctu-install-dismissed';
const DISMISS_MS = 1000 * 60 * 60 * 24 * 3; // 3 days

function dismiss() {
  localStorage.setItem(DISMISS_KEY, String(Date.now()));
}

function recentlyDismissed(): boolean {
  const at = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
  return Date.now() - at < DISMISS_MS;
}

/** Prominent launch modal when the install package is ready. */
export function InstallModal() {
  const { canInstall, showIosGuide, standalone, install } = useInstallPrompt();
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setChecked(true);
      if (!standalone && !recentlyDismissed() && (canInstall || showIosGuide)) setOpen(true);
    }, 1200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canInstall, showIosGuide, standalone]);

  if (!checked || !open || standalone) return null;

  const close = () => {
    setOpen(false);
    dismiss();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-4 sm:items-center">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-ink">
            <ShieldCheck className="h-7 w-7 text-flame-500" />
          </div>
          <button type="button" onClick={close} aria-label="Close" className="rounded-full p-1 text-ink-mute hover:bg-ash-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        <h2 className="mt-4 text-xl font-extrabold text-ink">Install CCTU Market App</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-mute">
          Add the app to your home screen for instant loading, offline browsing, and a full-screen
          campus marketplace experience.
        </p>
        {canInstall ? (
          <button
            type="button"
            onClick={async () => {
              const outcome = await install();
              if (outcome === 'accepted') close();
            }}
            className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-flame-500 px-4 py-3 text-sm font-bold text-white transition hover:bg-flame-600"
          >
            <Download className="h-4 w-4" />
            Install App
          </button>
        ) : showIosGuide ? (
          <div className="mt-5 rounded-xl bg-ash-50 p-4 text-sm text-ink-soft">
            <p className="font-semibold text-ink">Add to Home Screen on iPhone:</p>
            <ol className="mt-2 space-y-1.5">
              <li className="flex items-center gap-2">
                <Share className="h-4 w-4 shrink-0 text-flame-600" /> Tap the Share button in Safari
              </li>
              <li className="flex items-center gap-2">
                <PlusSquare className="h-4 w-4 shrink-0 text-flame-600" /> Choose Add to Home Screen
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-flame-600" /> Tap Add - CCTU Market is installed
              </li>
            </ol>
          </div>
        ) : null}
        <button type="button" onClick={close} className="mt-3 w-full py-2 text-sm font-medium text-ink-mute hover:text-ink">
          Continue in browser
        </button>
      </div>
    </div>
  );
}

/** Slim header banner shown while the prompt is ready. */
export function InstallBanner() {
  const { canInstall, standalone, install } = useInstallPrompt();
  const [hidden, setHidden] = useState(recentlyDismissed());

  if (!canInstall || standalone || hidden) return null;

  return (
    <div className="flex items-center justify-between gap-3 bg-ink px-4 py-2 text-white">
      <p className="text-xs font-medium">Get the CCTU Market app - faster & offline ready</p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={async () => {
            const outcome = await install();
            if (outcome === 'accepted') setHidden(true);
          }}
          className="rounded-full bg-flame-500 px-3 py-1 text-xs font-bold hover:bg-flame-600"
        >
          Install
        </button>
        <button type="button" onClick={() => setHidden(true)} aria-label="Dismiss">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
