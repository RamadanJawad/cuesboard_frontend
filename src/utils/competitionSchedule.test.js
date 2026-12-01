import test from 'node:test';
import assert from 'node:assert/strict';
import { competitionDurationMinutes, isValidIanaTimeZone, isValidLocalDate, serializeCompetitionLocalDateTime } from './competitionSchedule.js';

test('Competition timezone validation accepts saved IANA identifiers and rejects missing or invalid values', () => {
  assert.equal(isValidIanaTimeZone('Africa/Cairo'), true);
  assert.equal(isValidIanaTimeZone(''), false);
  assert.equal(isValidIanaTimeZone('Cairo/Nowhere'), false);
});

test('Competition match duration follows the backend hour and minute limits', () => {
  assert.equal(competitionDurationMinutes({ estimated_match_value: 2, estimated_match_type: 'hour' }), 120);
  assert.equal(competitionDurationMinutes({ estimatedMatchValue: '45', estimatedMatchType: 'minute' }), 45);
  assert.equal(competitionDurationMinutes({ estimated_match_value: null, estimated_match_type: null }), null);
  assert.equal(competitionDurationMinutes({ estimated_match_value: 13, estimated_match_type: 'hour' }), null);
  assert.equal(competitionDurationMinutes({ estimated_match_value: 61, estimated_match_type: 'minute' }), null);
});

test('local date/time serialization preserves the Competition-local API contract', () => {
  assert.equal(isValidLocalDate('2026-11-12'), true);
  assert.equal(isValidLocalDate('2026-02-31'), false);
  assert.equal(serializeCompetitionLocalDateTime('2026-11-12', '12:30', 'Africa/Cairo'), '2026-11-12 12:30:00');
  assert.throws(() => serializeCompetitionLocalDateTime('2026-11-12', '12:30', ''), /time zone/);
});
