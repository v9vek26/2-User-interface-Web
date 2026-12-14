import type { Request, Response } from 'express';
import type { Types } from 'mongoose';
import { z } from 'zod';
import { AppError } from '../lib/app-error.js';
import { assertChatUnlocked } from '../lib/chat-lock.js';
import { FeatureItemModel, type FeatureItem } from '../models/feature-item.model.js';
import { MediaAssetModel } from '../models/media-asset.model.js';
import { ChatPresenceModel } from '../models/chat-presence.model.js';
import { UserModel } from '../models/user.model.js';
import { deleteMediaAssets, deleteMediaReferences, validateAndSyncMediaReferences } from '../services/media.service.js';

const allowed = ['chat', 'surprise', 'date', 'bucket', 'song', 'place', 'story', 'achievement', 'magic'] as const;
const visibilitySchema = z.enum(['private', 'shared']);
const payloadSchema = z.record(z.string(), z.unknown()).refine((value) => JSON.stringify(value).length <= 30_000, 'Feature payload is too large.');
const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid item id.');
const featureSchema = z.object({
  title: z.string().trim().min(1).max(160),
  payload: payloadSchema.default({}),
  visibility: visibilitySchema.default('shared'),
  unlockAt: z.string().datetime().nullable().optional(),
});

const sinceSchema = z.string().datetime().optional();

function ensureType(type: string): asserts type is (typeof allowed)[number] {
  if (!allowed.includes(type as (typeof allowed)[number])) throw new AppError(400, 'Unsupported feature.');
}

