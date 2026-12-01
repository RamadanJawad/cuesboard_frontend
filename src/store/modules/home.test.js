import test from 'node:test';
import assert from 'node:assert/strict';
import homeModule from './home.js';

function validResponse() {
  return new Response(JSON.stringify({
    code: 200,
    success: 1,
    status: 1,
    errors: null,
    data: {
      stats: [
        { key: 'countries', value: 1 },
        { key: 'players', value: 42 },
        { key: 'tournaments', value: 3 },
      ],
      live_matches: [],
      featured_tournaments: [],
      popular_players: [],
      latest_news: [],
      upcoming_tournaments: [],
      section_status: { popular_players: { available: false } },
    },
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });
}

function context(state) {
  return {
    state,
    commit(type, payload) { homeModule.mutations[type](state, payload); },
  };
}

test('Home fetch deduplicates in-flight and already-loaded requests', async (t) => {
  const originalFetch = globalThis.fetch;
  let requestCount = 0;
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async () => {
    requestCount += 1;
    return validResponse();
  };

  const state = homeModule.state();
  const actionContext = context(state);
  await Promise.all([
    homeModule.actions.fetch(actionContext),
    homeModule.actions.fetch(actionContext),
  ]);
  await homeModule.actions.fetch(actionContext);

  assert.equal(requestCount, 1);
  assert.equal(state.loaded, true);
  assert.equal(state.loading, false);
  assert.equal(state.error, null);
});

test('Home fetch keeps API errors distinct and allows a retry', async (t) => {
  const originalFetch = globalThis.fetch;
  let shouldFail = true;
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async () => shouldFail
    ? new Response(JSON.stringify({ message: 'Unavailable' }), { status: 503, headers: { 'Content-Type': 'application/json' } })
    : validResponse();

  const state = homeModule.state();
  const actionContext = context(state);
  await homeModule.actions.fetch(actionContext);
  assert.equal(state.loaded, false);
  assert.match(state.error, /Unavailable|503/);

  shouldFail = false;
  await homeModule.actions.fetch(actionContext);
  assert.equal(state.loaded, true);
  assert.equal(state.error, null);
});
