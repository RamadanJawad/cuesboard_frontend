import { leaguesMockApi } from '../../mocks/leagues.mock';
import { ApiError, apiClient } from '../api/client';
import { apiConfig } from '../api/config';

function displayFormat(value) {
  if (!value) return '';
  return value.split('_').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(' ');
}

function mapPublicLeague(item) {
  const country = item.country && typeof item.country === 'object' ? item.country : null;
  const countryName = country?.name || (typeof item.country === 'string' ? item.country : '');
  const city = item.city || '';

  return {
    id: item.id,
    title: item.name || '',
    description: item.description || '',
    image: item.cover || '',
    isFeatured: Boolean(item.is_featured),
    popularity: item.popularity ?? null,
    organizer: item.organizer?.name || '',
    organizerLogo: item.organizer?.logo || '',
    season: item.season || item.start_date?.slice(0, 4) || '',
    startDate: item.start_date || '',
    endDate: item.end_date || '',
    registrationDeadline: item.registration_deadline || '',
    processStatus: item.process_status ?? null,
    status: item.process_status ?? null,
    region: countryName,
    location: [city, countryName].filter(Boolean).join(', '),
    countryCode: country?.iso2?.toLowerCase() || 'global',
    players: item.approved_players_count ?? null,
    gameType: item.game_type || '',
    discipline: item.discipline || item.tags?.find((tag) => tag.name)?.name || '',
    tags: Array.isArray(item.tags) ? item.tags.map((tag) => tag?.name).filter(Boolean) : [],
    format: displayFormat(item.format),
    formatKey: item.format === 'round_robin' ? 'createLeague.roundRobin' : '',
    rounds: item.rounds ?? null,
    entryFee: item.entry_fee ?? null,
    prizePool: item.prize_pool ?? null,
    currency: item.currency || '',
  };
}

function normalizeResponse(response, page, perPage) {
  if (response?.success === 0 || response?.status === 0) {
    throw new ApiError(response?.code || 400, response);
  }

  const payload = response?.data;
  const records = Array.isArray(payload?.data) ? payload.data : Array.isArray(response) ? response : null;
  if (!records) throw new Error('The leagues response was invalid.');

  return {
    items: records.map(mapPublicLeague),
    pagination: {
      total: Number(payload?.total ?? records.length),
      perPage: Number(payload?.per_page ?? perPage),
      currentPage: Number(payload?.current_page ?? page),
      totalPages: Number(payload?.total_pages ?? payload?.last_page ?? Math.max(1, Math.ceil(records.length / perPage))),
    },
  };
}

export const leaguesService = {
  async list({ page = 1, perPage = 12 } = {}) {
    if (apiConfig.useMockApi) {
      const records = await leaguesMockApi.list();
      return {
        items: records.slice((page - 1) * perPage, page * perPage),
        pagination: { total: records.length, perPage, currentPage: page, totalPages: Math.max(1, Math.ceil(records.length / perPage)) },
      };
    }

    const response = await apiClient.get('/api/competitions', {
      type: 'league',
      per_page: perPage,
      page,
    });
    return normalizeResponse(response, page, perPage);
  },
};
