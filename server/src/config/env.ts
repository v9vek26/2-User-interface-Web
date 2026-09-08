import 'dotenv/config';
import { z } from 'zod';

const optionalTrimmed = z.preprocess(
  (value) => typeof value === 'string' && !value.trim() ? undefined : value,
  z.string().trim().min(1).optional(),
);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required.'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters.'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  JWT_ISSUER: z.string().min(1).default('our-little-world-api'),
  JWT_AUDIENCE: z.string().min(1).default('our-little-world-client'),
  COUPLE_INVITE_CODE: z.string().min(16, 'COUPLE_INVITE_CODE must be at least 16 characters.'),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(12).max(15).default(12),
  MEDIA_STORAGE_DRIVER: z.enum(['local', 'gridfs']).optional(),
  MEDIA_GRIDFS_BUCKET: z.string().trim().min(1).max(80).default('anvivv_media'),
  PINTEREST_APP_ID: optionalTrimmed,
  PINTEREST_APP_SECRET: optionalTrimmed,
  PINTEREST_REDIRECT_URI: z.preprocess(
    (value) => typeof value === 'string' && !value.trim() ? undefined : value,
    z.string().url().optional(),
  ),
  PINTEREST_TOKEN_ENCRYPTION_KEY: z.preprocess(
    (value) => typeof value === 'string' && !value.trim() ? undefined : value,
    z.string().min(32).optional(),
  ),
  PINTEREST_SCOPES: z.string().trim().default('boards:read,pins:read,user_accounts:read'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const data = parsed.data;
const mediaDriver = data.MEDIA_STORAGE_DRIVER ?? (data.NODE_ENV === 'production' ? 'gridfs' : 'local');
const safetyErrors: string[] = [];

function looksLikePlaceholder(value: string): boolean {
  return /replace[-_ ]?with|change[-_ ]?me|example|your[-_ ]?(secret|invite|password)/i.test(value);
}

const pinterestValues = [data.PINTEREST_APP_ID, data.PINTEREST_APP_SECRET, data.PINTEREST_REDIRECT_URI, data.PINTEREST_TOKEN_ENCRYPTION_KEY];
const configuredPinterestValues = pinterestValues.filter(Boolean).length;
if (configuredPinterestValues !== 0 && configuredPinterestValues !== pinterestValues.length) {
  safetyErrors.push('Pinterest configuration is incomplete. Set all four Pinterest credential values or leave all four empty.');
}

if (data.NODE_ENV === 'production') {
  const clientOrigin = new URL(data.CLIENT_ORIGIN);
  if (clientOrigin.protocol !== 'https:') safetyErrors.push('CLIENT_ORIGIN must use https:// in production.');
  if (clientOrigin.pathname !== '/' || clientOrigin.search || clientOrigin.hash) safetyErrors.push('CLIENT_ORIGIN must be an origin only, without a path, query, or fragment.');
  if (/localhost|127\.0\.0\.1|\[::1\]/i.test(data.MONGODB_URI)) safetyErrors.push('Production MONGODB_URI must not point to localhost.');
  if (mediaDriver !== 'gridfs') safetyErrors.push('Production MEDIA_STORAGE_DRIVER must be gridfs so private uploads survive host restarts.');
  if (looksLikePlaceholder(data.JWT_SECRET)) safetyErrors.push('JWT_SECRET still looks like a placeholder. Generate a fresh production secret.');
  if (looksLikePlaceholder(data.COUPLE_INVITE_CODE)) safetyErrors.push('COUPLE_INVITE_CODE still looks like a placeholder. Generate a fresh private invite code.');

  if (data.PINTEREST_REDIRECT_URI) {
    const redirect = new URL(data.PINTEREST_REDIRECT_URI);
    if (redirect.protocol !== 'https:') safetyErrors.push('PINTEREST_REDIRECT_URI must use https:// in production.');
  }
}

if (safetyErrors.length) {
  console.error('Unsafe environment configuration:');
  for (const message of safetyErrors) console.error(`- ${message}`);
  process.exit(1);
}

export const env = {
  ...data,
  // Local disk is convenient while coding. Production defaults to MongoDB GridFS so
  // media survives application-host restarts when MONGODB_URI points at Atlas.
  MEDIA_STORAGE_DRIVER: mediaDriver,
};
