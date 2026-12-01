import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { saveAuthSession } from '../api/client.js';
import { notificationAcceptLanguage, notificationsService } from './notifications.service.js';

const originalFetch = globalThis.fetch;
const originalWindow = globalThis.window;
let requests = [];

function storage() {
  const values = new Map();
  return {
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };
}

function setupFetch(body) {
  requests = [];
  globalThis.window = { localStorage: storage(), sessionStorage: storage(), dispatchEvent() {} };
  saveAuthSession({ data: { token: 'notification-test-token' } });
  globalThis.fetch = async (input, options) => {
    const url = new URL(input);
    requests.push({ url, options });
    const payload = typeof body === 'function' ? body(url, options) : body;
    return { ok: true, status: 200, json: async () => payload };
  };
}

function envelope(data) {
  return { code: 200, success: 1, status: 1, errors: null, message: 'ok', data };
}

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalWindow === undefined) delete globalThis.window;
  else globalThis.window = originalWindow;
});

test('notification list uses the authenticated API, list envelope, unread filter, and selected language', async () => {
  const item = {
    id: 'notification-uuid', type: 'competition.league.started', title: 'بدأ الدوري', body: 'بدأ دوري القاهرة.',
    action_type: 'competition', action_id: 123, read_at: null, created_at: '2026-11-01T12:00:00Z',
    translations: { ar: 'must not be used' }, image: '/must-not-be-used.png',
  };
  setupFetch(envelope({ total: 1, count: 1, per_page: 15, current_page: 1, total_pages: 1, last_page: 1, data: [item] }));

  const result = await notificationsService.list({ page: 1, per_page: 15, unread: true }, 'ar');

  assert.equal(requests.length, 1);
  assert.equal(requests[0].url.pathname, '/api/me/notifications');
  assert.deepEqual(Object.fromEntries(requests[0].url.searchParams), { page: '1', per_page: '15', unread: 'true' });
  assert.equal(requests[0].options.headers.Authorization, 'Bearer notification-test-token');
  assert.equal(requests[0].options.headers['Accept-Language'], 'ar-EG');
  assert.deepEqual(result.items[0], {
    id: 'notification-uuid', type: 'competition.league.started', title: 'بدأ الدوري', body: 'بدأ دوري القاهرة.',
    action_type: 'competition', action_id: 123, read_at: null, created_at: '2026-11-01T12:00:00Z',
  });
  assert.deepEqual(result.pagination, { total: 1, count: 1, perPage: 15, currentPage: 1, totalPages: 1, lastPage: 1 });
});

test('unread count, single-read, and read-all requests use the verified methods and localized header', async () => {
  setupFetch((url) => {
    if (url.pathname.endsWith('/unread-count')) return envelope({ count: 7 });
    if (url.pathname.endsWith('/read-all')) return envelope({ updated: 7 });
    return envelope({
      id: 'uuid/with slash', type: 'match.scheduled', title: 'Scheduled', body: 'Details', action_type: 'match',
      action_id: 45, read_at: '2026-11-01T12:05:00Z', created_at: '2026-11-01T12:00:00Z',
    });
  });

  assert.equal(await notificationsService.getUnreadCount('en'), 7);
  const updated = await notificationsService.markRead('uuid/with slash', 'en');
  assert.equal(await notificationsService.markAllRead('en'), 7);

  assert.deepEqual(requests.map(({ url, options }) => [url.pathname, options.method, options.headers['Accept-Language']]), [
    ['/api/me/notifications/unread-count', 'GET', 'en-US'],
    ['/api/me/notifications/uuid%2Fwith%20slash/read', 'PATCH', 'en-US'],
    ['/api/me/notifications/read-all', 'PATCH', 'en-US'],
  ]);
  assert.equal(updated.read_at, '2026-11-01T12:05:00Z');
});

test('regional and base locale values map to the API-supported language tags', () => {
  assert.equal(notificationAcceptLanguage('en'), 'en-US');
  assert.equal(notificationAcceptLanguage('en-US'), 'en-US');
  assert.equal(notificationAcceptLanguage('ar'), 'ar-EG');
  assert.equal(notificationAcceptLanguage('ar-EG'), 'ar-EG');
});
