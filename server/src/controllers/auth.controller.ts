import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcrypt';
import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { env } from '../config/env.js';
import { AppError } from '../lib/app-error.js';
import { createAccessToken, verifyAccessToken } from '../lib/auth-token.js';
import { CoupleModel, type Couple } from '../models/couple.model.js';
import { AuthSessionModel } from '../models/auth-session.model.js';
import { RevokedTokenModel } from '../models/revoked-token.model.js';
import { UserModel, type User, type UserRole } from '../models/user.model.js';

const passwordSchema = z.string().min(12, 'Password must be at least 12 characters.').max(128);
const registrationSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: passwordSchema,
  inviteCode: z.string().trim().min(1),
});
const loginSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(1).max(128),
});

function inviteCodeMatches(candidate: string): boolean {
  const expected = Buffer.from(env.COUPLE_INVITE_CODE, 'utf8');
  const received = Buffer.from(candidate, 'utf8');
  return expected.length === received.length && timingSafeEqual(expected, received);
}

function inviteCodeFingerprint(): string {
  return createHash('sha256').update(env.COUPLE_INVITE_CODE).digest('hex');
}

function serializeUser(user: User & { _id: mongoose.Types.ObjectId }) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    profilePhoto: user.profilePhoto,
    nickname: user.nickname,
    bio: user.bio,
    preferences: user.preferences ?? {},
    role: user.role,
    coupleId: user.coupleId.toString(),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function requestIp(request: Request): string | null {
  const forwarded = request.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) return forwarded.split(',')[0]?.trim().slice(0, 120) || null;
  return request.ip?.slice(0, 120) ?? null;
}

async function authenticationResponse(request: Request, user: User & { _id: mongoose.Types.ObjectId }) {
  const sessionId = randomUUID();
  const token = createAccessToken({
    id: user._id.toString(),
    coupleId: user.coupleId.toString(),
    role: user.role,
    tokenVersion: user.tokenVersion ?? 0,
    sessionId,
  });
  const payload = verifyAccessToken(token);
  await AuthSessionModel.create({
    sessionId,
    userId: user._id,
    coupleId: user.coupleId,
    userAgent: String(request.headers['user-agent'] ?? '').slice(0, 500) || null,
    ip: requestIp(request),
    lastSeenAt: new Date(),
    expiresAt: new Date((payload.exp ?? Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60) * 1_000),
  });
  return { token, user: serializeUser(user) };
}

function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}

async function getOrCreateCouple(provisioningKey: string): Promise<Couple & { _id: mongoose.Types.ObjectId }> {
  const existing = await CoupleModel.findOne({ provisioningKey });
  if (existing) return existing;

  try {
    return await CoupleModel.create({ memberIds: [], provisioningKey });
  } catch (error) {
    // A second registration may have created the shared couple between the
    // find and create above. The unique provisioning key lets us recover.
    if (!isDuplicateKeyError(error)) throw error;
    const couple = await CoupleModel.findOne({ provisioningKey });
    if (!couple) throw error;
    return couple;
  }
}

export async function register(request: Request, response: Response): Promise<void> {
  const input = registrationSchema.parse(request.body);

  if (!inviteCodeMatches(input.inviteCode)) {
    throw new AppError(403, 'A valid private invite code is required.');
  }

  const existingUser = await UserModel.exists({ email: input.email });
  if (existingUser) {
    throw new AppError(409, 'An account already exists for this email address.');
  }

  const couple = await getOrCreateCouple(inviteCodeFingerprint());
  const userId = new mongoose.Types.ObjectId();

  // Reserve one of the two relationship slots with a single-document atomic
  // update. This works on MongoDB Atlas, replica sets, and a normal standalone
  // local MongoDB server, so local development does not require transactions.
  const reservedCouple = await CoupleModel.findOneAndUpdate(
    { _id: couple._id, 'memberIds.1': { $exists: false } },
    { $push: { memberIds: userId } },
    { new: true },
  );

  if (!reservedCouple) {
    throw new AppError(403, 'This private relationship space already has two members.');
  }

  const role: UserRole = reservedCouple.memberIds[0]?.toString() === userId.toString() ? 'owner' : 'partner';

  try {
    const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_SALT_ROUNDS);
    const user = await UserModel.create({
      _id: userId,
      name: input.name,
      email: input.email,
      passwordHash,
      role,
      coupleId: reservedCouple._id,
    });

    response.status(201).json(await authenticationResponse(request, user));
  } catch (error) {
    // Compensate if user creation fails after a slot has been reserved.
    await Promise.allSettled([
      CoupleModel.updateOne({ _id: reservedCouple._id }, { $pull: { memberIds: userId } }),
      UserModel.deleteOne({ _id: userId }),
      AuthSessionModel.deleteMany({ userId }),
    ]).then((results) => {
      for (const result of results) if (result.status === 'rejected') console.error('Unable to fully roll back registration:', result.reason);
    });

    if (isDuplicateKeyError(error)) {
      throw new AppError(409, 'An account already exists for this email address.');
    }
    throw error;
  }
}

const forgotPasswordSchema = z.object({ email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()) });
const resetPasswordSchema = z.object({ token: z.string().min(20), password: passwordSchema });

