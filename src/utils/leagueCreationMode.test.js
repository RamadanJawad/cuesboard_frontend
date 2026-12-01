import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getLeagueWizardStepKeys,
  hasQuickLeagueAdditionalReviewDetails,
  isQuickLeagueApiFieldExcluded,
  isQuickLeagueFieldExcluded,
  isValidLeagueCreationMode,
  LEAGUE_CREATION_MODES,
  normalizeLeagueCreationMode,
  QUICK_LEAGUE_EXCLUDED_API_KEYS,
  QUICK_LEAGUE_EXCLUDED_FIELDS,
} from './leagueCreationMode.js';

test('league mode parsing keeps the URL choice local and edits remain Normal Create', () => {
  assert.equal(isValidLeagueCreationMode('quick'), true);
  assert.equal(isValidLeagueCreationMode('normal'), true);
  assert.equal(isValidLeagueCreationMode('invalid'), false);
  assert.equal(normalizeLeagueCreationMode('quick'), 'quick');
  assert.equal(normalizeLeagueCreationMode('invalid'), 'normal');
  assert.equal(normalizeLeagueCreationMode('quick', true), 'normal');
});

test('both league modes keep the League-specific season, venues, and review steps', () => {
  const expected = ['basic', 'game', 'schedule', 'venues', 'additional', 'review'];
  assert.deepEqual(getLeagueWizardStepKeys('quick'), expected);
  assert.deepEqual(getLeagueWizardStepKeys('normal'), expected);
  assert.equal(LEAGUE_CREATION_MODES.QUICK, 'quick');
});

test('Quick League excluded UI fields map to excluded API keys; Normal Create excludes nothing', () => {
  for (const [section, fields] of Object.entries(QUICK_LEAGUE_EXCLUDED_FIELDS)) {
    for (const field of fields) {
      assert.equal(isQuickLeagueFieldExcluded(section, field, 'quick'), true, `${section}.${field}`);
    }
  }
  for (const field of QUICK_LEAGUE_EXCLUDED_API_KEYS) {
    assert.equal(isQuickLeagueApiFieldExcluded(field, 'quick'), true, field);
  }
  assert.equal(isQuickLeagueApiFieldExcluded('documents.0', 'quick'), true);
  assert.equal(isQuickLeagueApiFieldExcluded('visibility', 'normal'), false);
  assert.equal(isQuickLeagueFieldExcluded('schedule', 'seasonName', 'quick'), false);
  assert.equal(isQuickLeagueFieldExcluded('additional', 'rules', 'quick'), true);
  assert.equal(isQuickLeagueFieldExcluded('additional', 'welcomeMessage', 'quick'), true);
  assert.equal(isQuickLeagueFieldExcluded('additional', 'rules', 'normal'), false);
  assert.equal(isQuickLeagueFieldExcluded('additional', 'welcomeMessage', 'normal'), false);
  assert.equal(isQuickLeagueApiFieldExcluded('rules', 'quick'), true);
  assert.equal(isQuickLeagueApiFieldExcluded('welcome_message', 'quick'), true);
  assert.equal(isQuickLeagueApiFieldExcluded('rules', 'normal'), false);
  assert.equal(isQuickLeagueApiFieldExcluded('welcome_message', 'normal'), false);
});

test('Quick League review omits hidden fields and only shows the additional card for visible links', () => {
  assert.equal(hasQuickLeagueAdditionalReviewDetails({ rules: 'Hidden', welcomeMessage: 'Hidden' }), false);
  assert.equal(hasQuickLeagueAdditionalReviewDetails({ socialLinks: ['https://example.com'] }), true);
});
