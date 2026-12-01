import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canRemoveScoreWin,
  createScoreAdjustmentAction,
  flushScoreAdjustmentQueue,
  poolBallAppearance,
  poolBallIdsForDiscipline,
  projectScoreAdjustments,
  scoreAdjustmentErrorKind,
  scoreAdjustmentPayload,
  supportsRackFinishClassification,
} from './organizerScoreActions.js';

test('score actions use numeric player IDs and a unique UUID per click', () => {
  const keys = ['00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002'];
  const first = createScoreAdjustmentAction('15', 'plus', () => keys[0]);
  const second = createScoreAdjustmentAction(15, 'minus', () => keys[1]);

  assert.equal(first.player_id, 15);
  assert.equal(first.idempotency_key, keys[0]);
  assert.equal(second.idempotency_key, keys[1]);
  assert.notEqual(first.idempotency_key, second.idempotency_key);
  assert.equal(createScoreAdjustmentAction('not-a-player', 'plus'), null);
});

test('score adjustment payload matches the verified single-action contract', () => {
  const operation = createScoreAdjustmentAction(15, 'plus', () => 'click-key');
  assert.deepEqual(scoreAdjustmentPayload(operation, 7), {
    expected_score_revision: 7,
    idempotency_key: 'click-key',
    adjustments: [{ player_id: 15, action: 'plus' }],
  });
});

test('optimistic score projection applies queued clicks in order without dropping rapid actions', () => {
  const players = [{ id: '15' }, { id: '38' }];
  const queue = [
    { player_id: 15, action: 'plus' },
    { player_id: 15, action: 'plus' },
    { player_id: 38, action: 'minus' },
    { player_id: 38, action: 'plus' },
    { player_id: 15, action: 'minus' },
  ];

  assert.deepEqual(projectScoreAdjustments([2, 1], players, queue), [3, 1]);
  assert.deepEqual(projectScoreAdjustments([2, 1], players, [{ ...queue[0], suppressOptimism: true }, ...queue.slice(1)]), [2, 1]);
  assert.deepEqual(projectScoreAdjustments([2, 1], players, queue.map((operation) => ({ ...operation, suppressOptimism: true }))), [2, 1]);
});

test('Minus remains disabled at zero and for unknown or invalid scores', () => {
  assert.equal(canRemoveScoreWin(1), true);
  assert.equal(canRemoveScoreWin(0), false);
  assert.equal(canRemoveScoreWin(null), false);
  assert.equal(canRemoveScoreWin(-1), false);
});

test('finish classification requires a Pool rack profile and rack unit', () => {
  const profile = { mode: 'rack_based', unit_type: 'rack' };
  assert.equal(supportsRackFinishClassification('Pool', profile, { unit_type: 'rack' }), true);
  assert.equal(supportsRackFinishClassification('Snooker', profile, { unit_type: 'rack' }), false);
  assert.equal(supportsRackFinishClassification('Pool', { ...profile, mode: 'point_based' }, { unit_type: 'rack' }), false);
  assert.equal(supportsRackFinishClassification('Pool', profile, { unit_type: 'frame' }), false);
});

test('ball identifiers and appearance follow the discipline and API identifiers', () => {
  assert.deepEqual(poolBallIdsForDiscipline('9-Ball'), ['1','2','3','4','5','6','7','8','9']);
  assert.equal(poolBallIdsForDiscipline('10-Ball').length, 10);
  assert.equal(poolBallIdsForDiscipline('Eight Ball').length, 15);
  assert.equal(poolBallIdsForDiscipline('Blackball').length, 15);
  assert.deepEqual(poolBallAppearance('10', '10-Ball'), { color: 'blue', striped: true });
  assert.deepEqual(poolBallAppearance('8', 'Blackball'), { color: 'black', striped: false });
  assert.deepEqual(poolBallAppearance('12', 'Blackball'), { color: 'yellow', striped: true });
  assert.deepEqual(poolBallIdsForDiscipline('One Pocket'), []);
});

