import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../lib/app-error.js';

type Bucket = { count: number; resetAt: number };

export function createRateLimiter(options: { windowMs: number; max: number; message?: string; keyBy?: (request: Request) => string | undefined }) {
  const buckets = new Map<string, Bucket>();
  return (request: Request, response: Response, next: NextFunction): void => {
    const now = Date.now();
    const client = options.keyBy?.(request) ?? request.ip ?? request.socket.remoteAddress ?? 'unknown';
    const key = `${client}:${request.baseUrl}:${request.path}`;
    const existing = buckets.get(key);
    const bucket = !existing || existing.resetAt <= now ? { count: 0, resetAt: now + options.windowMs } : existing;
    bucket.count += 1;
    buckets.set(key, bucket);
    if (bucket.count > options.max) {
      response.setHeader('Retry-After', Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)));
      next(new AppError(429, options.message ?? 'Too many requests. Please try again later.'));
      return;
    }
    if (buckets.size > 1_000) {
      for (const [bucketKey, value] of buckets) if (value.resetAt <= now) buckets.delete(bucketKey);
    }
    next();
  };
}
