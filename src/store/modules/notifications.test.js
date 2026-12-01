import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from 'vuex';
import { createNotificationsModule } from './notifications.js';

const notification = (id, overrides = {}) => ({
  id: String(id), type: 'competition.league.started', title: `League ${id}`, body: 'Fixtures are ready.',
  action_type: 'competition', action_id: 123, read_at: null, created_at: '2026-11-01T12:00:00Z', ...overrides,
});

function harness() {
  let locale = 'en';
  let unreadCount = 4;
  let intervalCallback;
  let clearedInterval = false;
  const calls = { list: [], counts: [], reads: [], markAll: 0 };
  let readResolve;
  let readDeferred = false;
  let listFailure = false;
  const service = {
    async list(filters, requestedLocale, session) {
      calls.list.push({ filters: { ...filters }, locale: requestedLocale, session });
      if (listFailure) throw new Error('Notifications are temporarily unavailable.');
      const language = requestedLocale === 'ar' ? 'AR' : 'EN';
      const items = filters.page === 2 ? [notification('3')] : [notification('1'), notification('2')];
      return {
        items: items.map((item) => ({ ...item, title: `${language} ${item.id}`, action_id: requestedLocale === 'ar' ? 999 : item.action_id })),
        pagination: { total: 3, count: items.length, perPage: filters.per_page, currentPage: filters.page, totalPages: 2, lastPage: 2 },
      };
    },
    async getUnreadCount(requestedLocale, session) {
      calls.counts.push({ locale: requestedLocale, session });
      return unreadCount;
    },
    markRead(id, requestedLocale) {
      calls.reads.push({ id, locale: requestedLocale });
      if (readDeferred) return new Promise((resolve) => { readResolve = resolve; });
      return Promise.resolve({ ...notification(id), title: `${requestedLocale} ${id}`, read_at: '2026-11-01T13:00:00Z' });
    },
    async markAllRead() { calls.markAll += 1; unreadCount = 0; return 2; },
  };
  const auth = {
    namespaced: true,
    state: () => ({ status: 'authenticated', sessionIdentity: 1 }),
    getters: {
      isAuthenticated: (state) => state.status === 'authenticated',
      sessionIdentity: (state) => state.sessionIdentity,
    },
    mutations: { SET_IDENTITY(state, identity) { state.sessionIdentity = identity; } },
  };
  const store = createStore({
    modules: {
      auth,
      notifications: createNotificationsModule({
        service,
        getLocale: () => locale,
        getSession: () => ({ token: `token-${store.state.auth.sessionIdentity}` }),
        now: () => 100_000,
        setIntervalFn(callback) { intervalCallback = callback; return 8; },
        clearIntervalFn() { clearedInterval = true; },
      }),
    },
  });
  const lease = Symbol('test-lease');
  return {
    store,
    calls,
    lease,
    setLocale(value) { locale = value; },
    setCount(value) { unreadCount = value; },
    failList() { listFailure = true; },
    deferRead() { readDeferred = true; },
    resolveRead(item) { readResolve(item); },
    intervalCallback: () => intervalCallback,
    clearedInterval: () => clearedInterval,
  };
}

test('authenticated session loads unread count and owns a single refresh timer', async () => {
  const h = harness();
  await h.store.dispatch('notifications/activateSession', { identity: 1, lease: h.lease });
  assert.equal(h.store.state.notifications.unreadCount, 4);
  assert.equal(h.calls.counts.length, 1);
  assert.equal(typeof h.intervalCallback(), 'function');
  await h.store.dispatch('notifications/releaseSession', { lease: h.lease });
  assert.equal(h.clearedInterval(), true);
});

test('list requests preserve pagination and apply the unread filter', async () => {
  const h = harness();
  await h.store.dispatch('notifications/activateSession', { identity: 1, lease: h.lease });
  await h.store.dispatch('notifications/fetchPage', { page: 2, perPage: 12, unreadOnly: true });
  assert.deepEqual(h.calls.list[0].filters, { page: 2, per_page: 12, unread: true });
  assert.equal(h.store.state.notifications.currentPage, 2);
  assert.equal(h.store.state.notifications.perPage, 12);
  assert.equal(h.store.state.notifications.items[0].id, '3');
});

test('page errors remain separate from empty results and retain the requested page for retry', async () => {
  const h = harness();
  await h.store.dispatch('notifications/activateSession', { identity: 1, lease: h.lease });
  h.failList();

  await assert.rejects(
    h.store.dispatch('notifications/fetchPage', { page: 2, unreadOnly: true }),
    /temporarily unavailable/,
  );

  assert.equal(h.store.state.notifications.currentPage, 2);
  assert.equal(h.store.state.notifications.listLoaded, false);
  assert.equal(h.store.state.notifications.listError, 'Notifications are temporarily unavailable.');
  assert.deepEqual(h.store.state.notifications.items, []);
});

