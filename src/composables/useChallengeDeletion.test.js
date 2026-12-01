import assert from 'node:assert/strict';
import test from 'node:test';
import { createChallengeDeletionController } from './useChallengeDeletion.js';

function harness({ dispatch = async () => null, status = {}, onUnavailable = () => {}, realtime = {} } = {}) {
  const calls = [];
  const navigation = [];
  const router = {
    currentRoute: { value: { query: { filter: 'mine' } } },
    push: async (location) => { navigation.push(location); },
  };
  const translate = (key) => ({
    'challenges.deleteFailure': 'delete failed',
    'challenges.deletePermissionDenied': 'permission denied',
  })[key] || key;
  const controller = createChallengeDeletionController({
    challengeId: 42,
    canDelete: true,
    dispatch: async (...args) => { calls.push(args); return dispatch(...args); },
    router,
    t: translate,
    onUnavailable,
    realtime,
  });
  return { controller, calls, navigation };
}

test('confirmation can be dismissed without calling the delete action', async () => {
  const { controller, calls } = harness();
  controller.open();
  assert.equal(controller.dialogOpen.value, true);
  controller.close();
  assert.equal(controller.dialogOpen.value, false);
  assert.deepEqual(calls, []);
});

test('confirm submits once, clears realtime cache, and navigates only after API success', async () => {
  let resolveDelete;
  const deletePromise = new Promise((resolve) => { resolveDelete = resolve; });
  const cleared = [];
  const { controller, calls, navigation } = harness({
    dispatch: () => deletePromise,
    realtime: { markChallengeDeleted: (id) => cleared.push(id) },
  });
  controller.open();
  const first = controller.confirm();
  const duplicate = controller.confirm();

  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0], ['challenges/deleteChallenge', '42']);
  assert.deepEqual(navigation, []);
  resolveDelete(null);
  assert.equal(await first, true);
  assert.equal(await duplicate, false);
  assert.deepEqual(cleared, ['42']);
  assert.deepEqual(navigation, [{ path: '/challenges', query: { filter: 'mine', challengeDeleted: '1' } }]);
  assert.equal(controller.dialogOpen.value, false);
});

test('403 reports the creator-only denial and leaves retry/dismiss available', async () => {
  const forbidden = Object.assign(new Error('Forbidden'), { status: 403 });
  const { controller, navigation } = harness({ dispatch: async () => { throw forbidden; } });
  controller.open();
  assert.equal(await controller.confirm(), false);
  assert.equal(controller.error.value, 'permission denied');
  assert.equal(controller.dialogOpen.value, true);
  assert.deepEqual(navigation, []);
});

test('401 preserves the API authentication message and does not navigate', async () => {
  const unauthenticated = Object.assign(new Error('Sign in is required.'), { status: 401 });
  const { controller, navigation } = harness({ dispatch: async () => { throw unauthenticated; } });
  controller.open();
  assert.equal(await controller.confirm(), false);
  assert.equal(controller.error.value, 'Sign in is required.');
  assert.deepEqual(navigation, []);
});

test('404 marks the Challenge unavailable and does not report success', async () => {
  const missing = Object.assign(new Error('Not found'), { status: 404 });
  const unavailable = [];
  const { controller, calls, navigation } = harness({
    dispatch: async () => { throw missing; },
    onUnavailable: (id) => unavailable.push(id),
  });
  controller.open();
  assert.equal(await controller.confirm(), false);
  assert.equal(controller.unavailable.value, true);
  assert.equal(controller.dialogOpen.value, false);
  assert.deepEqual(unavailable, ['42']);
  assert.deepEqual(calls.map(([action]) => action), ['challenges/deleteChallenge', 'challenges/markUnavailable']);
  assert.deepEqual(navigation, []);
});

test('network failure keeps the confirmation open for a safe retry without a success route', async () => {
  const networkError = new TypeError('Failed to fetch');
  const { controller, navigation } = harness({ dispatch: async () => { throw networkError; } });
  controller.open();
  assert.equal(await controller.confirm(), false);
  assert.equal(controller.error.value, 'delete failed');
  assert.equal(controller.dialogOpen.value, true);
  assert.deepEqual(navigation, []);
});

test('deletion events are checked against the displayed Challenge ID', async () => {
  const unavailable = [];
  const { controller, calls } = harness({ onUnavailable: (id) => unavailable.push(id) });
  assert.equal(await controller.receiveDeletedEvent({ challengeId: '43' }), false);
  assert.deepEqual(calls, []);
  assert.equal(await controller.receiveDeletedEvent({ challengeId: '42', deleted: true }), true);
  assert.deepEqual(unavailable, ['42']);
  assert.equal(controller.unavailable.value, true);
});
