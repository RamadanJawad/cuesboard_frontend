import test from 'node:test';
import assert from 'node:assert/strict';
import { DISCIPLINE_LABEL_KEYS } from '../constants/competitionForm.js';
import en from '../i18n/locales/en.js';
import ar from '../i18n/locales/ar.js';
import { disciplinesForGameType, gameTypesFromCatalog, isDisciplineSelectionSupported, omitUnchangedDisciplineFields } from './competitionDisciplines.js';

const backendCatalog = [
  { id: 1, name: '8-Ball (Eight Ball)', gameType: 'Pool' },
  { id: 2, name: '9-Ball', gameType: 'Pool' },
  { id: 3, name: '10-Ball', gameType: 'Pool' },
  { id: 4, name: 'Blackball', gameType: 'Pool' },
  { id: 5, name: 'Snooker', gameType: 'Snooker' },
];

test('all 13 requested game labels resolve in English and Arabic', () => {
  const requestedLabels = [
    ['8-Ball', 'eightBall'],
    ['9-Ball', 'nineBall'],
    ['10-Ball', 'tenBall'],
    ['7-Ball', 'sevenBall'],
    ['Straight Pool (14.1 Continuous)', 'fourteenOneContinuous'],
    ['One Pocket', 'onePocket'],
    ['Bank Pool', 'bankPool'],
    ['Blackball', 'blackball'],
    ['Chinese 8-Ball (Heyball)', 'heyball'],
    ['15-Red Snooker', 'fifteenRedSnooker'],
    ['6-Red Snooker', 'sixRedsSnooker'],
    ['10-Red Snooker', 'tenRedSnooker'],
    ['Shoot-Out Snooker', 'snookerShootout'],
  ];

  for (const [label, key] of requestedLabels) {
    assert.equal(DISCIPLINE_LABEL_KEYS[label], key, `${label} should map to its canonical translation key`);
    assert.ok(en.competitionDisciplines[key], `${label} needs an English label`);
    assert.ok(ar.competitionDisciplines[key], `${label} needs an Arabic label`);
  }
});

test('both creation forms can derive the same categories and options from the backend catalog', () => {
  assert.deepEqual(gameTypesFromCatalog(backendCatalog), ['Pool', 'Snooker']);
  assert.deepEqual(disciplinesForGameType(backendCatalog, 'Pool').map(({ name }) => name), [
    '8-Ball (Eight Ball)', '9-Ball', '10-Ball', 'Blackball',
  ]);
  assert.deepEqual(disciplinesForGameType(backendCatalog, 'Snooker').map(({ name }) => name), ['Snooker']);
});

test('selection validation accepts only API values or an unchanged saved edit value', () => {
  assert.equal(isDisciplineSelectionSupported('Pool', '10-Ball', backendCatalog), true);
  assert.equal(isDisciplineSelectionSupported('Pool', '7-Ball', backendCatalog), false);
  assert.equal(isDisciplineSelectionSupported('Pool', 'Heyball', backendCatalog), false);
  assert.equal(isDisciplineSelectionSupported('Pool', 'Legacy Pool', backendCatalog, {
    allowUnchangedExisting: true,
    originalGameType: 'Pool',
    originalDiscipline: 'Legacy Pool',
  }), true);
  assert.equal(isDisciplineSelectionSupported('Pool', '9-Ball', backendCatalog, {
    allowUnchangedExisting: true,
    originalGameType: 'Pool',
    originalDiscipline: 'Legacy Pool',
  }), true);
  assert.equal(isDisciplineSelectionSupported('Snooker', 'Legacy Pool', backendCatalog, {
    allowUnchangedExisting: true,
    originalGameType: 'Pool',
    originalDiscipline: 'Legacy Pool',
  }), false);
});

test('edit payloads preserve existing unsupported values by omitting unchanged catalog fields', () => {
  const saved = {
    name: 'Legacy league',
    game_type: 'Pool',
    discipline: 'Legacy Pool',
  };
  assert.deepEqual(omitUnchangedDisciplineFields(saved, {
    gameType: 'Pool', discipline: 'Legacy Pool',
    originalGameType: 'Pool', originalDiscipline: 'Legacy Pool',
  }), { name: 'Legacy league' });

  assert.deepEqual(omitUnchangedDisciplineFields(saved, {
    gameType: 'Pool', discipline: '9-Ball',
    originalGameType: 'Pool', originalDiscipline: 'Legacy Pool',
  }), saved);
});
