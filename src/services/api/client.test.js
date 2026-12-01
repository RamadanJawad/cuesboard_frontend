import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTH_TOKEN_STORAGE_KEY,
  apiClient,
  clearAuthSession,
  clearAdminImpersonationSession,
  getAdminImpersonationContext,
  getAuthSessionSnapshot,
  markAdminImpersonationExpired,
  saveAdminImpersonationSession,
  saveAuthSession,
} from './client.js';

function createStorage() {
  const values = new Map();
  return {
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };
}

function stubBrowser(t) {
  const oldWindow = globalThis.window;
  const oldFetch = globalThis.fetch;
  globalThis.window = { localStorage: createStorage(), sessionStorage: createStorage(), dispatchEvent() {} };
  t.after(() => {
    if (oldWindow === undefined) delete globalThis.window;
    else globalThis.window = oldWindow;
    globalThis.fetch = oldFetch;
  });
}

test('profile request sends bearer token to a single /api path', async (t) => {
  stubBrowser(t);
  saveAuthSession({ data: { token: 'profile-token' } });
  let requested;
  globalThis.fetch = async (url, options) => {
    requested = { url: String(url), authorization: options.headers.Authorization };
    return { ok: true, json: async () => ({ success: 1 }) };
  };
  await apiClient.get('/api/profile', {}, { authenticated: true });
  assert.equal(requested.url, 'http://localhost:7000/api/profile');
  assert.equal(requested.authorization, 'Bearer profile-token');
});

test('JSON mutations preserve an explicit idempotency key header', async (t) => {
  stubBrowser(t);
  let requested;
  globalThis.fetch = async (_url, options) => {
    requested = options;
    return { ok: true, json: async () => ({ success: 1 }) };
  };
  await apiClient.patch('/api/competitions/42', { player_names_to_add: ['Guest'] }, { idempotencyKey: 'competition-key' });
  assert.equal(requested.headers['Idempotency-Key'], 'competition-key');
});

test('relative API media paths resolve at the backend origin without changing absolute URLs or UI values', async (t) => {
  stubBrowser(t);
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({
      data: {
        cover_image_url: '/uploads/covers/event.png',
        player: { avatar_url: 'uploads/players/avatar.png' },
        organizer: { logo: 'https://cdn.example.test/logo.png' },
        image_position: 'center',
      },
    }),
  });

  const response = await apiClient.get('/api/home');
  assert.equal(response.data.cover_image_url, 'http://localhost:7000/uploads/covers/event.png');
  assert.equal(response.data.player.avatar_url, 'http://localhost:7000/uploads/players/avatar.png');
  assert.equal(response.data.organizer.logo, 'https://cdn.example.test/logo.png');
  assert.equal(response.data.image_position, 'center');
});

test('public auth calls can explicitly omit a previously stored bearer token', async (t) => {
  stubBrowser(t);
  saveAuthSession({ data: { token: 'old-token' } });
  let authorization = 'not-called';
  globalThis.fetch = async (_url, options) => {
    authorization = options.headers.Authorization;
    return { ok: true, json: async () => ({ success: 1 }) };
  };
  await apiClient.post('/api/auth/login', { email: 'player@example.com', password: 'secret' }, { token: '' });
  assert.equal(authorization, undefined);
});

test('authenticated 401 clears token, while 403 and server errors preserve it', async (t) => {
  stubBrowser(t);
  saveAuthSession({ data: { token: 'preserve-token' } });
  globalThis.fetch = async () => ({ ok: false, status: 403, json: async () => ({ message: 'Forbidden' }) });
  await assert.rejects(apiClient.get('/api/profile', {}, { authenticated: true }), { status: 403 });
  assert.equal(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY), 'preserve-token');

  globalThis.fetch = async () => ({ ok: false, status: 503, json: async () => ({ message: 'Unavailable' }) });
  await assert.rejects(apiClient.get('/api/profile', {}, { authenticated: true }), { status: 503 });
  assert.equal(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY), 'preserve-token');

  globalThis.fetch = async () => ({ ok: false, status: 401, json: async () => ({ message: 'Unauthenticated' }) });
  await assert.rejects(apiClient.get('/api/profile', {}, { authenticated: true }), { status: 401 });
  assert.equal(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY), null);
});

test('stale 401 response cannot clear a newer token', async (t) => {
  stubBrowser(t);
  saveAuthSession({ data: { token: 'old-token' } });
  const oldSession = getAuthSessionSnapshot();
  let resolveFetch;
  globalThis.fetch = () => new Promise((resolve) => { resolveFetch = resolve; });
  const pending = apiClient.get('/api/profile', {}, { authenticated: true, token: oldSession.token, session: oldSession });
  saveAuthSession({ data: { token: 'new-token' } });
  resolveFetch({ ok: false, status: 401, json: async () => ({ message: 'Unauthenticated' }) });
  await assert.rejects(pending, { status: 401 });
  assert.equal(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY), 'new-token');
  clearAuthSession();
});

test('temporary Organizer access stays in this tab and leaves the ordinary login intact', async (t) => {
  stubBrowser(t);
  saveAuthSession({ data: { token: 'ordinary-organizer-token' } });
  saveAdminImpersonationSession({ token: 'temporary-admin-token', organizerName: 'CueBoard Club', expiresAt: new Date(Date.now() + 60000).toISOString() });
  assert.equal(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY), 'ordinary-organizer-token');
  assert.equal(getAuthSessionSnapshot().token, 'temporary-admin-token');
  assert.equal(getAuthSessionSnapshot().isImpersonation, true);

  let authorization;
  globalThis.fetch = async (_url, options) => {
    authorization = options.headers.Authorization;
    return { ok: true, json: async () => ({ success: 1 }) };
  };
  await apiClient.get('/api/profile', {}, { authenticated: true });
  assert.equal(authorization, 'Bearer temporary-admin-token');

  markAdminImpersonationExpired();
  assert.equal(getAuthSessionSnapshot().token, '');
  assert.equal(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY), 'ordinary-organizer-token');
  clearAdminImpersonationSession();
  assert.equal(getAuthSessionSnapshot().token, 'ordinary-organizer-token');
});

test('a blocked temporary session cannot fall back to the ordinary login in that tab', async (t) => {
  stubBrowser(t);
  saveAuthSession({ data: { token: 'ordinary-organizer-token' } });
  saveAdminImpersonationSession({ token: 'temporary-admin-token', organizerName: 'CueBoard Club', expiresAt: new Date(Date.now() + 60000).toISOString() });
  globalThis.fetch = async () => ({ ok: false, status: 403, json: async () => ({ message: 'Organizer access is blocked.' }) });
  await assert.rejects(apiClient.get('/api/organizer/dashboard', {}, { authenticated: true }), { status: 403 });
  assert.equal(getAdminImpersonationContext().status, 'blocked');
  assert.equal(getAuthSessionSnapshot().token, '');
  assert.equal(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY), 'ordinary-organizer-token');
});
