import assert from 'node:assert/strict';
import test from 'node:test';
import { createStore } from 'vuex';
import { createChallengesModule } from './challenges.js';

function testStore(service) {
  return createStore({ modules: { challenges: createChallengesModule({ service }) } });
}

test('list action selects the public or authenticated endpoint and normalizes server pages', async () => {
  const calls = [];
  const service = {
    list: async (query) => { calls.push(['public', query]); return { data: [{ id: 1 }], total: 21, per_page: 10, current_page: 2, total_pages: 3 }; },
    mine: async (query) => { calls.push(['mine', query]); return { data: [{ id: 2 }], total: 1, per_page: 10, current_page: 1, total_pages: 1 }; },
  };
  const store = testStore(service);
  await store.dispatch('challenges/fetchList', { status: 'completed', page: 2, perPage: 10 });
  await store.dispatch('challenges/fetchList', { mine: true, status: 'in_progress' });

  assert.equal(calls[0][0], 'public');
  assert.equal(calls[1][0], 'mine');
  assert.deepEqual(store.getters['challenges/items'], [{ id: 2 }]);
  assert.deepEqual(store.getters['challenges/pagination'], { total: 1, count: 1, perPage: 10, currentPage: 1, totalPages: 1 });
});

test('live Challenge socket events update list scores without allowing older revisions to overwrite them', async () => {
  const store = testStore({
    list: async () => ({
      data: [{ id: 42, player_1_score: 0, player_2_score: 1, score_revision: 3, challenge_statuses: 'in_progress' }],
      total: 1,
      per_page: 20,
      current_page: 1,
    }),
  });
  await store.dispatch('challenges/fetchList');

  await store.dispatch('challenges/applyLiveScore', {
    id: '42',
    event: {
      challengeId: '42',
      scoreRevision: 4,
      playerOneScore: 1,
      playerTwoScore: 1,
      challengeStatuses: 'in_progress',
      winnerId: null,
      updatedAt: '2026-11-16T12:00:00Z',
    },
  });
  await store.dispatch('challenges/applyLiveScore', {
    id: '42',
    event: {
      challengeId: '42',
      scoreRevision: 3,
      playerOneScore: 0,
      playerTwoScore: 1,
      challengeStatuses: 'in_progress',
    },
  });

  const { player_1_score, player_2_score, score_revision } = store.getters['challenges/items'][0];
  assert.deepEqual({ player_1_score, player_2_score, score_revision }, { player_1_score: 1, player_2_score: 1, score_revision: 4 });
});

test('details combines authoritative score and unit history without changing the Challenge DTO', async () => {
  const challenge = { id: 42, player_1_score: 2, player_2_score: 1, challenge_statuses: 'in_progress' };
  const store = testStore({
    get: async () => ({ challenge, history: [{ id: 8 }] }),
    getScore: async () => ({ score: { player_1: 2, player_2: 1 }, score_revision: 3 }),
    getUnits: async () => ({ units: [{ id: 8, number_of_units_player_1: 2, number_of_units_player_2: 1, player_1_points: 18 }] }),
  });
  const result = await store.dispatch('challenges/fetchDetails', 42);

  assert.deepEqual(result.challenge, challenge);
  assert.deepEqual(result.score.score, { player_1: 2, player_2: 1 });
  assert.deepEqual(result.units, [{ id: 8, number_of_units_player_1: 2, number_of_units_player_2: 1, player_1_points: 18 }]);
  assert.equal(store.getters['challenges/detail'](42).challenge.player_1_score, 2);
});

test('mutations commit their Challenge response without touching Competition modules', async () => {
  const response = { challenge: { id: 42, player_1_score: 1, score_revision: 2 }, current_unit: { id: 9 } };
  const store = testStore({ startUnit: async () => response });
  const result = await store.dispatch('challenges/mutateScoring', { id: 42, operation: 'startUnit', payload: { expected_score_revision: 1, idempotency_key: 'key' } });

  assert.deepEqual(result, response);
  assert.deepEqual(store.getters['challenges/scoring'](42), response);
  assert.equal(store.getters['challenges/detail'](42).challenge.player_1_score, 1);
});

