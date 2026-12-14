import bcrypt from 'bcrypt';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { AppError } from '../lib/app-error.js';
import { createChatUnlockToken, isChatUnlocked } from '../lib/chat-lock.js';
import { CoupleModel } from '../models/couple.model.js';
import { UserModel } from '../models/user.model.js';
import { MemoryModel } from '../models/memory.model.js';
import { JournalEntryModel } from '../models/journal.model.js';
import { FeatureItemModel } from '../models/feature-item.model.js';
import { MediaAssetModel } from '../models/media-asset.model.js';
import { AuthSessionModel } from '../models/auth-session.model.js';
import { ChatPresenceModel } from '../models/chat-presence.model.js';
import { deleteAllMediaForCouple, deleteAllMediaForUser, deleteMediaReferences, mediaIdFromReference, validateAndSyncMediaReferences } from '../services/media.service.js';

const settingsSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  nickname: z.string().trim().max(50).nullable().optional(),
  bio: z.string().trim().max(280).nullable().optional(),
  profilePhoto: z.string().trim().max(2_048).refine((value) => /^media:[a-f\d]{24}$/i.test(value) || /^https?:\/\//i.test(value), 'Use an uploaded profile photo or a valid http/https URL.').nullable().optional(),
  preferences: z.record(z.string(), z.unknown()).optional(),
  relationshipStartDate: z.string().datetime().nullable().optional(),
  homeMessage: z.string().trim().max(500).nullable().optional(),
});

const chatLockSchema = z.object({ pin: z.string().regex(/^\d{4,8}$/, 'Use a 4–8 digit PIN.') });
const passwordConfirmSchema = z.object({ currentPassword: z.string().min(1).max(128) });
const setChatLockSchema = chatLockSchema.extend(passwordConfirmSchema.shape);

export async function getSettings(req: Request, res: Response): Promise<void> {
  const [user, couple, partner] = await Promise.all([
    UserModel.findById(req.auth!.userId).select('+chatLockHash +recoveryCodeHash'),
    CoupleModel.findById(req.auth!.coupleId).select('relationshipStartDate homeMessage'),
    UserModel.findOne({ coupleId: req.auth!.coupleId, _id: { $ne: req.auth!.userId } }).select('name nickname bio profilePhoto role').lean(),
  ]);
  if (!user || !couple) throw new AppError(404, 'Your relationship space is not available.');

  res.json({
    settings: {
      profile: {
        name: user.name,
        nickname: user.nickname,
        bio: user.bio,
        profilePhoto: user.profilePhoto,
      },
      partner: partner ? {
        id: partner._id.toString(),
        name: partner.name,
        nickname: partner.nickname ?? null,
        bio: partner.bio ?? null,
        profilePhoto: partner.profilePhoto ?? null,
        role: partner.role,
      } : null,
      preferences: user.preferences ?? {},
      relationship: {
        relationshipStartDate: couple.relationshipStartDate?.toISOString() ?? null,
        homeMessage: couple.homeMessage,
      },
      security: {
        chatLockEnabled: Boolean(user.chatLockHash),
        hasRecoveryCode: Boolean(user.recoveryCodeHash),
      },
    },
  });
}

