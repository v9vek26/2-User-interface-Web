import { useEffect, useMemo, useRef, useState } from 'react';
import {
  createFeature,
  deleteFeature,
  deleteMedia,
  getChatMedia,
  getChatPresence,
  getMediaBlob,
  getSettings,
  markChatRead,
  reactToChatMessage,
  updateChatPresence,
  updateFeature,
  uploadChatMedia,
  verifyChatLock,
  type AuthenticatedUser,
  type ChatMedia,
  type FeatureItem,
} from '../../lib/api';
import { createChatSync } from '../../lib/chat-sync';
import { pollWhileVisible } from '../../lib/poll';
import { CHAT_LOCKED_EVENT, clearChatUnlock, readChatUnlock } from '../../lib/chat-unlock';
import { Avatar } from '../Avatar';

type LockState = 'checking' | 'locked' | 'unlocked';
type AttachmentType = 'photo' | 'video' | 'gif' | 'voice' | 'link';
type Effect = 'none' | 'love' | 'sparkle' | 'celebrate';
type MediaFilter = 'all' | 'image' | 'video' | 'audio';
type SelectedFile = { file: File; previewUrl: string; kind: 'image' | 'video' | 'audio' };

const reactionChoices = ['♥', '🥹', '😂', '✨', '🔥', '😭'];
const MAX_FILES_PER_MESSAGE = 6;
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_VIDEO_BYTES = 80 * 1024 * 1024;
const MAX_AUDIO_BYTES = 25 * 1024 * 1024;

