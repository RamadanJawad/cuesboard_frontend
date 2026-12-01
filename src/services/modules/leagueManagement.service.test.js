import test from 'node:test';
import assert from 'node:assert/strict';
import { AUTH_TOKEN_STORAGE_KEY } from '../api/client.js';
import { leagueManagementService } from './leagueManagement.service.js';

function ok(data) {
  return { ok: true, status: 200, json: async () => ({ code: 200, success: 1, status: 1, data }) };
}

test('League lifecycle state and fixture previews come directly from Organizer detail fields', async (t) => {
  const originalWindow = globalThis.window;
  const originalFetch = globalThis.fetch;
  globalThis.window = {
    localStorage: { getItem: (key) => key === AUTH_TOKEN_STORAGE_KEY ? 'organizer-token' : '' },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  };
  const competition = {
    id: 123, type: 'league', name: 'Autumn League', status: 'published', process_status: 'waiting_registration',
    is_match_generated: false, has_started: false, registration_open: true, can_generate_fixtures: true,
    eligible_approved_players_count: 10, expected_fixture_round_count: 9, expected_fixture_match_count: 45,
    generated_round_count: 0, generated_match_count: 0, max_players: 16, rounds: 2,
    format: 'round_robin', game_type: 'Pool', match_days: [], venues: [],
  };
  globalThis.fetch = async (url) => {
    const pathname = new URL(url).pathname;
    if (pathname.endsWith('/registrations')) return ok({ data: [], current_page: 1, last_page: 1 });
    if (pathname.endsWith('/matches')) return ok({ competition: { match_count: 0 }, matches: [] });
    if (pathname.endsWith('/standings')) return ok({ standings: { data: [] } });
    return ok({ data: competition });
  };
  t.after(() => {
    globalThis.window = originalWindow;
    globalThis.fetch = originalFetch;
  });

  const result = await leagueManagementService.load('123');

  assert.equal(result.management.processStatus, 'waiting_registration');
  assert.equal(result.management.registrationOpen, true);
  assert.equal(result.management.eligibleApprovedPlayersCount, 10);
  assert.equal(result.management.canGenerateFixtures, true);
  assert.equal(result.management.expectedFixtureRoundCount, 9);
  assert.equal(result.management.expectedFixtureMatchCount, 45);
  assert.equal(result.management.generatedRoundCount, 0);
  assert.equal(result.management.generatedMatchCount, 0);
  assert.equal(result.management.configuredRounds, 2);
});
