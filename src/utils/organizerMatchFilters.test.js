import test from 'node:test';
import assert from 'node:assert/strict';
import { buildOrganizerMatchQuery, ORGANIZER_MATCH_ROUND_TYPES } from './organizerMatchFilters.js';

test('Organizer Match status controls map to the canonical status and independent schedule filters', () => {
  assert.equal(buildOrganizerMatchQuery({ statusFilter: 'all' }).status, undefined);
  assert.deepEqual(buildOrganizerMatchQuery({ statusFilter: 'live' }).status, 'in_progress');
  assert.deepEqual(buildOrganizerMatchQuery({ statusFilter: 'ready' }).status, 'ready');
  assert.deepEqual(buildOrganizerMatchQuery({ statusFilter: 'scheduledReady' }), {
    status: 'ready', schedule_state: 'scheduled', page: 1, per_page: 15,
  });
  assert.deepEqual(buildOrganizerMatchQuery({ statusFilter: 'unscheduledReady' }), {
    status: 'ready', schedule_state: 'unscheduled', page: 1, per_page: 15,
  });
  assert.deepEqual(buildOrganizerMatchQuery({ statusFilter: 'unscheduled' }), {
    schedule_state: 'unscheduled', page: 1, per_page: 15,
  });
  assert.equal(buildOrganizerMatchQuery({ statusFilter: 'waitingForPlayers' }).status, 'waiting_for_players');
  assert.equal(buildOrganizerMatchQuery({ statusFilter: 'completed' }).status, 'completed');
});

test('Organizer Match filters map competition, type, round, venue and search to the server contract', () => {
  assert.deepEqual(buildOrganizerMatchQuery({
    competitionId: 42,
    competitionType: 'tournament',
    roundType: 'quarter_final',
    statusFilter: 'completed',
    venueId: 7,
    search: '  18  ',
  }), {
    competition_id: '42',
    competition_type: 'tournament',
    round_type: 'quarter_final',
    status: 'completed',
    venue_id: '7',
    search: '18',
    page: 1,
    per_page: 15,
  });
  assert.equal(buildOrganizerMatchQuery({ competitionType: 'league' }).competition_type, 'league');
  assert.equal(buildOrganizerMatchQuery({ venueId: 'unassigned' }).venue_id, 'unassigned');
  assert.equal(buildOrganizerMatchQuery({ venueId: 'none' }).venue_id, 'unassigned');
  assert.deepEqual(ORGANIZER_MATCH_ROUND_TYPES, [
    'round_of_256', 'round_of_128', 'round_of_64', 'round_of_32', 'round_of_16',
    'quarter_final', 'semi_final', 'final', 'regular_round',
  ]);
});

test('Organizer Match query page and page-size values are valid and bounded', () => {
  assert.deepEqual(buildOrganizerMatchQuery({ page: 0, perPage: 75 }), { page: 1, per_page: 50 });
  assert.deepEqual(buildOrganizerMatchQuery({ page: 3, perPage: 30 }), { page: 3, per_page: 30 });
  assert.equal(buildOrganizerMatchQuery({ search: 'x'.repeat(120) }).search.length, 100);
});
