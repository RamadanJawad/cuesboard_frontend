import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCompetitionHistoryQuery,
  buildMatchHistoryQuery,
  competitionDetailsRoute,
  historyQuickActions,
  historyViewRoute,
  isScheduledUpcomingMatch,
  leaguePosition,
  matchDateValue,
  mapHistoryMatch,
  mapPublicMatchDetailsToHistoryMatch,
  matchDetailsRoute,
  matchOutcome,
  normalizeHistoryPage,
  normalizeHistorySummary,
  recordedMatchScore,
} from './playerHistory.js';

test('competition filters map to supported server query parameters and preserve pagination', () => {
  assert.deepEqual(buildCompetitionHistoryQuery({
    type: 'league', filter: 'active', search: '  Cairo ', city: 'Alexandria', gameType: 'Pool',
    processStatus: 'in_progress', sort: 'date_asc', perPage: 6, page: 3,
  }), {
    type: 'league', filter: 'active', search: 'Cairo', city: 'Alexandria', game_type: 'Pool',
    process_status: 'in_progress', sort: 'date_asc', per_page: 6, page: 3,
  });
  assert.deepEqual(buildMatchHistoryQuery({ filter: 'completed', search: 'Ali', competitionId: '42', gameType: 'Pool', opponentId: '19', sort: 'date_asc', perPage: 6, page: 2 }), {
    filter: 'completed', search: 'Ali', competition_id: '42', game_type: 'Pool', opponent_id: '19', sort: 'date_asc', per_page: 6, page: 2,
  });
  assert.equal(buildMatchHistoryQuery({ filter: 'in_progress' }).filter, 'in_progress');
  assert.equal(buildMatchHistoryQuery({ filter: 'unscheduled' }).filter, 'unscheduled');
});

test('history page mapper uses API pagination metadata, including later pages', () => {
  const page = normalizeHistoryPage({ success: 1, data: {
    total: 13, count: 1, per_page: 6, current_page: 3, total_pages: 3, last_page: 3,
    data: [{ id: 42, type: 'league', name: 'Cairo League', process_status: 'in_progress', standing: { position: 2, played: 4, points: 8 } }],
  } }, (item) => ({ id: item.id, name: item.name, standing: item.standing }));
  assert.equal(page.pagination.total, 13);
  assert.equal(page.pagination.currentPage, 3);
  assert.equal(page.pagination.totalPages, 3);
  assert.equal(page.items[0].standing.position, 2);
});

test('summary mapping preserves backend metrics, hides public pending requests, and labels active league position', () => {
  const response = { success: 1, data: {
    tournaments: { joined: 4, upcoming: 2, wins: 1, total_matches: 8, pending_join_requests: 3 },
    leagues: { joined: 2, active: 1, upcoming_matches_next_7_days: 2, wins: 1, current_position: 2, current_position_leagues: [{ competition_id: 5, competition_name: 'Cairo League', position: 2 }] },
    matches: { total_matches: 9, upcoming_matches_next_7_days: 2, wins: 6, losses: 3, win_rate: 66.7, recent_form: [
      { match_id: 11, result: 'W', completed_at: '2026-10-19T10:00:00Z', competition: { id: 5, name: 'Cairo League', type: 'league' } },
      { match_id: 12, result: 'L' }, { match_id: 13, result: 'W' }, { match_id: 14, result: 'W' }, { match_id: 15, result: 'L' }, { match_id: 16, result: 'W' },
    ] },
  } };
  const owner = normalizeHistorySummary(response);
  const publicSummary = normalizeHistorySummary(response, { publicProfile: true });
  assert.equal(owner.tournaments.pendingRequests, 3);
  assert.equal(publicSummary.tournaments.pendingRequests, null);
  assert.equal(owner.matches.total, 9);
  assert.equal(owner.matches.winRate, 66.7);
  assert.deepEqual(owner.matches.recentForm, ['W', 'L', 'W', 'W']);
  assert.deepEqual(owner.matches.recentMatchRefs.map((entry) => entry.matchId), [11, 12, 13, 14]);
  assert.equal(owner.matches.recentMatchRefs[0].competition.name, 'Cairo League');
  assert.deepEqual(leaguePosition(owner), { position: 2, leagues: [{ competitionId: 5, competitionName: 'Cairo League', position: 2 }] });
  assert.equal(leaguePosition(normalizeHistorySummary({ success: 1, data: { leagues: { current_position: null } } })), null);
});

