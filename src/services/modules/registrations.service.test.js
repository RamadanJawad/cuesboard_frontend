import test from 'node:test';
import assert from 'node:assert/strict';
import { registrationsService } from './registrations.service.js';

const session = { token: 'registration-test-token' };
const registration = { id: 31, competition_id: 8, status: 'pending', notes: 'Seat near the front', payment_link: null };
const page = { total: 1, count: 1, per_page: 12, current_page: 1, total_pages: 1, last_page: 1, data: [registration] };

function stubFetch(t, responder) {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url: new URL(String(url)), options });
    return responder(calls.at(-1));
  };
  t.after(() => { globalThis.fetch = original; });
  return calls;
}

function jsonResponse(data, status = 200) {
  return { ok: true, status, json: async () => ({ success: 1, data }) };
}

test('player join sends optional notes only to the competition registration endpoint', async (t) => {
  const calls = stubFetch(t, () => jsonResponse(registration));
  const result = await registrationsService.joinCompetition(8, '  Seat near the front  ', session);
  assert.equal(result.id, registration.id);
  assert.equal(calls[0].url.pathname, '/api/competitions/8/registrations');
  assert.deepEqual(JSON.parse(calls[0].options.body), { notes: 'Seat near the front' });
  assert.equal(calls[0].options.headers.Authorization, 'Bearer registration-test-token');
});

test('paid registration sends the selected payment method with notes', async (t) => {
  const calls = stubFetch(t, () => jsonResponse({ ...registration, payment_method: 'bank_transfer' }));
  await registrationsService.joinCompetition(8, 'Seat near the front', session, {}, 'bank_transfer');
  assert.equal(calls[0].url.pathname, '/api/competitions/8/registrations');
  assert.deepEqual(JSON.parse(calls[0].options.body), { notes: 'Seat near the front', payment_method: 'bank_transfer' });
});

test('payment method changes use PATCH and the documented request field', async (t) => {
  const calls = stubFetch(t, () => jsonResponse({ ...registration, status: 'pending', payment_method: 'cash' }));
  const result = await registrationsService.changePaymentMethod(31, 'cash', session);
  assert.equal(calls[0].url.pathname, '/api/registrations/31/payment-method');
  assert.equal(calls[0].options.method, 'PATCH');
  assert.deepEqual(JSON.parse(calls[0].options.body), { payment_method: 'cash' });
  assert.equal(result.payment_method, 'cash');
});

test('registration details retrieve enabled methods from the existing competition detail response', async (t) => {
  const calls = stubFetch(t, () => jsonResponse({ id: 8, type: 'league', entry_fee: '20.00', accepted_payment_methods: ['cash', 'bank_transfer'] }));
  const methods = await registrationsService.getCompetitionPaymentMethods(8, 'league', session);
  assert.equal(calls[0].url.pathname, '/api/competitions/8');
  assert.deepEqual(methods, ['cash', 'bank_transfer']);
});

test('method-specific instructions use the organizer instructions endpoint', async (t) => {
  const payload = { bank_name: 'Cue Bank', account_holder: 'Cue Club', iban: 'GB00TEST' };
  const calls = stubFetch(t, () => jsonResponse({ ...registration, status: 'payment_link_sent', payment_method: 'bank_transfer', payment_instructions: payload }));
  const result = await registrationsService.issuePaymentInstructions(31, payload, session);
  assert.equal(calls[0].url.pathname, '/api/organizer/registrations/31/payment-instructions');
  assert.equal(calls[0].options.method, 'PUT');
  assert.deepEqual(JSON.parse(calls[0].options.body), payload);
  assert.equal(result.payment_instructions.iban, 'GB00TEST');
});

test('cash receipt confirmation records receipt without using approval endpoint', async (t) => {
  const calls = stubFetch(t, () => jsonResponse({ ...registration, status: 'payment_link_sent', cash_received_at: '2026-11-13T18:00:00Z' }));
  const result = await registrationsService.recordCashReceipt(31, session);
  assert.equal(calls[0].url.pathname, '/api/organizer/registrations/31/cash-receipt');
  assert.equal(calls[0].options.method, 'POST');
  assert.deepEqual(JSON.parse(calls[0].options.body), {});
  assert.equal(result.status, 'payment_link_sent');
});

