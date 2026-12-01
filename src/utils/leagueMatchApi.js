import { normalizeBilliardsRanking } from './playerRankings.js';

export function mapLeaguePlayer(player) {
  if (!player || player.id == null || !(player.full_name || player.name)) return null;
  return {
    id: player.id,
    name: player.full_name || player.name,
    image: player.image || '',
    city: player.city || '',
    country: player.country?.name || '',
    countryCode: player.country?.iso2?.toLowerCase() || '',
    flag: player.country?.flag_emoji || '',
    internationalRank: player.international_rank ?? null,
    cueRank: player.cue_rank ?? null,
    billiardsRanking: normalizeBilliardsRanking(player.billiards_ranking),
  };
}

export function mapLeagueMatch(match) {
  const resultType = match.result_type || 'none';
  return {
    id: match.id,
    matchNumber: match.match_number ?? null,
    roundNumber: match.round_number ?? null,
    status: match.status || '',
    player1: mapLeaguePlayer(match.player_1),
    player2: mapLeaguePlayer(match.player_2),
    player1Id: match.player_1_id ?? match.player_1?.id ?? null,
    player2Id: match.player_2_id ?? match.player_2?.id ?? null,
    winnerId: match.winner_id ?? null,
    hasRecordedScore: resultType === 'recorded_units' || (!match.result_type && match.has_recorded_score === true),
    resultType,
    score1: match.player_1_score ?? null,
    score2: match.player_2_score ?? null,
    scheduledAt: match.scheduled_at || null,
    timezone: match.timezone || '',
    venueName: match.venue?.name || '',
    venueCity: match.venue?.city || '',
    tableNumber: match.table_number ?? null,
  };
}
