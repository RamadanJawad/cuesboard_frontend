import test from 'node:test';
import assert from 'node:assert/strict';
import { AUTH_TOKEN_STORAGE_KEY } from '../api/client.js';
import { playersService } from './players.service.js';

function ok(payload) {
  return { ok: true, status: 200, json: async () => payload };
}

function page(data = [], pageNumber = 1, total = data.length) {
  const perPage = 6;
  return { success: 1, status: 1, data: {
    total, count: data.length, per_page: perPage, current_page: pageNumber,
    total_pages: Math.ceil(total / perPage), last_page: Math.max(1, Math.ceil(total / perPage)), data,
  } };
}

function installApiStubs(t) {
  const originalWindow = globalThis.window;
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.window = {
    localStorage: { getItem: (key) => key === AUTH_TOKEN_STORAGE_KEY ? 'owner-token' : '' },
    sessionStorage: { getItem: () => null },
  };
  globalThis.fetch = async (url, options = {}) => {
    const parsed = new URL(url);
    requests.push({ url: parsed, options });
    if (parsed.pathname.endsWith('/competitions')) return ok(page([], Number(parsed.searchParams.get('page')) || 1, 13));
    if (parsed.pathname.endsWith('/matches')) return ok(page([], Number(parsed.searchParams.get('page')) || 1, 0));
    if (parsed.pathname.endsWith('/competition-summary')) return ok({ success: 1, status: 1, data: {
      tournaments: { joined: 2, upcoming: 1, wins: 1, total_matches: 3, pending_join_requests: 1 },
      leagues: { joined: 1, active: 1, upcoming_matches_next_7_days: 1, wins: 0, current_position: 2, current_position_leagues: [] },
      matches: { total_matches: 3, upcoming_matches_next_7_days: 1, wins: 2, losses: 1, win_rate: 66.7, recent_form: ['W', 'L'] },
    } });
    if (parsed.pathname === '/api/profile') return ok({ success: 1, status: 1, data: {
      id: 400, name: 'Morgan Chen', player: {
        id: 19, full_name: 'Morgan Chen', tournaments: 0, leagues: null, wins: 0, loses: null,
        international_rank: 0, cue_rank: null, billiards_ranking: 0, rankings_available: false,
      },
    } });
    if (parsed.pathname === '/api/player-profile') return ok({ success: 1, status: 1, data: {
      id: 19, full_name: 'Morgan Chen', international_rank: 8, cue_rank: 4, billiards_ranking: 0,
    } });
    if (parsed.pathname === '/api/players') return ok({ success: 1, status: 1, data: {
      total: 21, count: 1, per_page: 20, current_page: Number(parsed.searchParams.get('page')) || 1,
      total_pages: 2, last_page: 2, data: [{ id: 83, full_name: 'Ahmed & Sara Hassan', image: '/uploads/ahmed.png' }],
    } });
    if (parsed.pathname === '/api/players/19') return ok({ success: 1, status: 1, data: {
      id: 19, full_name: 'Morgan Chen', image: '', city: 'Cairo', country: { id: 1, name: 'Egypt', iso2: 'EG' },
      user_id: 400, email: 'private@example.test', bio: null, disciplines: [{ id: 8, name: '10-Ball' }],
      tournaments: null, leagues: null, wins: null, loses: null,
      playing_status: 'pro', international_rank: 0, cue_rank: 0, billiards_ranking: 0, rankings_available: false,
      achievements: { available: false, items: [] },
    } });
    if (parsed.pathname === '/api/players/20') return ok({ success: 1, status: 1, data: {
      id: 20, full_name: 'Avery Stone', international_rank: 8, cue_rank: 12, billiards_ranking: 17, rankings_available: true,
    } });
    if (parsed.pathname === '/api/players/21') return ok({ success: 1, status: 1, data: {
      id: 21, full_name: 'Legacy Player', international_rank: null, cue_rank: null, billiards_ranking: null,
    } });
    throw new Error(`Unexpected player-history API path: ${parsed.pathname}`);
  };
  t.after(() => {
    globalThis.window = originalWindow;
    globalThis.fetch = originalFetch;
  });
  return requests;
}

test('history service selects authenticated and public endpoints with server filters and real pagination', async (t) => {
  const requests = installApiStubs(t);
  const ownerPage = await playersService.getCompetitionHistory({
    context: 'owner', type: 'tournament', filter: 'past', processStatus: 'completed',
    search: 'Cairo Open', city: 'Cairo', gameType: 'Pool', sort: 'date_asc', perPage: 6, page: 3,
  });
  const publicPage = await playersService.getCompetitionHistory({ context: 'public', playerId: 19, type: 'league', filter: 'active', page: 2 });
  assert.equal(ownerPage.pagination.currentPage, 3);
  assert.equal(ownerPage.pagination.totalPages, 3);
  assert.equal(requests[0].url.pathname, '/api/me/competitions');
  assert.equal(requests[0].url.searchParams.get('type'), 'tournament');
  assert.equal(requests[0].url.searchParams.get('process_status'), 'completed');
  assert.equal(requests[0].url.searchParams.get('page'), '3');
  assert.equal(requests[0].options.headers.Authorization, 'Bearer owner-token');
  assert.equal(requests[1].url.pathname, '/api/players/19/competitions');
  assert.equal(requests[1].url.searchParams.get('type'), 'league');
  assert.equal(requests[1].url.searchParams.get('page'), '2');
  assert.equal(requests[1].url.searchParams.has('status'), false);
  assert.equal(requests[1].options.headers.Authorization, undefined);
});

