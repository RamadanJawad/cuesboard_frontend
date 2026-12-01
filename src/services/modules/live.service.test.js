import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from 'vuex';
import { ApiError } from '../api/client.js';
import { liveService, safeExternalUrl } from './live.service.js';
import live from '../../store/modules/live.js';
import liveDetail from '../../store/modules/liveDetail.js';

const originalFetch = globalThis.fetch;
let requests = [];

function useFetch(resolver) {
  requests = [];
  globalThis.fetch = async (input, options = {}) => {
    const url = new URL(input);
    requests.push({ url, options });
    const result = await resolver(url, options);
    return {
      ok: result.status >= 200 && result.status < 300,
      status: result.status,
      json: async () => result.body,
    };
  };
}

function response(data, status = 200) {
  return { status, body: { code: status, success: status < 400 ? 1 : 0, status: status < 400 ? 1 : 0, data } };
}

function liveTournament(competitionId, featuredLiveMatchId = competitionId + 1000) {
  return {
    competition_id: competitionId,
    featured_live_match_id: featuredLiveMatchId,
    name: `Open ${competitionId}`,
    starts_at: '2026-10-18',
    ends_at: null,
    timezone: 'Africa/Cairo',
    participants_count: 16,
    location: { city: 'Cairo', country_code: 'EG' },
    discipline: '9-Ball',
    organizer: { name: 'Example Organizer', short_name: 'EO' },
    cover_image_url: null,
    live_matches_count: 2,
  };
}

function liveMatchSummary(id, overrides = {}) {
  return {
    id,
    competition_id: 82,
    match_number: id - 570,
    round_number: 3,
    round_type: 'quarter_final',
    status: 'in_progress',
    player_1: { id: 31, name: `Player ${id} A`, image: null, country_code: 'EG', flag_emoji: '🇪🇬' },
    player_2: { id: 32, name: `Player ${id} B`, image: null, country_code: 'EG', flag_emoji: '🇪🇬' },
    score: { player_1: 1, player_2: 0 },
    win_condition: { type: 'race_to', race_to: 5, best_of: null },
    table_number: '2',
    started_at: '2026-10-18T14:00:00Z',
    ...overrides,
  };
}

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('list sends backend filters and normalizes actual tournament fields and pagination', async () => {
  useFetch(() => response({ total: 21, count: 1, per_page: 20, current_page: 2, total_pages: 2, last_page: 2, data: [liveTournament(82, 582)] }));

  const result = await liveService.list({ query: 'Open', discipline: '9-Ball', country: 'EG', sort: 'participants', page: 2, perPage: 20 });

  assert.equal(requests.length, 1);
  assert.equal(requests[0].url.pathname, '/api/live-tournaments');
  assert.deepEqual(Object.fromEntries(requests[0].url.searchParams), {
    q: 'Open', discipline: '9-Ball', country: 'EG', sort: 'participants', page: '2', per_page: '20',
  });
  assert.equal(requests[0].options.headers.Authorization, undefined);
  assert.equal(result.items[0].competitionId, 82);
  assert.equal(result.items[0].featuredLiveMatchId, 582);
  assert.equal(result.items[0].startsAt, '2026-10-18');
  assert.equal(result.items[0].image, '');
  assert.equal(result.items[0].liveMatchesCount, 2);
  assert.deepEqual(result.pagination, { total: 21, count: 1, perPage: 20, currentPage: 2, totalPages: 2 });
});

