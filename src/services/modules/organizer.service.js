import { apiConfig } from '../api/config';
import { ApiError, apiClient, getAuthSessionSnapshot } from '../api/client';
import { organizerMockApi } from '../../mocks/organizer.mock';
import { isWinnerOnlyMatch, recordedMatchScore } from '../../utils/leagueFixtures';
import { organizerProfileForm } from './organizerProfileForm.js';

const TOURNAMENT_DETAILS_TIMEOUT_MS = 30000;
const ORGANIZER_PROFILE_TIMEOUT_MS = 15000;

function venueForm(venue, method = null) {
  const form = new FormData();
  const fields = {
    ...(method ? { _method: method } : {}),
    country_id: venue.countryId,
    name: venue.name,
    city: venue.city,
    address: venue.address,
    table_count: venue.tableCount,
    contact_person: venue.contactPerson,
    contact_number: venue.contactNumber,
    notes: venue.notes,
    latitude: venue.lat,
    longitude: venue.lng,
    is_active: venue.active === false ? 0 : 1,
    is_default: venue.isDefault ? 1 : 0,
  };
  Object.entries(fields).forEach(([key, value]) => form.append(key, value == null ? '' : String(value)));
  if (typeof File !== 'undefined' && venue.imageFile instanceof File) form.append('image', venue.imageFile);
  return form;
}

function mapVenue(venue) {
  return {
    ...venue,
    countryId: venue.country_id ?? venue.countryId ?? null,
    country: venue.country?.name || venue.country || '',
    tableCount: venue.table_count ?? venue.tableCount ?? venue.tables ?? 0,
    tables: venue.table_count ?? venue.tableCount ?? venue.tables ?? 0,
    contactPerson: venue.contact_person ?? venue.contactPerson ?? '',
    contactNumber: venue.contact_number ?? venue.contactNumber ?? '',
    lat: venue.latitude ?? venue.lat ?? null,
    lng: venue.longitude ?? venue.lng ?? null,
    active: venue.is_active ?? venue.active ?? true,
    isDefault: venue.is_default ?? venue.isDefault ?? false,
    competitionCount: venue.competition_count ?? venue.competitionCount ?? 0,
  };
}

function mapGeneratedMatch(match, index) {
  const playerId = (slot) => match?.[`player_${slot}_id`] ?? match?.[`player_${slot}`]?.id ?? null;
  const player = (slot) => {
    const source = match?.[`player_${slot}`];
    const id = playerId(slot);
    if (id == null) return null;
    const country = source?.country || {};
    return {
      ...(source && typeof source === 'object' ? source : {}),
      id: String(id),
      name: source?.full_name || source?.name || '',
      image: source?.image || '',
      countryCode: String(country.iso2 || source?.countryCode || '').toLowerCase(),
      countryName: country.name || '',
      countryFlag: country.flag_emoji || source?.countryFlag || '',
      seed: source?.seed ?? '',
    };
  };
  const player1 = player(1);
  const player2 = player(2);
  const scheduledAt = match?.scheduled_at || '';
  const hasScheduledAt = match?.scheduled_at != null;
  const status = String(match?.status || '').toLowerCase();
  const normalizedStatus = status === 'ready'
    ? (hasScheduledAt ? 'scheduled' : 'notScheduled')
    : ({
      in_progress: 'inProgress',
      awaiting_score: 'awaitingScore',
      not_scheduled: 'notScheduled',
      waiting_for_players: 'waitingForPlayers',
    })[status] || status;
  const rawRound = String(match?.round_type || '').toLowerCase();
  const roundKey = /round.?of.?16|round16|last.?16/.test(rawRound) ? 'round16'
    : /quarter/.test(rawRound) ? 'quarterfinal'
      : /semi/.test(rawRound) ? 'semifinal'
        : /final/.test(rawRound) ? 'final' : rawRound;
  const scoreAvailable = !match?.is_player_2_bye;
  return {
    ...match,
    id: String(match?.id ?? match?.match_number ?? index + 1),
    competitionId: String(match?.competition_id ?? match?.competition?.id ?? ''),
    competition: match?.competition ? {
      ...match.competition,
      id: String(match.competition.id ?? match.competition_id ?? ''),
      title: match.competition.name || '',
      image: match.competition.cover || '',
      type: match.competition.type || 'tournament',
    } : null,
    matchNumber: Number(match?.match_number ?? index + 1),
    roundIndex: Math.max(0, Number(match?.round_number || 1) - 1),
    round: String(match?.round_type || ''),
    roundKey,
    bracketType: match?.bracket_side || 'single',
    position: Math.max(0, Number(match?.match_number || index + 1) - 1),
    players: [player1, player2],
    player1,
    player2,
    playerIds: [player1?.id, player2?.id].filter(Boolean),
    winnerId: match?.winner_id == null ? null : String(match.winner_id),
    loserId: match?.loser_id == null ? null : String(match.loser_id),
    apiStatus: status,
    status: normalizedStatus,
    isPlayer2Bye: Boolean(match?.is_player_2_bye),
    scheduledAt,
    dateTime: scheduledAt,
    date: scheduledAt ? scheduledAt.slice(0, 10) : '',
    time: scheduledAt ? scheduledAt.slice(11, 16) : '',
    table: match?.table_number || '',
    venueId: match?.venue_id ?? null,
    venue: match?.venue ? { ...match.venue, id: String(match.venue.id ?? match.venue_id ?? '') } : null,
    resultType: isWinnerOnlyMatch(match) ? 'winner_only' : String(match?.result_type || 'none'),
    score: scoreAvailable ? recordedMatchScore(match) : '',
  };
}

