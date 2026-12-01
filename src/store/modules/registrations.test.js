import test from 'node:test';
import assert from 'node:assert/strict';
import registrations from './registrations.js';
import { AUTH_TOKEN_STORAGE_KEY } from '../../services/api/client.js';

test('approved competition API errors remain visible in module state', async (t) => {
  const originalWindow = globalThis.window;
  const originalFetch = globalThis.fetch;
  globalThis.window = {
    localStorage: { getItem: (key) => key === AUTH_TOKEN_STORAGE_KEY ? 'player-test-token' : null },
    sessionStorage: { getItem: () => null },
  };
  globalThis.fetch = async () => ({
    ok: false,
    status: 403,
    json: async () => ({ message: 'Player access denied.' }),
  });
  t.after(() => {
    globalThis.window = originalWindow;
    globalThis.fetch = originalFetch;
  });

  const state = registrations.state();
  const context = {
    state,
    commit(type, payload) {
      registrations.mutations[type](state, payload);
    },
  };

  await assert.rejects(
    registrations.actions.fetchApprovedCompetitions(context, { filter: 'all', sort: 'date_desc' }),
    (error) => error.status === 403,
  );

  assert.equal(state.approvedCompetitions.loading, false);
  assert.equal(state.approvedCompetitions.error, 'Player access denied.');
  assert.deepEqual(state.approvedCompetitions.items, []);
  assert.equal(state.approvedCompetitions.pagination, null);
});
