import { useEffect, useMemo, useState } from 'react';
import { createFeature, disconnectPinterest, getPinterestBoards, getPinterestPins, getPinterestStatus, startPinterestConnect, type AuthenticatedUser, type PinterestBoard, type PinterestPin, type PinterestStatus } from '../../lib/api';

type Toast = { text: string; kind: 'ok' | 'error' } | null;

function PinterestMark() {
  return <span className="grid h-12 w-12 place-items-center rounded-full bg-[#e60023] font-serif text-2xl font-black text-white shadow-lg">P</span>;
}

function pinTitle(pin: PinterestPin): string {
  return pin.title.trim() || pin.description.trim().slice(0, 70) || 'Pinterest inspiration';
}

export function PinterestPage({ user, token, onNavigate }: { user: AuthenticatedUser; token: string; onNavigate: (path: string) => void }) {
  const [status, setStatus] = useState<PinterestStatus | null>(null);
  const [boards, setBoards] = useState<PinterestBoard[]>([]);
  const [pins, setPins] = useState<PinterestPin[]>([]);
  const [selectedBoard, setSelectedBoard] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [pinsLoading, setPinsLoading] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [toast, setToast] = useState<Toast>(null);
  const [search, setSearch] = useState('');
  const [savedPinIds, setSavedPinIds] = useState<Set<string>>(() => new Set());

  async function loadStatus(): Promise<void> {
    setLoading(true);
    try {
      const next = await getPinterestStatus(token);
      setStatus(next);
      if (next.connected) {
        const [boardResult, pinResult] = await Promise.all([getPinterestBoards(token), getPinterestPins(token)]);
        setBoards(boardResult.items);
        setPins(pinResult.items);
      }
    } catch (cause) {
      setToast({ text: cause instanceof Error ? cause.message : 'Unable to load Pinterest.', kind: 'error' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadStatus();
    const params = new URLSearchParams(window.location.search);
    if (params.get('connected') === '1') {
      setToast({ text: 'Pinterest connected ♥', kind: 'ok' });
      window.history.replaceState({}, '', '/pinterest');
    } else if (params.get('error')) {
      setToast({ text: 'Pinterest connection was cancelled or could not be completed.', kind: 'error' });
      window.history.replaceState({}, '', '/pinterest');
    }
  }, [token]);

  async function connect(): Promise<void> {
    setConnecting(true);
    setToast(null);
    try {
      const { url } = await startPinterestConnect(token);
      window.location.assign(url);
    } catch (cause) {
      setToast({ text: cause instanceof Error ? cause.message : 'Pinterest connection could not start.', kind: 'error' });
      setConnecting(false);
    }
  }

  async function disconnect(): Promise<void> {
    if (!window.confirm('Disconnect Pinterest from this ANVIVV account?')) return;
    try {
      await disconnectPinterest(token);
      setStatus((current) => current ? { ...current, connected: false, account: null, scopes: [] } : current);
      setBoards([]);
      setPins([]);
      setSelectedBoard('');
      setToast({ text: 'Pinterest disconnected.', kind: 'ok' });
    } catch (cause) {
      setToast({ text: cause instanceof Error ? cause.message : 'Could not disconnect Pinterest.', kind: 'error' });
    }
  }

  async function chooseBoard(boardId: string): Promise<void> {
    setSelectedBoard(boardId);
    setPinsLoading(true);
    try {
      const result = await getPinterestPins(token, boardId || undefined);
      setPins(result.items);
    } catch (cause) {
      setToast({ text: cause instanceof Error ? cause.message : 'Unable to load this board.', kind: 'error' });
    } finally {
      setPinsLoading(false);
    }
  }

  async function saveToDreams(pin: PinterestPin): Promise<void> {
    try {
      await createFeature(token, 'bucket', pinTitle(pin), {
        category: 'Pinterest inspiration',
        priority: 'Someday',
        inspirationUrl: pin.imageUrl ?? '',
        note: pin.description || 'Saved from Pinterest ♥',
        pinterestPinId: pin.id,
        pinterestUrl: pin.pinterestUrl,
        source: 'pinterest',
      }, 'shared');
      setSavedPinIds((current) => new Set(current).add(pin.id));
      setToast({ text: 'Saved to your Bucket List — Dream → Do → Remember ♥', kind: 'ok' });
    } catch (cause) {
      setToast({ text: cause instanceof Error ? cause.message : 'Could not save this inspiration.', kind: 'error' });
    }
  }

  const visiblePins = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return pins;
    return pins.filter((pin) => `${pin.title} ${pin.description} ${pin.altText}`.toLowerCase().includes(q));
  }, [pins, search]);

  if (loading) return <main className="olv-shell min-h-screen px-4 pb-28 pt-7 sm:px-6 lg:px-10 lg:pb-12"><div className="mx-auto max-w-7xl"><div className="olv-card h-72 animate-pulse" /></div></main>;

  return <main className="olv-shell min-h-screen px-4 pb-28 pt-7 sm:px-6 lg:px-10 lg:pb-12">
    <div className="mx-auto max-w-7xl space-y-6">
      {toast && <div className={`fixed right-4 top-4 z-[90] max-w-sm rounded-2xl border px-4 py-3 text-sm font-bold shadow-xl backdrop-blur ${toast.kind === 'ok' ? 'border-emerald-200 bg-emerald-50/95 text-emerald-800' : 'border-rose-200 bg-rose-50/95 text-rose-800'}`}><div className="flex items-start gap-3"><span>{toast.text}</span><button className="ml-auto" onClick={() => setToast(null)} type="button">×</button></div></div>}

      <section className="olv-card olv-pinterest-hero overflow-hidden p-5 sm:p-7 lg:p-9">
        <div className="relative z-10 grid gap-6 lg:grid-cols-[1.15fr_.85fr] lg:items-center">
          <div>
            <div className="flex items-center gap-3"><PinterestMark /><div><p className="olv-eyebrow">Inspiration lives here</p><p className="text-xs font-semibold text-[var(--muted)]">Pinterest × ANVIVV</p></div></div>
            <h1 className="olv-section-title mt-5 max-w-3xl">Pinterest Corner <span className="olv-display-accent">inside our world.</span></h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-[var(--muted)] sm:text-base">Browse your own boards and Pins without turning ANVIVV into a copy of Pinterest. Save the best ideas straight into your shared Bucket List, then turn the real experience into a Memory later.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              {!status?.connected ? <button className="olv-primary" disabled={connecting || !status?.configured} onClick={() => void connect()} type="button">{connecting ? 'Opening Pinterest…' : 'Connect Pinterest'}</button> : <>
                <button className="olv-primary" onClick={() => void chooseBoard('')} type="button">Refresh my Pins</button>
                <button className="olv-ghost" onClick={() => void disconnect()} type="button">Disconnect</button>
              </>}
              <a className="olv-ghost inline-flex items-center" href="https://www.pinterest.com/" rel="noreferrer" target="_blank">Open Pinterest ↗</a>
            </div>
          </div>
          <div className="olv-pinterest-manifesto rounded-[28px] border border-[var(--line)] p-5 sm:p-6">
            <p className="text-[10px] font-black uppercase tracking-[.22em] text-[var(--accent)]">The ANVIVV loop</p>
            <div className="mt-4 grid gap-3">
              {[
                ['01', 'Find', 'A café, outfit, trip, room idea or tiny date.'],
                ['02', 'Dream', 'Save it into our shared Bucket List.'],
                ['03', 'Do', 'Actually go live the thing together.'],
                ['04', 'Remember', 'Turn it into a Memory forever.'],
              ].map(([n, title, copy]) => <div key={n} className="flex gap-4 rounded-2xl bg-[var(--panel)]/60 p-3"><span className="font-serif text-xl font-black text-[var(--accent)]">{n}</span><div><strong className="text-sm text-[var(--ink)]">{title}</strong><p className="mt-1 text-xs leading-5 text-[var(--muted)]">{copy}</p></div></div>)}
            </div>
          </div>
        </div>
      </section>

      {!status?.configured && <section className="olv-card border-dashed p-5 sm:p-6">
        <div className="flex gap-4"><span className="text-2xl">🔐</span><div><h2 className="font-black text-[var(--ink)]">Pinterest login is ready in the code, but needs Pinterest app credentials.</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--muted)]">This is intentional: ANVIVV never asks for or stores your Pinterest password. Once the Pinterest developer app is configured during deployment, the button above opens Pinterest's official login/permission screen.</p></div></div>
      </section>}

      {status?.connected && <>
        <section className="grid gap-4 md:grid-cols-[.9fr_1.1fr]">
          <div className="olv-card p-5">
            <p className="olv-eyebrow">Connected account</p>
            <div className="mt-4 flex items-center gap-4">
              {status.account?.profileImage ? <img className="h-16 w-16 rounded-full object-cover" src={status.account.profileImage} alt="Pinterest profile" /> : <PinterestMark />}
              <div className="min-w-0"><h2 className="truncate text-xl font-black text-[var(--ink)]">{status.account?.name || status.account?.username || user.nickname || user.name}</h2><p className="mt-1 text-sm text-[var(--muted)]">{status.account?.username ? `@${status.account.username}` : 'Pinterest connected'}</p></div>
            </div>
          </div>
          <div className="olv-card p-5">
            <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="olv-eyebrow">Boards</p><h2 className="olv-serif mt-1 text-2xl text-[var(--ink)]">Choose a moodboard</h2></div><span className="text-xs font-semibold text-[var(--muted)]">{boards.length} loaded</span></div>
            <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
              <button className={`olv-pinterest-board-chip ${!selectedBoard ? 'is-active' : ''}`} onClick={() => void chooseBoard('')} type="button">All Pins</button>
              {boards.map((board) => <button key={board.id} className={`olv-pinterest-board-chip ${selectedBoard === board.id ? 'is-active' : ''}`} onClick={() => void chooseBoard(board.id)} type="button">{board.name}<small>{board.pinCount}</small></button>)}
            </div>
          </div>
        </section>

        <section>
          <div className="olv-section-heading"><div><p className="olv-eyebrow">Your inspiration feed</p><h2 className="olv-section-title">Pins worth <span className="olv-display-accent">doing.</span></h2></div><button className="olv-ghost hidden sm:inline-flex" onClick={() => onNavigate('/bucket-list')} type="button">Open Bucket List →</button></div>
          <div className="mt-4 max-w-xl"><input className="olv-input" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search these Pins…" /></div>

          {pinsLoading ? <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{Array.from({ length: 8 }).map((_, index) => <div key={index} className="olv-card h-80 animate-pulse" />)}</div> : visiblePins.length === 0 ? <div className="olv-card mt-5 p-8 text-center"><p className="text-3xl">🎀</p><h3 className="olv-serif mt-3 text-2xl">No Pins here yet.</h3><p className="mt-2 text-sm text-[var(--muted)]">Try another board or add inspiration on Pinterest first.</p></div> : <div className="olv-pinterest-masonry mt-5">
            {visiblePins.map((pin) => <article key={pin.id} className="olv-pinterest-pin olv-card olv-card-hover mb-4 break-inside-avoid overflow-hidden">
              {pin.imageUrl ? <a href={pin.pinterestUrl} target="_blank" rel="noreferrer"><img className="w-full object-cover" src={pin.imageUrl} alt={pin.altText || pinTitle(pin)} loading="lazy" /></a> : <div className="grid h-44 place-items-center bg-[var(--accent-soft)] text-4xl">📌</div>}
              <div className="p-4"><div className="flex items-start gap-2"><h3 className="flex-1 text-sm font-black leading-5 text-[var(--ink)]">{pinTitle(pin)}</h3><span className="mt-1 h-2 w-2 rounded-full bg-[#e60023]" /></div>{pin.description && pin.description !== pin.title && <p className="mt-2 line-clamp-3 text-xs leading-5 text-[var(--muted)]">{pin.description}</p>}
                <div className="mt-4 grid grid-cols-2 gap-2"><button className="olv-primary !px-3 !py-2 text-xs" disabled={savedPinIds.has(pin.id)} onClick={() => void saveToDreams(pin)} type="button">{savedPinIds.has(pin.id) ? 'Saved ♥' : 'Save to dreams'}</button><a className="olv-ghost inline-flex items-center justify-center !px-3 !py-2 text-xs" href={pin.pinterestUrl} rel="noreferrer" target="_blank">Pinterest ↗</a></div>
              </div>
            </article>)}
          </div>}
        </section>
      </>}

      {!status?.connected && <section className="grid gap-4 md:grid-cols-3">
        {[
          ['🍓', 'Date ideas', 'Cafés, picnics, food spots and tiny plans she saves.'],
          ['✈', 'Places', 'Trips, streets, hotels and cities you want to see together.'],
          ['🎀', 'Style & gifts', 'Outfits, room ideas, gifts, art and everything very ANVI.'],
        ].map(([icon, title, copy]) => <div className="olv-card p-5" key={title}><span className="text-2xl">{icon}</span><h3 className="mt-4 text-lg font-black text-[var(--ink)]">{title}</h3><p className="mt-2 text-sm leading-6 text-[var(--muted)]">{copy}</p></div>)}
      </section>}
    </div>
  </main>;
}