function mapAllOrganizerMatch(match, index) {
  const status = String(match?.status || '').toLowerCase();
  const isBye = Boolean(match?.is_player_2_bye);
  const resultType = String(match?.result_type || 'none');
  const winnerOnly = !isBye && resultType === 'winner_only';
  const hasRecordedScore = typeof match?.has_recorded_score === 'boolean'
    ? match.has_recorded_score
    : (resultType === 'recorded_units' && match?.player_1_score != null && match?.player_2_score != null);
  const score = !isBye && !winnerOnly && hasRecordedScore
    && match?.player_1_score != null && match?.player_2_score != null
    ? `${match.player_1_score}–${match.player_2_score}`
    : '';
  const plannedStartAt = status === 'ready' ? match?.started_at || null : null;
  const actualStartAt = ['in_progress', 'completed'].includes(status) ? match?.started_at || null : null;
  const { started_at: _startedAt, ...matchWithoutPlannedStart } = match || {};
  const mapped = mapGeneratedMatch({
    ...matchWithoutPlannedStart,
    started_at: actualStartAt,
  }, index);
  const normalizedStatus = ({
    waiting_for_players: 'waitingForPlayers',
    ready: 'ready',
    in_progress: 'live',
    completed: 'completed',
  })[status] || mapped.status;

  return {
    ...mapped,
    roundType: String(match?.round_type || ''),
    apiStatus: status,
    status: normalizedStatus,
    isPlayer2Bye: isBye,
    scheduleState: match?.scheduled_at == null ? 'unscheduled' : 'scheduled',
    startedAt: actualStartAt,
    started_at: actualStartAt,
    plannedStartAt,
    streamUrl: match?.stream_url || '',
    resultType: isBye ? 'none' : resultType,
    hasRecordedScore,
    score: isBye ? '' : score,
  };
}

