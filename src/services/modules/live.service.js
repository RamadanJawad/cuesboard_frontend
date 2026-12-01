import { ApiError, apiClient } from '../api/client.js';
import { normalizeBilliardsRanking } from '../../utils/playerRankings.js';

const LIVE_API_ROOT = '/api/live-matches';

function throwResponseError(response) {
  if (response?.success === 0 || response?.status === 0) {
    throw new ApiError(response?.code || 400, response);
  }
}

function normalizePagination(payload, page, perPage) {
  const rows = payload?.data;
  if (!Array.isArray(rows)) throw new Error('The Live API returned an invalid paginated response.');
  return {
    total: Number(payload.total ?? rows.length),
    count: Number(payload.count ?? rows.length),
    perPage: Number(payload.per_page ?? perPage),
    currentPage: Number(payload.current_page ?? page),
    totalPages: Number(payload.total_pages ?? payload.last_page ?? Math.max(1, Math.ceil(rows.length / perPage))),
  };
}

export function mapLiveTournament(item) {
  const location = item?.location || {};
  const organizer = item?.organizer || {};
  const liveMatches = Array.isArray(item?.live_matches) ? item.live_matches.map(mapLiveMatchSummary) : [];
  return {
    id: item?.competition_id,
    competitionId: item?.competition_id,
    featuredLiveMatchId: item?.featured_live_match_id ?? null,
    name: item?.name || '',
    startsAt: item?.starts_at ?? null,
    endsAt: item?.ends_at ?? null,
    timezone: item?.timezone ?? null,
    players: item?.participants_count ?? null,
    city: location.city || '',
    country: String(location.country_code || '').toLowerCase(),
    game: item?.discipline || '',
    organizer: organizer.name || '',
    orgCode: organizer.short_name || '',
    image: item?.cover_image_url || '',
    liveMatchesCount: item?.live_matches_count ?? 0,
    liveMatchesPreviewLimit: item?.live_matches_preview_limit ?? 3,
    liveMatches,
    hasMoreLiveMatches: item?.has_more_live_matches === true,
    publicRoute: item?.public_route || '',
  };
}

function mapPlayer(player) {
  if (!player) return null;
  const country = player.country && typeof player.country === 'object' ? player.country : {};
  return {
    id: player.id ?? null,
    name: player.name || '',
    image: player.image || '',
    city: player.city || '',
    country: String(country.iso2 || player.country_code || '').toLowerCase(),
    countryName: country.name || '',
    flagEmoji: country.flag_emoji || player.flag_emoji || '',
    internationalRank: player.international_rank ?? null,
    cueRank: player.cue_rank ?? null,
    billiardsRanking: normalizeBilliardsRanking(player.billiards_ranking),
  };
}

export function mapLiveMatchSummary(item) {
  const winCondition = item?.win_condition || {};
  const venue = item?.venue || null;
  return {
    id: item?.id ?? null,
    competitionId: item?.competition_id ?? null,
    status: item?.status || '',
    match: {
      matchNumber: item?.match_number ?? null,
      roundNumber: item?.round_number ?? null,
      roundType: item?.round_type || '',
      table: item?.table_number == null || item.table_number === '' ? '' : String(item.table_number),
      score: {
        playerOne: item?.score?.player_1 ?? null,
        playerTwo: item?.score?.player_2 ?? null,
      },
      winCondition: {
        type: winCondition.type || '',
        raceTo: winCondition.race_to ?? null,
        bestOf: winCondition.best_of ?? null,
      },
      breakFormat: item?.break_format || '',
      startedAt: item?.started_at || null,
      scheduledAt: item?.scheduled_at || null,
      timezone: item?.timezone || '',
      venue: venue ? {
        id: venue.id ?? null,
        name: venue.name || '',
        city: venue.city || '',
        countryCode: venue.country_code || '',
      } : null,
      players: [mapPlayer(item?.player_1), mapPlayer(item?.player_2)],
    },
  };
}

