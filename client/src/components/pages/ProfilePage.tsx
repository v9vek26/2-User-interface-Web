import { useEffect, useMemo, useState } from 'react';
import { getDashboard, getFeatures, getMemories, getSettings, updateSettings, type AppSettings, type AuthenticatedUser, type DashboardOverview, type FeatureItem, type Memory } from '../../lib/api';
import { readStoredTheme, themePresets } from '../../lib/theme';
import { Avatar } from '../Avatar';
import { SecureImage } from '../SecureMedia';

function preference(settings: AppSettings | null, key: string): string {
  const value = settings?.preferences?.[key];
  return typeof value === 'string' ? value : '';
}

function relationshipLabel(startDate: string | null): string {
  if (!startDate) return 'Set your relationship date in Settings';
  const start = new Date(startDate);
  const now = new Date();
  let years = now.getFullYear() - start.getFullYear();
  let months = now.getMonth() - start.getMonth();
  let days = now.getDate() - start.getDate();
  if (days < 0) {
    const previousMonth = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
    days += previousMonth;
    months -= 1;
  }
  if (months < 0) {
    months += 12;
    years -= 1;
  }
  const parts = [years ? `${years} year${years === 1 ? '' : 's'}` : '', months ? `${months} month${months === 1 ? '' : 's'}` : '', `${Math.max(days, 0)} day${days === 1 ? '' : 's'}`].filter(Boolean);
  return parts.join(' · ');
}

function latestTitle(items: FeatureItem[]): string | null {
  return items[0]?.title ?? null;
}

