import { Router } from 'express';
import { dashboardOverview, onThisDay, randomMemory } from '../controllers/dashboard.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth);
dashboardRouter.get('/', dashboardOverview);
dashboardRouter.get('/random-memory', randomMemory);
dashboardRouter.get('/on-this-day', onThisDay);
