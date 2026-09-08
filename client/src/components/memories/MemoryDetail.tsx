import { useEffect, useMemo, useState } from 'react';
import { isMediaReference, type AuthenticatedUser, type Memory } from '../../lib/api';
import { formatRelationshipDate } from '../../lib/date';
import { SecureImage, SecureVideo } from '../SecureMedia';

const reactionChoices = ['♥', '🥹', '😂', '✨', '🔥', '😭'];
const moodMark: Record<string, string> = { love: '♥', happy: '☀', romantic: '♡', adventure: '↗', peaceful: '☁', silly: '✿', grateful: '⋆', excited: '✦' };

export function MemoryDetail({ token, memory, user, partnerName, onClose, onEdit, onDelete, onReact, onComment, onDeleteComment }: { token: string; memory: Memory; user: AuthenticatedUser; partnerName: string; onClose: () => void; onEdit: () => void; onDelete: () => void; onReact: (emoji: string | null) => Promise<void>; onComment: (text: string) => Promise<void>; onDeleteComment: (commentId: string) => Promise<void> }) {
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);
  const mine = memory.createdBy === user.id;
  const myReaction = memory.reactions.find((reaction) => reaction.userId === user.id)?.emoji ?? null;
  const currentPhoto = memory.photos[photoIndex] ?? null;
  const photoLabel = useMemo(() => memory.photos.length > 1 ? `${photoIndex + 1} / ${memory.photos.length}` : null, [photoIndex, memory.photos.length]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowRight' && memory.photos.length > 1) setPhotoIndex((value) => (value + 1) % memory.photos.length);
      if (event.key === 'ArrowLeft' && memory.photos.length > 1) setPhotoIndex((value) => (value - 1 + memory.photos.length) % memory.photos.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [memory.photos.length, onClose]);

  async function submitComment() {
    const text = comment.trim();
    if (!text || busy) return;
    setBusy(true);
    try { await onComment(text); setComment(''); } finally { setBusy(false); }
  }

  return <div aria-modal="true" className="olv-memory-cinema fixed inset-0 z-50 overflow-y-auto p-2 sm:p-5" role="dialog" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="olv-memory-cinema-shell mx-auto my-2 max-w-6xl overflow-hidden sm:my-5">
      <header className="olv-memory-cinema-topbar flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="min-w-0"><p className="text-[9px] font-black uppercase tracking-[.24em] text-[var(--accent)]">{memory.visibility === 'private' ? '🔒 Private reel' : 'ANVIVV archive · scene'}</p><p className="mt-1 truncate text-xs text-[var(--muted)]">{formatRelationshipDate(memory.date)}{memory.location ? ` · ${memory.location}` : ''}</p></div>
        <div className="flex items-center gap-2">{photoLabel && <span className="hidden rounded-full border border-[var(--line)] px-3 py-1.5 text-[10px] font-bold text-[var(--muted)] sm:inline-flex">{photoLabel}</span>}<button className="olv-memory-cinema-close" onClick={onClose} type="button" aria-label="Close memory">×</button></div>
      </header>

      <div className="olv-memory-cinema-stage">
        {currentPhoto ? <>
          <SecureImage key={`backdrop-${photoIndex}-${currentPhoto.url}`} token={token} source={currentPhoto.url} className="olv-memory-cinema-backdrop" alt="" aria-hidden="true" />
          <div className="olv-memory-cinema-shade" />
          <SecureImage key={`photo-${photoIndex}-${currentPhoto.url}`} token={token} source={currentPhoto.url} className="olv-memory-cinema-photo" alt={currentPhoto.caption ?? memory.title} fallback={<div className="olv-memory-cinema-empty"><span>♡</span><p>Photo unavailable right now.</p></div>} />
          <div className="olv-memory-cinema-caption"><span>{currentPhoto.caption || 'A frame from us'}</span>{photoLabel && <b>{photoLabel}</b>}</div>
          {memory.photos.length > 1 && <><button className="olv-memory-arrow is-left" type="button" aria-label="Previous photo" onClick={() => setPhotoIndex((value) => (value - 1 + memory.photos.length) % memory.photos.length)}>‹</button><button className="olv-memory-arrow is-right" type="button" aria-label="Next photo" onClick={() => setPhotoIndex((value) => (value + 1) % memory.photos.length)}>›</button></>}
        </> : <div className="olv-memory-cinema-empty"><span>♡</span><p>No photo needed. Some moments live better in words.</p></div>}

        <div className="olv-memory-cinema-title"><div className="flex flex-wrap items-center gap-2"><span className="olv-memory-scene-tag">{memory.mood ? `${moodMark[memory.mood.toLowerCase()] ?? '✦'} ${memory.mood}` : '✦ memory'}</span>{memory.isFeatured && <span className="olv-memory-scene-tag">featured</span>}</div><h1>{memory.title}</h1><p>{formatRelationshipDate(memory.date)}{memory.location ? ` · ${memory.location}` : ''}</p></div>
      </div>

      {memory.photos.length > 1 && <div className="olv-memory-filmstrip" aria-label="Memory photos">{memory.photos.map((photo, index) => <button key={`${photo.url}-${index}`} className={photoIndex === index ? 'is-active' : ''} onClick={() => setPhotoIndex(index)} type="button"><SecureImage token={token} source={photo.url} alt={photo.caption ?? `Photo ${index + 1}`} /><span>{String(index + 1).padStart(2, '0')}</span></button>)}</div>}

      <div className="olv-memory-cinema-body grid gap-8 p-5 sm:p-8 lg:grid-cols-[minmax(0,1fr)_310px] lg:p-10">
        <article>
          <p className="olv-memory-chapter-label">The story</p>
          <div className="olv-memory-story mt-4 whitespace-pre-wrap">{memory.story}</div>

          {memory.associatedSong && <div className="olv-memory-soundtrack mt-8"><div className="olv-memory-vinyl">♫</div><div><p>Soundtrack of this moment</p><strong>{memory.associatedSong}</strong></div></div>}

          <section className="mt-10 border-t border-[var(--line)] pt-7"><div className="flex flex-wrap items-center justify-between gap-3"><p className="olv-memory-chapter-label">How this feels</p>{memory.reactions.length > 0 && <p className="text-xs text-[var(--muted)]">{memory.reactions.map((reaction) => reaction.emoji).join(' ')} · {memory.reactions.length}</p>}</div><div className="mt-4 flex flex-wrap gap-2">{reactionChoices.map((emoji) => <button key={emoji} type="button" aria-pressed={myReaction === emoji} onClick={() => void onReact(myReaction === emoji ? null : emoji)} className={`olv-memory-reaction ${myReaction === emoji ? 'is-active' : ''}`}>{emoji}</button>)}</div></section>

          <section className="mt-10 border-t border-[var(--line)] pt-7"><div className="flex items-center justify-between"><p className="olv-memory-chapter-label">Little notes on this memory</p><span className="text-xs text-[var(--muted)]">{memory.comments.length}</span></div><div className="mt-4 space-y-3">{memory.comments.length === 0 && <div className="olv-memory-empty-comment">No notes yet. Leave something your future selves will smile at.</div>}{memory.comments.map((entry) => <div key={entry.id} className="olv-memory-comment"><div className="flex items-center justify-between gap-3"><p>{entry.userId === user.id ? 'You' : partnerName}</p><div className="flex items-center gap-2"><span>{new Date(entry.createdAt).toLocaleString()}</span>{entry.userId === user.id && <button type="button" onClick={() => void onDeleteComment(entry.id)}>Delete</button>}</div></div><div className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[var(--ink)]">{entry.text}</div></div>)}</div><div className="mt-4 flex gap-2"><input className="olv-input" maxLength={600} placeholder="Write a tiny note…" value={comment} onChange={(event) => setComment(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); void submitComment(); } }}/><button className="olv-primary px-4" disabled={busy || !comment.trim()} onClick={() => void submitComment()} type="button">Send</button></div></section>
        </article>

        <aside className="space-y-4"><div className="olv-memory-detail-ticket"><p>Memory ticket</p><dl><div><dt>Date</dt><dd>{formatRelationshipDate(memory.date)}</dd></div><div><dt>Place</dt><dd>{memory.location || 'Somewhere only we remember'}</dd></div><div><dt>Mood</dt><dd className="capitalize">{memory.mood || 'Unlabelled'}</dd></div><div><dt>Visibility</dt><dd>{memory.visibility === 'private' ? '🔒 Only you' : '♡ Both of us'}</dd></div><div><dt>Saved by</dt><dd>{mine ? 'You' : partnerName}</dd></div></dl></div>
          {memory.videoUrl && (isMediaReference(memory.videoUrl)
            ? <div className="overflow-hidden rounded-[24px] border border-[var(--line)] bg-black"><SecureVideo token={token} source={memory.videoUrl} controls playsInline className="max-h-[420px] w-full bg-black object-contain"/><div className="bg-[var(--panel)] px-4 py-3 text-xs font-bold text-[var(--ink)]">▶ Private memory video</div></div>
            : <a className="olv-memory-video-card" href={memory.videoUrl} target="_blank" rel="noreferrer"><span>▶</span><div><p>There is more to this scene</p><strong>Watch the memory video</strong></div><b>↗</b></a>)}
          <div className="olv-memory-archive-note"><p>ANVIVV ♥</p><span>Stored in your private archive. Designed to feel different years from now.</span></div>
        </aside>
      </div>

      {mine && <footer className="flex flex-wrap gap-3 border-t border-[var(--line)] px-5 py-4 sm:px-10"><button className="olv-primary" onClick={onEdit} type="button">Edit this memory</button><button className="olv-ghost text-red-600" onClick={onDelete} type="button">Delete</button></footer>}
    </section>
  </div>;
}
