import assert from 'node:assert/strict';
import test from 'node:test';
import { apiClient } from '../api/client.js';
import { challengesService } from './challenges.service.js';

function replaceClient(stubs, run) {
  const original = Object.fromEntries(Object.keys(stubs).map((key) => [key, apiClient[key]]));
  Object.assign(apiClient, stubs);
  return Promise.resolve().then(run).finally(() => Object.assign(apiClient, original));
}

const ok = { success: 1, status: 1, data: { accepted: true } };

test('public list uses only supported filters and server pagination parameters', async () => {
  const calls = [];
  await replaceClient({ get: async (...args) => { calls.push(args); return ok; } }, async () => {
    await challengesService.list({ status: 'in_progress', discipline: '9-Ball', playerId: 12, page: 3, perPage: 18 });
  });
  assert.deepEqual(calls, [[
    '/api/challenges',
    { status: 'in_progress', discipline: '9-Ball', player_id: 12, page: 3, per_page: 18 },
  ]]);
});

test('My Challenges uses its authenticated endpoint without unsupported discipline filters', async () => {
  const calls = [];
  await replaceClient({ get: async (...args) => { calls.push(args); return ok; } }, async () => {
    await challengesService.mine({ status: 'completed', page: 2, perPage: 10, discipline: 'ignored' });
  });
  assert.deepEqual(calls, [[
    '/api/me/challenges',
    { status: 'completed', page: 2, per_page: 10 },
    { authenticated: true },
  ]]);
});

test('all public Challenge reads use the standalone Challenge routes', async () => {
  const calls = [];
  await replaceClient({ get: async (...args) => { calls.push(args); return ok; } }, async () => {
    await challengesService.get(42);
    await challengesService.getScore(42);
    await challengesService.getUnits(42);
    await challengesService.getScoring(42);
  });
  assert.deepEqual(calls.map(([path]) => path), [
    '/api/challenges/42',
    '/api/challenges/42/score',
    '/api/challenges/42/units',
    '/api/challenges/42/scoring',
  ]);
  assert.deepEqual(calls[3][2], { authenticated: true });
});

test('create and scoring mutations preserve their exact payload and authenticated scope', async () => {
  const calls = [];
  await replaceClient({
    post: async (...args) => { calls.push(['post', ...args]); return ok; },
    patch: async (...args) => { calls.push(['patch', ...args]); return ok; },
    delete: async (...args) => { calls.push(['delete', ...args]); return { success: 1, status: 1, data: null }; },
  }, async () => {
    const createPayload = { player_2_id: 12, discipline: '9-Ball', win_condition_type: 'race_to', race_to: 5, break_format: 'alternate_break', idempotency_key: 'create-key' };
    const mutation = { expected_score_revision: 3, idempotency_key: 'mutation-key' };
    await challengesService.create(createPayload);
    await challengesService.startUnit(42, mutation);
    await challengesService.updateUnitScore(42, 91, { ...mutation, player_1_points: 8, player_2_points: 2 });
    await challengesService.recordShot(42, 91, { ...mutation, player_id: 11, shot_type: 'pot_attempt' });
    await challengesService.undoShot(42, 91, mutation);
    await challengesService.completeUnit(42, 91, { ...mutation, winner_id: 11 });
    await challengesService.adjustScore(42, { ...mutation, adjustments: [{ player_id: 11, action: 'plus' }] });
    await challengesService.cancel(42, mutation);
    assert.equal(await challengesService.deleteChallenge(42), null);
  });

  assert.deepEqual(calls.map(([method, path]) => [method, path]), [
    ['post', '/api/challenges'],
    ['post', '/api/challenges/42/units'],
    ['patch', '/api/challenges/42/units/91/score'],
    ['post', '/api/challenges/42/units/91/shots'],
    ['post', '/api/challenges/42/units/91/shots/undo'],
    ['post', '/api/challenges/42/units/91/complete'],
    ['post', '/api/challenges/42/score-adjustments'],
    ['post', '/api/challenges/42/cancel'],
    ['delete', '/api/challenges/42'],
  ]);
  assert.deepEqual(calls[0][2], {
    player_2_id: 12, discipline: '9-Ball', win_condition_type: 'race_to', race_to: 5,
    break_format: 'alternate_break', idempotency_key: 'create-key',
  });
  assert.ok(calls.every((call, index) => call.at(-1).authenticated === true));
});

test('Challenge deletion uses the authenticated DELETE endpoint and accepts the null response envelope', async () => {
  const calls = [];
  await replaceClient({ delete: async (...args) => { calls.push(args); return { code: 200, success: 1, status: 1, errors: null, message: 'Challenge deleted successfully', data: null }; } }, async () => {
    assert.equal(await challengesService.deleteChallenge('42/unsafe'), null);
  });
  assert.deepEqual(calls, [['/api/challenges/42%2Funsafe', { authenticated: true }]]);
});

test('create unwraps the Laravel envelope and preserves data.challenge.id', async () => {
  const envelope = {
    code: 201,
    success: 1,
    status: 1,
    errors: null,
    message: 'Challenge created successfully',
    data: {
      challenge: { id: 842, creator_user_id: 17, player_1_id: 61, can_manage: true },
      idempotent_replay: false,
    },
  };
  let postCount = 0;
  await replaceClient({ post: async () => { postCount += 1; return envelope; } }, async () => {
    const result = await challengesService.create({ idempotency_key: 'same-create-key' });
    assert.equal(result.challenge.id, 842);
    assert.equal(result.challenge.player_1_id, 61);
    assert.equal(result.idempotent_replay, false);
  });
  assert.equal(postCount, 1);
});

test('scoring access propagates the backend 403 without granting frontend access', async () => {
  const forbidden = Object.assign(new Error('Only the Challenge creator can manage scoring.'), { status: 403 });
  await replaceClient({ get: async () => { throw forbidden; } }, async () => {
    await assert.rejects(challengesService.getScoring(842), (error) => error === forbidden);
  });
});

test('Challenge scoring-share lifecycle uses authenticated Challenge endpoints', async () => {
  const calls = [];
  await replaceClient({
    get: async (...args) => { calls.push(['get', ...args]); return ok; },
    post: async (...args) => { calls.push(['post', ...args]); return ok; },
  }, async () => {
    await challengesService.getScoringAccess(842);
    await challengesService.generateScoringAccess(842);
    await challengesService.revokeScoringAccess(842);
    await challengesService.regenerateScoringAccess(842);
  });

  assert.deepEqual(calls, [
    ['get', '/api/challenges/842/scoring-access', {}, { authenticated: true }],
    ['post', '/api/challenges/842/scoring-access', {}, { authenticated: true }],
    ['post', '/api/challenges/842/scoring-access/revoke', {}, { authenticated: true }],
    ['post', '/api/challenges/842/scoring-access/regenerate', {}, { authenticated: true }],
  ]);
});
