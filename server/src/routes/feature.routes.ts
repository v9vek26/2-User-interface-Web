import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { createFeature, deleteFeature, getChatPresence, listFeatures, markChatRead, openSurprise, reactToChatMessage, updateChatPresence, updateFeature } from '../controllers/feature.controller.js';

export const featureRouter = Router();
featureRouter.use(requireAuth);
featureRouter.get('/chat/presence', getChatPresence);
featureRouter.post('/chat/presence', updateChatPresence);
featureRouter.post('/chat/read', markChatRead);
featureRouter.post('/chat/:id/reaction', reactToChatMessage);
featureRouter.post('/surprise/:id/open', openSurprise);
featureRouter.get('/:type', listFeatures);
featureRouter.post('/:type', createFeature);
featureRouter.put('/:type/:id', updateFeature);
featureRouter.delete('/:type/:id', deleteFeature);
