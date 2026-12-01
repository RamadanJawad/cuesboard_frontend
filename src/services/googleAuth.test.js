import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createStore } from 'vuex';
import { createAuthModule } from '../store/modules/auth.js';
import { AUTH_TOKEN_STORAGE_KEY } from './api/client.js';

function storage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k) };
}

test('both existing buttons use the same full-page backend redirect', async () => {
  const { startGoogleLogin } = await import('./googleAuth.js');
  let target;
  globalThis.window = { location: { assign: (url) => { target = url; } } };
  startGoogleLogin();
  assert.equal(target, 'http://localhost:7000/auth/google/redirect');
  for (const view of ['LoginView.vue', 'SignupView.vue']) {
    const source = await readFile(new URL(`../views/${view}`, import.meta.url), 'utf8');
    assert.match(source, /@click="startGoogleLogin"/);
    assert.equal((source.match(/login-social__google/g) || []).length, 1);
  }
  delete globalThis.window;
});

test('callback clears the fragment before exchange and initializes the normal session once', async (t) => {
  const google = await import('./googleAuth.js?success');
  const localStorage = storage();
  globalThis.window = {
    localStorage, sessionStorage: storage(), dispatchEvent() {},
    location: { pathname: '/auth/google/callback', search: '', hash: '#code=one-time%2Bcode' },
    history: { state: { current: true }, replaceState(_state, _title, url) { assert.equal(url, '/auth/google/callback'); window.location.hash = ''; } },
  };
  t.after(() => { delete globalThis.window; delete globalThis.fetch; });
  let requests = 0;
  globalThis.fetch = async (url, options) => {
    requests++;
    if (url.pathname === '/api/auth/google/exchange') {
      assert.equal(window.location.hash, '');
      assert.deepEqual(JSON.parse(options.body), { code: 'one-time+code' });
      assert.equal(options.headers.Authorization, undefined);
      return { ok: true, json: async () => ({ success: 1, data: { token: 'sanctum', user: { id: 1 } } }) };
    }
    assert.equal(url.pathname, '/api/profile');
    assert.equal(options.headers.Authorization, 'Bearer sanctum');
    return { ok: true, json: async () => ({ success: 1, data: { id: 1, name: 'User', email: 'user@example.com' } }) };
  };
  google.captureGoogleCallback();
  assert.equal(window.location.hash, '');
  const store = createStore({ modules: { auth: createAuthModule() } });
  assert.deepEqual(await Promise.all([google.processGoogleCallback(store), google.processGoogleCallback(store)]), [{ success: true }, { success: true }]);
  assert.equal(requests, 2);
  assert.equal(localStorage.getItem(AUTH_TOKEN_STORAGE_KEY), 'sanctum');
  assert.equal(store.getters['auth/currentUser'].id, 1);
});

test('callback errors are safe and missing codes are rejected', async () => {
  const google = await import('./googleAuth.js?errors');
  assert.equal(google.googleErrorKey('email_already_exists'), 'conflict');
  assert.equal(google.googleErrorKey('access_denied'), 'cancelled');
  assert.equal(google.googleErrorKey({ status: 410 }), 'invalid');
  assert.equal(google.googleErrorKey('handoff_already_used'), 'invalid');
  assert.equal(google.googleErrorKey('oauth_not_configured'), 'configuration');
  assert.equal(google.googleErrorKey('account_suspended'), 'blocked');
  globalThis.window = { location: { pathname: '/auth/google/callback', search: '', hash: '' }, history: { replaceState() {} } };
  google.captureGoogleCallback();
  assert.deepEqual(await google.processGoogleCallback({ dispatch() { throw new Error('must not exchange'); } }), { error: 'invalid' });
  delete globalThis.window;
});
