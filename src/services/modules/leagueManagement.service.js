import { apiConfig } from '../api/config';
import { ApiError, apiClient, getAuthSessionSnapshot } from '../api/client';
import { leagueManagementMockApi } from '../../mocks/leagueManagement.mock';
import { normalizeBreakFormat } from '../../constants/competitionForm';
import { approvedDistinctPlayerIds, isWinnerOnlyMatch, leagueGenerationPayload, recordedMatchScore } from '../../utils/leagueFixtures';
import { knownCounts } from '../../utils/knownCounts';

function displayVisibility(value) {
  return ({ public: 'Public', private: 'Private', unlisted: 'Unlisted' })[String(value || '').toLowerCase()] || value || '';
}

function displayPointsSystem(value) {
  if (!value || typeof value !== 'object') return value || '';
  return Object.entries(value)
    .filter(([, points]) => points !== null && points !== undefined && points !== '')
    .map(([outcome, points]) => `${outcome.charAt(0).toUpperCase()}${outcome.slice(1)} = ${points}`)
    .join(', ');
}

function mapCompetitionToLeague(item) {
  const venues = Array.isArray(item.venues) ? item.venues : item.primary_venue ? [item.primary_venue] : [];
  const primaryVenueId = item.primary_venue_id ?? item.primary_venue?.id;
  const documents = (Array.isArray(item.documents) ? item.documents : []).map((document) => ({
    id: document.id,
    name: document.original_filename || document.name || '',
    url: document.url || '',
    size: document.file_size ?? document.size ?? '',
  }));

  return {
    id: item.id,
    type: 'league',
    basic: {
      name: item.name || '',
      organizer: item.organizer?.name || '',
      description: item.description || '',
      discipline: item.discipline || '',
      country: item.country?.name || '',
      countryId: item.country_id ?? item.country?.id ?? '',
      countryCode: item.country?.iso2 || '',
      city: item.city || '',
      visibility: displayVisibility(item.visibility),
      approvalRequired: item.approval_required == null ? null : Boolean(item.approval_required),
      tags: (Array.isArray(item.tags) ? item.tags : []).map((tag) => tag?.name).filter(Boolean),
      cover: item.cover || '',
      coverCrop: null,
    },
    format: {
      gameType: item.game_type || '',
      discipline: item.discipline || '',
      ruleset: item.ruleset || '',
      format: item.format || '',
      maxPlayers: item.max_players ?? '',
      rounds: item.rounds ?? '',
      winConditionType: item.win_condition_type || (item.best_of != null ? 'best_of' : 'race_to'),
      raceTo: item.race_to ?? '',
      bestOf: item.best_of ?? '',
      pointsSystem: displayPointsSystem(item.points_system),
      handicap: Boolean(item.handicap),
      division: item.division || '',
      breakFormat: normalizeBreakFormat(item.break_format),
      registrationType: item.registration_type || '',
      approvalRequired: item.approval_required == null ? null : Boolean(item.approval_required),
      entryFee: item.entry_fee ?? '',
      prizePool: item.prize_pool ?? '',
      currency: item.currency || 'GBP',
      prizeNotes: item.prize_notes || '',
      playerRequirements: item.player_requirements || '',
      rulesSummary: item.rules || '',
    },
    schedule: {
      seasonName: item.season_name || '',
      startDate: item.start_date || '',
      endDate: item.end_date || '',
      registrationStartDate: item.registration_start_date || '',
      registrationDeadline: item.registration_deadline || '',
      matchDays: Array.isArray(item.match_days) ? item.match_days : [],
      estimatedMatchValue: item.estimated_match_value ?? '',
      estimatedMatchType: item.estimated_match_type || '',
      checkInTime: item.check_in_time || '',
      firstMatchTime: item.first_match_time || '',
      lastMatchTime: item.last_match_time || '',
      checkoutTime: item.checkout_time || '',
      timezone: item.timezone || '',
      matchFrequency: item.match_frequency || '',
      breakWeeks: item.break_weeks ?? '',
    },
    venues: venues.map((venue) => ({
      id: venue.id,
      name: venue.name || '',
      image: venue.image || '',
      address: venue.address || '',
      city: venue.city || '',
      country: venue.country?.name || item.country?.name || '',
      lat: venue.latitude ?? null,
      lng: venue.longitude ?? null,
      tables: venue.table_count ?? null,
      primary: String(venue.id) === String(primaryVenueId),
      description: venue.notes || '',
    })),
    additional: {
      contactEmail: item.contact_email || '',
      supportContact: item.support_contact || '',
      streamUrl: item.stream_url || '',
      welcomeMessage: item.welcome_message || '',
      dressType: item.dress_type || '',
      prizeNotes: item.prize_notes || '',
      refundPolicy: item.refund_policy || '',
      playerRequirements: item.player_requirements || '',
      rules: item.rules || '',
      documents,
      socialLinks: Array.isArray(item.social_links) ? item.social_links : [],
      tags: (Array.isArray(item.tags) ? item.tags : []).map((tag) => tag?.name).filter(Boolean),
    },
    confirmed: true,
  };
}

