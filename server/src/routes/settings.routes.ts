import { Router } from 'express';
import { clearChatLock, deleteEntireWorld, deleteMyAccount, exportMyData, getSettings, resetPartnerGiftExperience, setChatLock, updateSettings, verifyChatLock } from '../controllers/settings.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export const settingsRouter = Router();
settingsRouter.use(requireAuth);
settingsRouter.get('/', getSettings);
settingsRouter.get('/export', exportMyData);
settingsRouter.post('/partner-gift/reset', resetPartnerGiftExperience);
settingsRouter.delete('/account', deleteMyAccount);
settingsRouter.delete('/world', deleteEntireWorld);
settingsRouter.put('/', updateSettings);
settingsRouter.post('/chat-lock', setChatLock);
settingsRouter.delete('/chat-lock', clearChatLock);
settingsRouter.post('/chat-lock/verify', verifyChatLock);
