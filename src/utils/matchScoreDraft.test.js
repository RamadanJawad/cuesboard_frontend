import assert from 'node:assert/strict';
import test from 'node:test';
import {
  appendDraftAdjustment,
  draftScoresFromAdjustments,
  normalizeScore,
  scoringDraftPayload,
  selectedPlayerAdjustment,
} from './matchScoreDraft.js';

const players = [{ id: 21, name: 'One' }, { id: 25, name: 'Two' }];

test('only the selected player receives an ordered local draft adjustment', () => {
  const selected = selectedPlayerAdjustment('21', 'plus');
  assert.deepEqual(selected, { player_id: 21, action: 'plus' });
  assert.deepEqual(draftScoresFromAdjustments([2, 4], players, [selected]), [3, 4]);
  assert.deepEqual(draftScoresFromAdjustments([2, 4], players, [
    selectedPlayerAdjustment('25', 'plus'),
    selectedPlayerAdjustment('25', 'minus'),
    selectedPlayerAdjustment('21', 'plus'),
  ]), [3, 4]);
});

test('an immediate opposite action for the same player cancels the unsaved action', () => {
  const plus = appendDraftAdjustment([], 21, 'plus');
  assert.deepEqual(plus, [{ player_id: 21, action: 'plus' }]);
  assert.deepEqual(appendDraftAdjustment(plus, 21, 'minus'), []);
  const minus = appendDraftAdjustment([{ player_id: 25, action: 'minus' }], 25, 'plus');
  assert.deepEqual(minus, []);
});

test('actions for another player preserve their order and are not cancelled', () => {
  const actions = appendDraftAdjustment([], 21, 'plus');
  const mixed = appendDraftAdjustment(actions, 25, 'plus');
  assert.deepEqual(appendDraftAdjustment(mixed, 21, 'minus'), [
    { player_id: 21, action: 'plus' },
    { player_id: 25, action: 'plus' },
    { player_id: 21, action: 'minus' },
  ]);
});

test('scores preserve unknown values and Minus never makes a local score negative', () => {
  assert.equal(normalizeScore(null), null);
  assert.equal(normalizeScore(-1), null);
  assert.deepEqual(draftScoresFromAdjustments([0, null], players, [
    selectedPlayerAdjustment(21, 'minus'),
    selectedPlayerAdjustment(25, 'plus'),
  ]), [0, null]);
});

test('submission payload includes the current revision and ordered adjustments only', () => {
  assert.deepEqual(scoringDraftPayload(6, [
    { player_id: 21, action: 'plus' },
    { player_id: 25, action: 'minus' },
  ]), {
    expected_score_revision: 6,
    adjustments: [{ player_id: 21, action: 'plus' }, { player_id: 25, action: 'minus' }],
  });
  assert.equal(scoringDraftPayload(null, [{ player_id: 21, action: 'plus' }]), null);
});
