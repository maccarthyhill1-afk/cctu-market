import { useEffect, useState } from 'react';

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

type IosState = {
  isIos: boolean;
  standalone: boolean;
};

function readIosState(): IosState {
  const ua = window.navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && 'ontouchend' in document);
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  return { isIos, standalone };
}

/**
 * Ready-gated PWA install flow:
 * - captures `beforeinstallprompt` so the package is prepared before prompting
 * - exposes `showInstall` only when a real one-tap install is possible
 * - hides everything once installed or running standalone
 * - reports iOS Safari state for the "Add to Home Screen" guide fallback
 */
export function useInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState<IosState>(() => readIosState());

  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    const media = window.matchMedia('(display-mode: standalone)');
    const onDisplayChange = () => setIos(readIosState());
    media.addEventListener?.('change', onDisplayChange);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
      media.removeEventListener?.('change', onDisplayChange);
    };
  }, []);

  const standalone = readIosState().standalone || ios.standalone || installed;

  const install = async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!deferredPrompt) return 'unavailable';
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') setInstalled(true);
    setDeferredPrompt(null);
    return outcome;
  };

  const canInstall = !!deferredPrompt && !standalone;
  const showIosGuide = ios.isIos && !standalone;

  return { canInstall, showIosGuide, installed, standalone, install };
}
