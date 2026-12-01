import test from 'node:test';
import assert from 'node:assert/strict';
import { organizerTimezoneValidationMessage } from './organizerProfileValidation.js';

test('organizer timezone validation supports Laravel keyed field errors', () => {
  assert.equal(organizerTimezoneValidationMessage({
    payload: { errors: { timezone: ['The selected timezone is invalid.'] } },
  }), 'The selected timezone is invalid.');
});

test('organizer timezone validation supports the API field/message list', () => {
  assert.equal(organizerTimezoneValidationMessage({
    payload: { errors: [{ field: 'timezone', message: 'Choose a valid IANA timezone.' }] },
  }), 'Choose a valid IANA timezone.');
});

test('organizer timezone validation ignores unrelated and malformed errors', () => {
  assert.equal(organizerTimezoneValidationMessage({ payload: { errors: { name: ['Required'] } } }), '');
  assert.equal(organizerTimezoneValidationMessage({ payload: { errors: [{ field: 'timezone', msg: 22 }] } }), '');
});
