export const HISTORY_PAGE_SIZE = 6;

export function emptyHistoryPage() {
  return {
    items: [],
    pagination: { total: 0, count: 0, perPage: HISTORY_PAGE_SIZE, currentPage: 1, totalPages: 0, lastPage: 1 },
    loading: false,
    error: null,
    loaded: false,
    requestId: 0,
  };
}

function safeCount(value) {
  if (value == null || value === '') return null;
  const count = Number(value);
  return Number.isFinite(count) && count >= 0 ? count : null;
}

function safeString(value) {
  return typeof value === 'string' ? value : '';
}

export function mapHistoryCompetition(item = {}) {
  const location = item.location && typeof item.location === 'object' ? item.location : {};
  const country = location.country && typeof location.country === 'object' ? location.country : {};
  const matches = item.matches && typeof item.matches === 'object' ? item.matches : {};
  const standing = item.standing && typeof item.standing === 'object' ? item.standing : null;
  const result = item.result && typeof item.result === 'object' ? item.result : null;

  return {
    id: item.id,
    type: item.type,
    name: safeString(item.name),
    cover: safeString(item.cover),
    gameType: safeString(item.game_type),
    discipline: safeString(item.discipline),
    format: safeString(item.format),
    city: safeString(location.city),
    country: safeString(country.name),
    startDate: safeString(item.start_date),
    endDate: safeString(item.end_date),
    processStatus: safeString(item.process_status),
    publicationStatus: safeString(item.status),
    participantsCount: safeCount(item.participants_count),
    maxPlayers: safeCount(item.max_players),
    entryFee: item.entry_fee == null ? null : String(item.entry_fee),
    currency: safeString(item.currency),
    matchSummary: {
      total: safeCount(matches.total),
      completed: safeCount(matches.completed),
      upcomingScheduled: safeCount(matches.upcoming_scheduled),
      wins: safeCount(matches.wins),
      losses: safeCount(matches.losses),
    },
    standing: standing ? {
      position: safeCount(standing.position),
      played: safeCount(standing.played),
      wins: safeCount(standing.wins),
      losses: safeCount(standing.losses),
      points: safeCount(standing.points),
    } : null,
    result: result ? { place: safeCount(result.place) } : null,
    seasonName: safeString(item.season_name),
    totalFixtures: safeCount(item.total_fixtures),
    participationStatus: safeString(item.participation_status),
  };
}

export function mapHistoryMatch(item = {}) {
  const opponent = item.opponent && typeof item.opponent === 'object' ? item.opponent : null;
  const opponentCountry = opponent?.country && typeof opponent.country === 'object' ? opponent.country : {};
  const competition = item.competition && typeof item.competition === 'object' ? item.competition : {};
  const location = item.location && typeof item.location === 'object' ? item.location : {};
  const venue = item.venue && typeof item.venue === 'object' ? item.venue : {};

  return {
    id: item.id,
    playerId: item.player_id,
    opponentId: item.opponent_id ?? opponent?.id ?? null,
    opponent: opponent ? {
      id: opponent.id,
      name: safeString(opponent.name),
      image: safeString(opponent.image),
      city: safeString(opponent.city),
      country: safeString(opponentCountry.name),
      countryCode: safeString(opponentCountry.iso2 || opponentCountry.code).toLowerCase(),
      flagEmoji: safeString(opponentCountry.flag_emoji),
    } : null,
    competition: {
      id: competition.id,
      type: safeString(competition.type),
      name: safeString(competition.name),
      gameType: safeString(competition.game_type),
      discipline: safeString(competition.discipline),
      timezone: safeString(competition.timezone),
    },
    status: safeString(item.status),
    scheduleState: safeString(item.schedule_state),
    scheduledAt: safeString(item.scheduled_at),
    startedAt: safeString(item.started_at),
    finishedAt: safeString(item.finished_at),
    location: {
      city: safeString(location.city || venue.city),
      country: safeString(location.country?.name),
      venue: safeString(venue.name),
    },
    playerScore: item.player_score ?? null,
    opponentScore: item.opponent_score ?? null,
    winnerId: item.winner_id ?? null,
    loserId: item.loser_id ?? null,
    result: safeString(item.result),
    resultType: safeString(item.result_type) || 'none',
    hasRecordedScore: item.has_recorded_score === true,
  };
}

