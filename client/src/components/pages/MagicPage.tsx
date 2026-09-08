import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import {
  createFeature,
  deleteFeature,
  getDashboard,
  getFeatures,
  getJournal,
  getMemories,
  getSettings,
  getUniverse,
  mediaReference,
  openSurprise,
  resetPartnerGiftExperience,
  updateFeature,
  uploadMagicMedia,
  type AuthenticatedUser,
  type FeatureItem,
  type JournalEntry,
  type Memory,
  type UniverseOverview,
  type DashboardOverview,
} from '../../lib/api';
import { SecureAudio, SecureImage, SecureVideo } from '../SecureMedia';
import { CinematicGiftIntro } from '../magic/CinematicGiftIntro';

const starterConditions = [
  'Open when you miss me',
  'Open when you can’t sleep',
  'Open when we have a fight',
  'Open when you feel insecure',
  'Open when you need motivation',
  'Open when you want to smile',
  'Open on your birthday',
  'Open on our anniversary',
];

const huntRooms = [
  ['Home', '/'], ['Memories', '/memories'], ['Journal', '/journal'], ['Chat', '/chat'], ['Songs', '/songs'], ['Places', '/places'], ['Story Universe', '/universe'],
] as const;

type IntroDraft = {
  kicker: string;
  headline: string;
  lines: string;
  signature: string;
  finalButton: string;
  songUrl: string;
  photos: string[];
  voiceNote: string | null;
};

type Attachment = { ref: string | null; kind: 'image' | 'video' | 'audio' | null; name: string | null };

type Reveal = { item: FeatureItem; payload: Record<string, any> };

type RandomMoment = { kind: 'reason'; text: string } | { kind: 'memory'; memory: Memory };

const defaultIntro = (name: string): IntroDraft => ({
  kicker: `FOR ${name.toUpperCase()}`,
  headline: 'Our Little World',
  lines: [
    `Hey ${name}.`,
    'I didn’t want to give you just another gift.',
    'So I built a tiny place where our days, songs, plans and stupid little jokes can stay.',
    'I wanted you to feel how much I notice — the big things, and all the tiny things too.',
    'This is ours. No audience. No algorithm. Just us.',
  ].join('\n'),
  signature: 'made with an unreasonable amount of love, tiny details, and you in mind.',
  finalButton: 'Enter our little world ♥',
  songUrl: '',
  photos: [],
  voiceNote: null,
});

function dateLabel(value: string | null | undefined): string {
  if (!value) return 'Whenever the moment feels right';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}

function timeUntil(value: string): string {
  const diff = new Date(value).getTime() - Date.now();
  if (diff <= 0) return 'Ready to open';
  const days = Math.ceil(diff / 86_400_000);
  if (days > 1) return `${days} days to go`;
  const hours = Math.ceil(diff / 3_600_000);
  return `${Math.max(1, hours)} hours to go`;
}

function safeExternalUrl(value: unknown): string | null {
  return typeof value === 'string' && /^https?:\/\//i.test(value.trim()) ? value.trim() : null;
}

function payloadMedia(payload: Record<string, any>): Attachment {
  return {
    ref: typeof payload.mediaRef === 'string' ? payload.mediaRef : null,
    kind: ['image', 'video', 'audio'].includes(payload.mediaKind) ? payload.mediaKind : null,
    name: typeof payload.mediaName === 'string' ? payload.mediaName : null,
  };
}

function MagicMedia({ token, attachment, className = '' }: { token: string; attachment: Attachment; className?: string }) {
  if (!attachment.ref || !attachment.kind) return null;
  if (attachment.kind === 'image') return <SecureImage token={token} source={attachment.ref} alt={attachment.name || 'A private photo'} className={className || 'w-full rounded-3xl object-cover'}/>;
  if (attachment.kind === 'video') return <SecureVideo token={token} source={attachment.ref} controls playsInline preload="metadata" className={className || 'w-full rounded-3xl bg-black'}/>;
  return <SecureAudio token={token} source={attachment.ref} controls preload="metadata" className={className || 'w-full'}/>;
}

