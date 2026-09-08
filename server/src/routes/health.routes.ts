import { Router } from 'express';
import mongoose from 'mongoose';

export const healthRouter = Router();

healthRouter.get('/', async (_request, response) => {
  const connected = mongoose.connection.readyState === 1;
  let database = connected ? 'connected' : 'disconnected';
  if (connected) {
    try {
      await mongoose.connection.db?.admin().ping();
    } catch {
      database = 'unavailable';
    }
  }
  const ok = database === 'connected';
  response.status(ok ? 200 : 503).json({
    status: ok ? 'ok' : 'degraded',
    service: 'our-little-world-api',
    database,
    mediaStorage: process.env.MEDIA_STORAGE_DRIVER ?? (process.env.NODE_ENV === 'production' ? 'gridfs' : 'local'),
    timestamp: new Date().toISOString(),
  });
});
