import { useEffect, useMemo, useState } from 'react';
import { addMemoryComment, createMemory, deleteMemory, deleteMemoryComment, getMemories, getSettings, reactToMemory, updateMemory, type AuthenticatedUser, type Memory, type MemoryInput } from '../../lib/api';
import { MemoryCard } from './MemoryCard';
import { MemoryDetail } from './MemoryDetail';
import { MemoryForm, type MemoryPrefill } from './MemoryForm';
import { SecureImage } from '../SecureMedia';

const moods = ['all', 'love', 'happy', 'romantic', 'adventure', 'peaceful', 'silly', 'grateful', 'excited'];

export function Memories({ user, token }: { user: AuthenticatedUser; token: string }) {
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [activeMood, setActiveMood] = useState('all');
  const [visibility, setVisibility] = useState<'all' | 'shared' | 'private'>('all');
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest');
  const [active, setActive] = useState<Memory | null>(null);
  const [editing, setEditing] = useState<Memory | null | 'new'>(null);
  const [prefill, setPrefill] = useState<MemoryPrefill | undefined>(undefined);
  const [showFilters, setShowFilters] = useState(false);
  const [view, setView] = useState<'scrapbook' | 'timeline'>('scrapbook');
  const [partnerName, setPartnerName] = useState('Your partner');

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const result = await getMemories(token, { search, mood: activeMood === 'all' ? '' : activeMood, visibility: visibility === 'all' ? undefined : visibility, sort });
      setMemories(result.memories);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to load memories.');
    } finally { setLoading(false); }
  }

  useEffect(() => { void load(); }, [token, activeMood, visibility, sort]);
  useEffect(() => { void getSettings(token).then((settings) => { if (settings.partner) setPartnerName(settings.partner.nickname || settings.partner.name); }).catch(() => undefined); }, [token]);
  useEffect(() => { const raw = sessionStorage.getItem('anvivv_memory_draft'); if (!raw) return; try { const draft = JSON.parse(raw) as MemoryPrefill; setPrefill(draft); setEditing('new'); } catch { /* ignore invalid draft */ } finally { sessionStorage.removeItem('anvivv_memory_draft'); } }, []);

  async function save(input: MemoryInput) {
    const saved = editing === 'new' ? await createMemory(token, input) : await updateMemory(token, editing!.id, input);
    setEditing(null); setPrefill(undefined); setActive(null); await load(); if (saved.isFeatured) setActive(saved);
  }
  async function remove(memory: Memory) {
    if (memory.createdBy !== user.id) return;
    if (!window.confirm(`Delete “${memory.title}”? This cannot be undone.`)) return;
    try { await deleteMemory(token, memory.id); setActive(null); setEditing(null); await load(); } catch (caught) { setError(caught instanceof Error ? caught.message : 'Unable to delete this memory.'); }
  }
  function replaceMemory(updated: Memory) {
    setMemories((current) => current.map((item) => item.id === updated.id ? updated : item));
    setActive((current) => current?.id === updated.id ? updated : current);
  }
  async function react(memory: Memory, emoji: string | null) { try { replaceMemory(await reactToMemory(token, memory.id, emoji)); } catch (caught) { setError(caught instanceof Error ? caught.message : 'Unable to react.'); } }
  async function comment(memory: Memory, text: string) { try { replaceMemory(await addMemoryComment(token, memory.id, text)); } catch (caught) { setError(caught instanceof Error ? caught.message : 'Unable to add comment.'); } }
  async function removeComment(memory: Memory, commentId: string) { try { replaceMemory(await deleteMemoryComment(token, memory.id, commentId)); } catch (caught) { setError(caught instanceof Error ? caught.message : 'Unable to delete comment.'); } }

  const photoCount = useMemo(() => memories.reduce((sum, item) => sum + item.photos.length, 0), [memories]);
  if (editing) return <main className="min-h-screen px-5 py-6 sm:px-8"><div className="mx-auto max-w-4xl"><MemoryForm token={token} memory={editing === 'new' ? undefined : editing} prefill={editing === 'new' ? prefill : undefined} onCancel={() => { setEditing(null); setPrefill(undefined); }} onSave={save} /></div></main>;

  return <main className="min-h-screen px-4 pb-28 pt-6 sm:px-8 sm:pb-12 sm:pt-10"><div className="mx-auto max-w-7xl">
    <header className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end"><div><div className="flex items-center gap-3"><span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">✦</span><p className="text-[10px] font-bold uppercase tracking-[.22em] text-[var(--accent)]">Our archive</p></div><h1 className="olv-serif mt-3 text-4xl font-semibold tracking-tight text-[var(--ink)] sm:text-6xl">Our Memories</h1><p className="mt-3 max-w-2xl text-sm leading-7 text-[var(--muted)] sm:text-base">Shared stories, private keepsakes, songs, reactions and the tiny details you never want to lose.</p></div><button className="rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-bold text-white shadow-[0_12px_30px_rgba(201,81,118,.22)] transition hover:-translate-y-0.5 hover:opacity-95" onClick={() => { setPrefill(undefined); setEditing('new'); }} type="button">＋ Save a memory</button></header>
    <section className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4"><p className="text-[10px] font-bold uppercase tracking-[.17em] text-[var(--muted)]">Moments found</p><p className="mt-1 text-2xl font-semibold text-[var(--ink)]">{memories.length}</p></div><div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4"><p className="text-[10px] font-bold uppercase tracking-[.17em] text-[var(--muted)]">Photos in view</p><p className="mt-1 text-2xl font-semibold text-[var(--ink)]">{photoCount}</p></div><div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4"><p className="text-[10px] font-bold uppercase tracking-[.17em] text-[var(--muted)]">Privacy</p><p className="mt-1 text-2xl font-semibold capitalize text-[var(--ink)]">{visibility === 'all' ? 'All visible' : visibility}</p></div><div className="rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4"><p className="text-[10px] font-bold uppercase tracking-[.17em] text-[var(--muted)]">Archive view</p><div className="mt-2 flex gap-2"><button className={`rounded-xl px-3 py-1.5 text-xs font-bold ${view === 'scrapbook' ? 'bg-[var(--accent)] text-white' : 'bg-[var(--accent-soft)] text-[var(--accent)]'}`} onClick={() => setView('scrapbook')} type="button">Scrapbook</button><button className={`rounded-xl px-3 py-1.5 text-xs font-bold ${view === 'timeline' ? 'bg-[var(--accent)] text-white' : 'bg-[var(--accent-soft)] text-[var(--accent)]'}`} onClick={() => setView('timeline')} type="button">Timeline</button></div></div></section>
    <section className="mt-7 rounded-[26px] border border-[var(--line)] bg-[var(--panel)] p-3 shadow-[0_15px_45px_rgba(102,55,72,.05)]"><form className="flex flex-col gap-2 sm:flex-row" onSubmit={(event) => { event.preventDefault(); void load(); }}><div className="flex min-w-0 flex-1 items-center rounded-2xl bg-white/65 px-4"><span className="mr-3 text-[var(--muted)]">⌕</span><input aria-label="Search memories" className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none" onChange={(e) => setSearch(e.target.value)} placeholder="Search title, story, place or song…" value={search} /></div><button className="rounded-2xl bg-[var(--ink)] px-5 py-3 text-sm font-bold text-white" type="submit">Search</button><button aria-expanded={showFilters} className="rounded-2xl border border-[var(--line)] px-4 py-3 text-sm font-bold text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]" onClick={() => setShowFilters((value) => !value)} type="button">Filters {showFilters ? '↑' : '↓'}</button></form>
      {showFilters && <div className="mt-3 space-y-4 border-t border-[var(--line)] px-2 pb-2 pt-4"><div className="flex flex-wrap gap-2">{(['all', 'shared', 'private'] as const).map((item) => <button key={item} className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${visibility === item ? 'bg-[var(--ink)] text-white' : 'bg-white/65 text-[var(--muted)]'}`} onClick={() => setVisibility(item)} type="button">{item === 'private' ? '🔒 My private' : item}</button>)}</div><div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><div className="flex flex-wrap gap-2">{moods.map((mood) => <button key={mood} className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${activeMood === mood ? 'bg-[var(--accent)] text-white' : 'bg-white/65 text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]'}`} onClick={() => setActiveMood(mood)} type="button">{mood}</button>)}</div><select aria-label="Sort memories" className="rounded-xl border border-[var(--line)] bg-white/70 px-3 py-2 text-sm font-semibold text-[var(--muted)]" onChange={(e) => setSort(e.target.value as 'newest' | 'oldest')} value={sort}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></div></div>}
    </section>
    {error && <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</div>}
    {loading ? <section className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{[1,2,3,4,5,6].map((item) => <div className="animate-pulse overflow-hidden rounded-[26px] border border-[var(--line)] bg-white/50" key={item}><div className="aspect-[4/3] bg-black/5"/><div className="space-y-3 p-6"><div className="h-3 w-1/3 rounded bg-black/5"/><div className="h-6 w-2/3 rounded bg-black/5"/><div className="h-12 rounded bg-black/5"/></div></div>)}</section> : memories.length === 0 ? <section className="mt-8 overflow-hidden rounded-[30px] border border-[var(--line)] bg-[var(--panel)] p-10 text-center sm:p-16"><div className="mx-auto grid h-20 w-20 place-items-center rounded-[24px] bg-[var(--accent-soft)] text-4xl text-[var(--accent)]">♡</div><h2 className="olv-serif mt-6 text-3xl font-semibold text-[var(--ink)]">This page is waiting for your stories.</h2><p className="mx-auto mt-3 max-w-md text-sm leading-7 text-[var(--muted)]">Save your first little moment and this becomes your shared visual diary.</p><button className="mt-7 rounded-2xl bg-[var(--accent)] px-5 py-3 text-sm font-bold text-white" onClick={() => { setPrefill(undefined); setEditing('new'); }} type="button">Save your first memory</button></section> : view === 'scrapbook' ? <section className="mt-8 columns-1 gap-5 sm:columns-2 xl:columns-3">{memories.map((memory, index) => <div className="mb-5 break-inside-avoid" key={memory.id}><MemoryCard token={token} index={index} memory={memory} mine={memory.createdBy === user.id} onDelete={() => void remove(memory)} onEdit={() => setEditing(memory)} onOpen={() => setActive(memory)} /></div>)}</section> : <section className="olv-memory-timeline mt-9">{memories.map((memory, index) => <article className="olv-memory-timeline-row" key={memory.id}><div className="olv-memory-timeline-dot">{String(index + 1).padStart(2, '0')}</div><button className="olv-memory-timeline-card" onClick={() => setActive(memory)} type="button">{memory.photos[0] ? <SecureImage token={token} source={memory.photos[0].url} alt={memory.photos[0].caption ?? memory.title} fallback={<div className="olv-memory-timeline-placeholder">♡</div>}/> : <div className="olv-memory-timeline-placeholder">♡</div>}<div><p>{new Date(memory.date).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}{memory.location ? ` · ${memory.location}` : ''}</p><h2>{memory.title}</h2><span>{memory.story}</span><div className="mt-3 flex flex-wrap gap-2">{memory.mood && <b>{memory.mood}</b>}{memory.associatedSong && <b>♫ {memory.associatedSong}</b>}{memory.visibility === 'private' && <b>🔒 private</b>}</div></div></button></article>)}</section>}
  </div>{active && <MemoryDetail token={token} memory={active} onClose={() => setActive(null)} onDelete={() => void remove(active)} onEdit={() => { if (active.createdBy === user.id) { setActive(null); setEditing(active); } }} onReact={(emoji) => react(active, emoji)} onComment={(text) => comment(active, text)} onDeleteComment={(commentId) => removeComment(active, commentId)} partnerName={partnerName} user={user} />}</main>;
}
