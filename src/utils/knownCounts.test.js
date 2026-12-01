import test from 'node:test';
import assert from 'node:assert/strict';
import { knownCounts } from './knownCounts.js';

const statuses = ['pending', 'approved', 'rejected'];

test('knownCounts keeps explicit zero and omits missing or invalid counts', () => {
  assert.deepEqual(knownCounts({ pending: 0, approved: '4', rejected: null, waiting: 8, invalid: 'many', spaced: ' ', boolean: false }, [...statuses, 'spaced', 'boolean']), {
    pending: 0,
    approved: 4,
  });
});

test('knownCounts returns null when a response contains no known values', () => {
  assert.equal(knownCounts({ pending: '', approved: null }, statuses), null);
  assert.equal(knownCounts(null, statuses), null);
});
