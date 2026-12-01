import test from 'node:test';
import assert from 'node:assert/strict';
import { ApiError } from '../api/client.js';
import { homeService, normalizeHomeResponse } from './home.service.js';

function envelope(overrides = {}) {
  return {
    code: 200,
    success: 1,
    status: 1,
    errors: null,
    message: 'Home data retrieved successfully',
    data: {
      stats: [
        { key: 'countries', value: 1 },
        { key: 'players', value: 42 },
        { key: 'tournaments', value: 3 },
      ],
      live_matches: [{
        id: 29,
        competition_id: 12,
        competition_name: 'EG Tournament updated',
        competition_type: 'tournament',
        competition_cover: 'http://localhost:7000/uploads/competitions/covers/match.png',
        competition_route: '/tournaments/12',
        game_type: 'Pool',
        discipline: '10-Ball',
        win_condition: { type: 'race_to', race_to: 7, best_of: null },
        round_number: 2,
        round_type: 'quarter_final',
        table_number: '8',
        player_1: { id: 5, name: 'Demo Player 03', avatar_url: null, country_code: 'EG', score: 1 },
        player_2: { id: 9, name: 'Demo Player 07', avatar_url: null, country_code: 'EG', score: 0 },
        score: { player_1: 1, player_2: 0 },
        status: 'in_progress',
        details_api: '/api/live-matches/29',
      }],
      featured_tournaments: [],
      popular_players: [],
      latest_news: [{
        id: 1,
        title: 'A published article',
        slug: 'a-published-article',
        cover_image_url: 'http://localhost:7000/uploads/articles/article.png',
        excerpt: 'An excerpt supplied by the API.',
        published_at: '2026-10-14T17:49:27.000000Z',
        organizer: { id: 1, name: 'CueBoard Club', logo: 'http://localhost:7000/uploads/organizers/logo.png' },
        public_route: '/news/a-published-article',
      }],
      upcoming_tournaments: [],
      section_status: { popular_players: { available: false, reason: 'popularity_rule_not_defined' } },
      ...overrides,
    },
  };
}

test('normalizes real home stats and live match fields without a Clubs metric', () => {
  const home = normalizeHomeResponse(envelope());

  assert.deepEqual(home.stats, [
    { key: 'countries', icon: 'globe', value: 1 },
    { key: 'players', icon: 'users', value: 42 },
    { key: 'tournaments', icon: 'trophy', value: 3 },
  ]);
  assert.equal(home.stats.some((item) => item.key === 'clubs' || item.icon === 'building'), false);
  assert.equal(home.liveMatches[0].id, 29);
  assert.equal(home.liveMatches[0].competitionId, 12);
  assert.deepEqual(home.liveMatches[0].winCondition, { type: 'race_to', raceTo: 7, bestOf: null });
  assert.equal(home.liveMatches[0].players[0].score, 1);
  assert.equal(home.liveMatches[0].players[0].country, 'eg');
  assert.equal(home.liveMatches[0].tableNumber, '8');
});

test('keeps valid empty sections, hides unavailable popular players, and maps one news item', () => {
  const response = envelope({
    popular_players: [{ id: 5, name: 'Not selectable yet', country_code: 'EG' }],
  });
  const home = normalizeHomeResponse(response);

  assert.deepEqual(home.featuredTournaments, []);
  assert.deepEqual(home.popularPlayers, []);
  assert.deepEqual(home.upcomingTournaments, []);
  assert.equal(home.sectionStatus.popular_players.available, false);
  assert.equal(home.latestNews.length, 1);
  assert.equal(home.latestNews[0].id, 1);
  assert.equal(home.latestNews[0].publicRoute, '/news/a-published-article');
  assert.equal(home.latestNews[0].date, '2026-10-14T17:49:27.000000Z');
  assert.equal(home.latestNews[0].organizer.name, 'CueBoard Club');
});

test('keeps an empty live-match response empty', () => {
  const home = normalizeHomeResponse(envelope({ live_matches: [] }));

  assert.deepEqual(home.liveMatches, []);
});

