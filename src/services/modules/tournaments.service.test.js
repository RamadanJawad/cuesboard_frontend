import test from 'node:test';
import assert from 'node:assert/strict';
import { AUTH_TOKEN_STORAGE_KEY } from '../api/client.js';
import { tournamentsService } from './tournaments.service.js';

function response(payload) {
  return { ok: true, status: 200, json: async () => payload };
}

function competition(id, processStatus) {
  return {
    id,
    type: 'tournament',
    name: `Competition ${id}`,
    status: 'published',
    process_status: processStatus,
    format: 'double_elimination',
    start_date: '2026-01-01',
    end_date: '2026-01-02',
  };
}

function page(rows, currentPage, totalPages, total = rows.length) {
  return {
    code: 200,
    success: 1,
    status: 1,
    data: { total, count: rows.length, per_page: 50, current_page: currentPage, total_pages: totalPages, last_page: totalPages, data: rows },
  };
}

test('public detail maps persisted process status and loads every match and approved-player page', async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  const urls = [];
  const matches = Array.from({ length: 13 }, (_, index) => ({
    id: 900 + index,
    match_number: index + 1,
    round_number: index < 7 ? 1 : 2,
    status: 'completed',
    bracket_side: index < 7 ? 'winners' : 'losers',
    player_1: { id: index + 1, name: `Player ${index + 1}` },
    player_2: { id: index + 20, name: `Opponent ${index + 1}` },
    player_1_score: index === 0 ? 0 : 3,
    player_2_score: index === 0 ? 0 : 1,
    winner_id: index === 0 ? index + 1 : index + 1,
    result_type: index === 0 ? 'winner_only' : 'recorded_units',
    winner_next_match_number: index < 12 ? index + 2 : null,
    loser_next_match_number: null,
  }));
  const players = Array.from({ length: 51 }, (_, index) => ({ id: index + 1, name: `Player ${index + 1}`, city: 'Cairo', country: { name: 'Egypt' } }));
  globalThis.fetch = async (url) => {
    const parsed = new URL(url);
    urls.push(parsed);
    if (parsed.pathname === '/api/competitions/14') return response({ success: 1, status: 1, data: competition(14, 'completed') });
    if (parsed.pathname.endsWith('/matches')) {
      const pageNumber = Number(parsed.searchParams.get('page'));
      return response(page(pageNumber === 1 ? matches.slice(0, 7) : matches.slice(7), pageNumber, 2));
    }
    if (parsed.pathname.endsWith('/players')) {
      const pageNumber = Number(parsed.searchParams.get('page'));
      return response(page(pageNumber === 1 ? players.slice(0, 50) : players.slice(50), pageNumber, 2, players.length));
    }
    throw new Error(`Unexpected URL ${parsed}`);
  };

  const result = await tournamentsService.getById(14);
  assert.deepEqual(urls.filter((url) => url.pathname.endsWith('/players')).map((url) => url.searchParams.get('page')), ['1', '2']);
  assert.equal(result.processStatus, 'completed');
  assert.equal(result.detail.matches.length, 13);
  assert.equal(result.detail.participants.length, 51);
  assert.equal(result.detail.matches[0].resultType, 'winner_only');
  assert.equal(result.detail.matches[0].players[0].score, null);
  assert.equal(result.detail.matches[0].players[1].score, null);
  assert.equal(result.detail.matches[1].resultType, 'recorded_units');
  assert.equal(result.detail.matches[1].players[0].score, '3');
  assert.deepEqual(urls.filter((url) => url.pathname.endsWith('/matches')).map((url) => url.searchParams.get('page')), ['1', '2']);
  assert.equal(urls.find((url) => url.pathname.endsWith('/players')).searchParams.get('per_page'), '50');
});

test('public detail preserves the backend in-progress lifecycle value', async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async (url) => {
    const parsed = new URL(url);
    if (parsed.pathname === '/api/competitions/13') return response({ success: 1, status: 1, data: competition(13, 'in_progress') });
    if (parsed.pathname.endsWith('/matches') || parsed.pathname.endsWith('/players')) return response(page([], 1, 1));
    throw new Error(`Unexpected URL ${parsed}`);
  };

  const result = await tournamentsService.getById(13);
  assert.equal(result.processStatus, 'in_progress');
});

