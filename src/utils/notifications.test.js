import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatNotificationTime,
  notificationBadgeLabel,
  notificationEventIcon,
  notificationIsRead,
  notificationRoute,
} from './notifications.js';

test('notification action types map to existing player and organizer routes', () => {
  assert.deepEqual(notificationRoute({
    type: 'competition.registration.approved', action_type: 'registration', action_id: 12,
  }, { is_organizer: false }), {
    name: 'player-registration-details', params: { registrationId: '12' },
  });
  assert.deepEqual(notificationRoute({
    type: 'competition.join_request.received', action_type: 'registration', action_id: 13,
  }, { is_organizer: true }), {
    name: 'organizer-join-requests', query: { registrationId: '13' },
  });
  assert.deepEqual(notificationRoute({
    type: 'competition.league.started', action_type: 'competition', action_id: 14,
  }), { name: 'league-details', params: { leagueId: '14' } });
  assert.deepEqual(notificationRoute({
    type: 'match.scheduled', action_type: 'match', action_id: 15,
  }), { name: 'live-match-detail', params: { id: '15' } });
  assert.equal(notificationRoute({ type: 'admin.content.article.submitted', action_type: 'article', action_id: 16 }, { is_organizer: true }), null);
});

test('unknown event types retain a generic icon and have no guessed destination', () => {
  assert.equal(notificationEventIcon('future.event.type'), 'org-info');
  assert.equal(notificationRoute({ type: 'future.event.type', action_type: 'unknown', action_id: 1 }), null);
  assert.equal(notificationRoute({ type: 'competition.league.started', action_type: 'competition' }), null);
});

test('read state, badge cap, and localized relative time remain well-defined', () => {
  assert.equal(notificationIsRead({ read_at: null, locallyRead: true }), true);
  assert.equal(notificationIsRead({ read_at: null }), false);
  assert.equal(notificationBadgeLabel(0, 'en'), '');
  assert.equal(notificationBadgeLabel(9, 'en'), '9');
  assert.equal(notificationBadgeLabel(100, 'en'), '99+');
  assert.equal(formatNotificationTime('2026-11-01T11:00:00Z', 'en', Date.parse('2026-11-01T12:00:00Z')), '1 hour ago');
  assert.equal(formatNotificationTime('invalid', 'ar', Date.now()), '');
});


test('subscription assignment opens Upgrade', () => {
  assert.deepEqual(notificationRoute({ type: 'subscription.assigned', action_type: 'subscription', action_id: 25 }), { name: 'upgrade' });
});