test('live listing normalizes nested match previews without inventing missing optional fields', async () => {
  const tournament = {
    ...liveTournament(82, 584),
    public_route: '/tournaments/82',
    live_matches_count: 4,
    live_matches_preview_limit: 3,
    has_more_live_matches: true,
    live_matches_endpoint: 'https://api.example.test/api/live-tournaments/82/matches',
    live_matches: [
      liveMatchSummary(584),
      liveMatchSummary(583, {
        score: { player_1: 0, player_2: 0 },
        table_number: null,
        started_at: null,
        player_1: { id: 33, name: 'Player C', image: null, country_code: 'EG' },
        player_2: { id: 34, name: 'Player D', image: null, country_code: 'SA', flag_emoji: '🇸🇦' },
      }),
    ],
  };
  useFetch(() => response({ total: 1, count: 1, per_page: 10, current_page: 1, total_pages: 1, data: [tournament] }));

  const result = await liveService.list();
  const mapped = result.items[0];

  assert.equal(mapped.competitionId, 82);
  assert.equal(mapped.featuredLiveMatchId, 584);
  assert.equal(mapped.publicRoute, '/tournaments/82');
  assert.equal(mapped.liveMatchesCount, 4);
  assert.equal(mapped.liveMatchesPreviewLimit, 3);
  assert.equal(mapped.hasMoreLiveMatches, true);
  assert.deepEqual(mapped.liveMatches.map((match) => match.id), [584, 583]);
  assert.deepEqual(mapped.liveMatches[0].match.score, { playerOne: 1, playerTwo: 0 });
  assert.equal(mapped.liveMatches[0].match.players[0].name, 'Player 584 A');
  assert.equal(mapped.liveMatches[0].match.players[0].flagEmoji, '🇪🇬');
  assert.equal(mapped.liveMatches[0].match.players[0].image, '');
  assert.deepEqual(mapped.liveMatches[1].match.score, { playerOne: 0, playerTwo: 0 });
  assert.equal(mapped.liveMatches[1].match.table, '');
  assert.equal(mapped.liveMatches[1].match.startedAt, null);
  assert.equal(mapped.liveMatches[1].match.players[0].country, 'eg');
  assert.equal(mapped.liveMatches[1].match.players[1].flagEmoji, '🇸🇦');
});

test('competition match pagination uses the Competition ID and the public scoped endpoint', async () => {
  useFetch(() => response({
    total: 4, count: 1, per_page: 3, current_page: 2, total_pages: 2, last_page: 2,
    data: [liveMatchSummary(580, { score: { player_1: 0, player_2: 0 }, table_number: null })],
  }));

  const result = await liveService.listCompetitionMatches(82, { page: 2, perPage: 3 });

  assert.equal(requests[0].url.pathname, '/api/live-tournaments/82/matches');
  assert.deepEqual(Object.fromEntries(requests[0].url.searchParams), { page: '2', per_page: '3' });
  assert.equal(requests[0].options.headers.Authorization, undefined);
  assert.equal(result.items[0].id, 580);
  assert.equal(result.items[0].competitionId, 82);
  assert.deepEqual(result.items[0].match.score, { playerOne: 0, playerTwo: 0 });
  assert.equal(result.items[0].match.table, '');
  assert.equal(result.pagination.currentPage, 2);
  assert.equal(result.pagination.total, 4);
});

test('displayed 8-Ball filter sends the backend stored discipline value', async () => {
  useFetch(() => response({ total: 0, count: 0, per_page: 10, current_page: 1, total_pages: 0, last_page: 0, data: [] }));

  await liveService.list({ discipline: '8-Ball (Eight Ball)', country: 'EG', sort: 'starts_at', page: 1, perPage: 10 });

  assert.equal(requests[0].url.searchParams.get('discipline'), '8-Ball (Eight Ball)');
  assert.equal(requests[0].url.searchParams.get('country'), 'EG');
  assert.equal(requests[0].url.searchParams.get('sort'), 'starts_at');
});

test('empty Live response remains empty and service failures do not fall back to fixtures', async () => {
  useFetch(() => response({ total: 0, count: 0, per_page: 10, current_page: 1, total_pages: 0, last_page: 0, data: [] }));
  const empty = await liveService.list();
  assert.deepEqual(empty.items, []);
  assert.equal(empty.pagination.total, 0);

  useFetch(() => { throw new Error('backend offline'); });
  await assert.rejects(liveService.list(), /backend offline/);
  assert.equal(requests.length, 1);
});