export async function updateSettings(req: Request, res: Response): Promise<void> {
  const input = settingsSchema.parse(req.body);
  const user = await UserModel.findById(req.auth!.userId);
  const couple = await CoupleModel.findById(req.auth!.coupleId);
  if (!user || !couple) throw new AppError(404, 'Your relationship space is not available.');

  const previousProfilePhoto = user.profilePhoto;
  if (input.profilePhoto !== undefined && input.profilePhoto) {
    await validateAndSyncMediaReferences({
      references: [input.profilePhoto],
      coupleId: req.auth!.coupleId,
      createdBy: req.auth!.userId,
      scope: 'profile',
      visibility: 'shared',
      allowedKinds: ['image'],
    });
  }

  if (input.name !== undefined) user.name = input.name;
  if (input.nickname !== undefined) user.nickname = input.nickname;
  if (input.bio !== undefined) user.bio = input.bio;
  if (input.profilePhoto !== undefined) user.profilePhoto = input.profilePhoto;
  if (input.preferences !== undefined) user.preferences = { ...((user.preferences ?? {}) as Record<string, unknown>), ...input.preferences };
  if (input.relationshipStartDate !== undefined) {
    couple.relationshipStartDate = input.relationshipStartDate ? new Date(input.relationshipStartDate) : null;
  }
  if (input.homeMessage !== undefined) couple.homeMessage = input.homeMessage;

  await Promise.all([user.save(), couple.save()]);
  if (input.profilePhoto !== undefined && previousProfilePhoto && previousProfilePhoto !== input.profilePhoto && mediaIdFromReference(previousProfilePhoto)) {
    await deleteMediaReferences([previousProfilePhoto], req.auth!.coupleId, req.auth!.userId).catch(() => undefined);
  }
  res.json({ ok: true });
}

export async function setChatLock(req: Request, res: Response): Promise<void> {
  const { pin, currentPassword } = setChatLockSchema.parse(req.body);
  await verifyCurrentPassword(req.auth!.userId, currentPassword);
  const hash = await bcrypt.hash(pin, env.BCRYPT_SALT_ROUNDS);
  const user = await UserModel.findByIdAndUpdate(req.auth!.userId, { $set: { chatLockHash: hash } });
  if (!user) throw new AppError(404, 'Your account is not available.');
  res.status(204).send();
}

export async function clearChatLock(req: Request, res: Response): Promise<void> {
  const { currentPassword } = passwordConfirmSchema.parse(req.body);
  await verifyCurrentPassword(req.auth!.userId, currentPassword);
  const user = await UserModel.findByIdAndUpdate(req.auth!.userId, { $set: { chatLockHash: null } });
  if (!user) throw new AppError(404, 'Your account is not available.');
  res.status(204).send();
}

export async function verifyChatLock(req: Request, res: Response): Promise<void> {
  const { pin } = chatLockSchema.parse(req.body);
  const user = await UserModel.findById(req.auth!.userId).select('+chatLockHash');
  if (!user?.chatLockHash || !(await bcrypt.compare(pin, user.chatLockHash))) {
    throw new AppError(403, 'Incorrect Chat Lock PIN.');
  }
  res.json({ ok: true, unlockToken: createChatUnlockToken(req.auth!.userId, req.auth!.token.sid, user.chatLockHash) });
}


