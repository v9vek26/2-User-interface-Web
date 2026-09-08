import type { ReactNode } from 'react';
import type { JournalEntry } from '../../lib/api';
import { formatRelationshipDate } from '../../lib/date';
import { SecureAudio, SecureImage } from '../SecureMedia';

function inline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) => part.startsWith('**') && part.endsWith('**') ? <strong key={index}>{part.slice(2, -2)}</strong> : part);
}

function renderContent(content: string): ReactNode[] {
  return content.split('\n').map((line, index) => {
    if (line === '---') return <hr className="my-7 border-[var(--line)]" key={index}/>;
    if (line.startsWith('## ')) return <h3 className="olv-serif mb-2 mt-7 text-2xl font-semibold sm:text-3xl" key={index}>{inline(line.slice(3))}</h3>;
    if (line.startsWith('- ')) return <div className="my-1.5 flex gap-3" key={index}><span className="mt-0.5 text-[var(--accent)]">✦</span><p>{inline(line.slice(2))}</p></div>;
    if (line.startsWith('> ')) return <blockquote className="olv-journal-quote my-5" key={index}>{inline(line.slice(2))}</blockquote>;
    return <p className={line ? 'min-h-7' : 'h-4'} key={index}>{inline(line)}</p>;
  });
}

export function JournalEntryDetail({ token, entry, onClose, onEdit, onDelete, mine }: { token: string; entry: JournalEntry; onClose: () => void; onEdit: () => void; onDelete: () => void; mine: boolean }) {
  return <div className="olv-journal-reader fixed inset-0 z-50 overflow-y-auto p-3 sm:p-6" role="dialog" aria-modal="true" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="olv-journal-sheet mx-auto my-3 max-w-4xl overflow-hidden sm:my-8"><header className="flex items-start justify-between gap-4 border-b border-[var(--line)] px-5 py-5 sm:px-9"><div><p className="text-[9px] font-black uppercase tracking-[.24em] text-[var(--accent)]">{entry.visibility === 'private' ? '🔒 Private diary page' : 'ANVIVV shared journal'}</p><p className="mt-1 text-xs text-[var(--muted)]">{formatRelationshipDate(entry.date)}</p></div><button className="olv-journal-close" onClick={onClose} type="button">×</button></header>
      <div className="grid gap-0 lg:grid-cols-[1fr_240px]"><article className="olv-journal-paper px-5 py-8 sm:px-10 sm:py-11"><div className="olv-journal-page-number">{new Date(entry.date).toLocaleDateString(undefined, { day: '2-digit', month: 'short' }).toUpperCase()}</div><h1 className="olv-serif max-w-2xl text-4xl font-semibold leading-[.98] tracking-tight text-[var(--ink)] sm:text-6xl">{entry.title}</h1>{entry.mood && <p className="mt-5 inline-flex rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-black uppercase tracking-[.12em] text-[var(--accent)]">{entry.mood}</p>}<div className="olv-journal-prose mt-8 leading-8 text-[var(--ink)]">{renderContent(entry.content)}</div>
        {entry.photos.length > 0 && <div className={`olv-journal-photo-grid mt-9 ${entry.photos.length === 1 ? 'is-single' : ''}`}>{entry.photos.map((photo, index) => <figure key={`${photo.url}-${index}`}><SecureImage token={token} source={photo.url} alt={photo.caption ?? entry.title}/>{photo.caption && <figcaption>{photo.caption}</figcaption>}</figure>)}</div>}
        {entry.voiceNoteUrl && <div className="olv-journal-voice mt-8"><div><p>Voice note attached</p><span>Press play and hear this page the way it sounded then.</span></div><SecureAudio token={token} source={entry.voiceNoteUrl} controls/></div>}
      </article><aside className="olv-journal-margin p-6 sm:p-8 lg:border-l lg:border-[var(--line)]"><p className="text-[9px] font-black uppercase tracking-[.22em] text-[var(--accent)]">Margin notes</p><p className="olv-serif mt-6 text-3xl italic text-[var(--ink)]">Some days deserve more than a timestamp.</p><div className="mt-8 space-y-5 text-xs leading-6 text-[var(--muted)]"><p><b className="block text-[var(--ink)]">Date kept</b>{formatRelationshipDate(entry.date)}</p><p><b className="block text-[var(--ink)]">Visibility</b>{entry.visibility === 'private' ? 'Only visible to you' : 'Shared between both of you'}</p><p><b className="block text-[var(--ink)]">Media</b>{entry.photos.length} photo{entry.photos.length === 1 ? '' : 's'}{entry.voiceNoteUrl ? ' + voice note' : ''}</p></div><div className="olv-journal-signature mt-12">ANVIVV ♥<span>our little world</span></div></aside></div>
      {mine && <footer className="flex flex-wrap gap-3 border-t border-[var(--line)] px-5 py-4 sm:px-9"><button className="olv-primary" onClick={onEdit} type="button">Edit this page</button><button className="olv-ghost text-red-600" onClick={onDelete} type="button">Delete</button></footer>}
    </section></div>;
}
