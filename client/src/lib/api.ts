import { CHAT_LOCKED_EVENT, clearChatUnlock, readChatUnlock, writeChatUnlock } from './chat-unlock';

const apiBaseUrl = import.meta.env.VITE_API_URL ?? (import.meta.env.PROD ? '/api/v1' : 'http://localhost:5000/api/v1');

export type HealthResponse = { status: 'ok' | 'degraded'; service: string; database?: string; mediaStorage?: string; timestamp: string };

export type AuthenticatedUser = {
  id: string;
  name: string;
  email: string;
  profilePhoto: string | null;
  role: 'owner' | 'partner';
  coupleId: string;
  createdAt: string;
  updatedAt: string;
  nickname: string | null;
  bio: string | null;
  preferences: Record<string, unknown>;
};

export type MemoryPhoto = { url: string; caption: string | null };
export type MemoryReaction = { userId: string; emoji: string; createdAt: string | null };
export type MemoryComment = { id: string; userId: string; text: string; createdAt: string };
export type Memory = {
  id: string;
  title: string;
  date: string;
  location: string | null;
  story: string;
  mood: string | null;
  photos: MemoryPhoto[];
  videoUrl: string | null;
  associatedSong: string | null;
  isFeatured: boolean;
  visibility: 'private' | 'shared';
  reactions: MemoryReaction[];
  comments: MemoryComment[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};
export type MemoryInput = {
  title: string;
  date: string;
  location?: string | null;
  story: string;
  mood?: string | null;
  photos: MemoryPhoto[];
  videoUrl?: string | null;
  associatedSong?: string | null;
  isFeatured?: boolean;
  visibility: 'private' | 'shared';
};
export type MemoryListResponse = { memories: Memory[]; total: number; page: number; limit: number };
export type RandomMemoryResponse = { memory: Memory | null };
export type OnThisDayResponse = { month: number; day: number; items: Memory[] };

export type JournalEntry = {
  id: string;
  title: string;
  content: string;
  date: string;
  mood: string | null;
  photos: MemoryPhoto[];
  voiceNoteUrl: string | null;
  visibility: 'private' | 'shared';
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};
export type JournalInput = {
  title: string;
  content: string;
  date: string;
  mood?: string | null;
  photos: MemoryPhoto[];
  voiceNoteUrl?: string | null;
  visibility: 'private' | 'shared';
};

export type DashboardOverview = {
  relationship: { startDate: string | null; totalDays: number };
  partner: { id: string; name: string; nickname: string | null; profilePhoto: string | null; bio: string | null } | null;
  homeMessage: string | null;
  summaries: {
    latestMemory: Memory | null;
    latestJournal: JournalEntry | null;
    upcomingImportantDate: { title: string; date: string | null } | null;
    bucketList: { remaining: number };
    featuredMemory: Memory | null;
  };
  stats: { memoryCount: number; journalCount: number; bucketRemaining: number; songCount: number; placeCount: number; daysTogether: number };
};

type AuthResponse = { token: string; user: AuthenticatedUser };

async function readResponse<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (body.code === 'CHAT_LOCKED') {
      clearChatUnlock();
      window.dispatchEvent(new Event(CHAT_LOCKED_EVENT));
    }
    throw new Error(body.message ?? 'Something went wrong. Please try again.');
  }
  return body as T;
}

function authHeaders(token: string): Record<string, string> {
  const unlock = readChatUnlock();
  return { Authorization: `Bearer ${token}`, ...(unlock ? { 'X-Chat-Unlock': unlock } : {}) };
}

function jsonHeaders(token: string): HeadersInit {
  return { ...authHeaders(token), 'Content-Type': 'application/json' };
}

export async function getHealth(): Promise<HealthResponse> {
  const response = await fetch(`${apiBaseUrl}/health`);
  if (!response.ok) throw new Error('The API is unavailable.');
  return response.json() as Promise<HealthResponse>;
}