test('five rapid actions are serialized with the latest confirmed revision', async () => {
  const queue = Array.from({ length: 5 }, (_, index) => createScoreAdjustmentAction(15, 'plus', () => `key-${index}`));
  const requests = [];
  let revision = 4;

  const result = await flushScoreAdjustmentQueue(queue, {
    getRevision: () => revision,
    canContinue: () => true,
    submit: async (payload) => {
      requests.push(payload);
      revision += 1;
      return { score: { player_1: revision, player_2: 0 }, score_revision: revision };
    },
    onCommitted: (response) => { revision = response.score_revision; },
  });

  assert.equal(result.processed, 5);
  assert.deepEqual(requests.map((request) => request.expected_score_revision), [4, 5, 6, 7, 8]);
  assert.deepEqual(requests.map((request) => request.idempotency_key), ['key-0','key-1','key-2','key-3','key-4']);
  assert.equal(queue.length, 0);
});

test('rapid Minus clicks for one player retain separate keys and consume refreshed revisions in order', async () => {
  const queue = Array.from({ length: 5 }, (_, index) => createScoreAdjustmentAction(38, 'minus', () => `minus-${index}`));
  const requests = [];
  let revision = 10;

  const result = await flushScoreAdjustmentQueue(queue, {
    getRevision: () => revision,
    canContinue: () => true,
    submit: async (payload) => {
      requests.push(payload);
      revision += 1;
      return { score: { player_1: 2, player_2: 5 - (revision - 11) }, score_revision: revision };
    },
    onCommitted: (response) => { revision = response.score_revision; },
  });

  assert.equal(result.processed, 5);
  assert.deepEqual(requests.map((request) => request.expected_score_revision), [10, 11, 12, 13, 14]);
  assert.deepEqual(requests.map((request) => request.idempotency_key), ['minus-0', 'minus-1', 'minus-2', 'minus-3', 'minus-4']);
  assert.ok(requests.every((request) => request.adjustments[0].player_id === 38 && request.adjustments[0].action === 'minus'));
  assert.equal(queue.length, 0);
});

test('a 409 reloads state and retries only the uncommitted operation with its original key', async () => {
  const queue = [
    createScoreAdjustmentAction(15, 'plus', () => 'same-key'),
    createScoreAdjustmentAction(15, 'plus', () => 'next-key'),
  ];
  const requests = [];
  let revision = 2;
  let conflict = true;

  await flushScoreAdjustmentQueue(queue, {
    getRevision: () => revision,
    canContinue: () => true,
    submit: async (payload) => {
      requests.push(payload);
      if (conflict) {
        conflict = false;
        const error = new Error('stale revision');
        error.status = 409;
        throw error;
      }
      revision += 1;
      return { score_revision: revision, score: { player_1: revision, player_2: 0 } };
    },
    refresh: async () => { revision = 9; },
    onCommitted: (response) => { revision = response.score_revision; },
  });

  assert.equal(requests[0].idempotency_key, 'same-key');
  assert.equal(requests[1].idempotency_key, 'same-key');
  assert.equal(requests[0].expected_score_revision, 2);
  assert.equal(requests[1].expected_score_revision, 9);
  assert.equal(requests[2].idempotency_key, 'next-key');
  assert.equal(requests[2].expected_score_revision, 10);
  assert.equal(queue.length, 0);
});

test('completed-match conflicts are terminal and never enter stale-revision retry', async () => {
  const queue = [createScoreAdjustmentAction(15, 'minus', () => 'terminal-key')];
  let refreshCount = 0;
  let submitCount = 0;
  const error = Object.assign(new Error('Conflict'), {
    status: 409,
    payload: { message: 'This match is complete. Score corrections cannot reverse its recorded winner or competition progression.' },
  });

  const result = await flushScoreAdjustmentQueue(queue, {
    getRevision: () => 8,
    canContinue: () => true,
    submit: async () => { submitCount += 1; throw error; },
    refresh: async () => { refreshCount += 1; },
  });

  assert.equal(result.errorKind, 'match_completed');
  assert.equal(submitCount, 1);
  assert.equal(refreshCount, 0);
  assert.equal(queue[0].suppressOptimism, true);
  assert.equal(queue.length, 1);
});