export function mapLiveMatch(item) {
  const competition = item?.competition || {};
  const venue = item?.venue || null;
  const winCondition = item?.win_condition || {};
  const stats = item?.statistics || {};
  return {
    id: item?.id,
    competitionId: competition.id ?? null,
    name: competition.name || '',
    game: competition.discipline || competition.game_type || '',
    city: venue?.city || '',
    image: '',
    streamUrl: item?.stream_url || '',
    status: item?.status || '',
    match: {
      matchNumber: item?.match_number ?? null,
      roundNumber: item?.round_number ?? null,
      roundType: item?.round_type || '',
      round: [item?.round_number != null ? `Round ${item.round_number}` : '', item?.round_type || '']
        .filter(Boolean).join(' · '),
      table: item?.table_number == null || item.table_number === '' ? '' : String(item.table_number),
      score: {
        playerOne: item?.score?.player_1 ?? null,
        playerTwo: item?.score?.player_2 ?? null,
        resultType: item?.score?.result_type || 'none',
      },
      winCondition: {
        type: winCondition.type || '',
        raceTo: winCondition.race_to ?? null,
        bestOf: winCondition.best_of ?? null,
      },
      breakFormat: item?.break_format || '',
      startedAt: item?.started_at || null,
      scheduledAt: item?.scheduled_at || null,
      finishedAt: item?.finished_at || null,
      resultType: item?.result_type || item?.score?.result_type || 'none',
      winnerId: item?.winner_id ?? item?.result?.winner_id ?? null,
      winner: mapPlayer(item?.winner || item?.result?.winner),
      timezone: item?.timezone || '',
      venue: venue ? {
        id: venue.id ?? null,
        name: venue.name || '',
        city: venue.city || '',
        countryCode: venue.country_code || '',
      } : null,
      players: [mapPlayer(item?.player_1), mapPlayer(item?.player_2)],
      statistics: {
        unitStatisticsAvailable: stats.completed_units_count != null,
        recordedUnitsCount: null,
        completedUnitsCount: stats.completed_units_count ?? null,
        unitPoints: stats.unit_points ?? null,
        unitPointsAvailable: Boolean(stats.unit_points && (stats.unit_points.player_1 != null || stats.unit_points.player_2 != null)),
        playerOneUnitsWon: null,
        playerTwoUnitsWon: null,
        shotRecordsAvailable: stats.shot_statistics_available === true,
        shotTrackingCompleteness: 'unknown',
        recordedShotsCount: stats.shot_statistics?.recorded_shots_count ?? null,
        shotStatisticsAvailable: stats.shot_statistics_available === true,
        shotStatistics: stats.shot_statistics ?? null,
      },
      result: item?.result ?? null,
    },
  };
}

export function mapPublicMatchDetails(item) {
  const competition = item?.competition || {};
  const liveShape = {
    ...item,
    competition,
    score: item?.score ? { ...item.score, result_type: item?.result_type } : null,
  };
  const mapped = mapLiveMatch(liveShape);
  const statistics = item?.statistics || {};
  return {
    ...mapped,
    competitionType: competition.type || '',
    competitionRoute: competition.public_route || '',
    resultType: item?.result_type || 'none',
    match: {
      ...mapped.match,
      matchNumber: item?.match_number ?? null,
      resultType: item?.result_type || 'none',
      winnerId: item?.winner_id ?? null,
      winner: mapPlayer(item?.winner),
      loserId: item?.loser_id ?? null,
      finishedAt: item?.finished_at ?? null,
      units: Array.isArray(item?.unit_history) ? item.unit_history : [],
      statistics: {
        unitStatisticsAvailable: statistics.unit_statistics_available === true,
        recordedUnitsCount: statistics.recorded_units_count ?? null,
        completedUnitsCount: statistics.completed_units_count ?? null,
        playerOneUnitsWon: statistics.player_1_units_won ?? null,
        playerTwoUnitsWon: statistics.player_2_units_won ?? null,
        unitPointsAvailable: statistics.unit_points_available === true,
        unitPoints: statistics.unit_points ?? (statistics.player_1_unit_points != null || statistics.player_2_unit_points != null
          ? { player_1: statistics.player_1_unit_points ?? null, player_2: statistics.player_2_unit_points ?? null }
          : null),
        shotRecordsAvailable: statistics.shot_records_available === true,
        shotTrackingCompleteness: statistics.shot_tracking_completeness ?? 'unknown',
        recordedShotsCount: statistics.recorded_shots_count ?? null,
        shotStatistics: statistics.shot_statistics ?? null,
      },
    },
  };
}

export function mapGameLogUnit(unit) {
  return {
    ...unit,
    shots: Array.isArray(unit?.shots) ? unit.shots : [],
  };
}

export function mapHeadToHeadMatch(item) {
  return {
    ...item,
    matchId: item?.match_id,
    playerOne: mapPlayer(item?.player_1),
    playerTwo: mapPlayer(item?.player_2),
    score: item?.score ?? null,
    competition: {
      id: item?.competition?.id ?? null,
      name: item?.competition?.name || '',
      type: item?.competition?.type || '',
      discipline: item?.competition?.discipline || '',
      startDate: item?.competition?.start_date ?? null,
    },
  };
}

