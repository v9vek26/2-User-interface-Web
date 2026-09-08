import mongoose, { type HydratedDocument, type Types } from 'mongoose';
import { z } from 'zod';
import { AppError } from '../lib/app-error.js';
import { CoupleModel } from '../models/couple.model.js';
import { MemoryModel, type Memory } from '../models/memory.model.js';
import { deleteMediaReferences, mediaIdsFromReferences, validateAndSyncMediaReferences } from './media.service.js';

const urlSchema = z.string().url().max(2_048);
const mediaReferenceSchema = z.string().regex(/^media:[a-f\d]{24}$/i, 'Invalid private media reference.');
const mediaSourceSchema = z.union([urlSchema, mediaReferenceSchema]);
const photoInputSchema = z.object({ url: mediaSourceSchema, caption: z.string().trim().max(240).optional().nullable() });
const visibilitySchema = z.enum(['private', 'shared']);

export const memoryInputSchema = z.object({
  title: z.string().trim().min(1, 'Title is required.').max(120),
  date: z.coerce.date(),
  location: z.string().trim().max(160).optional().nullable(),
  story: z.string().trim().min(1, 'Story is required.').max(5_000),
  mood: z.string().trim().max(40).optional().nullable(),
  photos: z.array(photoInputSchema).max(12).default([]),
  videoUrl: mediaSourceSchema.optional().nullable(),
  associatedSong: z.string().trim().max(200).optional().nullable(),
  isFeatured: z.boolean().optional(),
  visibility: visibilitySchema.default('shared'),
});
export const memoryUpdateSchema = memoryInputSchema.partial();

export type MemoryResponse = {
  id: string;
  title: string;
  date: string;
  location: string | null;
  story: string;
  mood: string | null;
  photos: { url: string; caption: string | null }[];
  videoUrl: string | null;
  associatedSong: string | null;
  isFeatured: boolean;
  visibility: 'private' | 'shared';
  reactions: { userId: string; emoji: string; createdAt: string | null }[];
  comments: { id: string; userId: string; text: string; createdAt: string }[];
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
};

type MemoryDoc = HydratedDocument<Memory>;

function createdAtIso(value: unknown): string | null {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string') return value;
  return null;
}

export function serializeMemory(memory: Memory & { _id: Types.ObjectId }): MemoryResponse {
  return {
    id: memory._id.toString(),
    title: memory.title,
    date: memory.date.toISOString(),
    location: memory.location ?? null,
    story: memory.story,
    mood: memory.mood ?? null,
    photos: memory.photos.map((photo) => ({ url: photo.url, caption: photo.caption ?? null })),
    videoUrl: memory.videoUrl ?? null,
    associatedSong: memory.associatedSong ?? null,
    isFeatured: memory.isFeatured ?? false,
    visibility: (memory.visibility ?? 'shared') as 'private' | 'shared',
    reactions: (memory.reactions ?? []).map((reaction) => ({
      userId: reaction.userId.toString(),
      emoji: reaction.emoji,
      createdAt: createdAtIso(reaction.createdAt),
    })),
    comments: (memory.comments ?? []).map((comment) => ({
      id: comment._id.toString(),
      userId: comment.userId.toString(),
      text: comment.text,
      createdAt: comment.createdAt.toISOString(),
    })),
    createdBy: memory.createdBy.toString(),
    createdAt: memory.createdAt,
    updatedAt: memory.updatedAt,
  };
}

function optionalValue(value: string | null | undefined): string | null {
  return value?.trim() || null;
}

export function visibleMemoryFilter(coupleId: string, userId: string): Record<string, unknown> {
  return {
    coupleId: new mongoose.Types.ObjectId(coupleId),
    $or: [
      { visibility: 'shared' },
      { visibility: { $exists: false } },
      { createdBy: new mongoose.Types.ObjectId(userId) },
    ],
  };
}

function applyInput(memory: MemoryDoc, input: z.infer<typeof memoryUpdateSchema>): void {
  if (input.title !== undefined) memory.title = input.title;
  if (input.date !== undefined) memory.date = input.date;
  if (input.location !== undefined) memory.location = optionalValue(input.location);
  if (input.story !== undefined) memory.story = input.story;
  if (input.mood !== undefined) memory.mood = optionalValue(input.mood);
  if (input.photos !== undefined) {
    memory.photos.splice(0, memory.photos.length);
    input.photos.forEach((photo) => memory.photos.push({ url: photo.url, caption: optionalValue(photo.caption) }));
  }
  if (input.videoUrl !== undefined) memory.videoUrl = optionalValue(input.videoUrl);
  if (input.associatedSong !== undefined) memory.associatedSong = optionalValue(input.associatedSong);
  if (input.visibility !== undefined) memory.visibility = input.visibility;
}