test('public match details map to the player history shape without reversing scores or fabricating winner-only units', () => {
  const match = mapPublicMatchDetailsToHistoryMatch({
    id: 401,
    competitionId: 42,
    competitionType: 'tournament',
    name: 'CueBoard Open',
    game: '9-Ball',
    status: 'completed',
    resultType: 'winner_only',
    match: {
      players: [
        { id: 27, name: 'Omar Hassan', country: 'eg', countryName: 'Egypt', flagEmoji: '🇪🇬' },
        { id: 19, name: 'Morgan Chen', country: 'eg', countryName: 'Egypt', flagEmoji: '🇪🇬' },
      ],
      score: { playerOne: null, playerTwo: null },
      winnerId: 19,
      loserId: 27,
      finishedAt: '2026-10-17T18:30:00Z',
      timezone: 'UTC',
    },
  }, 19);
  assert.equal(match.id, 401);
  assert.equal(match.opponent.name, 'Omar Hassan');
  assert.equal(match.competition.name, 'CueBoard Open');
  assert.equal(matchOutcome(match, 19), 'win');
  assert.equal(recordedMatchScore(match), null);
  assert.equal(match.finishedAt, '2026-10-17T18:30:00Z');
  const scored = mapPublicMatchDetailsToHistoryMatch({
    id: 403,
    resultType: 'recorded_units',
    match: {
      players: [{ id: 27, name: 'Omar' }, { id: 19, name: 'Morgan' }],
      score: { playerOne: 4, playerTwo: 7 },
      winnerId: 27,
      loserId: 19,
    },
  }, 19);
  assert.equal(recordedMatchScore(scored), '7–4');
  assert.equal(matchOutcome(scored, 19), 'loss');
  assert.equal(mapPublicMatchDetailsToHistoryMatch({ id: 402, match: { players: [{ id: 2 }] } }, 19), null);
});

test('winner-only and unfinished match results never expose stored zero scores', () => {
  const winnerOnly = mapHistoryMatch({
    id: 401, player_id: 19, opponent_id: 27, opponent: { id: 27, name: 'Omar Hassan' },
    player_score: 0, opponent_score: 0, winner_id: 19, result_type: 'winner_only', has_recorded_score: false,
    competition: { id: 42, type: 'tournament', name: 'CueBoard Open' },
  });
  assert.equal(recordedMatchScore(winnerOnly), null);
  assert.equal(matchOutcome(winnerOnly, 19), 'win');
  assert.equal(winnerOnly.opponent.name, 'Omar Hassan');
  assert.equal(winnerOnly.scheduledAt, '');
  assert.equal(matchDateValue(mapHistoryMatch({ status: 'completed', scheduled_at: '2026-11-15T10:00:00Z', finished_at: '2026-10-17T14:00:00Z' })), '2026-10-17T14:00:00Z');
  assert.equal(matchDateValue(mapHistoryMatch({ status: 'ready', scheduled_at: '2026-11-15T10:00:00Z' })), '2026-11-15T10:00:00Z');

  const recorded = mapHistoryMatch({ player_score: 7, opponent_score: 4, result_type: 'recorded_units', has_recorded_score: true });
  assert.equal(recordedMatchScore(recorded), '7–4');
  const unfinished = mapHistoryMatch({ result_type: 'none', status: 'ready', schedule_state: 'unscheduled' });
  assert.equal(recordedMatchScore(unfinished), null);
  assert.equal(matchOutcome(unfinished, 19), null);
  assert.equal(isScheduledUpcomingMatch(unfinished), false);
  assert.equal(isScheduledUpcomingMatch(mapHistoryMatch({ status: 'ready', schedule_state: 'scheduled', scheduled_at: '2026-11-15T10:00:00Z' })), true);
  assert.equal(isScheduledUpcomingMatch(mapHistoryMatch({ status: 'ready', schedule_state: 'scheduled', scheduled_at: null })), false);
});

test('Tournament participations use the Tournament details route', () => {
  assert.deepEqual(competitionDetailsRoute({ id: 42, type: 'tournament' }), { name: 'tournament-detail', params: { id: 42 } });
});

test('League participations use the League details route', () => {
  assert.deepEqual(competitionDetailsRoute({ id: 43, type: 'league' }), { name: 'league-details', params: { leagueId: 43 } });
});

test('existing profile and match detail routes are used, with public-safe quick actions', () => {
  assert.deepEqual(historyViewRoute('owner', null, 'matches', 'upcoming'), { name: 'player-dashboard', query: { tab: 'matches', filter: 'upcoming' } });
  assert.deepEqual(historyViewRoute('public', 19, 'leagues'), { name: 'player-details', params: { id: 19 }, query: { tab: 'leagues' } });
  assert.deepEqual(matchDetailsRoute(401), { name: 'live-match-detail', params: { id: 401 } });
  assert.equal(matchDetailsRoute(null), null);
  const tournamentActions = historyQuickActions('owner', null, 'tournaments');
  assert.ok(tournamentActions.some((action) => action.label === 'joinRequests'));
  assert.equal(tournamentActions.find((action) => action.label === 'tournamentHistory').active, true);
  assert.equal(tournamentActions.find((action) => action.label === 'leagueHistory').active, false);
  assert.equal(tournamentActions.find((action) => action.label === 'matchHistory').active, false);
  const matchActions = historyQuickActions('owner', null, 'matches');
  assert.equal(matchActions.find((action) => action.label === 'viewSchedule').active, true);
  assert.ok(!historyQuickActions('public', 19, 'tournaments').some((action) => action.label === 'joinRequests'));
});
