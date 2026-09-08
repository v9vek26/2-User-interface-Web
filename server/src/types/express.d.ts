import type { AuthTokenPayload } from '../lib/auth-token.js';
import type { UserRole } from '../models/user.model.js';

declare global {
  namespace Express {
    interface Request {
      auth?: {
        userId: string;
        coupleId: string;
        role: UserRole;
        token: AuthTokenPayload;
      };
    }
  }
}

export {};
