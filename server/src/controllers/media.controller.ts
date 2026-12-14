import type { Request, Response } from 'express';
import { z } from 'zod';
import { AppError } from '../lib/app-error.js';
import { assertChatUnlocked } from '../lib/chat-lock.js';
import { JournalEntryModel } from '../models/journal.model.js';
import { MediaAssetModel } from '../models/media-asset.model.js';
import { MemoryModel } from '../models/memory.model.js';
import {
  deleteMediaAssets,
  deleteStoredMedia,
  openStoredMediaStream,
  storeMediaBuffer,
  type MediaScope,
  type MediaStorageDriver,
  type MediaVisibility,
} from '../services/media.service.js';

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid media id.');
const listSchema = z.object({
  kind: z.enum(['image', 'video', 'audio']).optional(),
  limit: z.coerce.number().int().min(1).max(120).default(60),
});
const visibilitySchema = z.enum(['shared', 'private']);

const MIME_TYPES: Record<string, { kind: 'image' | 'video' | 'audio'; extension: string; maxBytes: number; folder: string }> = {
  'image/jpeg': { kind: 'image', extension: '.jpg', maxBytes: 15 * 1024 * 1024, folder: 'images' },
  'image/png': { kind: 'image', extension: '.png', maxBytes: 15 * 1024 * 1024, folder: 'images' },
  'image/webp': { kind: 'image', extension: '.webp', maxBytes: 15 * 1024 * 1024, folder: 'images' },
  'image/gif': { kind: 'image', extension: '.gif', maxBytes: 20 * 1024 * 1024, folder: 'images' },
  'image/heic': { kind: 'image', extension: '.heic', maxBytes: 15 * 1024 * 1024, folder: 'images' },
  'image/heif': { kind: 'image', extension: '.heif', maxBytes: 15 * 1024 * 1024, folder: 'images' },
  'video/mp4': { kind: 'video', extension: '.mp4', maxBytes: 80 * 1024 * 1024, folder: 'videos' },
  'video/webm': { kind: 'video', extension: '.webm', maxBytes: 80 * 1024 * 1024, folder: 'videos' },
  'video/quicktime': { kind: 'video', extension: '.mov', maxBytes: 80 * 1024 * 1024, folder: 'videos' },
  'audio/mpeg': { kind: 'audio', extension: '.mp3', maxBytes: 25 * 1024 * 1024, folder: 'audio' },
  'audio/mp4': { kind: 'audio', extension: '.m4a', maxBytes: 25 * 1024 * 1024, folder: 'audio' },
  'audio/webm': { kind: 'audio', extension: '.webm', maxBytes: 25 * 1024 * 1024, folder: 'audio' },
  'audio/wav': { kind: 'audio', extension: '.wav', maxBytes: 25 * 1024 * 1024, folder: 'audio' },
  'audio/ogg': { kind: 'audio', extension: '.ogg', maxBytes: 25 * 1024 * 1024, folder: 'audio' },
};

function cleanOriginalName(value: string | string[] | undefined): string {
  if (!value || Array.isArray(value)) return 'shared-media';
  let decoded = value;
  try { decoded = decodeURIComponent(value); } catch { decoded = value; }
  return decoded.replace(/[\r\n\0]/g, '').trim().slice(0, 240) || 'shared-media';
}

function ascii(buffer: Buffer, start: number, end: number): string {
  return buffer.subarray(start, end).toString('ascii');
}

function hasExpectedSignature(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 4) return false;
  if (mimeType === 'image/jpeg') return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (mimeType === 'image/png') return buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (mimeType === 'image/gif') return ascii(buffer, 0, 4) === 'GIF8';
  if (mimeType === 'image/webp') return buffer.length >= 12 && ascii(buffer, 0, 4) === 'RIFF' && ascii(buffer, 8, 12) === 'WEBP';
  if (mimeType === 'video/webm' || mimeType === 'audio/webm') return buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3;
  if (mimeType === 'audio/wav') return buffer.length >= 12 && ascii(buffer, 0, 4) === 'RIFF' && ascii(buffer, 8, 12) === 'WAVE';
  if (mimeType === 'audio/ogg') return ascii(buffer, 0, 4) === 'OggS';
  if (mimeType === 'audio/mpeg') return ascii(buffer, 0, 3) === 'ID3' || (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0);
  if (['video/mp4', 'video/quicktime', 'audio/mp4', 'image/heic', 'image/heif'].includes(mimeType)) return buffer.length >= 12 && ascii(buffer, 4, 8) === 'ftyp';
  return true;
}

