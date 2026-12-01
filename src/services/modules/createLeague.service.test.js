import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLeagueCompetitionForm, buildLeagueUpdatePayload } from './createLeague.service.js';

function leagueDraft(methods = []) {
  return {
    id: 77,
    status: 'published',
    basic: { name: 'Evening League', countryId: 1, city: 'Cairo', visibility: 'Public', approvalRequired: true, tags: [] },
    format: {
      gameType: 'Pool', discipline: '9-Ball', ruleset: 'World Pool Rules', format: 'round_robin',
      winConditionType: 'race_to', raceTo: 7, maxPlayers: 8, rounds: 7,
      pointsSystem: 'Win = 3, Draw = 1, Loss = 0', handicap: false, division: 'All Levels',
      breakFormat: 'winner_break', registrationType: 'open', entryFee: 25, prizePool: 0,
      currency: 'EGP', acceptedPaymentMethods: methods,
    },
    schedule: { seasonName: 'Autumn League', startDate: '2026-11-20', endDate: '2027-01-20', matchDays: ['Fri'], matchFrequency: 'Weekly', breakWeeks: 0 },
    venues: [{ id: 12, primary: true }],
    additional: { prizeNotes: 'Prize details', socialLinks: [], documents: [], rules: 'League rules' },
  };
}

test('League create and update payloads preserve multiple accepted payment methods', () => {
  const draft = leagueDraft(['online_payment_link', 'cash', 'bank_transfer']);
  const form = buildLeagueCompetitionForm(draft, 'published');
  assert.deepEqual([
    form.get('accepted_payment_methods[0]'),
    form.get('accepted_payment_methods[1]'),
    form.get('accepted_payment_methods[2]'),
  ], ['online_payment_link', 'cash', 'bank_transfer']);
  assert.deepEqual(buildLeagueUpdatePayload(draft).accepted_payment_methods, ['online_payment_link', 'cash', 'bank_transfer']);
});

test('free League create form may omit accepted payment methods', () => {
  const form = buildLeagueCompetitionForm(leagueDraft([]), 'published');
  assert.equal(form.has('accepted_payment_methods[0]'), false);
});

test('League create serializes optional Player Profile IDs as indexed multipart fields', () => {
  const form = buildLeagueCompetitionForm(leagueDraft(), 'published', { playerIds: [12, 25] });
  assert.deepEqual([form.get('player_ids[0]'), form.get('player_ids[1]')], ['12', '25']);
  assert.equal(form.has('player_ids'), false);
  const empty = buildLeagueCompetitionForm(leagueDraft(), 'published');
  assert.equal([...empty.keys()].some((key) => key.startsWith('player_ids')), false);
  assert.equal(form.get('type'), 'league');
  assert.equal(form.get('season_name'), 'Autumn League');
});

test('League create serializes validated player names without changing League fields', () => {
  const form = buildLeagueCompetitionForm(leagueDraft(), 'published', { playerNames: ['  أحمد   حسن ', 'Guest Player'] });
  assert.deepEqual([form.get('player_names[0]'), form.get('player_names[1]')], ['أحمد حسن', 'Guest Player']);
  assert.equal(form.get('season_name'), 'Autumn League');
  assert.equal(form.get('match_days[0]'), 'Fri');
  assert.equal(form.get('points_system[win]'), '3');
});

test('League update includes only nonempty roster deltas', () => {
  const draft = leagueDraft();
  const payload = buildLeagueUpdatePayload(draft, { playerIdsToAdd: [48, 59], playerIdsToRemove: [25] });
  assert.deepEqual(payload.player_ids_to_add, [48, 59]);
  assert.deepEqual(payload.player_ids_to_remove, [25]);
  const unchanged = buildLeagueUpdatePayload(draft, { playerIdsToAdd: [], playerIdsToRemove: [] });
  assert.equal('player_ids_to_add' in unchanged, false);
  assert.equal('player_ids_to_remove' in unchanged, false);
});

test('League update sends manual additions and existing Player Profile removals', () => {
  const payload = buildLeagueUpdatePayload(leagueDraft(), { playerNamesToAdd: ['Youssef Ali'], playerIdsToRemove: [25] });
  assert.deepEqual(payload.player_names_to_add, ['Youssef Ali']);
  assert.deepEqual(payload.player_ids_to_remove, [25]);
  assert.equal('player_ids_to_add' in payload, false);
});