test('player registration history keeps server pagination and status filters', async (t) => {
  const calls = stubFetch(t, () => jsonResponse(page));
  const result = await registrationsService.getMyRegistrations({ status: 'payment_link_sent', page: 2, per_page: 12 }, session);
  assert.equal(calls[0].url.pathname, '/api/me/competition-registrations');
  assert.equal(calls[0].url.searchParams.get('status'), 'payment_link_sent');
  assert.equal(calls[0].url.searchParams.get('page'), '2');
  assert.equal(result.pagination.currentPage, 1);
  assert.equal(result.items[0].id, registration.id);
});

function approvedPage(rows) {
  return { total: rows.length, count: rows.length, per_page: 12, current_page: 1, total_pages: rows.length ? 1 : 0, last_page: 1, data: rows };
}

function competitionRow(overrides = {}) {
  return {
    id: 42,
    type: 'tournament',
    name: 'CueBoard Open',
    cover: '/uploads/competitions/cuearena-open.jpg',
    game_type: 'Pool',
    discipline: '9-Ball',
    format: 'single_elimination',
    location: { city: 'Cairo', country: { id: 1, name: 'Egypt' } },
    start_date: '2026-11-10',
    end_date: '2026-11-12',
    process_status: 'in_progress',
    participation_status: 'approved',
    registration: { id: 88, status: 'approved', approved_at: '2026-10-14T12:10:00.000000Z' },
    entry_fee: '25.00',
    currency: 'EGP',
    matches: { total: 3, completed: 1, upcoming_scheduled: 1, wins: 1, losses: 0 },
    ...overrides,
  };
}

test('upcoming may be empty while all returns approved participation history', async (t) => {
  const rows = [
    competitionRow(),
    competitionRow({ id: 43, type: 'league', name: 'Autumn League', process_status: 'completed', registration: { id: 89, status: 'approved', approved_at: '2026-10-15T09:00:00.000000Z' } }),
  ];
  const calls = stubFetch(t, ({ url }) => jsonResponse(approvedPage(url.searchParams.get('filter') === 'upcoming' ? [] : rows)));
  const upcoming = await registrationsService.getMyApprovedCompetitions({ filter: 'upcoming', page: 1, per_page: 12 }, session);
  const all = await registrationsService.getMyApprovedCompetitions({ filter: 'all', sort: 'date_desc', page: 1, per_page: 12 }, session);

  assert.equal(calls[0].url.pathname, '/api/me/competitions');
  assert.equal(calls[0].url.searchParams.get('filter'), 'upcoming');
  assert.equal(calls[1].url.pathname, '/api/me/competitions');
  assert.equal(calls[1].url.searchParams.get('filter'), 'all');
  assert.equal(calls[1].url.searchParams.get('sort'), 'date_desc');
  assert.equal(upcoming.pagination.total, 0);
  assert.deepEqual(upcoming.items, []);
  assert.deepEqual(all.items.map(({ id, processStatus }) => ({ id, processStatus })), [
    { id: 42, processStatus: 'in_progress' },
    { id: 43, processStatus: 'completed' },
  ]);
});