export function mapPublicMatchDetailsToHistoryMatch(detail, playerId) {
  const match = detail?.match || {};
  const players = Array.isArray(match.players) ? match.players : [];
  const playerIndex = players.findIndex((player) => String(player?.id) === String(playerId));
  if (detail?.id == null || playerIndex < 0) return null;
  const player = players[playerIndex];
  const opponent = players[playerIndex === 0 ? 1 : 0];
  const score = match.score || {};
  const playerScore = playerIndex === 0 ? score.playerOne : score.playerTwo;
  const opponentScore = playerIndex === 0 ? score.playerTwo : score.playerOne;

  return mapHistoryMatch({
    id: detail.id,
    player_id: playerId,
    opponent_id: opponent?.id,
    opponent: opponent ? {
      id: opponent.id,
      name: opponent.name,
      image: opponent.image,
      city: opponent.city,
      country: { name: opponent.countryName, iso2: opponent.country, flag_emoji: opponent.flagEmoji },
    } : null,
    competition: {
      id: detail.competitionId,
      type: detail.competitionType,
      name: detail.name,
      game_type: detail.game,
      timezone: match.timezone,
    },
    status: detail.status,
    scheduled_at: match.scheduledAt,
    started_at: match.startedAt,
    finished_at: match.finishedAt,
    player_score: playerScore,
    opponent_score: opponentScore,
    winner_id: match.winnerId,
    loser_id: match.loserId,
    result_type: detail.resultType,
    has_recorded_score: detail.resultType === 'recorded_units' && playerScore != null && opponentScore != null,
  });
}

export function normalizeHistoryPage(response, mapper) {
  if (response?.success === 0 || response?.status === 0) {
    throw new Error(response?.message || 'The player history response was unsuccessful.');
  }
  const payload = response?.data;
  if (!payload || !Array.isArray(payload.data)) throw new Error('The player history response was invalid.');
  const total = safeCount(payload.total) ?? payload.data.length;
  const perPage = safeCount(payload.per_page) || HISTORY_PAGE_SIZE;
  const currentPage = safeCount(payload.current_page) || 1;
  const totalPages = safeCount(payload.total_pages ?? payload.last_page) ?? Math.ceil(total / perPage);
  return {
    items: payload.data.map(mapper),
    pagination: {
      total,
      count: safeCount(payload.count) ?? payload.data.length,
      perPage,
      currentPage,
      totalPages,
      lastPage: safeCount(payload.last_page) || Math.max(1, totalPages),
    },
  };
}

export function normalizeHistorySummary(response, { publicProfile = false } = {}) {
  if (response?.success === 0 || response?.status === 0) {
    throw new Error(response?.message || 'The player summary response was unsuccessful.');
  }
  const data = response?.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('The player summary response was invalid.');
  const tournaments = data.tournaments || {};
  const leagues = data.leagues || {};
  const matches = data.matches || {};
  return {
    tournaments: {
      joined: safeCount(tournaments.joined),
      upcoming: safeCount(tournaments.upcoming),
      wins: safeCount(tournaments.wins),
      totalMatches: safeCount(tournaments.total_matches),
      pendingRequests: publicProfile ? null : safeCount(tournaments.pending_join_requests),
    },
    leagues: {
      joined: safeCount(leagues.joined),
      active: safeCount(leagues.active),
      upcomingMatches: safeCount(leagues.upcoming_matches_next_7_days),
      wins: safeCount(leagues.wins),
      currentPosition: safeCount(leagues.current_position),
      currentPositionLeagues: Array.isArray(leagues.current_position_leagues)
        ? leagues.current_position_leagues.map((entry) => ({
          competitionId: entry.competition_id,
          competitionName: safeString(entry.competition_name),
          position: safeCount(entry.position),
        }))
        : [],
    },
    matches: {
      total: safeCount(matches.total_matches),
      upcoming: safeCount(matches.upcoming_matches_next_7_days),
      wins: safeCount(matches.wins),
      losses: safeCount(matches.losses),
      winRate: matches.win_rate == null ? null : Number(matches.win_rate),
      recentForm: Array.isArray(matches.recent_form)
        ? matches.recent_form
          .map((entry) => (typeof entry === 'string' ? entry : safeString(entry?.result)).toUpperCase())
          .filter((result) => result === 'W' || result === 'L')
          .slice(0, 4)
        : [],
      recentMatchRefs: Array.isArray(matches.recent_form)
        ? matches.recent_form
          .filter((entry) => entry && typeof entry === 'object' && entry.match_id != null)
          .map((entry) => ({
            matchId: entry.match_id,
            result: safeString(entry.result).toUpperCase(),
            completedAt: safeString(entry.completed_at),
            competition: {
              id: entry.competition?.id ?? null,
              name: safeString(entry.competition?.name),
              type: safeString(entry.competition?.type),
            },
          }))
          .filter((entry) => entry.result === 'W' || entry.result === 'L')
          .slice(0, 4)
        : [],
    },
  };
}

