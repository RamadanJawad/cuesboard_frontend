import assert from 'node:assert/strict';
import test from 'node:test';
import { canDeleteChallenge, challengeManageLocation, isChallengeManager } from './challengeAccess.js';
import { challengesRoutes } from '../router/routes/challenges.js';

test('created Challenge navigation uses the Challenge ID from the response object', () => {
  assert.deepEqual(challengeManageLocation({
    id: 842,
    creator_user_id: 17,
    player_1_id: 61,
    player_2_id: 92,
  }), { name: 'challenge-manage', params: { id: '842' } });
  assert.equal(challengeManageLocation({ challenge: { id: 842 } }), null);
  assert.equal(challengeManageLocation(null), null);
});

test('Manage access follows backend can_manage and in-progress status only', () => {
  assert.equal(isChallengeManager({ can_manage: true, challenge_statuses: 'in_progress' }), true);
  assert.equal(isChallengeManager({ can_manage: false, challenge_statuses: 'in_progress', creator_user_id: 17, player_1_id: 61 }), false);
  assert.equal(isChallengeManager({ challenge_statuses: 'in_progress' }), false);
  assert.equal(isChallengeManager({ can_manage: true, challenge_statuses: 'completed' }), false);
  assert.equal(isChallengeManager({ can_manage: true, challenge_statuses: 'cancelled' }), false);
});

test('delete access follows verified creator ownership in every supported Challenge status', () => {
  for (const challenge_statuses of ['in_progress', 'completed', 'cancelled']) {
    assert.equal(canDeleteChallenge({ can_manage: true, challenge_statuses }), true);
    assert.equal(canDeleteChallenge({ creator_user_id: 17, can_manage: false, challenge_statuses }, 17), true);
  }
  assert.equal(canDeleteChallenge({ can_manage: false, challenge_statuses: 'in_progress', player_2_id: 92 }), false);
  assert.equal(canDeleteChallenge({ can_manage: false, challenge_statuses: 'completed', creator_user_id: 17 }, 92), false);
  assert.equal(canDeleteChallenge({ can_manage: false, challenge_statuses: 'completed', creator_user_id: 17 }), false);
  assert.equal(canDeleteChallenge({ challenge_statuses: 'completed' }), false);
  assert.equal(canDeleteChallenge({ can_manage: true, challenge_statuses: 'deleted' }), false);
});

test('Manage route remains a protected Challenge scoring route for direct reloads', () => {
  const route = challengesRoutes.find((item) => item.name === 'challenge-manage');
  assert.equal(route.path, '/challenges/:id/manage');
  assert.equal(route.meta.requiresAuth, true);
  assert.equal(route.meta.scoringScope, 'challenge');
});
