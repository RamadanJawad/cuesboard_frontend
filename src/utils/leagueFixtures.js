export function approvedDistinctPlayerIds(registrations = []) {
  return [...new Set(registrations
    .filter((registration) => registration?.approvalStatus === 'approved')
    .map((registration) => String(registration?.playerId ?? '').trim())
    .filter(Boolean))];
}

export function mergeMatchPages(existing = [], incoming = []) {
  const byId = new Map(existing.map((match) => [String(match.id), match]));
  for (const match of incoming) byId.set(String(match.id), match);
  return [...byId.values()];
}

export function isWinnerOnlyMatch(match) {
  if (match?.result_type === 'winner_only') return true;
  const scoreIsZeroZero = Number(match?.player_1_score) === 0 && Number(match?.player_2_score) === 0;
  return String(match?.status || '').toLowerCase() === 'completed'
    && match?.winner_id != null
    && scoreIsZeroZero;
}

export function recordedMatchScore(match) {
  if (!match || isWinnerOnlyMatch(match) || match.result_type === 'none' || match.status === 'ready') return '';
  if (match.player_1_score == null || match.player_2_score == null) return '';
  return `${match.player_1_score}–${match.player_2_score}`;
}

export function validateRoundRobinFixtures(matches = [], playerIds = [], { initialState = true } = {}) {
  const errors = [];
  const players = new Set(playerIds.map(String));
  const ids = new Set();
  const numbers = new Set();
  const pairs = new Set();
  const roundPlayers = new Map();
  const opponentCounts = new Map([...players].map((id) => [id, 0]));

  for (const match of matches) {
    const matchId = String(match?.id ?? '');
    const number = Number(match?.matchNumber ?? match?.match_number);
    const round = Number(match?.round ?? match?.roundNumber ?? match?.round_number);
    const p1 = String(match?.playerIds?.[0] ?? match?.player_1_id ?? '');
    const p2 = String(match?.playerIds?.[1] ?? match?.player_2_id ?? '');
    if (!matchId || ids.has(matchId)) errors.push(`Duplicate or missing match ID: ${matchId || '(missing)'}`);
    ids.add(matchId);
    if (!Number.isInteger(number) || number < 1 || numbers.has(number)) errors.push(`Duplicate or invalid match number: ${number}`);
    numbers.add(number);
    if (!Number.isInteger(round) || round < 1) errors.push(`Invalid organizational round on match ${matchId}`);
    if (!players.has(p1) || !players.has(p2) || !p1 || !p2) errors.push(`Match ${matchId} has a player outside the approved roster`);
    if (p1 === p2) errors.push(`Match ${matchId} schedules a player against themselves`);
    const pair = [p1, p2].sort().join(':');
    if (pairs.has(pair)) errors.push(`Duplicate player pairing: ${pair}`);
    pairs.add(pair);
    if (!roundPlayers.has(round)) roundPlayers.set(round, new Set());
    const participants = roundPlayers.get(round);
    if (participants.has(p1) || participants.has(p2)) errors.push(`A player appears more than once in round ${round}`);
    participants.add(p1); participants.add(p2);
    opponentCounts.set(p1, (opponentCounts.get(p1) || 0) + 1);
    opponentCounts.set(p2, (opponentCounts.get(p2) || 0) + 1);
    const hasBracketLink = [match?.winnerNextMatchNumber ?? match?.winner_next_match_number,
      match?.loserNextMatchNumber ?? match?.loser_next_match_number,
      match?.bracketSide ?? match?.bracket_side,
      match?.player1SourceMatchId ?? match?.player_1_source_match_id,
      match?.player2SourceMatchId ?? match?.player_2_source_match_id]
      .some((value) => value != null && value !== '');
    const roundType = match?.roundType ?? match?.round_type;
    if (hasBracketLink || roundType && roundType !== 'regular_round') errors.push(`Match ${matchId} contains elimination-bracket metadata`);
    if (initialState) {
      if ((match?.dateTime || match?.scheduled_at) || (match?.venueId ?? match?.venue_id) != null || (match?.table ?? match?.table_number)) errors.push(`Match ${matchId} is scheduled, but generated League fixtures should be unscheduled`);
      if ((match?.status || '') !== 'ready') errors.push(`Match ${matchId} was not generated in ready state`);
      if (match?.winnerId != null || match?.winner_id != null || match?.loser_id != null) errors.push(`Match ${matchId} already has a result`);
    }
  }

  const expected = players.size * (players.size - 1) / 2;
  if (matches.length !== expected) errors.push(`Expected ${expected} fixtures for ${players.size} players, received ${matches.length}`);
  for (let number = 1; number <= matches.length; number += 1) {
    if (!numbers.has(number)) { errors.push(`Missing match number ${number}`); break; }
  }
  for (const [player, count] of opponentCounts) {
    if (count !== players.size - 1) errors.push(`Player ${player} has ${count} opponents; expected ${players.size - 1}`);
  }
  return {
    valid: errors.length === 0,
    errors,
    playerCount: players.size,
    matchCount: matches.length,
    uniquePairCount: pairs.size,
    roundCount: roundPlayers.size,
    perRound: [...roundPlayers].map(([round, participants]) => ({ round, playerCount: participants.size })),
  };
}

export function paginateRows(rows = [], page = 1, pageSize = 25) {
  const total = rows.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(Math.max(1, Number(page) || 1), pageCount);
  return {
    items: rows.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    total,
    pageSize,
    pageCount,
    currentPage,
    from: total ? (currentPage - 1) * pageSize + 1 : 0,
    to: Math.min(total, currentPage * pageSize),
  };
}

export function leagueGenerationPayload(competitionId, scheduleMatches = true) {
  return {
    method: 'POST',
    path: '/api/organizer/matches/generate',
    body: { competition_id: Number(competitionId), schedule_matches: Boolean(scheduleMatches) },
  };
}

export async function generateLeagueFixturesAction({ state, commit, dispatch, generate }, { id, scheduleMatches = true }) {
  if (state.saving) return null;
  commit('SET_SAVING', true);
  try {
    const result = await generate(id, scheduleMatches);
    // Lifecycle fields are refreshed from the Organizer detail endpoint. The
    // generation response confirms success but must not locally simulate state.
    const refreshedDetail = await dispatch('load', { id: String(id), force: true });
    return { ...result, detailRefreshed: Boolean(refreshedDetail) };
  } finally {
    commit('SET_SAVING', false);
  }
}