test('match details preserve live score, timestamps, null statistics, and Competition stream URL', async () => {
  const data = {
    id: 582,
    competition: { id: 82, name: 'Example Open', type: 'tournament', game_type: 'Pool', discipline: '9-Ball' },
    round_number: 2, round_type: 'quarter_final', status: 'in_progress',
    player_1: { id: 21, name: 'Morgan Chen', image: null, city: 'Cairo', country: { name: 'Egypt', iso2: 'EG', flag_emoji: '🇪🇬' }, international_rank: 0, cue_rank: 0, billiards_ranking: 0 },
    player_2: { id: 22, name: 'Sam Rivera', country: { name: 'Egypt', iso2: 'EG' }, international_rank: 12, cue_rank: 4, billiards_ranking: 6 },
    score: { player_1: 3, player_2: 2, result_type: 'recorded_units' },
    win_condition: { type: 'race_to', race_to: 5, best_of: null }, break_format: 'alternate_break',
    started_at: '2026-10-18T14:00:00Z', scheduled_at: '2026-10-18T13:45:00Z', timezone: 'Africa/Cairo',
    venue: null, table_number: '2', stream_url: 'https://example.test/channel',
    statistics: { completed_units_count: 5, unit_points: null, shot_statistics_available: false, shot_statistics: null }, result: null,
  };
  useFetch(() => response(data));

  const match = await liveService.getMatchById(582);

  assert.equal(requests[0].url.pathname, '/api/live-matches/582');
  assert.equal(match.competitionId, 82);
  assert.equal(match.match.score.playerOne, 3);
  assert.equal(match.match.players[0].flagEmoji, '🇪🇬');
  assert.equal(match.match.players[0].internationalRank, 0);
  assert.equal(match.match.players[0].cueRank, 0);
  assert.equal(match.match.players[0].billiardsRanking, 0);
  assert.equal(match.match.players[1].billiardsRanking, 6);
  assert.equal(match.match.startedAt, '2026-10-18T14:00:00Z');
  assert.equal(match.match.scheduledAt, '2026-10-18T13:45:00Z');
  assert.equal(match.match.statistics.completedUnitsCount, 5);
  assert.equal(match.match.statistics.unitPoints, null);
  assert.equal(match.match.statistics.shotStatistics, null);
  assert.equal(match.streamUrl, 'https://example.test/channel');
});

test('game log retains Quick Scoring units and actual Detailed Scoring shot data', async () => {
  useFetch((url) => response({ total: 2, count: 2, per_page: 20, current_page: 1, total_pages: 1, last_page: 1, data: [
    { id: 600, unit_number: 1, unit_type: 'rack', status: 'completed', breaker: { id: 21, name: 'Morgan Chen' }, player_1_points: null, player_2_points: null, winner_id: 21, winner: { id: 21, name: 'Morgan Chen' }, win_reason: 'normal', started_at: '2026-10-18T14:00:00Z', finished_at: '2026-10-18T14:18:00Z', shots: [] },
    { id: 601, unit_number: 2, unit_type: 'rack', status: 'in_progress', breaker: null, player_1_points: 4, player_2_points: 2, winner_id: null, winner: null, win_reason: null, started_at: null, finished_at: null, shots: [{ id: 900, player_id: 22, shot_number: 1, visit_number: 1, shot_type: 'pot_attempt', shot_result: 'success', ball_types: ['3'], balls_potted: 1, points_awarded: 0, is_foul: false, created_at: '2026-10-18T14:19:00Z' } ] },
  ] }));

  const result = await liveService.getGameLog(582, { page: 1, perPage: 20 });

  assert.equal(requests[0].url.pathname, '/api/live-matches/582/game-log');
  assert.deepEqual(result.items[0].shots, []);
  assert.equal(result.items[0].winner.name, 'Morgan Chen');
  assert.equal(result.items[1].shots[0].shot_type, 'pot_attempt');
  assert.equal(result.items[1].shots[0].is_foul, false);
});

test('head-to-head uses the history paginator and leaves winner-only scores null', async () => {
  useFetch(() => response({
    players: { player_1_id: 21, player_2_id: 22 }, total_matches: 1, player_1_wins: 1, player_2_wins: 0,
    history: { total: 1, count: 1, per_page: 10, current_page: 1, total_pages: 1, last_page: 1, data: [{
      match_id: 410, competition: { id: 47, name: 'Autumn Open', type: 'tournament', discipline: '9-Ball', start_date: '2026-08-02' },
      player_1_id: 21, player_2_id: 22, winner_id: 21, result_type: 'winner_only', score: null,
      finished_at: '2026-08-02T16:00:00Z', player_1: { id: 21, name: 'Morgan Chen' }, player_2: { id: 22, name: 'Sam Rivera' },
    }] },
  }));

  const result = await liveService.getHeadToHead(582);

  assert.equal(requests[0].url.pathname, '/api/live-matches/582/head-to-head');
  assert.equal(result.totalMatches, 1);
  assert.equal(result.playerOneWins, 1);
  assert.equal(result.items[0].score, null);
  assert.equal(result.items[0].competition.startDate, '2026-08-02');
  assert.equal(result.pagination.currentPage, 1);
});