function serializeMedia(asset: {
  _id: { toString(): string };
  scope: MediaScope;
  visibility: MediaVisibility;
  kind: 'image' | 'video' | 'audio';
  originalName: string;
  mimeType: string;
  size: number;
  createdBy: { toString(): string };
  createdAt: Date;
}) {
  return {
    id: asset._id.toString(),
    scope: asset.scope ?? 'chat',
    visibility: asset.visibility ?? 'shared',
    kind: asset.kind,
    originalName: asset.originalName,
    mimeType: asset.mimeType,
    size: asset.size,
    createdBy: asset.createdBy.toString(),
    createdAt: asset.createdAt,
  };
}

function requestedVisibility(req: Request, scope: MediaScope): MediaVisibility {
  if (scope === 'chat') return 'shared';
  const raw = String(req.headers['x-media-visibility'] ?? 'shared').toLowerCase();
  const parsed = visibilitySchema.safeParse(raw);
  if (!parsed.success) throw new AppError(400, 'Media visibility must be shared or private.');
  return parsed.data;
}

async function uploadScopedMedia(req: Request, res: Response, scope: MediaScope): Promise<void> {
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) throw new AppError(400, 'Choose a photo, video, or audio file to upload.');

  if (scope === 'chat') await assertChatUnlocked(req);

  const mimeType = String(req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
  const rule = MIME_TYPES[mimeType];
  if (!rule) throw new AppError(415, 'This media type is not supported. Use JPG, PNG, WEBP, GIF, MP4, MOV, WEBM, MP3, M4A, WAV or OGG.');
  if (scope === 'memory' && !['image', 'video'].includes(rule.kind)) throw new AppError(415, 'Memories accept photos and video.');
  if (scope === 'journal' && !['image', 'audio'].includes(rule.kind)) throw new AppError(415, 'Journal entries accept photos and voice notes.');
  if (scope === 'profile' && rule.kind !== 'image') throw new AppError(415, 'Profile photos must be images.');
  if (req.body.length > rule.maxBytes) {
    const maxMb = Math.round(rule.maxBytes / (1024 * 1024));
    throw new AppError(413, `${rule.kind === 'video' ? 'Video' : rule.kind === 'image' ? 'Image' : 'Audio'} files must be ${maxMb} MB or smaller.`);
  }
  if (!hasExpectedSignature(req.body, mimeType)) throw new AppError(415, 'The selected file does not match its media type.');

  const originalName = cleanOriginalName(req.headers['x-file-name']);
  const visibility = requestedVisibility(req, scope);
  const stored = await storeMediaBuffer({
    buffer: req.body,
    coupleId: req.auth!.coupleId,
    createdBy: req.auth!.userId,
    scope,
    kind: rule.kind,
    mimeType,
    originalName,
    extension: rule.extension,
    folder: rule.folder,
  });

  try {
    const asset = await MediaAssetModel.create({
      coupleId: req.auth!.coupleId,
      createdBy: req.auth!.userId,
      scope,
      visibility,
      kind: rule.kind,
      originalName,
      mimeType,
      size: req.body.length,
      storageDriver: stored.storageDriver,
      storageKey: stored.storageKey,
    });
    res.status(201).json({ media: serializeMedia(asset as never) });
  } catch (error) {
    await deleteStoredMedia(stored.storageDriver, stored.storageKey).catch(() => undefined);
    throw error;
  }
}

export async function uploadChatMedia(req: Request, res: Response): Promise<void> { await uploadScopedMedia(req, res, 'chat'); }
export async function uploadMemoryMedia(req: Request, res: Response): Promise<void> { await uploadScopedMedia(req, res, 'memory'); }
export async function uploadJournalMedia(req: Request, res: Response): Promise<void> { await uploadScopedMedia(req, res, 'journal'); }
export async function uploadProfileMedia(req: Request, res: Response): Promise<void> { await uploadScopedMedia(req, res, 'profile'); }
export async function uploadMagicMedia(req: Request, res: Response): Promise<void> { await uploadScopedMedia(req, res, 'magic'); }

export async function listChatMedia(req: Request, res: Response): Promise<void> {
  await assertChatUnlocked(req);
  const input = listSchema.parse(req.query);
  const query: Record<string, unknown> = { coupleId: req.auth!.coupleId, scope: 'chat' };
  if (input.kind) query.kind = input.kind;
  const items = await MediaAssetModel.find(query).sort({ createdAt: -1 }).limit(input.limit).lean();
  res.json({ items: items.map((item) => serializeMedia(item as never)) });
}

