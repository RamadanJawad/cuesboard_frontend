import { leagueDetailsMockApi } from '../../mocks/leagueDetails.mock';
import { ApiError, apiClient } from '../api/client';
import { apiConfig } from '../api/config';
import { getLeagueMatchQuery, LEAGUE_MATCHES_PER_PAGE } from '../../utils/leagueMatches';
import { mapLeagueMatch as mapFixture, mapLeaguePlayer as mapPlayer } from '../../utils/leagueMatchApi';
export { mapFixture };

const localPage = (items, page, perPage) => ({
  items: items.slice((page - 1) * perPage, page * perPage),
  pagination: { total: items.length, perPage, currentPage: page, totalPages: Math.max(1, Math.ceil(items.length / perPage)) },
});

function payloadData(response, resource) {
  if (response?.success === 0 || response?.status === 0) throw new ApiError(response?.code || 400, response);
  const payload = response?.data;
  if (!payload || !Array.isArray(payload.data)) throw new Error(`The League ${resource} response was invalid.`);
  return payload;
}

function mapPage(payload, mapItem, requestedPage, requestedPerPage) {
  return {
    items: payload.data.map(mapItem).filter(Boolean),
    pagination: {
      total: Number(payload.total ?? payload.data.length),
      perPage: Number(payload.per_page ?? requestedPerPage),
      currentPage: Number(payload.current_page ?? requestedPage),
      totalPages: Number(payload.total_pages ?? payload.last_page ?? 1),
    },
  };
}

function displayFormat(value) {
  if (!value) return '';
  return value.split('_').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(' ');
}

function publicCopy(value) {
  const text = typeof value === 'string' ? value.trim() : '';
  return /\b(?:lorem\s+ipsum|dummy text)\b/i.test(text) ? '' : text;
}

function pointsSystemLabel(value) {
  if (!value || typeof value !== 'object') return value || '';
  return Object.entries(value)
    .filter(([, points]) => points !== null && points !== undefined && points !== '')
    .map(([outcome, points]) => `${outcome} = ${points}`)
    .join(', ');
}

