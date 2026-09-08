import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  deleteMedia,
  isMediaReference,
  mediaReference,
  uploadMedia,
  type JournalEntry,
  type JournalInput,
} from '../../lib/api';

const moodIdeas = ['love', 'grateful', 'peaceful', 'missing you', 'happy', 'soft', 'excited', 'bittersweet'];

type WrapAction = { label: string; before: string; after?: string; linePrefix?: boolean };
const toolbar: WrapAction[] = [
  { label: 'Bold', before: '**', after: '**' },
  { label: 'Heading', before: '## ', linePrefix: true },
  { label: 'Bullet', before: '- ', linePrefix: true },
  { label: 'Quote', before: '> ', linePrefix: true },
  { label: 'Divider', before: '\n---\n' },
];

export function JournalEntryForm({ token, entry, onSave, onCancel }: { token: string; entry?: JournalEntry; onSave: (input: JournalInput) => Promise<void>; onCancel: () => void }) {
  const [title, setTitle] = useState(entry?.title ?? '');
  const [content, setContent] = useState(entry?.content ?? '');
  const [date, setDate] = useState(entry?.date.slice(0, 10) ?? new Date().toISOString().slice(0, 10));
  const [mood, setMood] = useState(entry?.mood ?? '');
  const [visibility, setVisibility] = useState<'private' | 'shared'>(entry?.visibility ?? 'shared');
  const [photoUrls, setPhotoUrls] = useState(entry?.photos.filter((p) => !isMediaReference(p.url)).map((p) => p.url).join('\n') ?? '');
  const [keptMediaPhotos, setKeptMediaPhotos] = useState(entry?.photos.filter((p) => isMediaReference(p.url)).map((p) => p.url) ?? []);
  const [selectedPhotos, setSelectedPhotos] = useState<File[]>([]);
  const [voiceUrl, setVoiceUrl] = useState(entry?.voiceNoteUrl && !isMediaReference(entry.voiceNoteUrl) ? entry.voiceNoteUrl : '');
  const [keepPrivateVoice, setKeepPrivateVoice] = useState(Boolean(entry?.voiceNoteUrl && isMediaReference(entry.voiceNoteUrl)));
  const [voiceFile, setVoiceFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);
  const photoPicker = useRef<HTMLInputElement>(null);
  const voicePicker = useRef<HTMLInputElement>(null);
  const previews = useMemo(() => selectedPhotos.map((file) => ({ file, url: URL.createObjectURL(file) })), [selectedPhotos]);
  useEffect(() => () => previews.forEach((item) => URL.revokeObjectURL(item.url)), [previews]);

  function apply(action: WrapAction) {
    const editor = editorRef.current;
    if (!editor) return;
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    const selected = content.slice(start, end);
    if (action.linePrefix) {
      const lineStart = content.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
      const lineEndIndex = content.indexOf('\n', end);
      const lineEnd = lineEndIndex === -1 ? content.length : lineEndIndex;
      const block = content.slice(lineStart, lineEnd).split('\n').map((line) => `${action.before}${line}`).join('\n');
      setContent(content.slice(0, lineStart) + block + content.slice(lineEnd));
      requestAnimationFrame(() => { editor.focus(); editor.setSelectionRange(lineStart, lineStart + block.length); });
      return;
    }
    const insert = `${action.before}${selected}${action.after ?? ''}`;
    setContent(content.slice(0, start) + insert + content.slice(end));
    requestAnimationFrame(() => { editor.focus(); const cursor = start + action.before.length + selected.length; editor.setSelectionRange(cursor, cursor); });
  }

  function addPhotos(files: FileList | null) {
    if (!files) return;
    const accepted = Array.from(files).filter((file) => file.type.startsWith('image/'));
    const linkedCount = photoUrls.split('\n').filter((x) => x.trim()).length;
    const room = Math.max(0, 12 - keptMediaPhotos.length - linkedCount - selectedPhotos.length);
    setSelectedPhotos((current) => [...current, ...accepted.slice(0, room)]);
    if (accepted.length > room) setError('A journal page can keep up to 12 photos.');
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const urls = photoUrls.split('\n').map((x) => x.trim()).filter(Boolean);
    if (!title.trim() || !content.trim() || !date) return setError('Title, date, and content are required.');
    if (urls.length + keptMediaPhotos.length + selectedPhotos.length > 12) return setError('Add up to 12 photos total.');
    try { urls.forEach((x) => new URL(x)); if (voiceUrl.trim()) new URL(voiceUrl.trim()); } catch { return setError('Use valid web links, or choose files directly from your device.'); }

    setSaving(true);
    setError(null);
    const uploadedIds: string[] = [];
    try {
      const uploadedPhotoRefs: string[] = [];
      for (let index = 0; index < selectedPhotos.length; index += 1) {
        setProgress(`Uploading journal photo ${index + 1} of ${selectedPhotos.length}…`);
        const asset = await uploadMedia(token, selectedPhotos[index], 'journal', visibility);
        uploadedIds.push(asset.id);
        uploadedPhotoRefs.push(mediaReference(asset.id));
      }

      let nextVoice: string | null = voiceUrl.trim() || null;
      if (voiceFile) {
        setProgress('Uploading your voice note…');
        const asset = await uploadMedia(token, voiceFile, 'journal', visibility);
        uploadedIds.push(asset.id);
        nextVoice = mediaReference(asset.id);
      } else if (keepPrivateVoice && entry?.voiceNoteUrl && isMediaReference(entry.voiceNoteUrl)) {
        nextVoice = entry.voiceNoteUrl;
      }

      setProgress('Saving this journal page…');
      await onSave({
        title: title.trim(),
        content: content.trim(),
        date,
        mood: mood.trim() || null,
        visibility,
        photos: [...keptMediaPhotos, ...uploadedPhotoRefs, ...urls].map((url) => ({ url, caption: null })),
        voiceNoteUrl: nextVoice,
      });
    } catch (cause) {
      await Promise.allSettled(uploadedIds.map((id) => deleteMedia(token, id)));
      setError(cause instanceof Error ? cause.message : 'Unable to save entry.');
    } finally {
      setProgress(null);
      setSaving(false);
    }
  }

  return <section className="olv-card mx-auto max-w-4xl p-6 sm:p-8"><div className="flex items-start justify-between gap-4"><div><p className="text-[10px] font-black uppercase tracking-[.22em] text-[var(--accent)]">{entry ? 'Edit page' : 'Fresh page'}</p><h1 className="olv-serif mt-1 text-3xl font-semibold">{entry ? 'Edit journal entry' : 'Write what you want to keep'}</h1><p className="mt-2 text-sm text-[var(--muted)]">Write naturally, add gallery photos, and attach a real voice note from your phone.</p></div><button className="olv-ghost" onClick={onCancel} type="button">Cancel</button></div>
    <form className="mt-7 grid gap-5" onSubmit={submit}>
      <label className="olv-label">Title<input className="olv-input mt-2 normal-case tracking-normal" maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="A title only you two would understand" value={title}/></label>
      <div className="grid gap-4 sm:grid-cols-2"><label className="olv-label">Date<input className="olv-input mt-2 normal-case tracking-normal" onChange={(e) => setDate(e.target.value)} type="date" value={date}/></label><label className="olv-label">Mood<input className="olv-input mt-2 normal-case tracking-normal" list="journal-moods" maxLength={40} onChange={(e) => setMood(e.target.value)} placeholder="optional" value={mood}/><datalist id="journal-moods">{moodIdeas.map((item) => <option key={item} value={item}/>)}</datalist></label></div>
      <div><span className="olv-label">Entry</span><div className="mt-2 flex flex-wrap gap-2 rounded-t-2xl border border-b-0 border-[var(--line)] bg-[var(--accent-soft)] p-2">{toolbar.map((action) => <button key={action.label} className="rounded-xl bg-white/70 px-3 py-2 text-xs font-bold text-[var(--ink)] hover:text-[var(--accent)]" onClick={() => apply(action)} type="button">{action.label}</button>)}</div><textarea ref={editorRef} className="olv-input min-h-72 rounded-t-none normal-case tracking-normal" maxLength={10000} onChange={(e) => setContent(e.target.value)} placeholder="Write what you want to remember…\n\nTip: **bold**, ## heading, - bullet, > quote" value={content}/><p className="mt-2 text-right text-[10px] text-[var(--muted)]">{content.length.toLocaleString()} / 10,000 characters</p></div>
      <label className="olv-label">Visibility<select className="olv-input mt-2 normal-case tracking-normal" onChange={(e) => setVisibility(e.target.value as 'private' | 'shared')} value={visibility}><option value="shared">Shared with both of us</option><option value="private">🔒 Private to me</option></select></label>

      <section className="olv-media-picker"><div><p className="olv-label">Journal photos</p><p className="mt-1 text-xs text-[var(--muted)]">Choose directly from your gallery · up to 12.</p></div><input ref={photoPicker} className="hidden" accept="image/*,.heic,.heif" multiple type="file" onChange={(e) => { addPhotos(e.target.files); e.currentTarget.value = ''; }}/><button className="olv-primary" type="button" onClick={() => photoPicker.current?.click()}>＋ Choose photos</button></section>
      {(keptMediaPhotos.length > 0 || previews.length > 0) && <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{keptMediaPhotos.map((ref, index) => <div className="olv-upload-chip" key={ref}><span>🔐</span><small>Saved photo {index + 1}</small><button type="button" onClick={() => setKeptMediaPhotos((current) => current.filter((item) => item !== ref))}>×</button></div>)}{previews.map(({ file, url }, index) => <div className="olv-upload-preview" key={`${file.name}-${file.lastModified}`}><img src={url} alt="Selected preview"/><button type="button" onClick={() => setSelectedPhotos((current) => current.filter((_, i) => i !== index))}>×</button></div>)}</div>}
      <label className="olv-label">Optional photo links <span className="font-normal normal-case tracking-normal">one per line</span><textarea className="olv-input mt-2 min-h-20 normal-case tracking-normal" onChange={(e) => setPhotoUrls(e.target.value)} placeholder="https://…" value={photoUrls}/></label>

      <section className="olv-media-picker"><div><p className="olv-label">Voice note</p><p className="mt-1 text-xs text-[var(--muted)]">MP3, M4A, WEBM or WAV · up to 25 MB.</p></div><input ref={voicePicker} className="hidden" accept="audio/mpeg,audio/mp4,audio/webm,audio/wav,.mp3,.m4a,.wav" type="file" onChange={(e) => { const file = e.target.files?.[0] ?? null; setVoiceFile(file); if (file) { setKeepPrivateVoice(false); setVoiceUrl(''); } }}/><button className="olv-ghost" type="button" onClick={() => voicePicker.current?.click()}>🎙 Choose voice note</button></section>
      {(voiceFile || keepPrivateVoice) && <div className="olv-upload-line"><span>🎙</span><div><strong>{voiceFile?.name ?? 'Private voice note'}</strong><small>{voiceFile ? `${Math.max(1, Math.round(voiceFile.size / 1024))} KB selected` : 'Already stored privately'}</small></div><button type="button" onClick={() => { setVoiceFile(null); setKeepPrivateVoice(false); }}>Remove</button></div>}
      <label className="olv-label">Or voice-note link <span className="font-normal normal-case tracking-normal">optional</span><input className="olv-input mt-2 normal-case tracking-normal" onChange={(e) => { setVoiceUrl(e.target.value); if (e.target.value) { setVoiceFile(null); setKeepPrivateVoice(false); } }} placeholder="https://…" value={voiceUrl}/></label>

      {progress && <p className="rounded-2xl bg-[var(--accent-soft)] p-3 text-sm font-semibold text-[var(--accent)]">{progress}</p>}
      {error && <p className="rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button className="olv-primary" disabled={saving} type="submit">{saving ? 'Saving…' : 'Save this page ♥'}</button>
    </form>
  </section>;
}