function ensureFeatureCompatibility(visibility: 'private' | 'shared', featured: boolean | undefined): void {
  if (visibility === 'private' && featured) {
    throw new AppError(400, 'A private memory cannot be featured on the shared dashboard.');
  }
}

export async function listMemories(
  coupleId: string,
  userId: string,
  options: { q?: string; mood?: string; visibility?: 'private' | 'shared'; sort: 'newest' | 'oldest'; page: number; limit: number },
) {
  const visibility = visibleMemoryFilter(coupleId, userId);
  const filter: Record<string, unknown> = { ...visibility };
  const and: Record<string, unknown>[] = [];

  if (options.visibility === 'shared') {
    and.push({ $or: [{ visibility: 'shared' }, { visibility: { $exists: false } }] });
  } else if (options.visibility === 'private') {
    and.push({ visibility: 'private', createdBy: new mongoose.Types.ObjectId(userId) });
  }
  if (options.mood) and.push({ mood: options.mood });
  if (options.q) {
    const escaped = options.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    and.push({
      $or: [
        { title: { $regex: escaped, $options: 'i' } },
        { story: { $regex: escaped, $options: 'i' } },
        { location: { $regex: escaped, $options: 'i' } },
        { associatedSong: { $regex: escaped, $options: 'i' } },
      ],
    });
  }
  if (and.length) filter.$and = and;

  const [memories, total] = await Promise.all([
    MemoryModel.find(filter)
      .sort({ date: options.sort === 'newest' ? -1 : 1, createdAt: -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit),
    MemoryModel.countDocuments(filter),
  ]);

  return { memories: memories.map(serializeMemory), total, page: options.page, limit: options.limit };
}

export async function getMemory(coupleId: string, userId: string, memoryId: string) {
  const memory = await MemoryModel.findOne({ _id: memoryId, ...visibleMemoryFilter(coupleId, userId) });
  if (!memory) throw new AppError(404, 'Memory not found.');
  return serializeMemory(memory);
}

async function setFeaturedState(
  memory: MemoryDoc,
  coupleId: string,
  requested: boolean | undefined,
): Promise<void> {
  if (requested === undefined) return;

  if (requested) {
    if (memory.visibility === 'private') {
      throw new AppError(400, 'A private memory cannot be featured on the shared dashboard.');
    }
    await MemoryModel.updateMany(
      { coupleId, _id: { $ne: memory._id }, isFeatured: true },
      { $set: { isFeatured: false } },
    );
    memory.isFeatured = true;
    await memory.save();
    await CoupleModel.updateOne({ _id: coupleId }, { $set: { featuredMemoryId: memory._id } });
    return;
  }

  memory.isFeatured = false;
  await memory.save();
  await CoupleModel.updateOne(
    { _id: coupleId, featuredMemoryId: memory._id },
    { $set: { featuredMemoryId: null } },
  );
}

export async function createMemory(coupleId: string, userId: string, input: z.infer<typeof memoryInputSchema>) {
  ensureFeatureCompatibility(input.visibility, input.isFeatured);
  await validateAndSyncMediaReferences({
    references: [...input.photos.map((photo) => photo.url), input.videoUrl],
    coupleId,
    createdBy: userId,
    scope: 'memory',
    visibility: input.visibility,
    allowedKinds: ['image', 'video'],
  });
  const memory = await MemoryModel.create({
    ...input,
    isFeatured: false,
    location: optionalValue(input.location),
    mood: optionalValue(input.mood),
    videoUrl: optionalValue(input.videoUrl),
    associatedSong: optionalValue(input.associatedSong),
    coupleId,
    createdBy: userId,
  });

  await setFeaturedState(memory, coupleId, input.isFeatured);
  return serializeMemory(memory);
}

export async function updateMemory(coupleId: string, userId: string, memoryId: string, input: z.infer<typeof memoryUpdateSchema>) {
  const memory = await MemoryModel.findOne({ _id: memoryId, coupleId, createdBy: userId });
  if (!memory) throw new AppError(404, 'Memory not found or you are not its creator.');

  const oldMediaReferences = [...memory.photos.map((photo) => photo.url), memory.videoUrl ?? null];
  const nextVisibility = input.visibility ?? ((memory.visibility ?? 'shared') as 'private' | 'shared');
  ensureFeatureCompatibility(nextVisibility, input.isFeatured ?? memory.isFeatured);
  applyInput(memory, input);
  const nextMediaReferences = [...memory.photos.map((photo) => photo.url), memory.videoUrl ?? null];
  await validateAndSyncMediaReferences({
    references: nextMediaReferences,
    coupleId,
    createdBy: userId,
    scope: 'memory',
    visibility: nextVisibility,
    allowedKinds: ['image', 'video'],
  });

  if (memory.visibility === 'private' && memory.isFeatured) {
    memory.isFeatured = false;
    await CoupleModel.updateOne(
      { _id: coupleId, featuredMemoryId: memory._id },
      { $set: { featuredMemoryId: null } },
    );
  }

  await memory.save();
  await setFeaturedState(memory, coupleId, input.isFeatured);
  const nextIds = new Set(mediaIdsFromReferences(nextMediaReferences));
  const removedReferences = oldMediaReferences.filter((reference) => {
    const id = mediaIdsFromReferences([reference])[0];
    return id ? !nextIds.has(id) : false;
  });
  await deleteMediaReferences(removedReferences, coupleId, userId);
  return serializeMemory(memory);
}

export async function deleteMemory(coupleId: string, userId: string, memoryId: string): Promise<void> {
  const memory = await MemoryModel.findOne({ _id: memoryId, coupleId, createdBy: userId });
  if (!memory) throw new AppError(404, 'Memory not found or you are not its creator.');

  if (memory.isFeatured) {
    await CoupleModel.updateOne(
      { _id: coupleId, featuredMemoryId: memory._id },
      { $set: { featuredMemoryId: null } },
    );
  }

  const mediaReferences = [...memory.photos.map((photo) => photo.url), memory.videoUrl ?? null];
  await memory.deleteOne();
  await deleteMediaReferences(mediaReferences, coupleId, userId);
}

export async function setMemoryReaction(coupleId: string, userId: string, memoryId: string, emoji: string | null) {
  const memory = await MemoryModel.findOne({ _id: memoryId, ...visibleMemoryFilter(coupleId, userId) });
  if (!memory) throw new AppError(404, 'Memory not found.');

  const existingIndex = memory.reactions.findIndex((reaction) => reaction.userId.toString() === userId);
  if (existingIndex >= 0) memory.reactions.splice(existingIndex, 1);
  if (emoji) memory.reactions.push({ userId: new mongoose.Types.ObjectId(userId), emoji });
  await memory.save();
  return serializeMemory(memory);
}

export async function addMemoryComment(coupleId: string, userId: string, memoryId: string, text: string) {
  const memory = await MemoryModel.findOne({ _id: memoryId, ...visibleMemoryFilter(coupleId, userId) });
  if (!memory) throw new AppError(404, 'Memory not found.');
  memory.comments.push({ userId: new mongoose.Types.ObjectId(userId), text });
  await memory.save();
  return serializeMemory(memory);
}

export async function deleteMemoryComment(coupleId: string, userId: string, memoryId: string, commentId: string) {
  const memory = await MemoryModel.findOne({ _id: memoryId, ...visibleMemoryFilter(coupleId, userId) });
  if (!memory) throw new AppError(404, 'Memory not found.');
  const comment = memory.comments.id(commentId);
  if (!comment) throw new AppError(404, 'Comment not found.');
  if (comment.userId.toString() !== userId) throw new AppError(403, 'You can only delete your own comment.');
  comment.deleteOne();
  await memory.save();
  return serializeMemory(memory);
}

export async function latestMemoryForCouple(coupleId: string, userId: string) {
  const memory = await MemoryModel.findOne(visibleMemoryFilter(coupleId, userId)).sort({ date: -1, createdAt: -1 });
  return memory ? serializeMemory(memory) : null;
}

export async function featuredMemoryForCouple(coupleId: string, userId: string) {
  const memory = await MemoryModel.findOne({ ...visibleMemoryFilter(coupleId, userId), isFeatured: true }).sort({ updatedAt: -1 });
  return memory ? serializeMemory(memory) : null;
}

export async function randomMemoryForCouple(coupleId: string, userId: string) {
  const [memory] = await MemoryModel.aggregate<Memory>([
    { $match: visibleMemoryFilter(coupleId, userId) },
    { $sample: { size: 1 } },
  ]);
  return memory ? serializeMemory(memory as Memory & { _id: Types.ObjectId }) : null;
}

export async function onThisDayMemoriesForCouple(coupleId: string, userId: string, date: Date) {
  const memories = await MemoryModel.aggregate<Memory>([
    {
      $match: {
        ...visibleMemoryFilter(coupleId, userId),
        $expr: {
          $and: [
            { $eq: [{ $month: '$date' }, date.getUTCMonth() + 1] },
            { $eq: [{ $dayOfMonth: '$date' }, date.getUTCDate()] },
            { $lt: [{ $year: '$date' }, date.getUTCFullYear()] },
          ],
        },
      },
    },
    { $sort: { date: -1 } },
  ]);
  return memories.map((memory) => serializeMemory(memory as Memory & { _id: Types.ObjectId }));
}
