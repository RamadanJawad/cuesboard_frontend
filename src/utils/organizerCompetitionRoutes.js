export function organizerCompetitionTabs(type = 'tournament', registrationType = '') {
  const isInviteOnly = String(registrationType || '').toLowerCase() === 'invite_only';
  if (type === 'league') return [
    { key: 'overview', route: 'organizer-league' },
    { key: 'players', route: 'organizer-league-players' },
    ...(isInviteOnly ? [{ key: 'invitations', route: 'organizer-league-invitations' }] : []),
    { key: 'matches', route: 'organizer-league-matches' },
    { key: 'standings', route: 'organizer-league-standings' },
    { key: 'venues', route: 'organizer-league-venues' },
  ];
  return [
    { key: 'overview', route: 'organizer-tournament' },
    { key: 'players', route: 'organizer-tournament-players' },
    ...(isInviteOnly ? [{ key: 'invitations', route: 'organizer-tournament-invitations' }] : []),
    { key: 'matches', route: 'organizer-tournament-matches' },
    { key: 'seeding', route: 'organizer-tournament-seeding' },
  ];
}
