import assert from 'node:assert/strict';
import test from 'node:test';
import { createStore } from 'vuex';
import { createOrganizerPackagesModule } from './organizerPackages.js';

test('caches a successful catalog response until a forced retry is requested', async () => {
  let calls = 0;
  const packageItem = { id: 9, group_key: 'international', name: 'World Plan' };
  const store = createStore({
    modules: {
      organizerPackages: createOrganizerPackagesModule({
        async list() {
          calls += 1;
          return [packageItem];
        },
      }),
    },
  });

  assert.deepEqual(await store.dispatch('organizerPackages/fetch'), [packageItem]);
  assert.deepEqual(await store.dispatch('organizerPackages/fetch'), [packageItem]);
  assert.equal(calls, 1);
  assert.deepEqual(store.getters['organizerPackages/packages'], [packageItem]);
  assert.equal(store.getters['organizerPackages/hasLoaded'], true);
  await store.dispatch('organizerPackages/fetch', { force: true });
  assert.equal(calls, 2);
});

test('stores API error status and payload for the page retry state', async () => {
  const store = createStore({
    modules: {
      organizerPackages: createOrganizerPackagesModule({
        async list() {
          throw Object.assign(new Error('Catalog unavailable.'), {
            status: 503,
            payload: { message: 'Catalog unavailable.', errors: [{ field: 'catalog' }] },
          });
        },
      }),
    },
  });

  assert.equal(await store.dispatch('organizerPackages/fetch'), null);
  assert.deepEqual(store.getters['organizerPackages/error'], {
    message: 'Catalog unavailable.',
    status: 503,
    payload: { message: 'Catalog unavailable.', errors: [{ field: 'catalog' }] },
  });
  assert.equal(store.getters['organizerPackages/loading'], false);
});


test('requires confirmed history, submits the selected ID, refreshes it and blocks any pending request', async () => {
  const originalWindow = globalThis.window;
  globalThis.window = { sessionStorage: { getItem: () => null }, localStorage: { getItem: () => 'token' } };
  let requests = [];
  let sent;
  const store = createStore({ modules: { organizerPackages: createOrganizerPackagesModule({
    getMyPackageRequests: async () => requests,
    requestPackage: async (id) => { sent = id; requests = [{ id: 1, requested_package_id: id, status: 'pending' }]; return requests[0]; },
  }) } });
  try {
    await assert.rejects(store.dispatch('organizerPackages/submitRequest', 5));
    await store.dispatch('organizerPackages/loadPrivate', 'requests');
    await store.dispatch('organizerPackages/submitRequest', 5);
    assert.equal(sent, 5);
    assert.equal(store.getters['organizerPackages/pendingRequest'].requested_package_id, 5);
    await assert.rejects(store.dispatch('organizerPackages/submitRequest', 9));
    requests = [{ id: 1, status: 'rejected' }];
    await store.dispatch('organizerPackages/loadPrivate', 'requests');
    assert.equal(store.getters['organizerPackages/pendingRequest'], null);
  } finally { if (originalWindow === undefined) delete globalThis.window; else globalThis.window = originalWindow; }
});

test('history failure keeps eligibility unconfirmed and allows retry', async () => {
  const originalWindow = globalThis.window;
  globalThis.window = { sessionStorage: { getItem: () => null }, localStorage: { getItem: () => 'token' } };
  let fail = true;
  const store = createStore({ modules: { organizerPackages: createOrganizerPackagesModule({
    getMyPackageRequests: async () => { if (fail) throw new Error('offline'); return []; },
  }) } });
  try {
    await store.dispatch('organizerPackages/loadPrivate', 'requests');
    assert.equal(store.getters['organizerPackages/requestsError'].message, 'offline');
    await assert.rejects(store.dispatch('organizerPackages/submitRequest', 5));
    fail = false;
    await store.dispatch('organizerPackages/loadPrivate', 'requests');
    assert.equal(store.getters['organizerPackages/requestsError'], null);
    assert.equal(store.getters['organizerPackages/requestsLoaded'], true);
  } finally { if (originalWindow === undefined) delete globalThis.window; else globalThis.window = originalWindow; }
});

test('subscription refresh clears stale entitlement data and ignores responses after a session reset', async () => {
  const originalWindow = globalThis.window;
  globalThis.window = { sessionStorage: { getItem: () => null }, localStorage: { getItem: () => 'token' } };
  let resolveSubscriptions;
  const store = createStore({ modules: { organizerPackages: createOrganizerPackagesModule({
    getMySubscriptions: () => new Promise((resolve) => { resolveSubscriptions = resolve; }),
  }) } });
  try {
    const request = store.dispatch('organizerPackages/loadPrivate', 'subscriptions');
    assert.equal(store.state.organizerPackages.subscriptionsLoading, true);
    assert.deepEqual(store.state.organizerPackages.subscriptions, []);
    store.commit('organizerPackages/RESET_PRIVATE', 'new-session');
    resolveSubscriptions([{ id: 1, allow_multiple_scoreboard_devices: true }]);
    await request;
    assert.deepEqual(store.state.organizerPackages.subscriptions, []);
    assert.equal(store.state.organizerPackages.subscriptionsLoaded, false);
    assert.equal(store.state.organizerPackages.subscriptionsLoading, false);
  } finally { if (originalWindow === undefined) delete globalThis.window; else globalThis.window = originalWindow; }
});

test('failed subscription refresh does not retain the previously loaded entitlement snapshot', async () => {
  const originalWindow = globalThis.window;
  globalThis.window = { sessionStorage: { getItem: () => null }, localStorage: { getItem: () => 'token' } };
  let calls = 0;
  const store = createStore({ modules: { organizerPackages: createOrganizerPackagesModule({
    getMySubscriptions: async () => {
      calls += 1;
      if (calls === 1) return [{ id: 1, allow_multiple_scoreboard_devices: true }];
      throw new Error('offline');
    },
  }) } });
  try {
    await store.dispatch('organizerPackages/loadPrivate', 'subscriptions');
    assert.equal(store.state.organizerPackages.subscriptionsLoaded, true);
    await store.dispatch('organizerPackages/loadPrivate', 'subscriptions');
    assert.deepEqual(store.state.organizerPackages.subscriptions, []);
    assert.equal(store.state.organizerPackages.subscriptionsLoaded, false);
    assert.equal(store.state.organizerPackages.subscriptionsError.message, 'offline');
  } finally { if (originalWindow === undefined) delete globalThis.window; else globalThis.window = originalWindow; }
});
