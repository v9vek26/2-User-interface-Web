import { randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { AppError } from '../lib/app-error.js';
import { decryptPinterestSecret, encryptPinterestSecret } from '../lib/pinterest-crypto.js';
import { PinterestConnectionModel } from '../models/pinterest-connection.model.js';

const PINTEREST_API = 'https://api.pinterest.com/v5';
const PINTEREST_OAUTH = 'https://www.pinterest.com/oauth/';
const PINTEREST_TIMEOUT_MS = 12_000;
const boardIdSchema = z.string().regex(/^\d+$/, 'Invalid Pinterest board id.');
const bookmarkSchema = z.string().trim().max(512).optional();

function configured(): boolean {
  return Boolean(env.PINTEREST_APP_ID && env.PINTEREST_APP_SECRET && env.PINTEREST_REDIRECT_URI && env.PINTEREST_TOKEN_ENCRYPTION_KEY);
}

function requireConfigured(): void {
  if (!configured()) throw new AppError(503, 'Pinterest is not configured yet. Add the Pinterest app credentials in the server environment.');
}

function pinterestScopes(): string[] {
  return env.PINTEREST_SCOPES.split(/[\s,]+/).map((value) => value.trim()).filter(Boolean);
}

function basicAuth(): string {
  return Buffer.from(`${env.PINTEREST_APP_ID}:${env.PINTEREST_APP_SECRET}`).toString('base64');
}


async function pinterestHttp(url: string, init: RequestInit = {}): Promise<globalThis.Response> {
  try {
    return await fetch(url, { ...init, signal: AbortSignal.timeout(PINTEREST_TIMEOUT_MS) });
  } catch {
    throw new AppError(504, 'Pinterest took too long to respond. Please try again.');
  }
}

type TokenResponse = {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  refresh_token_expires_in?: number;
  refresh_token_expires_at?: number;
  scope?: string;
};

async function tokenRequest(body: URLSearchParams): Promise<TokenResponse> {
  const response = await pinterestHttp(`${PINTEREST_API}/oauth/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth()}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body,
  });
  const payload = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok || typeof payload.access_token !== 'string') {
    throw new AppError(502, typeof payload.message === 'string' ? payload.message : 'Pinterest could not complete authentication.');
  }
  return payload as unknown as TokenResponse;
}

async function pinterestFetch<T>(token: string, path: string): Promise<T> {
  const response = await pinterestHttp(`${PINTEREST_API}${path}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  });
  const payload = await response.json().catch(() => ({})) as Record<string, unknown>;
  if (!response.ok) {
    if (response.status === 401) throw new AppError(401, 'Pinterest connection expired. Please reconnect Pinterest.');
    throw new AppError(502, typeof payload.message === 'string' ? payload.message : 'Pinterest is unavailable right now.');
  }
  return payload as T;
}

async function accessTokenFor(userId: string, coupleId: string): Promise<string> {
  requireConfigured();
  const connection = await PinterestConnectionModel.findOne({ userId, coupleId }).select('+accessTokenCiphertext +refreshTokenCiphertext');
  if (!connection?.accessTokenCiphertext) throw new AppError(409, 'Connect your Pinterest account first.');

  const expiresSoon = !connection.tokenExpiresAt || connection.tokenExpiresAt.getTime() <= Date.now() + 90_000;
  if (!expiresSoon) return decryptPinterestSecret(connection.accessTokenCiphertext);

  if (!connection.refreshTokenCiphertext || (connection.refreshExpiresAt && connection.refreshExpiresAt.getTime() <= Date.now())) {
    throw new AppError(401, 'Pinterest connection expired. Please reconnect Pinterest.');
  }

  const refreshed = await tokenRequest(new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: decryptPinterestSecret(connection.refreshTokenCiphertext),
  }));
  connection.accessTokenCiphertext = encryptPinterestSecret(refreshed.access_token);
  if (refreshed.refresh_token) connection.refreshTokenCiphertext = encryptPinterestSecret(refreshed.refresh_token);
  connection.tokenExpiresAt = new Date(Date.now() + (refreshed.expires_in ?? 2_592_000) * 1000);
  if (refreshed.refresh_token_expires_at) connection.refreshExpiresAt = new Date(refreshed.refresh_token_expires_at * 1000);
  else if (refreshed.refresh_token_expires_in) connection.refreshExpiresAt = new Date(Date.now() + refreshed.refresh_token_expires_in * 1000);
  if (refreshed.scope) connection.scopes = refreshed.scope.split(/[\s,]+/).filter(Boolean);
  await connection.save();
  return refreshed.access_token;
}