export async function forgotPassword(request: Request, response: Response): Promise<void> {
  const input = forgotPasswordSchema.parse(request.body);
  const user = await UserModel.findOne({ email: input.email }).select('+passwordResetTokenHash +passwordResetExpiresAt');
  // Always return the same public response to avoid account enumeration.
  if (!user) {
    response.status(200).json({ message: 'If that email exists, a reset link has been prepared.' });
    return;
  }

  const token = randomBytes(32).toString('hex');
  user.passwordResetTokenHash = createHash('sha256').update(token).digest('hex');
  user.passwordResetExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await user.save();
  response.status(200).json({
    message: 'If that email exists, a reset link has been prepared.',
    resetToken: env.NODE_ENV === 'development' ? token : undefined,
  });
}

export async function resetPassword(request: Request, response: Response): Promise<void> {
  const input = resetPasswordSchema.parse(request.body);
  const hash = createHash('sha256').update(input.token).digest('hex');
  const user = await UserModel.findOne({
    passwordResetTokenHash: hash,
    passwordResetExpiresAt: { $gt: new Date() },
  }).select('+passwordResetTokenHash +passwordResetExpiresAt');

  if (!user) throw new AppError(400, 'This password reset link is invalid or expired.');

  user.passwordHash = await bcrypt.hash(input.password, env.BCRYPT_SALT_ROUNDS);
  user.passwordResetTokenHash = null;
  user.passwordResetExpiresAt = null;
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  await user.save();
  await AuthSessionModel.deleteMany({ userId: user._id });
  response.status(200).json({ message: 'Password reset successfully. All previous sessions were signed out.' });
}


const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: passwordSchema,
});

export async function changePassword(request: Request, response: Response): Promise<void> {
  const input = changePasswordSchema.parse(request.body);
  const user = await UserModel.findById(request.auth!.userId).select('+passwordHash');
  if (!user) throw new AppError(404, 'Your account is not available.');

  const matches = await bcrypt.compare(input.currentPassword, user.passwordHash);
  if (!matches) throw new AppError(401, 'Current password is incorrect.');

  const samePassword = await bcrypt.compare(input.newPassword, user.passwordHash);
  if (samePassword) throw new AppError(400, 'Choose a new password different from your current password.');

  user.passwordHash = await bcrypt.hash(input.newPassword, env.BCRYPT_SALT_ROUNDS);
  user.passwordResetTokenHash = null;
  user.passwordResetExpiresAt = null;
  await user.save();
  await AuthSessionModel.deleteMany({ userId: user._id, sessionId: { $ne: request.auth!.token.sid } });
  response.status(200).json({ message: 'Password changed successfully. Other devices were signed out.' });
}

export async function login(request: Request, response: Response): Promise<void> {
  const input = loginSchema.parse(request.body);
  const user = await UserModel.findOne({ email: input.email }).select('+passwordHash');

  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
    throw new AppError(401, 'Invalid email or password.');
  }

  response.status(200).json(await authenticationResponse(request, user));
}

export async function logout(request: Request, response: Response): Promise<void> {
  const expiration = request.auth?.token.exp;
  const tokenId = request.auth?.token.jti;

  if (!expiration || !tokenId) {
    throw new AppError(401, 'Authentication is required.');
  }

  await Promise.all([
    RevokedTokenModel.updateOne(
      { tokenId },
      { $setOnInsert: { expiresAt: new Date(expiration * 1_000) } },
      { upsert: true },
    ),
    AuthSessionModel.deleteOne({ sessionId: request.auth!.token.sid, userId: request.auth!.userId }),
  ]);
  response.status(204).send();
}

export async function me(request: Request, response: Response): Promise<void> {
  const user = await UserModel.findById(request.auth!.userId);
  if (!user) {
    throw new AppError(401, 'Authentication is required.');
  }

  response.status(200).json({ user: serializeUser(user) });
}


export async function logoutAll(request: Request, response: Response): Promise<void> {
  const user = await UserModel.findByIdAndUpdate(
    request.auth!.userId,
    { $inc: { tokenVersion: 1 } },
    { new: true },
  );
  if (!user) throw new AppError(404, 'Your account is not available.');
  await AuthSessionModel.deleteMany({ userId: user._id });
  response.status(204).send();
}

const sessionIdSchema = z.string().uuid();

export async function listSessions(request: Request, response: Response): Promise<void> {
  const sessions = await AuthSessionModel.find({ userId: request.auth!.userId, expiresAt: { $gt: new Date() } })
    .sort({ lastSeenAt: -1 })
    .lean();
  response.json({
    sessions: sessions.map((session) => ({
      id: session.sessionId,
      current: session.sessionId === request.auth!.token.sid,
      userAgent: session.userAgent ?? null,
      ip: session.ip ?? null,
      createdAt: session.createdAt,
      lastSeenAt: session.lastSeenAt,
      expiresAt: session.expiresAt,
    })),
  });
}

export async function revokeSession(request: Request, response: Response): Promise<void> {
  const sessionId = sessionIdSchema.parse(request.params.id);
  const session = await AuthSessionModel.findOneAndDelete({ sessionId, userId: request.auth!.userId });
  if (!session) throw new AppError(404, 'This device session is no longer active.');
  response.status(204).send();
}
