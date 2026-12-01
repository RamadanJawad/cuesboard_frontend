import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from 'vuex';
import { createAuthModule } from './auth.js';

function createHarness(service) {
  const sessions = {
    token: '',
    generation: 0,
    snapshot() { return { token: this.token, generation: this.generation }; },
    current(snapshot) { return snapshot.token === this.token && snapshot.generation === this.generation; },
    save(response) {
      this.token = response?.data?.token || response?.token || '';
      this.generation += 1;
      return this.snapshot();
    },
    clear(snapshot) {
      if (!this.current(snapshot)) return false;
      this.token = '';
      this.generation += 1;
      return true;
    },
  };
  const store = createStore({ modules: { auth: createAuthModule({ service, sessions }) } });
  return { store, sessions };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

const profileResponse = {
  success: 1,
  data: { id: 7, name: 'Player Name', email: 'player@example.com', type: 'user' },
};

test('no token remains unauthenticated without requesting the profile', async () => {
  let profileCalls = 0;
  const { store } = createHarness({ getProfile: async () => { profileCalls += 1; } });
  assert.equal(await store.dispatch('auth/initialize'), false);
  assert.equal(store.getters['auth/status'], 'unauthenticated');
  assert.equal(profileCalls, 0);
});

test('login token is only authenticated after profile API supplies the user', async () => {
  let requestedSession;
  const { store } = createHarness({
    getProfile: async (session) => { requestedSession = session; return profileResponse; },
  });
  const authenticated = await store.dispatch('auth/establishSession', {
    data: { token: 'login-token', user: { id: 999, name: 'Untrusted login user' } },
  });
  assert.equal(authenticated, true);
  assert.equal(requestedSession.token, 'login-token');
  assert.deepEqual(store.getters['auth/currentUser'], profileResponse.data);
  assert.equal(store.getters['auth/status'], 'authenticated');
});

test('401 clears the invalid session', async () => {
  const { store, sessions } = createHarness({
    getProfile: async () => { throw Object.assign(new Error('Unauthenticated'), { status: 401 }); },
  });
  sessions.save({ data: { token: 'expired-token' } });
  await store.dispatch('auth/initialize');
  assert.equal(sessions.token, '');
  assert.equal(store.getters['auth/status'], 'unauthenticated');
});

test('403 and temporary failures remain unverified without deleting the token', async (t) => {
  for (const error of [
    Object.assign(new Error('Forbidden'), { status: 403 }),
    new TypeError('Network unavailable'),
    Object.assign(new Error('Server error'), { status: 503 }),
  ]) {
    await t.test(error.message, async () => {
      const { store, sessions } = createHarness({ getProfile: async () => { throw error; } });
      sessions.save({ data: { token: 'retained-token' } });
      await store.dispatch('auth/initialize');
      assert.equal(sessions.token, 'retained-token');
      assert.equal(store.getters['auth/status'], 'unavailable');
      assert.equal(store.getters['auth/currentUser'], null);
    });
  }
});

test('overlapping profile checks for one session are deduplicated', async () => {
  const request = deferred();
  let profileCalls = 0;
  const { store, sessions } = createHarness({
    getProfile: () => { profileCalls += 1; return request.promise; },
  });
  sessions.save({ data: { token: 'same-token' } });
  const first = store.dispatch('auth/validateSession');
  const second = store.dispatch('auth/validateSession');
  request.resolve(profileResponse);
  assert.deepEqual(await Promise.all([first, second]), [true, true]);
  assert.equal(profileCalls, 1);
});

test('a profile response arriving after logout cannot restore authentication', async () => {
  const profile = deferred();
  const { store, sessions } = createHarness({ getProfile: () => profile.promise, logout: async () => {} });
  sessions.save({ data: { token: 'logout-race-token' } });
  const validation = store.dispatch('auth/initialize');
  const logout = store.dispatch('auth/logout');
  assert.equal(store.getters['auth/status'], 'unauthenticated');
  profile.resolve(profileResponse);
  await Promise.all([validation, logout]);
  assert.equal(store.getters['auth/status'], 'unauthenticated');
  assert.equal(store.getters['auth/currentUser'], null);
});

test('logout clears local authentication before waiting for the server', async () => {
  const serverLogout = deferred();
  const { store, sessions } = createHarness({ getProfile: async () => profileResponse, logout: () => serverLogout.promise });
  sessions.save({ data: { token: 'logout-token' } });
  await store.dispatch('auth/establishSession', { data: { token: 'logout-token' } });
  const logout = store.dispatch('auth/logout');
  assert.equal(sessions.token, '');
  assert.equal(store.getters['auth/status'], 'unauthenticated');
  serverLogout.resolve();
  await logout;
});

test('an older 401 cannot clear or overwrite a newer login', async () => {
  const oldRequest = deferred();
  let calls = 0;
  const { store, sessions } = createHarness({
    getProfile: () => (++calls === 1 ? oldRequest.promise : Promise.resolve(profileResponse)),
  });
  sessions.save({ data: { token: 'old-token' } });
  const oldValidation = store.dispatch('auth/initialize');
  const newLogin = store.dispatch('auth/establishSession', { data: { token: 'new-token' } });
  assert.equal(await newLogin, true);
  oldRequest.reject(Object.assign(new Error('Unauthenticated'), { status: 401 }));
  await oldValidation;
  assert.equal(sessions.token, 'new-token');
  assert.equal(store.getters['auth/status'], 'authenticated');
  assert.equal(store.getters['auth/currentUser'].email, 'player@example.com');
});

test('incomplete profile payload is never accepted as an authenticated user', async () => {
  const { store } = createHarness({ getProfile: async () => ({ success: 1, data: { message: 'ok' } }) });
  await store.dispatch('auth/establishSession', { data: { token: 'token' } });
  assert.equal(store.getters['auth/status'], 'unavailable');
  assert.equal(store.getters['auth/currentUser'], null);
});


test('refreshProfile updates organizer completion without replacing the session', async () => {
  let complete = false;
  const { store, sessions } = createHarness({ getProfile: async () => ({ data: { ...profileResponse.data, is_organizer: true, organizer_profile_complete: complete } }) });
  sessions.save({ data: { token: 'same-token' } });
  await store.dispatch('auth/initialize');
  complete = true;
  await store.dispatch('auth/refreshProfile');
  assert.equal(store.getters['auth/currentUser'].organizer_profile_complete, true);
  assert.equal(sessions.token, 'same-token');
});