test('direct in-progress tournament response rows map registration details without a nested competition', async (t) => {
  const competition = competitionRow();
  const calls = stubFetch(t, () => jsonResponse(approvedPage([competition])));
  const result = await registrationsService.getMyApprovedCompetitions({ filter: 'all', sort: 'date_desc', page: 1, per_page: 12 }, session);

  assert.equal(calls[0].url.pathname, '/api/me/competitions');
  assert.equal(calls[0].url.searchParams.get('filter'), 'all');
  assert.equal(calls[0].url.searchParams.get('sort'), 'date_desc');
  assert.equal(calls[0].url.searchParams.get('page'), '1');
  assert.equal(calls[0].url.searchParams.get('per_page'), '12');
  assert.equal(calls[0].options.headers.Authorization, 'Bearer registration-test-token');
  assert.deepEqual(result.items[0], {
    id: 42,
    registrationId: 88,
    approvedAt: '2026-10-14T12:10:00.000000Z',
    name: 'CueBoard Open',
    type: 'tournament',
    date: '2026-11-10',
    location: 'Cairo',
    image: 'http://localhost:7000/uploads/competitions/cuearena-open.jpg',
    status: 'approved',
    entryFee: '25.00',
    prizePool: undefined,
    currency: 'EGP',
    gameType: 'Pool',
    discipline: '9-Ball',
    format: 'single_elimination',
    processStatus: 'in_progress',
    matches: { total: 3, completed: 1, upcoming_scheduled: 1, wins: 1, losses: 0 },
  });
  assert.equal(result.pagination.total, 1);
  assert.equal('competition' in result.items[0], false);
});

test('completed league participation keeps its actual lifecycle status', async (t) => {
  const league = competitionRow({ id: 43, type: 'league', name: 'Autumn League', process_status: 'completed' });
  stubFetch(t, () => jsonResponse(approvedPage([league])));
  const result = await registrationsService.getMyApprovedCompetitions({ filter: 'all' }, session);
  assert.equal(result.items[0].type, 'league');
  assert.equal(result.items[0].processStatus, 'completed');
  assert.equal(result.items[0].registrationId, 88);
});

test('a genuinely empty approved history stays empty', async (t) => {
  const calls = stubFetch(t, () => jsonResponse(approvedPage([])));
  const result = await registrationsService.getMyApprovedCompetitions({ filter: 'all' }, session);
  assert.equal(calls[0].url.searchParams.get('filter'), 'all');
  assert.deepEqual(result.items, []);
  assert.equal(result.pagination.total, 0);
});

test('approved competition HTTP errors reject instead of becoming an empty result', async (t) => {
  const calls = stubFetch(t, () => ({ ok: false, status: 403, json: async () => ({ message: 'Player access denied.' }) }));
  await assert.rejects(
    registrationsService.getMyApprovedCompetitions({ filter: 'all' }, session),
    (error) => error.status === 403 && error.message === 'Player access denied.',
  );
  assert.equal(calls[0].url.searchParams.get('filter'), 'all');
});

test('My Join Requests and approved participations use separate API resources', async (t) => {
  const pending = { ...registration, status: 'pending' };
  const approved = competitionRow();
  const calls = stubFetch(t, ({ url }) => url.pathname === '/api/me/competition-registrations'
    ? jsonResponse(approvedPage([pending]))
    : jsonResponse(approvedPage([approved])));

  const requests = await registrationsService.getMyRegistrations({ page: 1, per_page: 12 }, session);
  const participations = await registrationsService.getMyApprovedCompetitions({ filter: 'all', page: 1, per_page: 12 }, session);

  assert.deepEqual(calls.map(({ url }) => url.pathname), [
    '/api/me/competition-registrations',
    '/api/me/competitions',
  ]);
  assert.equal(requests.items[0].status, 'pending');
  assert.equal(participations.items[0].registrationId, approved.registration.id);
});

test('organizer global filters and sort use the documented list endpoint', async (t) => {
  const calls = stubFetch(t, () => jsonResponse(page));
  await registrationsService.getOrganizerRegistrations({ status: 'pending', type: 'league', competition_id: 8, search: 'Amina', page: 3, per_page: 50, sort: 'created_at' }, session);
  assert.equal(calls[0].url.pathname, '/api/organizer/registrations');
  for (const [key, value] of Object.entries({ status: 'pending', type: 'league', competition_id: '8', search: 'Amina', page: '3', per_page: '50', sort: 'created_at' })) {
    assert.equal(calls[0].url.searchParams.get(key), value);
  }
});