test('authenticated tournament details keep backend invitation eligibility', async (t) => {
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
  const requests = [];
  globalThis.fetch = async (url, init) => {
    const parsed = new URL(url);
    requests.push({ parsed, init });
    if (parsed.pathname === '/api/competitions/21') return response({ success: 1, status: 1, data: {
      ...competition(21, 'waiting_registration'),
      registration_type: 'invite_only',
      viewer_has_invitation: true,
      viewer_registration_eligibility: { can_request: true, unavailable_reason: null },
    } });
    if (parsed.pathname.endsWith('/matches') || parsed.pathname.endsWith('/players')) return response(page([], 1, 1));
    throw new Error(`Unexpected URL ${parsed}`);
  };

  const result = await tournamentsService.getById(21);
  assert.equal(result.detail.registrationType, 'invite_only');
  assert.equal(result.detail.viewerHasInvitation, true);
  assert.deepEqual(result.detail.viewerRegistrationEligibility, { can_request: true, unavailable_reason: null });
  assert.equal(result.detail.viewerRegistrationEligibilityProvided, true);
  assert.equal(requests[0].init.headers.Authorization, 'Bearer player-token');
});


test('public detail retains best-of, currency, optional metadata and real venue coordinates', async (t) => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  globalThis.fetch = async (url) => {
    if (new URL(url).pathname === '/api/competitions/14') return response({ success: 1, status: 1, data: {
      ...competition(14, 'completed'), win_condition_type: 'best_of', best_of: 7, race_to: null,
      entry_fee: '0.00', prize_pool: '100.50', currency: 'EGP', approval_required: true,
      venues: [{ id: 2, name: 'Public venue', latitude: '29.9619430', longitude: '31.3080950', table_count: 12 }],
    } });
    return response(page([{ id: 3, name: 'Public Player', international_rank: null, cue_rank: 0, billiards_ranking: 0 }], 1, 1));
  };
  const result = await tournamentsService.getById(14);
  assert.equal(result.detail.winConditionType, 'best_of');
  assert.equal(result.detail.bestOf, 7);
  assert.equal(result.detail.prizePool, '100.50 EGP');
  assert.equal(result.detail.entryFee, '0.00 EGP');
  assert.equal(result.detail.venues[0].lat, 29.961943);
  assert.equal(result.detail.venues[0].lng, 31.308095);
  assert.equal(result.detail.venues[0].image, '');
  assert.equal(result.detail.participants[0].internationalRank, null);
  assert.equal(result.detail.participants[0].cueRank, 0);
  assert.equal(result.detail.participants[0].billiardsRanking, 0);
  assert.equal(result.detail.registrationStatusCounts, undefined);
});

test('public live bracket reads use anonymous public APIs and preserve winner-only results without scores', async (t) => {
  const originalFetch = globalThis.fetch;
  const originalWindow = globalThis.window;
  t.after(() => {
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  });
  globalThis.window = {
    localStorage: { getItem: () => 'organizer-secret-token' },
    sessionStorage: { getItem: () => null },
  };
  const headers = [];
  globalThis.fetch = async (url, init) => {
    const parsed = new URL(url);
    headers.push(init.headers);
    if (parsed.pathname === '/api/competitions/14') {
      return response({ success: 1, status: 1, data: {
        id: 14, type: 'tournament', name: 'CueBoard Cup', status: 'published', visibility: 'unlisted',
        format: 'double_elimination', game_type: 'Pool', discipline: '9-Ball', updated_at: '2026-10-20T10:00:00Z',
        organizer_id: 5,
      } });
    }
    if (parsed.pathname === '/api/competitions/14/matches') {
      return response(page([
        { id: 901, match_number: 1, round_number: 1, round_type: 'semifinal', bracket_side: 'winners', status: 'completed', player_1: { id: 1, name: 'Player A' }, player_2: { id: 2, name: 'Player B' }, player_1_score: 0, player_2_score: 0, winner_id: 1, result_type: 'winner_only' },
        { id: 902, match_number: 2, round_number: 1, round_type: 'semifinal', bracket_side: 'winners', status: 'completed', player_1: { id: 3, name: 'Player C' }, player_2: { id: 4, name: 'Player D' }, player_1_score: 3, player_2_score: 2, winner_id: 3, result_type: 'recorded_units' },
      ], 1, 1));
    }
    throw new Error(`Unexpected URL ${parsed}`);
  };

  const competition = await tournamentsService.getPublicBracketCompetition(14);
  const matches = await tournamentsService.getPublicBracketMatches(14);
  assert.deepEqual(competition, {
    id: 14, name: 'CueBoard Cup', status: 'published', visibility: 'unlisted',
    format: 'Double Elimination', gameType: 'Pool', discipline: '9-Ball', updatedAt: '2026-10-20T10:00:00Z',
  });
  assert.equal(matches[0].resultType, 'winner_only');
  assert.equal(matches[0].players[0].score, null);
  assert.equal(matches[0].players[1].score, null);
  assert.equal(matches[1].players[0].score, '3');
  assert.equal(matches[1].players[1].score, '2');
  assert.ok(headers.every((header) => !Object.hasOwn(header, 'Authorization')));
});