function mapPublicLeagueDetail(item) {
  const country = item.country && typeof item.country === 'object' ? item.country : {};
  const countryName = country.name || (typeof item.country === 'string' ? item.country : '');
  const countryCode = country.iso2?.toLowerCase() || '';
  const venues = Array.isArray(item.venues) ? item.venues : [];
  const primaryVenue = item.primary_venue
    || venues.find((venue) => String(venue.id) === String(item.primary_venue_id))
    || venues[0]
    || null;
  const venueRecords = primaryVenue
    ? [primaryVenue, ...venues.filter((venue) => String(venue.id) !== String(primaryVenue.id))]
    : venues;
  const normalizedVenues = venueRecords.map((venue) => {
    const primaryRecord = primaryVenue && (
      String(venue.id) === String(primaryVenue.id)
      || (!venue.id && venue.name && venue.name === primaryVenue.name)
    ) ? primaryVenue : {};
    return {
      id: venue.id,
      name: venue.name || '',
      city: venue.city || '',
      country: venue.country?.name || primaryRecord.country?.name || countryName,
      address: venue.address || primaryRecord.address || '',
      lat: venue.latitude ?? venue.lat ?? primaryRecord.latitude ?? primaryRecord.lat ?? null,
      lng: venue.longitude ?? venue.lng ?? primaryRecord.longitude ?? primaryRecord.lng ?? null,
      tables: venue.table_count ?? venue.tables ?? primaryRecord.table_count ?? primaryRecord.tables ?? null,
      description: publicCopy(venue.notes || venue.description || primaryRecord.notes || primaryRecord.description),
      image: venue.image || primaryRecord.image || '',
    };
  });
  const points = pointsSystemLabel(item.points_system);
  const normalizeTime = (value) => typeof value === 'string' ? value.replace(/^(\d{1,2}:\d{2}):\d{2}$/, '$1') : '';
  const firstMatch = normalizeTime(item.first_match_time);
  const lastMatch = normalizeTime(item.last_match_time);
  const registrationType = String(item.registration_type || '').toLowerCase() === 'open' ? 'Open Registration'
    : String(item.registration_type || '').toLowerCase() === 'invite_only' ? 'Invite Only'
      : displayFormat(item.registration_type);
  const processStatus = item.process_status || '';
  const gameAndDiscipline = [item.game_type, item.discipline].filter((value, index, values) => value && values.indexOf(value) === index).join(' · ');
  const today = new Date().toISOString().slice(0, 10);
  const registrationWindowOpen = (!item.registration_start_date || item.registration_start_date.slice(0, 10) <= today)
    && (!item.registration_deadline || item.registration_deadline.slice(0, 10) >= today);
  const registrationOpen = processStatus === 'waiting_registration'
    && String(item.registration_type || '').toLowerCase() === 'open'
    && registrationWindowOpen;
  const documents = (Array.isArray(item.documents) ? item.documents : []).map((document) => ({
    id: document.id,
    name: document.original_filename || document.name || '',
    url: document.url || '',
    size: document.file_size ?? document.size ?? '',
    type: document.mime_type || document.file_type || document.type || '',
  }));

  return {
    id: item.id,
    type: item.type || '',
    name: item.name || '',
    coverImage: item.cover || '',
    tagline: publicCopy(item.description),
    official: Boolean(item.is_official),
    countryCode,
    processStatus,
    status: processStatus,
    startDate: item.start_date || '',
    endDate: item.end_date || '',
    location: [item.city || '', countryName].filter(Boolean).join(', '),
    country: countryName,
    venueSummary: primaryVenue?.name || '',
    playerCount: item.approved_players_count ?? null,
    maxPlayers: item.max_players ?? null,
    format: displayFormat(item.format),
    rounds: item.rounds ?? null,
    gameType: gameAndDiscipline,
    discipline: item.discipline || '',
    entryFee: item.entry_fee ?? null,
    prizePool: item.prize_pool ?? null,
    currency: item.currency || '',
    approvalRequired: typeof item.approval_required === 'boolean' ? item.approval_required : null,
    acceptedPaymentMethods: Array.isArray(item.accepted_payment_methods) && item.accepted_payment_methods.length
      ? item.accepted_payment_methods
      : (Number(item.entry_fee) > 0 ? ['online_payment_link'] : []),
    registrationType,
    registrationTypeValue: String(item.registration_type || '').toLowerCase(),
    viewerHasInvitation: item.viewer_has_invitation === true,
    viewerRegistrationEligibility: item.viewer_registration_eligibility || null,
    viewerRegistrationEligibilityProvided: Object.hasOwn(item, 'viewer_registration_eligibility'),
    registrationOpen,
    organizer: {
      name: item.organizer?.name || '',
      country: countryName,
      flag: countryCode,
      logo: item.organizer?.logo || '',
    },
    overview: {
      venues: normalizedVenues,
      schedule: {
        seasonName: item.season_name || '',
        startDate: item.start_date || '',
        endDate: item.end_date || '',
        matchDays: Array.isArray(item.match_days) ? item.match_days : [],
        matchStartTime: firstMatch,
        matchTimes: [firstMatch, lastMatch].filter(Boolean),
        firstMatchTime: firstMatch,
        lastMatchTime: lastMatch,
        checkInTime: normalizeTime(item.check_in_time),
        checkoutTime: normalizeTime(item.checkout_time),
        timezone: item.timezone || '',
        frequency: item.match_frequency || '',
        breakWeeks: item.break_weeks ?? null,
      },
      format: {
        gameType: item.game_type || '',
        discipline: item.discipline || '',
        leagueFormat: displayFormat(item.format),
        rounds: item.rounds ?? null,
        ruleset: item.ruleset || '',
        raceTo: item.race_to ?? null,
        bestOf: item.best_of ?? null,
        winConditionType: item.win_condition_type || '',
        pointsSystem: points,
        pointsSystemValues: item.points_system ?? null,
        maxPlayers: item.max_players ?? null,
        breakFormat: displayFormat(item.break_format),
        division: item.division || '',
        handicap: typeof item.handicap === 'boolean' ? item.handicap : null,
        dressType: item.dress_type || '',
        registrationType,
        joinApproval: typeof item.approval_required === 'boolean'
          ? (item.approval_required ? 'Organizer approval required' : 'Automatic approval')
          : '',
        rulesSummary: publicCopy(item.rules),
      },
      additionalDetails: {
        entryFee: item.entry_fee ?? null,
        prizePool: item.prize_pool ?? null,
        currency: item.currency || '',
        prizeNote: publicCopy(item.prize_notes),
        visibility: item.visibility || '',
        welcomeMessage: publicCopy(item.welcome_message),
        notes: publicCopy(item.welcome_message),
        socialLinks: Array.isArray(item.social_links) ? item.social_links : [],
        email: item.contact_email || '',
        supportContact: publicCopy(item.support_contact),
        streamUrl: item.stream_url || '',
        documents,
        tags: (Array.isArray(item.tags) ? item.tags : []).map((tag) => tag?.name).filter(Boolean),
        dressType: item.dress_type || '',
        refundPolicy: publicCopy(item.refund_policy),
        playerRequirements: publicCopy(item.player_requirements),
        contactEmail: item.contact_email || '',
      },
      registration: {
        type: registrationType,
        approval: typeof item.approval_required === 'boolean'
          ? (item.approval_required ? 'Organizer approval required' : 'Automatic approval')
          : '',
        approvalRequired: typeof item.approval_required === 'boolean' ? item.approval_required : null,
        open: registrationOpen,
        opensAt: item.registration_start_date || '',
        closesAt: item.registration_deadline || '',
        maxPlayers: item.max_players ?? null,
      },
      standings: [],
      rules: publicCopy(item.rules),
      notes: publicCopy(item.welcome_message),
      documents,
    },
    players: [],
    standings: [],
    matches: [],
  };
}

