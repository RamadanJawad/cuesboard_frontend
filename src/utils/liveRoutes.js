export function liveMatchRoute(match, competitionId = null) {
  const matchId = match?.id ?? match?.featuredLiveMatchId;
  const competition = competitionId ?? match?.competitionId;
  if (matchId == null || competition == null) return null;
  return {
    name: 'live-match-detail',
    params: { id: matchId },
    query: { competitionId: competition },
  };
}

export function homeLiveMatchRoute(match) {
  if (match?.id == null || match.id === '') return null;
  return {
    name: 'live-match-detail',
    params: { id: match.id },
    ...(match.competitionId != null ? { query: { competitionId: match.competitionId } } : {}),
  };
}

export function tournamentDetailsRoute(competitionId, publicRoute = '') {
  const id = typeof competitionId === 'object' && competitionId !== null
    ? competitionId.competitionId ?? competitionId.id
    : competitionId;
  const route = typeof competitionId === 'object' && competitionId !== null
    ? competitionId.publicRoute
    : publicRoute;
  if (typeof route === 'string' && /^\/tournaments\/[^/]+\/?$/.test(route)) return route;
  if (id == null || id === '') return null;
  return { name: 'tournament-detail', params: { id } };
}