function installRosterApi(t, pages) {
  const originalWindow = globalThis.window;
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.window = {
    localStorage: { getItem: (key) => key === AUTH_TOKEN_STORAGE_KEY ? 'organizer-token' : '' },
    sessionStorage: { getItem: () => null },
  };
  globalThis.fetch = async (url, options = {}) => {
    const parsed = new URL(url);
    requests.push({ url: parsed, options });
    const pageNumber = Number(parsed.searchParams.get('page')) || 1;
    if (!pages[pageNumber]) throw new Error(`Unexpected page ${pageNumber}`);
    return response(pages[pageNumber]);
  };
  t.after(() => {
    globalThis.window = originalWindow;
    globalThis.fetch = originalFetch;
  });
  return requests;
}

test('approved participant loading reads every page before resolving Player Profile IDs', async (t) => {
  const requests = installRosterApi(t, {
    1: { success: 1, status: 1, data: {
      total: 3, count: 2, per_page: 2, current_page: 1, total_pages: 2, last_page: 2,
      data: [{ id: 12, name: 'Ahmed Hassan', image: '/ahmed.png', is_placeholder: true }, { id: 25, name: 'Sara Ali', image: null }],
    } },
    2: { success: 1, status: 1, data: {
      total: 3, count: 1, per_page: 2, current_page: 2, total_pages: 2, last_page: 2,
      data: [{ id: 36, name: 'Omar Youssef', image: '/omar.png' }],
    } },
  });

  const participants = await tournamentsService.getApprovedParticipants(101);
  assert.deepEqual(participants, [
    { id: 12, playerId: 12, clientKey: 'existing-12', name: 'Ahmed Hassan', image: 'http://localhost:7000/ahmed.png', isPlaceholder: true, kind: 'existing' },
    { id: 25, playerId: 25, clientKey: 'existing-25', name: 'Sara Ali', image: '', isPlaceholder: false, kind: 'existing' },
    { id: 36, playerId: 36, clientKey: 'existing-36', name: 'Omar Youssef', image: 'http://localhost:7000/omar.png', isPlaceholder: false, kind: 'existing' },
  ]);
  assert.equal(requests.length, 2);
  assert.equal(requests[0].url.pathname, '/api/competitions/101/players');
  assert.equal(requests[0].url.searchParams.get('per_page'), '50');
  assert.equal(requests[1].url.searchParams.get('page'), '2');
  assert.equal(requests[0].options.headers.Authorization, 'Bearer organizer-token');
});

test('incomplete participant pagination rejects instead of returning a partial roster', async (t) => {
  installRosterApi(t, { 1: { success: 1, status: 1, data: {
    total: 20, count: 20, per_page: 20,
    data: Array.from({ length: 20 }, (_, index) => ({ id: index + 1, name: `Player ${index + 1}` })),
  } } });
  await assert.rejects(tournamentsService.getApprovedParticipants(101), /pagination response was incomplete/);
});
