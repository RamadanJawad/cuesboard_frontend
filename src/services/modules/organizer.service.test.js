import test from 'node:test';
import assert from 'node:assert/strict';
import { AUTH_TOKEN_STORAGE_KEY } from '../api/client.js';
import { organizerService } from './organizer.service.js';

function ok(payload, status = 200) {
  return { ok: true, status, json: async () => payload };
}

function apiRow(overrides = {}) {
  return {
    id: 501,
    competition_id: 42,
    competition: {
      id: 42, type: 'tournament', name: 'Cairo Open', cover: null,
      game_type: 'Pool', discipline: '9-Ball', format: 'single_elimination',
    },
    match_number: 5,
    round_number: 2,
    round_type: 'quarter_final',
    bracket_side: 'winners',
    status: 'ready',
    is_player_2_bye: false,
    venue_id: 7,
    venue: { id: 7, name: 'Sample Hall', city: 'Cairo' },
    table_number: '2',
    scheduled_at: '2026-11-10T13:00:00.000000Z',
    started_at: '2026-11-10T14:00:00.000000Z',
    finished_at: null,
    player_1_id: 21,
    player_1: { id: 21, full_name: 'Player One', image: null },
    player_2_id: 22,
    player_2: { id: 22, full_name: 'Player Two', image: null },
    winner_id: null,
    loser_id: null,
    result_type: 'none',
    has_recorded_score: false,
    recorded_units_count: 0,
    stream_url: 'https://example.invalid/stream',
    player_1_score: null,
    player_2_score: null,
    ...overrides,
  };
}

function envelope(rows, { total = rows.length, count = rows.length, page = 1, perPage = 15, totalPages = 1 } = {}) {
  return {
    code: 200, success: 1, status: 1, errors: null,
    message: 'Organizer matches retrieved successfully',
    data: {
      total, count, per_page: perPage, current_page: page,
      total_pages: totalPages, last_page: totalPages, data: rows,
    },
  };
}

function installApiStub(t, response, { status = 200, success = true } = {}) {
  const originalWindow = globalThis.window;
  const originalFetch = globalThis.fetch;
  const requests = [];
  const sessionValues = new Map();
  globalThis.window = {
    localStorage: { getItem: (key) => key === AUTH_TOKEN_STORAGE_KEY ? 'organizer-token' : '' },
    sessionStorage: {
      getItem: (key) => sessionValues.get(key) ?? null,
      setItem: (key, value) => sessionValues.set(key, String(value)),
      removeItem: (key) => sessionValues.delete(key),
    },
  };
  globalThis.fetch = async (url, options = {}) => {
    requests.push({ url: new URL(url), options });
    const index = requests.length - 1;
    const payload = Array.isArray(response) ? response[Math.min(index, response.length - 1)] : response;
    const responseStatus = Array.isArray(status) ? (status[index] ?? 200) : status;
    const responseSuccess = Array.isArray(success) ? (success[index] ?? true) : success;
    return responseSuccess ? ok(payload, responseStatus) : { ok: false, status: responseStatus, json: async () => payload };
  };
  t.after(() => {
    globalThis.window = originalWindow;
    globalThis.fetch = originalFetch;
  });
  return requests;
}

test('all Organizer Matches uses the authenticated endpoint, server filters, and CueBoard pagination envelope', async (t) => {
  const rows = [apiRow()];
  const requests = installApiStub(t, envelope(rows, { total: 31, count: 1, page: 2, perPage: 15, totalPages: 3 }));
  const result = await organizerService.getAllMatches({
    competition_id: '42', competition_type: 'tournament', status: 'completed',
    round_type: 'quarter_final', venue_id: 'unassigned', schedule_state: 'unscheduled',
    search: 'Player One', page: 2, per_page: 15,
  }, { token: 'organizer-token', generation: 0 });

  assert.equal(requests.length, 1);
  assert.equal(requests[0].url.pathname, '/api/organizer/matches');
  assert.equal(requests[0].url.searchParams.get('competition_id'), '42');
  assert.equal(requests[0].url.searchParams.get('competition_type'), 'tournament');
  assert.equal(requests[0].url.searchParams.get('status'), 'completed');
  assert.equal(requests[0].url.searchParams.get('round_type'), 'quarter_final');
  assert.equal(requests[0].url.searchParams.get('venue_id'), 'unassigned');
  assert.equal(requests[0].url.searchParams.get('schedule_state'), 'unscheduled');
  assert.equal(requests[0].url.searchParams.get('search'), 'Player One');
  assert.equal(requests[0].url.searchParams.get('page'), '2');
  assert.equal(requests[0].url.searchParams.get('per_page'), '15');
  assert.equal(requests[0].options.headers.Authorization, 'Bearer organizer-token');
  assert.deepEqual(result.pagination, { total: 31, count: 1, perPage: 15, currentPage: 2, totalPages: 3 });
});