test('organizer competition list uses server-side filters and pagination', async (t) => {
  const calls = stubFetch(t, () => jsonResponse(page));
  await registrationsService.getCompetitionRegistrations(8, { status: 'payment_under_review', search: 'Amina', page: 2, per_page: 25, sort: 'created_at' }, session);
  assert.equal(calls[0].url.pathname, '/api/organizer/competitions/8/registrations');
  for (const [key, value] of Object.entries({ status: 'payment_under_review', search: 'Amina', page: '2', per_page: '25', sort: 'created_at' })) {
    assert.equal(calls[0].url.searchParams.get(key), value);
  }
});

test('payment proof uses the documented multipart field', async (t) => {
  const calls = stubFetch(t, () => jsonResponse({ ...registration, status: 'payment_under_review' }));
  const file = new File(['proof'], 'receipt.png', { type: 'image/png' });
  await registrationsService.uploadPaymentProof(31, file, session);
  assert.equal(calls[0].url.pathname, '/api/registrations/31/payment-proof');
  assert.equal(calls[0].options.body.get('payment_proof').name, 'receipt.png');
  assert.equal(calls[0].options.headers.Authorization, 'Bearer registration-test-token');
});

test('issuing a payment link uses HTTPS link body and the documented organizer route', async (t) => {
  const calls = stubFetch(t, () => jsonResponse({ ...registration, status: 'payment_link_sent', payment_link: 'https://pay.example.test/31' }));
  const result = await registrationsService.issuePaymentLink(31, 'https://pay.example.test/31', session);
  assert.equal(calls[0].url.pathname, '/api/organizer/registrations/31/payment-link');
  assert.deepEqual(JSON.parse(calls[0].options.body), { payment_link: 'https://pay.example.test/31' });
  assert.equal(result.status, 'payment_link_sent');
});

test('organizer registration actions use the documented transition routes and bodies', async (t) => {
  const calls = stubFetch(t, ({ url }) => {
    const status = url.pathname.endsWith('/reject-payment') ? 'payment_rejected'
      : url.pathname.endsWith('/reject') ? 'rejected' : 'approved';
    return jsonResponse({ ...registration, status });
  });
  await registrationsService.approveRegistration(31, session);
  await registrationsService.rejectRegistration(31, 'Capacity reached', session);
  await registrationsService.rejectPaymentProof(31, 'Receipt is unreadable', session);
  assert.deepEqual(calls.map(({ url }) => url.pathname), [
    '/api/organizer/registrations/31/approve',
    '/api/organizer/registrations/31/reject',
    '/api/organizer/registrations/31/reject-payment',
  ]);
  assert.deepEqual(JSON.parse(calls[0].options.body), {});
  assert.deepEqual(JSON.parse(calls[1].options.body), { reason: 'Capacity reached' });
  assert.deepEqual(JSON.parse(calls[2].options.body), { reason: 'Receipt is unreadable' });
});

test('private proof is fetched on demand with bearer authentication', async (t) => {
  let requested;
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    requested = { url: new URL(String(url)), options };
    return { ok: true, headers: { get: () => 'image/png' }, blob: async () => new Blob(['private image'], { type: 'image/png' }) };
  };
  t.after(() => { globalThis.fetch = original; });
  const proof = await registrationsService.getPaymentProof(31, session);
  assert.equal(requested.url.pathname, '/api/registrations/31/payment-proof');
  assert.equal(requested.options.headers.Authorization, 'Bearer registration-test-token');
  assert.equal(proof.type, 'image/png');
});

test('historical proof attempts use the authenticated attempt route', async (t) => {
  let requested;
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    requested = { url: new URL(String(url)), options };
    return { ok: true, headers: { get: () => 'image/webp' }, blob: async () => new Blob(['private attempt'], { type: 'image/webp' }) };
  };
  t.after(() => { globalThis.fetch = original; });
  const proof = await registrationsService.getPaymentProofAttempt(31, 906, session);
  assert.equal(requested.url.pathname, '/api/registrations/31/payment-proof-attempts/906');
  assert.equal(requested.options.headers.Authorization, 'Bearer registration-test-token');
  assert.equal(proof.type, 'image/webp');
});
