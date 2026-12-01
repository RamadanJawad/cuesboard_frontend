import test from 'node:test';
import assert from 'node:assert/strict';
import competitionInvitations from './competitionInvitations.js';

test('invitation lists are isolated by identity, view, and current request', () => {
  const state = competitionInvitations.state();
  const { mutations } = competitionInvitations;

  mutations.START_MY(state, { filters: { page: 1 }, sessionIdentity: 'player-a' });
  const firstMyRequest = state.my.requestId;
  mutations.FINISH_MY(state, { requestId: firstMyRequest, result: { items: [{ invitation_id: 1 }], pagination: { total: 1 } } });
  assert.equal(state.my.items[0].invitation_id, 1);

  mutations.START_MY(state, { filters: { page: 1 }, sessionIdentity: 'player-b' });
  assert.deepEqual(state.my.items, []);

  mutations.START_ORGANIZER(state, { key: '12:available', filters: { search: 'Ali' }, sessionIdentity: 'organizer-a' });
  const availableRequest = state.organizer['12:available'].requestId;
  mutations.START_ORGANIZER(state, { key: '12:available', filters: { search: 'Omar' }, sessionIdentity: 'organizer-a' });
  const latestAvailableRequest = state.organizer['12:available'].requestId;
  mutations.FINISH_ORGANIZER(state, { key: '12:available', requestId: availableRequest, result: { items: [{ user_id: 1 }], pagination: null } });
  mutations.FINISH_ORGANIZER(state, { key: '12:available', requestId: latestAvailableRequest, result: { items: [{ user_id: 2 }], pagination: null } });
  mutations.START_ORGANIZER(state, { key: '12:invited', filters: {}, sessionIdentity: 'organizer-a' });

  assert.deepEqual(state.organizer['12:available'].items, [{ user_id: 2 }]);
  assert.deepEqual(state.organizer['12:invited'].items, []);
});