export async function login(email: string, password: string): Promise<AuthResponse> {
  return readResponse<AuthResponse>(await fetch(`${apiBaseUrl}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }),
  }));
}

export async function registerAccount(name: string, email: string, password: string, inviteCode: string): Promise<AuthResponse> {
  return readResponse<AuthResponse>(await fetch(`${apiBaseUrl}/auth/register`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, email, password, inviteCode }),
  }));
}

export async function getCurrentUser(token: string): Promise<AuthenticatedUser> {
  return (await readResponse<{ user: AuthenticatedUser }>(await fetch(`${apiBaseUrl}/auth/me`, { headers: authHeaders(token) }))).user;
}

export async function changePassword(token: string, currentPassword: string, newPassword: string): Promise<{ message: string }> {
  return readResponse(await fetch(`${apiBaseUrl}/auth/change-password`, {
    method: 'POST', headers: jsonHeaders(token), body: JSON.stringify({ currentPassword, newPassword }),
  }));
}

export async function createRecoveryCode(token: string, currentPassword: string): Promise<{ recoveryCode: string }> {
  return readResponse(await fetch(`${apiBaseUrl}/auth/recovery-code`, {
    method: 'POST', headers: jsonHeaders(token), body: JSON.stringify({ currentPassword }),
  }));
}

export async function resetPassword(email: string, recoveryCode: string, password: string): Promise<{ message: string }> {
  return readResponse(await fetch(`${apiBaseUrl}/auth/reset-password`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, recoveryCode, password }),
  }));
}

export async function logout(token: string): Promise<void> {
  const response = await fetch(`${apiBaseUrl}/auth/logout`, { method: 'POST', headers: authHeaders(token) });
  if (!response.ok) await readResponse(response);
}

export async function logoutAll(token: string): Promise<void> {
  const response = await fetch(`${apiBaseUrl}/auth/logout-all`, { method: 'POST', headers: authHeaders(token) });
  if (!response.ok) await readResponse(response);
}

export type AuthSession = {
  id: string;
  current: boolean;
  userAgent: string | null;
  ip: string | null;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
};

export async function getSessions(token: string): Promise<{ sessions: AuthSession[] }> {
  return readResponse(await fetch(`${apiBaseUrl}/auth/sessions`, { headers: authHeaders(token) }));
}

export async function revokeSession(token: string, sessionId: string): Promise<void> {
  const response = await fetch(`${apiBaseUrl}/auth/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE', headers: authHeaders(token) });
  if (!response.ok) await readResponse(response);
}

export async function getDashboard(token: string): Promise<DashboardOverview> {
  return readResponse(await fetch(`${apiBaseUrl}/dashboard`, { headers: authHeaders(token) }));
}
export async function getRandomMemory(token: string): Promise<RandomMemoryResponse> {
  return readResponse(await fetch(`${apiBaseUrl}/dashboard/random-memory`, { headers: authHeaders(token) }));
}
export async function getOnThisDay(token: string): Promise<OnThisDayResponse> {
  return readResponse(await fetch(`${apiBaseUrl}/dashboard/on-this-day`, { headers: authHeaders(token) }));
}

export async function getMemories(
  token: string,
  options: string | { search?: string; mood?: string; visibility?: 'private' | 'shared'; sort?: 'newest' | 'oldest'; page?: number; limit?: number } = '',
): Promise<MemoryListResponse> {
  const value = typeof options === 'string' ? { search: options } : options;
  const query = new URLSearchParams();
  if (value.search?.trim()) query.set('q', value.search.trim());
  if (value.mood?.trim()) query.set('mood', value.mood.trim());
  if (value.visibility) query.set('visibility', value.visibility);
  if (value.sort) query.set('sort', value.sort);
  if (value.page) query.set('page', String(value.page));
  if (value.limit) query.set('limit', String(value.limit));
  return readResponse(await fetch(`${apiBaseUrl}/memories?${query}`, { headers: authHeaders(token) }));
}
export async function createMemory(token: string, input: MemoryInput): Promise<Memory> {
  return (await readResponse<{ memory: Memory }>(await fetch(`${apiBaseUrl}/memories`, { method: 'POST', headers: jsonHeaders(token), body: JSON.stringify(input) }))).memory;
}
export async function updateMemory(token: string, memoryId: string, input: MemoryInput): Promise<Memory> {
  return (await readResponse<{ memory: Memory }>(await fetch(`${apiBaseUrl}/memories/${memoryId}`, { method: 'PUT', headers: jsonHeaders(token), body: JSON.stringify(input) }))).memory;
}
export async function deleteMemory(token: string, memoryId: string): Promise<void> {
  const response = await fetch(`${apiBaseUrl}/memories/${memoryId}`, { method: 'DELETE', headers: authHeaders(token) });
  if (!response.ok) await readResponse(response);
}
export async function reactToMemory(token: string, memoryId: string, emoji: string | null): Promise<Memory> {
  return (await readResponse<{ memory: Memory }>(await fetch(`${apiBaseUrl}/memories/${memoryId}/reaction`, { method: 'POST', headers: jsonHeaders(token), body: JSON.stringify({ emoji }) }))).memory;
}
export async function addMemoryComment(token: string, memoryId: string, text: string): Promise<Memory> {
  return (await readResponse<{ memory: Memory }>(await fetch(`${apiBaseUrl}/memories/${memoryId}/comments`, { method: 'POST', headers: jsonHeaders(token), body: JSON.stringify({ text }) }))).memory;
}
export async function deleteMemoryComment(token: string, memoryId: string, commentId: string): Promise<Memory> {
  return (await readResponse<{ memory: Memory }>(await fetch(`${apiBaseUrl}/memories/${memoryId}/comments/${commentId}`, { method: 'DELETE', headers: authHeaders(token) }))).memory;
}

export async function getJournal(token: string, filter = 'all', search = ''): Promise<{ entries: JournalEntry[] }> {
  const query = new URLSearchParams();
  if (filter !== 'all') query.set('visibility', filter);
  if (search) query.set('q', search);
  return readResponse(await fetch(`${apiBaseUrl}/journal?${query}`, { headers: authHeaders(token) }));
}
export async function createJournal(token: string, input: JournalInput): Promise<JournalEntry> {
  return (await readResponse<{ entry: JournalEntry }>(await fetch(`${apiBaseUrl}/journal`, { method: 'POST', headers: jsonHeaders(token), body: JSON.stringify(input) }))).entry;
}
export async function updateJournal(token: string, id: string, input: JournalInput): Promise<JournalEntry> {
  return (await readResponse<{ entry: JournalEntry }>(await fetch(`${apiBaseUrl}/journal/${id}`, { method: 'PUT', headers: jsonHeaders(token), body: JSON.stringify(input) }))).entry;
}
export async function deleteJournal(token: string, id: string): Promise<void> {
  const response = await fetch(`${apiBaseUrl}/journal/${id}`, { method: 'DELETE', headers: authHeaders(token) });
  if (!response.ok) await readResponse(response);
}

export type ChatMedia = {
  id: string;
  scope: 'chat' | 'memory' | 'journal' | 'profile' | 'magic';
  visibility: 'shared' | 'private';
  kind: 'image' | 'video' | 'audio';
  originalName: string;
  mimeType: string;
  size: number;
  createdBy: string;
  createdAt: string;
};

export type UploadMediaScope = 'chat' | 'memory' | 'journal' | 'profile' | 'magic';

export async function uploadMedia(
  token: string,
  file: File,
  scope: UploadMediaScope,
  visibility: 'shared' | 'private' = 'shared',
): Promise<ChatMedia> {
  const response = await fetch(`${apiBaseUrl}/media/${scope}`, {
    method: 'POST',
    headers: {
      ...authHeaders(token),
      'Content-Type': file.type || 'application/octet-stream',
      'X-File-Name': encodeURIComponent(file.name || 'shared-media'),
      'X-Media-Visibility': scope === 'chat' ? 'shared' : visibility,
    },
    body: file,
  });
  return (await readResponse<{ media: ChatMedia }>(response)).media;
}

export async function uploadChatMedia(token: string, file: File): Promise<ChatMedia> {
  return uploadMedia(token, file, 'chat', 'shared');
}

export async function uploadProfileMedia(token: string, file: File): Promise<ChatMedia> {
  return uploadMedia(token, file, 'profile', 'shared');
}

export async function uploadMagicMedia(token: string, file: File, visibility: 'shared' | 'private' = 'shared'): Promise<ChatMedia> {
  return uploadMedia(token, file, 'magic', visibility);
}



export function mediaReference(id: string): string {
  return `media:${id}`;
}

export function mediaIdFromReference(value: string | null | undefined): string | null {
  if (!value) return null;
  return /^media:([a-f\d]{24})$/i.exec(value.trim())?.[1] ?? null;
}

export function isMediaReference(value: string | null | undefined): boolean {
  return Boolean(mediaIdFromReference(value));
}

export async function getChatMedia(token: string, kind?: ChatMedia['kind'], limit = 60): Promise<{ items: ChatMedia[] }> {
  const query = new URLSearchParams({ limit: String(limit) });
  if (kind) query.set('kind', kind);
  return readResponse(await fetch(`${apiBaseUrl}/media/chat?${query}`, { headers: authHeaders(token) }));
}

export async function getMediaBlob(token: string, id: string): Promise<Blob> {
  const response = await fetch(`${apiBaseUrl}/media/${id}`, { headers: authHeaders(token) });
  if (!response.ok) await readResponse(response);
  return response.blob();
}

export async function deleteMedia(token: string, id: string): Promise<void> {
  const response = await fetch(`${apiBaseUrl}/media/${id}`, { method: 'DELETE', headers: authHeaders(token) });
  if (!response.ok) await readResponse(response);
}

export async function updateMediaVisibility(token: string, id: string, visibility: 'shared' | 'private'): Promise<ChatMedia> {
  return (await readResponse<{ media: ChatMedia }>(await fetch(`${apiBaseUrl}/media/${id}/visibility`, {
    method: 'PATCH',
    headers: jsonHeaders(token),
    body: JSON.stringify({ visibility }),
  }))).media;
}

export type FeatureItem = {
  id: string;
  type: string;
  title: string;
  payload: Record<string, any>;
  visibility: 'private' | 'shared';
  unlockAt: string | null;
  isLocked: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};
export async function getFeatures(token: string, type: string): Promise<{ items: FeatureItem[] }> {
  return readResponse(await fetch(`${apiBaseUrl}/features/${type}`, { headers: authHeaders(token) }));
}
export async function getChatChanges(token: string, since?: string): Promise<{ items: FeatureItem[]; ids?: string[]; syncedAt: string }> {
  const query = since ? `?since=${encodeURIComponent(since)}` : '';
  return readResponse(await fetch(`${apiBaseUrl}/features/chat${query}`, { headers: authHeaders(token) }));
}
export async function createFeature(token: string, type: string, title: string, payload: Record<string, any> = {}, visibility: 'private' | 'shared' = 'shared', unlockAt: string | null = null): Promise<FeatureItem> {
  return (await readResponse<{ item: FeatureItem }>(await fetch(`${apiBaseUrl}/features/${type}`, { method: 'POST', headers: jsonHeaders(token), body: JSON.stringify({ title, payload, visibility, unlockAt }) }))).item;
}
export async function updateFeature(token: string, type: string, id: string, title: string, payload: Record<string, any>, visibility: 'private' | 'shared' = 'shared', unlockAt: string | null = null): Promise<FeatureItem> {
  return (await readResponse<{ item: FeatureItem }>(await fetch(`${apiBaseUrl}/features/${type}/${id}`, { method: 'PUT', headers: jsonHeaders(token), body: JSON.stringify({ title, payload, visibility, unlockAt }) }))).item;
}
export async function deleteFeature(token: string, type: string, id: string): Promise<void> {
  const response = await fetch(`${apiBaseUrl}/features/${type}/${id}`, { method: 'DELETE', headers: authHeaders(token) });
  if (!response.ok) await readResponse(response);
}

export async function openSurprise(token: string, id: string): Promise<FeatureItem> {
  return (await readResponse<{ item: FeatureItem }>(await fetch(`${apiBaseUrl}/features/surprise/${id}/open`, { method: 'POST', headers: authHeaders(token) }))).item;
}

export async function reactToChatMessage(token: string, id: string, emoji: string | null): Promise<FeatureItem> {
  return (await readResponse<{ item: FeatureItem }>(await fetch(`${apiBaseUrl}/features/chat/${id}/reaction`, { method: 'POST', headers: jsonHeaders(token), body: JSON.stringify({ emoji }) }))).item;
}
export async function markChatRead(token: string): Promise<void> {
  const response = await fetch(`${apiBaseUrl}/features/chat/read`, { method: 'POST', headers: authHeaders(token) });
  if (!response.ok) await readResponse(response);
}

export type ChatPresence = { partnerUserId: string | null; lastSeenAt: string | null; typing: boolean; online: boolean };
export async function getChatPresence(token: string): Promise<ChatPresence> {
  return (await readResponse<{ presence: ChatPresence }>(await fetch(`${apiBaseUrl}/features/chat/presence`, { headers: authHeaders(token) }))).presence;
}
export async function updateChatPresence(token: string, typing: boolean): Promise<void> {
  const response = await fetch(`${apiBaseUrl}/features/chat/presence`, { method: 'POST', headers: jsonHeaders(token), body: JSON.stringify({ typing }) });
  if (!response.ok) await readResponse(response);
}


export type UniverseKind = 'memory' | 'journal' | 'song' | 'place' | 'bucket' | 'story' | 'date' | 'achievement' | 'surprise' | 'chat' | 'magic';
export type UniverseOverview = {
  generatedAt: string;
  relationship: { startDate: string | null; totalDays: number };
  counts: Record<UniverseKind, number>;
  pulse: {
    totalSaved: number;
    connectedThreads: number;
    completedDreams: number;
    topMood: string | null;
    topLocation: string | null;
    upcomingDate: { title: string; date: string } | null;
  };
  rooms: Array<{ kind: UniverseKind; label: string; count: number; path: string; icon: string; copy: string }>;
  threads: Array<{
    id: string;
    from: { kind: UniverseKind; title: string; path: string };
    to: { kind: UniverseKind; title: string; path: string };
    reason: string;
  }>;
  timeline: Array<{
    id: string;
    kind: 'memory' | 'journal' | 'story';
    title: string;
    date: string;
    subtitle: string;
    path: string;
    icon: string;
    cover: string | null;
    visibility: 'private' | 'shared';
  }>;
};

export async function getUniverse(token: string): Promise<UniverseOverview> {
  return readResponse(await fetch(`${apiBaseUrl}/universe`, { headers: authHeaders(token) }));
}

export type AppSettings = {
  profile: { name: string; nickname: string | null; bio: string | null; profilePhoto: string | null };
  partner: { id: string; name: string; nickname: string | null; bio: string | null; profilePhoto: string | null; role: 'owner' | 'partner' } | null;
  preferences: Record<string, unknown>;
  relationship: { relationshipStartDate: string | null; homeMessage: string | null };
  security: { chatLockEnabled: boolean; hasRecoveryCode: boolean };
};
export async function getSettings(token: string): Promise<AppSettings> {
  return (await readResponse<{ settings: AppSettings }>(await fetch(`${apiBaseUrl}/settings`, { headers: authHeaders(token) }))).settings;
}
export async function updateSettings(token: string, input: Partial<AppSettings['profile']> & { preferences?: Record<string, unknown>; relationshipStartDate?: string | null; homeMessage?: string | null }): Promise<void> {
  await readResponse(await fetch(`${apiBaseUrl}/settings`, { method: 'PUT', headers: jsonHeaders(token), body: JSON.stringify(input) }));
}

export async function resetPartnerGiftExperience(token: string): Promise<{ ok: true; reset: { intro: boolean; hunt: boolean; sealedSurprises: number } }> {
  return readResponse(await fetch(`${apiBaseUrl}/settings/partner-gift/reset`, { method: 'POST', headers: authHeaders(token) }));
}

export async function exportMyData(token: string): Promise<Blob> {
  const response = await fetch(`${apiBaseUrl}/settings/export`, { headers: authHeaders(token) });
  if (!response.ok) await readResponse(response);
  return response.blob();
}

export async function deleteMyAccount(token: string, currentPassword: string, confirmation: 'DELETE MY ACCOUNT'): Promise<void> {
  const response = await fetch(`${apiBaseUrl}/settings/account`, { method: 'DELETE', headers: jsonHeaders(token), body: JSON.stringify({ currentPassword, confirmation }) });
  if (!response.ok) await readResponse(response);
}

export async function deleteEntireWorld(token: string, currentPassword: string, confirmation: 'DELETE OUR WORLD'): Promise<void> {
  const response = await fetch(`${apiBaseUrl}/settings/world`, { method: 'DELETE', headers: jsonHeaders(token), body: JSON.stringify({ currentPassword, confirmation }) });
  if (!response.ok) await readResponse(response);
}

export async function setChatLock(token: string, pin: string, currentPassword: string): Promise<void> {
  const response = await fetch(`${apiBaseUrl}/settings/chat-lock`, { method: 'POST', headers: jsonHeaders(token), body: JSON.stringify({ pin, currentPassword }) });
  if (!response.ok) await readResponse(response);
  clearChatUnlock();
}
export async function disableChatLock(token: string, currentPassword: string): Promise<void> {
  const response = await fetch(`${apiBaseUrl}/settings/chat-lock`, { method: 'DELETE', headers: jsonHeaders(token), body: JSON.stringify({ currentPassword }) });
  if (!response.ok) await readResponse(response);
  clearChatUnlock();
}
export async function verifyChatLock(token: string, pin: string): Promise<void> {
  const { unlockToken } = await readResponse<{ unlockToken: string }>(await fetch(`${apiBaseUrl}/settings/chat-lock/verify`, { method: 'POST', headers: jsonHeaders(token), body: JSON.stringify({ pin }) }));
  writeChatUnlock(unlockToken);
}

export type PinterestStatus = {
  configured: boolean;
  connected: boolean;
  scopes: string[];
  account: { username: string | null; name: string | null; profileImage: string | null; connectedAt: string } | null;
};

export type PinterestBoard = {
  id: string;
  name: string;
  description: string;
  privacy: string | null;
  pinCount: number;
  coverImage: string | null;
  ownerUsername: string | null;
};

export type PinterestPin = {
  id: string;
  title: string;
  description: string;
  altText: string;
  link: string | null;
  boardId: string | null;
  createdAt: string | null;
  dominantColor: string | null;
  imageUrl: string | null;
  pinterestUrl: string;
};

export async function getPinterestStatus(token: string): Promise<PinterestStatus> {
  return readResponse(await fetch(`${apiBaseUrl}/pinterest/status`, { headers: authHeaders(token) }));
}

export async function startPinterestConnect(token: string): Promise<{ url: string }> {
  return readResponse(await fetch(`${apiBaseUrl}/pinterest/connect`, { method: 'POST', headers: authHeaders(token) }));
}

export async function disconnectPinterest(token: string): Promise<void> {
  const response = await fetch(`${apiBaseUrl}/pinterest/connection`, { method: 'DELETE', headers: authHeaders(token) });
  if (!response.ok) await readResponse(response);
}

export async function getPinterestBoards(token: string, bookmark?: string): Promise<{ items: PinterestBoard[]; bookmark: string | null }> {
  const query = new URLSearchParams();
  if (bookmark) query.set('bookmark', bookmark);
  return readResponse(await fetch(`${apiBaseUrl}/pinterest/boards?${query}`, { headers: authHeaders(token) }));
}

export async function getPinterestPins(token: string, boardId?: string, bookmark?: string): Promise<{ items: PinterestPin[]; bookmark: string | null }> {
  const query = new URLSearchParams();
  if (boardId) query.set('boardId', boardId);
  if (bookmark) query.set('bookmark', bookmark);
  return readResponse(await fetch(`${apiBaseUrl}/pinterest/pins?${query}`, { headers: authHeaders(token) }));
}
