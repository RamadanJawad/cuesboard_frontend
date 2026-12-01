import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCompetitionApiValidationError } from './competitionApiValidation.js';

test('normalizes the API field/message array and preserves its summary message', () => {
  const result = normalizeCompetitionApiValidationError({
    status: 422,
    payload: {
      code: 422,
      status: 0,
      errors: [
        { field: 'name', msg: 'The name field is required.' },
        { field: 'cover', msg: 'The cover field is required.' },
        { field: 'venues', msg: 'The venues field is required.' },
      ],
      message: 'The name field is required.',
      data: null,
    },
  });

  assert.deepEqual(result, {
    message: 'The name field is required.',
    errors: {
      name: 'The name field is required.',
      cover: 'The cover field is required.',
      venues: 'The venues field is required.',
    },
    firstField: 'name',
  });
});

test('normalizes keyed errors, camelCase fields, and indexed paths', () => {
  const result = normalizeCompetitionApiValidationError({
    payload: {
      code: '422',
      errors: {
        countryId: ['Choose a country.', 'The country is unavailable.'],
        'venues[0].name': ['Choose a venue.'],
      },
    },
  });

  assert.deepEqual(result, {
    message: 'Choose a country.',
    errors: {
      country_id: 'Choose a country. · The country is unavailable.',
      'venues.0.name': 'Choose a venue.',
    },
    firstField: 'country_id',
  });
});

test('returns a summary-only validation error and ignores non-validation failures', () => {
  assert.deepEqual(normalizeCompetitionApiValidationError({
    payload: { code: 422, message: 'Please correct the form.', errors: [] },
  }), { message: 'Please correct the form.', errors: {}, firstField: '' });
  assert.equal(normalizeCompetitionApiValidationError({ status: 500, message: 'Server error' }), null);
});
