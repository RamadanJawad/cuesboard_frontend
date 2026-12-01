export function normalizeScore(value) {
  if (value === null || value === undefined || value === '') return null;
  const score = Number(value);
  return Number.isSafeInteger(score) && score >= 0 ? score : null;
}

export function draftScoresFromAdjustments(committedScores, players, adjustments) {
  const scores = (committedScores || []).map(normalizeScore);
  const playerIds = (players || []).map((player) => String(player?.id ?? ''));

  (adjustments || []).forEach(({ player_id: playerId, action }) => {
    const index = playerIds.findIndex((id) => id === String(playerId));
    if (index < 0 || scores[index] === null) return;
    if (action === 'plus') scores[index] += 1;
    if (action === 'minus') scores[index] = Math.max(0, scores[index] - 1);
  });

  return scores;
}

export function appendDraftAdjustment(adjustments, playerId, action) {
  if (playerId == null || !['plus', 'minus'].includes(action)) return adjustments || [];

  const current = adjustments || [];
  const last = current[current.length - 1];
  const reversesLast = last
    && String(last.player_id) === String(playerId)
    && last.action !== action;

  if (reversesLast) return current.slice(0, -1);
  return [...current, { player_id: Number(playerId), action }];
}

export function selectedPlayerAdjustment(playerId, action) {
  if (playerId == null || !['plus', 'minus'].includes(action)) return null;
  return { player_id: Number(playerId), action };
}

export function scoringDraftPayload(scoreRevision, adjustments) {
  if (scoreRevision === null || scoreRevision === undefined || scoreRevision === '') return null;
  if (!Number.isSafeInteger(Number(scoreRevision)) || Number(scoreRevision) < 0 || !adjustments?.length) return null;
  return {
    expected_score_revision: Number(scoreRevision),
    adjustments: adjustments.map(({ player_id: playerId, action }) => ({
      player_id: Number(playerId),
      action,
    })),
  };
}
