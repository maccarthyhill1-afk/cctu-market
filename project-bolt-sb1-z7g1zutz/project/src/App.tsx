import { useEffect, useState } from 'react';
import {
  Home,
  LayoutGrid,
  MessageSquare,
  Package,
  User,
  Download,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import { AuthProvider, useAuth } from '@/lib/auth';
import { useInstallPrompt } from '@/lib/useInstallPrompt';
import { InstallModal, InstallBanner } from '@/components/InstallPrompt';
import { AuthModal } from '@/components/AuthModal';
import { HomeScreen, HomeSearchBar } from '@/screens/HomeScreen';
import { ProductDetail } from '@/screens/ProductDetail';
import { AccountScreen } from '@/screens/AccountScreen';
import { ChatScreen, InboxList } from '@/screens/ChatScreen';
import { OrdersScreen } from '@/screens/OrdersScreen';
import { AdminPanel } from '@/screens/AdminPanel';
import type { Product } from '@/lib/supabase';
import { countProductView } from '@/lib/supabase';
import type { ConversationRow } from '@/lib/messaging';
import {
  fetchOrCreateConversation,
  placeOrder,
  fetchMyConversations,
  subscribeToConversationList,
} from '@/lib/messaging';

const TABS = [
  { name: 'Home', icon: Home },
  { name: 'Categories', icon: LayoutGrid },
  { name: 'Messages', icon: MessageSquare },
  { name: 'Orders', icon: Package },
  { name: 'Account', icon: User },
];

function HeaderInstallButton() {
  const { canInstall, install } = useInstallPrompt();
  if (!canInstall) return null;
  return (
    <button
      type="button"
      onClick={() => void install()}
      className="flex items-center gap-1.5 rounded-full bg-flame-500 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-flame-600"
    >
      <Download className="h-3.5 w-3.5" /> Install App
    </button>
  );
}

function Shell() {
  const { profile, session } = useAuth();
  const { canInstall, standalone, install } = useInstallPrompt();
  const [tab, setTab] = useState('Home');
  const [search, setSearch] = useState('');
  const [openProduct, setOpenProduct] = useState<Product | null>(null);
  const [authModal, setAuthModal] = useState<null | 'buyer' | 'seller' | 'signin'>(null);
  const [openConversation, setOpenConversation] = useState<ConversationRow | null>(null);
  const [adminOpen, setAdminOpen] = useState(false);
  const [conversations, setConversations] = useState<ConversationRow[]>([]);
  const [pendingAction, setPendingAction] = useState<null | {
    type: 'message' | 'order';
    product: Product;
  }>(null);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      setTab(detail);
      setOpenProduct(null);
    };
    window.addEventListener('cctu:tab', handler);
    return () => window.removeEventListener('cctu:tab', handler);
  }, []);

  const unread = 0; // per-thread badges are shown in the inbox list

  const installSlot = canInstall && !standalone ? <HeaderInstallButton /> : null;

  const openProductAndCount = (p: Product) => {
    setOpenProduct(p);
    window.scrollTo({ top: 0 });
  };

  const loadConversations = async () => {
    if (!session?.user) return;
    try {
      setConversations(await fetchMyConversations(session.user.id));
    } catch {
      /* transient */
    }
  };

  useEffect(() => {
    void loadConversations();
    if (!session?.user) return;
    const channel = subscribeToConversationList(session.user.id, () => void loadConversations());
    return () => {
      void channel.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id]);

  /** Runs after a successful sign-in when an action was waiting. */
  useEffect(() => {
    if (!session?.user || !pendingAction) return;
    const { type, product } = pendingAction;
    setPendingAction(null);
    void (async () => {
      try {
        if (type === 'order') {
          await placeOrder(product, session.user.id);
          setTab('Orders');
        } else {
          const conv = await fetchOrCreateConversation(
            product.id,
            product.seller_id ?? '',
            session.user.id
          );
          setOpenConversation(conv);
          setTab('Messages');
        }
        setOpenProduct(null);
      } catch {
        /* surfaced by screens */
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.user?.id, pendingAction]);

  const handleMessageSeller = (product: Product) => {
    if (!session?.user) {
      setPendingAction({ type: 'message', product });
      setAuthModal('buyer');
      return;
    }
    void (async () => {
      try {
        const conv = await fetchOrCreateConversation(
          product.id,
          product.seller_id ?? '',
          session.user.id
        );
        setOpenConversation(conv);
        setTab('Messages');
        setOpenProduct(null);
      } catch {
        /* chat opens on retry */
      }
    })();
  };

  const handleOrderNow = (product: Product) => {
    if (!session?.user) {
      setPendingAction({ type: 'order', product });
      setAuthModal('buyer');
      return;
    }
    void (async () => {
      try {
        await placeOrder(product, session.user.id);
        setTab('Orders');
        setOpenProduct(null);
      } catch {
        /* orders screen shows state */
      }
    })();
  };

  const openChatForProduct = (productId: string) => {
    const conv = conversations.find((c) => c.product_id === productId);
    if (conv) setOpenConversation(conv);
  };

  return (
    <div className="mx-auto min-h-screen max-w-5xl bg-ash-50">
      {/* Desktop header */}
      <header className="sticky top-0 z-40 hidden items-center gap-6 border-b border-ash-200 bg-white px-6 py-3 md:flex">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-7 w-7 text-flame-500" />
          <div>
            <p className="text-base font-extrabold leading-none text-ink">CCTU Market</p>
            <p className="text-[10px] font-medium text-ink-mute">Cape Coast Technical University</p>
          </div>
        </div>
        <nav className="flex items-center gap-1">
          {TABS.map((t) => (
            <button
              key={t.name}
              type="button"
              onClick={() => {
                setTab(t.name);
                setOpenProduct(null);
              }}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                tab === t.name ? 'bg-ink text-white' : 'text-ink-soft hover:bg-ash-100'
              }`}
            >
              {t.name}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {installSlot}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setTab('Messages');
                setOpenProduct(null);
              }}
              className="rounded-full border border-ash-200 p-2.5"
              aria-label="Messages"
            >
              <MessageSquare className="h-4 w-4 text-ink" />
              {unread > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-flame-500 px-1 text-[9px] font-bold text-white">
                  {unread}
                </span>
              )}
            </button>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-sm font-bold text-white">
            {profile?.full_name?.[0]?.toUpperCase() ?? 'G'}
          </div>
        </div>
      </header>

      {/* Mobile header */}
      <header className="sticky top-0 z-40 border-b border-ash-200 bg-white md:hidden">
        <div className="flex items-center justify-between px-4 pt-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-flame-500" />
            <div>
              <p className="text-sm font-extrabold leading-none text-ink">CCTU Market</p>
              <p className="text-[9px] font-medium text-ink-mute">Cape Coast Technical University</p>
            </div>
          </div>
          {installSlot}
        </div>
        <HomeSearchBar search={search} setSearch={setSearch} unread={unread} />
      </header>

      <InstallBanner />

      <main className="pb-20 md:pb-8">
        {adminOpen ? (
          <AdminPanel onExit={() => setAdminOpen(false)} />
        ) : openProduct ? (
          <ProductDetail
            product={openProduct}
            onBack={() => setOpenProduct(null)}
            onRequireAuth={() => setAuthModal('buyer')}
            onMessageSeller={handleMessageSeller}
            onOrderNow={handleOrderNow}
          />
        ) : openConversation ? (
          <ChatScreen
            conversation={openConversation}
            onBack={() => {
              setOpenConversation(null);
              void loadConversations();
            }}
            onViewProduct={(p) => {
              setOpenConversation(null);
              openProductAndCount(p);
            }}
            onTrackOrder={(productId) => {
              setOpenConversation(null);
              setTab('Orders');
              void productId;
            }}
          />
        ) : tab === 'Home' ? (
          <HomeScreen
            onOpenProduct={openProductAndCount}
            goTab={setTab}
            installSlot={installSlot}
          />
        ) : tab === 'Messages' ? (
          session?.user ? (
            <InboxList
              conversations={conversations}
              userId={session.user.id}
              isSeller={profile?.role === 'seller'}
              onOpen={setOpenConversation}
            />
          ) : (
            <SignInPrompt screen="Messages" onSignIn={() => setAuthModal('buyer')} />
          )
        ) : tab === 'Orders' ? (
          <OrdersScreen
            onOpenChat={openChatForProduct}
            onViewProduct={(p) => openProductAndCount(p)}
          />
        ) : tab === 'Account' ? (
          <>
            <AccountScreen onSignIn={(m) => setAuthModal(m ?? 'buyer')} />
            <button
              type="button"
              onClick={() => setAdminOpen(true)}
              className="mx-auto mb-6 block rounded-full px-4 py-2 text-[11px] font-semibold text-ink-mute hover:text-ink"
            >
              <ShieldCheck className="mr-1 inline h-3 w-3" /> Admin Control Panel
            </button>
          </>
        ) : (
          <PlaceholderScreen tab={tab} />
        )}
      </main>

      {/* Bottom nav (mobile) */}
      <nav className="pb-safe fixed bottom-0 left-0 right-0 z-40 flex border-t border-ash-200 bg-white md:hidden">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.name && !openProduct;
          return (
            <button
              key={t.name}
              type="button"
              onClick={() => {
                setTab(t.name);
                setOpenProduct(null);
              }}
              className={`relative flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold transition ${
                active ? 'text-flame-600' : 'text-ink-mute'
              }`}
            >
              <Icon className="h-5 w-5" />
              {t.name}
              {t.name === 'Messages' && unread > 0 && (
                <span className="absolute right-1/2 top-1 flex h-4 min-w-4 translate-x-4 items-center justify-center rounded-full bg-flame-500 px-1 text-[9px] font-bold text-white">
                  {unread}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {authModal && <AuthModal initialMode={authModal} onClose={() => setAuthModal(null)} />}
      <InstallModal />
    </div>
  );
}

function PlaceholderScreen({ tab }: { tab: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-24 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ash-100">
        <Clock className="h-7 w-7 text-ink-mute" />
      </div>
      <h2 className="mt-4 text-lg font-extrabold text-ink">{tab}</h2>
      <p className="mt-1 max-w-xs text-sm text-ink-mute">Coming in the next build step.</p>
    </div>
  );
}

function SignInPrompt({ screen, onSignIn }: { screen: string; onSignIn: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ash-100">
        <MessageSquare className="h-7 w-7 text-ink-mute" />
      </div>
      <h2 className="mt-4 text-lg font-extrabold text-ink">Sign in to see {screen}</h2>
      <p className="mt-1 max-w-xs text-sm text-ink-mute">
        Create a free account or sign in to start chatting and ordering.
      </p>
      <button
        type="button"
        onClick={onSignIn}
        className="mt-6 w-full max-w-xs rounded-xl bg-flame-500 py-3 text-sm font-bold text-white hover:bg-flame-600"
      >
        Sign In / Quick Sign-Up
      </button>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}