function managementForCompetition(item) {
  const apiStatus = String(item.status || '').toLowerCase();
  const status = apiStatus || 'draft';
  const processStatus = String(item.process_status || '').toLowerCase();
  const isMatchGenerated = item.is_match_generated === true || item.is_match_generated === 1 || item.is_match_generated === '1';
  const hasEntryFee = Number(item.entry_fee) > 0;
  const rawRegistrationCounts = item.registration_status_counts;
  const registrationCounts = knownCounts(rawRegistrationCounts, ['pending', 'payment_link_sent', 'payment_under_review', 'approved', 'rejected', 'payment_rejected', 'total']);
  return {
    id: item.id,
    status,
    processStatus,
    isMatchGenerated,
    hasStarted: item.has_started === true || item.has_started === 1 || item.has_started === '1',
    registrationOpen: typeof item.registration_open === 'boolean' ? item.registration_open : null,
    eligibleApprovedPlayersCount: Number.isFinite(Number(item.eligible_approved_players_count))
      ? Number(item.eligible_approved_players_count)
      : null,
    canGenerateFixtures: item.can_generate_fixtures === true || item.can_generate_fixtures === 1 || item.can_generate_fixtures === '1',
    expectedFixtureRoundCount: item.expected_fixture_round_count == null ? null : Number(item.expected_fixture_round_count),
    expectedFixtureMatchCount: item.expected_fixture_match_count == null ? null : Number(item.expected_fixture_match_count),
    generatedRoundCount: Number(item.generated_round_count ?? 0),
    generatedMatchCount: Number(item.generated_match_count ?? 0),
    configuredRounds: Number(item.rounds || 0),
    registrationCounts: Object.keys(registrationCounts || {}).length ? registrationCounts : null,
    approvedPlayerIds: [],
    registrations: [],
    fixtures: [],
    standings: [],
    registrationsError: '',
    fixturesError: '',
    standingsError: '',
    payment: {
      method: hasEntryFee ? 'manual' : 'not_required',
      paymentUrl: '',
      helperText: hasEntryFee ? 'Payment details are not available.' : 'This league has no entry fee, so player payments are not required.',
    },
    activity: [],
  };
}

function responseData(response, label) {
  if (response?.success !== 1 || response?.status === 0) throw new ApiError(response?.code || 400, response);
  if (!response?.data || typeof response.data !== 'object') throw new Error(`The ${label} response was invalid.`);
  return response.data;
}

