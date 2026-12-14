import mongoose, { type Types } from 'mongoose';
import { z } from 'zod';
import { AppError } from '../lib/app-error.js';
import { JournalEntryModel, type JournalEntry } from '../models/journal.model.js';
import { deleteMediaReferences, mediaIdsFromReferences, validateAndSyncMediaReferences } from './media.service.js';

const url = z.string().url().max(2048);
const mediaReference = z.string().regex(/^media:[a-f\d]{24}$/i, 'Invalid private media reference.');
const mediaSource = z.union([url, mediaReference]);
const photo = z.object({ url: mediaSource, caption: z.string().trim().max(240).nullable().optional() });

export const journalInput = z.object({
  title: z.string().trim().min(1).max(120),
  content: z.string().trim().min(1).max(10000),
  date: z.coerce.date(),
  mood: z.string().trim().max(40).nullable().optional(),
  photos: z.array(photo).max(12).default([]),
  voiceNoteUrl: mediaSource.nullable().optional(),
  visibility: z.enum(['private', 'shared']).default('shared'),
});
export const journalUpdate = journalInput.partial();

export type JournalResponse = {
  id: string;
  title: string;
  content: string;
  date: string;
  mood: string | null;
  photos: { url: string; caption: string | null }[];
  voiceNoteUrl: string | null;
  visibility: 'private' | 'shared';
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
};

const optional = (value: string | null | undefined) => value?.trim() || null;

export function serializeJournal(entry: JournalEntry & { _id: Types.ObjectId }): JournalResponse {
  return {
    id: entry._id.toString(),
    title: entry.title,
    content: entry.content,
    date: entry.date.toISOString(),
    mood: entry.mood ?? null,
    photos: entry.photos.map((p) => ({ url: p.url, caption: p.caption ?? null })),
    voiceNoteUrl: entry.voiceNoteUrl ?? null,
    visibility: entry.visibility as 'private' | 'shared',
    createdBy: entry.createdBy.toString(),
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
  };
}

function visible(coupleId: string, userId: string) {
  return { coupleId, $or: [{ visibility: 'shared' as const }, { createdBy: userId }] };
}

function refs(entry: Pick<JournalEntry, 'photos' | 'voiceNoteUrl'>): Array<string | null | undefined> {
  return [...entry.photos.map((p) => p.url), entry.voiceNoteUrl ?? null];
}

export async function listJournal(coupleId: string, userId: string, options: { q?: string; visibility?: 'shared' | 'private'; sort: 'newest' | 'oldest' }) {
  const filter: Record<string, unknown> = visible(coupleId, userId);
  if (options.visibility === 'shared') filter.visibility = 'shared';
  if (options.visibility === 'private') { filter.visibility = 'private'; filter.createdBy = userId; }
  if (options.q) {
    const q = options.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$and = [{ $or: [{ title: { $regex: q, $options: 'i' } }, { content: { $regex: q, $options: 'i' } }] }];
  }
  const entries = await JournalEntryModel.find(filter).sort({ date: options.sort === 'newest' ? -1 : 1, createdAt: -1 });
  return { entries: entries.map(serializeJournal) };
}

export async function getJournal(coupleId: string, userId: string, id: string) {
  const entry = await JournalEntryModel.findOne({ _id: id, ...visible(coupleId, userId) });
  if (!entry) throw new AppError(404, 'Journal entry not found.');
  return serializeJournal(entry);
}

export async function createJournal(coupleId: string, userId: string, input: z.infer<typeof journalInput>) {
  await validateAndSyncMediaReferences({
    references: [...input.photos.map((p) => p.url), input.voiceNoteUrl],
    coupleId,
    createdBy: userId,
    scope: 'journal',
    visibility: input.visibility,
    allowedKinds: ['image', 'audio'],
  });
  const entry = await JournalEntryModel.create({
    ...input,
    coupleId,
    createdBy: userId,
    mood: optional(input.mood),
    voiceNoteUrl: optional(input.voiceNoteUrl),
  });
  return serializeJournal(entry);
}

export async function updateJournal(coupleId: string, userId: string, id: string, input: z.infer<typeof journalUpdate>) {
  const entry = await JournalEntryModel.findOne({ _id: id, coupleId, createdBy: userId });
  if (!entry) throw new AppError(404, 'Journal entry not found.');
  const oldReferences = refs(entry);

  Object.assign(entry, {
    ...input,
    ...(input.mood !== undefined ? { mood: optional(input.mood) } : {}),
    ...(input.voiceNoteUrl !== undefined ? { voiceNoteUrl: optional(input.voiceNoteUrl) } : {}),
  });
  if (input.photos) {
    entry.photos.splice(0, entry.photos.length);
    input.photos.forEach((p) => entry.photos.push({ url: p.url, caption: optional(p.caption) }));
  }

  const visibility = (entry.visibility ?? 'shared') as 'private' | 'shared';
  const nextReferences = refs(entry);
  await validateAndSyncMediaReferences({
    references: nextReferences,
    coupleId,
    createdBy: userId,
    scope: 'journal',
    visibility,
    allowedKinds: ['image', 'audio'],
  });
  await entry.save();

  const nextIds = new Set(mediaIdsFromReferences(nextReferences));
  const removedReferences = oldReferences.filter((reference) => {
    const idFromRef = mediaIdsFromReferences([reference])[0];
    return idFromRef ? !nextIds.has(idFromRef) : false;
  });
  await deleteMediaReferences(removedReferences, coupleId, userId);
  return serializeJournal(entry);
}

export async function deleteJournal(coupleId: string, userId: string, id: string) {
  const entry = await JournalEntryModel.findOne({ _id: id, coupleId, createdBy: userId });
  if (!entry) throw new AppError(404, 'Journal entry not found.');
  const mediaReferences = refs(entry);
  await entry.deleteOne();
  await deleteMediaReferences(mediaReferences, coupleId, userId);
}

export async function latestVisibleJournal(coupleId: string, userId: string) {
  const entry = await JournalEntryModel.findOne(visible(coupleId, userId)).sort({ date: -1, createdAt: -1 });
  return entry ? serializeJournal(entry) : null;
}