function bestPinImage(pin: Record<string, any>): string | null {
  const images = pin.media?.images;
  if (!images || typeof images !== 'object') return null;
  for (const key of ['1200x', '600x', '400x300', '150x150']) {
    const url = images[key]?.url;
    if (typeof url === 'string') return url;
  }
  for (const value of Object.values(images) as Array<any>) if (typeof value?.url === 'string') return value.url;
  return null;
}

function serializePin(pin: Record<string, any>) {
  return {
    id: String(pin.id ?? ''),
    title: typeof pin.title === 'string' ? pin.title : '',
    description: typeof pin.description === 'string' ? pin.description : '',
    altText: typeof pin.alt_text === 'string' ? pin.alt_text : '',
    link: typeof pin.link === 'string' ? pin.link : null,
    boardId: typeof pin.board_id === 'string' ? pin.board_id : null,
    createdAt: typeof pin.created_at === 'string' ? pin.created_at : null,
    dominantColor: typeof pin.dominant_color === 'string' ? pin.dominant_color : null,
    imageUrl: bestPinImage(pin),
    pinterestUrl: pin.id ? `https://www.pinterest.com/pin/${String(pin.id)}/` : 'https://www.pinterest.com/',
  };
}

export async function getPinterestStatus(req: Request, res: Response): Promise<void> {
  const connection = await PinterestConnectionModel.findOne({ userId: req.auth!.userId, coupleId: req.auth!.coupleId }).lean();
  res.json({
    configured: configured(),
    connected: Boolean(connection?.connectedAt),
    scopes: connection?.scopes ?? [],
    account: connection?.connectedAt ? {
      username: connection.username ?? null,
      name: connection.accountName ?? null,
      profileImage: connection.profileImage ?? null,
      connectedAt: connection.connectedAt,
    } : null,
  });
}

export async function startPinterestConnect(req: Request, res: Response): Promise<void> {
  requireConfigured();
  const state = randomBytes(32).toString('base64url');
  await PinterestConnectionModel.findOneAndUpdate(
    { userId: req.auth!.userId },
    {
      $set: {
        coupleId: req.auth!.coupleId,
        pendingState: state,
        pendingStateExpiresAt: new Date(Date.now() + 10 * 60_000),
      },
      $setOnInsert: { scopes: [] },
    },
    { upsert: true, returnDocument: 'after' },
  );

  const url = new URL(PINTEREST_OAUTH);
  url.searchParams.set('client_id', env.PINTEREST_APP_ID!);
  url.searchParams.set('redirect_uri', env.PINTEREST_REDIRECT_URI!);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', pinterestScopes().join(','));
  url.searchParams.set('state', state);
  res.json({ url: url.toString() });
}

