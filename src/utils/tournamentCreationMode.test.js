import test from 'node:test';
import assert from 'node:assert/strict';
import {
  QUICK_CREATE_EXCLUDED_API_KEYS,
  QUICK_CREATE_EXCLUDED_FIELDS,
  TOURNAMENT_CREATION_MODES,
  getTournamentWizardStepKeys,
  hasQuickTournamentAdditionalReviewDetails,
  isQuickCreateApiFieldExcluded,
  isQuickCreateFieldExcluded,
  mapTournamentWizardStep,
  normalizeTournamentCreationMode,
} from './tournamentCreationMode.js';

test('valid URL modes are honored, with Normal Create as the fallback', () => {
  assert.equal(normalizeTournamentCreationMode('quick'), 'quick');
  assert.equal(normalizeTournamentCreationMode('normal'), 'normal');
  assert.equal(normalizeTournamentCreationMode('invalid'), 'normal');
});

test('Quick Create has five steps and preserves the matching position when switching modes', () => {
  assert.deepEqual(getTournamentWizardStepKeys('quick'), ['basic', 'game', 'venue', 'additional', 'review']);
  assert.deepEqual(getTournamentWizardStepKeys('normal'), ['basic', 'game', 'date', 'venue', 'additional', 'review']);
  assert.equal(mapTournamentWizardStep('quick', 'normal', 3), 4);
  assert.equal(mapTournamentWizardStep('quick', 'normal', 5), 6);
  assert.equal(mapTournamentWizardStep('normal', 'quick', 6), 5);
});

test('all declared Quick Create fields and nested API paths are centrally excluded', () => {
  for (const [section, fields] of Object.entries(QUICK_CREATE_EXCLUDED_FIELDS)) {
    for (const field of fields) assert.equal(isQuickCreateFieldExcluded(section, field, 'quick'), true, `${section}.${field}`);
  }
  for (const field of QUICK_CREATE_EXCLUDED_API_KEYS) assert.equal(isQuickCreateApiFieldExcluded(field, 'quick'), true, field);
  assert.equal(isQuickCreateApiFieldExcluded('tags.0', 'quick'), true);
  assert.equal(isQuickCreateApiFieldExcluded('documents.0', 'quick'), true);
  assert.equal(isQuickCreateApiFieldExcluded('visibility', 'normal'), false);
  assert.equal(TOURNAMENT_CREATION_MODES.QUICK, 'quick');
});

test('Quick Tournament hides Rules and Welcome Message in Quick mode only', () => {
  for (const field of ['rules', 'welcomeMessage']) {
    assert.equal(isQuickCreateFieldExcluded('additional', field, 'quick'), true, field);
    assert.equal(isQuickCreateFieldExcluded('additional', field, 'normal'), false, field);
  }
  assert.equal(isQuickCreateApiFieldExcluded('rules', 'quick'), true);
  assert.equal(isQuickCreateApiFieldExcluded('welcome_message', 'quick'), true);
  assert.equal(isQuickCreateApiFieldExcluded('rules', 'normal'), false);
  assert.equal(isQuickCreateApiFieldExcluded('welcome_message', 'normal'), false);
});

test('Quick Tournament review ignores hidden text and keeps visible notes and links', () => {
  assert.equal(hasQuickTournamentAdditionalReviewDetails({ rules: 'Hidden', welcomeMessage: 'Hidden' }), false);
  assert.equal(hasQuickTournamentAdditionalReviewDetails({ organizerNotes: 'Internal note' }), true);
  assert.equal(hasQuickTournamentAdditionalReviewDetails({ socialLinks: ['https://example.com'] }), true);
});