export async function exportMyData(req: Request, res: Response): Promise<void> {
  const now = new Date();
  const [user, partner, couple, memories, journal, features, media] = await Promise.all([
    UserModel.findById(req.auth!.userId).select('name email profilePhoto nickname bio preferences role coupleId createdAt updatedAt').lean(),
    UserModel.findOne({ coupleId: req.auth!.coupleId, _id: { $ne: req.auth!.userId } }).select('name nickname bio profilePhoto role createdAt').lean(),
    CoupleModel.findById(req.auth!.coupleId).select('relationshipStartDate homeMessage createdAt updatedAt').lean(),
    MemoryModel.find({ coupleId: req.auth!.coupleId, $or: [{ visibility: 'shared' }, { createdBy: req.auth!.userId }] }).sort({ date: -1 }).lean(),
    JournalEntryModel.find({ coupleId: req.auth!.coupleId, $or: [{ visibility: 'shared' }, { createdBy: req.auth!.userId }] }).sort({ date: -1 }).lean(),
    FeatureItemModel.find({ coupleId: req.auth!.coupleId, $or: [{ visibility: 'shared' }, { createdBy: req.auth!.userId }] }).sort({ createdAt: -1 }).lean(),
    MediaAssetModel.find({ coupleId: req.auth!.coupleId, $or: [{ visibility: 'shared' }, { visibility: { $exists: false } }, { createdBy: req.auth!.userId }] }).select('-storageKey').sort({ createdAt: -1 }).lean(),
  ]);
  if (!user || !couple) throw new AppError(404, 'Your relationship space is not available.');

  const chatUnlocked = await isChatUnlocked(req);
  const exportableFeatures = chatUnlocked ? features : features.filter((item) => item.type !== 'chat');
  const exportableMedia = chatUnlocked ? media : media.filter((item) => (item.scope ?? 'chat') !== 'chat');

  const safeFeatures = exportableFeatures.map((item) => {
    if (item.type !== 'surprise' || item.createdBy.toString() === req.auth!.userId) return item;
    const payload = { ...(item.payload ?? {}) } as Record<string, unknown>;
    const openedBy = Array.isArray(payload.openedBy) ? payload.openedBy.map(String) : [];
    const lockedForViewer = Boolean(item.unlockAt && item.unlockAt.getTime() > now.getTime());
    const sealedForViewer = payload.sealed === true && !openedBy.includes(req.auth!.userId);
    if (!lockedForViewer && !sealedForViewer) return item;
    return {
      ...item,
      title: lockedForViewer ? 'Locked surprise' : item.title,
      payload: lockedForViewer ? {} : {
        variant: payload.variant ?? 'surprise',
        condition: payload.condition ?? null,
        teaser: payload.teaser ?? 'A sealed little something is waiting for you.',
        sealed: true,
      },
    };
  });

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="anvivv-export-${now.toISOString().slice(0, 10)}.json"`);
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    exportedAt: now.toISOString(),
    chatIncluded: chatUnlocked,
    note: 'This export contains data visible to this account. Chat is left out while Chat Lock is locked. Password hashes, Chat Lock hashes, reset tokens, JWT secrets and raw storage keys are never exported.',
    account: user,
    partner,
    relationship: couple,
    memories,
    journal,
    features: safeFeatures,
    media: exportableMedia,
  });
}



function collectMagicMediaIds(value: unknown, out = new Set<string>()): string[] {
  if (typeof value === 'string') {
    const match = /^media:([a-f\d]{24})$/i.exec(value.trim());
    if (match) out.add(match[1]);
  } else if (Array.isArray(value)) value.forEach((entry) => collectMagicMediaIds(entry, out));
  else if (value && typeof value === 'object') Object.values(value as Record<string, unknown>).forEach((entry) => collectMagicMediaIds(entry, out));
  return [...out];
}

export async function resetPartnerGiftExperience(req: Request, res: Response): Promise<void> {
  const owner = await UserModel.findById(req.auth!.userId).select('role');
  if (!owner || owner.role !== 'owner') throw new AppError(403, 'Only the relationship owner can reset the partner gift preview.');

  const partner = await UserModel.findOne({ coupleId: req.auth!.coupleId, _id: { $ne: req.auth!.userId } });
  if (!partner) throw new AppError(404, 'The partner account has not been created yet.');

  const preferences = { ...((partner.preferences ?? {}) as Record<string, unknown>) };
  delete preferences.magicIntroSeenAt;
  delete preferences.magicHuntFound;
  partner.preferences = preferences;

  const sealed = await FeatureItemModel.find({
    coupleId: req.auth!.coupleId,
    type: 'surprise',
    createdBy: req.auth!.userId,
    'payload.sealed': true,
  });

  const mediaIds = new Set<string>();
  for (const item of sealed) {
    const payload = { ...(item.payload ?? {}) } as Record<string, unknown>;
    const openedBy = Array.isArray(payload.openedBy) ? payload.openedBy.map(String).filter((id) => id !== partner._id.toString()) : [];
    payload.openedBy = openedBy;
    if (!openedBy.length) delete payload.lastOpenedAt;
    item.payload = payload;
    item.markModified('payload');
    collectMagicMediaIds(payload).forEach((id) => mediaIds.add(id));
  }

  await Promise.all([partner.save(), ...sealed.map((item) => item.save())]);
  if (mediaIds.size) {
    await MediaAssetModel.updateMany(
      { _id: { $in: [...mediaIds] }, coupleId: req.auth!.coupleId, createdBy: req.auth!.userId, scope: 'magic' },
      { $set: { visibility: 'private' } },
    );
  }

  res.json({ ok: true, reset: { intro: true, hunt: true, sealedSurprises: sealed.length } });
}

const deleteAccountSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  confirmation: z.literal('DELETE MY ACCOUNT'),
});
const deleteWorldSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  confirmation: z.literal('DELETE OUR WORLD'),
});

async function verifyCurrentPassword(userId: string, password: string) {
  const user = await UserModel.findById(userId).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw new AppError(403, 'Current password is incorrect.');
  return user;
}

export async function deleteMyAccount(req: Request, res: Response): Promise<void> {
  const input = deleteAccountSchema.parse(req.body);
  const user = await verifyCurrentPassword(req.auth!.userId, input.currentPassword);
  const couple = await CoupleModel.findById(req.auth!.coupleId);
  if (!couple) throw new AppError(404, 'Your relationship space is not available.');

  const partner = await UserModel.findOne({ coupleId: couple._id, _id: { $ne: user._id } });
  const featured = couple.featuredMemoryId ? await MemoryModel.findById(couple.featuredMemoryId).select('createdBy').lean() : null;

  await deleteAllMediaForUser(user._id.toString(), couple._id.toString());
  await Promise.all([
    MemoryModel.deleteMany({ coupleId: couple._id, createdBy: user._id }),
    JournalEntryModel.deleteMany({ coupleId: couple._id, createdBy: user._id }),
    FeatureItemModel.deleteMany({ coupleId: couple._id, createdBy: user._id }),
    AuthSessionModel.deleteMany({ userId: user._id }),
    ChatPresenceModel.deleteMany({ userId: user._id }),
    MemoryModel.updateMany(
      { coupleId: couple._id },
      { $pull: { reactions: { userId: user._id }, comments: { userId: user._id } } },
    ),
    FeatureItemModel.updateMany(
      { coupleId: couple._id, type: 'chat' },
      { $unset: { [`payload.reactions.${user._id.toString()}`]: '' } },
    ),
  ]);

  if (featured?.createdBy.toString() === user._id.toString()) couple.featuredMemoryId = null;
  couple.memberIds = couple.memberIds.filter((id) => id.toString() !== user._id.toString());

  if (partner) {
    partner.role = 'owner';
    await Promise.all([partner.save(), couple.save(), UserModel.deleteOne({ _id: user._id })]);
  } else {
    await Promise.all([
      UserModel.deleteOne({ _id: user._id }),
      CoupleModel.deleteOne({ _id: couple._id }),
      MemoryModel.deleteMany({ coupleId: couple._id }),
      JournalEntryModel.deleteMany({ coupleId: couple._id }),
      FeatureItemModel.deleteMany({ coupleId: couple._id }),
    ]);
  }

  res.status(204).send();
}

export async function deleteEntireWorld(req: Request, res: Response): Promise<void> {
  const input = deleteWorldSchema.parse(req.body);
  if (req.auth!.role !== 'owner') throw new AppError(403, 'Only the owner can delete the entire relationship space.');
  await verifyCurrentPassword(req.auth!.userId, input.currentPassword);
  const coupleId = req.auth!.coupleId;
  const users = await UserModel.find({ coupleId }).select('_id').lean();
  const userIds = users.map((user) => user._id);

  await deleteAllMediaForCouple(coupleId);
  await Promise.all([
    MemoryModel.deleteMany({ coupleId }),
    JournalEntryModel.deleteMany({ coupleId }),
    FeatureItemModel.deleteMany({ coupleId }),
    AuthSessionModel.deleteMany({ coupleId }),
    ChatPresenceModel.deleteMany({ coupleId }),
    UserModel.deleteMany({ _id: { $in: userIds } }),
    CoupleModel.deleteOne({ _id: coupleId }),
  ]);
  res.status(204).send();
}