test('organizer scoring state is fetched from the authoritative scoring resource without remapping rack history', async (t) => {
  const responseData = {
    match: { id: 501, player_1_id: 21, player_2_id: 22, player_1_score: 2, player_2_score: 2, score_revision: 8, status: 'in_progress', winner_id: null },
    current_unit: { id: 90, unit_number: 5, unit_type: 'rack', status: 'in_progress', winner_id: null, shots: [] },
    history: [
      { id: 81, unit_number: 3, status: 'completed', winner_id: 21, finish_type: 'break_and_run', finished_at: '2026-11-03T11:00:00Z' },
      { id: 85, unit_number: 4, status: 'completed', winner_id: 22, finish_type: null, finished_at: '2026-11-03T11:05:00Z' },
    ],
    current_breaker_player_id: 21,
    next_breaker_player_id: null,
    can_start_next_unit: false,
    can_complete_unit: true,
  };
  const requests = installApiStub(t, { code: 200, success: 1, status: 1, data: responseData });

  assert.deepEqual(await organizerService.getMatchScoring('501'), responseData);
  assert.equal(requests[0].url.pathname, '/api/organizer/matches/501/scoring');
  assert.equal(requests[0].options.method, 'GET');
  assert.equal(requests[0].options.headers.Authorization, 'Bearer organizer-token');
});

test('score drafts use the authenticated atomic endpoint and preserve the ordered request', async (t) => {
  const payload = {
    expected_score_revision: 6,
    idempotency_key: 'draft-key',
    adjustments: [
      { player_id: 21, action: 'plus' },
      { player_id: 25, action: 'minus' },
    ],
  };
  const responseData = { match_id: 501, status: 'in_progress', score: { player_1: 4, player_2: 3 }, score_revision: 6, winner_id: null };
  const requests = installApiStub(t, { code: 200, success: 1, status: 1, data: responseData });

  assert.deepEqual(await organizerService.submitMatchScoreDraft('match/501', payload), responseData);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url.pathname, '/api/organizer/matches/match%2F501/score-draft');
  assert.equal(requests[0].options.method, 'POST');
  assert.equal(requests[0].options.headers.Authorization, 'Bearer organizer-token');
  assert.deepEqual(JSON.parse(requests[0].options.body), payload);
});

test('unit completion sends numeric winner IDs and only includes an explicitly selected finish type', async (t) => {
  const completed = { match_id: 501, status: 'in_progress', current_unit: null };
  const requests = installApiStub(t, { code: 200, success: 1, status: 1, data: completed });

  await organizerService.completeScoringUnit('501', '77', '21', undefined, 'runout');
  await organizerService.completeScoringUnit('501', '78', '22');

  assert.deepEqual(requests.map(({ url, options }) => [options.method, url.pathname]), [
    ['POST', '/api/organizer/matches/501/units/77/complete'],
    ['POST', '/api/organizer/matches/501/units/78/complete'],
  ]);
  assert.deepEqual(JSON.parse(requests[0].options.body), { winner_id: 21, finish_type: 'runout' });
  assert.deepEqual(JSON.parse(requests[1].options.body), { winner_id: 22 });
});

test('manual match winner uses the numeric Organizer winner contract', async (t) => {
  const requests = installApiStub(t, {
    code: 200, success: 1, status: 1,
    data: { match: apiRow({ status: 'completed', winner_id: 21 }), next_match: null },
  });

  const result = await organizerService.setMatchWinner('501', '21');

  assert.equal(requests[0].url.pathname, '/api/organizer/matches/501/winner');
  assert.equal(requests[0].options.method, 'PUT');
  assert.deepEqual(JSON.parse(requests[0].options.body), { winner_id: 21 });
  assert.equal(result.match.winnerId, '21');
});

test('scoring access uses the documented Organizer endpoints and authenticated client', async (t) => {
  const requests = installApiStub(t, { code: 200, success: 1, status: 1, data: { active: true, url: 'https://cue.example/shared-scoring#secret' } });

  await organizerService.getMatchScoringAccess(501);
  await organizerService.generateMatchScoringAccess(501);
  await organizerService.revokeMatchScoringAccess(501);
  await organizerService.regenerateMatchScoringAccess(501);

  assert.deepEqual(requests.map(({ url, options }) => [options.method, url.pathname]), [
    ['GET', '/api/organizer/matches/501/scoring-access'],
    ['POST', '/api/organizer/matches/501/scoring-access'],
    ['POST', '/api/organizer/matches/501/scoring-access/revoke'],
    ['POST', '/api/organizer/matches/501/scoring-access/regenerate'],
  ]);
  assert.ok(requests.every(({ options }) => options.headers.Authorization === 'Bearer organizer-token'));
});

