import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { SecureImage } from '../SecureMedia';
import { getUniverse, type AuthenticatedUser, type UniverseKind, type UniverseOverview } from '../../lib/api';
import { getRelationshipDuration } from '../../lib/date';

const kindMeta: Record<UniverseKind, { icon: string; label: string }> = {
  memory: { icon: '✦', label: 'Memory' },
  journal: { icon: '♡', label: 'Journal' },
  song: { icon: '♫', label: 'Song' },
  place: { icon: '⌖', label: 'Place' },
  bucket: { icon: '↗', label: 'Dream' },
  story: { icon: '↶', label: 'Story' },
  date: { icon: '◷', label: 'Date' },
  achievement: { icon: '🏆', label: 'Win' },
  surprise: { icon: '🎁', label: 'Surprise' },
  chat: { icon: '💬', label: 'Chat' },
  magic: { icon: '♥', label: 'Secret' },
};

function dateLabel(value: string): string {
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value));
}

function shortDuration(startDate: string | null, fallbackDays: number): string {
  if (!startDate) return `${fallbackDays} days`;
  const duration = getRelationshipDuration(startDate);
  if (!duration) return `${fallbackDays} days`;
  const parts = [duration.years ? `${duration.years}y` : '', duration.months ? `${duration.months}m` : '', `${duration.days}d`].filter(Boolean);
  return parts.join(' · ');
}

function daysUntil(value: string): number {
  const target = new Date(value);
  const today = new Date();
  target.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  return Math.max(0, Math.ceil((target.getTime() - today.getTime()) / 86_400_000));
}

function EmptyUniverse({ onNavigate }: { onNavigate: (path: string) => void }) {
  return <section className="olv-universe-empty olv-card p-8 text-center sm:p-12">
    <div className="olv-universe-empty-orbit" aria-hidden="true"><span>♡</span><i/><i/><i/></div>
    <p className="olv-eyebrow mt-7">Your universe starts small</p>
    <h2 className="olv-serif mt-2 text-3xl sm:text-5xl">Give it one real moment.</h2>
    <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-[var(--muted)]">A memory, a song, a place or a journal entry is enough. As you save more, this page starts connecting the pieces automatically.</p>
    <div className="mt-7 flex flex-wrap justify-center gap-2"><button className="olv-primary" onClick={() => onNavigate('/memories')} type="button">✦ Add a memory</button><button className="olv-action-chip" onClick={() => onNavigate('/songs')} type="button">♫ Add a song</button></div>
  </section>;
}

