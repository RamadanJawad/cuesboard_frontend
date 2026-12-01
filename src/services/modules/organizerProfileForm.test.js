import test from 'node:test';
import assert from 'node:assert/strict';
import { organizerProfileForm } from './organizerProfileForm.js';

const baseChanges = {
  countryId: '5',
  name: 'Cue Club',
  email: 'club@example.test',
  phone: '+20100000000',
  establishedAt: '1990',
};

test('profile FormData preserves existing fields and omits an untouched timezone key', () => {
  const form = organizerProfileForm(baseChanges);
  assert.equal(form.get('_method'), 'PUT');
  assert.equal(form.get('country_id'), '5');
  assert.equal(form.get('name'), 'Cue Club');
  assert.equal(form.get('email'), 'club@example.test');
  assert.equal(form.get('phone'), '+20100000000');
  assert.equal(form.get('established_at'), '1990');
  assert.equal(form.has('timezone'), false);
});

test('profile FormData submits the selected IANA timezone using the exact key', () => {
  const form = organizerProfileForm({ ...baseChanges, timezone: 'Asia/Muscat' });
  assert.equal(form.get('timezone'), 'Asia/Muscat');
  assert.equal(form.get('_method'), 'PUT');
});

test('profile FormData represents an explicit timezone clear as an empty multipart value', () => {
  const form = organizerProfileForm({ ...baseChanges, timezone: null });
  assert.equal(form.has('timezone'), true);
  assert.equal(form.get('timezone'), '');
});