export function ProfilePage({ user, token, onNavigate }: { user: AuthenticatedUser; token: string; onNavigate: (path: string) => void }) {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [dashboard, setDashboard] = useState<DashboardOverview | null>(null);
  const [songs, setSongs] = useState<FeatureItem[]>([]);
  const [places, setPlaces] = useState<FeatureItem[]>([]);
  const [achievements, setAchievements] = useState<FeatureItem[]>([]);
  const [memoryStrip, setMemoryStrip] = useState<Memory[]>([]);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [draft, setDraft] = useState({ favoriteMemory: '', favoriteSong: '', favoritePlace: '', loveLanguage: '', tinyThing: '' });

  useEffect(() => {
    let active = true;
    Promise.all([
      getSettings(token),
      getDashboard(token),
      getFeatures(token, 'song'),
      getFeatures(token, 'place'),
      getFeatures(token, 'achievement'),
      getMemories(token, { sort: 'newest', limit: 8 }),
    ]).then(([loadedSettings, overview, songResult, placeResult, achievementResult, memoryResult]) => {
      if (!active) return;
      setSettings(loadedSettings);
      setDashboard(overview);
      setSongs(songResult.items);
      setPlaces(placeResult.items);
      setAchievements(achievementResult.items);
      setMemoryStrip(memoryResult.memories);
      setDraft({
        favoriteMemory: preference(loadedSettings, 'favoriteMemory'),
        favoriteSong: preference(loadedSettings, 'favoriteSong'),
        favoritePlace: preference(loadedSettings, 'favoritePlace'),
        loveLanguage: preference(loadedSettings, 'loveLanguage'),
        tinyThing: preference(loadedSettings, 'tinyThing'),
      });
    }).catch((cause) => active && setError(cause instanceof Error ? cause.message : 'Unable to open your profile.'));
    return () => { active = false; };
  }, [token]);

  const currentTheme = readStoredTheme();
  const themeLabel = themePresets[currentTheme.mode].label;
  const partner = settings?.partner ?? dashboard?.partner ?? null;
  const youName = settings?.profile.nickname || settings?.profile.name || user.nickname || user.name;
  const partnerName = partner ? (partner.nickname || partner.name) : 'Your person';
  const pair = `${youName} × ${partnerName}`;
  const relationship = relationshipLabel(dashboard?.relationship.startDate ?? settings?.relationship.relationshipStartDate ?? null);

  const highlights = useMemo(() => [
    { label: 'Favorite memory', value: draft.favoriteMemory || dashboard?.summaries.featuredMemory?.title || dashboard?.summaries.latestMemory?.title || 'Choose one that always wins', icon: '✦' },
    { label: 'Our song', value: draft.favoriteSong || latestTitle(songs) || 'Add the song that sounds like you two', icon: '♫' },
    { label: 'Our place', value: draft.favoritePlace || latestTitle(places) || 'Pin the place that feels like yours', icon: '⌖' },
    { label: 'Love language', value: draft.loveLanguage || 'Add the way you show up for each other', icon: '♡' },
  ], [draft, dashboard, songs, places]);

  async function saveFavorites(): Promise<void> {
    if (!settings) return;
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const preferences = { ...settings.preferences, ...draft };
      await updateSettings(token, { preferences });
      setSettings({ ...settings, preferences });
      setEditing(false);
      setMessage('Your profile constants are saved ♥');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save your profile.');
    } finally {
      setSaving(false);
    }
  }

  if (!settings || !dashboard) {
    return <main className="olv-shell grid min-h-screen place-items-center p-6"><div className="text-center"><div className="olv-loader-heart mx-auto mb-4">♥</div><p className="text-sm text-[var(--muted)]">Building your profile spread…</p>{error && <p className="mt-3 text-sm text-red-600">{error}</p>}</div></main>;
  }

  return <main className="olv-shell min-h-screen pb-28 lg:pb-10">
    <div className="mx-auto max-w-[1380px] px-4 py-5 sm:px-8 sm:py-8 lg:px-10">
      <section className="olv-profile-cover olv-card relative overflow-hidden p-6 sm:p-9 lg:p-12">
        <span className="olv-profile-watermark" aria-hidden="true">ANVIVV</span>
        <span className="olv-profile-decoration olv-profile-decoration-a" aria-hidden="true" />
        <span className="olv-profile-decoration olv-profile-decoration-b" aria-hidden="true" />
        <div className="relative z-10 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap gap-2"><span className="olv-profile-chip">Private profile</span><span className="olv-profile-chip">{themeLabel}</span><span className="olv-profile-chip">2 people · 1 world</span></div>
            <p className="olv-eyebrow mt-8">The two behind the archive</p>
            <h1 className="olv-display mt-3 text-[clamp(3.6rem,8vw,7.8rem)] leading-[.82] tracking-[-.07em]">{pair}</h1>
            <p className="mt-6 max-w-2xl text-sm leading-7 text-[var(--muted)] sm:text-base">{settings.relationship.homeMessage || 'A private place for the things that would never fit inside a normal social profile.'}</p>
          </div>
          <div className="olv-profile-avatar-stack">
            <div className="olv-profile-avatar-card olv-profile-avatar-you"><Avatar name={settings.profile.name} photoUrl={settings.profile.profilePhoto} token={token}/><div><small>You</small><strong>{youName}</strong><span>{settings.profile.bio || 'One half of ANVIVV.'}</span></div></div>
            <div className="olv-profile-heart-bridge">♥</div>
            <div className="olv-profile-avatar-card olv-profile-avatar-them"><Avatar name={partner?.name || 'Partner'} photoUrl={partner?.profilePhoto || null} token={token}/><div><small>Your person</small><strong>{partnerName}</strong><span>{partner?.bio || 'The other half of ANVIVV.'}</span></div></div>
          </div>
        </div>
      </section>

      {error && <p className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
      {message && <p className="mt-5 rounded-2xl border border-[var(--line)] bg-[var(--accent-soft)] p-4 text-sm font-bold text-[var(--accent)]">{message}</p>}

      <section className="olv-profile-stat-strip mt-5">
        <div><strong>{dashboard.stats.daysTogether.toLocaleString()}</strong><span>days together</span></div>
        <div><strong>{dashboard.stats.memoryCount.toLocaleString()}</strong><span>memories</span></div>
        <div><strong>{dashboard.stats.journalCount.toLocaleString()}</strong><span>journal entries</span></div>
        <div><strong>{dashboard.stats.songCount.toLocaleString()}</strong><span>songs</span></div>
        <div><strong>{achievements.length.toLocaleString()}</strong><span>achievements</span></div>
      </section>

      <div className="mt-8 grid gap-5 xl:grid-cols-[1.15fr_.85fr]">
        <section className="olv-card p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="olv-eyebrow">Our constants</p><h2 className="olv-serif mt-2 text-3xl sm:text-4xl">The details that feel like us</h2><p className="mt-2 max-w-xl text-sm leading-6 text-[var(--muted)]">Pin the things you never want this app to forget.</p></div><button className="olv-ghost" onClick={() => setEditing((value) => !value)} type="button">{editing ? 'Cancel' : 'Edit constants'}</button></div>
          {editing ? <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="olv-label">Favorite memory<input className="olv-input mt-2 normal-case tracking-normal" value={draft.favoriteMemory} onChange={(e) => setDraft({ ...draft, favoriteMemory: e.target.value })} placeholder="The memory that always wins"/></label>
            <label className="olv-label">Our song<input className="olv-input mt-2 normal-case tracking-normal" value={draft.favoriteSong} onChange={(e) => setDraft({ ...draft, favoriteSong: e.target.value })} placeholder="Song title"/></label>
            <label className="olv-label">Our place<input className="olv-input mt-2 normal-case tracking-normal" value={draft.favoritePlace} onChange={(e) => setDraft({ ...draft, favoritePlace: e.target.value })} placeholder="Café, city, corner…"/></label>
            <label className="olv-label">Love language<input className="olv-input mt-2 normal-case tracking-normal" value={draft.loveLanguage} onChange={(e) => setDraft({ ...draft, loveLanguage: e.target.value })} placeholder="How we show love"/></label>
            <label className="olv-label sm:col-span-2">Tiny thing I never want to forget<textarea className="olv-input mt-2 min-h-28 normal-case tracking-normal" value={draft.tinyThing} onChange={(e) => setDraft({ ...draft, tinyThing: e.target.value })} placeholder="A habit, phrase, food order, inside joke…"/></label>
            <button className="olv-primary sm:col-span-2" disabled={saving} onClick={() => void saveFavorites()} type="button">{saving ? 'Saving…' : 'Save our constants ♥'}</button>
          </div> : <div className="olv-profile-highlight-grid mt-6">{highlights.map((item) => <article key={item.label} className="olv-profile-highlight"><span>{item.icon}</span><small>{item.label}</small><strong>{item.value}</strong></article>)}</div>}
          {!editing && <blockquote className="olv-profile-quote mt-6"><span>“</span><p>{draft.tinyThing || 'Add one tiny detail in Edit constants — the kind of thing only the two of you would understand.'}</p></blockquote>}
        </section>

        <section className="olv-profile-era-card olv-card p-6 sm:p-8">
          <p className="olv-eyebrow">Current era</p><div className="olv-profile-era-mark" aria-hidden="true" />
          <h2 className="olv-serif mt-2 text-3xl">{themeLabel}</h2>
          <p className="mt-3 text-sm leading-7 text-[var(--muted)]">Your side of ANVIVV currently speaks in {themePresets[currentTheme.mode].description.toLowerCase()}.</p>
          <div className="mt-6 grid grid-cols-2 gap-3"><button className="olv-profile-action" onClick={() => onNavigate('/settings')} type="button"><span>✦</span><strong>Theme studio</strong><small>Change your visual world</small></button><button className="olv-profile-action" onClick={() => onNavigate('/chat')} type="button"><span>💬</span><strong>Private chat</strong><small>Back to just us</small></button><button className="olv-profile-action" onClick={() => onNavigate('/magic')} type="button"><span>♥</span><strong>Secret Room</strong><small>Letters, capsules & hidden things</small></button><button className="olv-profile-action" onClick={() => onNavigate('/universe')} type="button"><span>∞</span><strong>Story Universe</strong><small>See how everything connects</small></button><button className="olv-profile-action" onClick={() => onNavigate('/achievements')} type="button"><span>🏆</span><strong>Trophy room</strong><small>{achievements.length} unlocked</small></button></div>
        </section>
      </div>

      <section className="olv-card mt-8 overflow-hidden p-5 sm:p-7"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="olv-eyebrow">Living photo strip</p><h2 className="olv-serif mt-1 text-3xl">Pieces of us, always moving</h2><p className="mt-2 text-sm text-[var(--muted)]">Pulled automatically from your latest accessible memories.</p></div><button className="olv-ghost" type="button" onClick={() => onNavigate('/memories')}>Open archive ↗</button></div>{memoryStrip.some((memory) => memory.photos.length) ? <div className="mt-5 flex gap-3 overflow-x-auto pb-2">{memoryStrip.flatMap((memory) => memory.photos.slice(0, 2).map((photo, index) => ({ memory, photo, index }))).slice(0, 10).map(({ memory, photo, index }) => <button type="button" key={`${memory.id}-${index}`} onClick={() => onNavigate('/memories')} className="group relative h-48 w-36 shrink-0 overflow-hidden rounded-[24px] bg-[var(--accent-soft)] text-left sm:h-56 sm:w-44"><SecureImage token={token} source={photo.url} alt={photo.caption || memory.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-105"/><span className="absolute inset-x-2 bottom-2 rounded-2xl bg-black/45 px-3 py-2 text-[10px] font-bold text-white backdrop-blur-sm">{memory.title}</span></button>)}</div> : <div className="mt-5 rounded-[24px] border border-dashed border-[var(--line)] p-7 text-center text-sm text-[var(--muted)]">Add photos to Memories and your profile will build its own little film strip.</div>}</section>

      <section className="mt-8 grid gap-5 md:grid-cols-3">
        <button className="olv-profile-destination olv-profile-destination-memory" onClick={() => onNavigate('/memories')} type="button"><span>01</span><small>Archive</small><strong>{dashboard.summaries.latestMemory?.title || 'Make the next memory impossible to lose.'}</strong><em>Open memories ↗</em></button>
        <button className="olv-profile-destination olv-profile-destination-song" onClick={() => onNavigate('/songs')} type="button"><span>02</span><small>Soundtrack</small><strong>{latestTitle(songs) || 'Your soundtrack is waiting for its first track.'}</strong><em>Open songs ↗</em></button>
        <button className="olv-profile-destination olv-profile-destination-place" onClick={() => onNavigate('/places')} type="button"><span>03</span><small>Map</small><strong>{latestTitle(places) || 'Pin the place you keep talking about.'}</strong><em>Open places ↗</em></button>
      </section>

      <p className="mt-8 text-center text-xs font-semibold uppercase tracking-[.2em] text-[var(--muted)]">Together for {relationship} · ANVIVV ♥</p>
    </div>
  </main>;
}