test('player directory search uses the existing paginated GET /api/players endpoint', async (t) => {
  const requests = installApiStubs(t);
  const result = await playersService.list({ search: 'Ahmed & Sara', page: 2, perPage: 20 });
  assert.equal(requests[0].url.pathname, '/api/players');
  assert.equal(requests[0].url.searchParams.get('search'), 'Ahmed & Sara');
  assert.equal(requests[0].url.searchParams.get('page'), '2');
  assert.equal(requests[0].url.searchParams.get('per_page'), '20');
  assert.equal(result.items[0].id, 83);
  assert.equal(result.items[0].name, 'Ahmed & Sara Hassan');
  assert.equal(result.items[0].image, 'http://localhost:7000/uploads/ahmed.png');
  assert.equal(result.items[0].userId, undefined);
  assert.equal(result.items[0].email, undefined);
  assert.equal(result.pagination.currentPage, 2);
  assert.equal(result.pagination.totalPages, 2);
});

test('matches and summaries select context-specific endpoints and public summaries omit private request totals', async (t) => {
  const requests = installApiStubs(t);
  await playersService.getMatchHistory({ context: 'owner', filter: 'upcoming', competitionId: '42', opponentId: '27', sort: 'date_asc', page: 2 });
  await playersService.getMatchHistory({ context: 'public', playerId: 19, filter: 'completed' });
  const ownerSummary = await playersService.getCompetitionSummary({ context: 'owner' });
  const publicSummary = await playersService.getCompetitionSummary({ context: 'public', playerId: 19 });
  assert.equal(requests[0].url.pathname, '/api/me/matches');
  assert.equal(requests[0].url.searchParams.get('competition_id'), '42');
  assert.equal(requests[0].url.searchParams.get('opponent_id'), '27');
  assert.equal(requests[1].url.pathname, '/api/players/19/matches');
  assert.equal(requests[1].options.headers.Authorization, undefined);
  assert.equal(requests[2].url.pathname, '/api/me/competition-summary');
  assert.equal(requests[3].url.pathname, '/api/players/19/competition-summary');
  assert.equal(ownerSummary.tournaments.pendingRequests, 1);
  assert.equal(publicSummary.tournaments.pendingRequests, null);
});

test('public profile uses the existing API and honors rankings_available when rank values are zero', async (t) => {
  const requests = installApiStubs(t);
  const player = await playersService.getById(19);
  assert.equal(requests[0].url.pathname, '/api/players/19');
  assert.equal(requests[0].options.headers.Authorization, undefined);
  assert.equal(player.name, 'Morgan Chen');
  assert.equal(player.city, 'Cairo');
  assert.equal(player.country, 'Egypt');
  assert.equal(player.playingStatus, 'professional');
  assert.equal(player.rankingsAvailable, false);
  assert.equal(player.internationalRank, 0);
  assert.equal(player.cueArenaRank, 0);
  assert.equal(player.billiardsRanking, 0);
  assert.equal(player.tournaments, null);
  assert.equal(player.leagues, null);
  assert.equal(player.wins, null);
  assert.deepEqual(player.disciplines, ['10-Ball']);
  assert.equal(player.userId, undefined);
  assert.equal(player.email, undefined);
  assert.equal(player.internationalRankChange, undefined);
  assert.equal(player.stats, undefined);
  assert.equal(player.achievements, undefined);
});

test('public profile preserves published positive ranks', async (t) => {
  const requests = installApiStubs(t);
  const player = await playersService.getById(20);
  assert.equal(requests[0].url.pathname, '/api/players/20');
  assert.equal(player.rankingsAvailable, true);
  assert.equal(player.internationalRank, 8);
  assert.equal(player.cueArenaRank, 12);
  assert.equal(player.billiardsRanking, 17);
});

test('public profile keeps missing and null rankings unknown', async (t) => {
  const requests = installApiStubs(t);
  const player = await playersService.getById(21);
  assert.equal(requests[0].url.pathname, '/api/players/21');
  assert.equal(player.internationalRank, null);
  assert.equal(player.cueArenaRank, null);
  assert.equal(player.billiardsRanking, null);
});

test('owner profile preserves unknown dashboard counts instead of turning them into zero', async (t) => {
  const requests = installApiStubs(t);
  const dashboard = await playersService.getCurrentDashboard();
  assert.equal(requests[0].url.pathname, '/api/profile');
  assert.equal(requests[0].options.headers.Authorization, 'Bearer owner-token');
  assert.equal(dashboard.stats.joinedTournaments, 0);
  assert.equal(dashboard.stats.activeLeagues, null);
  assert.equal(dashboard.stats.wins, 0);
  assert.equal(dashboard.stats.pendingJoinRequests, null);
  assert.equal(dashboard.stats.upcomingMatches, null);
  assert.equal(dashboard.stats.recentForm, null);
  assert.equal(dashboard.player.billiardsRanking, 0);
  assert.equal(dashboard.rankings.billiards.rank, 0);
});


test('profile updates keep rankings read-only while preserving returned ranking values', async (t) => {
  const requests = installApiStubs(t);
  const player = await playersService.updateProfile(19, {
    id: 19, name: 'Morgan Chen', countryId: 1, city: 'Cairo', playingStatus: 'professional',
    birthDate: '', gender: '', bio: '', internationalRank: 8, cueArenaRank: 4, billiardsRanking: 0,
    socialLinks: {},
  });

  assert.equal(requests[0].url.pathname, '/api/player-profile');
  assert.equal(requests[0].options.body.get('international_rank'), null);
  assert.equal(requests[0].options.body.get('cue_rank'), null);
  assert.equal(requests[0].options.body.get('billiards_ranking'), null);
  assert.equal(player.internationalRank, 8);
  assert.equal(player.cueArenaRank, 4);
  assert.equal(player.billiardsRanking, 0);
});
