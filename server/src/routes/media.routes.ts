import express, { Router } from 'express';
import {
  deleteMedia,
  getMedia,
  listChatMedia,
  updateMediaVisibility,
  uploadChatMedia,
  uploadJournalMedia,
  uploadMemoryMedia,
  uploadProfileMedia,
  uploadMagicMedia,
} from '../controllers/media.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { createRateLimiter } from '../middleware/rate-limit.middleware.js';

export const mediaRouter = Router();
const uploadLimit = createRateLimiter({ windowMs: 60 * 1000, max: 30, message: 'Too many media uploads. Please wait a moment.' });
const rawMedia = express.raw({ type: () => true, limit: '82mb' });

mediaRouter.use(requireAuth);
mediaRouter.get('/chat', listChatMedia);
mediaRouter.post('/chat', uploadLimit, rawMedia, uploadChatMedia);
mediaRouter.post('/memory', uploadLimit, rawMedia, uploadMemoryMedia);
mediaRouter.post('/journal', uploadLimit, rawMedia, uploadJournalMedia);
mediaRouter.post('/profile', uploadLimit, rawMedia, uploadProfileMedia);
mediaRouter.post('/magic', uploadLimit, rawMedia, uploadMagicMedia);
mediaRouter.get('/:id', getMedia);
mediaRouter.patch('/:id/visibility', updateMediaVisibility);
mediaRouter.delete('/:id', deleteMedia);
