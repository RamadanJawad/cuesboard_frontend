const EVENT_ICON_MAP = {
  'subscription.assigned': 'org-check-circle',
  'competition.join_request.received': 'org-user-plus',
  'competition.registration.approved': 'org-check-circle',
  'competition.registration.rejected': 'org-x-circle',
  'competition.registration.removed': 'org-user-check',
  'competition.payment_link.ready': 'org-link',
  'competition.payment_proof.submitted': 'org-document',
  'competition.payment_proof.rejected': 'org-x-circle',
  'competition.invitation.received': 'org-mail',
  'competition.invitation.accepted': 'org-check-circle',
  'competition.invitation.revoked': 'org-mail',
  'competition.league.started': 'org-calendar',
  'competition.league.completed': 'org-trophy',
  'tournament.fixtures.published': 'org-calendar',
  'competition.tournament.completed': 'org-trophy',
  'match.scheduled': 'org-calendar',
  'match.rescheduled': 'org-clock',
  'match.started': 'org-eight-ball',
  'match.completed': 'org-check-circle',
  'match.opponent.confirmed': 'org-user-check',
  'competition.player.advanced': 'org-seed-crown',
  'competition.player.eliminated': 'org-x-circle',
  'admin.content.article.submitted': 'h-news',
  'organizer.article.approved': 'org-check-circle',
  'organizer.article.rejected': 'org-x-circle',
  'player.verified': 'org-certified',
  'player.verification_removed': 'org-user-check',
  'player.access.changed': 'org-alert',
  'organizer.access.changed': 'org-alert',
  'account.access.changed': 'org-alert',
};

const ORGANIZER_REGISTRATION_EVENTS = new Set([
  'competition.join_request.received',
  'competition.payment_proof.submitted',
  'competition.invitation.accepted',
]);

function hasActionId(notification) {
  return notification?.action_id !== undefined
    && notification?.action_id !== null
    && String(notification.action_id).trim() !== '';
}

export function notificationEventIcon(type = '') {
  return EVENT_ICON_MAP[type] || 'org-info';
}

export function notificationIsRead(notification) {
  return Boolean(notification?.read_at || notification?.locallyRead);
}

export function notificationBadgeLabel(count, locale = 'en') {
  const value = Math.max(0, Number(count) || 0);
  if (value === 0) return '';
  return value > 99 ? '99+' : new Intl.NumberFormat(locale).format(value);
}

export function notificationRoute(notification, user = {}) {
  const type = typeof notification?.type === 'string' ? notification.type : '';
  const action = notification?.action_type;
  const id = notification?.action_id;

  if (action === 'registration') {
    if (!hasActionId(notification)) return null;
    if (ORGANIZER_REGISTRATION_EVENTS.has(type) && user?.is_organizer === true) {
      return { name: 'organizer-join-requests', query: { registrationId: String(id) } };
    }
    if (type.startsWith('competition.registration.') || type.startsWith('competition.payment_')) {
      return { name: 'player-registration-details', params: { registrationId: String(id) } };
    }
    return null;
  }

  if (action === 'invitation') return { name: 'player-invitations' };

  if (action === 'competition') {
    if (!hasActionId(notification)) return null;
    if (type.startsWith('competition.league.')) {
      return { name: 'league-details', params: { leagueId: String(id) } };
    }
    if (type.startsWith('tournament.fixtures.')
      || type.startsWith('competition.tournament.')
      || type.startsWith('competition.player.')) {
      return { name: 'tournament-detail', params: { id: String(id) } };
    }
    if (type === 'competition.invitation.revoked') return { name: 'player-invitations' };
    return null;
  }

  if (action === 'match') {
    return hasActionId(notification) ? { name: 'live-match-detail', params: { id: String(id) } } : null;
  }

  if (action === 'article') {
    if (!hasActionId(notification) || type === 'admin.content.article.submitted') return null;
    return user?.is_organizer === true
      ? { name: 'organizer-article-edit', params: { id: String(id) } }
      : null;
  }

  if (action === 'player') {
    return hasActionId(notification) ? { name: 'player-details', params: { id: String(id) } } : null;
  }

  if (action === 'organizer') {
    return user?.is_organizer === true ? { name: 'organizer-edit' } : null;
  }

  if (action === 'subscription') return { name: 'upgrade' };

  if (action === 'account') return { name: 'account-settings' };
  return null;
}

export function formatNotificationTime(value, locale = 'en', now = Date.now()) {
  if (!value) return '';
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return '';
  const deltaSeconds = Math.round((timestamp - now) / 1000);
  const absoluteSeconds = Math.abs(deltaSeconds);
  const units = [
    ['year', 31_536_000],
    ['month', 2_592_000],
    ['week', 604_800],
    ['day', 86_400],
    ['hour', 3_600],
    ['minute', 60],
    ['second', 1],
  ];
  const [unit, secondsPerUnit] = units.find(([, size]) => absoluteSeconds >= size) || units[units.length - 1];
  try {
    return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(Math.round(deltaSeconds / secondsPerUnit), unit);
  } catch {
    return '';
  }
}
