import type { Request, Response } from 'express';
import { CoupleModel } from '../models/couple.model.js';
import { FeatureItemModel } from '../models/feature-item.model.js';
import { JournalEntryModel } from '../models/journal.model.js';
import { MemoryModel } from '../models/memory.model.js';
import { visibleMemoryFilter } from '../services/memory.service.js';

const FEATURE_TYPES = ['surprise', 'date', 'bucket', 'song', 'place', 'story', 'achievement', 'chat', 'magic'] as const;

type UniverseKind = 'memory' | 'journal' | 'song' | 'place' | 'bucket' | 'story' | 'date' | 'achievement' | 'surprise' | 'chat' | 'magic';

type UniverseThread = {
  id: string;
  from: { kind: UniverseKind; title: string; path: string };
  to: { kind: UniverseKind; title: string; path: string };
  reason: string;
};

function normalize(value: unknown): string {
  return typeof value === 'string' ? value.trim().toLocaleLowerCase().replace(/\s+/g, ' ') : '';
}

function dayValue(value: unknown): Date | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value !== 'string' || !value) return null;
  const parsed = new Date(value.length === 10 ? `${value}T00:00:00Z` : value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function daysTogether(start: Date | null, now = new Date()): number {
  if (!start || start.getTime() > now.getTime()) return 0;
  return Math.max(0, Math.floor((now.getTime() - start.getTime()) / 86_400_000));
}

function pathFor(kind: UniverseKind): string {
  if (kind === 'memory') return '/memories';
  if (kind === 'journal') return '/journal';
  if (kind === 'song') return '/songs';
  if (kind === 'place') return '/places';
  if (kind === 'bucket') return '/bucket-list';
  if (kind === 'story') return '/story';
  if (kind === 'date') return '/important-dates';
  if (kind === 'achievement') return '/achievements';
  if (kind === 'surprise') return '/surprises';
  if (kind === 'magic') return '/magic';
  return '/chat';
}

function mostCommon(values: Array<string | null | undefined>): string | null {
  const counts = new Map<string, { count: number; label: string }>();
  for (const value of values) {
    if (!value?.trim()) continue;
    const key = normalize(value);
    const current = counts.get(key);
    counts.set(key, { count: (current?.count ?? 0) + 1, label: current?.label ?? value.trim() });
  }
  return [...counts.values()].sort((a, b) => b.count - a.count)[0]?.label ?? null;
}

export async function universeOverview(req: Request, res: Response): Promise<void> {
  const coupleId = req.auth!.coupleId;
  const userId = req.auth!.userId;
  const now = new Date();
  const visibleFeatures = { coupleId, $or: [{ visibility: 'shared' as const }, { createdBy: userId }] };

  const [couple, memories, journals, features] = await Promise.all([
    CoupleModel.findById(coupleId).select('relationshipStartDate').lean(),
    MemoryModel.find(visibleMemoryFilter(coupleId, userId)).sort({ date: -1 }).limit(80).lean(),
    JournalEntryModel.find({ coupleId, $or: [{ visibility: 'shared' as const }, { createdBy: userId }] }).sort({ date: -1 }).limit(60).lean(),
    FeatureItemModel.find({ ...visibleFeatures, type: { $in: FEATURE_TYPES } }).sort({ createdAt: -1 }).limit(260).lean(),
  ]);

  const [memoryCount, journalCount, ...featureCounts] = await Promise.all([
    MemoryModel.countDocuments(visibleMemoryFilter(coupleId, userId)),
    JournalEntryModel.countDocuments({ coupleId, $or: [{ visibility: 'shared' as const }, { createdBy: userId }] }),
    ...FEATURE_TYPES.map((type) => FeatureItemModel.countDocuments({ ...visibleFeatures, type })),
  ]);
  const featureCountMap = Object.fromEntries(FEATURE_TYPES.map((type, index) => [type, featureCounts[index] ?? 0])) as Record<(typeof FEATURE_TYPES)[number], number>;

  const byType = Object.fromEntries(FEATURE_TYPES.map((type) => [type, features.filter((item) => item.type === type)])) as Record<(typeof FEATURE_TYPES)[number], typeof features>;
  const songs = byType.song;
  const places = byType.place;
  const buckets = byType.bucket;
  const dates = byType.date;
  const stories = byType.story;

  const threads: UniverseThread[] = [];
  const seenThreads = new Set<string>();
  const pushThread = (thread: UniverseThread) => {
    const key = `${thread.from.kind}:${thread.from.title}|${thread.to.kind}:${thread.to.title}|${thread.reason}`.toLocaleLowerCase();
    if (seenThreads.has(key) || threads.length >= 18) return;
    seenThreads.add(key);
    threads.push(thread);
  };

  for (const memory of memories) {
    const songNeedle = normalize(memory.associatedSong);
    if (songNeedle) {
      const song = songs.find((item) => {
        const payload = (item.payload ?? {}) as Record<string, unknown>;
        const haystack = `${normalize(item.title)} ${normalize(payload.artist)}`;
        return haystack.includes(songNeedle) || songNeedle.includes(normalize(item.title));
      });
      if (song) pushThread({
        id: `memory-song-${memory._id}-${song._id}`,
        from: { kind: 'memory', title: memory.title, path: '/memories' },
        to: { kind: 'song', title: song.title, path: '/songs' },
        reason: 'This memory has a soundtrack.',
      });
    }

    const placeNeedle = normalize(memory.location);
    if (placeNeedle) {
      const place = places.find((item) => {
        const payload = (item.payload ?? {}) as Record<string, unknown>;
        const haystack = `${normalize(item.title)} ${normalize(payload.location)}`;
        return haystack.includes(placeNeedle) || placeNeedle.includes(normalize(item.title));
      });
      if (place) pushThread({
        id: `memory-place-${memory._id}-${place._id}`,
        from: { kind: 'memory', title: memory.title, path: '/memories' },
        to: { kind: 'place', title: place.title, path: '/places' },
        reason: 'A place became part of the memory.',
      });
    }
  }

  for (const place of places) {
    const payload = (place.payload ?? {}) as Record<string, unknown>;
    const related = normalize(payload.relatedMemory);
    if (!related) continue;
    const memory = memories.find((item) => normalize(item.title).includes(related) || related.includes(normalize(item.title)));
    if (memory) pushThread({
      id: `place-memory-${place._id}-${memory._id}`,
      from: { kind: 'place', title: place.title, path: '/places' },
      to: { kind: 'memory', title: memory.title, path: '/memories' },
      reason: 'You explicitly tied this place to a memory.',
    });
  }

  for (const bucket of buckets.filter((item) => (item.payload as Record<string, unknown> | undefined)?.completed === true)) {
    const memory = memories.find((item) => normalize(item.title) === normalize(bucket.title));
    if (memory) pushThread({
      id: `bucket-memory-${bucket._id}-${memory._id}`,
      from: { kind: 'bucket', title: bucket.title, path: '/bucket-list' },
      to: { kind: 'memory', title: memory.title, path: '/memories' },
      reason: 'A dream became something you actually lived.',
    });
  }

  const timeline = [
    ...memories.slice(0, 18).map((item) => ({
      id: item._id.toString(), kind: 'memory' as const, title: item.title, date: item.date.toISOString(),
      subtitle: item.location ?? item.mood ?? 'Memory', path: '/memories', icon: '✦',
      cover: item.photos?.[0]?.url ?? null, visibility: item.visibility,
    })),
    ...journals.slice(0, 12).map((item) => ({
      id: item._id.toString(), kind: 'journal' as const, title: item.title, date: item.date.toISOString(),
      subtitle: item.mood ?? 'Journal entry', path: '/journal', icon: '♡',
      cover: item.photos?.[0]?.url ?? null, visibility: item.visibility,
    })),
    ...stories.slice(0, 12).map((item) => {
      const payload = (item.payload ?? {}) as Record<string, unknown>;
      return {
        id: item._id.toString(), kind: 'story' as const, title: item.title,
        date: (dayValue(payload.date) ?? item.createdAt).toISOString(), subtitle: 'Story chapter', path: '/story', icon: '↶',
        cover: typeof payload.photoUrl === 'string' ? payload.photoUrl : null, visibility: item.visibility,
      };
    }),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 24);

  const roomCounts = {
    memory: memoryCount,
    journal: journalCount,
    song: featureCountMap.song,
    place: featureCountMap.place,
    bucket: featureCountMap.bucket,
    story: featureCountMap.story,
    date: featureCountMap.date,
    achievement: featureCountMap.achievement,
    surprise: featureCountMap.surprise,
    chat: featureCountMap.chat,
    magic: featureCountMap.magic,
  };

  const futureDates = dates
    .map((item) => ({ item, date: dayValue((item.payload as Record<string, unknown> | undefined)?.date) }))
    .filter((entry): entry is { item: (typeof dates)[number]; date: Date } => Boolean(entry.date && entry.date.getTime() >= new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()))
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  const completedDreams = buckets.filter((item) => (item.payload as Record<string, unknown> | undefined)?.completed === true).length;
  const totalSaved = Object.entries(roomCounts).filter(([kind]) => kind !== 'chat').reduce((sum, [, count]) => sum + count, 0);

  res.json({
    generatedAt: now.toISOString(),
    relationship: {
      startDate: couple?.relationshipStartDate?.toISOString() ?? null,
      totalDays: daysTogether(couple?.relationshipStartDate ?? null, now),
    },
    counts: roomCounts,
    pulse: {
      totalSaved,
      connectedThreads: threads.length,
      completedDreams,
      topMood: mostCommon([...memories.map((item) => item.mood), ...journals.map((item) => item.mood)]),
      topLocation: mostCommon(memories.map((item) => item.location)),
      upcomingDate: futureDates[0] ? { title: futureDates[0].item.title, date: futureDates[0].date.toISOString() } : null,
    },
    rooms: [
      { kind: 'memory', label: 'Memories', count: roomCounts.memory, path: pathFor('memory'), icon: '✦', copy: 'Days worth returning to.' },
      { kind: 'journal', label: 'Journal', count: roomCounts.journal, path: pathFor('journal'), icon: '♡', copy: 'Words that should not disappear.' },
      { kind: 'song', label: 'Songs', count: roomCounts.song, path: pathFor('song'), icon: '♫', copy: 'Your relationship soundtrack.' },
      { kind: 'place', label: 'Places', count: roomCounts.place, path: pathFor('place'), icon: '⌖', copy: 'Where the story happened.' },
      { kind: 'bucket', label: 'Dreams', count: roomCounts.bucket, path: pathFor('bucket'), icon: '↗', copy: 'Things still waiting to become memories.' },
      { kind: 'story', label: 'Story', count: roomCounts.story, path: pathFor('story'), icon: '↶', copy: 'The chapters from then to now.' },
      { kind: 'date', label: 'Dates', count: roomCounts.date, path: pathFor('date'), icon: '◷', copy: 'Days with meaning attached.' },
      { kind: 'achievement', label: 'Wins', count: roomCounts.achievement, path: pathFor('achievement'), icon: '🏆', copy: 'Tiny trophies only you understand.' },
      { kind: 'magic', label: 'Secret Room', count: roomCounts.magic, path: pathFor('magic'), icon: '♥', copy: 'Letters, hidden hearts and future-us.' },
    ],
    threads,
    timeline,
  });
}
