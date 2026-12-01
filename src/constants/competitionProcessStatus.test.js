import test from 'node:test';
import assert from 'node:assert/strict';
import { competitionProcessStatusKey } from './competitionProcessStatus.js';
import en from '../i18n/locales/en.js';
import ar from '../i18n/locales/ar.js';

test('maps supported competition process statuses to localized label keys', () => {
  assert.deepEqual(
    ['waiting_registration', 'match_generated', 'in_progress', 'completed', 'cancelled'].map(competitionProcessStatusKey),
    ['registrationPhase', 'matchesGenerated', 'inProgress', 'completed', 'cancelled'],
  );
});

test('provides the approved English and Arabic labels for every supported state', () => {
  const keys = ['registrationPhase', 'matchesGenerated', 'inProgress', 'completed', 'cancelled'];
  assert.deepEqual(keys.map((key) => en.competitionProcessStatus[key]), [
    'Registration Phase', 'Matches Generated', 'In Progress', 'Completed', 'Cancelled',
  ]);
  assert.deepEqual(keys.map((key) => ar.competitionProcessStatus[key]), [
    'مرحلة التسجيل', 'تم توليد المباريات', 'جارية', 'مكتملة', 'ملغاة',
  ]);
});

test('does not infer or display a label for missing or unknown process statuses', () => {
  for (const status of [null, undefined, '', 'published', 'unknown_state']) {
    assert.equal(competitionProcessStatusKey(status), '');
  }
});

test('normalizes harmless casing and surrounding whitespace', () => {
  assert.equal(competitionProcessStatusKey('  IN_PROGRESS '), 'inProgress');
});