test('live-only 404 stays a typed unavailable result and unsafe stream URLs are rejected', async () => {
  useFetch(() => response(null, 404));
  await assert.rejects(liveService.getMatchById(582), (error) => error instanceof ApiError && error.status === 404);
  assert.equal(safeExternalUrl('javascript:alert(1)'), '');
  assert.equal(safeExternalUrl('https://example.test/watch'), 'https://example.test/watch');
});

test('Vuex Load More retains server filters, merges without duplicates, and resets on filter change', async () => {
  useFetch((url) => {
    const query = url.searchParams.get('q') || '';
    const page = Number(url.searchParams.get('page'));
    const records = query === 'Second' ? [liveTournament(900)] : page === 1 ? [liveTournament(82), liveTournament(83)] : [liveTournament(83), liveTournament(84)];
    return response({ total: query === 'Second' ? 1 : 4, count: records.length, per_page: 2, current_page: page, total_pages: query === 'Second' ? 1 : 2, last_page: query === 'Second' ? 1 : 2, data: records });
  });
  const store = createStore({ modules: { live } });
  const filters = { query: 'Open', discipline: '9-Ball', country: 'EG', sort: 'participants' };

  await store.dispatch('live/fetch', { filters });
  await store.dispatch('live/fetch', { filters, append: true });
  assert.deepEqual(store.state.live.items.map((item) => item.competitionId), [82, 83, 84]);
  assert.equal(store.state.live.pagination.total, 4);
  assert.equal(requests[1].url.searchParams.get('q'), 'Open');
  assert.equal(requests[1].url.searchParams.get('discipline'), '9-Ball');
  assert.equal(requests[1].url.searchParams.get('country'), 'EG');
  assert.equal(requests[1].url.searchParams.get('sort'), 'participants');
  assert.equal(requests[1].url.searchParams.get('page'), '2');

  await store.dispatch('live/fetch', { filters: { ...filters, query: 'Second' } });
  assert.deepEqual(store.state.live.items.map((item) => item.competitionId), [900]);
  assert.equal(store.state.live.pagination.currentPage, 1);
});

test('Vuex paginates additional live matches inside one Competition without duplicate rows', async () => {
  const tournament = {
    ...liveTournament(82, 584),
    live_matches_count: 4,
    live_matches_preview_limit: 3,
    has_more_live_matches: true,
    live_matches: [liveMatchSummary(584), liveMatchSummary(583), liveMatchSummary(582)],
  };
  useFetch((url) => {
    if (url.pathname === '/api/live-tournaments') {
      return response({ total: 1, count: 1, per_page: 10, current_page: 1, total_pages: 1, data: [tournament] });
    }
    return response({
      total: 4, count: 2, per_page: 3, current_page: 2, total_pages: 2, last_page: 2,
      data: [liveMatchSummary(582), liveMatchSummary(581)],
    });
  });
  const store = createStore({ modules: { live } });

  await store.dispatch('live/fetch');
  await store.dispatch('live/fetchCompetitionMatches', { competitionId: 82 });

  assert.equal(requests[1].url.pathname, '/api/live-tournaments/82/matches');
  assert.equal(requests[1].url.searchParams.get('page'), '2');
  assert.equal(requests[1].url.searchParams.get('per_page'), '3');
  assert.deepEqual(store.state.live.competitionMatches['82'].items.map((match) => match.id), [584, 583, 582, 581]);
  assert.equal(store.state.live.competitionMatches['82'].pagination.total, 4);
  assert.equal(store.state.live.competitionMatches['82'].pagination.currentPage, 2);
  assert.equal(store.state.live.competitionMatches['82'].loading, false);
});

