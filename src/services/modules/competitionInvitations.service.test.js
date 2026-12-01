import test from 'node:test';
import assert from 'node:assert/strict';
import { competitionInvitationsService } from './competitionInvitations.service.js';

test('competition invitation client uses verified paths, pagination, and user_id payload', async () => {
  const previousWindow = globalThis.window;
  const previousFetch = globalThis.fetch;
  const requests = [];
  const invitation = {
    id: 91,
    competition_id: 12,
    user_id: 123,
    player: { name: 'Omar Hassan', image: null, country: null, city: 'Cairo' },
    registration_exists: false,
    can_revoke: true,
    created_at: '2026-10-21T10:00:00.000000Z',
  };
  globalThis.window = {
    localStorage: { getItem: (key) => key === 'cuearena-access-token' ? 'test-token' : null },
    sessionStorage: { getItem: () => null },
  };
  globalThis.fetch = async (url, options) => {
    requests.push({ url: String(url), options });
    let data;
    if (options.method === 'DELETE') data = null;
    else if (options.method === 'POST') data = invitation;
    else if (String(url).includes('/invitable-players')) data = { total: 0, count: 0, per_page: 12, current_page: 1, total_pages: 1, last_page: 1, data: [] };
    else if (String(url).includes('/api/me/competition-invitations')) data = { total: 1, count: 1, per_page: 12, current_page: 1, total_pages: 1, last_page: 1, data: [{ invitation_id: 91, competition: { id: 12, name: 'Cairo Open', type: 'tournament', entry_fee: '25.00', currency: 'GBP' }, viewer_has_invitation: true, registration_eligibility: { can_request: true, unavailable_reason: null } }] };
    else data = { total: 1, count: 1, per_page: 12, current_page: 1, total_pages: 1, last_page: 1, data: [invitation] };
    return { ok: true, json: async () => ({ success: 1, status: 1, data }), headers: { get: () => 'application/json' } };
  };

  try {
    const mine = await competitionInvitationsService.listMy({ page: 1, per_page: 12 });
    const available = await competitionInvitationsService.listOrganizerAvailable(12, { search: 'Omar', page: 2, per_page: 12 });
    const sent = await competitionInvitationsService.sendInvitation(12, 123);
    const invited = await competitionInvitationsService.listOrganizerInvited(12, { search: 'Omar', page: 1, per_page: 12 });
    await competitionInvitationsService.revokeInvitation(12, 91);

    assert.equal(mine.items[0].invitation_id, 91);
    assert.equal(mine.pagination.currentPage, 1);
    assert.equal(available.items.length, 0);
    assert.equal(sent.user_id, 123);
    assert.equal(invited.items[0].can_revoke, true);
    assert.match(requests[0].url, /\/api\/me\/competition-invitations\?page=1&per_page=12$/);
    assert.match(requests[1].url, /\/api\/organizer\/competitions\/12\/invitable-players\?page=2&per_page=12&search=Omar$/);
    assert.deepEqual(JSON.parse(requests[2].options.body), { user_id: 123 });
    assert.match(requests[3].url, /\/api\/organizer\/competitions\/12\/invitations\?page=1&per_page=12&search=Omar$/);
    assert.equal(requests[4].options.method, 'DELETE');
    assert.match(requests[4].url, /\/api\/organizer\/competitions\/12\/invitations\/91$/);
    assert.equal(requests[0].options.headers.Authorization, 'Bearer test-token');
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
    if (previousFetch === undefined) delete globalThis.fetch;
    else globalThis.fetch = previousFetch;
  }
});
