import { useEffect, useMemo, useState } from 'react';
import { getFeatures, getRandomMemory, updateSettings, type AuthenticatedUser, type FeatureItem, type Memory } from '../../lib/api';
import { SecureImage } from '../SecureMedia';

const huntRoutes = ['/', '/memories', '/journal', '/chat', '/songs', '/places', '/universe'] as const;
const positions: Record<string, string> = {
  '/': 'olv-heart-pos-home',
  '/memories': 'olv-heart-pos-memories',
  '/journal': 'olv-heart-pos-journal',
  '/chat': 'olv-heart-pos-chat',
  '/songs': 'olv-heart-pos-songs',
  '/places': 'olv-heart-pos-places',
  '/universe': 'olv-heart-pos-universe',
};

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String) : [];
}

export function MagicLayer({ token, user, pathname, onNavigate }: {
  token: string;
  user: AuthenticatedUser;
  pathname: string;
  onNavigate: (path: string) => void;
}) {
  const [magic, setMagic] = useState<FeatureItem[]>([]);
  const [found, setFound] = useState<string[]>(() => stringArray(user.preferences.magicHuntFound));
  const [rewardOpen, setRewardOpen] = useState(false);
  const [whisper, setWhisper] = useState<string | null>(null);
  const [flyby, setFlyby] = useState<string | null>(null);
  const [memoryFlash, setMemoryFlash] = useState<Memory | null>(null);

  useEffect(() => {
    void getFeatures(token, 'magic').then(({ items }) => setMagic(items)).catch(() => undefined);
  }, [token]);

  const hunt = useMemo(() => magic.find((item) => item.payload?.kind === 'hunt'), [magic]);
  const reasons = useMemo(() => magic.filter((item) => item.payload?.kind === 'reason' && typeof item.payload?.text === 'string'), [magic]);
  const huntEnabled = Boolean(hunt?.payload?.enabled !== false && hunt && user.role === 'partner');
  const routeEligible = huntRoutes.includes(pathname as (typeof huntRoutes)[number]);
  const isFound = found.includes(pathname);

  useEffect(() => {
    if (user.role !== 'partner' || reasons.length === 0) return;
    const key = `anvivv_magic_nav_${user.id}`;
    const count = Number(sessionStorage.getItem(key) || '0') + 1;
    sessionStorage.setItem(key, String(count));
    if (count % 8 === 0) {
      const timer = window.setTimeout(() => {
        void getRandomMemory(token).then(({ memory }) => {
          if (!memory) return;
          setMemoryFlash(memory);
          window.setTimeout(() => setMemoryFlash(null), 7_000);
        }).catch(() => undefined);
      }, 1_000);
      return () => window.clearTimeout(timer);
    }
    if (count % 4 !== 0) return;
    const reason = reasons[Math.floor(Math.random() * reasons.length)];
    const timer = window.setTimeout(() => {
      setWhisper(String(reason.payload.text));
      window.setTimeout(() => setWhisper(null), 5_500);
    }, 1_100);
    return () => window.clearTimeout(timer);
  }, [pathname, reasons, user.id, user.role]);


  useEffect(() => {
    if (user.role !== 'partner') return;
    const fire = () => {
      const theme = document.documentElement.dataset.theme || 'anvi';
      setFlyby(['viv', 'stadium', 'portugal'].includes(theme) ? '✦' : '🍓');
      window.setTimeout(() => setFlyby(null), 4_800);
    };
    const first = window.setTimeout(fire, 18_000);
    const timer = window.setInterval(fire, 75_000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [user.role]);

  async function findHeart(): Promise<void> {
    if (!huntEnabled || isFound) return;
    const next = [...new Set([...found, pathname])];
    setFound(next);
    await updateSettings(token, { preferences: { magicHuntFound: next } }).catch(() => undefined);
    if (next.length >= huntRoutes.length) setRewardOpen(true);
    else { setWhisper(`Hidden heart ${next.length}/${huntRoutes.length} found. Keep looking — the last one unlocks something.`); window.setTimeout(() => setWhisper(null), 4_200); }
  }

  return <>
    {flyby && <span className="olv-magic-flyby" aria-hidden="true">{flyby}</span>}
    {huntEnabled && routeEligible && !isFound && <button
      type="button"
      className={`olv-secret-heart ${positions[pathname] || ''}`}
      onClick={() => void findHeart()}
      aria-label="A hidden heart"
      title="You found something…"
    ><span>♥</span><i/></button>}

    {memoryFlash && <button type="button" className="olv-magic-memory-flash" onClick={() => { setMemoryFlash(null); onNavigate('/memories'); }}><div>{memoryFlash.photos[0]?.url ? <SecureImage token={token} source={memoryFlash.photos[0].url} alt={memoryFlash.title}/> : <span>✦</span>}</div><small>A memory just developed</small><b>{memoryFlash.title}</b><p>{new Date(memoryFlash.date).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}</p></button>}

    {whisper && <button type="button" className="olv-magic-whisper" onClick={() => { setWhisper(null); onNavigate('/magic'); }}>
      <span>♥</span><div><small>a tiny thing I wanted you to know</small><p>{whisper}</p></div>
    </button>}

    {rewardOpen && <div className="olv-magic-reward-backdrop" role="presentation" onClick={() => setRewardOpen(false)}>
      <section className="olv-magic-reward" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
        <div className="olv-reward-heart">♥</div>
        <p className="olv-eyebrow">secret unlocked</p>
        <h2>You found every piece of my heart.</h2>
        <p>{String(hunt?.payload?.finalMessage || 'Apparently you know your way around my heart better than I do. There is one more little room waiting for you.')}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3"><button className="olv-primary" type="button" onClick={() => { setRewardOpen(false); onNavigate('/magic'); }}>Open the secret room ♥</button><button className="olv-ghost" type="button" onClick={() => setRewardOpen(false)}>Keep exploring</button></div>
      </section>
    </div>}
  </>;
}
