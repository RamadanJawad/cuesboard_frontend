import { ApiError, apiClient } from '../api/client.js';
import { normalizeBilliardsRanking } from '../../utils/playerRankings.js';

const STAT_ICONS = Object.freeze({
  countries: 'globe',
  players: 'users',
  tournaments: 'trophy',
});

const UPCOMING_PROCESS_STATUSES = new Set(['waiting_registration', 'match_generated']);

function countryCode(value) {
  const code = typeof value === 'string'
    ? value
    : value?.iso2 || value?.code || value?.country_code || '';
  return String(code).toLowerCase();
}

function mapStats(stats) {
  if (!Array.isArray(stats)) throw new Error('The home statistics response was invalid.');
  const byKey = new Map(stats.map((item) => [item?.key, item?.value]));
  return Object.entries(STAT_ICONS)
    .filter(([key]) => byKey.has(key))
    .map(([key, icon]) => {
      const value = Number(byKey.get(key));
      if (!Number.isFinite(value)) throw new Error(`The home ${key} statistic was invalid.`);
      return { key, icon, value };
    });
}

function mapMatchPlayer(player, score) {
  if (!player) return null;
  return {
    id: player.id ?? null,
    name: player.name || player.full_name || '',
    country: countryCode(player.country_code || player.country),
    image: player.avatar_url || null,
    score: player.score ?? score ?? null,
  };
}

function mapLiveMatch(match) {
  const winCondition = match?.win_condition || {};
  return {
    id: match?.id ?? null,
    competitionId: match?.competition_id ?? null,
    competitionName: match?.competition_name || '',
    competitionType: match?.competition_type || '',
    competitionRoute: match?.competition_route || null,
    image: match?.competition_cover || null,
    gameType: match?.game_type || '',
    discipline: match?.discipline || '',
    winCondition: {
      type: winCondition.type || '',
      raceTo: winCondition.race_to ?? null,
      bestOf: winCondition.best_of ?? null,
    },
    roundNumber: match?.round_number ?? null,
    roundType: match?.round_type || '',
    tableNumber: match?.table_number ?? null,
    score: {
      player_1: match?.score?.player_1 ?? null,
      player_2: match?.score?.player_2 ?? null,
    },
    players: [
      mapMatchPlayer(match?.player_1, match?.score?.player_1),
      mapMatchPlayer(match?.player_2, match?.score?.player_2),
    ],
  };
}

function mapOrganizer(organizer) {
  if (!organizer) return null;
  return {
    id: organizer.id ?? null,
    name: organizer.name || '',
    shortName: organizer.short_name || '',
    logo: organizer.logo || null,
  };
}

function mapCompetition(item) {
  const country = item?.country;
  return {
    id: item?.id ?? null,
    name: item?.name || '',
    subtitle: item?.subtitle || item?.discipline || item?.game_type || '',
    startDate: item?.start_date || item?.starts_at || null,
    endDate: item?.end_date || item?.ends_at || null,
    image: item?.cover_image_url || item?.cover || item?.competition_cover || null,
    city: item?.city || item?.location?.city || '',
    country: item?.country_name || (typeof country === 'string' ? country : country?.name) || '',
    countryCode: countryCode(item?.country_code || country),
    game: item?.discipline || item?.game_type || '',
    processStatus: item?.process_status || '',
    registrationOpen: item?.registration_open ?? null,
    organizer: mapOrganizer(item?.organizer),
  };
}

function mapPopularPlayer(player) {
  const name = player?.name || player?.full_name || '';
  if (player?.id == null || !name) return null;
  const profileRoute = typeof player.profile_route === 'string' && player.profile_route.startsWith('/players/')
    ? player.profile_route
    : null;
  return {
    id: player.id,
    name,
    country: countryCode(player.country_code || player.country),
    countryName: typeof player.country === 'object' ? player.country?.name || '' : '',
    countryFlagEmoji: typeof player.country === 'object' ? player.country?.flag_emoji || '' : '',
    city: player.city || '',
    image: player.avatar_url || player.image || null,
    internationalRank: player.international_rank ?? null,
    cueRank: player.cue_rank ?? null,
    billiardsRanking: normalizeBilliardsRanking(player.billiards_ranking),
    profileRoute,
    // Only display a server-supplied popularity label. A rank is not a popularity metric.
    ranking: player.popularity_label || player.ranking_label || '',
  };
}

function mapNewsArticle(article) {
  const slug = article?.slug || '';
  const publicRoute = typeof article?.public_route === 'string' && article.public_route.startsWith('/news/')
    ? article.public_route
    : slug ? `/news/${encodeURIComponent(slug)}` : null;
  return {
    id: article?.id ?? null,
    slug,
    publicRoute,
    title: article?.title || '',
    excerpt: article?.excerpt || '',
    date: article?.published_at || null,
    image: article?.cover_image_url || article?.cover || null,
    organizer: mapOrganizer(article?.organizer),
  };
}

function assertArray(data, key) {
  if (!Array.isArray(data?.[key])) throw new Error(`The home ${key.replaceAll('_', ' ')} response was invalid.`);
  return data[key];
}

export function normalizeHomeResponse(response) {
  if (response?.success === 0 || response?.status === 0) {
    throw new ApiError(response?.code || 400, response);
  }
  const data = response?.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('The home response was invalid.');
  }

  const popularStatus = data.section_status?.popular_players || {};
  const popularPlayers = assertArray(data, 'popular_players');
  const upcomingTournaments = assertArray(data, 'upcoming_tournaments')
    // The API owns date eligibility. If lifecycle is present, honor its contract too.
    .filter((item) => !item?.process_status || UPCOMING_PROCESS_STATUSES.has(item.process_status));

  return {
    stats: mapStats(data.stats),
    liveMatches: assertArray(data, 'live_matches').map(mapLiveMatch).filter((item) => item.id != null),
    featuredTournaments: assertArray(data, 'featured_tournaments').map(mapCompetition).filter((item) => item.id != null),
    popularPlayers: popularStatus.available === false
      ? []
      : popularPlayers.map(mapPopularPlayer).filter(Boolean),
    sectionStatus: data.section_status || {},
    latestNews: assertArray(data, 'latest_news').map(mapNewsArticle).filter((item) => item.id != null),
    upcomingTournaments: upcomingTournaments.map(mapCompetition).filter((item) => item.id != null),
  };
}

export const homeService = {
  async getHome() {
    return normalizeHomeResponse(await apiClient.get('/api/home'));
  },
};