function parseRange(rangeHeader: string | undefined, size: number): { start: number; end: number } | null {
  if (!rangeHeader) return null;
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) throw new AppError(416, 'Invalid media range.');
  const rawStart = match[1];
  const rawEnd = match[2];
  let start: number;
  let end: number;
  if (!rawStart && rawEnd) {
    const suffix = Number(rawEnd);
    if (!Number.isFinite(suffix) || suffix <= 0) throw new AppError(416, 'Invalid media range.');
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(rawStart || 0);
    end = rawEnd ? Number(rawEnd) : size - 1;
  }
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end < start || start >= size) throw new AppError(416, 'Requested media range is not available.');
  return { start, end: Math.min(end, size - 1) };
}

export async function getMedia(req: Request, res: Response): Promise<void> {
  const id = objectIdSchema.parse(req.params.id);
  const asset = await MediaAssetModel.findOne({ _id: id, coupleId: req.auth!.coupleId }).select('+storageKey');
  if (!asset) throw new AppError(404, 'Media not found.');
  if ((asset.scope ?? 'chat') === 'chat') await assertChatUnlocked(req);

  if (asset.visibility === 'private' && asset.createdBy.toString() !== req.auth!.userId) {
    // A shared memory/journal is the source of truth for the partner's access.
    // This also repairs older records whose media visibility was saved as private
    // even though the containing entry was later changed to shared.
    const reference = `media:${id.toString()}`;
    const sharedReference = asset.scope === 'memory'
      ? await MemoryModel.exists({
        coupleId: req.auth!.coupleId,
        $and: [
          { $or: [{ visibility: 'shared' }, { visibility: { $exists: false } }] },
          { $or: [{ 'photos.url': reference }, { videoUrl: reference }] },
        ],
      })
      : asset.scope === 'journal'
        ? await JournalEntryModel.exists({
          coupleId: req.auth!.coupleId,
          $and: [
            { $or: [{ visibility: 'shared' }, { visibility: { $exists: false } }] },
            { $or: [{ 'photos.url': reference }, { voiceNoteUrl: reference }] },
          ],
        })
        : null;
    if (!sharedReference) throw new AppError(404, 'Media not found.');
  }

  const range = parseRange(req.headers.range, asset.size);
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('Content-Type', asset.mimeType);
  res.setHeader('Content-Disposition', 'inline');
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (range) {
    const length = range.end - range.start + 1;
    res.status(206);
    res.setHeader('Content-Range', `bytes ${range.start}-${range.end}/${asset.size}`);
    res.setHeader('Content-Length', String(length));
    const stream = openStoredMediaStream(asset.storageDriver as MediaStorageDriver | undefined, asset.storageKey, { start: range.start, endExclusive: range.end + 1 });
    stream.once('error', (error) => { console.error('Media stream error:', error); if (!res.headersSent) res.status(404).end(); else res.destroy(error as Error); });
    stream.pipe(res);
    return;
  }

  res.setHeader('Content-Length', String(asset.size));
  const stream = openStoredMediaStream(asset.storageDriver as MediaStorageDriver | undefined, asset.storageKey);
  stream.once('error', (error) => { console.error('Media stream error:', error); if (!res.headersSent) res.status(404).end(); else res.destroy(error as Error); });
  stream.pipe(res);
}

export async function updateMediaVisibility(req: Request, res: Response): Promise<void> {
  const id = objectIdSchema.parse(req.params.id);
  const input = z.object({ visibility: visibilitySchema }).parse(req.body);
  const asset = await MediaAssetModel.findOneAndUpdate(
    { _id: id, coupleId: req.auth!.coupleId, createdBy: req.auth!.userId, scope: { $ne: 'chat' } },
    { $set: { visibility: input.visibility } },
    { returnDocument: 'after' },
  );
  if (!asset) throw new AppError(404, 'Media not found.');
  res.json({ media: serializeMedia(asset as never) });
}

export async function deleteMedia(req: Request, res: Response): Promise<void> {
  const id = objectIdSchema.parse(req.params.id);
  const asset = await MediaAssetModel.findOne({ _id: id, coupleId: req.auth!.coupleId, createdBy: req.auth!.userId }).select('+storageKey');
  if (!asset) throw new AppError(404, 'Media not found.');
  if ((asset.scope ?? 'chat') === 'chat') await assertChatUnlocked(req);
  await deleteMediaAssets([asset._id.toString()], req.auth!.coupleId, req.auth!.userId);
  res.status(204).send();
}
