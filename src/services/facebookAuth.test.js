import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createStore } from 'vuex';
import { createAuthModule } from '../store/modules/auth.js';
import { AUTH_TOKEN_STORAGE_KEY } from './api/client.js';

function storage() { const data = new Map(); return { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: k => data.delete(k) }; }
function browser(hash) { return { localStorage: storage(), sessionStorage: storage(), dispatchEvent() {}, location: { pathname: '/auth/facebook/callback', search: '', hash, assign(url) { this.target = url; } }, history: { replaceState(_s, _t, url) { assert.equal(url, '/auth/facebook/callback'); window.location.hash = ''; } } }; }
const user = { id: 1, name: 'User', email: 'user@example.com' };
const ok = data => ({ ok: true, json: async () => ({ success: 1, data }) });

test('both buttons navigate to the backend', async () => {
  const { startFacebookLogin } = await import('./facebookAuth.js');
  globalThis.window = browser(''); startFacebookLogin();
  assert.equal(window.location.target, 'http://localhost:7000/auth/facebook/redirect');
  for (const view of ['LoginView.vue', 'SignupView.vue']) assert.match(await readFile(new URL(`../views/${view}`, import.meta.url), 'utf8'), /@click="startFacebookLogin"/);
  delete globalThis.window;
});

test('existing user exchanges once after clearing the fragment and establishes a Sanctum session', async t => {
  const fb = await import('./facebookAuth.js?existing'); globalThis.window = browser('#code=one-time');
  t.after(() => { delete globalThis.window; delete globalThis.fetch; });
  let requests = 0;
  globalThis.fetch = async (url, options) => { requests++; if (url.pathname.endsWith('/exchange')) { assert.equal(window.location.hash, ''); assert.deepEqual(JSON.parse(options.body), { code: 'one-time' }); assert.equal(options.headers.Authorization, undefined); return ok({ token: 'sanctum', user }); } assert.equal(options.headers.Authorization, 'Bearer sanctum'); return ok(user); };
  fb.captureFacebookCallback(); const store = createStore({ modules: { auth: createAuthModule() } });
  assert.deepEqual(await Promise.all([fb.processFacebookCallback(store), fb.processFacebookCallback(store)]), [{ success: true }, { success: true }]);
  assert.equal(requests, 2); assert.equal(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY), 'sanctum');
});

test('new user sends email and verifies before authenticating; duplicate requests are ignored', async t => {
  const fb = await import('./facebookAuth.js?new'); globalThis.window = browser('#complete=registration');
  t.after(() => { delete globalThis.window; delete globalThis.fetch; });
  let release; let calls = 0;
  globalThis.fetch = async (url, options) => { calls++; if (url.pathname.endsWith('/complete')) { assert.equal(window.location.hash, ''); assert.deepEqual(JSON.parse(options.body), { code: 'registration', email: 'user@example.com' }); await new Promise(r => { release = r; }); return ok({ requires_verification: true }); } if (url.pathname.endsWith('/verify')) { assert.deepEqual(JSON.parse(options.body), { code: 'registration', verification_code: '0123' }); return ok({ token: 'verified', user }); } return ok(user); };
  fb.captureFacebookCallback(); const store = createStore({ modules: { auth: createAuthModule() } }); const { completion } = await fb.processFacebookCallback(store);
  const pending = completion.send('user@example.com'); assert.deepEqual(await completion.send('user@example.com'), { ignored: true }); release(); assert.deepEqual(await pending, { sent: true });
  assert.equal(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY), null); assert.deepEqual(await completion.verify('0123'), { success: true });
  assert.equal(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY), 'verified'); assert.deepEqual(await completion.verify('0123'), { ignored: true }); assert.equal(calls, 3);
});

test('backend errors, cancellation and localized interface are handled safely', async t => {
  const fb = await import('./facebookAuth.js?errors'); globalThis.window = browser('#error=consent_denied'); t.after(() => { delete globalThis.window; });
  fb.captureFacebookCallback(); assert.deepEqual(await fb.processFacebookCallback({}), { error: 'cancelled' });
  assert.equal(fb.facebookErrorKey({ status: 422, payload: { errors: { reason: 'email_conflict' } } }, 'complete'), 'conflict');
  assert.equal(fb.facebookErrorKey({ status: 422, payload: { errors: { reason: 'invalid_code' } } }, 'complete'), 'invalid');
  assert.equal(fb.facebookErrorKey({ status: 422 }, 'verify'), 'verificationInvalid');
  for (const lang of ['en', 'ar']) { const { default: messages } = await import(`../i18n/locales/${lang}.js`); for (const key of ['cancelled', 'conflict', 'invalid', 'verificationInvalid', 'emailIntro']) assert.ok(messages.facebookCallback[key]); }
  const view = await readFile(new URL('../views/FacebookCallbackView.vue', import.meta.url), 'utf8'); assert.match(view, /type="email"/); assert.match(view, /autocomplete="one-time-code"/);
});

test('Facebook-provided email opens verification directly and resends without an email', async t => {
  const fb = await import('./facebookAuth.js?provided-email');
  globalThis.window = browser('#verify=registration&email=untrusted@example.com');
  t.after(() => { delete globalThis.window; delete globalThis.fetch; });
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push(url.pathname);
    if (url.pathname.endsWith('/complete')) {
      assert.deepEqual(JSON.parse(options.body), { code: 'registration' });
      return ok({ requires_verification: true });
    }
    if (url.pathname.endsWith('/verify')) {
      assert.deepEqual(JSON.parse(options.body), { code: 'registration', verification_code: '1234' });
      return ok({ token: 'verified', user });
    }
    return ok(user);
  };
  fb.captureFacebookCallback();
  const store = createStore({ modules: { auth: createAuthModule() } });
  const { completion, stage } = await fb.processFacebookCallback(store);
  assert.equal(stage, 'verify');
  assert.equal(window.location.hash, '');
  assert.equal(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY), null);
  assert.deepEqual(await completion.send(), { sent: true });
  assert.deepEqual(await completion.verify('1234'), { success: true });
  assert.equal(window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY), 'verified');
  assert.deepEqual(requests, ['/api/auth/facebook/complete', '/api/auth/facebook/verify', '/api/profile']);
});

test('missing email requires completion and account conflicts never link automatically', async t => {
  globalThis.window = browser('#complete=registration');
  t.after(() => { delete globalThis.window; delete globalThis.fetch; });
  const missing = await import('./facebookAuth.js?missing-email');
  missing.captureFacebookCallback();
  const result = await missing.processFacebookCallback({});
  assert.equal(result.stage, 'email');
  globalThis.fetch = async () => ({ ok: false, status: 422, json: async () => ({ errors: { reason: 'email_conflict' } }) });
  assert.deepEqual(await result.completion.send('existing@example.com'), { error: 'conflict' });
  window = browser('#link=registration');
  const conflict = await import('./facebookAuth.js?link-conflict');
  conflict.captureFacebookCallback();
  assert.deepEqual(await conflict.processFacebookCallback({}), { error: 'conflict' });
});

test('ambiguous callback outcomes are rejected', async t => {
  globalThis.window = browser('#verify=registration&code=handoff');
  t.after(() => { delete globalThis.window; });
  const fb = await import('./facebookAuth.js?ambiguous');
  fb.captureFacebookCallback();
  assert.deepEqual(await fb.processFacebookCallback({}), { error: 'invalid' });
});