function RewindPlayer({ token, memories, story, onClose }: { token: string; memories: Memory[]; story: FeatureItem[]; onClose: () => void }) {
  const scenes = useMemo(() => {
    const memoryScenes = memories.slice().sort((a, b) => +new Date(a.date) - +new Date(b.date)).slice(-16).map((memory) => ({
      id: `m-${memory.id}`,
      eyebrow: new Date(memory.date).toLocaleDateString([], { month: 'short', year: 'numeric' }),
      title: memory.title,
      copy: [memory.location, memory.associatedSong ? `♫ ${memory.associatedSong}` : null].filter(Boolean).join(' · ') || memory.story.slice(0, 120),
      photo: memory.photos[0]?.url ?? null,
    }));
    const storyScenes = story.slice(0, 6).map((item) => ({ id: `s-${item.id}`, eyebrow: 'OUR STORY', title: item.title, copy: String(item.payload?.description || item.payload?.story || 'One of the chapters that brought us here.'), photo: typeof item.payload?.photo === 'string' ? item.payload.photo : null }));
    return [
      { id: 'open', eyebrow: 'ANVIVV PRESENTS', title: 'Rewind us.', copy: 'A tiny movie made out of days we decided were worth keeping.', photo: null },
      ...memoryScenes,
      ...storyScenes,
      { id: 'today', eyebrow: 'AND THEN', title: 'We got to today.', copy: 'Still becoming. Still collecting. Still us.', photo: null },
    ];
  }, [memories, story]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing || scenes.length <= 1) return;
    const timer = window.setTimeout(() => setIndex((value) => value >= scenes.length - 1 ? value : value + 1), 4200);
    return () => window.clearTimeout(timer);
  }, [index, playing, scenes.length]);

  const scene = scenes[index];
  return <div className="olv-rewind" role="dialog" aria-modal="true">
    <div className="olv-rewind-backdrop" aria-hidden="true">{scene.photo && <SecureImage token={token} source={scene.photo} alt=""/>}</div>
    <div className="olv-rewind-grain" aria-hidden="true"/>
    <button className="olv-rewind-close" type="button" onClick={onClose}>Close ×</button>
    <div className="olv-rewind-scene" key={scene.id}>
      <p>{scene.eyebrow}</p><h2>{scene.title}</h2><span>{scene.copy}</span>
      {scene.photo && <div className="olv-rewind-frame"><SecureImage token={token} source={scene.photo} alt={scene.title}/></div>}
    </div>
    <div className="olv-rewind-controls"><button type="button" onClick={() => setIndex((value) => Math.max(0, value - 1))}>←</button><button type="button" onClick={() => setPlaying((value) => !value)}>{playing ? 'Pause' : 'Play'}</button><b>{String(index + 1).padStart(2, '0')} / {String(scenes.length).padStart(2, '0')}</b><button type="button" onClick={() => setIndex((value) => Math.min(scenes.length - 1, value + 1))}>→</button></div>
    <div className="olv-rewind-progress"><i style={{ width: `${((index + 1) / scenes.length) * 100}%` }}/></div>
  </div>;
}