test('Vuex separates loading and recoverable errors for listings and View All matches', async () => {
  const tournament = {
    ...liveTournament(82, 584),
    live_matches_count: 4,
    live_matches_preview_limit: 3,
    has_more_live_matches: true,
    live_matches: [liveMatchSummary(584), liveMatchSummary(583), liveMatchSummary(582)],
  };
  let rejectRequest;
  useFetch(() => new Promise((resolve, reject) => { rejectRequest = reject; }));
  const store = createStore({ modules: { live } });

  const listingRequest = store.dispatch('live/fetch');
  assert.equal(store.state.live.loading, true);
  rejectRequest(new Error('backend offline'));
  await listingRequest;
  assert.equal(store.state.live.loading, false);
  assert.match(store.state.live.error, /backend offline/);
  assert.deepEqual(store.state.live.items, []);

  useFetch((url) => url.pathname === '/api/live-tournaments'
    ? response({ total: 1, count: 1, per_page: 10, current_page: 1, total_pages: 1, data: [tournament] })
    : new Promise((resolve, reject) => { rejectRequest = reject; }));
  await store.dispatch('live/fetch');
  const moreMatchesRequest = store.dispatch('live/fetchCompetitionMatches', { competitionId: 82 });
  assert.equal(store.state.live.competitionMatches['82'].loading, true);
  rejectRequest(new Error('match page unavailable'));
  await moreMatchesRequest;

  const failedMatches = store.state.live.competitionMatches['82'];
  assert.equal(failedMatches.loading, false);
  assert.match(failedMatches.error, /match page unavailable/);
  assert.deepEqual(failedMatches.items.map((match) => match.id), [584, 583, 582]);
  assert.equal(failedMatches.pagination.currentPage, 1);

  useFetch((url) => url.pathname === '/api/live-tournaments'
    ? response({ total: 1, count: 1, per_page: 10, current_page: 1, total_pages: 1, data: [tournament] })
    : response({ total: 4, count: 1, per_page: 3, current_page: 2, total_pages: 2, last_page: 2, data: [liveMatchSummary(581)] }));
  await store.dispatch('live/fetchCompetitionMatches', { competitionId: 82 });
  const retriedMatches = store.state.live.competitionMatches['82'];
  assert.equal(retriedMatches.loading, false);
  assert.equal(retriedMatches.error, null);
  assert.deepEqual(retriedMatches.items.map((match) => match.id), [584, 583, 582, 581]);
});