export function UniversePage({ user, token, onNavigate }: { user: AuthenticatedUser; token: string; onNavigate: (path: string) => void }) {
  const [data, setData] = useState<UniverseOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [timelineFilter, setTimelineFilter] = useState<'all' | 'memory' | 'journal' | 'story'>('all');
  const [activeThread, setActiveThread] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void getUniverse(token)
      .then((response) => { if (active) { setData(response); setError(''); } })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Unable to open your universe.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token]);

  const timeline = useMemo(() => {
    if (!data) return [];
    return timelineFilter === 'all' ? data.timeline : data.timeline.filter((item) => item.kind === timelineFilter);
  }, [data, timelineFilter]);

  if (loading) return <main className="olv-shell min-h-screen"><div className="mx-auto max-w-[1480px] px-5 py-8 sm:px-8"><div className="olv-card h-[420px] animate-pulse"/><div className="mt-5 grid gap-4 md:grid-cols-4">{[1,2,3,4].map((i) => <div className="olv-card h-36 animate-pulse" key={i}/>)}</div></div></main>;

  if (!data || error) return <main className="olv-shell min-h-screen"><div className="mx-auto max-w-4xl px-5 py-12"><section className="olv-card p-8 text-center"><p className="olv-eyebrow">Our Story Universe</p><h1 className="olv-serif mt-2 text-4xl">The stars did not load.</h1><p className="mt-4 text-sm text-[var(--muted)]">{error || 'Please try again.'}</p><button className="olv-primary mt-6" onClick={() => window.location.reload()} type="button">Try again</button></section></div></main>;

  const duration = shortDuration(data.relationship.startDate, data.relationship.totalDays);
  const totalContent = data.pulse.totalSaved;
  const thread = data.threads[activeThread] ?? null;
  const upcomingDays = data.pulse.upcomingDate ? daysUntil(data.pulse.upcomingDate.date) : null;
  const displayName = user.nickname || user.name;

  return <main className="olv-shell min-h-screen text-[var(--ink)]">
    <div className="mx-auto max-w-[1480px] px-4 py-5 pb-28 sm:px-7 sm:py-8 lg:px-8 lg:pb-10 xl:px-10">
      <section className="olv-universe-hero olv-card relative overflow-hidden p-6 sm:p-9 lg:p-11">
        <div className="olv-universe-stars" aria-hidden="true"><i/><i/><i/><i/><i/><i/><i/><i/></div>
        <span className="olv-universe-orbit olv-universe-orbit-a" aria-hidden="true"/><span className="olv-universe-orbit olv-universe-orbit-b" aria-hidden="true"/>
        <div className="relative z-10 grid gap-8 xl:grid-cols-[1.08fr_.92fr] xl:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2"><span className="olv-universe-live"><i/> LIVE RELATIONSHIP ARCHIVE</span><span className="olv-feature-meta-pill">private for two</span></div>
            <p className="mt-10 text-[10px] font-black uppercase tracking-[.25em] text-[var(--accent)]">{displayName}, this is the shape of your story</p>
            <h1 className="olv-display mt-3 max-w-4xl text-[clamp(3.3rem,7.3vw,7.8rem)] leading-[.81] tracking-[-.067em]">Our Story<br/><span className="olv-display-accent">Universe.</span></h1>
            <p className="mt-7 max-w-2xl text-sm leading-7 text-[var(--muted)] sm:text-base sm:leading-8">Not separate pages. One relationship, seen through the memories, words, songs, places and dreams that keep touching each other.</p>
          </div>
          <div className="olv-universe-hero-stats">
            <div><strong>{duration}</strong><span>together</span></div>
            <div><strong>{totalContent.toLocaleString()}</strong><span>things saved</span></div>
            <div><strong>{data.pulse.connectedThreads}</strong><span>visible threads</span></div>
            <div><strong>{data.pulse.completedDreams}</strong><span>dreams lived</span></div>
          </div>
        </div>
      </section>

      {totalContent === 0 ? <div className="mt-6"><EmptyUniverse onNavigate={onNavigate}/></div> : <>
        <section className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <article className="olv-universe-pulse-card olv-card"><span>01</span><small>Our current mood</small><strong>{data.pulse.topMood || 'still unfolding'}</strong><p>Built from the moods you keep in Memories and Journal.</p></article>
          <article className="olv-universe-pulse-card olv-card"><span>02</span><small>A place that repeats</small><strong>{data.pulse.topLocation || 'everywhere with you'}</strong><p>The location that shows up most often in your saved memories.</p></article>
          <article className="olv-universe-pulse-card olv-card"><span>03</span><small>Next marker</small><strong>{data.pulse.upcomingDate?.title || 'add a date'}</strong><p>{upcomingDays === null ? 'Give the future a date worth looking forward to.' : upcomingDays === 0 ? 'It is today ♥' : `${upcomingDays} days away.`}</p></article>
          <article className="olv-universe-pulse-card olv-card"><span>04</span><small>Relationship archive</small><strong>{data.relationship.totalDays.toLocaleString()} days</strong><p>One continuous timeline, not a folder of disconnected posts.</p></article>
        </section>

        <section className="mt-10">
          <div className="olv-section-heading"><div><p className="olv-eyebrow">The constellation</p><h2 className="olv-section-title">Every room belongs to the same world</h2></div><p className="hidden max-w-md text-right text-xs leading-5 text-[var(--muted)] md:block">The larger a room gets, the richer your private archive becomes.</p></div>
          <div className="olv-universe-rooms mt-5">
            <div className="olv-universe-core" aria-hidden="true"><span>♥</span><strong>ANVIVV</strong><small>{duration}</small></div>
            {data.rooms.map((room, index) => <button className={`olv-universe-room olv-universe-room-${room.kind}`} style={{ '--room-index': index } as CSSProperties} key={room.kind} onClick={() => onNavigate(room.path)} type="button"><span className="olv-universe-room-icon">{room.icon}</span><strong>{room.count}</strong><h3>{room.label}</h3><p>{room.copy}</p><i>↗</i></button>)}
          </div>
        </section>

        <section className="mt-10 grid gap-5 xl:grid-cols-[.88fr_1.12fr]">
          <article className="olv-thread-board olv-card overflow-hidden p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4"><div><p className="olv-eyebrow">Invisible threads</p><h2 className="olv-serif mt-2 text-3xl sm:text-4xl">Things that belong together.</h2></div><span className="olv-thread-count">{data.threads.length}</span></div>
            {thread ? <div className="mt-8">
              <div className="olv-thread-visual">
                <button onClick={() => onNavigate(thread.from.path)} type="button"><span>{kindMeta[thread.from.kind].icon}</span><small>{kindMeta[thread.from.kind].label}</small><strong>{thread.from.title}</strong></button>
                <div className="olv-thread-line"><i/><span>♥</span><i/></div>
                <button onClick={() => onNavigate(thread.to.path)} type="button"><span>{kindMeta[thread.to.kind].icon}</span><small>{kindMeta[thread.to.kind].label}</small><strong>{thread.to.title}</strong></button>
              </div>
              <p className="mt-6 rounded-2xl bg-[var(--accent-soft)] p-4 text-sm leading-6 text-[var(--accent)]">{thread.reason}</p>
              {data.threads.length > 1 && <div className="mt-5 flex items-center justify-between"><button className="olv-ghost" onClick={() => setActiveThread((current) => (current - 1 + data.threads.length) % data.threads.length)} type="button">← Previous</button><span className="text-[10px] font-black uppercase tracking-[.18em] text-[var(--muted)]">{activeThread + 1} / {data.threads.length}</span><button className="olv-ghost" onClick={() => setActiveThread((current) => (current + 1) % data.threads.length)} type="button">Next →</button></div>}
            </div> : <div className="olv-thread-empty mt-8"><span>∞</span><h3>Connections appear naturally.</h3><p>Add a song to a Memory, repeat a Place, or complete a Bucket List dream with the same title as a Memory. The universe will notice.</p></div>}
          </article>

          <article className="olv-card overflow-hidden">
            <div className="border-b border-[var(--line)] p-6 sm:p-8"><p className="olv-eyebrow">Relationship signal</p><h2 className="olv-serif mt-2 text-3xl sm:text-4xl">Your archive has a rhythm.</h2><p className="mt-3 max-w-2xl text-sm leading-7 text-[var(--muted)]">This is not a score. It is a quiet picture of where your shared world has the most texture right now.</p></div>
            <div className="olv-universe-bars p-6 sm:p-8">{data.rooms.map((room) => {
              const max = Math.max(1, ...data.rooms.map((entry) => entry.count));
              const width = Math.max(room.count ? 10 : 2, Math.round((room.count / max) * 100));
              return <button key={room.kind} onClick={() => onNavigate(room.path)} type="button"><span>{room.icon} {room.label}</span><div><i style={{ width: `${width}%` }}/></div><strong>{room.count}</strong></button>;
            })}</div>
          </article>
        </section>

        <section className="mt-10">
          <div className="olv-section-heading"><div><p className="olv-eyebrow">One continuous timeline</p><h2 className="olv-section-title">Then, recently, now</h2></div><div className="olv-universe-filter">{(['all','memory','journal','story'] as const).map((filter) => <button className={timelineFilter === filter ? 'is-active' : ''} onClick={() => setTimelineFilter(filter)} key={filter} type="button">{filter === 'all' ? 'All' : kindMeta[filter].label}</button>)}</div></div>
          {timeline.length ? <div className="olv-universe-timeline mt-5">{timeline.map((item, index) => <button className="olv-universe-moment" key={`${item.kind}-${item.id}`} onClick={() => onNavigate(item.path)} type="button">
            <div className="olv-universe-moment-media">{item.cover ? <SecureImage token={token} source={item.cover} alt="" loading="lazy" fallback={<span>{item.icon}</span>}/> : <span>{item.icon}</span>}<b>{String(index + 1).padStart(2, '0')}</b></div>
            <div className="olv-universe-moment-copy"><div className="flex flex-wrap items-center gap-2"><small>{kindMeta[item.kind].label}</small>{item.visibility === 'private' && <em>only me</em>}</div><h3>{item.title}</h3><p>{item.subtitle}</p><time>{dateLabel(item.date)}</time></div><i className="olv-universe-moment-arrow">↗</i>
          </button>)}</div> : <div className="olv-card mt-5 p-8 text-center text-sm text-[var(--muted)]">Nothing in this timeline filter yet.</div>}
        </section>

        <section className="olv-universe-ending mt-10 overflow-hidden">
          <div><p className="olv-eyebrow">The point of all this</p><h2 className="olv-serif mt-2 text-4xl sm:text-6xl">Dream → live it → keep it.</h2><p className="mt-5 max-w-2xl text-sm leading-7 text-[var(--muted)]">Pinterest inspiration can become a Bucket List plan. The plan can become a Place, Memory, Song and Story chapter. That loop is what makes ANVIVV yours.</p><div className="mt-6 flex flex-wrap gap-2"><button className="olv-primary" onClick={() => onNavigate('/pinterest')} type="button">📌 Find inspiration</button><button className="olv-action-chip" onClick={() => onNavigate('/bucket-list')} type="button">↗ Open our dreams</button></div></div>
          <div className="olv-universe-loop" aria-hidden="true"><span>PIN</span><i>→</i><span>DREAM</span><i>→</i><span>DO</span><i>→</i><span>MEMORY</span><b>♥</b></div>
        </section>
      </>}
    </div>
  </main>;
}