test('error classification distinguishes stale, completed, invalid, expired, and uncertain responses', () => {
  assert.equal(scoreAdjustmentErrorKind(Object.assign(new Error('Conflict'), { status: 409, payload: { message: 'Score revision is stale.' } })), 'stale_revision');
  assert.equal(scoreAdjustmentErrorKind(Object.assign(new Error('Conflict'), { status: 409, payload: { message: 'This match is complete.' } })), 'match_completed');
  assert.equal(scoreAdjustmentErrorKind(Object.assign(new Error('Invalid'), { status: 422 })), 'invalid');
  assert.equal(scoreAdjustmentErrorKind(Object.assign(new Error('Gone'), { status: 410 })), 'gone');
  assert.equal(scoreAdjustmentErrorKind(new TypeError('network interrupted')), 'uncertain');
});

test('a transport failure retains the operation identity and revision for a safe retry', async () => {
  const queue = [createScoreAdjustmentAction(38, 'minus', () => 'retry-key')];
  const requests = [];
  const transportError = new TypeError('network interrupted');
  const first = await flushScoreAdjustmentQueue(queue, {
    getRevision: () => 11,
    canContinue: () => true,
    submit: async (payload) => { requests.push(payload); throw transportError; },
    onCommitted: () => {},
  });

  assert.equal(first.error, transportError);
  assert.equal(queue.length, 1);
  assert.equal(queue[0].needsRefresh, true);
  assert.equal(queue[0].suppressOptimism, true);
  const second = await flushScoreAdjustmentQueue(queue, {
    getRevision: () => 99,
    canContinue: () => true,
    submit: async (payload) => { requests.push(payload); return { score_revision: 12 }; },
    refresh: async () => {},
    onCommitted: () => {},
  });

  assert.equal(second.processed, 1);
  assert.equal(requests[0].idempotency_key, requests[1].idempotency_key);
  assert.equal(requests[0].expected_score_revision, 11);
  assert.equal(requests[1].expected_score_revision, 99);
  assert.equal(queue.length, 0);
});

test('Challenge stale revisions stop for refresh and never retry automatically', async () => {
  const queue = [createScoreAdjustmentAction(38, 'plus', () => 'stale-key')];
  const requests = [];
  let refreshCount = 0;
  const error = Object.assign(new Error('Challenge score revision is stale.'), { status: 409 });
  const result = await flushScoreAdjustmentQueue(queue, {
    getRevision: () => 11,
    canContinue: () => true,
    submit: async (payload) => { requests.push(payload); throw error; },
    refresh: async () => { refreshCount += 1; },
    autoRetryStale: false,
  });

  assert.equal(result.errorKind, 'stale_revision');
  assert.equal(requests.length, 1);
  assert.equal(refreshCount, 0, 'the scorer refreshes only when the user retries');
  assert.equal(queue[0].needsRefresh, true);
  assert.equal(queue[0].suppressOptimism, true);
});

test('Challenge uncertain score retries retain the original revision after an authoritative refresh', async () => {
  const queue = [createScoreAdjustmentAction(38, 'minus', () => 'uncertain-key')];
  const requests = [];
  await flushScoreAdjustmentQueue(queue, {
    getRevision: () => 11,
    canContinue: () => true,
    submit: async (payload) => { requests.push(payload); throw new TypeError('network interrupted'); },
    onCommitted: () => {},
  });
  const retry = await flushScoreAdjustmentQueue(queue, {
    getRevision: () => 99,
    canContinue: () => true,
    submit: async (payload) => { requests.push(payload); return { score_revision: 12 }; },
    refresh: async () => {},
    onCommitted: () => {},
    preserveUncertainPayload: true,
  });

  assert.equal(retry.processed, 1);
  assert.equal(requests[1].idempotency_key, 'uncertain-key');
  assert.equal(requests[1].expected_score_revision, 11);
});

