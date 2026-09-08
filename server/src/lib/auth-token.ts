import { randomUUID } from 'node:crypto';
import jwt, { type JwtPayload, type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env.js';
import type { UserRole } from '../models/user.model.js';

export type AuthTokenPayload = JwtPayload & {
  coupleId: string;
  role: UserRole;
  jti: string;
  sub: string;
  sid: string;
  tokenVersion?: number;
};

export function createAccessToken(user: { id: string; coupleId: string; role: UserRole; tokenVersion?: number; sessionId: string }): string {
  return jwt.sign(
    { coupleId: user.coupleId, role: user.role, tokenVersion: user.tokenVersion ?? 0, sid: user.sessionId },
    env.JWT_SECRET,
    {
      subject: user.id,
      jwtid: randomUUID(),
      expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    },
  );
}

export function verifyAccessToken(token: string): AuthTokenPayload {
  return jwt.verify(token, env.JWT_SECRET, {
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  }) as AuthTokenPayload;
}
