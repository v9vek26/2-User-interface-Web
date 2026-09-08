import { Router } from 'express';
import { universeOverview } from '../controllers/universe.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export const universeRouter = Router();
universeRouter.use(requireAuth);
universeRouter.get('/', universeOverview);
