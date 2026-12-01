export const LEAGUE_MATCHES_PER_PAGE = 50;

export function getLeagueRoundNumbers(declaredRounds, matches = []) {
  const declaredCount = Number(declaredRounds);
  const maximumMatchRound = Math.max(0, ...matches.map((match) => Number(match.roundNumber) || 0));
  const count = Math.max(Number.isInteger(declaredCount) && declaredCount > 0 ? declaredCount : 0, maximumMatchRound);
  return Array.from({ length: count }, (_, index) => index + 1);
}

export function getLeagueMatchQuery({ page = 1, perPage = LEAGUE_MATCHES_PER_PAGE, roundNumber = null } = {}) {
  return {
    page,
    per_page: perPage,
    ...(roundNumber == null ? {} : { round_number: roundNumber }),
  };
}

export function getPublicLeagueMatchRoute(match) {
  if (match?.status !== 'in_progress' || match.id == null) return null;
  return { name: 'live-match-detail', params: { id: match.id } };
}

export function groupLeagueMatches(matches = []) {
  const rounds = new Map();

  for (const match of matches) {
    const roundNumber = match.roundNumber ?? null;
    const key = roundNumber == null ? 'unspecified' : String(roundNumber);
    if (!rounds.has(key)) rounds.set(key, { roundNumber, matches: [] });
    rounds.get(key).matches.push(match);
  }

  return [...rounds.values()].sort((left, right) => {
    if (left.roundNumber == null) return 1;
    if (right.roundNumber == null) return -1;
    return left.roundNumber - right.roundNumber;
  });
}

function searchableText(value) {
  return String(value || '').trim().toLocaleLowerCase();
}

export function filterLeagueMatches(matches = [], { query = '', status = '', schedule = '' } = {}) {
  const playerQuery = searchableText(query);

  return matches.filter((match) => {
    const hasQuery = !playerQuery
      || searchableText(match.player1?.name).includes(playerQuery)
      || searchableText(match.player2?.name).includes(playerQuery);
    const hasStatus = !status || match.status === status;
    const isScheduled = Boolean(match.scheduledAt);
    const hasSchedule = !schedule || (schedule === 'scheduled' ? isScheduled : !isScheduled);
    return hasQuery && hasStatus && hasSchedule;
  });
}

export function paginateLeagueMatches(matches = [], page = 1, perPage = LEAGUE_MATCHES_PER_PAGE) {
  const safePageSize = Math.max(1, Number(perPage) || LEAGUE_MATCHES_PER_PAGE);
  const total = matches.length;
  const totalPages = Math.max(1, Math.ceil(total / safePageSize));
  const currentPage = Math.min(Math.max(1, Number(page) || 1), totalPages);

  return {
    items: matches.slice((currentPage - 1) * safePageSize, currentPage * safePageSize),
    pagination: { total, perPage: safePageSize, currentPage, totalPages },
  };
}

export function getLeagueMatchResult(match) {
  const resultType = match?.resultType || 'none';
  if (resultType === 'recorded_units' || (!match?.resultType && match?.hasRecordedScore)) {
    return { type: 'score', player1Score: match.score1, player2Score: match.score2 };
  }
  if (resultType === 'winner_only') return { type: 'winner', winnerId: match.winnerId ?? null };
  return { type: 'none' };
}