test('all-matches normalization keeps canonical statuses, planned starts, real scores, winner-only results, BYEs, and nullable players truthful', async (t) => {
  const rows = [
    apiRow(),
    apiRow({ id: 502, status: 'ready', scheduled_at: null, started_at: null, venue_id: null, venue: null }),
    apiRow({ id: 503, status: 'waiting_for_players', scheduled_at: null, player_1_id: null, player_1: null, player_2_id: null, player_2: null }),
    apiRow({ id: 504, status: 'in_progress', result_type: 'recorded_units', has_recorded_score: true, recorded_units_count: 1, player_1_score: 3, player_2_score: 2 }),
    apiRow({ id: 505, status: 'completed', result_type: 'recorded_units', has_recorded_score: true, recorded_units_count: 1, winner_id: 21, player_1_score: 0, player_2_score: 0 }),
    apiRow({ id: 506, status: 'completed', result_type: 'winner_only', has_recorded_score: false, winner_id: 21, player_1_score: null, player_2_score: null }),
    apiRow({ id: 507, status: 'completed', is_player_2_bye: true, result_type: 'winner_only', has_recorded_score: false, player_2_id: null, player_2: null, winner_id: 21, player_1_score: null, player_2_score: null }),
  ];
  installApiStub(t, envelope(rows));
  const { matches } = await organizerService.getAllMatches({}, { token: 'organizer-token', generation: 0 });

  assert.deepEqual(matches.map((match) => match.apiStatus), [
    'ready', 'ready', 'waiting_for_players', 'in_progress', 'completed', 'completed', 'completed',
  ]);
  assert.deepEqual(matches.map((match) => match.status), [
    'ready', 'ready', 'waitingForPlayers', 'live', 'completed', 'completed', 'completed',
  ]);
  assert.equal(matches[0].dateTime, '2026-11-10T13:00:00.000000Z');
  assert.equal(matches[0].startedAt, null);
  assert.equal(matches[0].plannedStartAt, '2026-11-10T14:00:00.000000Z');
  assert.equal(matches[0].streamUrl, 'https://example.invalid/stream');
  assert.equal(matches[0].competitionId, '42');
  assert.equal(matches[0].id, '501');
  assert.equal(matches[0].roundType, 'quarter_final');
  assert.equal(matches[0].score, '');
  assert.equal(matches[1].scheduleState, 'unscheduled');
  assert.equal(matches[2].players[0], null);
  assert.equal(matches[2].players[1], null);
  assert.equal(matches[3].score, '3–2');
  assert.equal(matches[4].resultType, 'recorded_units');
  assert.equal(matches[4].score, '0–0');
  assert.equal(matches[5].resultType, 'winner_only');
  assert.equal(matches[5].score, '');
  assert.equal(matches[5].winnerId, '21');
  assert.equal(matches[6].isPlayer2Bye, true);
  assert.equal(matches[6].players[1], null);
  assert.deepEqual(matches[6].playerIds, ['21']);
  assert.equal(matches[6].resultType, 'none');
  assert.equal(matches[6].score, '');
});

test('all-matches refuses unauthenticated requests before making a network call', async (t) => {
  const requests = installApiStub(t, envelope([]));
  await assert.rejects(
    organizerService.getAllMatches({}, { token: '', generation: 0 }),
    /Sign in is required/,
  );
  assert.equal(requests.length, 0);
});

test('individual scheduling sends duration_minutes only when the Competition requires it', async (t) => {
  const saved = apiRow({ status: 'ready', scheduled_at: '2026-11-12T10:00:00.000000Z', venue_id: 7, table_number: '2' });
  const requests = installApiStub(t, { code: 200, success: 1, status: 1, data: saved });
  const session = { token: 'organizer-token', generation: 0 };

  await organizerService.updateMatchSchedule('501', {
    venue_id: 7, table_number: 2, scheduled_at: '2026-11-12 12:00:00', duration_minutes: 90,
  }, session);
  await organizerService.updateMatchSchedule('502', {
    venue_id: 7, table_number: 2, scheduled_at: '2026-11-12 13:30:00',
  }, session);

  assert.equal(requests[0].url.pathname, '/api/organizer/matches/501/schedule');
  assert.equal(requests[0].options.method, 'PUT');
  assert.deepEqual(JSON.parse(requests[0].options.body), {
    venue_id: 7, table_number: 2, scheduled_at: '2026-11-12 12:00:00', duration_minutes: 90,
  });
  assert.deepEqual(JSON.parse(requests[1].options.body), {
    venue_id: 7, table_number: 2, scheduled_at: '2026-11-12 13:30:00',
  });
});

