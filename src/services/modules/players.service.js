import { apiConfig } from '../api/config.js';
import { ApiError, apiClient } from '../api/client.js';
import { authService } from './auth.service.js';
import { playersMockApi } from '../../mocks/players.mock.js';
import { normalizeBilliardsRanking } from '../../utils/playerRankings.js';
import {
  buildCompetitionHistoryQuery,
  buildMatchHistoryQuery,
  HISTORY_PAGE_SIZE,
  mapHistoryCompetition,
  mapHistoryMatch,
  normalizeHistoryPage,
  normalizeHistorySummary,
} from '../../utils/playerHistory.js';

function mapPublicPlayer(item) {
  const socialLinks = item.social_links || {};
  const countryObject = item.country && typeof item.country === 'object' ? item.country : {};
  const country = typeof item.country === 'string' ? item.country : countryObject.name || '';
  const bio = typeof item.bio === 'string' ? item.bio : '';
  const rank = (value) => value == null ? null : Number(value);
  const count = (value) => {
    if (value == null || value === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  };

  return {
    id: item.id,
    name: item.full_name || '',
    image: item.image || '',
    coverImage: item.cover || item.cover_image || '',
    country,
    countryId: countryObject.id ?? item.country_id ?? null,
    countryCode: (item.country_code || countryObject.iso2 || '').toLowerCase(),
    countryFlagEmoji: countryObject.flag_emoji || '',
    city: item.city || '',
    bio: Array.from(bio).length === 160 && !bio.endsWith('...') ? `${bio}...` : bio,
    playingStatus: normalizeProfileStatus(item.playing_status),
    socialLinks: {
      website: socialLinks.website || '',
      facebook: socialLinks.facebook || '',
      instagram: socialLinks.instagram || '',
      youtube: socialLinks.youtube || '',
    },
    tournaments: count(item.tournaments),
    leagues: count(item.leagues),
    wins: count(item.wins),
    losses: count(item.loses),
    internationalRank: rank(item.international_rank),
    cueArenaRank: rank(item.cue_rank),
    billiardsRanking: normalizeBilliardsRanking(item.billiards_ranking),
    rankingsAvailable: item.rankings_available === true,
    statisticsAvailable: item.statistics_available === true,
    verified: item.verified === true,
    gender: item.gender || '',
    lastActiveDays: null,
    profileRoute: `/players/${item.id}`,
  };
}

function numberOrNull(value) {
  if (value == null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function mapPublicProfile(item) {
  const player = mapPublicPlayer(item);
  const disciplineRows = item.disciplines ?? item.preferred_disciplines;
  const disciplines = Array.isArray(disciplineRows)
    ? disciplineRows.map((discipline) => typeof discipline === 'string' ? discipline : discipline?.name || '').filter(Boolean)
    : [];

  return {
    ...player,
    heroImage: item.cover || item.cover_image || '',
    coverImage: item.cover || item.cover_image || '',
    imagePosition: 'center',
    age: numberOrNull(item.age),
    playingHand: item.playing_hand || '',
    membershipLevel: String(item.playing_status || '').replace(/[-_]/g, ' ').toUpperCase(),
    quote: item.quote || '',
    disciplines,
    wins: numberOrNull(item.wins),
    losses: numberOrNull(item.loses ?? item.losses),
  };
}

function normalizePublicPlayerList(response) {
  if (response?.success === 0 || response?.status === 0) {
    throw new ApiError(response?.code || 400, response);
  }
  const payload = response?.data;
  if (!Array.isArray(payload?.data)) throw new Error('The players response was invalid.');
  const total = Number(payload.total ?? payload.count ?? payload.data.length);
  const perPage = Number(payload.per_page ?? payload.data.length) || 1;
  const currentPage = Number(payload.current_page ?? 1) || 1;
  const totalPages = Number(payload.total_pages ?? payload.last_page ?? Math.ceil(total / perPage)) || 1;
  return {
    items: payload.data.map(mapPublicPlayer),
    stats: {
      totalPlayers: total,
      countries: null,
      activeInLeagues: null,
      cueArenaRanked: null,
    },
    pagination: {
      total,
      count: Number(payload.count ?? payload.data.length),
      perPage,
      currentPage,
      totalPages,
      lastPage: Number(payload.last_page ?? totalPages),
    },
  };
}

function normalizeProfileStatus(value) {
  return ({
    pro: 'professional',
    'semi-pro': 'semiProfessional',
    semi_professional: 'semiProfessional',
    prefer_not_to_say: 'preferNotToSay',
  })[value] || value || '';
}

function apiPlayingStatus(value) {
  return ({ professional: 'pro', semiProfessional: 'semi-pro' })[value] || value || '';
}

function createPlayerProfileForm(changes) {
  const form = new FormData();
  const fields = {
    _method: 'PUT',
    full_name: changes.name,
    country_id: changes.countryId,
    city: changes.city,
    playing_status: apiPlayingStatus(changes.playingStatus),
    birthdate: changes.birthDate,
    gender: changes.gender === 'preferNotToSay' ? 'prefer_not_to_say' : changes.gender,
    bio: changes.bio,
    website: changes.socialLinks?.website,
    facebook: changes.socialLinks?.facebook,
    instagram: changes.socialLinks?.instagram,
    youtube: changes.socialLinks?.youtube,
  };
  Object.entries(fields).forEach(([key, value]) => form.append(key, value == null ? '' : String(value)));
  if (typeof File !== 'undefined' && changes.imageFile instanceof File) form.append('image', changes.imageFile);
  if (typeof File !== 'undefined' && changes.coverFile instanceof File) form.append('cover', changes.coverFile);
  return form;
}

function mapPlayerProfile(data, changes) {
  const { imageFile, coverFile, ...profileChanges } = changes;
  const socialLinks = data.social_links || {};
  const image = data.image || (imageFile ? '' : changes.image || '');
  const cover = data.cover || (coverFile ? '' : changes.coverImage || '');
  return {
    ...profileChanges,
    id: data.id ?? changes.id,
    userId: data.user_id ?? changes.userId,
    name: data.full_name ?? changes.name,
    countryId: data.country_id ?? changes.countryId,
    country: changes.country || '',
    countryCode: changes.countryCode || '',
    countryFlagEmoji: changes.countryFlagEmoji || '',
    city: data.city ?? changes.city,
    playingStatus: normalizeProfileStatus(data.playing_status ?? changes.playingStatus),
    birthDate: data.birthdate ?? changes.birthDate,
    gender: normalizeProfileStatus(data.gender ?? changes.gender),
    bio: data.bio ?? changes.bio,
    internationalRank: data.international_rank ?? changes.internationalRank ?? null,
    cueArenaRank: data.cue_rank ?? changes.cueArenaRank ?? null,
    billiardsRanking: normalizeBilliardsRanking(data.billiards_ranking ?? changes.billiardsRanking),
    socialLinks: {
      website: socialLinks.website ?? changes.socialLinks?.website ?? '',
      facebook: socialLinks.facebook ?? changes.socialLinks?.facebook ?? '',
      instagram: socialLinks.instagram ?? changes.socialLinks?.instagram ?? '',
      youtube: socialLinks.youtube ?? changes.socialLinks?.youtube ?? '',
    },
    image,
    heroImage: cover,
    coverImage: cover,
    profileSetup: false,
  };
}

function countValue(value) {
  if (value == null || value === '') return null;
  const count = Number(value);
  return Number.isFinite(count) && count >= 0 ? count : null;
}

function normalizeCurrentPlayerDashboard(response) {
  const account = response?.data;
  if (!account || typeof account !== 'object' || Array.isArray(account)) {
    throw new Error('The account profile response was invalid.');
  }

  // /api/profile can include an organizer without a player. Never use organizer
  // fields as player data; render the account name and sensible player defaults.
  const data = account.player && typeof account.player === 'object' && !Array.isArray(account.player)
    ? account.player
    : {};
  const player = mapPublicPlayer(data);
  player.id = data.id ?? account.id ?? null;
  player.name = data.full_name || account.name || 'Player';
  player.userId = data.user_id ?? account.id ?? null;
  player.countryId = data.country_id ?? null;
  player.coverImage = data.cover || '';
  player.heroImage = data.cover || '';
  player.imagePosition = 'center';
  player.birthDate = data.birthdate || '';
  player.socialLinks = {
    website: data.social_links?.website || '',
    facebook: data.social_links?.facebook || '',
    instagram: data.social_links?.instagram || '',
    youtube: data.social_links?.youtube || '',
  };
  player.losses = countValue(data.loses);
  player.membershipLevel = String(data.playing_status || 'player').replace(/[-_]/g, ' ').toUpperCase();
  player.rankingsAvailable = data.rankings_available === true;
  player.statisticsAvailable = data.statistics_available === true;
  player.verified = data.verified === true;
  player.disciplines = [];
  player.profileSetup = false;

  const internationalRank = countValue(data.international_rank);
  const cueArenaRank = countValue(data.cue_rank);
  const billiardsRanking = normalizeBilliardsRanking(data.billiards_ranking);
  const joinedTournaments = countValue(data.tournaments);
  const activeLeagues = countValue(data.leagues);
  const wins = countValue(data.wins);

  return {
    player,
    rankings: {
      international: { rank: internationalRank, change: 0 },
      cueArena: { rank: cueArenaRank, change: 0 },
      billiards: { rank: billiardsRanking },
    },
    stats: {
      joinedTournaments,
      activeLeagues,
      pendingJoinRequests: null,
      upcomingMatches: null,
      wins,
      recentForm: null,
    },
    joinRequests: [],
    upcomingCompetitions: [],
    recentMatches: [],
  };
}

export const playersService = {
  async list({ page = 1, perPage = 12, search = '', countryId = '', gender = '', internationalRankMin = '', internationalRankMax = '', cueRankMin = '', cueRankMax = '' } = {}) {
    if (apiConfig.useMockApi) {
      const [allItems, stats] = await Promise.all([playersMockApi.list(), playersMockApi.stats()]);
      const filteredItems = allItems.filter((player) => {
        const internationalRank = Number(player.internationalRank) || 0;
        const cueRank = Number(player.cueArenaRank) || 0;
        return (!search || player.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()))
          && (!countryId || String(player.countryId || '') === String(countryId))
          && (!gender || player.gender === gender)
          && (internationalRankMin === '' || internationalRank >= Number(internationalRankMin))
          && (internationalRankMax === '' || internationalRank <= Number(internationalRankMax))
          && (cueRankMin === '' || cueRank >= Number(cueRankMin))
          && (cueRankMax === '' || cueRank <= Number(cueRankMax));
      });
      const total = filteredItems.length;
      const totalPages = Math.max(1, Math.ceil(total / perPage));
      const currentPage = Math.min(Math.max(1, Number(page) || 1), totalPages);
      const start = (currentPage - 1) * perPage;
      return {
        items: filteredItems.slice(start, start + perPage),
        stats: { ...stats, totalPlayers: total },
        pagination: { total, count: Math.min(perPage, Math.max(0, total - start)), perPage, currentPage, totalPages, lastPage: totalPages },
      };
    }
    const response = await apiClient.get('/api/players', {
      per_page: perPage,
      page,
      search: search.trim() || undefined,
      country_id: countryId || undefined,
      gender: gender || undefined,
      international_rank_min: internationalRankMin || undefined,
      international_rank_max: internationalRankMax || undefined,
      cue_rank_min: cueRankMin || undefined,
      cue_rank_max: cueRankMax || undefined,
    });
    return normalizePublicPlayerList(response);
  },
  async stats() {
    if (apiConfig.useMockApi) return playersMockApi.stats();
    return null;
  },
  async getById(id) {
    const requestedId = String(id);
    const mockId = /^\d+$/.test(requestedId) ? `player-${Number(requestedId)}` : requestedId;
    if (apiConfig.useMockApi || apiConfig.useMockPlayerDetails) return playersMockApi.getById(mockId);
    const response = await apiClient.get(`/api/players/${encodeURIComponent(requestedId)}`, {}, { token: '' });
    if (response?.success === 0 || response?.status === 0) {
      throw new ApiError(response?.code || 400, response);
    }
    return response?.data ? mapPublicProfile(response.data) : null;
  },
  async getDashboard(id) {
    if (apiConfig.useMockApi) return playersMockApi.getDashboard(id);
    throw new Error('Player dashboard API is not configured.');
  },
  async getCurrentDashboard() {
    if (apiConfig.useMockApi) {
      const dashboard = await playersMockApi.getCurrentDashboard();
      const billiardsRanking = normalizeBilliardsRanking(
        dashboard?.rankings?.billiards?.rank ?? dashboard?.player?.billiardsRanking,
      );
      return {
        ...dashboard,
        player: { ...dashboard.player, billiardsRanking },
        rankings: { ...dashboard.rankings, billiards: { rank: billiardsRanking } },
      };
    }
    const response = await authService.getProfile();
    return normalizeCurrentPlayerDashboard(response);
  },
  async getCompetitionHistory({ context = 'owner', playerId, type, ...filters } = {}) {
    if (apiConfig.useMockApi) {
      return normalizeHistoryPage({ success: 1, data: { total: 0, count: 0, per_page: filters.perPage || HISTORY_PAGE_SIZE, current_page: filters.page || 1, total_pages: 0, last_page: 1, data: [] } }, mapHistoryCompetition);
    }
    const isOwner = context === 'owner';
    const path = isOwner
      ? '/api/me/competitions'
      : `/api/players/${encodeURIComponent(String(playerId))}/competitions`;
    const response = await apiClient.get(path, buildCompetitionHistoryQuery({ ...filters, type }), isOwner ? { authenticated: true } : { token: '' });
    return normalizeHistoryPage(response, mapHistoryCompetition);
  },
  async getMatchHistory({ context = 'owner', playerId, ...filters } = {}) {
    if (apiConfig.useMockApi) {
      return normalizeHistoryPage({ success: 1, data: { total: 0, count: 0, per_page: filters.perPage || HISTORY_PAGE_SIZE, current_page: filters.page || 1, total_pages: 0, last_page: 1, data: [] } }, mapHistoryMatch);
    }
    const isOwner = context === 'owner';
    const path = isOwner
      ? '/api/me/matches'
      : `/api/players/${encodeURIComponent(String(playerId))}/matches`;
    const response = await apiClient.get(path, buildMatchHistoryQuery(filters), isOwner ? { authenticated: true } : { token: '' });
    return normalizeHistoryPage(response, mapHistoryMatch);
  },
  async getCompetitionSummary({ context = 'owner', playerId } = {}) {
    if (apiConfig.useMockApi) {
      return normalizeHistorySummary({ success: 1, data: {
        tournaments: { joined: 0, upcoming: 0, wins: 0, total_matches: 0, pending_join_requests: 0 },
        leagues: { joined: 0, active: 0, upcoming_matches_next_7_days: 0, wins: 0, current_position: null, current_position_leagues: [] },
        matches: { total_matches: 0, upcoming_matches_next_7_days: 0, wins: 0, losses: 0, win_rate: null, recent_form: [] },
      } }, { publicProfile: context !== 'owner' });
    }
    const isOwner = context === 'owner';
    const path = isOwner
      ? '/api/me/competition-summary'
      : `/api/players/${encodeURIComponent(String(playerId))}/competition-summary`;
    const response = await apiClient.get(path, {}, isOwner ? { authenticated: true } : { token: '' });
    return normalizeHistorySummary(response, { publicProfile: !isOwner });
  },
  async updateProfile(id, changes) {
    const response = await apiClient.post('/api/player-profile', createPlayerProfileForm(changes), { authenticated: true });
    if (!response?.data || typeof response.data !== 'object') throw new Error('The player profile response was invalid.');
    return mapPlayerProfile(response.data, { ...changes, id });
  },
};