function mapStanding(row) {
  const player = mapPlayer(row.player);
  if (!player) return null;
  return {
    id: row.player_id ?? player.id,
    playerId: row.player_id ?? player.id,
    rank: row.position ?? null,
    name: player.name,
    image: player.image,
    city: player.city,
    country: player.country,
    countryCode: player.countryCode,
    flag: player.flag,
    played: row.played ?? null,
    wins: row.won ?? null,
    losses: row.lost ?? null,
    points: row.points ?? null,
    unitsWon: row.units_won ?? null,
    unitsLost: row.units_lost ?? null,
    unitDifference: row.unit_difference ?? null,
    scoredMatches: row.scored_matches ?? null,
    unscoredCompletedMatches: row.unscored_completed_matches ?? 0,
    unitStatisticsComplete: row.unit_statistics_complete ?? null,
  };
}

function normalizeDetail(response) {
  if (response?.success === 0 || response?.status === 0) throw new ApiError(response?.code || 400, response);
  const record = response?.data?.data || response?.data;
  if (!record || typeof record !== 'object' || Array.isArray(record)) throw new Error('The League details response was invalid.');
  if ((record.type && record.type !== 'league') || (record.format && record.format !== 'round_robin')) {
    throw new Error('This page is available only for Round Robin Leagues.');
  }
  return mapPublicLeagueDetail(record);
}

async function getPage(id, resource, params, mapItem) {
  const response = await apiClient.get(`/api/competitions/${encodeURIComponent(id)}/${resource}`, params);
  const payload = payloadData(response, resource);
  return mapPage(payload, mapItem, params.page, params.per_page);
}

