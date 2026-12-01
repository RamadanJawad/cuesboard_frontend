import assert from 'node:assert/strict';
import test from 'node:test';
import { organizerPackagesService } from './organizerPackages.service.js';

const samplePackage = {
  id: 7,
  group_key: 'club_venue',
  group_label: 'For Clubs and Venues',
  name: 'Club Plan',
  description: null,
  price: '19.99',
  currency: 'USD',
  duration_unit: 'months',
  duration_value: 1,
  is_trial: false,
  number_of_competitions: null,
  max_players_per_competition: 16,
  sort_order: 1,
};

test('lists public packages with the documented group filter and no bearer token', async () => {
  const originalFetch = globalThis.fetch;
  const originalWindow = globalThis.window;
  let requestedUrl;
  let requestOptions;
  globalThis.window = {
    sessionStorage: { getItem: () => null },
    localStorage: { getItem: () => 'saved-user-token' },
  };
  globalThis.fetch = async (url, options) => {
    requestedUrl = new URL(url);
    requestOptions = options;
    return { ok: true, json: async () => ({ success: 1, status: 1, data: [samplePackage] }) };
  };

  try {
    const packages = await organizerPackagesService.list({ group: 'club_venue' });
    assert.deepEqual(packages, [samplePackage]);
    assert.equal(requestedUrl.pathname, '/api/organizer-packages');
    assert.equal(requestedUrl.searchParams.get('group'), 'club_venue');
    assert.equal(requestOptions.headers.Authorization, undefined);
    assert.equal(requestOptions.headers.Accept, 'application/json');
  } finally {
    globalThis.fetch = originalFetch;
    if (originalWindow === undefined) delete globalThis.window;
    else globalThis.window = originalWindow;
  }
});

test('preserves the API error response for failed public catalog requests', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: false,
    status: 422,
    json: async () => ({ code: 422, status: 0, errors: [{ field: 'group', msg: 'The selected group is invalid.' }], message: 'The selected group is invalid.', data: null }),
  });

  try {
    await assert.rejects(organizerPackagesService.list({ group: 'unknown' }), (error) => {
      assert.equal(error.status, 422);
      assert.equal(error.payload.errors[0].field, 'group');
      return true;
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('rejects success envelopes without a package array', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ success: 1, data: null }) });

  try {
    await assert.rejects(organizerPackagesService.list(), /response was invalid/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test('uses authenticated endpoints and submits only the documented package ID', async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  const session = { token: 'test-token', generation: 0, isImpersonation: false };
  globalThis.fetch = async (url, options) => {
    calls.push({ path: new URL(url).pathname, options });
    return { ok: true, json: async () => ({ status: 1, data: options.method === 'POST' ? { id: 12, requested_package_id: 5, status: 'pending' } : [] }) };
  };
  try {
    await organizerPackagesService.requestPackage(5, session);
    await organizerPackagesService.getMyPackageRequests(session);
    await organizerPackagesService.getMySubscriptions(session);
    assert.deepEqual(calls.map((call) => call.path), ['/api/package-requests', '/api/me/package-requests', '/api/me/subscriptions']);
    assert.deepEqual(JSON.parse(calls[0].options.body), { requested_package_id: 5 });
    assert.ok(calls.every((call) => call.options.headers.Authorization === 'Bearer test-token'));
  } finally { globalThis.fetch = originalFetch; }
});
