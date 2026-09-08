import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { env } from './config/env.js';
import { errorHandler } from './middleware/error.middleware.js';
import { authRouter } from './routes/auth.routes.js';
import { dashboardRouter } from './routes/dashboard.routes.js';
import { healthRouter } from './routes/health.routes.js';
import { memoryRouter } from './routes/memory.routes.js';
import { journalRouter } from './routes/journal.routes.js';
import { featureRouter } from './routes/feature.routes.js';
import { settingsRouter } from './routes/settings.routes.js';
import { mediaRouter } from './routes/media.routes.js';
import { pinterestRouter } from './routes/pinterest.routes.js';
import { universeRouter } from './routes/universe.routes.js';

export const app = express();

if (env.NODE_ENV === 'production') app.set('trust proxy', 1);

app.use((_request, response, next) => {
  // This is a private two-person app. Ask crawlers/search engines not to index it,
  // and disable browser capabilities the product never needs. Microphone remains
  // available to this origin for explicit voice-message recording.
  response.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
  response.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self), payment=(), usb=()');
  next();
});

app.use(helmet({
  contentSecurityPolicy: env.NODE_ENV === 'production' ? {
    directives: {
      defaultSrc: ["'self'"],
      baseUri: ["'self'"],
      objectSrc: ["'none'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
      mediaSrc: ["'self'", 'blob:', 'https:'],
      connectSrc: ["'self'", 'https:'],
      fontSrc: ["'self'", 'data:', 'https:'],
      frameAncestors: ["'none'"],
      formAction: ["'self'"],
      upgradeInsecureRequests: [],
    },
  } : false,
  crossOriginResourcePolicy: { policy: 'same-site' },
}));
app.use(cors({ origin: env.CLIENT_ORIGIN }));
app.use(express.json({ limit: '1mb' }));
app.use('/api/v1', (_request, response, next) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Pragma', 'no-cache');
  next();
});

app.use('/api/v1/health', healthRouter);
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/dashboard', dashboardRouter);
app.use('/api/v1/memories', memoryRouter);
app.use('/api/v1/journal', journalRouter);
app.use('/api/v1/features', featureRouter);
app.use('/api/v1/settings', settingsRouter);
app.use('/api/v1/media', mediaRouter);
app.use('/api/v1/pinterest', pinterestRouter);
app.use('/api/v1/universe', universeRouter);

if (env.NODE_ENV === 'production') {
  const clientDist = fileURLToPath(new URL('../../client/dist/', import.meta.url));
  app.use(express.static(clientDist, { index: false, maxAge: '1h' }));
  app.use((request, response, next) => {
    if (request.method !== 'GET' || request.path.startsWith('/api/')) return next();
    response.setHeader('Cache-Control', 'no-cache');
    response.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use((_request, response) => {
  response.status(404).json({ message: 'Route not found.' });
});

app.use(errorHandler);
