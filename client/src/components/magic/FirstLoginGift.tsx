import { useEffect, useMemo, useState } from 'react';
import { getFeatures, updateSettings, type AuthenticatedUser, type FeatureItem } from '../../lib/api';
import { CinematicGiftIntro } from './CinematicGiftIntro';

export function FirstLoginGift({ token, user, onSeen }: { token: string; user: AuthenticatedUser; onSeen: (preferences: Record<string, unknown>) => void }) {
  const [items, setItems] = useState<FeatureItem[]>([]);
  const [dismissed, setDismissed] = useState(false);
  const alreadySeen = Boolean(user.preferences.magicIntroSeenAt);
  useEffect(() => {
    if (user.role !== 'partner' || alreadySeen) return;
    void getFeatures(token, 'magic').then(({ items: result }) => setItems(result)).catch(() => undefined);
  }, [token, user.role, alreadySeen]);
  const intro = useMemo(() => items.find((item) => item.payload?.kind === 'intro') ?? null, [items]);
  if (user.role !== 'partner' || alreadySeen || dismissed || !intro) return null;
  async function complete(): Promise<void> {
    const preferences = { ...user.preferences, magicIntroSeenAt: new Date().toISOString() };
    setDismissed(true);
    onSeen(preferences);
    await updateSettings(token, { preferences: { magicIntroSeenAt: preferences.magicIntroSeenAt } }).catch(() => undefined);
  }
  return <CinematicGiftIntro token={token} item={intro} recipientName={user.nickname || user.name} onComplete={() => void complete()}/>;
}
