import type { Request } from 'express';
import jwt from 'jsonwebtoken';
import { createHash } from 'node:crypto';
import { env } from '../config/env.js';
import { UserModel } from '../models/user.model.js';
import { AppError } from './app-error.js';

// A separate audience means an unlock token can never be used as a login token.
const AUDIENCE = 'anvivv-chat-unlock';

// Tying the token to the current PIN hash makes a PIN change revoke old unlocks.
function pinFingerprint(pinHash: string): string {
  return createHash('sha256').update(pinHash).digest('hex').slice(0, 32);
}

export function createChatUnlockToken(userId: string, sessionId: string, pinHash: string): string {
  return jwt.sign({ sid: sessionId, pin: pinFingerprint(pinHash) }, env.JWT_SECRET, {
    subject: userId,
    audience: AUDIENCE,
    issuer: env.JWT_ISSUER,
    expiresIn: '12h',
  });
}

export async function isChatUnlocked(request: Request): Promise<boolean> {
  const user = await UserModel.findById(request.auth!.userId).select('+chatLockHash').lean();
  if (!user?.chatLockHash) return true;

  const token = request.headers['x-chat-unlock'];
  if (typeof token !== 'string') return false;
  try {
    const payload = jwt.verify(token, env.JWT_SECRET, { audience: AUDIENCE, issuer: env.JWT_ISSUER }) as jwt.JwtPayload;
    return payload.sub === request.auth!.userId && payload.sid === request.auth!.token.sid && payload.pin === pinFingerprint(user.chatLockHash);
  } catch {
    return false;
  }
}

export async function assertChatUnlocked(request: Request): Promise<void> {
  if (!(await isChatUnlocked(request))) throw new AppError(423, 'Enter your Chat Lock PIN to open the chat.', 'CHAT_LOCKED');
}