export function buildCompetitionHistoryQuery(filters = {}) {
  return {
    type: filters.type,
    filter: filters.filter || 'all',
    search: safeString(filters.search).trim() || undefined,
    city: safeString(filters.city).trim() || undefined,
    game_type: safeString(filters.gameType).trim() || undefined,
    process_status: filters.processStatus || undefined,
    sort: filters.sort || 'date_desc',
    per_page: filters.perPage || HISTORY_PAGE_SIZE,
    page: filters.page || 1,
  };
}

export function buildMatchHistoryQuery(filters = {}) {
  return {
    filter: filters.filter || 'all',
    search: safeString(filters.search).trim() || undefined,
    competition_id: filters.competitionId || undefined,
    game_type: safeString(filters.gameType).trim() || undefined,
    opponent_id: filters.opponentId || undefined,
    sort: filters.sort || 'date_desc',
    per_page: filters.perPage || HISTORY_PAGE_SIZE,
    page: filters.page || 1,
  };
}

export function matchOutcome(match, playerId) {
  if (match.winnerId != null && String(match.winnerId) === String(playerId)) return 'win';
  if (match.loserId != null && String(match.loserId) === String(playerId)) return 'loss';
  if (match.result === 'win' || match.result === 'won') return 'win';
  if (match.result === 'loss' || match.result === 'lost') return 'loss';
  return null;
}

export function recordedMatchScore(match) {
  if (match.resultType !== 'recorded_units' || !match.hasRecordedScore) return null;
  if (match.playerScore == null || match.opponentScore == null) return null;
  return `${match.playerScore}–${match.opponentScore}`;
}

export function matchDateValue(match) {
  if (match?.status === 'completed') return match.finishedAt || match.startedAt || match.scheduledAt || '';
  if (match?.status === 'in_progress') return match.startedAt || match.scheduledAt || match.finishedAt || '';
  return match?.scheduledAt || match?.startedAt || match?.finishedAt || '';
}

export function isScheduledUpcomingMatch(match) {
  return match?.scheduleState === 'scheduled' && Boolean(match.scheduledAt);
}

export function leaguePosition(summary) {
  if (summary?.leagues?.currentPosition == null) return null;
  return {
    position: summary.leagues.currentPosition,
    leagues: summary.leagues.currentPositionLeagues || [],
  };
}

export function historySlotKey(context, playerId) {
  return context === 'owner' ? 'owner:me' : `public:${String(playerId ?? '')}`;
}

export function historyViewRoute(context, playerId, tab, filter) {
  return context === 'owner'
    ? { name: 'player-dashboard', query: { tab, ...(filter ? { filter } : {}) } }
    : { name: 'player-details', params: { id: playerId }, query: { tab, ...(filter ? { filter } : {}) } };
}

export function competitionDetailsRoute(item) {
  if (item?.id == null) return null;
  return item.type === 'league'
    ? { name: 'league-details', params: { leagueId: item.id } }
    : { name: 'tournament-detail', params: { id: item.id } };
}

export function matchDetailsRoute(matchId) {
  return matchId == null ? null : { name: 'live-match-detail', params: { id: matchId } };
}

export function historyQuickActions(context, playerId, section) {
  const actions = [
    { label: 'tournamentHistory', detail: 'viewTournamentHistory', active: section === 'tournaments', icon: '#org-trophy', to: historyViewRoute(context, playerId, 'tournaments') },
    { label: 'leagueHistory', detail: 'viewLeagueHistory', active: section === 'leagues', icon: '#org-users', to: historyViewRoute(context, playerId, 'leagues') },
    {
      label: section === 'matches' ? 'viewSchedule' : 'matchHistory',
      detail: section === 'matches' ? 'upcomingSchedule' : 'browseMatchHistory',
      active: section === 'matches',
      icon: section === 'matches' ? '#org-calendar' : '#org-clock',
      to: historyViewRoute(context, playerId, 'matches', section === 'matches' ? 'upcoming' : 'all'),
    },
  ];
  actions.push(context === 'owner'
    ? { label: 'joinRequests', detail: 'manageRequests', active: section === 'registrations', icon: '#org-user-plus', to: { name: 'player-registrations' } }
    : { label: 'publicProfile', detail: 'returnToProfile', icon: '#org-user-check', to: { name: 'player-details', params: { id: playerId } } });
  return actions;
}

export function emptyHistorySlot() {
  return {
    summary: null,
    summaryLoading: false,
    summaryError: null,
    summaryLoaded: false,
    summaryRequestId: 0,
    competitions: emptyHistoryPage(),
    matches: emptyHistoryPage(),
    overviewRecentMatches: emptyHistoryPage(),
    overviewUpcomingMatches: emptyHistoryPage(),
  };
}