test('maps the Home API featured tournament shape and preserves its Organizer identity', () => {
  const home = normalizeHomeResponse(envelope({
    featured_tournaments: [{
      id: 12,
      name: 'EG Tournament updated',
      cover_image_url: 'http://localhost:7000/uploads/competitions/covers/FCkUGPExfzdePotQuIVyrHIrSfDhTVKq213mDZke.png',
      organizer: { id: 1, name: 'CueBoard Club', logo: 'http://localhost:7000/uploads/organizers/kNNrmadEC52ovapcyCAEJScLYrbyB1FKi3xjHIxW.png' },
      city: 'Cairo',
      country: { name: 'Egypt', iso2: 'EG' },
      game_type: 'Pool',
      discipline: '10-Ball',
      format: 'single_elimination',
      start_date: '2026-10-22',
      end_date: '2026-10-31',
      timezone: 'UTC',
      status: 'published',
      process_status: 'in_progress',
      participants_count: 11,
      max_players: 32,
      registration_open: false,
    }],
  }));

  assert.deepEqual(home.featuredTournaments[0], {
    id: 12,
    name: 'EG Tournament updated',
    subtitle: '10-Ball',
    startDate: '2026-10-22',
    endDate: '2026-10-31',
    image: 'http://localhost:7000/uploads/competitions/covers/FCkUGPExfzdePotQuIVyrHIrSfDhTVKq213mDZke.png',
    city: 'Cairo',
    country: 'Egypt',
    countryCode: 'eg',
    game: '10-Ball',
    processStatus: 'in_progress',
    registrationOpen: false,
    organizer: {
      id: 1,
      name: 'CueBoard Club',
      shortName: '',
      logo: 'http://localhost:7000/uploads/organizers/kNNrmadEC52ovapcyCAEJScLYrbyB1FKi3xjHIxW.png',
    },
  });
});

test('trusts upcoming section membership but excludes lifecycle states outside the API contract', () => {
  const home = normalizeHomeResponse(envelope({
    upcoming_tournaments: [
      { id: 10, name: 'Registration open', start_date: '2027-01-01', process_status: 'waiting_registration' },
      { id: 11, name: 'Matches generated', start_date: '2027-02-01', process_status: 'match_generated' },
      { id: 12, name: 'Already in progress', start_date: '2027-03-01', process_status: 'in_progress' },
    ],
  }));

  assert.deepEqual(home.upcomingTournaments.map((item) => item.id), [10, 11]);
  assert.equal(home.upcomingTournaments[0].startDate, '2027-01-01');
});

test('uses one anonymous GET /api/home request', async (t) => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async (url, init) => {
    requests.push({ url: String(url), init });
    return new Response(JSON.stringify(envelope()), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  };

  await homeService.getHome();

  assert.equal(requests.length, 1);
  assert.equal(new URL(requests[0].url).pathname, '/api/home');
  assert.equal(requests[0].init.method, 'GET');
  assert.equal(requests[0].init.headers.Authorization, undefined);
});

test('does not treat error envelopes as empty successful home data', () => {
  assert.throws(() => normalizeHomeResponse({
    code: 500,
    success: 0,
    status: 0,
    message: 'Home service unavailable',
  }), ApiError);
  assert.throws(() => normalizeHomeResponse({ success: 1, status: 1, data: { stats: [] } }), /popular players response was invalid/);
});


test('popular player mapping preserves independent ranks including Billiards zero', () => {
  const home = normalizeHomeResponse(envelope({
    popular_players: [{
      id: 5, name: 'Ranked Player', country_code: 'EG', country: { name: 'Egypt', flag_emoji: '🇪🇬' },
      international_rank: 12, cue_rank: 8, billiards_ranking: 0,
    }],
    section_status: { popular_players: { available: true } },
  }));

  assert.deepEqual(home.popularPlayers[0], {
    id: 5, name: 'Ranked Player', country: 'eg', countryName: 'Egypt', countryFlagEmoji: '🇪🇬', city: '', image: null,
    internationalRank: 12, cueRank: 8, billiardsRanking: 0, profileRoute: null, ranking: '',
  });
});
