import test from 'node:test';
import assert from 'node:assert/strict';
import { mapLeagueMatch } from '../../utils/leagueMatchApi.js';
import { leagueDetailsService } from './leagueDetails.service.js';

const player = { id: 8, name: 'Ahmed Hassan', image: null, country: { name: 'Egypt', iso2: 'EG', flag_emoji: '🇪🇬' } };

test('normalizes an unscheduled ready fixture without showing stored 0–0 as a result', () => {
  const match = mapLeagueMatch({
    id: 101,
    match_number: 1,
    round_number: 1,
    status: 'ready',
    player_1: player,
    player_2: { ...player, id: 9, name: 'Mona Ali' },
    player_1_id: 8,
    player_2_id: 9,
    player_1_score: 0,
    player_2_score: 0,
    result_type: 'none',
    has_recorded_score: false,
    scheduled_at: null,
    venue: null,
    table_number: null,
  });

  assert.equal(match.status, 'ready');
  assert.equal(match.roundNumber, 1);
  assert.equal(match.scheduledAt, null);
  assert.equal(match.tableNumber, null);
  assert.equal(match.player1.name, 'Ahmed Hassan');
  assert.equal(match.player1.flag, '🇪🇬');
  assert.equal(match.hasRecordedScore, false);
  assert.equal(match.resultType, 'none');
});

test('normalizes recorded units and winner-only administrative outcomes separately', () => {
  const recorded = mapLeagueMatch({ id: 102, status: 'completed', result_type: 'recorded_units', player_1_score: 5, player_2_score: 3 });
  const winnerOnly = mapLeagueMatch({ id: 103, status: 'completed', result_type: 'winner_only', player_1_score: 0, player_2_score: 0, winner_id: 9, has_recorded_score: false });

  assert.equal(recorded.hasRecordedScore, true);
  assert.equal(recorded.score1, 5);
  assert.equal(recorded.score2, 3);
  assert.equal(winnerOnly.hasRecordedScore, false);
  assert.equal(winnerOnly.resultType, 'winner_only');
  assert.equal(winnerOnly.winnerId, 9);
  assert.equal(winnerOnly.score1, 0);
  assert.equal(winnerOnly.score2, 0);
});

test('League detail preserves the authenticated viewer invitation eligibility contract', async (t) => {
  const originalFetch = globalThis.fetch;
  const originalWindow = globalThis.window;
  t.after(() => {
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  });
  globalThis.window = {
    localStorage: { getItem: (key) => key === 'cuearena-access-token' ? 'player-token' : null },
    sessionStorage: { getItem: () => null },
  };
  let authorization = '';
  globalThis.fetch = async (_url, init) => {
    authorization = init.headers.Authorization || '';
    return {
      ok: true,
      json: async () => ({ success: 1, status: 1, data: {
        id: 33,
        type: 'league',
        name: 'Cairo League',
        format: 'round_robin',
        status: 'published',
        process_status: 'waiting_registration',
        registration_type: 'invite_only',
        viewer_has_invitation: true,
        viewer_registration_eligibility: { can_request: true, unavailable_reason: null },
      } }),
    };
  };

  const league = await leagueDetailsService.get(33);
  assert.equal(authorization, 'Bearer player-token');
  assert.equal(league.registrationTypeValue, 'invite_only');
  assert.equal(league.viewerHasInvitation, true);
  assert.equal(league.viewerRegistrationEligibility.can_request, true);
  assert.equal(league.viewerRegistrationEligibilityProvided, true);
});
