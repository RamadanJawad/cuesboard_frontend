import { liveScoreManager } from '../services/realtime/liveScoreManager.js';

export function reconcilePublicMatchScore(competitionId, match) {
  if (competitionId == null || match?.id == null) return match;
  const score = liveScoreManager.reconcileRestScore(competitionId, match.id, {
    player_1: match.player_1_score ?? match.player1_score ?? match.score1 ?? null,
    player_2: match.player_2_score ?? match.player2_score ?? match.score2 ?? null,
  });
  if (score.player_1 == null || score.player_2 == null) return match;
  return {
    ...match,
    player_1_score: score.player_1,
    player_2_score: score.player_2,
    player1_score: match.player1_score == null ? score.player_1 : match.player1_score,
    player2_score: match.player2_score == null ? score.player_2 : match.player2_score,
    score1: score.player_1,
    score2: score.player_2,
    players: Array.isArray(match.players) ? match.players.map((player, index) => player
      ? { ...player, score: String(index === 0 ? score.player_1 : score.player_2) }
      : player) : match.players,
  };
}

export function patchPublicMatchScore(match, event) {
  if (String(match?.id) !== String(event.matchId)) return match;
  return {
    ...match,
    player_1_score: event.score.player_1,
    player_2_score: event.score.player_2,
    player1_score: event.score.player_1,
    player2_score: event.score.player_2,
    score1: event.score.player_1,
    score2: event.score.player_2,
    players: Array.isArray(match.players) ? match.players.map((player, index) => player
      ? { ...player, score: String(index === 0 ? event.score.player_1 : event.score.player_2) }
      : player) : match.players,
  };
}

export function patchBracketNumericScore(bracket, event) {
  const match = bracket?.matches?.find((item) => String(item.id) === String(event.matchId));
  if (!match) return false;
  match.player_1_score = event.score.player_1;
  match.player_2_score = event.score.player_2;
  if (Array.isArray(match.players)) {
    match.players = match.players.map((player, index) => player && !player.isBye
      ? { ...player, score: String(index === 0 ? event.score.player_1 : event.score.player_2) }
      : player);
  }
  return true;
}

export function patchOrganizerNumericScore(match, event) {
  if (String(match?.id) !== String(event.matchId)) return match;
  const score = `${event.score.player_1}–${event.score.player_2}`;
  return {
    ...match,
    player_1_score: event.score.player_1,
    player_2_score: event.score.player_2,
    score,
    players: Array.isArray(match.players) ? match.players.map((player, index) => player
      ? { ...player, score: index === 0 ? event.score.player_1 : event.score.player_2 }
      : player) : match.players,
    player1: match.player1 ? { ...match.player1, score: event.score.player_1 } : match.player1,
    player2: match.player2 ? { ...match.player2, score: event.score.player_2 } : match.player2,
  };
}

export function reconcileOrganizerMatchScore(competitionId, match) {
  if (competitionId == null || match?.id == null) return match;
  const status = String(match.apiStatus || match.status || '').toLowerCase();
  if (!['in_progress', 'inprogress', 'completed'].includes(status)) return match;
  if (match.resultType === 'winner_only' || match.result_type === 'winner_only') return match;
  const existingSocketScore = liveScoreManager.getLatestScore(competitionId, match.id);
  if (!existingSocketScore && match.resultType !== 'recorded_units' && match.result_type !== 'recorded_units') return match;
  const score = liveScoreManager.reconcileRestScore(competitionId, match.id, {
    player_1: match.player_1_score ?? null,
    player_2: match.player_2_score ?? null,
  });
  if (score.player_1 == null || score.player_2 == null) return match;
  return {
    ...match,
    player_1_score: score.player_1,
    player_2_score: score.player_2,
    score: `${score.player_1}–${score.player_2}`,
    players: Array.isArray(match.players) ? match.players.map((player, index) => player
      ? { ...player, score: index === 0 ? score.player_1 : score.player_2 }
      : player) : match.players,
    player1: match.player1 ? { ...match.player1, score: score.player_1 } : match.player1,
    player2: match.player2 ? { ...match.player2, score: score.player_2 } : match.player2,
  };
}
