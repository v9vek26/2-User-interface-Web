import { Router } from 'express';
import { disconnectPinterest, getPinterestProfile, getPinterestStatus, handlePinterestCallback, listPinterestBoards, listPinterestPins, startPinterestConnect } from '../controllers/pinterest.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export const pinterestRouter = Router();

// Pinterest redirects here in a browser, so this callback is authenticated by the one-time OAuth state rather than our JWT middleware.
pinterestRouter.get('/callback', handlePinterestCallback);
pinterestRouter.use(requireAuth);
pinterestRouter.get('/status', getPinterestStatus);
pinterestRouter.post('/connect', startPinterestConnect);
pinterestRouter.delete('/connection', disconnectPinterest);
pinterestRouter.get('/profile', getPinterestProfile);
pinterestRouter.get('/boards', listPinterestBoards);
pinterestRouter.get('/pins', listPinterestPins);
