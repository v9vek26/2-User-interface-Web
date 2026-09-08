import { createReadStream } from 'node:fs';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { AppError } from '../lib/app-error.js';
import { MediaAssetModel } from '../models/media-asset.model.js';

export type MediaStorageDriver = 'local' | 'gridfs';
export type MediaKind = 'image' | 'video' | 'audio';
export type MediaScope = 'chat' | 'memory' | 'journal' | 'profile' | 'magic';
export type MediaVisibility = 'shared' | 'private';

export const mediaRoot = fileURLToPath(new URL('../../uploads/', import.meta.url));

export function absoluteMediaPath(storageKey: string): string {
  const resolved = path.resolve(mediaRoot, storageKey);
  const root = path.resolve(mediaRoot) + path.sep;
  if (!resolved.startsWith(root)) throw new Error('Invalid media storage path.');
  return resolved;
}

function gridFsBucket(): InstanceType<typeof mongoose.mongo.GridFSBucket> {
  const database = mongoose.connection.db;
  if (!database) throw new Error('MongoDB is not connected.');
  return new mongoose.mongo.GridFSBucket(database, { bucketName: env.MEDIA_GRIDFS_BUCKET });
}

function gridFsObjectId(storageKey: string): InstanceType<typeof mongoose.mongo.ObjectId> {
  if (!mongoose.mongo.ObjectId.isValid(storageKey)) throw new Error('Invalid GridFS media key.');
  return new mongoose.mongo.ObjectId(storageKey);
}

export function activeMediaStorageDriver(): MediaStorageDriver {
  return env.MEDIA_STORAGE_DRIVER;
}

export async function storeMediaBuffer(input: {
  buffer: Buffer;
  coupleId: string;
  createdBy: string;
  scope: MediaScope;
  kind: MediaKind;
  mimeType: string;
  originalName: string;
  extension: string;
  folder: string;
  driver?: MediaStorageDriver;
}): Promise<{ storageDriver: MediaStorageDriver; storageKey: string }> {
  const driver = input.driver ?? activeMediaStorageDriver();

  if (driver === 'local') {
    const storageKey = path.posix.join(input.coupleId, input.scope, input.folder, `${randomUUID()}${input.extension}`);
    const absolutePath = absoluteMediaPath(storageKey);
    await mkdir(path.dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, input.buffer);
    return { storageDriver: 'local', storageKey };
  }

  const bucket = gridFsBucket();
  const upload = bucket.openUploadStream(`${randomUUID()}${input.extension}`, {
    metadata: {
      coupleId: input.coupleId,
      createdBy: input.createdBy,
      scope: input.scope,
      kind: input.kind,
      mimeType: input.mimeType,
      originalName: input.originalName,
    },
  });

  await new Promise<void>((resolve, reject) => {
    upload.once('error', reject);
    upload.once('finish', () => resolve());
    upload.end(input.buffer);
  });

  return { storageDriver: 'gridfs', storageKey: upload.id.toString() };
}

export async function deleteStoredMedia(storageDriver: MediaStorageDriver | undefined, storageKey: string): Promise<void> {
  const driver = storageDriver ?? 'local';
  if (driver === 'gridfs') {
    const bucket = gridFsBucket();
    await bucket.delete(gridFsObjectId(storageKey));
    return;
  }
  await unlink(absoluteMediaPath(storageKey));
}

export function openStoredMediaStream(
  storageDriver: MediaStorageDriver | undefined,
  storageKey: string,
  options?: { start?: number; endExclusive?: number },
): NodeJS.ReadableStream {
  const driver = storageDriver ?? 'local';
  if (driver === 'gridfs') {
    const bucket = gridFsBucket();
    const range = options?.start !== undefined || options?.endExclusive !== undefined
      ? { start: options?.start, end: options?.endExclusive }
      : undefined;
    return bucket.openDownloadStream(gridFsObjectId(storageKey), range);
  }

  const streamOptions: { start?: number; end?: number } = {};
  if (options?.start !== undefined) streamOptions.start = options.start;
  if (options?.endExclusive !== undefined) streamOptions.end = Math.max(options.endExclusive - 1, options.start ?? 0);
  return createReadStream(absoluteMediaPath(storageKey), streamOptions);
}

export async function readLocalMedia(storageKey: string): Promise<Buffer> {
  return readFile(absoluteMediaPath(storageKey));
}

export async function deleteMediaAssets(ids: string[], coupleId: string, createdBy: string): Promise<void> {
  if (ids.length === 0) return;
  const assets = await MediaAssetModel.find({ _id: { $in: ids }, coupleId, createdBy }).select('+storageKey');
  await Promise.allSettled(assets.map((asset) => deleteStoredMedia(asset.storageDriver as MediaStorageDriver | undefined, asset.storageKey)));
  await MediaAssetModel.deleteMany({ _id: { $in: assets.map((asset) => asset._id) }, coupleId, createdBy });
}

const mediaReferencePattern = /^media:([a-f\d]{24})$/i;

export function mediaIdFromReference(value: string | null | undefined): string | null {
  if (!value) return null;
  return mediaReferencePattern.exec(value.trim())?.[1] ?? null;
}

export function mediaIdsFromReferences(values: Array<string | null | undefined>): string[] {
  return [...new Set(values.map(mediaIdFromReference).filter((value): value is string => Boolean(value)))];
}

export async function validateAndSyncMediaReferences(input: {
  references: Array<string | null | undefined>;
  coupleId: string;
  createdBy: string;
  scope: Exclude<MediaScope, 'chat'>;
  visibility: MediaVisibility;
  allowedKinds: MediaKind[];
}): Promise<void> {
  const ids = mediaIdsFromReferences(input.references);
  if (ids.length === 0) return;
  const assets = await MediaAssetModel.find({
    _id: { $in: ids },
    coupleId: input.coupleId,
    createdBy: input.createdBy,
    scope: input.scope,
    kind: { $in: input.allowedKinds },
  }).select('_id');
  if (assets.length !== ids.length) throw new AppError(400, 'One or more uploaded media files are unavailable. Please choose them again.');
  await MediaAssetModel.updateMany(
    { _id: { $in: ids }, coupleId: input.coupleId, createdBy: input.createdBy, scope: input.scope },
    { $set: { visibility: input.visibility } },
  );
}

export async function deleteMediaReferences(
  references: Array<string | null | undefined>,
  coupleId: string,
  createdBy: string,
): Promise<void> {
  const ids = mediaIdsFromReferences(references);
  if (ids.length) await deleteMediaAssets(ids, coupleId, createdBy);
}


export async function deleteAllMediaForCouple(coupleId: string): Promise<void> {
  const assets = await MediaAssetModel.find({ coupleId }).select('+storageKey');
  await Promise.allSettled(assets.map((asset) => deleteStoredMedia(asset.storageDriver as MediaStorageDriver | undefined, asset.storageKey)));
  await MediaAssetModel.deleteMany({ coupleId });
}

export async function deleteAllMediaForUser(userId: string, coupleId: string): Promise<void> {
  const assets = await MediaAssetModel.find({ coupleId, createdBy: userId }).select('+storageKey');
  await Promise.allSettled(assets.map((asset) => deleteStoredMedia(asset.storageDriver as MediaStorageDriver | undefined, asset.storageKey)));
  await MediaAssetModel.deleteMany({ coupleId, createdBy: userId });
}