export function safeExternalUrl(value) {
  if (!value) return '';
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

async function readPaginated(response, page, perPage, mapRow = (row) => row) {
  throwResponseError(response);
  const payload = response?.data;
  const pagination = normalizePagination(payload, page, perPage);
  return { items: payload.data.map(mapRow), pagination };
}

export const liveService = {
  async list({ query = '', discipline = '', country = '', sort = 'starts_at', page = 1, perPage = 10 } = {}) {
    const response = await apiClient.get('/api/live-tournaments', {
      q: query,
      discipline,
      country,
      sort,
      page,
      per_page: perPage,
    }, { token: '' });
    const result = await readPaginated(response, page, perPage, mapLiveTournament);
    return result;
  },

  async listCompetitionMatches(competitionId, { page = 2, perPage = 3 } = {}) {
    const response = await apiClient.get(
      `/api/live-tournaments/${encodeURIComponent(competitionId)}/matches`,
      { page, per_page: perPage },
      { token: '' },
    );
    return readPaginated(response, page, perPage, mapLiveMatchSummary);
  },

  async getMatchById(id) {
    const response = await apiClient.get(`${LIVE_API_ROOT}/${encodeURIComponent(id)}`, {}, { token: '' });
    throwResponseError(response);
    if (!response?.data || String(response.data.id) !== String(id)) return null;
    return mapLiveMatch(response.data);
  },

  async getPublicMatchById(id) {
    const response = await apiClient.get(`/api/matches/${encodeURIComponent(id)}/details`, {}, { token: '' });
    throwResponseError(response);
    if (!response?.data || String(response.data.id) !== String(id)) return null;
    const match = mapPublicMatchDetails(response.data);
    if (match.status !== 'in_progress') return match;

    // The public details response is the complete record. The live endpoint can
    // supply fresher in-progress score/status data while it is still available.
    try {
      const liveResponse = await apiClient.get(`${LIVE_API_ROOT}/${encodeURIComponent(id)}`, {}, { token: '' });
      throwResponseError(liveResponse);
      if (liveResponse?.data && String(liveResponse.data.id) === String(id)) {
        const liveMatch = mapLiveMatch(liveResponse.data);
        match.status = liveMatch.status || match.status;
        match.streamUrl = liveMatch.streamUrl || match.streamUrl;
        match.match.score = liveMatch.match.score;
        match.match.startedAt = liveMatch.match.startedAt || match.match.startedAt;
        match.match.scheduledAt = liveMatch.match.scheduledAt || match.match.scheduledAt;
        match.match.table = liveMatch.match.table || match.match.table;
        match.match.venue = liveMatch.match.venue || match.match.venue;
      }
    } catch {
      // A 404 is expected if the match ends between the two public reads.
    }
    return match;
  },

  async getMatchDetailsById(id) {
    try {
      return await this.getPublicMatchById(id);
    } catch (error) {
      if (Number(error?.status) !== 404) throw error;
      // A public live detail can still be available even when the general
      // details resource is not published. A completed match uses public data.
      return this.getMatchById(id);
    }
  },

  async getPublicGameLog(id, { unitId = null, page = 1, perPage = 20 } = {}) {
    const query = { page, per_page: perPage };
    if (unitId != null && unitId !== '') query.unit_id = unitId;
    const response = await apiClient.get(`/api/matches/${encodeURIComponent(id)}/game-log`, query, { token: '' });
    return readPaginated(response, page, perPage);
  },

  async getGameLog(id, { page = 1, perPage = 20 } = {}) {
    const response = await apiClient.get(`${LIVE_API_ROOT}/${encodeURIComponent(id)}/game-log`, { page, per_page: perPage }, { token: '' });
    const result = await readPaginated(response, page, perPage, mapGameLogUnit);
    return result;
  },

  async getHeadToHead(id, { page = 1, perPage = 10 } = {}) {
    const response = await apiClient.get(`${LIVE_API_ROOT}/${encodeURIComponent(id)}/head-to-head`, { page, per_page: perPage }, { token: '' });
    throwResponseError(response);
    const payload = response?.data;
    if (!payload || !payload.history) throw new Error('The Live head-to-head response was invalid.');
    const result = await readPaginated({ ...response, data: payload.history }, page, perPage, mapHeadToHeadMatch);
    return {
      totalMatches: Number(payload.total_matches ?? 0),
      playerOneWins: Number(payload.player_1_wins ?? 0),
      playerTwoWins: Number(payload.player_2_wins ?? 0),
      players: payload.players || null,
      ...result,
    };
  },
};
