// Run with: npm test  (needs a disposable MongoDB; set TEST_MONGODB_URI)
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const port = 5099;
const base = `http://127.0.0.1:${port}/api/v1`;
const mongoUri = process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017/anvivv-test';
const inviteCode = 'test-invite-code-0123456789';
let server;
let owner;
let partner;

async function api(method, path, { token, unlock, body, raw, type } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(unlock ? { 'X-Chat-Unlock': unlock } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(raw ? { 'Content-Type': type } : {}),
    },
    body: raw ?? (body ? JSON.stringify(body) : undefined),
  });
  const data = response.headers.get('content-type')?.includes('json') ? await response.json() : await response.arrayBuffer();
  return { status: response.status, data };
}

before(async () => {
  // Refuse to wipe anything that is not clearly a test database.
  assert.match(new URL(mongoUri).pathname, /test/, 'TEST_MONGODB_URI database name must contain "test"');
  await mongoose.connect(mongoUri);
  await mongoose.connection.db.dropDatabase();

  server = spawn(process.execPath, [fileURLToPath(new URL('../dist/index.js', import.meta.url))], {
    env: { ...process.env, NODE_ENV: 'test', PORT: String(port), MONGODB_URI: mongoUri, JWT_SECRET: 'x'.repeat(48), COUPLE_INVITE_CODE: inviteCode, MEDIA_STORAGE_DRIVER: 'gridfs' },
    stdio: 'inherit',
  });
  for (let attempt = 0; ; attempt += 1) {
    try { if ((await api('GET', '/health')).status === 200) break; } catch { /* still starting */ }
    assert.ok(attempt < 100, 'server did not start');
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  const register = async (name, email) => (await api('POST', '/auth/register', { body: { name, email, password: 'original-password-1', inviteCode } })).data.token;
  owner = await register('Owner', 'owner@example.com');
  partner = await register('Partner', 'partner@example.com');
});

after(async () => {
  server?.kill();
  await mongoose.connection.db.dropDatabase();
  await mongoose.disconnect();
});

test('private memories and journal entries stay hidden from the partner', async () => {
  const memory = await api('POST', '/memories', { token: owner, body: { title: 'mine', date: '2026-01-01', story: 'secret', photos: [], visibility: 'private' } });
  assert.equal(memory.status, 201);
  const entry = await api('POST', '/journal', { token: owner, body: { title: 'mine', date: '2026-01-01', content: 'secret', photos: [], visibility: 'private' } });
  assert.equal(entry.status, 201);
  assert.equal((await api('GET', `/memories/${memory.data.memory.id}`, { token: partner })).status, 404);
  assert.equal((await api('GET', '/journal', { token: partner })).data.entries.length, 0);
  assert.equal((await api('GET', '/dashboard', { token: partner })).data.stats.memoryCount, 0);
  assert.equal((await api('GET', '/universe', { token: partner })).status, 200);
});

test('a sealed surprise hides its body until opened', async () => {
  const created = await api('POST', '/features/surprise', { token: owner, body: { title: 'later', payload: { sealed: true, body: 'hidden words' } } });
  assert.equal(created.status, 201);
  const listed = await api('GET', '/features/surprise', { token: partner });
  assert.equal(listed.data.items[0].payload.body, undefined);
});

test('chat lock is enforced by the API', async () => {
  const sent = await api('POST', '/features/chat', { token: owner, body: { title: 'hi', payload: { message: 'hello' } } });
  assert.equal(sent.status, 201);
  const upload = await api('POST', '/media/chat', { token: owner, raw: Buffer.from([0xff, 0xd8, 0xff, 0x00, 0x01]), type: 'image/jpeg' });
  assert.equal(upload.status, 201);
  const mediaPath = `/media/${upload.data.media.id}`;

  assert.equal((await api('POST', '/settings/chat-lock', { token: owner, body: { pin: '1234', currentPassword: 'wrong' } })).status, 403);
  assert.equal((await api('POST', '/settings/chat-lock', { token: owner, body: { pin: '1234', currentPassword: 'original-password-1' } })).status, 204);

  for (const path of ['/features/chat', '/media/chat', mediaPath]) assert.equal((await api('GET', path, { token: owner })).status, 423, path);
  const lockedExport = await api('GET', '/settings/export', { token: owner });
  assert.equal(lockedExport.data.chatIncluded, false);
  assert.ok(!lockedExport.data.features.some((item) => item.type === 'chat'));
  assert.equal((await api('DELETE', '/settings/chat-lock', { token: owner, body: { currentPassword: 'wrong' } })).status, 403);

  const unlock = (await api('POST', '/settings/chat-lock/verify', { token: owner, body: { pin: '1234' } })).data.unlockToken;
  for (const path of ['/features/chat', '/media/chat', mediaPath]) assert.equal((await api('GET', path, { token: owner, unlock })).status, 200, path);
  assert.equal((await api('GET', '/auth/me', { token: unlock })).status, 401, 'unlock token must not work as a login');
  // The partner has no lock of their own.
  assert.equal((await api('GET', '/features/chat', { token: partner })).status, 200);

  assert.equal((await api('POST', '/settings/chat-lock', { token: owner, body: { pin: '9876', currentPassword: 'original-password-1' } })).status, 204);
  assert.equal((await api('GET', '/features/chat', { token: owner, unlock })).status, 423, 'old unlock dies with old PIN');
});

test('chat polling returns only changes and reports deletions', async () => {
  const send = async (message) => (await api('POST', '/features/chat', { token: partner, body: { title: message, payload: { message } } })).data.item;
  const first = await send('one');
  await new Promise((resolve) => setTimeout(resolve, 20));
  const full = (await api('GET', '/features/chat', { token: partner })).data;
  await new Promise((resolve) => setTimeout(resolve, 20));
  const second = await send('two');

  const since = `?since=${encodeURIComponent(full.syncedAt)}`;
  const changes = (await api('GET', `/features/chat${since}`, { token: partner })).data;
  assert.deepEqual(changes.items.map((item) => item.id), [second.id]);
  assert.ok(changes.ids.includes(first.id));

  await api('DELETE', `/features/chat/${first.id}`, { token: partner });
  assert.ok(!(await api('GET', `/features/chat${since}`, { token: partner })).data.ids.includes(first.id));
  assert.equal((await api('GET', '/features/chat?since=nonsense', { token: partner })).status, 400);
});

test('PIN guesses are limited', async () => {
  let status;
  for (let i = 0; i < 9; i += 1) status = (await api('POST', '/settings/chat-lock/verify', { token: owner, body: { pin: '0000' } })).status;
  assert.equal(status, 429);
});

test('a recovery code resets the password exactly once', async () => {
  assert.equal((await api('POST', '/auth/recovery-code', { token: partner, body: { currentPassword: 'wrong' } })).status, 403);
  const { recoveryCode } = (await api('POST', '/auth/recovery-code', { token: partner, body: { currentPassword: 'original-password-1' } })).data;
  const body = { email: 'partner@example.com', recoveryCode: recoveryCode.toUpperCase().replaceAll('-', ' '), password: 'brand-new-password-2' };

  assert.equal((await api('POST', '/auth/reset-password', { body: { ...body, email: 'owner@example.com' } })).status, 400);
  assert.equal((await api('POST', '/auth/reset-password', { body })).status, 200);
  assert.equal((await api('POST', '/auth/reset-password', { body })).status, 400);
  assert.equal((await api('GET', '/auth/me', { token: partner })).status, 401, 'old sessions are signed out');
  assert.equal((await api('POST', '/auth/login', { body: { email: body.email, password: body.password } })).status, 200);
});
