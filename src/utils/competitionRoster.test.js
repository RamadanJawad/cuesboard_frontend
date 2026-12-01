import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateRosterDiff,
  canEditCompetitionRoster,
  createLocalPlayerTag,
  hasRosterChanges,
  liveRosterRequiredError,
  normalizeCompetitionPlayerName,
  normalizeCompetitionPlayerNames,
  normalizeCompetitionParticipants,
  normalizePlayerIds,
  removeSelectedPlayer,
  resultingRosterCount,
  toggleSelectedPlayer,
} from './competitionRoster.js';

test('roster diffs contain only actual additions and removals as Player Profile IDs', () => {
  const diff = calculateRosterDiff([12, { id: 25 }, { id: 36 }], [{ id: '12' }, { id: 36 }, { id: 48 }, { id: 59 }]);
  assert.deepEqual(diff, { playerIdsToAdd: [48, 59], playerIdsToRemove: [25], playerNamesToAdd: [] });
  assert.equal(resultingRosterCount([12, 25, 36], [12, 36, 48, 59]), 4);
});

test('unchanged rosters produce empty deltas and duplicate IDs are normalized', () => {
  assert.deepEqual(normalizePlayerIds([12, '12', { id: 25 }, null, '']), [12, 25]);
  assert.deepEqual(calculateRosterDiff([12, 25], [{ id: '12' }, { id: 25 }]), {
    playerIdsToAdd: [], playerIdsToRemove: [], playerNamesToAdd: [],
  });
});

test('manual player names normalize whitespace, preserve Unicode and allow duplicate tags', () => {
  assert.deepEqual(normalizeCompetitionPlayerName('  أحمد   حسن  '), { valid: true, reason: '', name: 'أحمد حسن' });
  assert.deepEqual(normalizeCompetitionPlayerName('  Zoë  O’Connor  '), { valid: true, reason: '', name: 'Zoë O’Connor' });
  const first = createLocalPlayerTag('Ahmed Hassan');
  const second = createLocalPlayerTag('Ahmed Hassan');
  assert.equal(first.name, second.name);
  assert.notEqual(first.clientKey, second.clientKey);
  assert.equal(first.kind, 'new');
  assert.deepEqual(calculateRosterDiff([], [first, second]).playerNamesToAdd, ['Ahmed Hassan', 'Ahmed Hassan']);
});

test('manual player name validation rejects empty, control and overlength values', () => {
  assert.equal(normalizeCompetitionPlayerName('   ').reason, 'required');
  assert.equal(normalizeCompetitionPlayerName('Name\nPlayer').reason, 'control');
  assert.equal(normalizeCompetitionPlayerName('a'.repeat(256)).reason, 'length');
  assert.equal(normalizeCompetitionPlayerName('أ'.repeat(255)).valid, true);
});

test('manual player batch limit accepts 100 names and rejects a 101st', () => {
  assert.equal(normalizeCompetitionPlayerNames(Array.from({ length: 100 }, (_, index) => `Guest ${index}`)).length, 100);
  assert.throws(() => normalizeCompetitionPlayerNames(Array.from({ length: 101 }, (_, index) => `Guest ${index}`)), /maximum of 100/);
});

test('persisted participants normalize GET and mutation response IDs without fabricating IDs', () => {
  assert.deepEqual(normalizeCompetitionParticipants([
    { id: 12, name: 'Ahmed', image: null, is_placeholder: true },
    { player_id: 25, name: 'Omar', is_placeholder: true },
    { name: 'Not persisted' },
  ]), [
    { clientKey: 'existing-12-0', id: 12, playerId: 12, name: 'Ahmed', image: '', isPlaceholder: true, kind: 'existing' },
    { clientKey: 'existing-25-1', id: 25, playerId: 25, name: 'Omar', image: '', isPlaceholder: true, kind: 'existing' },
  ]);
});

test('mock mode enrollment failures have a stable code and empty deltas remain optional', () => {
  assert.equal(hasRosterChanges({ playerIdsToAdd: [], playerIdsToRemove: [], playerNamesToAdd: [] }), false);
  assert.equal(hasRosterChanges({ playerIdsToAdd: [48], playerIdsToRemove: [] }), true);
  assert.equal(hasRosterChanges({ playerIdsToAdd: [], playerIdsToRemove: [], playerNamesToAdd: ['Guest'] }), true);
  const error = liveRosterRequiredError();
  assert.equal(error.code, 'DIRECT_PLAYER_ENROLLMENT_LIVE_API_REQUIRED');
});

test('search selections accumulate across result pages without duplicates and can be removed locally', () => {
  const firstSearch = toggleSelectedPlayer([], { id: 12, full_name: 'Ahmed Hassan', image: '/ahmed.png' });
  const secondSearch = toggleSelectedPlayer(firstSearch, { id: 25, name: 'Sara Ali', image: '' });
  const duplicate = toggleSelectedPlayer(secondSearch, { id: '12', name: 'Ahmed Hassan' });
  assert.deepEqual(duplicate, [{ id: 25, name: 'Sara Ali', image: '' }]);
  assert.deepEqual(toggleSelectedPlayer(duplicate, { id: 12, full_name: 'Ahmed Hassan', image: '/ahmed.png' }), [
    { id: 25, name: 'Sara Ali', image: '' },
    { id: 12, name: 'Ahmed Hassan', image: '/ahmed.png' },
  ]);
  assert.deepEqual(removeSelectedPlayer(secondSearch, 12), [{ id: 25, name: 'Sara Ali', image: '' }]);
});

test('roster changes require confirmed waiting-registration lifecycle and zero generated matches', () => {
  assert.equal(canEditCompetitionRoster({ processStatus: 'waiting_registration', isMatchGenerated: false, generatedMatchCount: 0 }), true);
  assert.equal(canEditCompetitionRoster({ processStatus: 'match_generated', isMatchGenerated: true, generatedMatchCount: 8 }), false);
  assert.equal(canEditCompetitionRoster({ processStatus: 'waiting_registration', isMatchGenerated: false }), false);
});
