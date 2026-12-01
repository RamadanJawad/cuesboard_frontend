import test from 'node:test';
import assert from 'node:assert/strict';
import {
  completeCompetitionIdempotencyKey,
  competitionPayloadFingerprint,
  getCompetitionIdempotencyKey,
} from './competitionIdempotency.js';

test('exact retries reuse an idempotency key and changed payloads get a new key', () => {
  const scope = `competition-test-${Date.now()}`;
  const payload = { player_names_to_add: ['Guest', 'Guest'], player_ids_to_remove: [25] };
  const first = getCompetitionIdempotencyKey(scope, payload);
  assert.equal(getCompetitionIdempotencyKey(scope, payload), first);
  const changed = getCompetitionIdempotencyKey(scope, { ...payload, player_names_to_add: ['Guest'] });
  assert.notEqual(changed, first);
  completeCompetitionIdempotencyKey(scope, changed);
  assert.notEqual(getCompetitionIdempotencyKey(scope, { ...payload, player_names_to_add: ['Guest'] }), changed);
});

test('multipart fingerprints retain duplicate names and indexed form order', () => {
  const first = new FormData();
  first.append('player_names[0]', 'Ahmed Hassan');
  first.append('player_names[1]', 'Ahmed Hassan');
  const retry = new FormData();
  retry.append('player_names[0]', 'Ahmed Hassan');
  retry.append('player_names[1]', 'Ahmed Hassan');
  assert.equal(competitionPayloadFingerprint(first), competitionPayloadFingerprint(retry));
});
