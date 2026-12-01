import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearScoringCapabilityFragment,
  createSharedScoringTransport,
  isScoringCapabilityToken,
  readScoringCapabilityFromLocation,
} from './sharedScoring.service.js';

const token = 'a'.repeat(64);

test('scoring secret is read only from a valid URL fragment and can be stripped', () => {
  assert.equal(readScoringCapabilityFromLocation({ hash: '#' + token }), token);
  assert.equal(readScoringCapabilityFromLocation({ hash: '#not-a-token' }), '');
  assert.equal(isScoringCapabilityToken(token), true);
  assert.equal(isScoringCapabilityToken('Bearer ' + token), false);
  let replacement;
  clearScoringCapabilityFragment({
    state: { preserved: true },
    replaceState(state, unused, path) { replacement = { state, path }; },
  }, { pathname: '/shared-scoring', search: '?lang=en', hash: '#' + token });
  assert.deepEqual(replacement, { state: { preserved: true }, path: '/shared-scoring?lang=en' });
});

test('shared transport sends only the Scoring authorization scheme to shared endpoints', async () => {
  const calls = [];
  const transport = createSharedScoringTransport({
    baseUrl: 'https://api.example.test',
    fetchImpl: async (url, options) => {
      calls.push({ url: String(url), options });
      return {
        ok: true,
        async json() { return { success: 1, data: { accepted: true } }; },
      };
    },
  });

  await transport.get(token);
  await transport.submit(token, {
    expected_score_revision: 4,
    idempotency_key: 'draft-1',
    adjustments: [{ player_id: 21, action: 'plus' }],
  });
  await transport.complete(token, {
    expected_score_revision: 5,
    idempotency_key: 'finish-1',
    winner_id: 21,
    finish_type: 'break_and_run',
  });

  assert.equal(calls[0].url, 'https://api.example.test/api/shared-scoring');
  assert.equal(calls[0].options.headers.Authorization, 'Scoring ' + token);
  assert.equal(calls[0].options.headers.Authorization.includes('Bearer'), false);
  assert.equal(calls[0].options.referrerPolicy, 'no-referrer');
  const submitted = JSON.parse(calls[1].options.body);
  assert.equal(calls[1].url, 'https://api.example.test/api/shared-scoring/score');
  assert.deepEqual(submitted, {
    expected_score_revision: 4,
    idempotency_key: 'draft-1',
    adjustments: [{ player_id: 21, action: 'plus' }],
  });
  assert.equal('match_id' in submitted, false);
  assert.equal(calls[2].url, 'https://api.example.test/api/shared-scoring/complete');
  assert.equal(calls[2].options.headers.Authorization, 'Scoring ' + token);
  assert.deepEqual(JSON.parse(calls[2].options.body), {
    expected_score_revision: 5,
    idempotency_key: 'finish-1',
    winner_id: 21,
    finish_type: 'break_and_run',
  });
});

test('shared transport exposes HTTP 410 so the scorer can expire without retrying', async () => {
  const transport = createSharedScoringTransport({
    baseUrl: 'https://api.example.test',
    fetchImpl: async () => ({
      ok: false,
      status: 410,
      async json() { return { message: 'This shared scoring link has been revoked or the match is complete.' }; },
    }),
  });

  await assert.rejects(transport.get(token), (error) => error.status === 410);
});

test('shared scoring uses the production API prefix once and resolves relative player media at the backend host', async () => {
  let requestedUrl;
  const transport = createSharedScoringTransport({
    baseUrl: 'https://backend.cuesboard.com/api',
    fetchImpl: async (url) => {
      requestedUrl = String(url);
      return {
        ok: true,
        async json() {
          return { success: 1, data: { player_1: { image: '/uploads/players/one.png' } } };
        },
      };
    },
  });

  const result = await transport.get(token);
  assert.equal(requestedUrl, 'https://backend.cuesboard.com/api/shared-scoring');
  assert.equal(result.player_1.image, 'https://backend.cuesboard.com/uploads/players/one.png');
});
