import { useEffect, useState } from 'react';
import { getDashboard, getOnThisDay, getRandomMemory, type AuthenticatedUser, type DashboardOverview } from '../../lib/api';
import { Avatar } from '../Avatar';
import { QuickNavigation } from './QuickNavigation';
import { RelationshipCard } from './RelationshipCard';
import { SecureImage } from '../SecureMedia';

function greeting(): string {
  const hour = new Date().getHours();
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}

function todayLabel(): string {
  return new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
}

function excerpt(value: string | null | undefined, fallback: string, limit = 128): string {
  const text = value?.trim();
  if (!text) return fallback;
  return text.length > limit ? `${text.slice(0, limit).trim()}…` : text;
}

function EmptyVisual({ icon }: { icon: string }) {
  return <div className="olv-empty-visual" aria-hidden="true"><span>{icon}</span></div>;
}

export function Dashboard({ user, token, onNavigate }: { user: AuthenticatedUser; token: string; onNavigate: (path: string) => void }) {
  const [dashboard, setDashboard] = useState<DashboardOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [randomMessage, setRandomMessage] = useState<string | null>(null);
  const [finding, setFinding] = useState(false);
  const [onThisDay, setOnThisDay] = useState('Looking back…');

  useEffect(() => {
    let current = true;
    Promise.all([getDashboard(token), getOnThisDay(token)])
      .then(([overview, history]) => {
        if (!current) return;
        setDashboard(overview);
        setOnThisDay(history.items.length
          ? history.items.map((memory) => memory.title).join(' · ')
          : 'No saved memories for this day yet. One day, this card will surprise you.');
      })
      .catch((caught) => current && setError(caught instanceof Error ? caught.message : 'Unable to load your dashboard.'))
      .finally(() => current && setLoading(false));
    return () => { current = false; };
  }, [token]);

  async function findMemory(): Promise<void> {
    setFinding(true);
    setRandomMessage(null);
    try {
      const result = await getRandomMemory(token);
      setRandomMessage(result.memory ? `“${result.memory.title}” — maybe this is the one to revisit today.` : 'Add a few memories first and this button will start surprising you.');
    } catch (caught) {
      setRandomMessage(caught instanceof Error ? caught.message : 'Unable to find a memory right now.');
    } finally {
      setFinding(false);
    }
  }

  if (loading) return <main className="olv-shell grid min-h-screen place-items-center p-6 text-[var(--muted)]"><div className="text-center"><div className="olv-loader-heart mx-auto mb-4">♥</div><p className="text-sm font-semibold">Opening your little world…</p><p className="mt-1 text-xs opacity-70">just the two of you</p></div></main>;
  if (error || !dashboard) return <main className="olv-shell grid min-h-screen place-items-center p-6"><div className="olv-card max-w-md p-8 text-center"><div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-[var(--accent-soft)] text-xl text-[var(--accent)]">♡</div><h1 className="olv-serif mt-4 text-2xl text-[var(--ink)]">A tiny hiccup.</h1><p className="mt-3 text-sm leading-6 text-[var(--muted)]">{error ?? 'Unable to load your dashboard.'}</p><button className="olv-primary mt-6" onClick={() => window.location.reload()} type="button">Try again</button></div></main>;

  const data = dashboard;
  const partner = data.partner;
  const displayName = user.nickname || user.name;
  const partnerName = partner ? (partner.nickname || partner.name) : 'your person';
  const pairLabel = partner ? `${displayName} × ${partnerName}` : `${displayName} · waiting for your person`;
  const featured = data.summaries.featuredMemory ?? data.summaries.latestMemory;
  const featuredPhoto = featured?.photos[0]?.url ?? null;
  const journal = data.summaries.latestJournal;
  const upcoming = data.summaries.upcomingImportantDate;

  const stats = [
    { label: 'Memories', value: data.stats.memoryCount, caption: 'moments kept', icon: '✦', path: '/memories' },
    { label: 'Together', value: data.stats.daysTogether, caption: 'days of us', icon: '♥', path: '/settings' },
    { label: 'Journal', value: data.stats.journalCount, caption: 'entries written', icon: '⌇', path: '/journal' },
    { label: 'Songs', value: data.stats.songCount, caption: 'soundtrack picks', icon: '♫', path: '/songs' },
    { label: 'Places', value: data.stats.placeCount, caption: 'places pinned', icon: '⌖', path: '/places' },
  ];

  return <main className="olv-shell min-h-screen text-[var(--ink)]">
    <div className="mx-auto max-w-[1480px] px-4 py-5 pb-28 sm:px-7 sm:py-8 lg:px-8 lg:pb-10 xl:px-10">
      <section className="olv-dashboard-stage grid gap-5 xl:grid-cols-[1.38fr_.62fr]">
        <article className="olv-dashboard-hero olv-card relative min-h-[430px] overflow-hidden p-6 sm:p-9 lg:p-11">
          <span className="olv-theme-sticker olv-theme-sticker-a" aria-hidden="true" />
          <span className="olv-theme-sticker olv-theme-sticker-b" aria-hidden="true" />
          <span className="olv-hero-orb olv-hero-orb-one" />
          <span className="olv-hero-orb olv-hero-orb-two" />
          <div className="relative z-10 flex h-full flex-col justify-between gap-8">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-[.25em] text-[var(--accent)]">
                  <span className="olv-live-dot" /> ANVIVV · {todayLabel()}
                </div>
                <div className="rounded-full border border-[var(--line)] bg-[var(--panel)] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.14em] text-[var(--muted)]">private for two</div>
              </div>

              <p className="mt-10 text-xs font-black uppercase tracking-[.22em] text-[var(--muted)]">{greeting()}, {displayName}</p>
              <h1 className="olv-display mt-3 max-w-4xl text-[clamp(3.2rem,7vw,7.6rem)] leading-[.82] tracking-[-.065em]">Our little<br/><span className="olv-display-accent">world is alive.</span></h1>
              <p className="mt-7 max-w-2xl text-sm leading-7 text-[var(--muted)] sm:text-base sm:leading-8">{data.homeMessage ?? 'A private scrapbook, diary, messenger and future-plan board — coded around the two of you.'}</p>
            </div>

            <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div className="olv-couple-chip">
                <div className="flex -space-x-3">
                  <Avatar name={user.name} photoUrl={user.profilePhoto} token={token}/>
                  {partner && <Avatar name={partner.name} photoUrl={partner.profilePhoto} token={token}/>} 
                </div>
                <div className="min-w-0"><p className="truncate text-sm font-black text-[var(--ink)]">{pairLabel}</p><p className="mt-0.5 text-[11px] text-[var(--muted)]">one account each · one shared universe</p></div>
                <span className="ml-auto text-[var(--accent)]">♥</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button className="olv-primary" onClick={() => onNavigate('/memories')} type="button">✦ Add memory</button>
                <button className="olv-action-chip" onClick={() => onNavigate('/journal')} type="button">♡ Write</button>
                <button className="olv-action-chip" onClick={() => onNavigate('/chat')} type="button">💬 Chat</button>
              </div>
            </div>
          </div>
        </article>

        <RelationshipCard startDate={data.relationship.startDate}/>
      </section>

      <section className="olv-stat-rail mt-5" aria-label="Relationship statistics">
        {stats.map((stat, index) => <button className="olv-stat-tile" key={stat.label} onClick={() => onNavigate(stat.path)} type="button">
          <span className="olv-stat-number">{Number(stat.value).toLocaleString()}</span>
          <span className="olv-stat-copy"><strong>{stat.label}</strong><small>{stat.caption}</small></span>
          <span className="olv-stat-icon">{stat.icon}</span>
          <span className="olv-stat-index">0{index + 1}</span>
        </button>)}
      </section>

      <section className="mt-9">
        <div className="olv-section-heading">
          <div><p className="olv-eyebrow">Right now</p><h2 className="olv-section-title">Inside your world today</h2></div>
          <p className="hidden max-w-sm text-right text-xs leading-5 text-[var(--muted)] md:block">A living board made from whatever the two of you save next.</p>
        </div>

        <div className="olv-bento mt-5">
          <button className="olv-bento-feature group" onClick={() => onNavigate('/memories')} type="button">
            {featuredPhoto ? <SecureImage token={token} source={featuredPhoto} alt="" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.035]" fallback={<EmptyVisual icon="♡"/>}/> : <EmptyVisual icon="♡"/>}
            <div className="olv-bento-shade" />
            <div className="relative z-10 flex h-full flex-col justify-between p-6 sm:p-8">
              <div className="flex items-start justify-between gap-4"><span className="olv-photo-label">Featured memory</span><span className="text-xl">↗</span></div>
              <div><p className="text-xs font-bold uppercase tracking-[.17em] text-white/70">{featured ? new Date(featured.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : 'Your archive'}</p><h3 className="olv-serif mt-2 max-w-xl text-3xl font-semibold text-white sm:text-4xl">{featured?.title ?? 'The first frame is waiting for you.'}</h3><p className="mt-3 max-w-lg text-sm leading-6 text-white/75">{excerpt(featured?.story, 'Save a memory and this becomes a living photo-card from your relationship.', 150)}</p></div>
            </div>
          </button>

          <button className="olv-bento-note olv-card olv-card-hover text-left" onClick={() => onNavigate('/journal')} type="button">
            <span className="olv-note-tape" aria-hidden="true" />
            <div className="flex items-center justify-between"><span className="olv-mini-icon">♡</span><span className="text-[10px] font-black uppercase tracking-[.18em] text-[var(--muted)]">Love Journal</span></div>
            <h3 className="olv-serif mt-8 text-3xl">{journal?.title ?? 'Words we keep'}</h3>
            <p className="mt-4 line-clamp-5 text-sm leading-7 text-[var(--muted)]">{excerpt(journal?.content, 'Write the things that are too meaningful for a disappearing chat.', 180)}</p>
            <p className="mt-6 text-xs font-bold text-[var(--accent)]">Open journal ↗</p>
          </button>

          <button className="olv-bento-date olv-card olv-card-hover text-left" onClick={() => onNavigate('/important-dates')} type="button">
            <div className="olv-date-stamp"><span>{upcoming?.date ? new Date(`${upcoming.date}T00:00:00`).toLocaleDateString(undefined, { month: 'short' }).toUpperCase() : 'NEXT'}</span><strong>{upcoming?.date ? new Date(`${upcoming.date}T00:00:00`).getDate() : '♥'}</strong></div>
            <div className="mt-auto"><p className="olv-eyebrow">Important date</p><h3 className="olv-serif mt-2 text-2xl">{upcoming?.title ?? 'Something to look forward to'}</h3><p className="mt-2 text-sm leading-6 text-[var(--muted)]">Birthdays, anniversaries and tiny traditions — all in one calendar.</p></div>
          </button>

          <article className="olv-bento-random olv-card p-6 sm:p-7">
            <div className="flex items-center justify-between"><span className="olv-mini-icon">✦</span><span className="text-[10px] font-black uppercase tracking-[.18em] text-[var(--muted)]">Memory roulette</span></div>
            <h3 className="olv-serif mt-6 text-3xl">Pick one for me.</h3>
            <p className="mt-3 min-h-14 text-sm leading-6 text-[var(--muted)]">{randomMessage ?? 'Tap once and your archive chooses a memory to revisit.'}</p>
            <button className="olv-primary mt-5 w-full" disabled={finding} onClick={() => void findMemory()} type="button">{finding ? 'Looking…' : 'Surprise me ♥'}</button>
          </article>
        </div>
      </section>

      <section className="olv-lookback mt-9 overflow-hidden">
        <div className="olv-lookback-ribbon">ON THIS DAY · ON THIS DAY · ON THIS DAY · ON THIS DAY ·</div>
        <div className="grid gap-5 p-6 sm:p-8 lg:grid-cols-[.28fr_1fr_.28fr] lg:items-center">
          <div className="olv-lookback-mark">↶</div>
          <div><p className="olv-eyebrow">A little look back</p><h2 className="olv-serif mt-2 text-3xl sm:text-4xl">Your past can surprise you.</h2><p className="mt-4 max-w-3xl text-sm leading-7 text-[var(--muted)]">{onThisDay}</p></div>
          <button className="olv-action-chip justify-self-start lg:justify-self-end" onClick={() => onNavigate('/memories')} type="button">Open archive ↗</button>
        </div>
      </section>

      <button className="olv-dashboard-magic-callout mt-9" onClick={() => onNavigate('/magic')} type="button">
        <span className="olv-dashboard-magic-seal">♥</span>
        <div><p className="olv-eyebrow">Secret room · made for the moments between moments</p><h2 className="olv-serif mt-2 text-3xl sm:text-5xl">Some things should be discovered, not listed.</h2><p className="mt-4 max-w-2xl text-sm leading-7 text-[var(--muted)]">Open-when letters, future-us time capsules, hidden hearts, love reasons, Rewind and your private ANVIVV Wrapped.</p></div>
        <span className="olv-dashboard-universe-enter">Find the secret room <b>♥</b></span>
      </button>

      <button className="olv-dashboard-universe-callout mt-9" onClick={() => onNavigate('/universe')} type="button">
        <div><span className="olv-dashboard-universe-symbol">∞</span><p className="olv-eyebrow">New · signature view</p><h2 className="olv-serif mt-2 text-3xl sm:text-5xl">See the whole relationship, not just the folders.</h2><p className="mt-4 max-w-2xl text-sm leading-7 text-[var(--muted)]">Our Story Universe connects Memories, Journal, Songs, Places and Dreams into one living timeline.</p></div>
        <span className="olv-dashboard-universe-enter">Enter our universe <b>↗</b></span>
      </button>

      <section className="mt-5 grid gap-4 lg:grid-cols-3">
        <button className="olv-world-card olv-world-card-dream" onClick={() => onNavigate('/bucket-list')} type="button"><span className="olv-world-card-kicker">Dream → Do → Remember</span><strong>{data.stats.bucketRemaining}</strong><h3>dreams still waiting</h3><p>Complete one and turn it directly into a memory.</p><span className="olv-world-card-arrow">↗</span></button>
        <button className="olv-world-card olv-world-card-chat" onClick={() => onNavigate('/chat')} type="button"><span className="olv-world-card-kicker">Private chat</span><strong>2</strong><h3>people. no audience.</h3><p>Replies, reactions, effects and your own separate Chat Lock.</p><span className="olv-world-card-arrow">💬</span></button>
        <button className="olv-world-card olv-world-card-sound" onClick={() => onNavigate('/songs')} type="button"><span className="olv-world-card-kicker">Our soundtrack</span><strong>♫</strong><h3>songs that sound like us</h3><p>Keep the links, memories and reasons behind every track.</p><span className="olv-world-card-arrow">↗</span></button>
      </section>

      <div className="mt-12"><QuickNavigation onNavigate={onNavigate}/></div>
    </div>
  </main>;
}
