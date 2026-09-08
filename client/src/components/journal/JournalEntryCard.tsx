import type { JournalEntry } from '../../lib/api';
import { formatRelationshipDate } from '../../lib/date';
import { SecureImage } from '../SecureMedia';

export function JournalEntryCard({ token, entry, onOpen, onEdit, onDelete, mine }: { token: string; entry: JournalEntry; onOpen: () => void; onEdit: () => void; onDelete: () => void; mine: boolean }) {
  const date = new Date(entry.date);
  const preview = entry.content.replace(/^##\s+/gm, '').replace(/^[-|>]\s+/gm, '').replace(/\*\*/g, '');
  return <article className="olv-journal-card olv-rise group overflow-hidden">
    <button className="block w-full text-left" onClick={onOpen} type="button">
      {entry.photos[0] ? <div className="olv-journal-card-photo"><SecureImage token={token} source={entry.photos[0].url} alt={entry.photos[0].caption ?? entry.title}/><span>{entry.photos.length > 1 ? `${entry.photos.length} frames` : 'one frame'}</span></div> : <div className="olv-journal-card-no-photo"><span>{String(date.getDate()).padStart(2, '0')}</span><small>{date.toLocaleDateString(undefined, { month: 'short', year: 'numeric' }).toUpperCase()}</small></div>}
      <div className="p-5 sm:p-6"><div className="flex items-start justify-between gap-3"><div><p className="text-[9px] font-black uppercase tracking-[.2em] text-[var(--accent)]">{formatRelationshipDate(entry.date)}</p><h2 className="olv-serif mt-2 text-2xl font-semibold leading-tight text-[var(--ink)]">{entry.title}</h2></div><span className="shrink-0 text-[10px] font-black uppercase tracking-[.1em] text-[var(--muted)]">{entry.visibility === 'private' ? '🔒 Mine' : '♡ Shared'}</span></div><p className="olv-serif mt-4 line-clamp-4 text-[.96rem] italic leading-7 text-[var(--muted)]">“{preview}”</p><div className="mt-5 flex items-center justify-between gap-3">{entry.mood ? <span className="rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[10px] font-black uppercase tracking-[.1em] text-[var(--accent)]">{entry.mood}</span> : <span className="text-[10px] font-bold text-[var(--muted)]">unlabelled feeling</span>}<span className="text-sm text-[var(--accent)] transition group-hover:translate-x-1">Read page →</span></div></div>
    </button>
    {mine && <div className="flex gap-3 border-t border-[var(--line)] px-5 py-3"><button className="text-xs font-bold text-[var(--muted)] hover:text-[var(--accent)]" onClick={onEdit} type="button">Edit</button><button className="text-xs font-bold text-[var(--muted)] hover:text-red-600" onClick={onDelete} type="button">Delete</button></div>}
  </article>;
}
