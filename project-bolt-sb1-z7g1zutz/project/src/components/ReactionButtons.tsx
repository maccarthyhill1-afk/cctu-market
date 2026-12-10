import { useState } from 'react';
import { Heart, Flame } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { toggleReaction } from '@/lib/admin';

type Props = {
  productId: string;
  likes: number;
  fires: number;
  myLikes: boolean;
  myFires: boolean;
  onChanged?: () => void;
  size?: 'sm' | 'lg';
};

/** Like / Fire reaction pair with live counters. Anonymous users are sent to sign in. */
export function ReactionButtons({ productId, likes, fires, myLikes, myFires, onChanged, size = 'sm' }: Props) {
  const { session } = useAuth();
  const [busy, setBusy] = useState(false);
  const [counts, setCounts] = useState({ likes, fires });
  const [mine, setMine] = useState({ like: myLikes, fire: myFires });

  const click = async (reaction: 'like' | 'fire') => {
    if (!session?.user) {
      window.dispatchEvent(new CustomEvent('cctu:require-auth'));
      return;
    }
    if (busy) return;
    setBusy(true);
    const active = reaction === 'like' ? mine.like : mine.fire;
    // optimistic flip
    setMine((m) => ({ ...m, [reaction]: !active }));
    setCounts((c) => ({
      likes: c.likes + (reaction === 'like' ? (active ? -1 : 1) : 0),
      fires: c.fires + (reaction === 'fire' ? (active ? -1 : 1) : 0),
    }));
    try {
      await toggleReaction(productId, session.user.id, reaction, active);
      onChanged?.();
    } catch {
      // revert on failure
      setMine((m) => ({ ...m, [reaction]: active }));
      setCounts((c) => ({
        likes: c.likes + (reaction === 'like' ? (active ? 1 : -1) : 0),
        fires: c.fires + (reaction === 'fire' ? (active ? 1 : -1) : 0),
      }));
    } finally {
      setBusy(false);
    }
  };

  const pad = size === 'lg' ? 'px-4 py-2 text-sm' : 'px-2.5 py-1 text-xs';
  const icon = size === 'lg' ? 'h-4 w-4' : 'h-3.5 w-3.5';

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => void click('like')}
        className={`inline-flex items-center gap-1.5 rounded-full border font-bold transition ${pad} ${
          mine.like
            ? 'border-red-200 bg-red-50 text-red-600'
            : 'border-ash-300 bg-white text-ink-mute hover:border-red-200'
        }`}
      >
        <Heart className={`${icon} ${mine.like ? 'fill-red-500 text-red-500' : ''}`} />
        {counts.likes}
      </button>
      <button
        type="button"
        onClick={() => void click('fire')}
        className={`inline-flex items-center gap-1.5 rounded-full border font-bold transition ${pad} ${
          mine.fire
            ? 'border-flame-500 bg-flame-50 text-flame-600'
            : 'border-ash-300 bg-white text-ink-mute hover:border-flame-500'
        }`}
      >
        <Flame className={`${icon} ${mine.fire ? 'fill-flame-500 text-flame-500' : ''}`} />
        {counts.fires}
      </button>
    </div>
  );
}
