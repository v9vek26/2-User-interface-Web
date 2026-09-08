import { useEffect, useMemo, useState } from 'react';
import { createFeature, deleteFeature, getFeatures, openSurprise, updateFeature, type AuthenticatedUser, type FeatureItem } from '../../lib/api';

type Field = { key: string; label: string; placeholder: string; type?: 'text' | 'date' | 'textarea' | 'select'; options?: string[] };
type Config = {
  type: string;
  eyebrow: string;
  title: string;
  singular: string;
  description: string;
  emoji: string;
  placeholder: string;
  emptyCopy: string;
  fields: Field[];
};

const configs: Record<string, Config> = {
  surprises: {
    type: 'surprise', eyebrow: 'Secret little things', title: 'Surprise Box', singular: 'surprise', emoji: '🎁',
    description: 'Letters, gifts and tiny secrets waiting for the right moment.', placeholder: 'A mysterious surprise…',
    emptyCopy: 'Hide the first letter, gift or tiny secret for the perfect moment.',
    fields: [
      { key: 'kind', label: 'Surprise style', placeholder: '', type: 'select', options: ['Love letter', 'Gift', 'Photo reveal', 'Song dedication', 'Tiny secret'] },
      { key: 'message', label: 'What is inside?', placeholder: 'Write the surprise…', type: 'textarea' },
      { key: 'photoUrl', label: 'Photo URL', placeholder: 'https://…' },
      { key: 'songUrl', label: 'Song / video URL', placeholder: 'https://…' },
      { key: 'unlockAt', label: 'Unlock date', placeholder: '', type: 'date' },
    ],
  },
  'important-dates': {
    type: 'date', eyebrow: 'Mark the moments', title: 'Important Dates', singular: 'important date', emoji: '◷',
    description: 'Anniversaries, birthdays and the ordinary dates worth remembering.', placeholder: 'Our next special day',
    emptyCopy: 'Add the dates you never want either of you to accidentally forget.',
    fields: [{ key: 'date', label: 'Date', placeholder: '', type: 'date' }, { key: 'category', label: 'Category', placeholder: 'Anniversary, birthday, trip…' }, { key: 'note', label: 'Little note', placeholder: 'Why this date matters…', type: 'textarea' }, { key: 'recurring', label: 'Repeat', placeholder: '', type: 'select', options: ['No', 'Every year'] }],
  },
  'bucket-list': {
    type: 'bucket', eyebrow: 'Dream → Do → Remember', title: 'Bucket List', singular: 'bucket-list dream', emoji: '↗',
    description: 'Things you want to experience together, from tiny plans to big adventures.', placeholder: 'Something we should do together…',
    emptyCopy: 'Add one dream. It can be as small as a café or as big as a country.',
    fields: [{ key: 'category', label: 'Category', placeholder: 'Travel, food, date night…' }, { key: 'targetDate', label: 'Target date', placeholder: '', type: 'date' }, { key: 'location', label: 'Location', placeholder: 'Where?' }, { key: 'priority', label: 'Priority', placeholder: '', type: 'select', options: ['Someday', 'Soon', 'Must do'] }, { key: 'inspirationUrl', label: 'Inspiration photo URL', placeholder: 'https://…' }, { key: 'note', label: 'Plan / inspiration', placeholder: 'What would make this perfect?', type: 'textarea' }],
  },
  songs: {
    type: 'song', eyebrow: 'Our soundtrack', title: 'Songs', singular: 'song', emoji: '♫',
    description: 'The songs that sound like ANVIVV — plus separate picks for each of you.', placeholder: 'Song title',
    emptyCopy: 'Add the track that instantly takes you back to a moment together.',
    fields: [{ key: 'artist', label: 'Artist', placeholder: 'Artist name' }, { key: 'url', label: 'Music link', placeholder: 'Spotify / Apple Music / YouTube URL' }, { key: 'coverUrl', label: 'Cover image URL', placeholder: 'https://…' }, { key: 'for', label: 'For', placeholder: '', type: 'select', options: ['Both of us', 'ANVI', 'VIV'] }, { key: 'mood', label: 'Mood', placeholder: '', type: 'select', options: ['Romantic', 'Soft', 'Happy', 'Late night', 'Bollywood', 'Hype', 'Nostalgic'] }, { key: 'note', label: 'Why this song?', placeholder: 'The memory or feeling attached to it…', type: 'textarea' }],
  },
  places: {
    type: 'place', eyebrow: 'Places we keep', title: 'Places', singular: 'place', emoji: '⌖',
    description: 'A visual board of cafés, trips, cities and places attached to your memories.', placeholder: 'Place name',
    emptyCopy: 'Pin the café, street, city or dream destination that belongs to your story.',
    fields: [{ key: 'location', label: 'Location', placeholder: 'City, country' }, { key: 'category', label: 'Category', placeholder: '', type: 'select', options: ['Date spot', 'Food', 'Travel', 'Dream place', 'Home', 'Other'] }, { key: 'visitedDate', label: 'Visited', placeholder: '', type: 'date' }, { key: 'imageUrl', label: 'Photo URL', placeholder: 'https://…' }, { key: 'relatedMemory', label: 'Memory connection', placeholder: 'Which memory belongs here?' }, { key: 'note', label: 'Why it matters', placeholder: 'A little note…', type: 'textarea' }],
  },
  story: {
    type: 'story', eyebrow: 'Then → now', title: 'Our Story', singular: 'story chapter', emoji: '♥',
    description: 'A chronological timeline of the chapters that made you two.', placeholder: 'A chapter of our story…',
    emptyCopy: 'Start the timeline with the chapter you both still talk about.',
    fields: [{ key: 'date', label: 'Date', placeholder: '', type: 'date' }, { key: 'photoUrl', label: 'Chapter photo URL', placeholder: 'https://…' }, { key: 'note', label: 'Chapter', placeholder: 'What happened?', type: 'textarea' }],
  },
  achievements: {
    type: 'achievement', eyebrow: 'Little wins', title: 'Achievements', singular: 'achievement', emoji: '🏆',
    description: 'Celebrate milestones, traditions and ridiculous inside-joke trophies.', placeholder: 'Achievement unlocked',
    emptyCopy: 'Give yourselves a trophy for something only the two of you would celebrate.',
    fields: [{ key: 'date', label: 'Date', placeholder: '', type: 'date' }, { key: 'badge', label: 'Badge', placeholder: '', type: 'select', options: ['Gold', 'Heart', 'No. 7', 'Strawberry', 'Adventure', 'Inside joke'] }, { key: 'note', label: 'Details', placeholder: 'Why this deserves a trophy…', type: 'textarea' }],
  },
};

function safeExternalUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function dateLabel(value: unknown): string | null {
  if (typeof value !== 'string' || !value) return null;
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function countdown(value: unknown, recurring = false): string | null {
  if (typeof value !== 'string' || !value) return null;
  const target = new Date(`${value}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (recurring) {
    target.setFullYear(today.getFullYear());
    if (target.getTime() < today.getTime()) target.setFullYear(today.getFullYear() + 1);
  }
  const days = Math.ceil((target.getTime() - today.getTime()) / 86_400_000);
  if (days === 0) return 'Today ♥';
  if (days === 1) return 'Tomorrow';
  if (days > 1) return `${days} days to go`;
  return `${Math.abs(days)} days ago`;
}

function cardText(item: FeatureItem, type: string): string {
  if (item.isLocked) return 'The contents stay hidden until the unlock date.';
  const p = item.payload ?? {};
  if (type === 'surprise') return 'A hidden little thing is ready to be opened.';
  if (type === 'song') return [p.artist, p.note].filter(Boolean).join(' · ');
  if (type === 'place') return [p.location, p.note].filter(Boolean).join(' · ');
  if (type === 'date') return [dateLabel(p.date), p.note].filter(Boolean).join(' · ');
  if (type === 'bucket') return [p.location, p.note].filter(Boolean).join(' · ');
  return String(p.message ?? p.note ?? '');
}

function itemDate(item: FeatureItem): string {
  const candidate = item.payload?.date ?? item.payload?.targetDate ?? item.payload?.visitedDate;
  return typeof candidate === 'string' ? candidate : item.createdAt;
}

function mediaFor(item: FeatureItem, type: string): string | null {
  if (item.isLocked) return null;
  if (type === 'song') return safeExternalUrl(item.payload?.coverUrl);
  if (type === 'place') return safeExternalUrl(item.payload?.imageUrl);
  if (type === 'story') return safeExternalUrl(item.payload?.photoUrl);
  if (type === 'bucket') return safeExternalUrl(item.payload?.inspirationUrl);
  if (type === 'surprise') return safeExternalUrl(item.payload?.photoUrl);
  return null;
}

function badgeIcon(value: unknown): string {
  const badge = String(value ?? 'Gold');
  if (badge === 'Heart') return '♥';
  if (badge === 'No. 7') return '07';
  if (badge === 'Strawberry') return '🍓';
  if (badge === 'Adventure') return '↗';
  if (badge === 'Inside joke') return '☺';
  return '★';
}

export function FeaturePage({ kind, user, token, onNavigate }: { kind: keyof typeof configs; user: AuthenticatedUser; token: string; onNavigate: (p: string) => void }) {
  const c = configs[kind];
  const [items, setItems] = useState<FeatureItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [show, setShow] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});
  const [visibility, setVisibility] = useState<'private' | 'shared'>('shared');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [openedSurprise, setOpenedSurprise] = useState<FeatureItem | null>(null);

  async function load(): Promise<void> {
    setLoading(true);
    try {
      setItems((await getFeatures(token, c.type)).items);
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, [token, c.type]);

  const sortedItems = useMemo(() => {
    if (c.type === 'date' || c.type === 'story') return [...items].sort((a, b) => itemDate(a).localeCompare(itemDate(b)));
    return items;
  }, [items, c.type]);

  function resetForm(): void {
    setEditingId(null);
    setTitle('');
    setValues({});
    setVisibility('shared');
    setShow(false);
  }

  function beginEdit(item: FeatureItem): void {
    if (item.isLocked) {
      setError('Locked surprises can be deleted, but their hidden contents are not sent to the browser before unlock.');
      return;
    }
    const next: Record<string, string> = {};
    c.fields.forEach((field) => {
      if (field.key === 'unlockAt') next[field.key] = item.unlockAt?.slice(0, 10) ?? '';
      else {
        const value = item.payload?.[field.key];
        next[field.key] = field.key === 'recurring' ? (value === true ? 'Every year' : 'No') : (value == null ? '' : String(value));
      }
    });
    setEditingId(item.id);
    setTitle(item.title);
    setValues(next);
    setVisibility(item.visibility);
    setShow(true);
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function save(): Promise<void> {
    if (!title.trim()) {
      setError('Give this a title first.');
      return;
    }

    const unlockAt = values.unlockAt ? new Date(`${values.unlockAt}T00:00:00`).toISOString() : null;
    const originalPayload = editingId ? (items.find((item) => item.id === editingId)?.payload ?? {}) : {};
    const payload: Record<string, unknown> = { ...originalPayload, ...values };
    delete payload.unlockAt;
    if (c.type === 'date') payload.recurring = values.recurring === 'Every year';

    setSaving(true);
    try {
      if (editingId) await updateFeature(token, c.type, editingId, title.trim(), payload, visibility, unlockAt);
      else await createFeature(token, c.type, title.trim(), payload, visibility, unlockAt);
      resetForm();
      setError('');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save.');
    } finally {
      setSaving(false);
    }
  }

  async function turnBucketIntoMemory(item: FeatureItem): Promise<void> {
    try {
      await updateFeature(token, c.type, item.id, item.title, { ...item.payload, completed: true }, item.visibility, item.unlockAt);
      const draft = {
        title: item.title,
        date: new Date().toISOString().slice(0, 10),
        location: typeof item.payload?.location === 'string' ? item.payload.location : '',
        story: typeof item.payload?.note === 'string' ? `${item.payload.note}\n\nWe finally did this one ♥` : 'We finally did this one ♥',
        mood: 'excited',
      };
      sessionStorage.setItem('anvivv_memory_draft', JSON.stringify(draft));
      onNavigate('/memories');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to turn this into a memory.');
    }
  }

  async function revealSurprise(item: FeatureItem): Promise<void> {
    if (item.isLocked) return;
    try {
      const updated = await openSurprise(token, item.id);
      setItems((current) => current.map((entry) => entry.id === updated.id ? updated : entry));
      setOpenedSurprise(updated);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to open the surprise.');
    }
  }

  return <main className={`olv-shell min-h-screen olv-feature-page olv-feature-page-${c.type}`}><div className="mx-auto max-w-7xl px-5 py-8 pb-28 sm:px-8 lg:px-10 lg:pb-10">
    <div className="mb-8 flex items-center justify-between"><button onClick={() => onNavigate('/')} className="olv-ghost">← Home</button><div className="text-right"><div className="text-[11px] font-black tracking-[.3em] text-[var(--accent)]">ANVIVV ♥</div><div className="text-xs text-[var(--muted)]">{user.nickname || user.name}'s world</div></div></div>

    <section className="olv-card olv-rise olv-feature-hero overflow-hidden p-6 sm:p-10"><div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-end"><div><p className="text-[11px] font-black uppercase tracking-[.25em] text-[var(--accent)]">{c.eyebrow}</p><h1 className="olv-serif mt-2 text-4xl font-semibold sm:text-6xl"><span className="olv-feature-hero-icon">{c.emoji}</span> {c.title}</h1><p className="mt-3 max-w-2xl leading-7 text-[var(--muted)]">{c.description}</p><div className="mt-5 flex flex-wrap gap-2"><span className="olv-feature-meta-pill">{items.length} saved</span><span className="olv-feature-meta-pill">shared + private</span>{c.type === 'surprise' && <span className="olv-feature-meta-pill">date locked</span>}</div></div><button onClick={() => { resetForm(); setShow(true); }} className="olv-primary">+ Add to our world</button></div></section>

    {error && <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

    {show && <section className="olv-card mt-6 p-6 sm:p-7"><div className="flex justify-between gap-4"><div><p className="text-[10px] font-black uppercase tracking-[.18em] text-[var(--accent)]">{editingId ? 'Edit' : 'Add new'}</p><h2 className="olv-serif mt-1 text-2xl">{editingId ? `Edit ${c.singular}` : `New ${c.singular}`}</h2></div><button className="olv-ghost" onClick={resetForm}>Close</button></div><label className="olv-label mt-5">Title<input className="olv-input mt-2" maxLength={160} placeholder={c.placeholder} value={title} onChange={(e) => setTitle(e.target.value)}/></label><div className="mt-1 grid gap-x-4 sm:grid-cols-2">{c.fields.map((field) => <label key={field.key} className={`olv-label mt-4 ${field.type === 'textarea' ? 'sm:col-span-2' : ''}`}>{field.label}{field.type === 'textarea' ? <textarea className="olv-input mt-2 min-h-28 normal-case tracking-normal" placeholder={field.placeholder} value={values[field.key] ?? ''} onChange={(e) => setValues((current) => ({ ...current, [field.key]: e.target.value }))}/> : field.type === 'select' ? <select className="olv-input mt-2 normal-case tracking-normal" value={values[field.key] ?? field.options?.[0] ?? ''} onChange={(e) => setValues((current) => ({ ...current, [field.key]: e.target.value }))}>{field.options?.map((option) => <option key={option} value={option}>{option}</option>)}</select> : <input type={field.type ?? 'text'} className="olv-input mt-2 normal-case tracking-normal" placeholder={field.placeholder} value={values[field.key] ?? ''} onChange={(e) => setValues((current) => ({ ...current, [field.key]: e.target.value }))}/>}</label>)}</div><label className="olv-label mt-4">Visibility<select className="olv-input mt-2 normal-case tracking-normal" value={visibility} onChange={(e) => setVisibility(e.target.value as 'private' | 'shared')}><option value="shared">Shared with both of us</option><option value="private">Private to me</option></select></label><button className="olv-primary mt-5" disabled={saving} onClick={() => void save()}>{saving ? 'Saving…' : editingId ? 'Save changes ♥' : 'Save it ♥'}</button></section>}

    <section className={`mt-8 olv-feature-grid olv-feature-grid-${c.type}`}>{loading ? [1, 2, 3].map((i) => <div key={i} className="olv-card h-64 animate-pulse"/>) : sortedItems.length ? sortedItems.map((item, i) => {
      const mine = item.createdBy === user.id;
      const externalUrl = safeExternalUrl(item.payload?.url);
      const mapQuery = typeof item.payload?.location === 'string' && item.payload.location ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(item.payload.location)}` : null;
      const specialDate = c.type === 'date' ? countdown(item.payload?.date, item.payload?.recurring === true) : c.type === 'bucket' ? countdown(item.payload?.targetDate) : null;
      const tag = item.isLocked ? '🔒 Locked' : String(item.payload?.category ?? item.payload?.priority ?? item.payload?.for ?? item.payload?.kind ?? (item.visibility === 'private' ? 'Private' : 'Shared'));
      const media = mediaFor(item, c.type);
      const openedBy = Array.isArray(item.payload?.openedBy) ? item.payload.openedBy as string[] : [];
      const alreadyOpened = openedBy.includes(user.id);
      const itemClass = `olv-card olv-card-hover olv-feature-card olv-feature-card-${c.type} ${item.payload?.completed ? 'is-complete' : ''}`;
      return <article key={item.id} className={itemClass} style={{ animationDelay: `${i * 50}ms` }}>
        {media && <div className="olv-feature-media"><img src={media} alt="" loading="lazy"/></div>}
        {c.type === 'song' && !media && <div className="olv-song-cover"><span className="olv-song-vinyl">♫</span><small>{String(item.payload?.mood ?? 'ANVIVV')}</small></div>}
        {c.type === 'place' && !media && <div className="olv-place-cover"><span>⌖</span><small>{String(item.payload?.location ?? 'somewhere ours')}</small></div>}
        {c.type === 'date' && <div className="olv-date-stamp"><strong>{typeof item.payload?.date === 'string' ? new Date(`${item.payload.date}T00:00:00`).getDate() : '—'}</strong><span>{typeof item.payload?.date === 'string' ? new Date(`${item.payload.date}T00:00:00`).toLocaleDateString(undefined, { month: 'short' }) : 'date'}</span></div>}
        {c.type === 'achievement' && <div className="olv-achievement-badge"><span>{badgeIcon(item.payload?.badge)}</span><small>{String(item.payload?.badge ?? 'Gold')} badge</small></div>}
        {c.type === 'surprise' && <div className={`olv-surprise-gift ${item.isLocked ? 'is-locked' : ''}`}><span className="olv-surprise-ribbon"/><strong>{item.isLocked ? '🔒' : alreadyOpened ? '♥' : '🎁'}</strong><small>{item.isLocked ? 'not yet' : alreadyOpened ? 'opened' : 'for you'}</small></div>}
        <div className="olv-feature-card-body p-6">
          <div className="flex items-start justify-between gap-3"><div className="flex flex-wrap gap-2"><span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-bold text-[var(--accent)]">{tag}</span>{!mine && <span className="rounded-full border border-[var(--line)] px-3 py-1 text-xs text-[var(--muted)]">From them</span>}{item.visibility === 'private' && <span className="rounded-full border border-[var(--line)] px-3 py-1 text-xs text-[var(--muted)]">Only me</span>}</div>{mine && <div className="flex gap-2">{!item.isLocked && <button className="text-xs font-semibold text-[var(--muted)] hover:text-[var(--accent)]" onClick={() => beginEdit(item)}>Edit</button>}<button className="text-xs text-[var(--muted)] hover:text-red-600" onClick={async () => { if (!window.confirm('Delete this?')) return; try { await deleteFeature(token, c.type, item.id); await load(); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to delete.'); } }}>Delete</button></div>}</div>
          {c.type === 'story' && <p className="mt-4 text-[10px] font-black uppercase tracking-[.2em] text-[var(--accent)]">{dateLabel(item.payload?.date) || 'Chapter'}</p>}
          <h3 className={`olv-serif mt-4 text-2xl ${item.payload?.completed ? 'line-through' : ''}`}>{item.title}</h3>
          {specialDate && <p className="mt-2 text-xs font-black uppercase tracking-[.16em] text-[var(--accent)]">{specialDate}</p>}
          <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[var(--muted)]">{cardText(item, c.type)}</p>
          {c.type === 'place' && item.payload?.relatedMemory && <p className="mt-4 rounded-xl bg-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--accent)]">✦ Memory: {String(item.payload.relatedMemory)}</p>}
          {item.isLocked && item.unlockAt && <div className="olv-lock-countdown mt-4"><span>Opens</span><strong>{new Date(item.unlockAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}</strong></div>}
          {c.type === 'surprise' && !item.isLocked && <button className="olv-surprise-open mt-5" onClick={() => void revealSurprise(item)} type="button">{alreadyOpened ? 'Open again ♥' : 'Open surprise ✦'}</button>}
          {externalUrl && !item.isLocked && <a className="mt-4 inline-block text-sm font-bold text-[var(--accent)]" href={externalUrl} target="_blank" rel="noreferrer">Play / open ↗</a>}
          {mapQuery && c.type === 'place' && <a className="mt-4 ml-3 inline-block text-sm font-bold text-[var(--accent)]" href={mapQuery} target="_blank" rel="noreferrer">Maps ↗</a>}
          {c.type === 'bucket' && mine && !item.isLocked && !item.payload?.completed && <button className="mt-5 rounded-xl border border-[var(--line)] px-3 py-2 text-xs font-bold text-[var(--accent)] hover:bg-[var(--accent-soft)]" onClick={() => void turnBucketIntoMemory(item)}>✓ We did it — make the memory</button>}
          {c.type === 'bucket' && item.payload?.completed && <p className="mt-5 text-xs font-bold text-[var(--accent)]">✓ Dream completed · preserved for the archive</p>}
          <p className="mt-5 text-[10px] uppercase tracking-[.18em] text-[var(--muted)]">Added {new Date(item.createdAt).toLocaleDateString()}</p>
        </div>
      </article>;
    }) : <div className="olv-card col-span-full p-12 text-center"><div className="olv-empty-feature-icon">{c.emoji}</div><h2 className="olv-serif mt-4 text-3xl">This chapter is empty — for now.</h2><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[var(--muted)]">{c.emptyCopy}</p><button className="olv-primary mt-6" onClick={() => setShow(true)}>Add the first one</button></div>}</section>
  </div>

  {openedSurprise && <div className="olv-surprise-modal" role="dialog" aria-modal="true" aria-label="Opened surprise" onClick={() => setOpenedSurprise(null)}><div className="olv-surprise-reveal" onClick={(event) => event.stopPropagation()}><button className="olv-surprise-close" onClick={() => setOpenedSurprise(null)} type="button">×</button><div className="olv-surprise-confetti" aria-hidden="true"><i/><i/><i/><i/><i/></div><p className="olv-eyebrow">Opened just for you</p><span className="olv-surprise-reveal-icon">♥</span><h2 className="olv-serif mt-3 text-4xl sm:text-5xl">{openedSurprise.title}</h2><p className="mt-5 whitespace-pre-wrap text-base leading-8 text-[var(--muted)]">{String(openedSurprise.payload?.message ?? 'A little surprise from your person.')}</p>{safeExternalUrl(openedSurprise.payload?.photoUrl) && <img className="mt-6 max-h-[380px] w-full rounded-[24px] object-cover" src={safeExternalUrl(openedSurprise.payload?.photoUrl)!} alt="Surprise"/>}{safeExternalUrl(openedSurprise.payload?.songUrl) && <a className="olv-primary mt-6 inline-flex" href={safeExternalUrl(openedSurprise.payload?.songUrl)!} target="_blank" rel="noreferrer">Open the song / video ↗</a>}<p className="mt-7 text-[10px] font-bold uppercase tracking-[.2em] text-[var(--muted)]">ANVIVV ♥ · this opening is remembered</p></div></div>}
  </main>;
}
