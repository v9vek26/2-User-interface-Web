import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../lib/app-error.js';
import { verifyAccessToken } from '../lib/auth-token.js';
import { AuthSessionModel } from '../models/auth-session.model.js';
import { RevokedTokenModel } from '../models/revoked-token.model.js';
import { UserModel, type UserRole } from '../models/user.model.js';

export async function requireAuth(request: Request, _response: Response, next: NextFunction): Promise<void> {
  try {
    const [scheme, token] = request.headers.authorization?.split(' ') ?? [];

    if (scheme !== 'Bearer' || !token) throw new AppError(401, 'Authentication is required.');

    const payload = verifyAccessToken(token);
    if (!payload.sid) throw new AppError(401, 'Authentication is required.');

    const [isRevoked, session, user] = await Promise.all([
      RevokedTokenModel.exists({ tokenId: payload.jti }),
      AuthSessionModel.findOne({ sessionId: payload.sid, userId: payload.sub, expiresAt: { $gt: new Date() } }).lean(),
      UserModel.findById(payload.sub).select('_id coupleId role tokenVersion').lean(),
    ]);

    if (isRevoked || !session || !user || user.coupleId.toString() !== payload.coupleId || session.coupleId.toString() !== payload.coupleId || user.role !== payload.role || (payload.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
      throw new AppError(401, 'Authentication is required.');
    }

    // Keep device/session activity fresh without letting it affect request success.
    void AuthSessionModel.updateOne({ _id: session._id }, { $set: { lastSeenAt: new Date() } }).catch(() => undefined);

    request.auth = {
      userId: user._id.toString(),
      coupleId: user.coupleId.toString(),
      role: user.role,
      token: payload,
    };
    next();
  } catch (error) {
    next(error instanceof AppError ? error : new AppError(401, 'Authentication is required.'));
  }
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (request: Request, _response: Response, next: NextFunction): void => {
    if (!request.auth) {
      next(new AppError(401, 'Authentication is required.'));
      return;
    }

    if (!allowedRoles.includes(request.auth.role)) {
      next(new AppError(403, 'You do not have permission to perform this action.'));
      return;
    }

    next();
  };
}
