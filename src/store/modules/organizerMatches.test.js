import test from 'node:test';
import assert from 'node:assert/strict';
import organizerModule from './organizer.js';
import { organizerService } from '../../services/modules/organizer.service.js';
import { AUTH_TOKEN_STORAGE_KEY } from '../../services/api/client.js';

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

function page(currentPage) {
  return {
    matches: [],
    pagination: { total: 31, count: 15, perPage: 15, currentPage, totalPages: 3 },
  };
}

test('loadAllMatches keeps the latest paginated filter request when an older response arrives later', async (t) => {
  const originalWindow = globalThis.window;
  const originalService = organizerService.getAllMatches;
  const pending = new Map();
  const requests = [];
  globalThis.window = {
    localStorage: { getItem: (key) => key === AUTH_TOKEN_STORAGE_KEY ? 'organizer-token' : '' },
    sessionStorage: { getItem: () => null },
  };
  organizerService.getAllMatches = (query) => {
    requests.push(query);
    const request = deferred();
    pending.set(query.page, request);
    return request.promise;
  };
  t.after(() => {
    globalThis.window = originalWindow;
    organizerService.getAllMatches = originalService;
  });

  const state = organizerModule.state();
  const context = {
    state,
    commit(type, payload) { organizerModule.mutations[type](state, payload); },
  };
  const older = organizerModule.actions.loadAllMatches(context, { page: 1, status: 'ready' });
  const latest = organizerModule.actions.loadAllMatches(context, { page: 2, status: 'completed' });

  pending.get(2).resolve(page(2));
  await latest;
  pending.get(1).resolve(page(1));
  await older;

  assert.deepEqual(requests, [{ page: 1, status: 'ready' }, { page: 2, status: 'completed' }]);
  assert.equal(state.allMatchesPagination.currentPage, 2);
  assert.equal(state.allMatchesLoading, false);
});