type FeatureLike = FeatureItem & {
  _id: Types.ObjectId;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

function collectMediaReferences(value: unknown, out = new Set<string>()): string[] {
  if (typeof value === 'string' && /^media:[a-f\d]{24}$/i.test(value.trim())) out.add(value.trim());
  else if (Array.isArray(value)) value.forEach((entry) => collectMediaReferences(entry, out));
  else if (value && typeof value === 'object') Object.values(value as Record<string, unknown>).forEach((entry) => collectMediaReferences(entry, out));
  return [...out];
}

function validateMagicPayload(payload: Record<string, unknown>): void {
  const mediaRef = payload.mediaRef;
  if (mediaRef !== undefined && mediaRef !== null && (typeof mediaRef !== 'string' || !/^media:[a-f\d]{24}$/i.test(mediaRef))) {
    throw new AppError(400, 'Magic attachments must use a private uploaded media file.');
  }
  const voiceNote = payload.voiceNote;
  if (voiceNote !== undefined && voiceNote !== null && (typeof voiceNote !== 'string' || !/^media:[a-f\d]{24}$/i.test(voiceNote))) {
    throw new AppError(400, 'The opening voice message must use a private uploaded media file.');
  }
  if (Array.isArray(payload.photos) && payload.photos.some((entry) => typeof entry !== 'string' || !/^media:[a-f\d]{24}$/i.test(entry))) {
    throw new AppError(400, 'Opening photos must use private uploaded media files.');
  }
  const songUrl = payload.songUrl;
  if (songUrl !== undefined && songUrl !== null && songUrl !== '' && (typeof songUrl !== 'string' || !/^https?:\/\//i.test(songUrl.trim()))) {
    throw new AppError(400, 'Song links must start with http:// or https://.');
  }
}

function mediaIdsFromPayload(payload: unknown): string[] {
  return collectMediaReferences(payload).flatMap((reference) => {
    const match = /^media:([a-f\d]{24})$/i.exec(reference);
    return match ? [match[1]] : [];
  });
}

function safeSurprisePayload(item: FeatureLike, viewerId?: string): Record<string, unknown> {
  const payload = { ...(item.payload ?? {}) } as Record<string, unknown>;
  if (item.type !== 'surprise' || payload.sealed !== true || !viewerId || item.createdBy.toString() === viewerId) return payload;
  const openedBy = Array.isArray(payload.openedBy) ? payload.openedBy.map(String) : [];
  if (openedBy.includes(viewerId)) return payload;
  return {
    variant: payload.variant ?? 'surprise',
    condition: payload.condition ?? null,
    teaser: payload.teaser ?? 'A sealed little something is waiting for you.',
    sealed: true,
    openedBy,
  };
}

function serializeFeature(item: FeatureLike, now = new Date(), viewerId?: string) {
  const isLocked = Boolean(item.unlockAt && item.unlockAt.getTime() > now.getTime());
  const visiblePayload = item.type === 'surprise' ? safeSurprisePayload(item, viewerId) : ((item.payload ?? {}) as Record<string, unknown>);
  return {
    id: item._id.toString(),
    type: item.type,
    title: item.title,
    payload: isLocked ? {} : visiblePayload,
    visibility: item.visibility,
    unlockAt: item.unlockAt?.toISOString() ?? null,
    isLocked,
    createdBy: item.createdBy.toString(),
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

export async function listFeatures(req: Request, res: Response): Promise<void> {
  const type = String(req.params.type);
  ensureType(type);
  if (type === 'chat') await assertChatUnlocked(req);
  const now = new Date();
  const filter = {
    coupleId: req.auth!.coupleId,
    type,
    $or: [{ visibility: 'shared' as const }, { createdBy: req.auth!.userId }],
  };
  // Chat is polled often, so a client can ask only for what changed. The full
  // list of ids comes with it, which is how deleted messages are noticed.
  const since = type === 'chat' ? sinceSchema.parse(req.query.since) : undefined;
  const items = await FeatureItemModel.find(since ? { ...filter, updatedAt: { $gte: new Date(since) } } : filter)
    .sort({ createdAt: type === 'chat' ? 1 : -1 });
  const ids = since ? (await FeatureItemModel.find(filter).select('_id').lean()).map((item) => item._id.toString()) : undefined;

  res.json({
    items: items.map((item) => serializeFeature(item as FeatureLike, now, req.auth!.userId)),
    ids,
    syncedAt: now.toISOString(),
  });
}

export async function createFeature(req: Request, res: Response): Promise<void> {
  const type = String(req.params.type);
  ensureType(type);
  if (type === 'chat') await assertChatUnlocked(req);
  const input = featureSchema.parse(req.body);
  let payload = input.payload;
  if (type === 'chat') {
    const sender = await UserModel.findById(req.auth!.userId).select('name nickname').lean();
    payload = {
      ...input.payload,
      sender: req.auth!.userId,
      senderName: sender?.nickname || sender?.name || 'ANVIVV',
      readBy: [req.auth!.userId],
      reactions: {},
    };
  }
  if (type === 'magic' || type === 'surprise') {
    validateMagicPayload(payload);
    const references = collectMediaReferences(payload);
    if (references.length) {
      const sealed = type === 'surprise' && payload.sealed === true;
      await validateAndSyncMediaReferences({
        references,
        coupleId: req.auth!.coupleId,
        createdBy: req.auth!.userId,
        scope: 'magic',
        visibility: sealed ? 'private' : input.visibility,
        allowedKinds: ['image', 'video', 'audio'],
      });
    }
  }
  const item = await FeatureItemModel.create({
    coupleId: req.auth!.coupleId,
    createdBy: req.auth!.userId,
    type,
    title: input.title,
    payload,
    visibility: type === 'chat' ? 'shared' : input.visibility,
    unlockAt: input.unlockAt ? new Date(input.unlockAt) : null,
  });
  res.status(201).json({ item: serializeFeature(item as FeatureLike, new Date(), req.auth!.userId) });
}

export async function updateFeature(req: Request, res: Response): Promise<void> {
  const type = String(req.params.type);
  ensureType(type);
  if (type === 'chat') await assertChatUnlocked(req);
  const itemId = objectIdSchema.parse(req.params.id);
  const input = featureSchema.partial().parse(req.body);
  const item = await FeatureItemModel.findOne({
    _id: itemId,
    coupleId: req.auth!.coupleId,
    type,
  });

  if (!item) throw new AppError(404, 'Item not found.');
  if (item.createdBy.toString() !== req.auth!.userId) {
    throw new AppError(403, 'Only the creator can edit this item.');
  }

  const previousMagicRefs = (type === 'magic' || type === 'surprise') ? collectMediaReferences(item.payload) : [];
  if (input.title !== undefined) item.title = input.title;
  if (input.payload !== undefined) {
    if (type === 'magic' || type === 'surprise') {
      validateMagicPayload(input.payload);
      const references = collectMediaReferences(input.payload);
      if (references.length) {
        const sealed = type === 'surprise' && input.payload.sealed === true;
        await validateAndSyncMediaReferences({
          references, coupleId: req.auth!.coupleId, createdBy: req.auth!.userId, scope: 'magic',
          visibility: sealed ? 'private' : (input.visibility ?? item.visibility), allowedKinds: ['image', 'video', 'audio'],
        });
      }
    }
    if (type === 'chat') {
      const existingPayload = { ...(item.payload ?? {}) } as Record<string, unknown>;
      item.payload = {
        ...input.payload,
        sender: existingPayload.sender ?? req.auth!.userId,
        senderName: existingPayload.senderName ?? item.title,
        readBy: existingPayload.readBy ?? [req.auth!.userId],
        reactions: existingPayload.reactions ?? {},
      };
    } else item.payload = input.payload;
  }
  if (input.visibility !== undefined && type !== 'chat') item.visibility = input.visibility;
  if (input.unlockAt !== undefined) item.unlockAt = input.unlockAt ? new Date(input.unlockAt) : null;
  await item.save();
  if (type === 'magic' || type === 'surprise') {
    const currentRefs = collectMediaReferences(item.payload);
    const removed = previousMagicRefs.filter((reference) => !currentRefs.includes(reference));
    if (removed.length) await deleteMediaReferences(removed, req.auth!.coupleId, req.auth!.userId).catch(() => undefined);
  }
  res.json({ item: serializeFeature(item as FeatureLike, new Date(), req.auth!.userId) });
}

export async function deleteFeature(req: Request, res: Response): Promise<void> {
  const type = String(req.params.type);
  ensureType(type);
  if (type === 'chat') await assertChatUnlocked(req);
  const itemId = objectIdSchema.parse(req.params.id);
  const item = await FeatureItemModel.findOneAndDelete({
    _id: itemId,
    coupleId: req.auth!.coupleId,
    type,
    createdBy: req.auth!.userId,
  });

  if (!item) throw new AppError(404, 'Item not found.');
  if (type === 'magic' || type === 'surprise') {
    const references = collectMediaReferences(item.payload);
    if (references.length) await deleteMediaReferences(references, req.auth!.coupleId, req.auth!.userId).catch(() => undefined);
  }
  if (type === 'chat') {
    const payload = (item.payload ?? {}) as Record<string, unknown>;
    const mediaIds = Array.isArray(payload.media)
      ? payload.media.flatMap((entry) => typeof entry === 'object' && entry !== null && 'id' in entry && typeof (entry as { id?: unknown }).id === 'string' ? [(entry as { id: string }).id] : [])
      : [];
    await deleteMediaAssets(mediaIds, req.auth!.coupleId, req.auth!.userId);
  }
  res.status(204).send();
}



export async function openSurprise(req: Request, res: Response): Promise<void> {
  const itemId = objectIdSchema.parse(req.params.id);
  const item = await FeatureItemModel.findOne({
    _id: itemId,
    coupleId: req.auth!.coupleId,
    type: 'surprise',
    $or: [{ visibility: 'shared' }, { createdBy: req.auth!.userId }],
  });
  if (!item) throw new AppError(404, 'Surprise not found.');
  if (item.unlockAt && item.unlockAt.getTime() > Date.now()) {
    throw new AppError(423, 'This surprise is still locked.');
  }

  const payload = { ...(item.payload ?? {}) } as Record<string, unknown>;
  const openedBy = Array.isArray(payload.openedBy) ? [...payload.openedBy] as string[] : [];
  if (!openedBy.includes(req.auth!.userId)) openedBy.push(req.auth!.userId);
  payload.openedBy = openedBy;
  payload.lastOpenedAt = new Date().toISOString();
  item.payload = payload;
  item.markModified('payload');
  await item.save();
  const mediaIds = mediaIdsFromPayload(payload);
  if (mediaIds.length) {
    await MediaAssetModel.updateMany(
      { _id: { $in: mediaIds }, coupleId: req.auth!.coupleId, createdBy: item.createdBy, scope: 'magic' },
      { $set: { visibility: 'shared' } },
    );
  }
  res.json({ item: serializeFeature(item as FeatureLike, new Date(), req.auth!.userId) });
}

const chatReactionSchema = z.object({ emoji: z.enum(['♥', '🥹', '😂', '✨', '🔥', '😭']).nullable() });

export async function reactToChatMessage(req: Request, res: Response): Promise<void> {
  await assertChatUnlocked(req);
  const itemId = objectIdSchema.parse(req.params.id);
  const { emoji } = chatReactionSchema.parse(req.body);
  const item = await FeatureItemModel.findOne({
    _id: itemId,
    coupleId: req.auth!.coupleId,
    type: 'chat',
    $or: [{ visibility: 'shared' }, { createdBy: req.auth!.userId }],
  });
  if (!item) throw new AppError(404, 'Message not found.');

  const payload = { ...(item.payload ?? {}) } as Record<string, unknown>;
  const reactions = typeof payload.reactions === 'object' && payload.reactions !== null && !Array.isArray(payload.reactions)
    ? { ...(payload.reactions as Record<string, unknown>) }
    : {};
  if (emoji) reactions[req.auth!.userId] = emoji;
  else delete reactions[req.auth!.userId];
  payload.reactions = reactions;
  item.payload = payload;
  item.markModified('payload');
  await item.save();
  res.json({ item: serializeFeature(item as FeatureLike, new Date(), req.auth!.userId) });
}

export async function markChatRead(req: Request, res: Response): Promise<void> {
  await assertChatUnlocked(req);
  await FeatureItemModel.updateMany(
    {
      coupleId: req.auth!.coupleId,
      type: 'chat',
      visibility: 'shared',
      createdBy: { $ne: req.auth!.userId },
      // Leave already-read messages untouched so they are not re-sent as changes.
      'payload.readBy': { $ne: req.auth!.userId },
    },
    { $addToSet: { 'payload.readBy': req.auth!.userId } },
  );
  res.status(204).send();
}


const chatPresenceSchema = z.object({ typing: z.boolean().default(false) });

export async function getChatPresence(req: Request, res: Response): Promise<void> {
  const now = new Date();
  await ChatPresenceModel.updateOne(
    { userId: req.auth!.userId },
    { $set: { coupleId: req.auth!.coupleId, lastSeenAt: now }, $setOnInsert: { typingUntil: null } },
    { upsert: true },
  );
  const partner = await ChatPresenceModel.findOne({ coupleId: req.auth!.coupleId, userId: { $ne: req.auth!.userId } }).lean();
  const lastSeenAt = partner?.lastSeenAt ?? null;
  const typingUntil = partner?.typingUntil ?? null;
  res.json({
    presence: {
      partnerUserId: partner?.userId.toString() ?? null,
      lastSeenAt: lastSeenAt?.toISOString() ?? null,
      typing: Boolean(typingUntil && typingUntil.getTime() > now.getTime()),
      online: Boolean(lastSeenAt && now.getTime() - lastSeenAt.getTime() < 15_000),
    },
  });
}

export async function updateChatPresence(req: Request, res: Response): Promise<void> {
  const input = chatPresenceSchema.parse(req.body);
  const now = new Date();
  const typingUntil = input.typing ? new Date(now.getTime() + 4_500) : null;
  await ChatPresenceModel.updateOne(
    { userId: req.auth!.userId },
    { $set: { coupleId: req.auth!.coupleId, lastSeenAt: now, typingUntil } },
    { upsert: true },
  );
  res.status(204).send();
}
