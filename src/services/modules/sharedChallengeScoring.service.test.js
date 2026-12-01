import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError } from '../api/client.js';
import { createSharedChallengeScoringTransport } from './sharedChallengeScoring.service.js';

const token = 'a'.repeat(64);
const state = { challenge: { id: 42, score_revision: 5 } };
const response = (status, payload) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => payload,
});

test('shared Challenge scoring uses a bearer capability header and Challenge-only routes', async () => {
  const calls = [];
  const transport = createSharedChallengeScoringTransport({
    baseUrl: 'https://api.example.test',
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), options });
      return response(200, { success: 1, data: state });
    },
  });
  const mutation = { expected_score_revision: 5, idempotency_key: 'stable-key' };

  await transport.get(42, token);
  await transport.startUnit(42, token, mutation);
  await transport.updateUnitScore(42, 91, token, mutation);
  await transport.recordShot(42, 91, token, mutation);
  await transport.undoShot(42, 91, token, mutation);
  await transport.completeUnit(42, 91, token, mutation);
  await transport.adjustScore(42, token, mutation);

  assert.deepEqual(calls.map(({ url, options }) => [options.method, new URL(url).pathname]), [
    ['GET', '/api/shared-challenge-scoring/42'],
    ['POST', '/api/shared-challenge-scoring/42/units'],
    ['PATCH', '/api/shared-challenge-scoring/42/units/91/score'],
    ['POST', '/api/shared-challenge-scoring/42/units/91/shots'],
    ['POST', '/api/shared-challenge-scoring/42/units/91/shots/undo'],
    ['POST', '/api/shared-challenge-scoring/42/units/91/complete'],
    ['POST', '/api/shared-challenge-scoring/42/score-adjustments'],
  ]);
  assert.ok(calls.every(({ url, options }) => !url.includes(token)
    && options.headers.Authorization === `Scoring ${token}`
    && options.cache === 'no-store'
    && options.referrerPolicy === 'no-referrer'));
  assert.deepEqual(JSON.parse(calls[1].options.body), mutation);
});

test('shared Challenge scoring rejects malformed capabilities before making a request', async () => {
  let called = false;
  const transport = createSharedChallengeScoringTransport({
    baseUrl: 'https://api.example.test',
    fetchImpl: async () => { called = true; return response(200, { success: 1, data: state }); },
  });

  await assert.rejects(transport.get(42, 'not-a-capability'), (error) => error instanceof ApiError && error.status === 401);
  assert.equal(called, false);
});

test('shared Challenge scoring preserves a revoked capability response', async () => {
  const transport = createSharedChallengeScoringTransport({
    baseUrl: 'https://api.example.test',
    fetchImpl: async () => response(410, { success: 0, code: 410, message: 'This Challenge scoring link has ended.' }),
  });

  await assert.rejects(transport.get(42, token), (error) => error instanceof ApiError && error.status === 410);
});
