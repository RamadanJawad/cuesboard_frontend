import assert from 'node:assert/strict';
import test from 'node:test';
import { createChallengeScoringAdapter, normalizeChallengeScoringState } from './challengeScoringAdapter.js';

function challengeState(overrides = {}) {
  return {
    challenge: {
      id: 42,
      player_1_id: 11,
      player_1: { id: 11, full_name: 'Player One' },
      player_2_id: 12,
      player_2: { id: 12, full_name: 'Player Two' },
      discipline: '9-Ball',
      win_condition_type: 'best_of',
      best_of: 5,
      winning_target: 3,
      maximum_units: 5,
      challenge_statuses: 'in_progress',
      player_1_score: 2,
      player_2_score: 1,
      score_revision: 7,
      scoring_profile: { mode: 'rack_based', unit_type: 'rack', result_entry: 'manual_unit_winner' },
      ...overrides,
    },
    scoring_profile: { mode: 'rack_based', unit_type: 'rack', result_entry: 'manual_unit_winner' },
    current_unit: null,
    history: [],
    can_start_unit: true,
  };
}

test('Challenge state maps into the shared workspace without changing unit wins into points', () => {
  const state = normalizeChallengeScoringState(challengeState());
  assert.equal(state.match.player_1_score, 2);
  assert.equal(state.match.player_2_score, 1);
  assert.equal(state.match.score_revision, 7);
  assert.equal(state.match.status, 'in_progress');
  assert.equal(state.match.player_1.full_name, 'Player One');
  assert.equal(state.winning_target, 3);
  assert.equal(state.maximum_units, 5);
  assert.equal(state.competition.id, null);
});

test('every Challenge scoring mutation receives the current revision and a UUID', async () => {
  const calls = [];
  const adapter = createChallengeScoringAdapter({
    dispatch: async (type, payload) => { calls.push({ type, ...payload }); return challengeState(); },
    getRevision: () => 3,
    idempotencyFactory: () => 'scoring-uuid',
  });
  await adapter.startMatch('42', '11');
  await adapter.startUnit('42');
  await adapter.updateUnitScore('42', '91', { player_1_points: 8, player_2_points: 2 });
  await adapter.recordShot('42', '91', { player_id: 11, shot_type: 'pot_attempt', shot_result: 'success', ball_types: ['1'], idempotency_key: 'shot-uuid' });
  await adapter.undoShot('42', '91');
  await adapter.completeUnit('42', '91', '11');
  await adapter.submitScoreAdjustment('42', {
    adjustments: [{ player_id: 11, action: 'plus' }],
    expected_score_revision: 3,
    idempotency_key: 'adjustment-uuid',
  });

  assert.ok(calls.every((call) => call.type === 'challenges/mutateScoring'));
  assert.ok(calls.every((call) => call.payload.expected_score_revision === 3 && call.payload.idempotency_key));
  assert.deepEqual(calls[0].payload, { breaker_player_id: 11, expected_score_revision: 3, idempotency_key: 'scoring-uuid' });
  assert.deepEqual(calls[6].payload.adjustments, [{ player_id: 11, action: 'plus' }]);
  assert.equal(calls[6].payload.adjustments.length, 1);
});

test('an uncertain retry reuses the exact Challenge payload and UUID', async () => {
  let revision = 4;
  let sequence = 0;
  const calls = [];
  let failOnce = true;
  const adapter = createChallengeScoringAdapter({
    dispatch: async (_type, request) => {
      calls.push(request.payload);
      if (failOnce) { failOnce = false; throw new TypeError('network unavailable'); }
      return challengeState();
    },
    getRevision: () => revision,
    idempotencyFactory: () => `uuid-${++sequence}`,
  });
  const shot = { player_id: 11, shot_type: 'pot_attempt', shot_result: 'success', ball_types: ['1'] };
  await assert.rejects(adapter.recordShot('42', '91', shot), TypeError);
  revision = 9;
  await adapter.recordShot('42', '91', shot);

  assert.deepEqual(calls[1], calls[0]);
  assert.equal(calls[1].expected_score_revision, 4);
  assert.equal(calls[1].idempotency_key, 'uuid-1');
});

test('a refreshed stale revision starts a changed request with a fresh UUID', async () => {
  let revision = 4;
  let sequence = 0;
  const calls = [];
  let failOnce = true;
  const adapter = createChallengeScoringAdapter({
    dispatch: async (_type, request) => {
      calls.push(request.payload);
      if (failOnce) { failOnce = false; throw Object.assign(new Error('stale score revision'), { status: 409 }); }
      return challengeState();
    },
    getRevision: () => revision,
    idempotencyFactory: () => `uuid-${++sequence}`,
  });
  await assert.rejects(adapter.startUnit('42'), /stale/);
  revision = 5;
  await adapter.startUnit('42');

  assert.equal(calls[0].expected_score_revision, 4);
  assert.equal(calls[0].idempotency_key, 'uuid-1');
  assert.equal(calls[1].expected_score_revision, 5);
  assert.equal(calls[1].idempotency_key, 'uuid-2');
});

test('a shared Challenge scorer sends scoring mutations with a stable capability and idempotency key', async () => {
  const originalFetch = globalThis.fetch;
  const token = 'b'.repeat(64);
  const requests = [];
  let failOnce = true;
  let sequence = 0;
  globalThis.fetch = async (url, options) => {
    requests.push({ url: String(url), options });
    if (failOnce) {
      failOnce = false;
      throw new TypeError('connection interrupted');
    }
    return {
      ok: true,
      status: 200,
      json: async () => ({ success: 1, data: challengeState() }),
    };
  };

  try {
    const adapter = createChallengeScoringAdapter({
      dispatch: async () => { throw new Error('shared scorer must not use authenticated Vuex dispatch'); },
      getRevision: () => 12,
      getScoringToken: () => token,
      idempotencyFactory: () => `shared-${++sequence}`,
    });

    await assert.rejects(adapter.startUnit('42'), TypeError);
    await adapter.startUnit('42');

    assert.equal(requests.length, 2);
    assert.ok(requests.every(({ url, options }) => url.endsWith('/api/shared-challenge-scoring/42/units')
      && options.headers.Authorization === `Scoring ${token}`));
    assert.deepEqual(JSON.parse(requests[1].options.body), JSON.parse(requests[0].options.body));
    assert.equal(JSON.parse(requests[1].options.body).expected_score_revision, 12);
    assert.equal(JSON.parse(requests[1].options.body).idempotency_key, 'shared-1');
    assert.equal(sequence, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