function normalizeLeagueRegistration(row) {
  const player = row?.player || {};
  const status = String(row?.status || '').toLowerCase();
  const paymentStatus = status === 'approved' ? 'paid'
    : status === 'payment_link_sent' ? 'payment_sent'
      : status === 'payment_under_review' ? 'payment_sent'
        : status === 'payment_rejected' ? 'payment_rejected'
          : status === 'rejected' ? 'rejected' : 'awaiting_payment';
  return {
    id: String(row?.id ?? ''),
    playerId: String(player.id ?? row?.player_id ?? ''),
    playerName: player.full_name || player.name || '',
    approvalStatus: ['approved', 'rejected'].includes(status) ? status : 'pending',
    paymentStatus,
    registeredAt: row?.created_at || '',
    approvedAt: row?.approved_at || '',
    entryFeeAmount: row?.entry_fee_amount ?? null,
    currency: row?.currency || '',
  };
}

function normalizeLeagueFixture(match) {
  const status = String(match?.status || '').toLowerCase();
  const normalizedStatus = status === 'in_progress' ? 'awaitingScore'
    : status === 'ready' && match?.scheduled_at ? 'scheduled'
      : status === 'ready' ? 'notScheduled'
        : status === 'awaiting_score' ? 'awaitingScore' : status;
  const resultType = isWinnerOnlyMatch(match) ? 'winner_only' : String(match?.result_type || 'none');
  return {
    id: String(match?.id ?? ''),
    matchNumber: Number(match?.match_number ?? 0),
    round: Number(match?.round_number ?? 0),
    roundLabel: `Round ${Number(match?.round_number ?? 0)}`,
    playerIds: [match?.player_1_id, match?.player_2_id].filter((id) => id != null).map(String),
    dateTime: match?.scheduled_at || '',
    venueId: match?.venue_id == null ? null : String(match.venue_id),
    table: match?.table_number || '',
    status: normalizedStatus,
    apiStatus: status,
    score: recordedMatchScore(match),
    resultType,
    winnerId: match?.winner_id == null ? null : String(match.winner_id),
    roundType: match?.round_type || '',
    winnerNextMatchNumber: match?.winner_next_match_number ?? null,
    loserNextMatchNumber: match?.loser_next_match_number ?? null,
    bracketSide: match?.bracket_side ?? null,
    player1SourceMatchId: match?.player_1_source_match_id ?? null,
    player2SourceMatchId: match?.player_2_source_match_id ?? null,
    players: [match?.player_1, match?.player_2].filter(Boolean).map((player) => ({
      id: String(player.id),
      name: player.full_name || player.name || '',
      image: player.image || '',
    })),
    isPlayer2Bye: Boolean(match?.is_player_2_bye),
  };
}

function normalizeLeagueStandings(data) {
  const page = data?.standings;
  if (!page || !Array.isArray(page.data)) throw new Error('The League standings response was invalid.');
  return page.data.map((row) => ({
    position: Number(row.position),
    playerId: String(row.player_id ?? row.player?.id ?? ''),
    name: row.player?.name || row.player?.full_name || '',
    club: row.player?.club?.name || row.player?.club || '',
    played: Number(row.played ?? 0),
    won: Number(row.won ?? 0),
    drawn: Number(row.drawn ?? 0),
    lost: Number(row.lost ?? 0),
    points: Number(row.points ?? 0),
    difference: Number(row.unit_difference ?? 0),
    unitsWon: Number(row.units_won ?? 0),
    unitsLost: Number(row.units_lost ?? 0),
    scoredMatches: Number(row.scored_matches ?? 0),
    unscoredCompletedMatches: Number(row.unscored_completed_matches ?? 0),
    unitStatisticsComplete: row.unit_statistics_complete !== false,
  }));
}

