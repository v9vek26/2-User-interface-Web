import type { Memory } from '../../lib/api';
import { formatRelationshipDate } from '../../lib/date';
import { SecureImage } from '../SecureMedia';

const moodEmoji: Record<string, string> = { happy: '☀️', love: '♡', excited: '✦', peaceful: '☁️', silly: '✿', grateful: '⋆', romantic: '♥', adventure: '↗' };

export function MemoryCard({ token, memory, mine, onOpen, onEdit, onDelete, index = 0 }: { token: string; memory: Memory; mine: boolean; onOpen: () => void; onEdit: () => void; onDelete: () => void; index?: number }) {
  const hasPhoto = Boolean(memory.photos[0]);
  const ratio = index % 5 === 1 ? 'aspect-[4/5]' : index % 5 === 3 ? 'aspect-[5/4]' : 'aspect-[4/3]';
  const reactionSummary = memory.reactions.slice(0, 3).map((reaction) => reaction.emoji).join(' ');
  return <article className="memory-card olv-rise group overflow-hidden rounded-[26px] border border-[var(--line)] bg-[var(--panel)] shadow-[0_18px_55px_rgba(102,55,72,.07)]" style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}>
    <button className="block w-full text-left" onClick={onOpen} type="button">
      <div className={`relative ${ratio} overflow-hidden bg-gradient-to-br from-rose-100 via-white to-orange-50`}>
        {hasPhoto ? <SecureImage token={token} source={memory.photos[0].url} alt={memory.photos[0].caption ?? memory.title} className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.035]" fallback={<div className="grid h-full place-items-center text-5xl text-[var(--accent)]">♡</div>} /> : <div className="grid h-full place-items-center text-5xl text-[var(--accent)]">♡</div>}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent opacity-70" />
        <div className="absolute left-3 top-3 flex flex-wrap gap-2">{memory.isFeatured && <span className="rounded-full bg-white/90 px-3 py-1 text-[10px] font-bold uppercase tracking-[.16em] text-[var(--accent)] shadow-sm">Featured</span>}{memory.visibility === 'private' && <span className="rounded-full bg-stone-950/65 px-3 py-1 text-[10px] font-bold uppercase tracking-[.12em] text-white">🔒 Private</span>}{memory.photos.length > 1 && <span className="rounded-full bg-black/45 px-3 py-1 text-[10px] font-bold text-white backdrop-blur-sm">{memory.photos.length} photos</span>}</div>
      </div>
      <div className="p-5 sm:p-6"><div className="flex items-start justify-between gap-4"><div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-[.18em] text-[var(--accent)]">{formatRelationshipDate(memory.date)}</p><h2 className="olv-serif mt-2 truncate text-[1.35rem] font-semibold text-[var(--ink)]">{memory.title}</h2></div><span className="mt-1 text-lg text-[var(--accent)]">{memory.mood ? moodEmoji[memory.mood.toLowerCase()] ?? '♡' : '♡'}</span></div><div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--muted)]">{memory.location && <span>⌖ {memory.location}</span>}{memory.associatedSong && <span>♫ {memory.associatedSong}</span>}</div><p className="mt-4 line-clamp-3 text-sm leading-6 text-[var(--muted)]">{memory.story}</p><div className="mt-4 flex items-center justify-between gap-3 text-xs"><span className="font-semibold capitalize text-[var(--accent)]">{memory.mood ?? (mine ? 'Saved by you' : 'Shared with you')}</span><span className="text-[var(--muted)]">{reactionSummary || '♡'}{memory.comments.length ? ` · ${memory.comments.length} comment${memory.comments.length === 1 ? '' : 's'}` : ''}</span></div></div>
    </button>
    {mine && <div className="flex items-center justify-between border-t border-[var(--line)] px-5 py-3 text-xs font-semibold text-[var(--muted)] sm:px-6"><button className="rounded-lg px-2 py-1 hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]" onClick={onEdit} type="button">Edit</button><button className="rounded-lg px-2 py-1 hover:bg-red-50 hover:text-red-600" onClick={onDelete} type="button">Delete</button></div>}
  </article>;
}