export async function handlePinterestCallback(req: Request, res: Response): Promise<void> {
  requireConfigured();
  if (typeof req.query.error === 'string') {
    res.redirect(`${env.CLIENT_ORIGIN.replace(/\/$/, '')}/pinterest?error=cancelled`);
    return;
  }
  const state = z.string().min(20).max(512).parse(req.query.state);
  const code = z.string().min(1).max(4096).parse(req.query.code);
  const connection = await PinterestConnectionModel.findOne({ pendingState: state }).select('+pendingState +pendingStateExpiresAt +accessTokenCiphertext +refreshTokenCiphertext');
  if (!connection?.pendingStateExpiresAt || connection.pendingStateExpiresAt.getTime() < Date.now()) {
    throw new AppError(400, 'Pinterest sign-in expired. Start again from Our Little World.');
  }

  const tokens = await tokenRequest(new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: env.PINTEREST_REDIRECT_URI!,
  }));
  connection.accessTokenCiphertext = encryptPinterestSecret(tokens.access_token);
  connection.refreshTokenCiphertext = tokens.refresh_token ? encryptPinterestSecret(tokens.refresh_token) : null;
  connection.tokenExpiresAt = new Date(Date.now() + (tokens.expires_in ?? 2_592_000) * 1000);
  if (tokens.refresh_token_expires_at) connection.refreshExpiresAt = new Date(tokens.refresh_token_expires_at * 1000);
  else if (tokens.refresh_token_expires_in) connection.refreshExpiresAt = new Date(Date.now() + tokens.refresh_token_expires_in * 1000);
  connection.scopes = (tokens.scope ?? env.PINTEREST_SCOPES).split(/[\s,]+/).filter(Boolean);
  connection.connectedAt = new Date();
  connection.pendingState = null;
  connection.pendingStateExpiresAt = null;

  try {
    const profile = await pinterestFetch<Record<string, any>>(tokens.access_token, '/user_account');
    connection.username = typeof profile.username === 'string' ? profile.username : null;
    connection.accountName = typeof profile.business_name === 'string' ? profile.business_name : typeof profile.username === 'string' ? profile.username : null;
    connection.profileImage = typeof profile.profile_image === 'string' ? profile.profile_image : null;
  } catch {
    // The connection itself is still valid even if profile metadata is temporarily unavailable.
  }

  await connection.save();
  res.redirect(`${env.CLIENT_ORIGIN.replace(/\/$/, '')}/pinterest?connected=1`);
}

export async function disconnectPinterest(req: Request, res: Response): Promise<void> {
  await PinterestConnectionModel.deleteOne({ userId: req.auth!.userId, coupleId: req.auth!.coupleId });
  res.status(204).send();
}

export async function getPinterestProfile(req: Request, res: Response): Promise<void> {
  const token = await accessTokenFor(req.auth!.userId, req.auth!.coupleId);
  const profile = await pinterestFetch<Record<string, any>>(token, '/user_account');
  res.json({
    profile: {
      username: typeof profile.username === 'string' ? profile.username : null,
      name: typeof profile.business_name === 'string' ? profile.business_name : typeof profile.username === 'string' ? profile.username : null,
      profileImage: typeof profile.profile_image === 'string' ? profile.profile_image : null,
      accountType: typeof profile.account_type === 'string' ? profile.account_type : null,
    },
  });
}

export async function listPinterestBoards(req: Request, res: Response): Promise<void> {
  const token = await accessTokenFor(req.auth!.userId, req.auth!.coupleId);
  const bookmark = bookmarkSchema.parse(req.query.bookmark);
  const query = new URLSearchParams({ page_size: '50' });
  if (bookmark) query.set('bookmark', bookmark);
  const data = await pinterestFetch<{ items?: Record<string, any>[]; bookmark?: string | null }>(token, `/boards?${query}`);
  res.json({
    items: (data.items ?? []).map((board) => ({
      id: String(board.id ?? ''),
      name: typeof board.name === 'string' ? board.name : 'Pinterest board',
      description: typeof board.description === 'string' ? board.description : '',
      privacy: typeof board.privacy === 'string' ? board.privacy : null,
      pinCount: typeof board.pin_count === 'number' ? board.pin_count : 0,
      coverImage: typeof board.media?.image_cover_url === 'string' ? board.media.image_cover_url : null,
      ownerUsername: typeof board.owner?.username === 'string' ? board.owner.username : null,
    })),
    bookmark: data.bookmark ?? null,
  });
}

export async function listPinterestPins(req: Request, res: Response): Promise<void> {
  const token = await accessTokenFor(req.auth!.userId, req.auth!.coupleId);
  const bookmark = bookmarkSchema.parse(req.query.bookmark);
  const boardId = req.query.boardId ? boardIdSchema.parse(req.query.boardId) : null;
  const query = new URLSearchParams({ page_size: '50' });
  if (bookmark) query.set('bookmark', bookmark);
  const path = boardId ? `/boards/${boardId}/pins?${query}` : `/pins?${query}`;
  const data = await pinterestFetch<{ items?: Record<string, any>[]; bookmark?: string | null }>(token, path);
  res.json({ items: (data.items ?? []).map(serializePin), bookmark: data.bookmark ?? null });
}
