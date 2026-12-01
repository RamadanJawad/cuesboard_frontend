import { tournamentsMockApi } from '../../mocks/tournaments.mock.js';
import { getTournamentDetailContent, legacyTournamentDetail } from '../../mocks/tournamentDetail.mock.js';
import { ApiError, apiClient, getAuthSessionSnapshot } from '../api/client.js';
import { apiConfig } from '../api/config.js';
import { normalizeBilliardsRanking } from '../../utils/playerRankings.js';
import { liveRosterRequiredError } from '../../utils/competitionRoster.js';

function normalizeListResponse(response) {
  if (response?.success === 0 || response?.status === 0) {
    throw new ApiError(response?.code || 400, response);
  }
  const records = Array.isArray(response) ? response : response?.data?.data;
  if (!Array.isArray(records)) throw new Error('The tournaments response was invalid.');
  return records.map(mapPublicTournament);
}

function displayFormat(value) {
  if (!value) return '';
  return value
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function publicStatus(startAt, endAt) {
  const today = new Date().toISOString().slice(0, 10);
  if (endAt && endAt.slice(0, 10) < today) return 'past';
  if (startAt && startAt.slice(0, 10) <= today && (!endAt || endAt.slice(0, 10) >= today)) return 'live';
  return 'upcoming';
}

function mapPublicTournament(item) {
  const startAt = item.start_date || '';
  const endAt = item.end_date || '';
  const country = typeof item.country === 'string' ? item.country : item.country?.name || '';
  const city = item.city || '';

  return {
    id: item.id,
    title: item.name || '',
    description: item.description || '',
    cover: item.cover || '',
    isFeatured: Boolean(item.is_featured),
    organizer: { name: item.organizer?.name || '', logo: item.organizer?.logo || '', countryCode: '', countryName: country },
    countryCode: '',
    playedInCountry: country,
    location: [city, country].filter(Boolean).join(', '),
    startAt,
    endAt,
    registrationDeadline: item.registration_deadline || '',
    gameType: item.game_type || '',
    discipline: item.discipline || '',
    format: displayFormat(item.format),
    raceTo: item.race_to ?? null,
    rounds: item.rounds ?? null,
    joinedPlayers: item.joined_players ?? item.players_count ?? null,
    maxPlayers: item.max_players ?? null,
    entryFee: item.entry_fee ?? null,
    prizePool: item.prize_pool ?? null,
    currency: item.currency || '',
    tags: Array.isArray(item.tags) ? item.tags.map((tag) => typeof tag === 'string' ? tag : tag?.name).filter(Boolean) : [],
    processStatus: item.process_status ?? null,
    status: publicStatus(startAt, endAt),
  };
}

function formatCompetitionMoney(value, currency) {
  if (value == null || value === '') return null;
  const amount = Number(value);
  return Number.isFinite(amount) ? `${amount.toFixed(2)} ${currency || ''}`.trim() : String(value);
}

function mapPublicMatch(match) {
  const player = (value) => value ? {
    id: value.id ?? null,
    name: value.full_name || value.name || '',
    image: value.image || '',
    country: String(value.country?.iso2 || value.country_code || '').toLowerCase(),
    flag: value.country?.flag_emoji || '',
  } : null;
  const player1 = player(match.player_1 || match.player1);
  const player2 = player(match.player_2 || match.player2);
  const score1 = match.player_1_score ?? match.player1_score ?? null;
  const score2 = match.player_2_score ?? match.player2_score ?? null;
  const resultType = match.result_type || 'none';
  const hasRecordedScore = resultType === 'recorded_units'
    && score1 != null && score2 != null;
  const winnerId = match.winner_id ?? match.winnerId ?? null;
  const players = [player1, player2].map((value, index) => value ? {
    ...value,
    winner: winnerId != null && String(value.id) === String(winnerId),
    score: hasRecordedScore ? String(index === 0 ? score1 : score2) : null,
  } : null);
  return {
    ...match,
    id: match.id ?? null,
    matchNumber: match.match_number ?? match.matchNumber ?? null,
    round: match.round_type || match.round || match.round_number || '',
    status: match.status || '',
    scheduledAt: match.scheduled_at || null,
    venueName: match.venue?.name || match.venue_name || '',
    tableNumber: match.table_number ?? null,
    player1,
    player2,
    players,
    score1,
    score2,
    winnerId,
    resultType,
    bracketSide: match.bracket_side || match.bracketSide || '',
  };
}

function mapPublicParticipant(participant) {
  const player = participant?.player || participant;
  if (!player || player.id == null || !(player.full_name || player.name)) return null;
  return {
    id: player.id,
    name: player.full_name || player.name,
    image: player.image || '',
    country: player.country?.name || player.country || '',
    flag: player.country?.flag_emoji || '',
    city: player.city || '',
    internationalRank: player.international_rank ?? null,
    cueRank: player.cue_rank ?? null,
    billiardsRanking: normalizeBilliardsRanking(player.billiards_ranking),
  };
}

async function getAllCompetitionPages(path, options = {}) {
  const all = [];
  let page = 1;
  let totalPages = 1;
  do {
    const response = await apiClient.get(path, { per_page: 50, page }, options);
    if (response?.success !== 1 || response?.status === 0) {
      throw new ApiError(response?.code || 400, response);
    }
    const payload = response.data;
    const rows = Array.isArray(payload) ? payload : payload?.data;
    if (!Array.isArray(rows)) throw new Error('The competition response was invalid.');
    all.push(...rows);
    totalPages = Number(payload?.total_pages ?? payload?.last_page ?? 1) || 1;
    page += 1;
  } while (page <= totalPages);
  return all;
}

async function getAllApprovedCompetitionParticipants(id, options = {}) {
  if (apiConfig.useMockApi) {
    throw liveRosterRequiredError();
  }
  const path = `/api/competitions/${encodeURIComponent(id)}/players`;
  const all = [];
  let page = 1;
  let totalPages = null;
  let expectedTotal = null;
  do {
    const response = await apiClient.get(path, { per_page: 50, page }, options);
    if (response?.success !== 1 || response?.status === 0) {
      throw new ApiError(response?.code || 400, response);
    }
    const pagination = response?.data;
    if (!Array.isArray(pagination?.data)) throw new Error('The participant response was invalid.');
    const responsePage = Number(pagination.current_page);
    const responseTotalPages = Number(pagination.total_pages ?? pagination.last_page);
    const responseTotal = Number(pagination.total);
    const responsePerPage = Number(pagination.per_page);
    const responseCount = Number(pagination.count);
    const expectedTotalPages = Number.isInteger(responseTotal) && responseTotal >= 0
      && Number.isInteger(responsePerPage) && responsePerPage > 0
      ? Math.max(1, Math.ceil(responseTotal / responsePerPage))
      : null;
    if (!Number.isInteger(responsePage) || responsePage !== page
      || !Number.isInteger(responseTotalPages) || responseTotalPages < 1
      || expectedTotalPages === null || responseTotalPages !== expectedTotalPages
      || !Number.isInteger(responseCount) || responseCount !== pagination.data.length) {
      throw new Error('The participant pagination response was incomplete.');
    }
    if (totalPages !== null && totalPages !== responseTotalPages) {
      throw new Error('The participant pagination changed while loading.');
    }
    if (expectedTotal !== null && expectedTotal !== responseTotal) {
      throw new Error('The participant pagination changed while loading.');
    }
    totalPages = responseTotalPages;
    expectedTotal = responseTotal;
    all.push(...pagination.data);
    page += 1;
    if (page > 10001) throw new Error('The participant roster exceeded the supported page limit.');
  } while (page <= totalPages);
  if (all.length !== expectedTotal) throw new Error('The participant roster was incomplete.');

  const seen = new Set();
  all.forEach((row) => {
    const player = row?.player || row;
    const id = player?.id;
    const name = player?.full_name || player?.name;
    if (id == null || !String(name || '').trim()) throw new Error('The participant roster contained an invalid player.');
    const key = String(id);
    if (seen.has(key)) throw new Error('The participant roster contained duplicate players.');
    seen.add(key);
  });
  return all;
}

function mapCompetitionDetail(item) {
  const tournament = mapPublicTournament(item);
  const venue = item.primary_venue || item.venues?.[0] || null;
  const venues = (Array.isArray(item.venues) && item.venues.length ? item.venues : venue ? [venue] : []).map((itemVenue) => {
    const countryName = typeof itemVenue.country === 'string' ? itemVenue.country : itemVenue.country?.name || '';
    return {
      id: itemVenue.id,
      name: itemVenue.name || '',
      address: itemVenue.address || '',
      city: itemVenue.city || '',
      countryName,
      tables: itemVenue.table_count ?? null,
      image: itemVenue.image || '',
      description: itemVenue.description || itemVenue.notes || '',
      lat: itemVenue.latitude == null || itemVenue.latitude === '' ? null : Number(itemVenue.latitude),
      lng: itemVenue.longitude == null || itemVenue.longitude === '' ? null : Number(itemVenue.longitude),
      isPrimary: itemVenue.id != null && itemVenue.id === (item.primary_venue_id ?? item.primary_venue?.id),
    };
  });
  const venueCountry = typeof venue?.country === 'string' ? venue.country : venue?.country?.name || '';
  const venueAddress = [venue?.address, venue?.city, venueCountry].filter(Boolean);
  const rules = typeof item.rules === 'string'
    ? item.rules.split(/\r?\n|•/).map((rule) => rule.trim()).filter(Boolean)
    : Array.isArray(item.rules) ? item.rules : [];
  const formatLines = [
    item.game_type,
    item.race_to != null ? `Race to ${item.race_to}` : '',
    item.ruleset,
  ].filter(Boolean);

  return {
    ...tournament,
    id: item.id,
    action: 'Join Tournament',
    organizer: {
      name: item.organizer?.name || '',
      logo: item.organizer?.logo || '',
      countryCode: item.country?.iso2 || '',
      countryName: tournament.playedInCountry,
    },
    detail: {
      description: item.description || '',
      endAt: item.end_date || '',
      playerCount: item.players_count ?? item.joined_players ?? null,
      maxPlayers: item.max_players ?? null,
      entryFee: formatCompetitionMoney(item.entry_fee, item.currency),
      entryFeeAmount: item.entry_fee == null ? 0 : Number(item.entry_fee) || 0,
      acceptedPaymentMethods: Array.isArray(item.accepted_payment_methods) && item.accepted_payment_methods.length
        ? item.accepted_payment_methods
        : (Number(item.entry_fee) > 0 ? ['online_payment_link'] : []),
      prizePool: formatCompetitionMoney(item.prize_pool, item.currency),
      prizeLabel: item.prize_pool != null ? 'Total Prize Pool' : '',
      winConditionType: item.win_condition_type || '',
      bestOf: item.best_of ?? null,
      ruleset: item.ruleset || '',
      division: item.division || '',
      breakFormat: item.break_format || '',
      handicap: item.handicap ?? null,
      pointsSystem: item.points_system || null,
      visibility: item.visibility || '',
      approvalRequired: item.approval_required ?? null,
      registrationType: item.registration_type || '',
      viewerHasInvitation: item.viewer_has_invitation === true,
      viewerRegistrationEligibility: item.viewer_registration_eligibility || null,
      viewerRegistrationEligibilityProvided: Object.hasOwn(item, 'viewer_registration_eligibility'),
      registrationStartDate: item.registration_start_date || '',
      registrationDeadline: item.registration_deadline || '',
      timezone: item.timezone || '',
      checkInTime: item.check_in_time || '',
      firstMatchTime: item.first_match_time || '',
      lastMatchTime: item.last_match_time || '',
      checkoutTime: item.checkout_time || '',
      playerRequirements: item.player_requirements || '',
      prizeNotes: item.prize_notes || '',
      refundPolicy: item.refund_policy || '',
      dressType: item.dress_type || '',
      welcomeMessage: item.welcome_message || '',
      contactEmail: item.contact_email || '',
      whatsapp: item.whatsapp ?? '',
      supportContact: item.support_contact || '',
      streamUrl: item.stream_url || '',
      socialLinks: Array.isArray(item.social_links) ? item.social_links : [],
      tags: Array.isArray(item.tags) ? item.tags.map((tag) => tag.name).filter(Boolean) : [],
      documents: Array.isArray(item.documents) ? item.documents : [],
      registration: {
        label: item.registration_type === 'open' ? 'Open Registration' : item.registration_type || '',
      },
      format: {
        title: displayFormat(item.format),
        lines: formatLines,
      },
      venue: venue ? {
        name: venue.name || '',
        address: venueAddress,
        image: venue.image || '',
        tables: venue.table_count ?? null,
      } : null,
      venues,
      rules,
      matches: Array.isArray(item.matches) ? item.matches.map(mapPublicMatch) : [],
      participants: Array.isArray(item.participants) ? item.participants.map(mapPublicParticipant).filter(Boolean) : [],
      bracket: item.bracket && typeof item.bracket === 'object' ? item.bracket : null,
      seedPlayers: [],
    },
  };
}

export const tournamentsService = {
  async getLegacyDetail() {
    if (apiConfig.useMockApi) return { ...legacyTournamentDetail };
    return apiClient.get('/tournaments/legacy-cairo-championship');
  },
  async list(filters) {
    if (apiConfig.useMockApi) return tournamentsMockApi.list(filters);
    const response = await apiClient.get('/api/competitions', {
      type: 'tournament',
      per_page: 12,
      page: 1,
    });
    return normalizeListResponse(response);
  },
  async getApprovedParticipants(id) {
    const normalizedId = String(id ?? '');
    if (!normalizedId) throw new Error('A competition ID is required to load its approved participants.');
    const session = getAuthSessionSnapshot();
    const rows = await getAllApprovedCompetitionParticipants(normalizedId, {
      authenticated: true,
      token: session.token,
      session,
    });
    return rows.map((row) => {
      const player = row?.player || row;
      return {
        id: player.id,
        playerId: player.id,
        clientKey: `existing-${player.id}`,
        name: player.full_name || player.name,
        image: player.image || '',
        isPlaceholder: player.is_placeholder === true || player.is_placeholder === 1 || player.is_placeholder === '1',
        kind: 'existing',
      };
    });
  },
  async getById(id) {
    if (apiConfig.useMockApi) {
      const tournament = await tournamentsMockApi.getById(id);
      const mockDetail = getTournamentDetailContent(id);
      const mockEntryFeeAmount = Number(String(tournament?.entryFee || '').replace(/[^\d.]/g, '')) || 0;
      return tournament ? {
        ...tournament,
        organizer: { logo: '', ...(tournament.organizer || {}) },
        detail: {
          socialLinks: [],
          documents: [],
          entryFeeAmount: mockEntryFeeAmount,
          approvalRequired: mockEntryFeeAmount > 0,
          ...(mockDetail || {}),
        },
      } : null;
    }
    const response = await apiClient.get(`/api/competitions/${encodeURIComponent(id)}`);
    if (response?.success !== 1 || response?.status === 0) {
      throw new ApiError(response?.code || 400, response);
    }
    const competition = response?.data;
    if (!competition || String(competition.id) !== String(id) || competition.type !== 'tournament') return null;
    const [matchRows, participantRows] = await Promise.all([
      getAllCompetitionPages(`/api/competitions/${encodeURIComponent(id)}/matches`, { token: '' }),
      getAllApprovedCompetitionParticipants(id, { token: '' }),
    ]);
    const mapped = mapCompetitionDetail({
      ...competition,
      matches: matchRows,
      participants: participantRows,
    });
    mapped.detail.matches = matchRows.map(mapPublicMatch);
    mapped.detail.participants = participantRows.map(mapPublicParticipant).filter(Boolean);
    mapped.detail.playerCount = mapped.detail.participants.length;
    return mapped;
  },
  async getPublicBracketCompetition(id) {
    if (apiConfig.useMockApi) return null;
    const normalizedId = String(id ?? '');
    if (!normalizedId) throw new Error('A tournament ID is required to load its public bracket.');
    const response = await apiClient.get(`/api/competitions/${encodeURIComponent(normalizedId)}`, {}, { token: '' });
    if (response?.success !== 1 || response?.status === 0) {
      throw new ApiError(response?.code || 400, response);
    }
    const item = response?.data;
    if (!item || String(item.id) !== normalizedId || item.type !== 'tournament') return null;
    return {
      id: item.id,
      name: item.name || '',
      status: item.status || '',
      visibility: item.visibility || '',
      format: displayFormat(item.format),
      gameType: item.game_type || '',
      discipline: item.discipline || '',
      updatedAt: item.updated_at || '',
    };
  },
  async getPublicBracketMatches(id) {
    if (apiConfig.useMockApi) return [];
    const normalizedId = String(id ?? '');
    if (!normalizedId) throw new Error('A tournament ID is required to load its public bracket.');
    const rows = await getAllCompetitionPages(
      `/api/competitions/${encodeURIComponent(normalizedId)}/matches`,
      { token: '' },
    );
    return rows.map(mapPublicMatch);
  },
};
