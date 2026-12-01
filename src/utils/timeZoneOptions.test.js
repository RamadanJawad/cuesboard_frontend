import test from 'node:test';
import assert from 'node:assert/strict';
import { getTimeZoneLabel, getTimeZoneOptions } from './timeZoneOptions.js';

test('timezone labels show a friendly place and its canonical IANA identifier without an offset', () => {
  assert.equal(getTimeZoneLabel('Asia/Muscat'), 'Muscat (Asia/Muscat)');
  assert.equal(getTimeZoneLabel('Africa/Cairo'), 'Cairo (Africa/Cairo)');
  assert.equal(getTimeZoneLabel('UTC'), 'UTC');
  assert.equal(getTimeZoneLabel('America/Argentina/Buenos_Aires'), 'Buenos Aires (America/Argentina/Buenos_Aires)');
});

test('timezone options contain usable IANA identifiers and keep identifiers as submitted values', () => {
  const options = getTimeZoneOptions();
  assert.ok(options.some(({ value, label }) => value === 'Asia/Muscat' && label === 'Muscat (Asia/Muscat)'));
  assert.ok(options.every(({ value }) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: value });
      return true;
    } catch {
      return false;
    }
  }));
});