test('unified details keep an in-progress match visible when live head-to-head returns 404', async () => {
  const publicMatch = {
    id: 582, competition_id: 82,
    competition: { id: 82, name: 'Example Open', type: 'tournament', public_route: '/tournaments/82', game_type: 'Pool', discipline: '9-Ball' },
    match_number: 5, round_number: 2, round_type: 'quarter_final', status: 'in_progress',
    player_1: { id: 21, name: 'Morgan Chen', country: { name: 'Egypt', iso2: 'EG', flag_emoji: '🇪🇬' } },
    player_2: { id: 22, name: 'Sam Rivera', country: { name: 'Egypt', iso2: 'EG' } },
    score: { player_1: 3, player_2: 2 }, result_type: 'recorded_units', winner_id: null, winner: null,
    win_condition: { type: 'race_to', race_to: 5, best_of: null }, break_format: 'alternate_break',
    started_at: '2026-10-18T14:00:00Z', scheduled_at: null, finished_at: null, timezone: 'Africa/Cairo',
    venue: null, table_number: '2', unit_history: [{ id: 700, unit_number: 1, unit_type: 'rack', status: 'completed', breaker: { id: 21, name: 'Morgan Chen' }, winner_id: 21, winner: { id: 21, name: 'Morgan Chen' }, number_of_units_player_1: 1, number_of_units_player_2: 0, shot_records_available: true, shots_count: 1 }],
    statistics: { unit_statistics_available: true, recorded_units_count: 1, completed_units_count: 1, player_1_units_won: 1, player_2_units_won: 0, unit_points_available: false, player_1_unit_points: null, player_2_unit_points: null, shot_records_available: true, shot_tracking_completeness: 'unknown', recorded_shots_count: 1, shot_statistics: { balls_potted: 2 } },
  };
  const liveMatch = {
    id: 582, competition: publicMatch.competition, match_number: 5, round_number: 2, round_type: 'quarter_final', status: 'in_progress',
    player_1: publicMatch.player_1, player_2: publicMatch.player_2, score: { player_1: 3, player_2: 2, result_type: 'recorded_units' },
    win_condition: publicMatch.win_condition, break_format: 'alternate_break', started_at: publicMatch.started_at, table_number: '2',
    statistics: { completed_units_count: 1, shot_statistics_available: false, shot_statistics: null },
  };
  const shot = { id: 900, match_detail_id: 700, player_id: 21, player: { id: 21, name: 'Morgan Chen' }, unit: { id: 700, unit_number: 1, unit_type: 'rack' }, shot_number: 1, visit_number: 1, shot_type: 'pot_attempt', shot_result: 'success', ball_types: ['1', '2'], balls_potted: 2, points_awarded: 0, is_foul: false };
  const secondShot = { ...shot, id: 901, shot_number: 2, ball_types: ['3', '4', '5'] };
  useFetch((url) => {
    if (url.pathname === '/api/matches/582/details') return response(publicMatch);
    if (url.pathname === '/api/live-matches/582') return response(liveMatch);
    if (url.pathname === '/api/matches/582/game-log') {
      const page = Number(url.searchParams.get('page'));
      return response({ total: 2, count: 1, per_page: 1, current_page: page, total_pages: 2, last_page: 2, data: [page === 1 ? shot : secondShot] });
    }
    if (url.pathname === '/api/live-matches/582/head-to-head') return response(null, 404);
    if (url.pathname === '/api/matches/999999/details' || url.pathname === '/api/live-matches/999999') return response(null, 404);
    return response(null, 404);
  });

  const store = createStore({ modules: { liveDetail } });
  await store.dispatch('liveDetail/fetchById', '582');
  await store.dispatch('liveDetail/fetchGameLog', { id: '582', unitId: 700 });
  await store.dispatch('liveDetail/fetchGameLog', { id: '582', unitId: 700, append: true });
  await store.dispatch('liveDetail/fetchHeadToHead', { id: '582' });

  assert.equal(store.getters['liveDetail/match'].status, 'in_progress');
  assert.equal(store.getters['liveDetail/match'].match.score.playerOne, 3);
  assert.equal(store.getters['liveDetail/match'].match.units[0].number_of_units_player_2, 0);
  assert.deepEqual(store.getters['liveDetail/gameLog'].items[0].ball_types, ['1', '2']);
  assert.deepEqual(store.getters['liveDetail/gameLog'].items[1].ball_types, ['3', '4', '5']);
  assert.equal(requests.find(({ url }) => url.pathname.endsWith('/game-log') && url.searchParams.get('page') === '1').url.searchParams.get('unit_id'), '700');
  assert.equal(requests.find(({ url }) => url.pathname.endsWith('/game-log') && url.searchParams.get('page') === '2').url.searchParams.get('unit_id'), '700');
  assert.equal(store.getters['liveDetail/headToHead'].notFound, true);
  assert.equal(store.getters['liveDetail/notFound'], false);
  assert.equal(store.getters['liveDetail/match'].id, 582);
  assert.ok(requests.every(({ options }) => options.method === 'GET' && options.headers.Authorization === undefined));

  await store.dispatch('liveDetail/fetchById', '999999');
  assert.equal(store.getters['liveDetail/notFound'], true);
  assert.equal(store.getters['liveDetail/match'], null);
});

test('public completed and winner-only details remain available without calling the live endpoint', async () => {
  const completed = {
    id: 842, competition_id: 15, competition: { id: 15, name: 'Example League', type: 'league', public_route: '/leagues/15', game_type: 'Pool', discipline: '10-Ball' },
    match_number: 3, status: 'completed', player_1: { id: 5, name: 'Morgan Chen' }, player_2: { id: 3, name: 'Sam Rivera' }, score: null,
    result_type: 'winner_only', winner_id: 5, winner: { id: 5, name: 'Morgan Chen' }, loser_id: 3, loser: { id: 3, name: 'Sam Rivera' },
    win_condition: { type: 'race_to', race_to: 2, best_of: null }, unit_history: [],
    statistics: { unit_statistics_available: false, recorded_units_count: 0, completed_units_count: 0, player_1_units_won: null, player_2_units_won: null, unit_points_available: false, player_1_unit_points: null, player_2_unit_points: null, shot_records_available: false, shot_tracking_completeness: 'unknown', recorded_shots_count: 0, shot_statistics: null },
  };
  useFetch((url) => url.pathname === '/api/matches/842/details' ? response(completed) : response(null, 404));

  const match = await liveService.getMatchDetailsById(842);

  assert.equal(requests.length, 1);
  assert.equal(requests[0].url.pathname, '/api/matches/842/details');
  assert.equal(match.status, 'completed');
  assert.equal(match.competitionRoute, '/leagues/15');
  assert.equal(match.match.resultType, 'winner_only');
  assert.equal(match.match.score.playerOne, null);
  assert.equal(match.match.winner.name, 'Morgan Chen');
  assert.deepEqual(match.match.units, []);
});
