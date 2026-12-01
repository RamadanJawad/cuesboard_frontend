// Presentation helpers consume normalized public competition data only.
export const isCompletedMatch = (match) => match.status === 'completed';
export const isScheduledMatch = (match) => Boolean(match.scheduledAt && Number.isFinite(Date.parse(match.scheduledAt)));
export const isUpcomingMatch = (match) => isScheduledMatch(match) && ['ready', 'scheduled', 'waiting_for_players'].includes(match.status);
export const hasRecordedScore = (match) => match.resultType === 'recorded_units' && match.score1 != null && match.score2 != null;
export const matchWinner = (match) => match.winnerId == null ? null : [match.player1, match.player2].find((player) => player?.id != null && String(player.id) === String(match.winnerId)) || null;
export const validRank = (value) => ['number', 'string'].includes(typeof value) && Number.isInteger(Number(value)) && Number(value) > 0 ? Number(value) : null;
export const roundKey = (match) => `${match.bracketSide || ''}:${match.round_number ?? ''}:${match.round_type || match.round || ''}`;
export function groupMatchRounds(matches) {
  const sections = new Map();
  for (const match of [...matches].sort((a, b) => Number(a.round_number || 0) - Number(b.round_number || 0) || Number(a.matchNumber || 0) - Number(b.matchNumber || 0))) {
    const side = match.bracketSide || 'other';
    if (!sections.has(side)) sections.set(side, { side, rounds: [] });
    const section = sections.get(side);
    let round = section.rounds.find((item) => item.key === roundKey(match));
    if (!round) { round = { key: roundKey(match), number: match.round_number, type: match.round_type || match.round, matches: [] }; section.rounds.push(round); }
    round.matches.push(match);
  }
  return [...sections.values()].sort((a, b) => ['winners', 'losers', 'other'].indexOf(a.side) - ['winners', 'losers', 'other'].indexOf(b.side));
}
export function filterSchedule(matches, status = 'all', round = '') {
  return matches.filter((match) => (!round || roundKey(match) === round) && (status === 'all' || (status === 'completed' && isCompletedMatch(match)) || (status === 'upcoming' && isUpcomingMatch(match)) || (status === 'unscheduled' && !isScheduledMatch(match))));
}
export function groupSchedule(matches, timezone = 'UTC') {
  let formatter;
  try { formatter = new Intl.DateTimeFormat('en-CA', { timeZone: timezone || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }); }
  catch { formatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' }); }
  const groups = new Map();
  const sorted = [...matches].sort((a, b) => (isScheduledMatch(a) ? Date.parse(a.scheduledAt) : Infinity) - (isScheduledMatch(b) ? Date.parse(b.scheduledAt) : Infinity) || Number(a.matchNumber || 0) - Number(b.matchNumber || 0));
  for (const match of sorted) {
    const key = isScheduledMatch(match) ? formatter.format(new Date(match.scheduledAt)) : 'unscheduled';
    if (!groups.has(key)) groups.set(key, { key, date: key === 'unscheduled' ? null : match.scheduledAt, matches: [] });
    groups.get(key).matches.push(match);
  }
  return [...groups.values()];
}
export function filterPlayers(players, query = '', country = '') {
  const normalized = query.trim().toLocaleLowerCase();
  return players.filter((player) => (!country || player.country === country) && (!normalized || `${player.name} ${player.city || ''} ${player.country || ''}`.toLocaleLowerCase().includes(normalized)));
}
export function terminalWinners(matches) {
  return ['winners', 'losers'].map((side) => {
    const terminal = matches.filter((match) => match.bracketSide === side && isCompletedMatch(match) && match.winner_next_match_number === null).sort((a, b) => Number(b.round_number || 0) - Number(a.round_number || 0))[0];
    const winner = terminal && matchWinner(terminal);
    return winner ? { side, name: winner.name } : null;
  }).filter(Boolean);
}

// Keep public match navigation in its competition context; Live has a separate reader.
export function publicMatchLocation(route, id) {
  const query = { ...route.query };
  if (id == null) delete query.match;
  else query.match = String(id);
  return { name: route.name, params: route.params, query };
}