test('organizer profile loading returns a saved IANA timezone and preserves null accurately', async (t) => {
  const requests = installApiStub(t, [
    { code: 200, success: 1, status: 1, data: { id: 19, name: 'Cue Club', timezone: 'Asia/Muscat' } },
    { code: 200, success: 1, status: 1, data: { id: 19, name: 'Cue Club', timezone: null } },
  ]);

  const savedProfile = await organizerService.getProfile({ token: 'organizer-token', generation: 0 });
  const unconfiguredProfile = await organizerService.getProfile({ token: 'organizer-token', generation: 0 });

  assert.equal(savedProfile.timezone, 'Asia/Muscat');
  assert.equal(unconfiguredProfile.timezone, null);
  assert.equal(requests.length, 2);
  assert.ok(requests.every(({ url, options }) => url.pathname === '/api/organizer-profile' && options.method === 'GET'));
});

test('organizer profile save uses multipart POST with PUT override and preserves other fields', async (t) => {
  const requests = installApiStub(t, {
    code: 200, success: 1, status: 1,
    data: { id: 19, name: 'Cue Club', timezone: 'Asia/Muscat' },
  });
  const profile = await organizerService.saveProfile({
    countryId: '5', name: 'Cue Club', email: 'club@example.test', phone: '+20100000000', establishedAt: '1990', timezone: 'Asia/Muscat',
  }, { token: 'organizer-token', generation: 0 });

  const { url, options } = requests[0];
  assert.equal(url.pathname, '/api/organizer-profile');
  assert.equal(options.method, 'POST');
  assert.equal(options.body.get('_method'), 'PUT');
  assert.equal(options.body.get('timezone'), 'Asia/Muscat');
  assert.equal(options.body.get('country_id'), '5');
  assert.equal(options.body.get('name'), 'Cue Club');
  assert.equal(profile.timezone, 'Asia/Muscat');
});

test('organizer profile save accepts HTTP 200 and 201 success responses', async (t) => {
  const payload = { code: 200, success: 1, status: 1, data: { id: 19, timezone: 'Africa/Cairo' } };
  const requests = installApiStub(t, [payload, payload], { status: [200, 201] });
  const changes = { countryId: '5', name: 'Cue Club', email: 'club@example.test', phone: '+20100000000', establishedAt: '1990' };

  const first = await organizerService.saveProfile(changes, { token: 'organizer-token', generation: 0 });
  const second = await organizerService.saveProfile(changes, { token: 'organizer-token', generation: 0 });

  assert.equal(first.timezone, 'Africa/Cairo');
  assert.equal(second.timezone, 'Africa/Cairo');
  assert.deepEqual(requests.map(({ options }) => options.method), ['POST', 'POST']);
});

test('an omitted timezone stays out of the profile update and a null timezone clears it explicitly', async (t) => {
  const requests = installApiStub(t, [
    { code: 200, success: 1, status: 1, data: { id: 19, timezone: 'Asia/Riyadh' } },
    { code: 200, success: 1, status: 1, data: { id: 19, timezone: null } },
  ]);
  const changes = { countryId: '5', name: 'Cue Club', email: 'club@example.test', phone: '+20100000000', establishedAt: '1990' };

  await organizerService.saveProfile(changes, { token: 'organizer-token', generation: 0 });
  await organizerService.saveProfile({ ...changes, timezone: null }, { token: 'organizer-token', generation: 0 });

  assert.equal(requests[0].options.body.has('timezone'), false);
  assert.equal(requests[1].options.body.has('timezone'), true);
  assert.equal(requests[1].options.body.get('timezone'), '');
});

test('organizer profile save preserves Laravel timezone validation errors', async (t) => {
  const requests = installApiStub(t, {
    message: 'The given data was invalid.', errors: { timezone: ['The selected timezone is invalid.'] },
  }, { status: 422, success: false });

  await assert.rejects(organizerService.saveProfile({
    countryId: '5', name: 'Cue Club', email: 'club@example.test', phone: '+20100000000', establishedAt: '1990', timezone: 'Mars/Olympus',
  }, { token: 'organizer-token', generation: 0 }), (error) => {
    assert.equal(error.status, 422);
    assert.deepEqual(error.payload.errors.timezone, ['The selected timezone is invalid.']);
    return true;
  });
  assert.equal(requests.length, 1);
});
