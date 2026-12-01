import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildChallengeCreatePayload,
  supportedChallengeDisciplines,
  validateChallengeCreateForm,
} from './challengeForm.js';

const catalog = [
  { id: 1, name: '8-Ball (Eight Ball)' },
  { id: 7, name: 'Straight Pool (14.1 Continuous)' },
  { id: 8, name: 'One Pocket' },
  { id: 9, name: 'Bank Pool' },
  { id: 13, name: 'Shoot-Out Snooker' },
];
const commonForm = {
  playerProfileId: 11,
  player2Id: 12,
  discipline: catalog[0],
  scoringProfile: { result_entry: 'manual_unit_winner' },
  winConditionType: 'best_of',
  value: '5',
  breakFormat: 'alternate_break',
};

test('only the supported Challenge disciplines are filtered from the shared catalog', () => {
  assert.deepEqual(supportedChallengeDisciplines(catalog).map((item) => Number(item.id)), [1, 8, 9]);
  assert.equal(catalog.length, 5, 'the helper does not mutate the shared catalog');
});

test('Challenge form validates positive race-to values, odd best-of, and self-selection', () => {
  assert.equal(validateChallengeCreateForm(commonForm), '');
  assert.equal(validateChallengeCreateForm({ ...commonForm, value: '0' }), 'positive');
  assert.equal(validateChallengeCreateForm({ ...commonForm, value: '4' }), 'odd');
  assert.equal(validateChallengeCreateForm({ ...commonForm, winConditionType: 'race_to', value: '4' }), '');
  assert.equal(validateChallengeCreateForm({ ...commonForm, player2Id: 11 }), 'self');
  assert.equal(validateChallengeCreateForm({ ...commonForm, discipline: catalog[1] }), 'required');
});

test('create payload uses a canonical discipline name, one win condition, and one stable UUID field', () => {
  const payload = buildChallengeCreatePayload({
    player2Id: '12',
    discipline: catalog[0],
    scoringProfile: commonForm.scoringProfile,
    winConditionType: 'best_of',
    value: '5',
    breakFormat: 'alternate_break',
  }, () => 'challenge-create-uuid');
  assert.deepEqual(payload, {
    player_2_id: 12,
    discipline: '8-Ball (Eight Ball)',
    win_condition_type: 'best_of',
    best_of: 5,
    break_format: 'alternate_break',
    idempotency_key: 'challenge-create-uuid',
  });
  assert.equal('creator_user_id' in payload, false);
  assert.equal('player_1_id' in payload, false);
  assert.equal('race_to' in payload, false);
});

test('manual scoring options preserve One Pocket and Bank Pool defaults', () => {
  const onePocket = buildChallengeCreatePayload({
    ...commonForm,
    discipline: { id: 8, name: 'One Pocket' },
    scoringProfile: { result_entry: 'manual_unit_points', unit_target: 8 },
    unitTarget: undefined,
  }, () => 'one-pocket-uuid');
  assert.deepEqual(onePocket.scoring_options, { unit_target: 8 });

  const bankPool = buildChallengeCreatePayload({
    ...commonForm,
    discipline: { id: 9, name: 'Bank Pool' },
    scoringProfile: { result_entry: 'manual_unit_points', unit_target: 5, rack_variant: 'short_9_ball' },
    rackVariant: 'full_15_ball',
    unitTarget: undefined,
  }, () => 'bank-pool-uuid');
  assert.deepEqual(bankPool.scoring_options, { unit_target: 8, rack_variant: 'full_15_ball' });
});
