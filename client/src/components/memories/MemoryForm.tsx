import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  deleteMedia,
  isMediaReference,
  mediaIdFromReference,
  mediaReference,
  uploadMedia,
  type Memory,
  type MemoryInput,
} from '../../lib/api';

export type MemoryPrefill = Partial<Pick<MemoryInput, 'title' | 'date' | 'location' | 'story' | 'mood' | 'associatedSong'>>;

function blank(memory?: Memory, prefill?: MemoryPrefill): MemoryInput {
  return {
    title: memory?.title ?? prefill?.title ?? '',
    date: memory?.date.slice(0, 10) ?? prefill?.date ?? '',
    location: memory?.location ?? prefill?.location ?? '',
    story: memory?.story ?? prefill?.story ?? '',
    mood: memory?.mood ?? prefill?.mood ?? '',
    photos: memory?.photos ?? [],
    videoUrl: memory?.videoUrl ?? '',
    associatedSong: memory?.associatedSong ?? prefill?.associatedSong ?? '',
    isFeatured: memory?.isFeatured ?? false,
    visibility: memory?.visibility ?? 'shared',
  };
}

const moodIdeas = ['love', 'happy', 'romantic', 'adventure', 'peaceful', 'silly', 'grateful', 'excited'];

export function MemoryForm({ token, memory, prefill, onSave, onCancel }: { token: string; memory?: Memory; prefill?: MemoryPrefill; onSave: (input: MemoryInput) => Promise<void>; onCancel: () => void }) {
  const [draft, setDraft] = useState(() => blank(memory, prefill));
  const [photoUrls, setPhotoUrls] = useState(() => memory?.photos.filter((photo) => !isMediaReference(photo.url)).map((photo) => photo.url).join('\n') ?? '');
  const [keptMediaPhotos, setKeptMediaPhotos] = useState(() => memory?.photos.filter((photo) => isMediaReference(photo.url)).map((photo) => photo.url) ?? []);
  const [selectedPhotos, setSelectedPhotos] = useState<File[]>([]);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [keepPrivateVideo, setKeepPrivateVideo] = useState(Boolean(memory?.videoUrl && isMediaReference(memory.videoUrl)));
  const [videoUrl, setVideoUrl] = useState(() => memory?.videoUrl && !isMediaReference(memory.videoUrl) ? memory.videoUrl : '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const photoPicker = useRef<HTMLInputElement>(null);
  const videoPicker = useRef<HTMLInputElement>(null);

  const photoPreviews = useMemo(() => selectedPhotos.map((file) => ({ file, url: URL.createObjectURL(file) })), [selectedPhotos]);
  useEffect(() => () => photoPreviews.forEach((item) => URL.revokeObjectURL(item.url)), [photoPreviews]);

  function set<K extends keyof MemoryInput>(key: K, value: MemoryInput[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function addPhotos(files: FileList | null) {
    if (!files) return;
    const accepted = Array.from(files).filter((file) => file.type.startsWith('image/'));
    const room = Math.max(0, 12 - keptMediaPhotos.length - photoUrls.split('\n').filter((x) => x.trim()).length - selectedPhotos.length);
    setSelectedPhotos((current) => [...current, ...accepted.slice(0, room)]);
    if (accepted.length > room) setError('A memory can keep up to 12 photos.');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const urls = photoUrls.split('\n').map((url) => url.trim()).filter(Boolean);
    if (!draft.title.trim() || !draft.date || !draft.story.trim()) return setError('Title, date, and story are required.');
    if (draft.visibility === 'private' && draft.isFeatured) return setError('Private memories cannot be featured on the shared dashboard.');
    if (urls.length + keptMediaPhotos.length + selectedPhotos.length > 12) return setError('Add up to 12 photos total.');
    try {
      urls.forEach((url) => new URL(url));
      if (videoUrl.trim()) new URL(videoUrl.trim());
    } catch { return setError('Use valid web links, or choose media directly from your gallery.'); }

    setSaving(true);
    const uploadedIds: string[] = [];
    try {
      const uploadedPhotoRefs: string[] = [];
      for (let index = 0; index < selectedPhotos.length; index += 1) {
        setProgress(`Uploading photo ${index + 1} of ${selectedPhotos.length}…`);
        const asset = await uploadMedia(token, selectedPhotos[index], 'memory', draft.visibility);
        uploadedIds.push(asset.id);
        uploadedPhotoRefs.push(mediaReference(asset.id));
      }

      let nextVideo: string | null = videoUrl.trim() || null;
      if (videoFile) {
        setProgress('Uploading memory video…');
        const asset = await uploadMedia(token, videoFile, 'memory', draft.visibility);
        uploadedIds.push(asset.id);
        nextVideo = mediaReference(asset.id);
      } else if (keepPrivateVideo && memory?.videoUrl && isMediaReference(memory.videoUrl)) {
        nextVideo = memory.videoUrl;
      }

      setProgress('Saving your memory…');
      await onSave({
        ...draft,
        title: draft.title.trim(),
        story: draft.story.trim(),
        location: draft.location?.trim() || null,
        mood: draft.mood?.trim() || null,
        videoUrl: nextVideo,
        associatedSong: draft.associatedSong?.trim() || null,
        photos: [...keptMediaPhotos, ...uploadedPhotoRefs, ...urls].map((url) => ({ url, caption: null })),
      });
    } catch (caught) {
      await Promise.allSettled(uploadedIds.map((id) => deleteMedia(token, id)));
      setError(caught instanceof Error ? caught.message : 'Unable to save this memory.');
    } finally {
      setProgress(null);
      setSaving(false);
    }
  }

  return <section className="olv-card p-6 sm:p-8">
    <div className="flex items-center justify-between gap-4"><div><p className="text-[10px] font-black uppercase tracking-[.22em] text-[var(--accent)]">{memory ? 'Edit memory' : prefill ? 'Dream → memory' : 'New memory'}</p><h2 className="olv-serif mt-1 text-3xl font-semibold text-[var(--ink)]">{memory ? memory.title : prefill ? 'You did it. Keep it.' : 'Save a moment'}</h2><p className="mt-2 text-sm text-[var(--muted)]">Choose photos and video straight from your gallery. Private uploads stay authenticated.</p></div><button className="olv-ghost" onClick={onCancel} type="button">Cancel</button></div>
    <form className="mt-7 grid gap-5" onSubmit={submit}>
      <div className="grid gap-5 sm:grid-cols-2"><label className="olv-label">Title<input className="olv-input mt-2 normal-case tracking-normal" maxLength={120} onChange={(e) => set('title', e.target.value)} required value={draft.title} /></label><label className="olv-label">Date<input className="olv-input mt-2 normal-case tracking-normal" onChange={(e) => set('date', e.target.value)} required type="date" value={draft.date} /></label></div>
      <div className="grid gap-5 sm:grid-cols-2"><label className="olv-label">Location <span className="font-normal normal-case tracking-normal">optional</span><input className="olv-input mt-2 normal-case tracking-normal" maxLength={160} onChange={(e) => set('location', e.target.value)} value={draft.location ?? ''} /></label><label className="olv-label">Mood <span className="font-normal normal-case tracking-normal">optional</span><input className="olv-input mt-2 normal-case tracking-normal" list="memory-moods" maxLength={40} onChange={(e) => set('mood', e.target.value)} value={draft.mood ?? ''} /><datalist id="memory-moods">{moodIdeas.map((mood) => <option key={mood} value={mood}/>)}</datalist></label></div>
      <label className="olv-label">Story<textarea className="olv-input mt-2 min-h-40 normal-case tracking-normal" maxLength={5000} onChange={(e) => set('story', e.target.value)} required value={draft.story} placeholder="What happened, what did it feel like, what tiny detail should future-you remember?" /></label>

      <section className="olv-media-picker"><div><p className="olv-label">Photos</p><p className="mt-1 text-xs text-[var(--muted)]">Up to 12 · gallery upload or optional web links.</p></div><input ref={photoPicker} className="hidden" accept="image/*,.heic,.heif" multiple type="file" onChange={(e) => { addPhotos(e.target.files); e.currentTarget.value = ''; }}/><button className="olv-primary" type="button" onClick={() => photoPicker.current?.click()}>＋ Choose photos</button></section>
      {(keptMediaPhotos.length > 0 || photoPreviews.length > 0) && <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{keptMediaPhotos.map((ref, index) => <div className="olv-upload-chip" key={ref}><span>🔐</span><small>Saved photo {index + 1}</small><button type="button" onClick={() => setKeptMediaPhotos((current) => current.filter((item) => item !== ref))}>×</button></div>)}{photoPreviews.map(({ file, url }, index) => <div className="olv-upload-preview" key={`${file.name}-${file.lastModified}`}><img src={url} alt="Selected preview"/><button type="button" onClick={() => setSelectedPhotos((current) => current.filter((_, i) => i !== index))}>×</button></div>)}</div>}
      <label className="olv-label">Optional photo links <span className="font-normal normal-case tracking-normal">one per line</span><textarea className="olv-input mt-2 min-h-20 normal-case tracking-normal" onChange={(e) => setPhotoUrls(e.target.value)} placeholder="https://…" value={photoUrls} /></label>

      <section className="olv-media-picker"><div><p className="olv-label">Memory video</p><p className="mt-1 text-xs text-[var(--muted)]">MP4, MOV or WEBM · up to 80 MB.</p></div><input ref={videoPicker} className="hidden" accept="video/mp4,video/quicktime,video/webm" type="file" onChange={(e) => { const file = e.target.files?.[0] ?? null; setVideoFile(file); if (file) { setKeepPrivateVideo(false); setVideoUrl(''); } }}/><button className="olv-ghost" type="button" onClick={() => videoPicker.current?.click()}>🎬 Choose video</button></section>
      {(videoFile || keepPrivateVideo) && <div className="olv-upload-line"><span>🎬</span><div><strong>{videoFile?.name ?? 'Private memory video'}</strong><small>{videoFile ? `${Math.round(videoFile.size / 1024 / 1024)} MB selected` : 'Already stored privately'}</small></div><button type="button" onClick={() => { setVideoFile(null); setKeepPrivateVideo(false); }}>Remove</button></div>}
      <div className="grid gap-5 sm:grid-cols-2"><label className="olv-label">Or video link <span className="font-normal normal-case tracking-normal">optional</span><input className="olv-input mt-2 normal-case tracking-normal" onChange={(e) => { setVideoUrl(e.target.value); if (e.target.value) { setVideoFile(null); setKeepPrivateVideo(false); } }} type="url" value={videoUrl} /></label><label className="olv-label">Associated song <span className="font-normal normal-case tracking-normal">optional</span><input className="olv-input mt-2 normal-case tracking-normal" maxLength={200} onChange={(e) => set('associatedSong', e.target.value)} value={draft.associatedSong ?? ''} /></label></div>
      <div className="grid gap-4 sm:grid-cols-2"><label className="olv-label">Visibility<select className="olv-input mt-2 normal-case tracking-normal" value={draft.visibility} onChange={(e) => { const visibility = e.target.value as 'private' | 'shared'; set('visibility', visibility); if (visibility === 'private') set('isFeatured', false); }}><option value="shared">Shared with both of us</option><option value="private">🔒 Private to me</option></select></label><label className={`flex items-center gap-3 rounded-2xl border border-[var(--line)] px-4 py-3 text-sm font-semibold text-[var(--ink)] ${draft.visibility === 'private' ? 'bg-black/5 opacity-50' : 'bg-[var(--accent-soft)]'}`}><input checked={draft.isFeatured ?? false} disabled={draft.visibility === 'private'} onChange={(e) => set('isFeatured', e.target.checked)} type="checkbox" />Feature on dashboard</label></div>
      {progress && <p className="rounded-2xl bg-[var(--accent-soft)] p-3 text-sm font-semibold text-[var(--accent)]">{progress}</p>}
      {error && <p className="rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p>}
      <div className="flex flex-wrap gap-3"><button className="olv-primary" disabled={saving} type="submit">{saving ? 'Saving…' : memory ? 'Save changes' : 'Save this memory ♥'}</button><button className="olv-ghost" onClick={onCancel} type="button">Cancel</button></div>
    </form>
  </section>;
}