function timeLabel(value: string): string {
  return new Date(value).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

function dayLabel(value: string): string {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric' });
}

function presenceLabel(online: boolean, typing: boolean, lastSeenAt: string | null): string {
  if (typing) return 'typing…';
  if (online) return 'online now';
  if (!lastSeenAt) return 'private line';
  const elapsed = Math.max(0, Date.now() - new Date(lastSeenAt).getTime());
  if (elapsed < 60_000) return 'active just now';
  if (elapsed < 3_600_000) return `last seen ${Math.floor(elapsed / 60_000)}m ago`;
  if (elapsed < 86_400_000) return `last seen ${Math.floor(elapsed / 3_600_000)}h ago`;
  return `last seen ${new Date(lastSeenAt).toLocaleDateString()}`;
}

function safeExternalUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(bytes > 10 * 1024 * 1024 ? 0 : 1)} MB`;
}

function normalizeMessageMedia(value: unknown): ChatMedia[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== 'object') return [];
    const item = entry as Partial<ChatMedia>;
    if (typeof item.id !== 'string' || (item.kind !== 'image' && item.kind !== 'video' && item.kind !== 'audio')) return [];
    return [{
      id: item.id,
      scope: item.scope ?? 'chat',
      visibility: item.visibility ?? 'shared',
      kind: item.kind,
      originalName: typeof item.originalName === 'string' ? item.originalName : 'Shared media',
      mimeType: typeof item.mimeType === 'string' ? item.mimeType : '',
      size: typeof item.size === 'number' ? item.size : 0,
      createdBy: typeof item.createdBy === 'string' ? item.createdBy : '',
      createdAt: typeof item.createdAt === 'string' ? item.createdAt : '',
    }];
  });
}

function SecureMedia({ token, media, compact = false, onOpen }: { token: string; media: ChatMedia; compact?: boolean; onOpen?: () => void }) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [visible, setVisible] = useState(false);
  const holder = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = holder.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: '320px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, [media.id]);

  useEffect(() => {
    if (!visible || (compact && media.kind === 'video')) return;
    let active = true;
    let objectUrl: string | null = null;
    setFailed(false);
    setSrc(null);
    void getMediaBlob(token, media.id)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      })
      .catch(() => { if (active) setFailed(true); });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [token, media.id, media.kind, compact, visible]);

  if (compact && media.kind === 'video') return <div ref={holder} className="relative grid aspect-square min-h-24 place-items-center overflow-hidden rounded-2xl bg-gradient-to-br from-stone-900 to-black text-white"><button type="button" className="grid h-12 w-12 place-items-center rounded-full bg-white/15 text-xl backdrop-blur" onClick={onOpen}>▶</button><div className="absolute inset-x-2 bottom-2 truncate text-center text-[9px] font-bold text-white/70">{media.originalName}</div></div>;
  if (failed) return <div ref={holder} className={`grid place-items-center rounded-2xl bg-black/5 text-xs text-[var(--muted)] ${compact ? 'aspect-square' : 'min-h-28'}`}>Media unavailable</div>;
  if (!visible || !src) return <div ref={holder} className={`animate-pulse rounded-2xl bg-[var(--accent-soft)] ${compact ? 'aspect-square' : 'min-h-28'}`} />;

  if (media.kind === 'image') {
    return <div ref={holder}><button className={`block w-full overflow-hidden rounded-2xl text-left ${compact ? 'aspect-square' : ''}`} type="button" onClick={onOpen}>
      <img loading="lazy" className={`${compact ? 'h-full w-full object-cover' : 'max-h-[420px] w-full object-cover'}`} src={src} alt={media.originalName}/>
    </button></div>;
  }
  if (media.kind === 'video') {
    return <div ref={holder} className={`overflow-hidden rounded-2xl bg-black ${compact ? 'aspect-square' : ''}`}>
      <video className={`${compact ? 'h-full w-full object-cover' : 'max-h-[70vh] w-full'}`} controls={!compact} muted={compact} preload="metadata" src={src} onClick={compact ? onOpen : undefined}/>
    </div>;
  }
  return <div ref={holder}><audio className="w-full" controls src={src}/></div>;
}
function MediaViewer({ token, media, onClose }: { token: string; media: ChatMedia; onClose: () => void }) {
  return <div className="fixed inset-0 z-[90] grid place-items-center bg-black/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" onClick={onClose}>
    <div className="w-full max-w-4xl" onClick={(event) => event.stopPropagation()}>
      <div className="mb-3 flex items-center justify-between text-white"><div><p className="text-sm font-bold">{media.originalName}</p><p className="text-xs opacity-60">{formatBytes(media.size)}</p></div><button className="grid h-10 w-10 place-items-center rounded-full bg-white/10 text-xl" onClick={onClose} type="button">×</button></div>
      <SecureMedia token={token} media={media}/>
    </div>
  </div>;
}

function groupMessages(messages: FeatureItem[]): Array<{ day: string; items: FeatureItem[] }> {
  const groups: Array<{ day: string; items: FeatureItem[] }> = [];
  for (const message of messages) {
    const label = dayLabel(message.createdAt);
    const last = groups[groups.length - 1];
    if (last?.day === label) last.items.push(message);
    else groups.push({ day: label, items: [message] });
  }
  return groups;
}

export function ChatPage({ user, token, onNavigate }: { user: AuthenticatedUser; token: string; onNavigate: (p: string) => void }) {
  const [messages, setMessages] = useState<FeatureItem[]>([]);
  const [text, setText] = useState('');
  const [lockState, setLockState] = useState<LockState>('checking');
  const [chatLockEnabled, setChatLockEnabled] = useState(false);
  const [partnerName, setPartnerName] = useState('Your person');
  const [partnerPhoto, setPartnerPhoto] = useState<string | null>(null);
  const [partnerId, setPartnerId] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<FeatureItem | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [reactionPickerId, setReactionPickerId] = useState<string | null>(null);
  const [showExtras, setShowExtras] = useState(false);
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [attachmentType, setAttachmentType] = useState<AttachmentType>('link');
  const [effect, setEffect] = useState<Effect>('none');
  const [selectedFiles, setSelectedFiles] = useState<SelectedFile[]>([]);
  const [uploadStatus, setUploadStatus] = useState('');
  const [mediaOpen, setMediaOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [mediaLibrary, setMediaLibrary] = useState<ChatMedia[]>([]);
  const [mediaFilter, setMediaFilter] = useState<MediaFilter>('all');
  const [mediaLoading, setMediaLoading] = useState(false);
  const [partnerPresence, setPartnerPresence] = useState<{ online: boolean; typing: boolean; lastSeenAt: string | null }>({ online: false, typing: false, lastSeenAt: null });
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [viewer, setViewer] = useState<ChatMedia | null>(null);
  const [unlock, setUnlock] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const chatSync = useMemo(() => createChatSync(token), [token]);
  const bottom = useRef<HTMLDivElement>(null);
  const selectedFilesRef = useRef<SelectedFile[]>([]);
  const galleryInput = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const audioInput = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordingChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<number | null>(null);
  const filteredMessages = useMemo(() => {
    const query = searchText.trim().toLocaleLowerCase();
    if (!query) return messages;
    return messages.filter((item) => {
      const payload = item.payload ?? {};
      const mediaNames = normalizeMessageMedia(payload.media).map((media) => media.originalName).join(' ');
      const reply = payload.replyTo && typeof payload.replyTo === 'object' ? payload.replyTo as { senderName?: string; message?: string } : null;
      const haystack = [payload.message, payload.senderName, payload.attachmentUrl, mediaNames, reply?.senderName, reply?.message]
        .filter((value) => typeof value === 'string')
        .join(' ')
        .toLocaleLowerCase();
      return haystack.includes(query);
    });
  }, [messages, searchText]);
  const groupedMessages = useMemo(() => groupMessages(filteredMessages), [filteredMessages]);

  useEffect(() => {
    let active = true;
    void getSettings(token).then((settings) => {
      if (!active) return;
      const enabled = settings.security.chatLockEnabled;
      setChatLockEnabled(enabled);
      if (settings.partner) {
        setPartnerName(settings.partner.nickname || settings.partner.name);
        setPartnerPhoto(settings.partner.profilePhoto);
        setPartnerId(settings.partner.id);
      }
      setLockState(enabled && !readChatUnlock() ? 'locked' : 'unlocked');
    }).catch((cause) => {
      if (!active) return;
      setError(cause instanceof Error ? cause.message : 'Unable to check Chat Lock.');
      setLockState('locked');
    });
    return () => { active = false; };
  }, [token]);

  useEffect(() => {
    const relock = () => {
      setChatLockEnabled(true);
      setMessages([]);
      setMediaLibrary([]);
      setViewer(null);
      setLockState('locked');
    };
    window.addEventListener(CHAT_LOCKED_EVENT, relock);
    return () => window.removeEventListener(CHAT_LOCKED_EVENT, relock);
  }, []);

  useEffect(() => { selectedFilesRef.current = selectedFiles; }, [selectedFiles]);
  useEffect(() => () => {
    selectedFilesRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    if (recordingTimerRef.current) window.clearInterval(recordingTimerRef.current);
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  }, []);

  async function load(): Promise<void> {
    try {
      const loaded = await chatSync.pull();
      setError('');
      if (!loaded) return;
      const hasUnreadPartnerMessages = loaded.some((item) => item.payload?.sender !== user.id && !(Array.isArray(item.payload?.readBy) && item.payload.readBy.includes(user.id)));
      if (hasUnreadPartnerMessages) {
        await markChatRead(token);
        setMessages(loaded.map((item) => item.payload?.sender !== user.id ? {
          ...item,
          payload: { ...item.payload, readBy: [...new Set([...(Array.isArray(item.payload?.readBy) ? item.payload.readBy : []), user.id])] },
        } : item));
      } else setMessages(loaded);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load chat.');
    }
  }

  async function loadMediaLibrary(): Promise<void> {
    setMediaLoading(true);
    try {
      const result = await getChatMedia(token, mediaFilter === 'all' ? undefined : mediaFilter, 36);
      setMediaLibrary(result.items);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load shared media.');
    } finally {
      setMediaLoading(false);
    }
  }

  useEffect(() => {
    if (lockState !== 'unlocked') return;
    // Start from a full copy each time the chat is opened or unlocked.
    chatSync.reset();
    return pollWhileVisible(() => void load(), 4_000);
  }, [token, lockState]);

  useEffect(() => {
    if (lockState !== 'unlocked') return;
    let active = true;
    const refresh = async () => {
      try {
        const presence = await getChatPresence(token);
        if (active) setPartnerPresence({ online: presence.online, typing: presence.typing, lastSeenAt: presence.lastSeenAt });
      } catch { /* chat messages surface connection errors separately */ }
    };
    const stop = pollWhileVisible(() => void refresh(), 3_000);
    return () => {
      active = false;
      stop();
      void updateChatPresence(token, false).catch(() => undefined);
    };
  }, [token, lockState]);

  useEffect(() => {
    if (lockState !== 'unlocked' || editingId) return;
    const typing = text.trim().length > 0;
    const timer = window.setTimeout(() => void updateChatPresence(token, typing).catch(() => undefined), 250);
    return () => window.clearTimeout(timer);
  }, [token, lockState, text, editingId]);

  useEffect(() => {
    if (mediaOpen && lockState === 'unlocked') void loadMediaLibrary();
  }, [mediaOpen, mediaFilter, lockState]);

  useEffect(() => {
    if (lockState === 'unlocked') bottom.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, lockState]);

  function clearSelectedFiles(): void {
    selectedFiles.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    setSelectedFiles([]);
  }

  function clearComposer(): void {
    setText('');
    setReplyingTo(null);
    setEditingId(null);
    setAttachmentUrl('');
    setEffect('none');
    setShowExtras(false);
    setUploadStatus('');
    clearSelectedFiles();
  }

  function addFiles(files: FileList | File[] | null): void {
    if (!files || files.length === 0) return;
    const next: SelectedFile[] = [];
    const existingCount = selectedFiles.length;
    for (const file of Array.from(files)) {
      if (existingCount + next.length >= MAX_FILES_PER_MESSAGE) break;
      const kind = file.type.startsWith('image/') ? 'image' : file.type.startsWith('video/') ? 'video' : file.type.startsWith('audio/') ? 'audio' : null;
      if (!kind) continue;
      if (kind === 'image' && file.size > MAX_IMAGE_BYTES) { setError(`${file.name} is too large. Images can be up to 15 MB.`); continue; }
      if (kind === 'video' && file.size > MAX_VIDEO_BYTES) { setError(`${file.name} is too large. Videos can be up to 80 MB.`); continue; }
      if (kind === 'audio' && file.size > MAX_AUDIO_BYTES) { setError(`${file.name} is too large. Audio can be up to 25 MB.`); continue; }
      next.push({ file, kind, previewUrl: URL.createObjectURL(file) });
    }
    if (next.length) {
      setSelectedFiles((current) => [...current, ...next]);
      setError('');
      setShowExtras(true);
      setMediaOpen(false);
    }
  }

  async function startRecording(): Promise<void> {
    if (recording || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      if (!navigator.mediaDevices?.getUserMedia) setError('Voice recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferred = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : MediaRecorder.isTypeSupported('audio/ogg;codecs=opus') ? 'audio/ogg;codecs=opus' : '';
      const recorder = preferred ? new MediaRecorder(stream, { mimeType: preferred }) : new MediaRecorder(stream);
      recordingChunksRef.current = [];
      recorder.ondataavailable = (event) => { if (event.data.size) recordingChunksRef.current.push(event.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const mimeType = (recorder.mimeType || preferred || 'audio/webm').split(';')[0] || 'audio/webm';
        const extension = mimeType === 'audio/ogg' ? 'ogg' : mimeType === 'audio/mp4' ? 'm4a' : 'webm';
        const blob = new Blob(recordingChunksRef.current, { type: mimeType });
        if (blob.size) addFiles([new File([blob], `voice-${Date.now()}.${extension}`, { type: mimeType })]);
        recordingChunksRef.current = [];
        mediaRecorderRef.current = null;
      };
      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setRecording(true); setRecordingSeconds(0); setError('');
      recordingTimerRef.current = window.setInterval(() => setRecordingSeconds((value) => value + 1), 1_000);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Microphone permission is required to record a voice message.');
    }
  }

  function stopRecording(): void {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== 'inactive') recorder.stop();
    if (recordingTimerRef.current) window.clearInterval(recordingTimerRef.current);
    recordingTimerRef.current = null;
    setRecording(false);
  }

  function removeSelectedFile(index: number): void {
    setSelectedFiles((current) => {
      const item = current[index];
      if (item) URL.revokeObjectURL(item.previewUrl);
      return current.filter((_, currentIndex) => currentIndex !== index);
    });
  }

  async function send(): Promise<void> {
    const message = text.trim();
    const hasExternal = Boolean(attachmentUrl.trim());
    if ((!message && selectedFiles.length === 0 && !hasExternal) || sending) return;
    const safeAttachment = hasExternal ? safeExternalUrl(attachmentUrl) : null;
    if (hasExternal && !safeAttachment) {
      setError('Use a valid http/https attachment URL.');
      return;
    }

    setSending(true);
    const uploaded: ChatMedia[] = [];
    try {
      if (editingId) {
        const existing = messages.find((item) => item.id === editingId);
        if (!existing || existing.createdBy !== user.id) throw new Error('You can only edit your own message.');
        await updateFeature(token, 'chat', existing.id, existing.title, { ...existing.payload, message, editedAt: new Date().toISOString() }, existing.visibility, existing.unlockAt);
      } else {
        for (let index = 0; index < selectedFiles.length; index += 1) {
          setUploadStatus(`Uploading ${index + 1} of ${selectedFiles.length}…`);
          uploaded.push(await uploadChatMedia(token, selectedFiles[index].file));
        }
        setUploadStatus('Sending…');
        await createFeature(token, 'chat', user.name, {
          message,
          sender: user.id,
          senderName: user.nickname || user.name,
          media: uploaded,
          attachmentUrl: safeAttachment,
          attachmentType: safeAttachment ? attachmentType : null,
          effect,
          readBy: [user.id],
          reactions: {},
          replyTo: replyingTo ? {
            id: replyingTo.id,
            senderName: replyingTo.payload?.sender === user.id ? 'You' : partnerName,
            message: String(replyingTo.payload?.message ?? '').slice(0, 180) || (normalizeMessageMedia(replyingTo.payload?.media).length ? 'Media' : ''),
          } : null,
        }, 'shared');
      }
      clearComposer();
      await load();
      if (mediaOpen) await loadMediaLibrary();
    } catch (cause) {
      await Promise.allSettled(uploaded.map((asset) => deleteMedia(token, asset.id)));
      setError(cause instanceof Error ? cause.message : 'Unable to send message.');
      setUploadStatus('');
    } finally {
      setSending(false);
    }
  }

  function beginEdit(item: FeatureItem): void {
    setEditingId(item.id);
    setText(String(item.payload?.message ?? ''));
    setReplyingTo(null);
    setShowExtras(false);
    setReactionPickerId(null);
    clearSelectedFiles();
  }

  async function removeMessage(item: FeatureItem): Promise<void> {
    if (item.createdBy !== user.id || !window.confirm('Delete this message and its uploaded media?')) return;
    try {
      await deleteFeature(token, 'chat', item.id);
      await load();
      if (mediaOpen) await loadMediaLibrary();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to delete message.');
    }
  }

  async function react(item: FeatureItem, emoji: string): Promise<void> {
    const reactions = (item.payload?.reactions && typeof item.payload.reactions === 'object') ? item.payload.reactions as Record<string, string> : {};
    try {
      const updated = await reactToChatMessage(token, item.id, reactions[user.id] === emoji ? null : emoji);
      setMessages((current) => current.map((message) => message.id === updated.id ? updated : message));
      setReactionPickerId(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to react.');
    }
  }

  if (lockState === 'checking') return <main className="olv-shell grid min-h-screen place-items-center p-6"><div className="text-center"><div className="olv-loader-heart mx-auto">♥</div><p className="mt-4 text-sm text-[var(--muted)]">Opening your private chat…</p></div></main>;

  if (lockState === 'locked') return <main className="olv-shell grid min-h-screen place-items-center p-6"><section className="olv-card w-full max-w-sm p-8 text-center"><div className="text-4xl">🔒</div><h1 className="olv-serif mt-4 text-3xl">Chat Lock</h1><p className="mt-2 text-sm text-[var(--muted)]">Your conversation is tucked away.</p><input className="olv-input mt-6 text-center tracking-[.4em]" inputMode="numeric" maxLength={8} type="password" placeholder="PIN" value={unlock} onChange={(event) => setUnlock(event.target.value.replace(/\D/g, ''))}/>{error && <p className="mt-4 rounded-2xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}<button className="olv-primary mt-3 w-full" disabled={unlock.length < 4} onClick={async () => { try { await verifyChatLock(token, unlock); setLockState('unlocked'); setUnlock(''); setError(''); } catch (cause) { setError(cause instanceof Error ? cause.message : 'Incorrect PIN.'); } }}>Unlock</button><button className="mt-4 text-xs text-[var(--muted)]" onClick={() => onNavigate('/')}>Back home</button></section></main>;

  return <main className="min-h-screen px-3 py-4 pb-28 sm:px-8 sm:py-8 lg:pb-10">
    {viewer && <MediaViewer token={token} media={viewer} onClose={() => setViewer(null)}/>} 
    <input ref={galleryInput} className="hidden" type="file" accept="image/*,video/*" multiple onChange={(event) => { addFiles(event.target.files); event.target.value = ''; }}/>
    <input ref={photoInput} className="hidden" type="file" accept="image/*" multiple onChange={(event) => { addFiles(event.target.files); event.target.value = ''; }}/>
    <input ref={videoInput} className="hidden" type="file" accept="video/*" multiple onChange={(event) => { addFiles(event.target.files); event.target.value = ''; }}/>
    <input ref={audioInput} className="hidden" type="file" accept="audio/*" multiple onChange={(event) => { addFiles(event.target.files); event.target.value = ''; }}/>

    <div className="mx-auto flex min-h-[calc(100vh-3rem)] max-w-6xl flex-col">
      <header className="olv-card olv-chat-header mb-4 flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
        <button onClick={() => onNavigate('/')} className="text-sm font-black">← ANVIVV ♥</button>
        <div className="order-3 flex w-full items-center justify-center gap-3 sm:order-none sm:w-auto"><Avatar name={partnerName} photoUrl={partnerPhoto} token={token}/><div><div className="olv-serif text-lg leading-tight">{partnerName}</div><div className="flex items-center gap-1.5 text-[9px] uppercase tracking-[.14em] text-[var(--muted)]"><span className={`h-1.5 w-1.5 rounded-full ${partnerPresence.online ? 'bg-emerald-500 shadow-[0_0_0_3px_rgba(16,185,129,.12)]' : 'bg-black/20'}`}/>{presenceLabel(partnerPresence.online, partnerPresence.typing, partnerPresence.lastSeenAt)}</div></div></div>
        <div className="flex items-center gap-2"><button className={`olv-chat-header-button ${searchOpen ? 'is-active' : ''}`} type="button" onClick={() => { setSearchOpen((value) => !value); if (searchOpen) setSearchText(''); }}>⌕ <span className="hidden sm:inline">Search</span></button><button className={`olv-chat-header-button ${mediaOpen ? 'is-active' : ''}`} type="button" onClick={() => setMediaOpen((value) => !value)}>▦ <span className="hidden sm:inline">Media</span></button>{chatLockEnabled ? <button className="olv-chat-header-button" onClick={() => { clearChatUnlock(); setMessages([]); setLockState('locked'); }}>🔒 <span className="hidden sm:inline">Lock</span></button> : <button className="olv-chat-header-button" onClick={() => onNavigate('/settings')}>🔐 <span className="hidden sm:inline">Set lock</span></button>}</div>
      </header>

      {searchOpen && <section className="olv-chat-search mb-4"><span>⌕</span><input autoFocus value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Search messages, names or shared files…"/><small>{searchText.trim() ? `${filteredMessages.length} found` : `${messages.length} messages`}</small><button type="button" onClick={() => { setSearchOpen(false); setSearchText(''); }}>×</button></section>}

      {mediaOpen && <section className="olv-card olv-chat-media-library mb-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="olv-eyebrow">Shared media</p><h2 className="olv-serif mt-1 text-2xl">Our gallery</h2><p className="mt-1 text-xs text-[var(--muted)]">Photos, videos and voice messages you send in chat live here too.</p></div><button className="olv-primary" type="button" onClick={() => galleryInput.current?.click()}>＋ Add from gallery</button></div>
        <div className="mt-4 grid grid-cols-4 gap-2 sm:max-w-2xl">
          {([['all', 'All media', '▦'], ['image', 'Photos', '▧'], ['video', 'Videos', '▶'], ['audio', 'Voice', '◖']] as const).map(([value, label, icon]) => <button key={value} type="button" onClick={() => setMediaFilter(value)} className={`olv-media-folder ${mediaFilter === value ? 'is-active' : ''}`}><span className="text-xl">{icon}</span><span className="mt-2 block text-xs font-black">{label}</span></button>)}
        </div>
        {mediaLoading ? <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7">{Array.from({ length: 7 }, (_, index) => <div key={index} className="aspect-square animate-pulse rounded-2xl bg-[var(--accent-soft)]"/>)}</div> : mediaLibrary.length === 0 ? <div className="mt-4 rounded-3xl border border-dashed border-[var(--line)] p-8 text-center"><div className="text-3xl">📷</div><p className="mt-2 text-sm font-bold">This folder is waiting for your first share.</p><p className="mt-1 text-xs text-[var(--muted)]">Choose from your phone or computer gallery — no URL needed.</p></div> : <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-7">{mediaLibrary.map((media) => <div key={media.id} className="relative"><SecureMedia token={token} media={media} compact onOpen={() => setViewer(media)}/><span className="pointer-events-none absolute bottom-1.5 left-1.5 rounded-full bg-black/55 px-2 py-0.5 text-[9px] font-bold text-white">{media.kind === 'video' ? 'VIDEO' : 'PHOTO'}</span></div>)}</div>}
      </section>}

      <section className="olv-card olv-chat-panel flex-1 overflow-hidden p-3 sm:p-5" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); addFiles(event.dataTransfer.files); }}>
        {error && <div className="mb-3 flex items-start justify-between gap-3 rounded-2xl bg-red-50 p-3 text-sm text-red-700"><span>{error}</span><button type="button" className="font-black" onClick={() => setError('')}>×</button></div>}

        <div className="olv-chat-scroll flex h-[58vh] flex-col gap-5 overflow-y-auto pr-1 sm:h-[62vh]">
          {messages.length === 0 && <div className="m-auto max-w-sm text-center"><div className="mx-auto grid h-16 w-16 place-items-center rounded-[24px] bg-[var(--accent-soft)] text-3xl">♡</div><h2 className="olv-serif mt-4 text-2xl">Your conversation starts here.</h2><p className="mt-2 text-sm leading-6 text-[var(--muted)]">Send a note, choose photos from your gallery, or share a tiny video only the two of you get.</p><button type="button" className="olv-primary mt-4" onClick={() => galleryInput.current?.click()}>Choose from gallery</button></div>}
          {messages.length > 0 && searchText.trim() && filteredMessages.length === 0 && <div className="m-auto max-w-sm text-center"><div className="mx-auto grid h-14 w-14 place-items-center rounded-[20px] bg-[var(--accent-soft)] text-2xl">⌕</div><h2 className="olv-serif mt-4 text-2xl">No message matches that.</h2><p className="mt-2 text-sm leading-6 text-[var(--muted)]">Try a word, a filename, or something one of you said.</p></div>}

          {groupedMessages.map((group) => <div key={group.day} className="space-y-3"><div className="sticky top-0 z-10 mx-auto w-fit rounded-full border border-[var(--line)] bg-[var(--panel)]/90 px-3 py-1 text-[9px] font-black uppercase tracking-[.14em] text-[var(--muted)] backdrop-blur">{group.day}</div>{group.items.map((messageItem) => {
            const mine = messageItem.payload?.sender === user.id;
            const reply = messageItem.payload?.replyTo as { senderName?: string; message?: string } | null | undefined;
            const externalAttachment = safeExternalUrl(messageItem.payload?.attachmentUrl);
            const attachmentKind = String(messageItem.payload?.attachmentType ?? 'link') as AttachmentType;
            const media = normalizeMessageMedia(messageItem.payload?.media);
            const effectName = String(messageItem.payload?.effect ?? 'none');
            const reactions = (messageItem.payload?.reactions && typeof messageItem.payload.reactions === 'object') ? messageItem.payload.reactions as Record<string, string> : {};
            const reactionValues = Object.values(reactions);
            const readBy = Array.isArray(messageItem.payload?.readBy) ? messageItem.payload.readBy as string[] : [];
            const isRead = Boolean(mine && partnerId && readBy.includes(partnerId));

            return <div key={messageItem.id} className={`group relative max-w-[92%] sm:max-w-[76%] ${mine ? 'ml-auto' : ''}`}>
              <div className={`chat-effect-${effectName} olv-chat-bubble rounded-[25px] px-3.5 py-3 text-left transition sm:px-4 ${mine ? 'is-mine bg-[var(--accent)] text-white' : 'is-theirs bg-[var(--panel)] text-[var(--ink)] ring-1 ring-[var(--line)]'}`}>
                {reply && <div className={`mb-2 rounded-2xl border-l-2 px-3 py-2 text-xs ${mine ? 'border-white/60 bg-white/10' : 'border-[var(--accent)] bg-[var(--accent-soft)]'}`}><div className="font-bold opacity-80">{reply.senderName ?? 'Reply'}</div><div className="mt-0.5 truncate opacity-70">{reply.message ?? ''}</div></div>}
                <div className="flex items-center justify-between gap-4 text-[10px] font-bold opacity-65"><span>{mine ? 'You' : String(messageItem.payload?.senderName ?? partnerName)}</span><span>{timeLabel(messageItem.createdAt)}{messageItem.payload?.editedAt ? ' · edited' : ''}</span></div>
                {String(messageItem.payload?.message ?? '') && <div className="mt-1 whitespace-pre-wrap text-sm leading-6">{String(messageItem.payload?.message ?? '')}</div>}

                {media.length > 0 && <div className={`mt-3 grid gap-1.5 overflow-hidden rounded-[19px] ${media.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>{media.slice(0, 6).map((asset, index) => <div key={asset.id} className={`relative ${media.length === 3 && index === 0 ? 'col-span-2' : ''}`}><SecureMedia token={token} media={asset} compact={media.length > 1 || asset.kind === 'video'} onOpen={() => setViewer(asset)}/>{media.length > 1 && <span className="pointer-events-none absolute bottom-1.5 left-1.5 rounded-full bg-black/55 px-2 py-0.5 text-[8px] font-black text-white">{asset.kind === 'video' ? '▶' : 'PHOTO'}</span>}</div>)}</div>}

                {externalAttachment && <div className="mt-3 overflow-hidden rounded-2xl bg-black/10">{(attachmentKind === 'photo' || attachmentKind === 'gif') ? <img className="max-h-80 w-full object-cover" src={externalAttachment} alt="Chat attachment"/> : attachmentKind === 'video' ? <video className="max-h-80 w-full" controls src={externalAttachment}/> : attachmentKind === 'voice' ? <audio className="w-full p-2" controls src={externalAttachment}/> : <a className="block break-all p-3 text-xs underline" href={externalAttachment} target="_blank" rel="noreferrer">Open attachment ↗</a>}</div>}

                {reactionValues.length > 0 && <div className={`mt-2 flex flex-wrap gap-1 ${mine ? 'justify-end' : ''}`}>{reactionValues.map((emoji, index) => <span key={`${emoji}-${index}`} className="rounded-full bg-white/85 px-2 py-0.5 text-xs text-stone-800 shadow-sm">{emoji}</span>)}</div>}
                {mine && <div className="mt-1 text-right text-[9px] opacity-65">{isRead ? '✓✓ Read' : '✓ Sent'}</div>}
              </div>

              <div className={`mt-1 flex gap-1 text-[10px] opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 ${mine ? 'justify-end' : ''}`}><button className="rounded-lg px-2 py-1 text-[var(--muted)] hover:bg-[var(--accent-soft)]" onClick={() => { setReplyingTo(messageItem); setEditingId(null); }}>Reply</button><button className="rounded-lg px-2 py-1 text-[var(--muted)] hover:bg-[var(--accent-soft)]" onClick={() => setReactionPickerId(reactionPickerId === messageItem.id ? null : messageItem.id)}>React</button>{mine && <button className="rounded-lg px-2 py-1 text-[var(--muted)] hover:bg-[var(--accent-soft)]" onClick={() => beginEdit(messageItem)}>Edit</button>}{mine && <button className="rounded-lg px-2 py-1 text-red-500 hover:bg-red-50" onClick={() => void removeMessage(messageItem)}>Delete</button>}</div>
              {reactionPickerId === messageItem.id && <div className={`absolute z-20 mt-1 flex gap-1 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-2 shadow-xl ${mine ? 'right-0' : 'left-0'}`}>{reactionChoices.map((emoji) => <button key={emoji} className={`rounded-xl px-2 py-1 text-lg hover:bg-[var(--accent-soft)] ${reactions[user.id] === emoji ? 'bg-[var(--accent-soft)]' : ''}`} onClick={() => void react(messageItem, emoji)}>{emoji}</button>)}</div>}
            </div>;
          })}</div>)}
          <div ref={bottom}/>
        </div>

        {(replyingTo || editingId) && <div className="mt-3 flex items-start justify-between gap-3 rounded-2xl bg-[var(--accent-soft)] px-4 py-3 text-xs text-[var(--ink)]"><div className="min-w-0"><p className="font-bold text-[var(--accent)]">{editingId ? 'Editing your message' : `Replying to ${replyingTo?.payload?.sender === user.id ? 'yourself' : partnerName}`}</p><p className="mt-1 truncate text-[var(--muted)]">{editingId ? text : String(replyingTo?.payload?.message ?? '') || (normalizeMessageMedia(replyingTo?.payload?.media).length ? 'Media' : '')}</p></div><button className="font-bold text-[var(--muted)]" onClick={() => { setReplyingTo(null); if (editingId) { setEditingId(null); setText(''); } }} type="button">×</button></div>}

        {selectedFiles.length > 0 && !editingId && <div className="mt-3 rounded-[22px] border border-[var(--line)] bg-[var(--panel)] p-3"><div className="mb-2 flex items-center justify-between"><div><p className="text-xs font-black">Ready to share</p><p className="text-[10px] text-[var(--muted)]">{selectedFiles.length}/{MAX_FILES_PER_MESSAGE} selected from your gallery</p></div><button type="button" className="text-xs font-bold text-[var(--muted)]" onClick={clearSelectedFiles}>Clear</button></div><div className="flex gap-2 overflow-x-auto pb-1">{selectedFiles.map((item, index) => <div key={`${item.file.name}-${item.file.lastModified}-${index}`} className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-black/10">{item.kind === 'image' ? <img src={item.previewUrl} className="h-full w-full object-cover" alt="Selected upload"/> : item.kind === 'video' ? <video src={item.previewUrl} className="h-full w-full object-cover" muted/> : <div className="grid h-full w-full place-items-center bg-[var(--accent-soft)] text-3xl">🎙</div>}<button type="button" className="absolute right-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-full bg-black/65 text-xs font-black text-white" onClick={() => removeSelectedFile(index)}>×</button><span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/60 px-1.5 py-0.5 text-[8px] font-bold text-white">{item.kind === 'video' ? 'VIDEO' : item.kind === 'audio' ? 'VOICE' : 'PHOTO'}</span></div>)}</div></div>}

        {showExtras && !editingId && <div className="olv-chat-composer-tray mt-3 rounded-[24px] border border-[var(--line)] p-3 sm:p-4"><div className="grid grid-cols-2 gap-2 sm:grid-cols-4"><button type="button" className="olv-share-source" onClick={() => galleryInput.current?.click()}><span>🖼</span><strong>Gallery</strong><small>Photos + videos</small></button><button type="button" className="olv-share-source" onClick={() => photoInput.current?.click()}><span>📷</span><strong>Photos</strong><small>Choose images</small></button><button type="button" className="olv-share-source" onClick={() => videoInput.current?.click()}><span>🎬</span><strong>Videos</strong><small>Choose clips</small></button><button type="button" className={`olv-share-source ${recording ? 'ring-2 ring-red-400' : ''}`} onClick={() => recording ? stopRecording() : void startRecording()}><span>{recording ? '⏹' : '🎙'}</span><strong>{recording ? `Stop ${recordingSeconds}s` : 'Voice'}</strong><small>{recording ? 'Recording now' : 'Record microphone'}</small></button></div><div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-[10px] font-bold uppercase tracking-[.12em] text-[var(--muted)]">Optional web link<div className="mt-1 flex gap-2"><select className="olv-input max-w-28 normal-case tracking-normal" value={attachmentType} onChange={(event) => setAttachmentType(event.target.value as AttachmentType)}><option value="link">Link</option><option value="photo">Photo URL</option><option value="gif">GIF URL</option><option value="video">Video URL</option><option value="voice">Audio URL</option></select><input className="olv-input normal-case tracking-normal" value={attachmentUrl} onChange={(event) => setAttachmentUrl(event.target.value)} placeholder="https://…"/></div></label><label className="text-[10px] font-bold uppercase tracking-[.12em] text-[var(--muted)]">Message effect<select className="olv-input mt-1 normal-case tracking-normal" value={effect} onChange={(event) => setEffect(event.target.value as Effect)}><option value="none">None</option><option value="love">Love pulse</option><option value="sparkle">Sparkle</option><option value="celebrate">Celebrate</option></select></label></div></div>}

        {partnerPresence.typing && <div className="mt-3 flex items-center gap-2 px-2 text-xs font-bold text-[var(--muted)]"><span className="flex gap-1"><i className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--accent)]"/><i className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--accent)] [animation-delay:120ms]"/><i className="h-1.5 w-1.5 animate-bounce rounded-full bg-[var(--accent)] [animation-delay:240ms]"/></span>{partnerName} is typing…</div>}

        {uploadStatus && <div className="mt-3 flex items-center gap-2 rounded-2xl bg-[var(--accent-soft)] px-3 py-2 text-xs font-bold text-[var(--accent)]"><span className="olv-live-dot"/>{uploadStatus}</div>}

        <div className="olv-chat-composer mt-3 flex items-end gap-2"><button type="button" className={`olv-chat-plus ${showExtras ? 'is-active' : ''}`} title="Share photos, videos and more" onClick={() => setShowExtras((value) => !value)} disabled={Boolean(editingId)}>＋</button><textarea className="olv-input min-h-[48px] max-h-32 resize-none py-3" rows={1} value={text} onChange={(event) => setText(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send(); } }} placeholder={editingId ? 'Edit your message…' : 'Write something sweet…'} onPaste={(event) => { if (event.clipboardData.files.length) { event.preventDefault(); addFiles(event.clipboardData.files); } }}/><button className="olv-primary min-h-[48px] px-5" disabled={sending || (!text.trim() && selectedFiles.length === 0 && !attachmentUrl.trim())} onClick={() => void send()}>{sending ? '…' : editingId ? 'Save' : 'Send'}</button></div>
      </section>
    </div>
  </main>;
}
