import { Router } from 'express';
import { changePassword, createRecoveryCode, listSessions, login, logout, logoutAll, me, register, resetPassword, revokeSession } from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { createRateLimiter } from '../middleware/rate-limit.middleware.js';

export const authRouter = Router();
const loginLimit = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 20, message: 'Too many login attempts. Please wait a little and try again.' });
const registerLimit = createRateLimiter({ windowMs: 60 * 60 * 1000, max: 10, message: 'Too many registration attempts from this device.' });
const recoveryLimit = createRateLimiter({ windowMs: 60 * 60 * 1000, max: 10, message: 'Too many password recovery attempts. Please try again later.' });

authRouter.post('/register', registerLimit, register);
authRouter.post('/login', loginLimit, login);
authRouter.post('/reset-password', recoveryLimit, resetPassword);
authRouter.post('/recovery-code', requireAuth, recoveryLimit, createRecoveryCode);
authRouter.post('/change-password', requireAuth, changePassword);
authRouter.post('/logout', requireAuth, logout);
authRouter.post('/logout-all', requireAuth, logoutAll);
authRouter.get('/sessions', requireAuth, listSessions);
authRouter.delete('/sessions/:id', requireAuth, revokeSession);
authRouter.get('/me', requireAuth, me);