async function getMatchPage(id, { page = 1, perPage = LEAGUE_MATCHES_PER_PAGE, roundNumber = null } = {}) {
  if (apiConfig.useMockApi) {
    const league = await leagueDetailsMockApi.get(id);
    let matchNumber = 0;
    const matches = (league.matches || []).flatMap((round) => (round.matches || []).map((row, index) => {
      matchNumber += 1;
      const player1 = league.players?.[row[0]];
      const player2 = league.players?.[row[1]];
      const score = String(row[6] || '').split(/[–-]/).map((value) => value.trim());
      const completed = row[5] === 'completed';
      return {
        id: `${round.roundNumber}-${index + 1}`,
        matchNumber,
        roundNumber: Number(round.roundNumber),
        status: row[5] === 'upcoming' ? 'ready' : row[5],
        player1: player1 ? { id: player1.id, name: player1.name, image: player1.image || '', city: player1.city || '', country: { name: player1.country || '', iso2: player1.countryCode || '' } } : null,
        player2: player2 ? { id: player2.id, name: player2.name, image: player2.image || '', city: player2.city || '', country: { name: player2.country || '', iso2: player2.countryCode || '' } } : null,
        player1Id: player1?.id ?? null,
        player2Id: player2?.id ?? null,
        winnerId: null,
        hasRecordedScore: completed && score.length === 2,
        resultType: completed && score.length === 2 ? 'recorded_units' : 'none',
        score1: completed && score.length === 2 ? Number(score[0]) : null,
        score2: completed && score.length === 2 ? Number(score[1]) : null,
        scheduledAt: round.date && row[2] ? `${round.date}T${row[2]}:00` : null,
        timezone: '',
        venueName: row[3] || '',
        venueCity: '',
        tableNumber: row[4] || null,
      };
    }));
    const scopedMatches = roundNumber == null
      ? matches
      : matches.filter((match) => Number(match.roundNumber) === Number(roundNumber));
    return localPage(scopedMatches, page, perPage);
  }

  const params = getLeagueMatchQuery({ page, perPage, roundNumber });
  const response = await apiClient.get(`/api/competitions/${encodeURIComponent(id)}/matches`, params);
  const payload = payloadData(response, 'matches');
  return mapPage(payload, mapFixture, page, perPage);
}

export const leagueDetailsService = {
  async get(id) {
    if (apiConfig.useMockApi) return leagueDetailsMockApi.get(id);
    return normalizeDetail(await apiClient.get(`/api/competitions/${encodeURIComponent(id)}`));
  },
  async standings(id, { page = 1, perPage = 20 } = {}) {
    if (apiConfig.useMockApi) {
      const league = await leagueDetailsMockApi.get(id);
      const rows = (league.standings || []).map((row) => ({
        id: row.id,
        playerId: row.id,
        rank: row.rank,
        name: row.name,
        image: row.image || '',
        played: row.played,
        wins: row.wins,
        losses: row.losses,
        points: row.points,
        unitsWon: row.unitsWon ?? null,
        unitsLost: row.unitsLost ?? null,
        unitDifference: row.difference ?? null,
        scoredMatches: null,
        unscoredCompletedMatches: 0,
        unitStatisticsComplete: true,
      }));
      return localPage(rows, page, perPage);
    }
    const response = await apiClient.get(`/api/competitions/${encodeURIComponent(id)}/standings`, { page, per_page: perPage });
    if (response?.success === 0 || response?.status === 0) throw new ApiError(response?.code || 400, response);
    const payload = response?.data?.standings;
    if (!payload || !Array.isArray(payload.data)) throw new Error('The League standings response was invalid.');
    return mapPage(payload, mapStanding, page, perPage);
  },
  matches(id, params = {}) {
    return getMatchPage(id, params);
  },
  async allMatches(id, { roundNumber = null, firstPage: seededFirstPage = null } = {}) {
    const firstPage = seededFirstPage || await getMatchPage(id, { page: 1, perPage: LEAGUE_MATCHES_PER_PAGE, roundNumber });
    const matchesById = new Map(firstPage.items.map((match) => [String(match.id), match]));

    for (let page = firstPage.pagination.currentPage + 1; page <= firstPage.pagination.totalPages; page += 1) {
      const result = await getMatchPage(id, { page, perPage: LEAGUE_MATCHES_PER_PAGE, roundNumber });
      for (const match of result.items) matchesById.set(String(match.id), match);
    }

    const items = [...matchesById.values()];
    if (items.length !== firstPage.pagination.total) {
      throw new Error('The complete League fixture list could not be loaded. Please retry.');
    }

    return { items, pagination: firstPage.pagination };
  },
  async players(id, { page = 1, perPage = 20 } = {}) {
    if (apiConfig.useMockApi) {
      const league = await leagueDetailsMockApi.get(id);
      const players = (league.players || []).map((player) => ({
        id: player.id,
        name: player.name,
        image: player.image || '',
        city: player.city || '',
        country: player.country || '',
        countryCode: player.countryCode || '',
        flag: '',
        internationalRank: null,
        cueRank: null,
      }));
      return localPage(players, page, perPage);
    }
    return getPage(id, 'players', { page, per_page: perPage }, mapPlayer);
  },
};
