import { connectToDatabase, disconnectFromDatabase } from '../config/database.js';
import { MediaAssetModel } from '../models/media-asset.model.js';
import { deleteStoredMedia, readLocalMedia, storeMediaBuffer } from '../services/media.service.js';

const extensionByMime: Record<string, string> = {
  'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif', 'image/heic': '.heic', 'image/heif': '.heif',
  'video/mp4': '.mp4', 'video/webm': '.webm', 'video/quicktime': '.mov',
  'audio/mpeg': '.mp3', 'audio/mp4': '.m4a', 'audio/webm': '.webm', 'audio/wav': '.wav', 'audio/ogg': '.ogg',
};

const folderByKind = { image: 'images', video: 'videos', audio: 'audio' } as const;

async function run(): Promise<void> {
  await connectToDatabase();
  const assets = await MediaAssetModel.find({ $or: [{ storageDriver: 'local' }, { storageDriver: { $exists: false } }] }).select('+storageKey');
  console.info(`Found ${assets.length} local media asset(s) to migrate.`);

  let migrated = 0;
  let skipped = 0;
  for (const asset of assets) {
    try {
      const oldKey = asset.storageKey;
      const buffer = await readLocalMedia(oldKey);
      const stored = await storeMediaBuffer({
        buffer,
        coupleId: asset.coupleId.toString(),
        createdBy: asset.createdBy.toString(),
        scope: (asset.scope ?? 'chat') as 'chat' | 'memory' | 'journal' | 'profile' | 'magic',
        kind: asset.kind,
        mimeType: asset.mimeType,
        originalName: asset.originalName,
        extension: extensionByMime[asset.mimeType] ?? '',
        folder: folderByKind[asset.kind],
        driver: 'gridfs',
      });

      asset.storageDriver = 'gridfs';
      asset.storageKey = stored.storageKey;
      await asset.save();
      await deleteStoredMedia('local', oldKey).catch(() => undefined);
      migrated += 1;
      console.info(`Migrated ${asset._id.toString()} (${asset.originalName})`);
    } catch (error) {
      skipped += 1;
      console.error(`Skipped ${asset._id.toString()} (${asset.originalName}):`, error instanceof Error ? error.message : error);
    }
  }

  console.info(`Media migration complete. Migrated: ${migrated}. Skipped: ${skipped}.`);
  await disconnectFromDatabase();
}

run().catch(async (error) => {
  console.error('Media migration failed:', error);
  await disconnectFromDatabase().catch(() => undefined);
  process.exit(1);
});