function canonicalMatchStatus(match) {
  const value = String(match?.apiStatus || match?.status || '').replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`).toLowerCase();
  return ({ live: 'in_progress', inprogress: 'in_progress', wait_for_players: 'waiting_for_players' })[value] || value;
}

function filterMockOrganizerMatches(matches, query) {
  const search = String(query.search || '').trim().toLowerCase();
  const filtered = (matches || []).filter((match) => {
    const competition = match.competition || {};
    const players = match.players || [match.player1, match.player2];
    const venueId = match.venueId ?? match.venue?.id ?? match.venue_id;
    const scheduledAt = match.scheduledAt ?? match.scheduled_at ?? match.dateTime;
    const status = canonicalMatchStatus(match);
    const rawRoundType = match.roundType ?? match.round_type ?? match.round;
    const competitionId = match.competitionId ?? match.competition_id ?? competition.id;
    const competitionType = competition.type || match.competitionType || match.competition_type;
    const searchable = [
      competition.name, competition.title, match.competitionTitle,
      ...players.map((player) => player?.name || player?.full_name || ''),
      match.venue?.name,
    ].join(' ').toLowerCase();
    const matchNumber = match.matchNumber ?? match.match_number;
    const matchesSearch = !search || searchable.includes(search)
      || (/^\d+$/.test(search) && String(matchNumber) === search);

    return (!query.competition_id || String(competitionId) === String(query.competition_id))
      && (!query.competition_type || competitionType === query.competition_type)
      && (!query.status || status === query.status)
      && (!query.round_type || rawRoundType === query.round_type)
      && (!query.venue_id || (query.venue_id === 'unassigned' ? venueId == null : String(venueId) === String(query.venue_id)))
      && (!query.schedule_state || (query.schedule_state === 'scheduled' ? Boolean(scheduledAt) : !scheduledAt))
      && matchesSearch;
  });
  filtered.sort((a, b) => {
    const aTime = a.scheduledAt ?? a.scheduled_at ?? a.dateTime ?? '';
    const bTime = b.scheduledAt ?? b.scheduled_at ?? b.dateTime ?? '';
    if (Boolean(aTime) !== Boolean(bTime)) return aTime ? -1 : 1;
    if (aTime && bTime && aTime !== bTime) return String(aTime).localeCompare(String(bTime));
    return Number(a.id) - Number(b.id);
  });
  return filtered;
}

function organizerMatchQuery(query = {}) {
  const allowedStatuses = new Set(['waiting_for_players', 'ready', 'in_progress', 'completed']);
  const allowedRoundTypes = new Set(['round_of_256', 'round_of_128', 'round_of_64', 'round_of_32', 'round_of_16', 'quarter_final', 'semi_final', 'final', 'regular_round']);
  const page = Number(query.page);
  const perPage = Number(query.per_page);
  return {
    ...(query.competition_id && /^\d+$/.test(String(query.competition_id)) ? { competition_id: String(query.competition_id) } : {}),
    ...(query.competition_type === 'tournament' || query.competition_type === 'league' ? { competition_type: query.competition_type } : {}),
    ...(allowedStatuses.has(query.status) ? { status: query.status } : {}),
    ...(allowedRoundTypes.has(query.round_type) ? { round_type: query.round_type } : {}),
    ...(query.venue_id === 'unassigned' || /^\d+$/.test(String(query.venue_id || '')) && Number(query.venue_id) > 0 ? { venue_id: String(query.venue_id) } : {}),
    ...(query.schedule_state === 'scheduled' || query.schedule_state === 'unscheduled' ? { schedule_state: query.schedule_state } : {}),
    ...(String(query.search || '').trim() ? { search: String(query.search).trim().slice(0, 100) } : {}),
    page: Number.isInteger(page) && page > 0 ? page : 1,
    per_page: Number.isInteger(perPage) && perPage > 0 ? Math.min(perPage, 50) : 15,
  };
}

function mapAttentionMatch(match, index) {
  const mapped = mapGeneratedMatch(match, index);
  const status = String(match?.status || '').toLowerCase();
  const attentionStatus = ['in_progress', 'inprogress', 'awaiting_score', 'awaitingscore', 'live'].includes(status)
    ? 'awaitingScore'
    : 'notScheduled';
  return { ...mapped, status: attentionStatus };
}

function mapOrganizerDashboard(payload) {
  const items = (section) => Array.isArray(section?.items) ? section.items : [];
  const tournaments = items(payload.tournaments).map((item) => ({
    ...item,
    id: String(item.id),
    title: item.name || '',
    startAt: item.start_date || '',
    cover: item.cover || '',
    location: [item.city, item.country?.name || item.country].filter(Boolean).join(', '),
    joinedPlayers: item.approved_players_count ?? item.registered_players_count ?? null,
    processStatus: item.process_status ?? null,
  }));
  const leagues = items(payload.leagues).map((item) => ({
    ...item,
    id: String(item.id),
    title: item.name || '',
    image: item.cover || '',
    start_date: item.start_date || '',
    region: [item.city, item.country?.name || item.country].filter(Boolean).join(', '),
    players: item.approved_players_count ?? item.registered_players_count ?? null,
  }));
  const tournamentById = new Map(tournaments.map((item) => [item.id, item]));
  const leagueById = new Map(leagues.map((item) => [item.id, item]));
  const requestStatus = (status) => ({
    payment_link_sent: 'paymentSent',
    payment_under_review: 'paymentSent',
    payment_rejected: 'rejected',
  }[status] || status || 'pending');
  const joinRequests = items(payload.join_requests).map((item) => ({
    ...item,
    id: String(item.id),
    playerId: String(item.player_id ?? ''),
    playerName: item.player_name || '',
    competitionId: String(item.competition_id ?? ''),
    competitionTitle: item.competition_name || '',
    type: item.competition_type || 'tournament',
    status: requestStatus(item.status),
    approvalStatus: ['approved', 'rejected'].includes(item.status) ? item.status : null,
    paymentStatus: ['payment_link_sent', 'payment_under_review'].includes(item.status) ? 'payment_sent' : '',
    entryFee: item.entry_fee_amount == null ? '' : new Intl.NumberFormat('en', {
      style: 'currency', currency: item.currency || 'GBP', maximumFractionDigits: 2,
    }).format(Number(item.entry_fee_amount) || 0),
    requestDate: item.created_at || '',
  }));
  const players = items(payload.players).map((item) => ({
    ...item, id: String(item.id), image: item.image || '',
  }));
  const playerById = new Map(players.map((item) => [item.id, item]));
  // The API explicitly labels its local/testing match preview as mock and non-actionable.
  const matches = items(payload.matches).filter((item) => item.is_mock !== true).map((item) => {
    const reason = item.attention_reason || item.status;
    const status = ({ needs_seeding: 'needsSeeding', not_scheduled: 'notScheduled', awaiting_score: 'awaitingScore' })[reason] || reason;
    return {
      ...item,
      id: String(item.id),
      competitionId: String(item.competition_id ?? ''),
      dateTime: item.scheduled_at || '',
      playerIds: [item.player_1?.id, item.player_2?.id].filter((id) => id != null).map(String),
      status,
    };
  }).filter((item) => ['needsSeeding', 'notScheduled', 'awaitingScore'].includes(item.status));
  const venues = items(payload.venues).map((item) => ({ ...item, id: String(item.id) }));
  const upcomingCompetitions = items(payload.upcoming_competitions).map((item) => {
    const id = String(item.id);
    const kind = item.type === 'league' ? 'league' : 'tournament';
    const source = kind === 'league' ? leagueById.get(id) : tournamentById.get(id);
    return {
      ...item,
      id,
      kind,
      title: item.name || source?.title || '',
      cover: item.cover || source?.cover || source?.image || '',
      startAt: item.start_date || source?.startAt || source?.start_date || '',
      location: [item.location?.city, item.location?.country].filter(Boolean).join(', ') || source?.location || source?.region || '',
      joinedPlayers: source?.joinedPlayers ?? source?.players ?? null,
      processStatus: item.process_status ?? source?.processStatus ?? null,
      publicationStatus: item.status || source?.status || '',
    };
  });

  return {
    organizer: {
      ...payload.organizer,
      name: payload.organizer?.name || '',
      logo: payload.organizer?.logo || '',
      established: payload.organizer?.established_at || '',
      competitionCount: payload.statistics?.total_competitions ?? payload.organizer?.competition_count ?? 0,
    },
    statistics: payload.statistics || {},
    tournaments,
    tournamentStatus: Object.fromEntries(tournaments.map((item) => [item.id, item.status || 'draft'])),
    leagues,
    leagueManagement: Object.fromEntries(leagues.map((item) => [item.id, {
      state: item.status || 'draft', startAt: item.start_date,
    }])),
    upcomingCompetitions,
    joinRequests,
    joinRequestPlayers: joinRequests.map((request) => ({
      id: request.playerId,
      name: request.playerName || playerById.get(request.playerId)?.name || '',
      image: playerById.get(request.playerId)?.image || '',
    })),
    joinRequestCompetitions: joinRequests.map((request) => ({
      id: request.competitionId,
      title: request.competitionTitle || tournamentById.get(request.competitionId)?.title || leagueById.get(request.competitionId)?.title || '',
    })),
    players,
    venues,
    matches,
  };
}

export const organizerService = {
  async getMatchScoring(matchId) {
    if (apiConfig.useMockApi) throw new Error('Live match scoring requires the organizer scoring API.');
    const session = getAuthSessionSnapshot();
    const response = await apiClient.get(`/api/organizer/matches/${encodeURIComponent(matchId)}/scoring`, {}, { authenticated: true, token: session.token, session });
    if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object') throw new ApiError(response?.code || 400, response);
    return response.data;
  },
  async updateMatchScore(matchId, score) {
    if (apiConfig.useMockApi) throw new Error('Match score updates require the organizer scoring API.');
    const session = getAuthSessionSnapshot();
    const response = await apiClient.patch(`/api/organizer/matches/${encodeURIComponent(matchId)}/score`, score, { authenticated: true, token: session.token, session });
    if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object') throw new ApiError(response?.code || 400, response);
    return response.data;
  },
  async submitMatchScoreDraft(matchId, draft) {
    if (apiConfig.useMockApi) throw new Error('Live match scoring requires the organizer scoring API.');
    const session = getAuthSessionSnapshot();
    const path = '/api/organizer/matches/' + encodeURIComponent(matchId) + '/score-draft';
    const response = await apiClient.post(path, draft, { authenticated: true, token: session.token, session });
    if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object') throw new ApiError(response?.code || 400, response);
    return response.data;
  },
  async getMatchScoringAccess(matchId) {
    if (apiConfig.useMockApi) throw new Error('Shared match scoring requires the organizer scoring API.');
    const session = getAuthSessionSnapshot();
    const path = '/api/organizer/matches/' + encodeURIComponent(matchId) + '/scoring-access';
    const response = await apiClient.get(path, {}, { authenticated: true, token: session.token, session });
    if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object') throw new ApiError(response?.code || 400, response);
    return response.data;
  },
  async generateMatchScoringAccess(matchId) {
    if (apiConfig.useMockApi) throw new Error('Shared match scoring requires the organizer scoring API.');
    const session = getAuthSessionSnapshot();
    const path = '/api/organizer/matches/' + encodeURIComponent(matchId) + '/scoring-access';
    const response = await apiClient.post(path, {}, { authenticated: true, token: session.token, session });
    if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object') throw new ApiError(response?.code || 400, response);
    return response.data;
  },
  async revokeMatchScoringAccess(matchId) {
    if (apiConfig.useMockApi) throw new Error('Shared match scoring requires the organizer scoring API.');
    const session = getAuthSessionSnapshot();
    const path = '/api/organizer/matches/' + encodeURIComponent(matchId) + '/scoring-access/revoke';
    const response = await apiClient.post(path, {}, { authenticated: true, token: session.token, session });
    if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object') throw new ApiError(response?.code || 400, response);
    return response.data;
  },
  async regenerateMatchScoringAccess(matchId) {
    if (apiConfig.useMockApi) throw new Error('Shared match scoring requires the organizer scoring API.');
    const session = getAuthSessionSnapshot();
    const path = '/api/organizer/matches/' + encodeURIComponent(matchId) + '/scoring-access/regenerate';
    const response = await apiClient.post(path, {}, { authenticated: true, token: session.token, session });
    if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object') throw new ApiError(response?.code || 400, response);
    return response.data;
  },
  async startScoredMatch(matchId, breakerPlayerId) {
    if (apiConfig.useMockApi) throw new Error('Live match scoring requires the organizer scoring API.');
    const session = getAuthSessionSnapshot();
    const response = await apiClient.post(`/api/organizer/matches/${encodeURIComponent(matchId)}/start`, { breaker_player_id: breakerPlayerId }, { authenticated: true, token: session.token, session });
    if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object') throw new ApiError(response?.code || 400, response);
    return response.data;
  },
  async startScoringUnit(matchId) {
    if (apiConfig.useMockApi) throw new Error('Live match scoring requires the organizer scoring API.');
    const session = getAuthSessionSnapshot();
    const response = await apiClient.post(`/api/organizer/matches/${encodeURIComponent(matchId)}/units`, undefined, { authenticated: true, token: session.token, session });
    if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object') throw new ApiError(response?.code || 400, response);
    return response.data;
  },
  async updateScoringUnitScore(matchId, unitId, score) {
    if (apiConfig.useMockApi) throw new Error('Live match scoring requires the organizer scoring API.');
    const session = getAuthSessionSnapshot();
    const response = await apiClient.patch(`/api/organizer/matches/${encodeURIComponent(matchId)}/units/${encodeURIComponent(unitId)}/score`, score, { authenticated: true, token: session.token, session });
    if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object') throw new ApiError(response?.code || 400, response);
    return response.data;
  },
  async recordScoringShot(matchId, unitId, shot) {
    if (apiConfig.useMockApi) throw new Error('Live match scoring requires the organizer scoring API.');
    const session = getAuthSessionSnapshot();
    const response = await apiClient.post(`/api/organizer/matches/${encodeURIComponent(matchId)}/units/${encodeURIComponent(unitId)}/shots`, shot, { authenticated: true, token: session.token, session });
    if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object') throw new ApiError(response?.code || 400, response);
    return response.data;
  },
  async undoScoringShot(matchId, unitId) {
    if (apiConfig.useMockApi) throw new Error('Live match scoring requires the organizer scoring API.');
    const session = getAuthSessionSnapshot();
    const response = await apiClient.post(`/api/organizer/matches/${encodeURIComponent(matchId)}/units/${encodeURIComponent(unitId)}/shots/undo`, undefined, { authenticated: true, token: session.token, session });
    if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object') throw new ApiError(response?.code || 400, response);
    return response.data;
  },
  async completeScoringUnit(matchId, unitId, winnerId, winReason, finishType) {
    if (apiConfig.useMockApi) throw new Error('Live match scoring requires the organizer scoring API.');
    const session = getAuthSessionSnapshot();
    const body = {
      winner_id: Number(winnerId),
      ...(finishType ? { finish_type: finishType } : {}),
      ...(winReason ? { win_reason: winReason } : {}),
    };
    const response = await apiClient.post(`/api/organizer/matches/${encodeURIComponent(matchId)}/units/${encodeURIComponent(unitId)}/complete`, body, { authenticated: true, token: session.token, session });
    if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object') throw new ApiError(response?.code || 400, response);
    return response.data;
  },
  async getTournamentDetails(id, session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) {
      const data = await organizerMockApi.load();
      return data.tournamentDetails?.[id] || null;
    }
    if (!session.token) throw new Error('Sign in is required to load this competition.');
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), TOURNAMENT_DETAILS_TIMEOUT_MS);
    let response;
    try {
      response = await apiClient.get(`/api/organizer/competitions/${encodeURIComponent(id)}`, {}, {
        authenticated: true,
        token: session.token,
        session,
        signal: controller.signal,
      });
    } catch (error) {
      if (error?.name === 'AbortError') throw new Error('Loading tournament details timed out. Please try again.');
      throw error;
    } finally {
      clearTimeout(timeoutId);
    }
    if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object') {
      throw new ApiError(response?.code || 400, response);
    }
    return response.data;
  },
  async getMatchScheduleContext(competitionId, session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) throw new Error('Scheduling requires live competition and venue data from the Organizer API.');
    const id = String(competitionId ?? '');
    if (!id) throw new Error('A competition ID is required to load assigned venues.');
    const detail = await this.getTournamentDetails(id, session);
    const competition = detail?.data?.data || detail?.data || detail;
    if (!competition) throw new Error('This competition could not be found.');
    const assigned = Array.isArray(competition.venues) ? competition.venues : [];
    const assignedIds = assigned.length ? assigned.map((venue) => venue.id).filter((venueId) => venueId != null)
      : (competition.venue_ids || competition.venueIds || []).map((venue) => venue?.id ?? venue).filter((venueId) => venueId != null);
    const venues = await Promise.all(assignedIds.map(async (venueId) => {
      const source = assigned.find((venue) => String(venue.id) === String(venueId)) || (typeof venueId === 'object' ? venueId : { id: venueId });
      const capacity = source.table_count ?? source.tableCount ?? source.tables;
      return capacity != null ? mapVenue(source) : this.getVenueDetails(venueId, session);
    }));
    return { competition, venues: venues.filter((venue) => ![false, 0, '0', 'false'].includes(venue.active)) };
  },
  async getTournamentMatches(id, session = getAuthSessionSnapshot()) {
    const normalizedId = String(id ?? '');
    if (!normalizedId) throw new Error('A competition ID is required to load its matches.');
    if (apiConfig.useMockApi) {
      const data = await organizerMockApi.load();
      const detail = data.tournamentDetails?.[normalizedId] || {};
      return {
        competition: detail,
        matches: (detail.matchManagement?.matches || []).map(mapGeneratedMatch),
      };
    }
    if (!session.token) throw new Error('Sign in is required to load competition matches.');
    const response = await apiClient.get(`/api/organizer/competitions/${encodeURIComponent(normalizedId)}/matches`, {}, {
      authenticated: true,
      token: session.token,
      session,
    });
    if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object') {
      throw new ApiError(response?.code || 400, response);
    }
    const competition = response.data.competition;
    const matches = response.data.matches;
    if (!competition || !Array.isArray(matches)) throw new Error('The competition matches response was invalid.');
    return { competition, matches: matches.map(mapGeneratedMatch) };
  },
  async getAllMatches(query = {}, session = getAuthSessionSnapshot()) {
    const params = organizerMatchQuery(query);
    if (apiConfig.useMockApi) {
      const data = await organizerMockApi.load();
      const allMatches = filterMockOrganizerMatches(data.matches, params);
      const start = (params.page - 1) * params.per_page;
      const matches = allMatches.slice(start, start + params.per_page);
      const totalPages = Math.ceil(allMatches.length / params.per_page);
      return {
        matches,
        pagination: {
          total: allMatches.length,
          count: matches.length,
          perPage: params.per_page,
          currentPage: params.page,
          totalPages,
        },
      };
    }
    if (!session.token) throw new Error('Sign in is required to load Organizer matches.');
    const response = await apiClient.get('/api/organizer/matches', params, {
      authenticated: true,
      token: session.token,
      session,
    });
    if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object') {
      throw new ApiError(response?.code || 400, response);
    }
    const result = response.data;
    if (!Array.isArray(result.data)) throw new Error('The Organizer matches response was invalid.');
    return {
      matches: result.data.map(mapAllOrganizerMatch),
      pagination: {
        total: Number(result.total ?? 0),
        count: Number(result.count ?? result.data.length),
        perPage: Number(result.per_page ?? params.per_page),
        currentPage: Number(result.current_page ?? params.page),
        totalPages: Number(result.total_pages ?? result.last_page ?? 0),
      },
    };
  },
  async getUpcomingMatches({ page = 1, perPage = 15 } = {}, session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) {
      const data = await organizerMockApi.load();
      const matches = Array.isArray(data.matches) ? data.matches : [];
      const start = (page - 1) * perPage;
      return {
        matches: matches.slice(start, start + perPage),
        pagination: { total: matches.length, count: Math.min(perPage, Math.max(0, matches.length - start)), perPage, currentPage: page, totalPages: Math.ceil(matches.length / perPage) },
      };
    }
    if (!session.token) throw new Error('Sign in is required to load upcoming matches.');
    const response = await apiClient.get('/api/organizer/matches/upcoming', { per_page: perPage, page }, {
      authenticated: true,
      token: session.token,
      session,
    });
    if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object') {
      throw new ApiError(response?.code || 400, response);
    }
    const result = response.data;
    if (!Array.isArray(result.data)) throw new Error('The upcoming matches response was invalid.');
    return {
      matches: result.data.map(mapGeneratedMatch),
      pagination: {
        total: Number(result.total ?? 0),
        count: Number(result.count ?? result.data.length),
        perPage: Number(result.per_page ?? perPage),
        currentPage: Number(result.current_page ?? page),
        totalPages: Number(result.total_pages ?? result.last_page ?? 1),
      },
    };
  },
  async getInProgressOrUnscheduledMatches({ page = 1, perPage = 1 } = {}, session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) {
      const data = await organizerMockApi.load();
      const attentionMatches = (data.matches || []).filter((match) => {
        const status = String(match.apiStatus || match.status || '').toLowerCase();
        return ['live', 'inprogress', 'in_progress', 'awaitingscore', 'awaiting_score', 'notscheduled', 'not_scheduled', 'waitingforplayers', 'waiting_for_players'].includes(status);
      });
      const start = (page - 1) * perPage;
      return {
        matches: attentionMatches.slice(start, start + perPage).map((match) => ({
          ...match,
          status: ['live', 'inprogress', 'in_progress', 'awaitingscore', 'awaiting_score'].includes(String(match.apiStatus || match.status || '').toLowerCase()) ? 'awaitingScore' : 'notScheduled',
        })),
        pagination: {
          total: attentionMatches.length,
          count: Math.min(perPage, Math.max(0, attentionMatches.length - start)),
          perPage,
          currentPage: page,
          totalPages: Math.ceil(attentionMatches.length / perPage),
        },
      };
    }
    if (!session.token) throw new Error('Sign in is required to load matches needing attention.');
    const response = await apiClient.get('/api/organizer/matches/in-progress-or-unscheduled', { per_page: perPage, page }, {
      authenticated: true,
      token: session.token,
      session,
    });
    if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object' || !Array.isArray(response.data.data)) {
      throw new ApiError(response?.code || 400, response);
    }
    const result = response.data;
    return {
      matches: result.data.map(mapAttentionMatch),
      pagination: {
        total: Number(result.total ?? 0),
        count: Number(result.count ?? result.data.length),
        perPage: Number(result.per_page ?? perPage),
        currentPage: Number(result.current_page ?? page),
        totalPages: Number(result.total_pages ?? result.last_page ?? 1),
      },
    };
  },
  async updateMatchSchedule(matchId, payload, session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) return organizerMockApi.updateMatchSchedule(matchId, payload);
    if (!session.token) throw new Error('Sign in is required to update a match schedule.');
    if (!Number.isInteger(Number(payload.venue_id)) || Number(payload.venue_id) < 1) throw new Error('Select a valid competition venue.');
    const requestPayload = {
      venue_id: Number(payload.venue_id),
      table_number: Number(payload.table_number),
      scheduled_at: payload.scheduled_at,
      ...(Number.isInteger(Number(payload.duration_minutes)) && Number(payload.duration_minutes) >= 1
        ? { duration_minutes: Number(payload.duration_minutes) }
        : {}),
    };
    const response = await apiClient.put(`/api/organizer/matches/${encodeURIComponent(matchId)}/schedule`, requestPayload, { authenticated: true, token: session.token, session });
    if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object') {
      throw new ApiError(response?.code || 400, response);
    }
    return mapGeneratedMatch(response.data);
  },
  async setMatchWinner(matchId, winnerId, session = getAuthSessionSnapshot()) {
    if (apiConfig.useMockApi) throw new Error('Recording a match winner requires the Organizer API.');
    if (!session.token) throw new Error('Sign in is required to record a match winner.');
    if (matchId == null || !String(matchId)) throw new Error('A match ID is required to record its winner.');
    if (winnerId == null || !String(winnerId)) throw new Error('Select a valid player to record as the winner.');
    const response = await apiClient.put(`/api/organizer/matches/${encodeURIComponent(matchId)}/winner`, {
      winner_id: Number(winnerId),
    }, { authenticated: true, token: session.token, session });
    if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object' || !response.data.match) {
      throw new ApiError(response?.code || 400, response);
    }
    return {
      match: mapGeneratedMatch(response.data.match),
      nextMatch: response.data.next_match ? mapGeneratedMatch(response.data.next_match) : null,
      advancement: response.data.advancement || null,
      nextMatchCreated: Boolean(response.data.next_match_created),
      message: response.message || '',
    };
  },
  async listTournaments(session = getAuthSessionSnapshot(), { page = 1, perPage = 12 } = {}) {
    if (apiConfig.useMockApi) {
      const data = await organizerMockApi.load();
      return {
        items: (data.organizerTournaments || []).map((item) => ({
          ...item,
          organizerStatus: data.organizerTournamentStatus?.[item.id] || 'published',
        })),
        pagination: { total: data.organizerTournaments?.length || 0, currentPage: page, perPage },
      };
    }
    if (!session.token) throw new Error('Sign in is required to load tournaments.');
    const response = await apiClient.get('/api/organizer/competitions', {
      type: 'tournament',
      per_page: perPage,
      page,
    }, { authenticated: true, token: session.token, session });
    const records = response?.data?.data;
    if (response?.success !== 1 || response?.status === 0 || !Array.isArray(records)) {
      throw new ApiError(response?.code || 400, response);
    }
    return {
      items: records.map((item) => {
        const country = typeof item.country === 'string' ? item.country : item.country?.name || '';
        const city = item.city || '';
        const location = [city, country].filter(Boolean).join(', ');
        const primaryVenue = item.primary_venue
          || item.venues?.find((venue) => venue?.id === item.primary_venue_id)
          || item.venues?.[0]
          || null;
        const formatLabels = {
          round_robin: 'Round Robin',
          single_elimination: 'Single Elimination',
          double_elimination: 'Double Elimination',
        };
        const format = formatLabels[item.format] || String(item.format || '').replaceAll('_', ' ');
        const tags = Array.isArray(item.tags) ? item.tags.map((tag) => tag?.name || tag).filter(Boolean) : [];
        const knownFacts = [item.city, item.country?.name || item.country, item.game_type, item.discipline]
          .filter(Boolean)
          .map((value) => String(value).trim().toLocaleLowerCase());
        return {
          id: item.id,
          title: item.name || 'Untitled tournament',
          coverTitle: item.name || '',
          cover: item.cover || '',
          coverTone: 'arena',
          organizerStatus: item.status || 'draft',
          processStatus: item.process_status ?? null,
          startAt: item.start_date || '',
          endAt: item.end_date || '',
          seasonName: item.season_name || '',
          venueName: primaryVenue?.name || '',
          venueLocation: [primaryVenue?.city, typeof primaryVenue?.country === 'string' ? primaryVenue.country : primaryVenue?.country?.name].filter(Boolean).join(', '),
          tags: tags.filter((tag) => !knownFacts.includes(String(tag).trim().toLocaleLowerCase())),
          visibility: item.visibility || '',
          isFeatured: Boolean(item.is_featured),
          location,
          joinedPlayers: item.players_count ?? item.joined_players ?? 0,
          registeredPlayers: item.registered_players ?? item.players_count ?? item.joined_players ?? null,
          approvedPlayers: item.approved_players ?? null,
          maxPlayers: item.max_players ?? 0,
          gameType: item.game_type || '',
          discipline: item.discipline || '',
          format,
          raceTo: item.race_to ?? item.raceTo ?? null,
          rounds: item.rounds ?? null,
          entryFee: item.entry_fee,
          prizePool: item.prize_pool,
          currency: item.currency,
          visibility: item.visibility,
          isFeatured: item.is_featured,
          updatedAt: item.updated_at,
          createdAt: item.created_at || '',
          updatedAt: item.updated_at || '',
        };
      }),
      pagination: response.data,
    };
  },
  async listLeagues(session = getAuthSessionSnapshot(), { page = 1, perPage = 12 } = {}) {
    if (apiConfig.useMockApi) {
      const data = await organizerMockApi.load();
      const items = (data.leagues || []).map((item) => ({
        id: item.id,
        name: item.title || item.name || '',
        organizer: item.organizer || data.organizer?.name || '',
        cover: item.image || item.cover || '',
        seasonName: item.season || item.seasonName || '',
        startDate: item.startDate || '',
        endDate: item.endDate || '',
        venueName: item.venueName || '',
        location: item.location || '',
        gameType: item.gameType || '',
        format: item.format === 'Round Robin' ? 'round-robin' : item.format || '',
        rounds: item.rounds || 0,
        status: item.status || '',
        registeredPlayers: item.players || 0,
        approvedPlayers: item.players || 0,
        maxPlayers: item.maxPlayers || 0,
        discipline: item.discipline || '',
        prizePool: item.prizePool,
        tags: item.tags || [],
        visibility: item.visibility || '',
        isFeatured: Boolean(item.isFeatured),
        updatedAt: item.updatedAt || '',
        entryFee: item.entryFee,
        currency: item.currency || 'GBP',
      }));
      return { items, pagination: { total: items.length, currentPage: page, perPage } };
    }
    if (!session.token) throw new Error('Sign in is required to load leagues.');
    const response = await apiClient.get('/api/organizer/competitions', {
      type: 'league',
      per_page: perPage,
      page,
    }, { authenticated: true, token: session.token, session });
    const records = response?.data?.data;
    if (response?.success !== 1 || response?.status === 0 || !Array.isArray(records)) {
      throw new ApiError(response?.code || 400, response);
    }
    return {
      items: records.map((item) => ({
        id: item.id,
        name: item.name || 'Untitled league',
        organizer: item.organizer?.name || '',
        cover: item.cover || '',
        seasonName: item.season_name || '',
        startDate: item.start_date || '',
        endDate: item.end_date || '',
        venueName: item.primary_venue?.name || '',
        location: [item.city, item.country?.name].filter(Boolean).join(', '),
        gameType: item.game_type || '',
        format: item.format === 'round_robin' ? 'round-robin' : item.format || '',
        rounds: item.rounds ?? 0,
        status: item.status || '',
        registeredPlayers: item.players_count ?? item.registered_players_count ?? null,
        approvedPlayers: item.approved_players_count ?? item.players_count ?? null,
        maxPlayers: item.max_players ?? 0,
        discipline: item.discipline || '',
        prizePool: item.prize_pool,
        tags: Array.isArray(item.tags) ? item.tags : [],
        visibility: item.visibility || '',
        isFeatured: Boolean(item.is_featured),
        updatedAt: item.updated_at || '',
        entryFee: item.entry_fee,
        currency: item.currency || '',
      })),
      pagination: response.data,
    };
  },
  async getProfile(session = getAuthSessionSnapshot()) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), ORGANIZER_PROFILE_TIMEOUT_MS);
      let response;
      try {
        response = await apiClient.get('/api/organizer-profile', {}, {
          authenticated: true,
          token: session.token,
          session,
          signal: controller.signal,
        });
      } catch (error) {
        if (error?.name === 'AbortError') throw new Error('Loading organizer profile timed out. Please try again.');
        throw error;
      } finally {
        clearTimeout(timeoutId);
      }
      if (response?.success !== 1 || response?.status === 0) {
        if (response?.code === 404) return null;
        throw new ApiError(response?.code || 400, response);
      }
      if (!response.data || typeof response.data !== 'object' || Array.isArray(response.data)) {
        throw new Error('The organizer profile response was invalid.');
      }
      return response.data;
    } catch (error) {
      if (error?.status === 404 || error?.payload?.code === 404) return null;
      throw error;
    }
  },
  async saveProfile(changes, session = getAuthSessionSnapshot()) {
    const response = await apiClient.post('/api/organizer-profile', organizerProfileForm(changes), {
      authenticated: true,
      token: session.token,
      session,
    });
    if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object') {
      throw new ApiError(response?.code || 400, response);
    }
    return response.data;
  },
  async listVenues(session = getAuthSessionSnapshot()) {
    const response = await apiClient.get('/api/venues', {}, {
      authenticated: true,
      token: session.token,
      session,
    });
    if (response?.success !== 1 || response?.status === 0 || !Array.isArray(response?.data)) {
      throw new ApiError(response?.code || 400, response);
    }
    return response.data.map(mapVenue);
  },
  async getVenueDetails(id, session = getAuthSessionSnapshot()) {
    const response = await apiClient.get(`/api/venues/${encodeURIComponent(id)}`, {}, {
      authenticated: true,
      token: session.token,
      session,
    });
    if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object') {
      throw new ApiError(response?.code || 400, response);
    }
    return mapVenue(response.data);
  },
  getInitialData() {
    return apiConfig.useMockApi ? organizerMockApi.getInitialData() : null;
  },
  getInitialAgreements() {
    return apiConfig.useMockApi ? organizerMockApi.getInitialAgreements() : null;
  },
  async load({ forceRemote = false } = {}) {
    if (apiConfig.useMockApi && !forceRemote) return organizerMockApi.load();
    const session = getAuthSessionSnapshot();
    if (!session.token) throw new Error('Sign in is required to load the organizer dashboard.');
    const response = await apiClient.get('/api/organizer/dashboard', {}, {
      authenticated: true,
      token: session.token,
      session,
    });
    if (response?.success !== 1 || response?.status === 0 || !response.data || typeof response.data !== 'object' || Array.isArray(response.data)) {
      throw new ApiError(response?.code || 400, response);
    }
    return mapOrganizerDashboard(response.data);
  },
  async loadAgreements() {
    if (apiConfig.useMockApi) return organizerMockApi.loadAgreements();
    throw new Error('Organizer agreements API is not configured.');
  },
  async saveAgreements(agreement) {
    if (apiConfig.useMockApi) return organizerMockApi.saveAgreements(agreement);
    throw new Error('Organizer agreements API is not configured.');
  },
  async updateRequest(id, changes) {
    if (apiConfig.useMockApi) return organizerMockApi.updateRequest(id, changes);
    throw new Error('Organizer API is not configured.');
  },
  async updateMatch(match) {
    if (apiConfig.useMockApi) return organizerMockApi.updateMatch(match);
    throw new Error('Organizer API is not configured.');
  },
  async setTournamentStatus(id, status) {
    if (apiConfig.useMockApi) return organizerMockApi.setTournamentStatus(id, status);
    throw new Error('Organizer API is not configured.');
  },
  async deleteTournament(id) {
    if (apiConfig.useMockApi) return organizerMockApi.deleteTournament(id);
    const session = getAuthSessionSnapshot();
    if (!session.token) throw new Error('Sign in is required to delete tournaments.');
    const response = await apiClient.delete(`/api/competitions/${encodeURIComponent(id)}`, {
      authenticated: true,
      token: session.token,
      session,
    });
    if (response?.success !== 1 || response?.status === 0) throw new ApiError(response?.code || 400, response);
    return { deletedTournamentId: id };
  },
  async deleteLeague(id) {
    if (apiConfig.useMockApi) return organizerMockApi.deleteLeague(id);
    const session = getAuthSessionSnapshot();
    if (!session.token) throw new Error('Sign in is required to delete leagues.');
    const response = await apiClient.delete(`/api/competitions/${encodeURIComponent(id)}`, {
      authenticated: true,
      token: session.token,
      session,
    });
    if (response?.success !== 1 || response?.status === 0) throw new ApiError(response?.code || 400, response);
    return { deletedLeagueId: id };
  },
  async addVenue(venue) {
    const session = getAuthSessionSnapshot();
    const response = await apiClient.post('/api/venues', venueForm(venue), {
      authenticated: true,
      token: session.token,
      session,
    });
    if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object') {
      throw new ApiError(response?.code || 400, response);
    }
    return mapVenue(response.data);
  },
  async updateVenue(venue) {
    const session = getAuthSessionSnapshot();
    const response = await apiClient.post(`/api/venues/${encodeURIComponent(venue.id)}`, venueForm(venue, 'PATCH'), {
      authenticated: true,
      token: session.token,
      session,
    });
    if (response?.success !== 1 || response?.status === 0 || !response?.data || typeof response.data !== 'object') {
      throw new ApiError(response?.code || 400, response);
    }
    return mapVenue(response.data);
  },
  async deleteVenue(id) {
    const session = getAuthSessionSnapshot();
    const response = await apiClient.delete(`/api/venues/${encodeURIComponent(id)}`, {
      authenticated: true,
      token: session.token,
      session,
    });
    if (response?.success !== 1 || response?.status === 0) throw new ApiError(response?.code || 400, response);
    return { deletedVenueId: id };
  },
  async updateTournamentMatches(matches) {
    if (apiConfig.useMockApi) return organizerMockApi.updateTournamentMatches(matches);
    throw new Error('Organizer API is not configured.');
  },
  async updateTournamentMatchManagement(id, matches) {
    if (apiConfig.useMockApi) return organizerMockApi.updateTournamentMatchManagement(id, matches);
    throw new Error('Organizer API is not configured.');
  },
  async generateTournamentMatches(competitionId, matches) {
    if (apiConfig.useMockApi) {
      const generated = await organizerMockApi.updateTournamentMatchManagement(competitionId, matches);
      return { competitionId: String(competitionId), schedule: null, matches: generated.map(mapGeneratedMatch) };
    }
    const session = getAuthSessionSnapshot();
    if (!session.token) throw new Error('Sign in is required to generate tournament matches.');
    const response = await apiClient.post('/api/organizer/matches/generate', {
      competition_id: /^\d+$/.test(String(competitionId)) ? Number(competitionId) : competitionId,
      matches,
    }, { authenticated: true, token: session.token, session });
    if (response?.success !== 1 || response?.status === 0) {
      throw new ApiError(response?.code || 400, response);
    }
    const data = response?.data?.data || response?.data;
    if (!Array.isArray(data?.matches)) throw new Error('The generated matches response was invalid.');
    return {
      competitionId: String(data.competition_id ?? competitionId),
      schedule: data.schedule || null,
      matches: data.matches.map(mapGeneratedMatch),
    };
  },
  async updateRegistrations(registrations) {
    if (apiConfig.useMockApi) return organizerMockApi.updateRegistrations(registrations);
    throw new Error('Organizer API is not configured.');
  },
  async updateTournamentSeedingPlayers(id, players) {
    if (apiConfig.useMockApi) return organizerMockApi.updateTournamentSeedingPlayers(id, players);
    throw new Error('Organizer API is not configured.');
  },
};