export const leagueManagementService = {
  async load(id, draft) {
    if (apiConfig.useMockApi) {
      const management = await leagueManagementMockApi.get(id, draft);
      return management ? { management, league: draft || null } : null;
    }
    const session = getAuthSessionSnapshot();
    if (!session.token) throw new Error('Sign in is required to load this league.');
    const response = await apiClient.get(`/api/organizer/competitions/${encodeURIComponent(id)}`, {}, {
      authenticated: true,
      token: session.token,
      session,
    });
    if (response?.success !== 1 || response?.status === 0) throw new ApiError(response?.code || 400, response);
    const item = response?.data?.data || response?.data;
    if (!item || typeof item !== 'object' || Array.isArray(item) || String(item.type || '').toLowerCase() !== 'league') {
      throw new Error('The league detail response was invalid.');
    }
    const management = managementForCompetition(item);
    const competitionId = encodeURIComponent(id);
    const fetchRegistrations = async () => {
      const rows = [];
      let page = 1;
      let lastPage = 1;
      do {
        const pageResponse = await apiClient.get(`/api/organizer/competitions/${competitionId}/registrations`, { page, per_page: 50 }, {
          authenticated: true, token: session.token, session,
        });
        const result = responseData(pageResponse, 'League registrations');
        if (!Array.isArray(result.data)) throw new Error('The League registrations response was invalid.');
        rows.push(...result.data.map(normalizeLeagueRegistration));
        page = Number(result.current_page || page);
        lastPage = Number(result.last_page || result.total_pages || page);
        page += 1;
      } while (page <= lastPage);
      return rows;
    };
    const [registrations, matches, standings] = await Promise.allSettled([
      fetchRegistrations(),
      apiClient.get(`/api/organizer/competitions/${competitionId}/matches`, {}, { authenticated: true, token: session.token, session }),
      apiClient.get(`/api/competitions/${competitionId}/standings`, { page: 1, per_page: 50 }, { authenticated: true, token: session.token, session }),
    ]);
    if (registrations.status === 'fulfilled') {
      management.registrations = registrations.value;
      management.approvedPlayerIds = approvedDistinctPlayerIds(registrations.value);
    }
    else management.registrationsError = registrations.reason?.message || 'Unable to load League registrations.';
    if (matches.status === 'fulfilled') {
      const data = responseData(matches.value, 'League matches');
      if (!Array.isArray(data.matches)) management.fixturesError = 'The League matches response was invalid.';
      else {
        management.fixtures = data.matches.map(normalizeLeagueFixture);
        management.matchCount = Number(data.competition?.match_count ?? data.matches.length);
      }
    } else management.fixturesError = matches.reason?.message || 'Unable to load League matches.';
    if (standings.status === 'fulfilled') {
      try { management.standings = normalizeLeagueStandings(responseData(standings.value, 'League standings')); }
      catch (error) { management.standingsError = error.message; }
    } else management.standingsError = standings.reason?.message || 'Unable to load League standings.';
    return { management, league: mapCompetitionToLeague(item) };
  },
  async updateRegistration(id, registration) {
    if (apiConfig.useMockApi) return leagueManagementMockApi.updateRegistration(id, registration);
    throw new Error('League registration management API is not configured.');
  },
  async setRegistrationOpen(id, registrationOpen) {
    if (apiConfig.useMockApi) return leagueManagementMockApi.setRegistrationOpen(id, registrationOpen);
    throw new Error('League registration management API is not configured.');
  },
  async generateFixtures(id, { scheduleMatches = true } = {}) {
    if (apiConfig.useMockApi) throw new Error('Fixture generation requires the Organizer League API.');
    const session = getAuthSessionSnapshot();
    if (!session.token) throw new Error('Sign in is required to generate League fixtures.');
    const generation = leagueGenerationPayload(id, scheduleMatches);
    const competitionId = generation.body.competition_id;
    if (!Number.isInteger(competitionId) || competitionId < 1) throw new Error('A valid League ID is required.');
    const response = await apiClient.post(generation.path, generation.body, {
      authenticated: true,
      token: session.token,
      session,
    });
    const result = responseData(response, 'League fixture generation');
    if (String(result.competition_id) !== String(competitionId) || !Array.isArray(result.matches)) {
      throw new Error('The League fixture generation response was invalid.');
    }
    return {
      ...result,
      fixtures: result.matches.map(normalizeLeagueFixture),
    };
  },
};
