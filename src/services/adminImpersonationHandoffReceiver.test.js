import test from 'node:test';
import assert from 'node:assert/strict';

function createStorage() {
  const values = new Map();
  return {
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };
}

test('handoff receiver validates its sender, classifies failures, and ignores duplicate tokens', async (t) => {
  const previousWindow = globalThis.window;
  const listeners = new Map();
  const emittedEvents = [];
  const adminWindow = {};
  const sessionStorage = createStorage();
  globalThis.window = {
    location: { pathname: '/admin-handoff' },
    opener: adminWindow,
    sessionStorage,
    addEventListener(type, listener) { listeners.set(type, listener); },
    dispatchEvent(event) { emittedEvents.push(event.type); },
  };
  t.after(() => {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  });

  const receiver = await import('./adminImpersonationHandoffReceiver.js');
  const client = await import('./api/client.js');
  const handle = listeners.get('message');
  assert.equal(typeof handle, 'function');

  const send = (data, { source = adminWindow, origin = 'http://localhost:7000' } = {}) => {
    handle({ data, source, origin });
  };
  const errorMessage = (status) => ({ type: 'cuearena-admin-impersonation-error', status });

  send(errorMessage(410), { origin: 'http://attacker.example' });
  assert.equal(receiver.consumeAdminImpersonationHandoffError(), 'invalidOrigin');
  send(errorMessage(410), { source: {} });
  assert.equal(receiver.consumeAdminImpersonationHandoffError(), 'invalidOrigin');

  for (const [status, expected] of [[410, 'consumed'], [403, 'blocked'], [401, 'expired']]) {
    send(errorMessage(status));
    assert.equal(receiver.consumeAdminImpersonationHandoffError(), expected);
  }

  const first = {
    type: 'cuearena-admin-impersonation-token',
    token: 'temporary-token-one',
    organizerName: 'CueBoard Club',
    organizerId: 1,
    userId: 42,
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
  };
  send(first);
  assert.equal(client.getAdminImpersonationContext().token, 'temporary-token-one');
  assert.equal(client.getAdminImpersonationContext().organizerId, 1);
  assert.equal(client.getAdminImpersonationContext().userId, 42);

  send({ ...first, token: 'duplicate-token' });
  assert.equal(client.getAdminImpersonationContext().token, 'temporary-token-one');
  assert.ok(emittedEvents.includes(receiver.ADMIN_IMPERSONATION_HANDOFF_EVENT));
  client.clearAdminImpersonationSession();
});