test('language refresh requests new localized copy while preserving IDs, read state, and navigation metadata', async () => {
  const h = harness();
  await h.store.dispatch('notifications/activateSession', { identity: 1, lease: h.lease });
  await h.store.dispatch('notifications/fetchPage', { page: 1, perPage: 15, unreadOnly: false });
  h.store.commit('notifications/MARK_ONE_READ', {
    id: '1', notification: { ...notification('1'), read_at: '2026-11-01T12:30:00Z' },
  });
  h.setLocale('ar');
  await h.store.dispatch('notifications/refreshLocalized');

  const first = h.store.state.notifications.items[0];
  assert.equal(h.calls.list[1].locale, 'ar');
  assert.equal(first.id, '1');
  assert.equal(first.title, 'AR 1');
  assert.equal(first.read_at, '2026-11-01T12:30:00Z');
  assert.equal(first.action_type, 'competition');
  assert.equal(first.action_id, 123);
});

test('a language change during a read request keeps the newest localized text', async () => {
  const h = harness();
  await h.store.dispatch('notifications/activateSession', { identity: 1, lease: h.lease });
  await h.store.dispatch('notifications/fetchPage', { page: 1 });
  h.deferRead();
  const read = h.store.dispatch('notifications/markOneRead', '1');

  h.setLocale('ar');
  await h.store.dispatch('notifications/refreshLocalized');
  h.resolveRead({ ...notification('1'), title: 'EN 1', read_at: '2026-11-01T13:00:00Z' });
  await read;

  const item = h.store.state.notifications.items[0];
  assert.equal(item.title, 'AR 1');
  assert.equal(item.read_at, '2026-11-01T13:00:00Z');
});

test('rapid repeated reads share one API request and refresh the unread count', async () => {
  const h = harness();
  await h.store.dispatch('notifications/activateSession', { identity: 1, lease: h.lease });
  await h.store.dispatch('notifications/fetchPage', { page: 1 });
  h.deferRead();
  const first = h.store.dispatch('notifications/markOneRead', '1');
  const second = h.store.dispatch('notifications/markOneRead', '1');
  assert.equal(h.calls.reads.length, 1);
  h.resolveRead({ ...notification('1'), read_at: '2026-11-01T13:00:00Z' });
  await Promise.all([first, second]);
  assert.equal(h.store.state.notifications.items[0].read_at, '2026-11-01T13:00:00Z');
  assert.equal(h.calls.counts.length, 2);
});

test('mark all updates the shared page and unread count', async () => {
  const h = harness();
  await h.store.dispatch('notifications/activateSession', { identity: 1, lease: h.lease });
  await h.store.dispatch('notifications/fetchPage', { page: 1 });
  await h.store.dispatch('notifications/fetchPreview', { force: true });
  await Promise.all([
    h.store.dispatch('notifications/markAllRead'),
    h.store.dispatch('notifications/markAllRead'),
  ]);
  assert.equal(h.calls.markAll, 1);
  assert.equal(h.store.state.notifications.unreadCount, 0);
  assert.ok(h.store.state.notifications.items.every((item) => item.locallyRead));
  assert.ok(h.store.state.notifications.previewItems.every((item) => item.locallyRead));
});

test('switching authenticated identities clears notifications before the new account is loaded', async () => {
  const h = harness();
  await h.store.dispatch('notifications/activateSession', { identity: 1, lease: h.lease });
  await h.store.dispatch('notifications/fetchPage', { page: 1 });
  h.store.commit('auth/SET_IDENTITY', 2);
  h.setCount(9);
  await h.store.dispatch('notifications/activateSession', { identity: 2, lease: h.lease });
  assert.deepEqual(h.store.state.notifications.items, []);
  assert.equal(h.store.state.notifications.sessionIdentity, 2);
  assert.equal(h.store.state.notifications.unreadCount, 9);
});

test('a read response from the previous account cannot update the next account', async () => {
  const h = harness();
  await h.store.dispatch('notifications/activateSession', { identity: 1, lease: h.lease });
  await h.store.dispatch('notifications/fetchPage', { page: 1 });
  h.deferRead();
  const oldRead = h.store.dispatch('notifications/markOneRead', '1');

  h.store.commit('auth/SET_IDENTITY', 2);
  await h.store.dispatch('notifications/activateSession', { identity: 2, lease: h.lease });
  await h.store.dispatch('notifications/fetchPage', { page: 1 });
  h.resolveRead({ ...notification('1'), title: 'Stale account notification', read_at: '2026-11-01T13:00:00Z' });
  await oldRead;

  const item = h.store.state.notifications.items[0];
  assert.equal(item.title, 'EN 1');
  assert.equal(item.read_at, null);
  assert.equal(item.locallyRead, undefined);
});
