import { Router } from 'express';
import { clearChatLock, deleteEntireWorld, deleteMyAccount, exportMyData, getSettings, resetPartnerGiftExperience, setChatLock, updateSettings, verifyChatLock } from '../controllers/settings.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

import { createRateLimiter } from '../middleware/rate-limit.middleware.js';

export const settingsRouter = Router();
const pinLimit = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 8, message: 'Too many Chat Lock attempts. Please wait 15 minutes.', keyBy: (request) => request.auth?.userId });
settingsRouter.use(requireAuth);
settingsRouter.get('/', getSettings);
settingsRouter.get('/export', exportMyData);
settingsRouter.post('/partner-gift/reset', resetPartnerGiftExperience);
settingsRouter.delete('/account', deleteMyAccount);
settingsRouter.delete('/world', deleteEntireWorld);
settingsRouter.put('/', updateSettings);
settingsRouter.post('/chat-lock', pinLimit, setChatLock);
settingsRouter.delete('/chat-lock', pinLimit, clearChatLock);
settingsRouter.post('/chat-lock/verify', pinLimit, verifyChatLock);
