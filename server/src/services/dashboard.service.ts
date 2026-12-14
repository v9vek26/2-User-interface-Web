import { AppError } from '../lib/app-error.js';
import { CoupleModel } from '../models/couple.model.js';
import { featuredMemoryForCouple, latestMemoryForCouple, onThisDayMemoriesForCouple, randomMemoryForCouple, visibleMemoryFilter } from './memory.service.js';
import { latestVisibleJournal } from './journal.service.js';
import { MemoryModel } from '../models/memory.model.js';
import { FeatureItemModel } from '../models/feature-item.model.js';
import { JournalEntryModel } from '../models/journal.model.js';
import { UserModel } from '../models/user.model.js';

type CoupleFields = { relationshipStartDate: Date | null; homeMessage: string | null; featuredMemoryId: { toString(): string } | null };

async function coupleForDashboard(coupleId: string): Promise<CoupleFields> {
  const couple = await CoupleModel.findById(coupleId).select('relationshipStartDate homeMessage featuredMemoryId').lean<CoupleFields | null>();
  if (!couple) throw new AppError(403, 'Your relationship space is not available.');
  return couple;
}

function daysBetween(start: Date | null, now = new Date()): number {
  if (!start) return 0;
  const ms = now.getTime() - start.getTime();
  return Math.max(0, Math.floor(ms / 86_400_000));
}

export async function getDashboardOverview(coupleId: string, userId: string) {
  const couple = await coupleForDashboard(coupleId);
  const visibleFeature = { coupleId, $or: [{ visibility: 'shared' as const }, { createdBy: userId }] };
  const [latestMemory, featuredMemory, latestJournal, memoryCount, journalCount, bucketCount, songCount, placeCount, upcomingDate, partner] = await Promise.all([
    latestMemoryForCouple(coupleId, userId),
    featuredMemoryForCouple(coupleId, userId),
    latestVisibleJournal(coupleId, userId),
    MemoryModel.countDocuments(visibleMemoryFilter(coupleId, userId)),
    JournalEntryModel.countDocuments({ coupleId, $or: [{ visibility: 'shared' as const }, { createdBy: userId }] }),
    FeatureItemModel.countDocuments({ ...visibleFeature, type: 'bucket', 'payload.completed': { $ne: true } }),
    FeatureItemModel.countDocuments({ ...visibleFeature, type: 'song' }),
    FeatureItemModel.countDocuments({ ...visibleFeature, type: 'place' }),
    FeatureItemModel.findOne({ ...visibleFeature, type: 'date', 'payload.date': { $gte: new Date().toISOString().slice(0, 10) } }).sort({ 'payload.date': 1 }).lean(),
    UserModel.findOne({ coupleId, _id: { $ne: userId } }).select('name nickname profilePhoto bio').lean(),
  ]);

  return {
    relationship: {
      startDate: couple.relationshipStartDate?.toISOString() ?? null,
      totalDays: daysBetween(couple.relationshipStartDate),
    },
    partner: partner ? {
      id: partner._id.toString(),
      name: partner.name,
      nickname: partner.nickname ?? null,
      profilePhoto: partner.profilePhoto ?? null,
      bio: partner.bio ?? null,
    } : null,
    homeMessage: couple.homeMessage,
    summaries: {
      latestMemory,
      latestJournal,
      upcomingImportantDate: upcomingDate ? { title: upcomingDate.title, date: upcomingDate.payload?.date ?? null } : null,
      bucketList: { remaining: bucketCount },
      featuredMemory,
    },
    stats: {
      memoryCount,
      journalCount,
      bucketRemaining: bucketCount,
      songCount,
      placeCount,
      daysTogether: daysBetween(couple.relationshipStartDate),
    },
  };
}

export async function getRandomMemory(coupleId: string, userId: string) {
  await coupleForDashboard(coupleId);
  return { memory: await randomMemoryForCouple(coupleId, userId) };
}

export async function getOnThisDay(coupleId: string, userId: string, date: Date) {
  await coupleForDashboard(coupleId);
  return { month: date.getUTCMonth() + 1, day: date.getUTCDate(), items: await onThisDayMemoriesForCouple(coupleId, userId, date) };
}