export function MagicPage({ user, token, onNavigate }: { user: AuthenticatedUser; token: string; onNavigate: (path: string) => void }) {
  const [magic, setMagic] = useState<FeatureItem[]>([]);
  const [surprises, setSurprises] = useState<FeatureItem[]>([]);
  const [story, setStory] = useState<FeatureItem[]>([]);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  const [universe, setUniverse] = useState<UniverseOverview | null>(null);
  const [dashboard, setDashboard] = useState<DashboardOverview | null>(null);
  const [chat, setChat] = useState<FeatureItem[]>([]);
  const [preferences, setPreferences] = useState<Record<string, unknown>>(user.preferences);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [previewIntro, setPreviewIntro] = useState(false);
  const [introDraft, setIntroDraft] = useState<IntroDraft>(() => defaultIntro(user.nickname || user.name));
  const [savingIntro, setSavingIntro] = useState(false);
  const [uploadingIntro, setUploadingIntro] = useState(false);
  const [reasonText, setReasonText] = useState('');
  const [randomMoment, setRandomMoment] = useState<RandomMoment | null>(null);
  const [letterCondition, setLetterCondition] = useState(starterConditions[0]);
  const [letterTitle, setLetterTitle] = useState('A little letter for you');
  const [letterBody, setLetterBody] = useState('');
  const [letterTeaser, setLetterTeaser] = useState('Only open this when the moment feels right.');
  const [letterSong, setLetterSong] = useState('');
  const [letterAttachment, setLetterAttachment] = useState<Attachment>({ ref: null, kind: null, name: null });
  const [capsuleTitle, setCapsuleTitle] = useState('For our future selves');
  const [capsuleBody, setCapsuleBody] = useState('');
  const [capsuleDate, setCapsuleDate] = useState('');
  const [capsuleAttachment, setCapsuleAttachment] = useState<Attachment>({ ref: null, kind: null, name: null });
  const [activeReveal, setActiveReveal] = useState<Reveal | null>(null);
  const [rewindOpen, setRewindOpen] = useState(false);
  const [huntMessage, setHuntMessage] = useState('Apparently you know your way around my heart better than I do. You found every piece. ♥');
  const [huntEnabled, setHuntEnabled] = useState(true);
  const [busy, setBusy] = useState(false);

  const intro = useMemo(() => magic.find((item) => item.payload?.kind === 'intro') ?? null, [magic]);
  const hunt = useMemo(() => magic.find((item) => item.payload?.kind === 'hunt') ?? null, [magic]);
  const reasons = useMemo(() => magic.filter((item) => item.payload?.kind === 'reason'), [magic]);
  const letters = useMemo(() => surprises.filter((item) => !item.unlockAt && item.payload?.variant === 'open-when'), [surprises]);
  const capsules = useMemo(() => surprises.filter((item) => Boolean(item.unlockAt)), [surprises]);
  const foundHearts = useMemo(() => Array.isArray(preferences.magicHuntFound) ? (preferences.magicHuntFound as unknown[]).map(String) : [], [preferences.magicHuntFound]);

  async function load(): Promise<void> {
    setLoading(true); setError(null);
    try {
      const [magicResult, surpriseResult, storyResult, memoryResult, journalResult, universeResult, chatResult, dashboardResult, settingsResult] = await Promise.all([
        getFeatures(token, 'magic'), getFeatures(token, 'surprise'), getFeatures(token, 'story'), getMemories(token, { limit: 100, sort: 'oldest' }), getJournal(token), getUniverse(token), getFeatures(token, 'chat'), getDashboard(token), getSettings(token),
      ]);
      setMagic(magicResult.items); setSurprises(surpriseResult.items); setStory(storyResult.items); setMemories(memoryResult.memories); setJournal(journalResult.entries); setUniverse(universeResult); setChat(chatResult.items); setDashboard(dashboardResult); setPreferences(settingsResult.preferences);
    } catch (err) { setError(err instanceof Error ? err.message : 'The secret room could not open.'); }
    finally { setLoading(false); }
  }

  useEffect(() => { void load(); }, [token]);
  useEffect(() => {
    if (!intro) return;
    const p = intro.payload ?? {};
    setIntroDraft({
      kicker: String(p.kicker || `FOR ${(user.nickname || user.name).toUpperCase()}`),
      headline: String(p.headline || 'Our Little World'),
      lines: Array.isArray(p.lines) ? p.lines.map(String).join('\n') : defaultIntro(user.nickname || user.name).lines,
      signature: String(p.signature || defaultIntro(user.nickname || user.name).signature),
      finalButton: String(p.finalButton || 'Enter our little world ♥'),
      songUrl: String(p.songUrl || ''),
      photos: Array.isArray(p.photos) ? p.photos.map(String) : [],
      voiceNote: typeof p.voiceNote === 'string' ? p.voiceNote : null,
    });
  }, [intro, user.name, user.nickname]);
  useEffect(() => { if (hunt) { setHuntEnabled(hunt.payload?.enabled !== false); setHuntMessage(String(hunt.payload?.finalMessage || huntMessage)); } }, [hunt]);

  useEffect(() => {
    if (intro || !dashboard?.partner) return;
    setIntroDraft((current) => {
      if (current.photos.length || current.voiceNote || current.songUrl || current.lines !== defaultIntro(user.nickname || user.name).lines) return current;
      return defaultIntro(dashboard.partner?.nickname || dashboard.partner?.name || 'ANVI');
    });
  }, [dashboard, intro, user.name, user.nickname]);


  async function uploadMagicFile(file: File): Promise<Attachment> {
    const media = await uploadMagicMedia(token, file, 'shared');
    return { ref: mediaReference(media.id), kind: media.kind, name: media.originalName };
  }

  async function saveIntro(): Promise<void> {
    setSavingIntro(true); setError(null);
    const payload = { kind: 'intro', kicker: introDraft.kicker, headline: introDraft.headline, lines: introDraft.lines.split('\n').map((line) => line.trim()).filter(Boolean).slice(0, 8), signature: introDraft.signature, finalButton: introDraft.finalButton, songUrl: introDraft.songUrl.trim(), photos: introDraft.photos.slice(0, 6), voiceNote: introDraft.voiceNote };
    try {
      if (intro) await updateFeature(token, 'magic', intro.id, 'For ANVI', payload, 'shared', null);
      else await createFeature(token, 'magic', 'For ANVI', payload, 'shared', null);
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save the opening.'); }
    finally { setSavingIntro(false); }
  }

  async function addIntroPhotos(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const files = [...(event.target.files ?? [])].slice(0, Math.max(0, 6 - introDraft.photos.length));
    if (!files.length) return;
    setUploadingIntro(true);
    try {
      const next: string[] = [];
      for (const file of files) { const uploaded = await uploadMagicFile(file); if (uploaded.kind === 'image' && uploaded.ref) next.push(uploaded.ref); }
      setIntroDraft((value) => ({ ...value, photos: [...value.photos, ...next].slice(0, 6) }));
    } catch (err) { setError(err instanceof Error ? err.message : 'Photo upload failed.'); }
    finally { setUploadingIntro(false); event.target.value = ''; }
  }

  async function addIntroVoice(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0]; if (!file) return;
    setUploadingIntro(true);
    try { const uploaded = await uploadMagicFile(file); if (uploaded.kind !== 'audio') throw new Error('Choose an audio file for the voice message.'); setIntroDraft((value) => ({ ...value, voiceNote: uploaded.ref })); }
    catch (err) { setError(err instanceof Error ? err.message : 'Voice upload failed.'); }
    finally { setUploadingIntro(false); event.target.value = ''; }
  }

  async function addReason(): Promise<void> {
    const text = reasonText.trim(); if (!text) return;
    setBusy(true);
    try { await createFeature(token, 'magic', text.slice(0, 80), { kind: 'reason', text }, 'shared', null); setReasonText(''); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not save that reason.'); }
    finally { setBusy(false); }
  }

  async function addAttachment(event: ChangeEvent<HTMLInputElement>, setter: (value: Attachment) => void): Promise<void> {
    const file = event.target.files?.[0]; if (!file) return;
    setBusy(true);
    try { setter(await uploadMagicFile(file)); }
    catch (err) { setError(err instanceof Error ? err.message : 'Upload failed.'); }
    finally { setBusy(false); event.target.value = ''; }
  }

  async function createLetter(): Promise<void> {
    if (!letterBody.trim()) { setError('Write the letter first.'); return; }
    setBusy(true); setError(null);
    try {
      await createFeature(token, 'surprise', letterTitle.trim() || letterCondition, { variant: 'open-when', condition: letterCondition.trim(), body: letterBody.trim(), teaser: letterTeaser.trim(), songUrl: letterSong.trim(), mediaRef: letterAttachment.ref, mediaKind: letterAttachment.kind, mediaName: letterAttachment.name, sealed: true }, 'shared', null);
      setLetterBody(''); setLetterSong(''); setLetterAttachment({ ref: null, kind: null, name: null }); await load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not seal the letter.'); }
    finally { setBusy(false); }
  }

  async function createCapsule(): Promise<void> {
    if (!capsuleBody.trim() || !capsuleDate) { setError('Write something and choose the future unlock date.'); return; }
    const unlockAt = new Date(capsuleDate); if (Number.isNaN(unlockAt.getTime()) || unlockAt.getTime() <= Date.now()) { setError('Choose a future date for the capsule.'); return; }
    setBusy(true); setError(null);
    try {
      await createFeature(token, 'surprise', capsuleTitle.trim() || 'For our future selves', { variant: 'capsule', body: capsuleBody.trim(), teaser: 'A message from the version of us that wrote this.', mediaRef: capsuleAttachment.ref, mediaKind: capsuleAttachment.kind, mediaName: capsuleAttachment.name, sealed: true }, 'shared', unlockAt.toISOString());
      setCapsuleBody(''); setCapsuleDate(''); setCapsuleAttachment({ ref: null, kind: null, name: null }); await load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not lock the time capsule.'); }
    finally { setBusy(false); }
  }

  async function reveal(item: FeatureItem): Promise<void> {
    if (item.isLocked) return;
    setBusy(true); setError(null);
    try {
      const full = item.createdBy === user.id ? item : await openSurprise(token, item.id);
      setActiveReveal({ item: full, payload: full.payload ?? {} });
      if (full !== item) setSurprises((items) => items.map((entry) => entry.id === full.id ? full : entry));
    } catch (err) { setError(err instanceof Error ? err.message : 'This one is not ready yet.'); }
    finally { setBusy(false); }
  }

  async function remove(type: 'magic' | 'surprise', item: FeatureItem): Promise<void> {
    if (item.createdBy !== user.id) return;
    setBusy(true);
    try { await deleteFeature(token, type, item.id); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not remove it.'); }
    finally { setBusy(false); }
  }

  async function resetGiftPreview(): Promise<void> {
    if (!window.confirm('Reset the partner first-login opening, heart hunt progress, and your sealed letters/capsules so you can test the gift again?')) return;
    setBusy(true); setError(null);
    try {
      await resetPartnerGiftExperience(token);
      await load();
      window.alert('Partner gift preview reset. The next partner login will behave like the first gift opening again.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not reset the gift preview.'); }
    finally { setBusy(false); }
  }

  async function saveHunt(): Promise<void> {
    setBusy(true);
    try {
      const payload = { kind: 'hunt', enabled: huntEnabled, finalMessage: huntMessage.trim(), rooms: huntRooms.map(([label, path]) => ({ label, path })) };
      if (hunt) await updateFeature(token, 'magic', hunt.id, 'Hidden Heart Hunt', payload, 'shared', null);
      else await createFeature(token, 'magic', 'Hidden Heart Hunt', payload, 'shared', null);
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save the heart hunt.'); }
    finally { setBusy(false); }
  }

  function pressWhenNeeded(): void {
    const choices: RandomMoment[] = [
      ...reasons.map((item) => ({ kind: 'reason' as const, text: String(item.payload?.text || item.title) })),
      ...memories.filter((memory) => memory.visibility === 'shared').map((memory) => ({ kind: 'memory' as const, memory })),
    ];
    if (!choices.length) { setRandomMoment({ kind: 'reason', text: 'You are loved in here even before we fill every room. ♥' }); return; }
    setRandomMoment(choices[Math.floor(Math.random() * choices.length)]);
  }

  const wrapped = useMemo(() => {
    const monthCounts = new Map<string, number>(); const songCounts = new Map<string, number>(); const reactionCounts = new Map<string, number>();
    let photoCount = 0;
    for (const memory of memories) {
      const month = new Date(memory.date).toLocaleDateString([], { month: 'long' }); monthCounts.set(month, (monthCounts.get(month) || 0) + 1);
      if (memory.associatedSong) songCounts.set(memory.associatedSong, (songCounts.get(memory.associatedSong) || 0) + 1);
      photoCount += memory.photos.length;
      memory.reactions.forEach((reaction) => reactionCounts.set(reaction.emoji, (reactionCounts.get(reaction.emoji) || 0) + 1));
    }
    for (const message of chat) { const reactions = message.payload?.reactions; if (reactions && typeof reactions === 'object') Object.values(reactions).forEach((emoji) => { const value = String(emoji); reactionCounts.set(value, (reactionCounts.get(value) || 0) + 1); }); }
    const max = (map: Map<string, number>) => [...map.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    return { month: max(monthCounts), song: max(songCounts), reaction: max(reactionCounts), photoCount };
  }, [memories, chat]);

  const recipientName = dashboard?.partner?.nickname || dashboard?.partner?.name || 'ANVI';

  if (loading) return <main className="olv-page"><div className="olv-page-wrap"><div className="olv-magic-loading"><span>♥</span><p>Opening the secret room…</p></div></div></main>;

  return <main className="olv-page olv-magic-page"><div className="olv-page-wrap max-w-[1500px]">
    <section className="olv-magic-hero">
      <div className="olv-magic-hero-orbit" aria-hidden="true"><i/><i/><i/></div>
      <div className="relative z-10 max-w-4xl"><p className="olv-eyebrow">ANVIVV · SECRET ROOM</p><h1 className="olv-serif mt-3 text-5xl leading-[.92] sm:text-7xl lg:text-8xl">Not features.<br/><em>Feelings with buttons.</em></h1><p className="mt-6 max-w-2xl text-sm leading-7 text-[var(--muted)] sm:text-base">Letters for difficult nights, reasons hidden like stars, things for future-us, a relationship rewind, and tiny surprises that refuse to behave like a normal website.</p><div className="mt-7 flex flex-wrap gap-3"><button className="olv-primary" type="button" onClick={pressWhenNeeded}>Press when you need me ♥</button>{intro && <button className="olv-ghost" type="button" onClick={() => setPreviewIntro(true)}>Replay the opening ✦</button>}<button className="olv-ghost" type="button" onClick={() => setRewindOpen(true)}>Rewind us ◀</button></div></div>
      <div className="olv-magic-hero-note" aria-hidden="true"><b>KEEP THIS</b><span>for the nights that need softness</span><i>♥</i></div>
    </section>

    {error && <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</div>}

    {user.role === 'owner' && (() => {
      const checks = [
        ['Opening saved', Boolean(intro)],
        ['Your voice is inside it', Boolean(introDraft.voiceNote)],
        ['At least 3 opening photos', introDraft.photos.length >= 3],
        ['5+ personal love reasons', reasons.length >= 5],
        ['3+ Open When letters', letters.length >= 3],
        ['A Future Us capsule', capsules.length >= 1],
        ['Hidden-heart hunt enabled', Boolean(hunt && huntEnabled)],
      ] as const;
      const done = checks.filter(([, ok]) => ok).length;
      return <section className="olv-gift-readiness mt-6"><div><p className="olv-eyebrow">Before she sees it</p><h2 className="olv-serif mt-1 text-2xl">Gift readiness · {done}/{checks.length}</h2><p className="mt-2 text-xs leading-5 text-[var(--muted)]">The technology is already here. These are the personal details that turn it from a cool app into something only you could have made for her.</p></div><div className="olv-gift-readiness-track"><i style={{ width: `${Math.round((done / checks.length) * 100)}%` }}/></div><div className="olv-gift-readiness-list">{checks.map(([label, ok]) => <span className={ok ? 'is-done' : ''} key={label}><b>{ok ? '✓' : '○'}</b>{label}</span>)}</div><button className="olv-ghost justify-self-start" type="button" disabled={busy} onClick={() => void resetGiftPreview()}>Reset partner gift preview ↺</button></section>;
    })()}

    <div className="olv-magic-grid mt-8">
      <section className="olv-magic-room olv-magic-room-love">
        <div className="olv-magic-room-head"><span>01</span><div><p className="olv-eyebrow">WHY I LOVE YOU</p><h2>A constellation of tiny reasons.</h2></div></div>
        <div className="olv-love-constellation">{reasons.length ? reasons.map((item, index) => <article className={`olv-love-star olv-love-star-${(index % 7) + 1}`} key={item.id}><span>✦</span><p>{String(item.payload?.text || item.title)}</p>{item.createdBy === user.id && <button type="button" onClick={() => void remove('magic', item)} aria-label="Delete reason">×</button>}</article>) : <div className="olv-magic-empty"><span>✦</span><p>Add the first reason. The constellation grows with you.</p></div>}</div>
        <div className="mt-5 flex gap-2"><input className="olv-input flex-1" value={reasonText} onChange={(event) => setReasonText(event.target.value)} maxLength={220} placeholder="The way you get excited about food…" onKeyDown={(event) => { if (event.key === 'Enter') void addReason(); }}/><button className="olv-primary" disabled={busy || !reasonText.trim()} onClick={() => void addReason()} type="button">Add ♥</button></div>
      </section>

      <section className="olv-magic-room olv-magic-room-openwhen">
        <div className="olv-magic-room-head"><span>02</span><div><p className="olv-eyebrow">OPEN WHEN…</p><h2>Letters for the exact moment.</h2></div></div>
        <div className="olv-envelope-grid mt-5">{letters.slice(0, 8).map((item) => { const full = Boolean(item.payload?.body); return <button className={`olv-envelope ${full ? 'is-opened' : ''}`} type="button" key={item.id} onClick={() => void reveal(item)}><span className="olv-envelope-flap"/><i>♥</i><small>{String(item.payload?.condition || item.title)}</small><b>{full ? (item.createdBy === user.id ? 'Preview letter' : 'Open again') : 'Break the seal'}</b></button>; })}{!letters.length && <div className="olv-magic-empty col-span-full"><span>✉</span><p>No letters yet. Seal one below and it will wait here.</p></div>}</div>
        <details className="olv-magic-builder mt-6" open={user.role === 'owner'}><summary>Write & seal a new letter</summary><div className="mt-4 grid gap-3">
          <div className="flex flex-wrap gap-2">{starterConditions.map((condition) => <button type="button" className={`olv-chip ${letterCondition === condition ? 'is-active' : ''}`} key={condition} onClick={() => setLetterCondition(condition)}>{condition}</button>)}</div>
          <input className="olv-input" value={letterCondition} onChange={(event) => setLetterCondition(event.target.value)} placeholder="Open when…"/>
          <input className="olv-input" value={letterTitle} onChange={(event) => setLetterTitle(event.target.value)} placeholder="Letter title"/>
          <textarea className="olv-input min-h-40 resize-y" value={letterBody} onChange={(event) => setLetterBody(event.target.value)} placeholder="Write the thing you want them to hear in that moment…"/>
          <input className="olv-input" value={letterTeaser} onChange={(event) => setLetterTeaser(event.target.value)} placeholder="Mysterious preview"/>
          <input className="olv-input" value={letterSong} onChange={(event) => setLetterSong(event.target.value)} placeholder="Optional song link"/>
          <label className="olv-magic-upload">{letterAttachment.ref ? `Attached: ${letterAttachment.name || letterAttachment.kind}` : 'Attach a photo, video or voice note'}<input type="file" accept="image/*,video/mp4,video/webm,video/quicktime,audio/*" onChange={(event) => void addAttachment(event, setLetterAttachment)}/></label>
          <button className="olv-primary" type="button" disabled={busy || !letterBody.trim()} onClick={() => void createLetter()}>Seal this letter ♥</button>
        </div></details>
      </section>

      <section className="olv-magic-room olv-magic-room-capsule">
        <div className="olv-magic-room-head"><span>03</span><div><p className="olv-eyebrow">FUTURE US</p><h2>Send something forward in time.</h2></div></div>
        <div className="mt-5 space-y-3">{capsules.slice(0, 6).map((item) => <article className={`olv-capsule ${item.isLocked ? 'is-locked' : 'is-ready'}`} key={item.id}><div><small>{item.isLocked ? timeUntil(item.unlockAt!) : 'The lock has opened'}</small><h3>{item.title}</h3><p>{dateLabel(item.unlockAt)}</p></div><button type="button" disabled={item.isLocked || busy} onClick={() => void reveal(item)}>{item.isLocked ? '⌛ Locked' : 'Open capsule ✦'}</button>{item.createdBy === user.id && <button className="olv-capsule-delete" type="button" onClick={() => void remove('surprise', item)}>×</button>}</article>)}{!capsules.length && <div className="olv-magic-empty"><span>⌛</span><p>Write something today that only future-you can read.</p></div>}</div>
        <details className="olv-magic-builder mt-6"><summary>Make a time capsule</summary><div className="mt-4 grid gap-3"><input className="olv-input" value={capsuleTitle} onChange={(event) => setCapsuleTitle(event.target.value)} placeholder="For our future selves"/><textarea className="olv-input min-h-36" value={capsuleBody} onChange={(event) => setCapsuleBody(event.target.value)} placeholder="What do you want future-us to remember?"/><label className="olv-label">Unlock date & time<input className="olv-input mt-2" type="datetime-local" value={capsuleDate} onChange={(event) => setCapsuleDate(event.target.value)}/></label><label className="olv-magic-upload">{capsuleAttachment.ref ? `Attached: ${capsuleAttachment.name || capsuleAttachment.kind}` : 'Attach one moment from today'}<input type="file" accept="image/*,video/mp4,video/webm,video/quicktime,audio/*" onChange={(event) => void addAttachment(event, setCapsuleAttachment)}/></label><button className="olv-primary" type="button" disabled={busy || !capsuleBody.trim() || !capsuleDate} onClick={() => void createCapsule()}>Lock it in time ⌛</button></div></details>
      </section>

      <section className="olv-magic-room olv-magic-room-hunt">
        <div className="olv-magic-room-head"><span>04</span><div><p className="olv-eyebrow">HIDDEN HEART HUNT</p><h2>Seven pieces. One final secret.</h2></div></div>
        <div className="olv-hunt-map mt-5">{huntRooms.map(([label, path], index) => <div key={path} className={foundHearts.includes(path) ? 'is-found' : ''}><span>{foundHearts.includes(path) ? '♥' : String(index + 1).padStart(2, '0')}</span><p>{label}</p></div>)}</div>
        <p className="mt-4 text-sm leading-6 text-[var(--muted)]">{user.role === 'partner' ? `${foundHearts.length}/${huntRooms.length} hidden hearts found. They’re tiny on purpose — explore normally and notice the details.` : 'When enabled, your partner will discover one tiny hidden heart in each of these rooms. The final one unlocks your message.'}</p>
        {user.role === 'owner' && <details className="olv-magic-builder mt-5"><summary>Configure the hunt</summary><div className="mt-4 grid gap-3"><label className="flex items-center gap-3 rounded-2xl border border-[var(--line)] p-4 text-sm font-bold"><input type="checkbox" checked={huntEnabled} onChange={(event) => setHuntEnabled(event.target.checked)}/> Enable the hidden-heart hunt</label><textarea className="olv-input min-h-28" value={huntMessage} onChange={(event) => setHuntMessage(event.target.value)} placeholder="Final message after all seven hearts…"/><button className="olv-primary" type="button" disabled={busy} onClick={() => void saveHunt()}>Save heart hunt ♥</button></div></details>}
      </section>

      <section className="olv-magic-room olv-magic-room-rewind">
        <div className="olv-magic-room-head"><span>05</span><div><p className="olv-eyebrow">RELATIONSHIP REWIND</p><h2>Your memories, cut like a little film.</h2></div></div><div className="olv-film-strip mt-6">{memories.filter((memory) => memory.photos[0]?.url).slice(-5).map((memory, index) => <div key={memory.id} style={{ transform: `rotate(${index % 2 ? 2 : -2}deg)` }}><SecureImage token={token} source={memory.photos[0].url} alt={memory.title}/><span>{new Date(memory.date).getFullYear()}</span></div>)}</div><button className="olv-magic-big-button mt-6" type="button" onClick={() => setRewindOpen(true)}><span>▶</span><div><small>ANVIVV FILM 001</small><b>Rewind us</b><p>Day one → little moments → today</p></div></button>
      </section>

      <section className="olv-magic-room olv-magic-room-wrapped">
        <div className="olv-magic-room-head"><span>06</span><div><p className="olv-eyebrow">OUR WRAPPED</p><h2>The relationship in numbers & patterns.</h2></div></div>
        <div className="olv-wrapped-grid mt-5"><article><small>days together</small><b>{universe?.relationship.totalDays ?? 0}</b><span>and counting</span></article><article><small>memories kept</small><b>{memories.length}</b><span>{wrapped.photoCount} photos inside them</span></article><article><small>our month</small><b className="text-3xl">{wrapped.month || '—'}</b><span>most memories landed here</span></article><article><small>our reaction</small><b>{wrapped.reaction || '♥'}</b><span>apparently this is us</span></article><article><small>soundtrack repeat</small><b className="text-2xl">{wrapped.song || 'Add our songs'}</b><span>{universe?.counts.song ?? 0} songs saved</span></article><article><small>place we keep returning to</small><b className="text-2xl">{universe?.pulse.topLocation || 'Still exploring'}</b><span>{universe?.counts.place ?? 0} places in our map</span></article><article><small>words we kept</small><b>{journal.length}</b><span>journal entries</span></article><article><small>connected threads</small><b>{universe?.pulse.connectedThreads ?? 0}</b><span>moments linked across our world</span></article></div>
      </section>

      {user.role === 'owner' && <section className="olv-magic-room olv-magic-room-studio lg:col-span-2">
        <div className="olv-magic-room-head"><span>07</span><div><p className="olv-eyebrow">FIRST-LOGIN CINEMATIC</p><h2>The moment she enters for the first time.</h2></div></div><p className="mt-3 max-w-3xl text-sm leading-6 text-[var(--muted)]">This only auto-plays for the partner account once. Make these words sound like you. Add photos and, if you can, record a short voice note explaining why you built this.</p>
        <div className="mt-6 grid gap-5 xl:grid-cols-[1.15fr_.85fr]"><div className="grid gap-3"><input className="olv-input" value={introDraft.kicker} onChange={(event) => setIntroDraft({ ...introDraft, kicker: event.target.value })} placeholder="FOR ANVI"/><input className="olv-input" value={introDraft.headline} onChange={(event) => setIntroDraft({ ...introDraft, headline: event.target.value })} placeholder="Our Little World"/><label className="olv-label">Cinematic lines · one per line<textarea className="olv-input mt-2 min-h-44" value={introDraft.lines} onChange={(event) => setIntroDraft({ ...introDraft, lines: event.target.value })}/></label><input className="olv-input" value={introDraft.signature} onChange={(event) => setIntroDraft({ ...introDraft, signature: event.target.value })} placeholder="Final little signature"/><input className="olv-input" value={introDraft.songUrl} onChange={(event) => setIntroDraft({ ...introDraft, songUrl: event.target.value })} placeholder="Optional Spotify / YouTube / Apple Music link"/><input className="olv-input" value={introDraft.finalButton} onChange={(event) => setIntroDraft({ ...introDraft, finalButton: event.target.value })} placeholder="Enter our little world ♥"/><div className="flex flex-wrap gap-2"><label className="olv-magic-upload flex-1">{uploadingIntro ? 'Uploading…' : 'Add opening photos'}<input type="file" multiple accept="image/*" onChange={(event) => void addIntroPhotos(event)}/></label><label className="olv-magic-upload flex-1">{introDraft.voiceNote ? 'Replace voice message' : 'Add your voice message'}<input type="file" accept="audio/*" onChange={(event) => void addIntroVoice(event)}/></label></div><div className="flex flex-wrap gap-3"><button className="olv-primary" disabled={savingIntro || uploadingIntro} type="button" onClick={() => void saveIntro()}>{intro ? 'Save opening' : 'Create the opening'}</button>{intro && <button className="olv-ghost" type="button" onClick={() => setPreviewIntro(true)}>Preview full cinematic</button>}</div></div><div><p className="olv-label">Opening photo deck</p><div className="olv-intro-photo-deck mt-3">{introDraft.photos.map((photo, index) => <div key={`${photo}-${index}`}><SecureImage token={token} source={photo} alt={`Opening photo ${index + 1}`}/><button type="button" onClick={() => setIntroDraft((value) => ({ ...value, photos: value.photos.filter((_, i) => i !== index) }))}>×</button></div>)}{!introDraft.photos.length && <div className="olv-magic-empty"><span>▧</span><p>Add up to six photos. They float around the opening like memories arriving.</p></div>}</div>{introDraft.voiceNote && <div className="mt-4 rounded-2xl border border-[var(--line)] p-4"><p className="olv-label mb-2">Your voice message</p><SecureAudio token={token} source={introDraft.voiceNote} controls/></div>}</div></div>
      </section>}
    </div>

    <section className="olv-magic-footer mt-8"><span>ANVIVV ♥</span><div><h2>Leave some rooms unfinished.</h2><p>The best part is that this can keep growing after the gift. Add a reason on a random Tuesday. Lock a capsule after a great day. Write a letter after a fight. The website gets more valuable because your relationship keeps happening.</p></div><button className="olv-ghost" type="button" onClick={() => onNavigate('/universe')}>Back to our universe ∞</button></section>

    {previewIntro && intro && <CinematicGiftIntro token={token} item={intro} recipientName={recipientName} preview onComplete={() => setPreviewIntro(false)}/>}
    {rewindOpen && <RewindPlayer token={token} memories={memories} story={story} onClose={() => setRewindOpen(false)}/>} 

    {randomMoment && <div className="olv-magic-modal-backdrop" onClick={() => setRandomMoment(null)} role="presentation"><section className="olv-need-me-modal" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true"><span className="olv-need-heart">♥</span><p className="olv-eyebrow">PRESS WHEN YOU NEED ME</p>{randomMoment.kind === 'reason' ? <><h2>{randomMoment.text}</h2><p>That one was waiting here for you.</p></> : <><h2>{randomMoment.memory.title}</h2>{randomMoment.memory.photos[0]?.url && <SecureImage token={token} source={randomMoment.memory.photos[0].url} alt={randomMoment.memory.title} className="mt-5 max-h-[45vh] w-full rounded-3xl object-cover"/>}<p>{new Date(randomMoment.memory.date).toLocaleDateString([], { dateStyle: 'long' })}{randomMoment.memory.location ? ` · ${randomMoment.memory.location}` : ''}</p></>}<button className="olv-primary mt-6" type="button" onClick={pressWhenNeeded}>Give me another ♥</button><button className="olv-ghost mt-2" type="button" onClick={() => setRandomMoment(null)}>Close</button></section></div>}

    {activeReveal && <div className="olv-magic-modal-backdrop" onClick={() => setActiveReveal(null)} role="presentation"><section className="olv-letter-reveal" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}><button className="olv-letter-close" type="button" onClick={() => setActiveReveal(null)}>×</button><div className="olv-letter-seal">♥</div><p className="olv-eyebrow">{String(activeReveal.payload.variant === 'capsule' ? 'FROM A PAST VERSION OF US' : activeReveal.payload.condition || 'OPEN WHEN')}</p><h2>{activeReveal.item.title}</h2><div className="olv-letter-paper"><p>{String(activeReveal.payload.body || 'This little thing is waiting for its words.')}</p></div><MagicMedia token={token} attachment={payloadMedia(activeReveal.payload)} className="mt-5 max-h-[52vh] w-full rounded-3xl object-cover"/>{safeExternalUrl(activeReveal.payload.songUrl) && <a className="olv-gift-secondary mt-4 inline-flex" href={safeExternalUrl(activeReveal.payload.songUrl)!} target="_blank" rel="noreferrer">♫ play the song that belongs here</a>}<small className="mt-5 block text-center text-[var(--muted)]">opened inside ANVIVV ♥</small></section></div>}
  </div></main>;
}
