import { useEffect, useMemo, useState } from 'react';
import { createJournal, deleteJournal, getJournal, updateJournal, type AuthenticatedUser, type JournalEntry, type JournalInput } from '../../lib/api';
import { JournalEntryCard } from './JournalEntryCard';
import { JournalEntryDetail } from './JournalEntryDetail';
import { JournalEntryForm } from './JournalEntryForm';

function dayKey(value: string): string { return new Date(value).toISOString().slice(0, 10); }
function calculateStreak(entries: JournalEntry[]): number {
  const days = new Set(entries.map((entry) => dayKey(entry.date)));
  if (!days.size) return 0;
  const cursor = new Date(); cursor.setHours(0, 0, 0, 0);
  const today = cursor.toISOString().slice(0, 10);
  if (!days.has(today)) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(cursor.toISOString().slice(0, 10))) { streak += 1; cursor.setDate(cursor.getDate() - 1); }
  return streak;
}

export function Journal({ user, token }: { user: AuthenticatedUser; token: string }) {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [view, setView] = useState<'cards' | 'calendar'>('cards');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<JournalEntry | null>(null);
  const [editing, setEditing] = useState<JournalEntry | 'new' | null>(null);

  async function load() { setLoading(true); setError(null); try { setEntries((await getJournal(token, filter, search)).entries); } catch (x) { setError(x instanceof Error ? x.message : 'Unable to load journal.'); } finally { setLoading(false); } }
  useEffect(() => { void load(); }, [token, filter]);
  async function save(input: JournalInput) { if (editing === 'new') await createJournal(token, input); else await updateJournal(token, editing!.id, input); setEditing(null); setSelected(null); await load(); }
  async function remove(entry: JournalEntry) { if (!window.confirm(`Delete “${entry.title}”? This cannot be undone.`)) return; try { await deleteJournal(token, entry.id); setSelected(null); await load(); } catch (x) { setError(x instanceof Error ? x.message : 'Unable to delete entry.'); } }

  const streak = useMemo(() => calculateStreak(entries), [entries]);
  const calendarGroups = useMemo(() => {
    const groups = new Map<string, JournalEntry[]>();
    for (const entry of [...entries].sort((a, b) => b.date.localeCompare(a.date))) {
      const date = new Date(entry.date);
      const label = date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
      groups.set(label, [...(groups.get(label) ?? []), entry]);
    }
    return [...groups.entries()];
  }, [entries]);

  if (editing) return <main className="min-h-screen px-5 py-6 sm:px-8"><div className="mx-auto max-w-4xl"><JournalEntryForm token={token} entry={editing === 'new' ? undefined : editing} onCancel={() => setEditing(null)} onSave={save} /></div></main>;

  return <main className="min-h-screen px-4 pb-28 pt-6 sm:px-8 sm:pb-12 sm:pt-10"><div className="mx-auto max-w-7xl">
    <div className="flex flex-col justify-between gap-4 sm:flex-row"><div><p className="text-[10px] font-bold uppercase tracking-[.24em] text-[var(--accent)]">The words in between</p><h1 className="olv-serif mt-2 text-4xl font-semibold text-[var(--ink)] sm:text-6xl">Love Journal</h1><p className="mt-3 max-w-2xl text-sm leading-7 text-[var(--muted)] sm:text-base">A diary, calendar and editorial notebook for the things you want to remember saying.</p></div><button className="olv-primary" onClick={() => setEditing('new')} type="button">Add Entry</button></div>
    <section className="mt-7 grid gap-3 sm:grid-cols-3"><div className="olv-card p-4"><p className="text-[10px] font-black uppercase tracking-[.16em] text-[var(--muted)]">Entries in view</p><p className="mt-1 text-2xl font-semibold">{entries.length}</p></div><div className="olv-card p-4"><p className="text-[10px] font-black uppercase tracking-[.16em] text-[var(--muted)]">Journal streak</p><p className="mt-1 text-2xl font-semibold">{streak} <span className="text-sm font-normal text-[var(--muted)]">day{streak === 1 ? '' : 's'} ✦</span></p></div><div className="olv-card p-4"><p className="text-[10px] font-black uppercase tracking-[.16em] text-[var(--muted)]">View</p><div className="mt-2 flex gap-2"><button className={`rounded-xl px-3 py-1.5 text-xs font-bold ${view === 'cards' ? 'bg-[var(--accent)] text-white' : 'bg-[var(--accent-soft)] text-[var(--accent)]'}`} onClick={() => setView('cards')}>Cards</button><button className={`rounded-xl px-3 py-1.5 text-xs font-bold ${view === 'calendar' ? 'bg-[var(--accent)] text-white' : 'bg-[var(--accent-soft)] text-[var(--accent)]'}`} onClick={() => setView('calendar')}>Calendar</button></div></div></section>
    <div className="mt-7 flex flex-wrap gap-2"><input className="olv-input max-w-xl" onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') void load(); }} placeholder="Search entries" value={search} /><button className="olv-ghost" onClick={() => void load()} type="button">Search</button>{['all', 'shared', 'private'].map((item) => <button className={`rounded-xl px-4 py-2 ${filter === item ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'bg-[var(--panel)] text-[var(--muted)]'}`} key={item} onClick={() => setFilter(item)} type="button">{item === 'all' ? 'All' : item === 'shared' ? 'Shared' : '🔒 My Private'}</button>)}</div>
    {error && <p className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{error}</p>}
    {loading ? <section className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{[1,2,3].map((item) => <div key={item} className="olv-card h-64 animate-pulse bg-white/40"/>)}</section> : entries.length === 0 ? <section className="olv-card mt-10 p-10 text-center"><h2 className="text-2xl font-semibold">Your story starts here.</h2><p className="mt-3 text-[var(--muted)]">Write down a moment you never want to forget.</p><button className="olv-primary mt-6" onClick={() => setEditing('new')} type="button">Write an entry</button></section> : view === 'cards' ? <section className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{entries.map((entry) => <JournalEntryCard token={token} entry={entry} key={entry.id} mine={entry.createdBy === user.id} onDelete={() => void remove(entry)} onEdit={() => setEditing(entry)} onOpen={() => setSelected(entry)} />)}</section> : <section className="mt-8 space-y-7">{calendarGroups.map(([month, monthEntries]) => <div key={month} className="olv-card p-5 sm:p-7"><h2 className="olv-serif text-2xl font-semibold">{month}</h2><div className="mt-5 space-y-2">{monthEntries.map((entry) => <button key={entry.id} onClick={() => setSelected(entry)} className="flex w-full items-center gap-4 rounded-2xl border border-[var(--line)] bg-white/45 p-4 text-left hover:bg-[var(--accent-soft)]"><div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[var(--accent-soft)] text-center"><strong className="text-lg text-[var(--accent)]">{new Date(entry.date).getDate()}</strong></div><div className="min-w-0"><div className="flex items-center gap-2"><p className="truncate font-bold">{entry.title}</p>{entry.visibility === 'private' && <span className="text-xs">🔒</span>}</div><p className="mt-1 truncate text-xs text-[var(--muted)]">{entry.mood || entry.content}</p></div></button>)}</div></div>)}</section>}
  </div>{selected && <JournalEntryDetail token={token} entry={selected} mine={selected.createdBy === user.id} onClose={() => setSelected(null)} onDelete={() => void remove(selected)} onEdit={() => { setEditing(selected); setSelected(null); }} />}</main>;
}
