import test from 'node:test';
import assert from 'node:assert/strict';
import { getTimeZoneGroups, getTimeZoneIds } from './timeZones.js';

test('time zone options include UTC and the runtime IANA zone database', () => {
  const ids = getTimeZoneIds();

  assert.ok(ids.includes('UTC'));
  assert.ok(ids.includes('Europe/London'));
  assert.ok(ids.includes('Africa/Cairo'));
  assert.ok(ids.length > 350);
  assert.equal(new Set(ids).size, ids.length);
});

test('time zone options are grouped and keep IANA IDs as their values', () => {
  const groups = getTimeZoneGroups();
  const london = groups.flatMap(({ options }) => options).find(({ value }) => value === 'Europe/London');

  assert.ok(groups.some(({ label }) => label === 'Europe'));
  assert.equal(london.value, 'Europe/London');
  assert.match(london.label, /London · UTC/);
});