test('successful creation returns its Challenge ID even if list refresh fails', async () => {
  let createCount = 0;
  const store = testStore({
    create: async () => { createCount += 1; return { challenge: { id: 842, can_manage: true } }; },
    list: async () => { throw new Error('List refresh unavailable'); },
  });
  const result = await store.dispatch('challenges/create', { idempotency_key: 'create-once' });

  assert.equal(result.challenge.id, 842);
  assert.equal(result.challenge.can_manage, true);
  assert.equal(createCount, 1);
  assert.match(store.getters['challenges/listError'], /List refresh unavailable/);
});

test('confirmed deletion removes list, detail, scoring, and loading caches for the Challenge', async () => {
  const service = {
    list: async () => ({ data: [{ id: 42 }, { id: 43 }], total: 2, count: 2, per_page: 20, current_page: 1 }),
    get: async () => ({ challenge: { id: 42, can_manage: true } }),
    getScore: async () => ({ score: { player_1: 1, player_2: 0 }, score_revision: 1 }),
    getUnits: async () => ({ units: [{ id: 7 }] }),
    getScoring: async () => ({ challenge: { id: 42, can_manage: true }, current_unit: { id: 7 } }),
    deleteChallenge: async () => null,
  };
  const store = testStore(service);
  await store.dispatch('challenges/fetchList');
  await store.dispatch('challenges/fetchDetails', 42);
  await store.dispatch('challenges/fetchScoring', 42);
  await store.dispatch('challenges/deleteChallenge', 42);

  assert.deepEqual(store.getters['challenges/items'], [{ id: 43 }]);
  assert.equal(store.getters['challenges/detail'](42), null);
  assert.equal(store.getters['challenges/scoring'](42), null);
  assert.equal(store.getters['challenges/detailUnavailable'](42), true);
  assert.equal(store.getters['challenges/pagination'].total, 1);
  await assert.rejects(store.dispatch('challenges/fetchDetails', 42), { status: 404 });
});

test('HTTP 404 after a missed deletion event clears stale Challenge state', async () => {
  let detailCalls = 0;
  const notFound = Object.assign(new Error('Not found'), { status: 404 });
  const service = {
    list: async () => ({ data: [{ id: 42 }], total: 1, count: 1 }),
    get: async () => { detailCalls += 1; if (detailCalls > 1) throw notFound; return { challenge: { id: 42 } }; },
    getScore: async () => ({ score: { player_1: 0, player_2: 0 }, score_revision: 0 }),
    getUnits: async () => ({ units: [] }),
    getScoring: async () => ({ challenge: { id: 42 } }),
  };
  const store = testStore(service);
  await store.dispatch('challenges/fetchList');
  await store.dispatch('challenges/fetchDetails', 42);
  await store.dispatch('challenges/fetchScoring', 42);
  await assert.rejects(store.dispatch('challenges/fetchDetails', 42), { status: 404 });

  assert.equal(store.getters['challenges/detail'](42), null);
  assert.equal(store.getters['challenges/scoring'](42), null);
  assert.deepEqual(store.getters['challenges/items'], []);
  assert.equal(store.getters['challenges/detailUnavailable'](42), true);
});

test('an in-flight detail response cannot restore a Challenge after deletion cleanup', async () => {
  let resolveDetail;
  const detailRequest = new Promise((resolve) => { resolveDetail = resolve; });
  const service = {
    get: () => detailRequest,
    getScore: async () => ({ score: { player_1: 0, player_2: 0 }, score_revision: 0 }),
    getUnits: async () => ({ units: [] }),
  };
  const store = testStore(service);
  const pending = store.dispatch('challenges/fetchDetails', 42);
  await store.dispatch('challenges/markUnavailable', 42);
  resolveDetail({ challenge: { id: 42 } });
  await assert.rejects(pending, { status: 404 });

  assert.equal(store.getters['challenges/detail'](42), null);
  assert.equal(store.getters['challenges/detailUnavailable'](42), true);
});
