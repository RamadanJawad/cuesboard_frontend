const EMPTY_MATCH_STATUS = 'pending';
function normalizeFormat(format = 'Single Elimination') {
  const value = String(format).trim().toLowerCase();
  if (value.includes('double')) return { key: 'double', label: 'Double Elimination' };
  if (value.includes('round robin') || value.includes('roundrobin')) return { key: 'roundRobin', label: 'Round Robin' };
  return { key: 'single', label: 'Single Elimination' };
}

function normalizeSize(value, format) {
  const numeric = Number(value);
  const requested = Math.max(2, Math.floor(Number.isFinite(numeric) ? numeric : 2));
  if (format === 'roundRobin') return requested;
  return 2 ** Math.ceil(Math.log2(requested));
}

function seedOrder(size) {
  let order = [1, 2];
  for (let currentSize = 4; currentSize <= size; currentSize *= 2) {
    order = order.flatMap((seed) => [seed, currentSize + 1 - seed]);
  }
  return order;
}

function roundTitle(matchCount) {
  const entrants = matchCount * 2;
  if (entrants === 2) return 'Final';
  if (entrants === 4) return 'Semi Finals';
  if (entrants === 8) return 'Quarter Finals';
  return `Round of ${entrants}`;
}

function createMatch(id, round, roundIndex, bracketType, position, date = '') {
  return {
    id,
    round,
    roundIndex,
    bracketType,
    position,
    date,
    players: [null, null],
    player1: null,
    player2: null,
    winnerId: null,
    loserId: null,
    nextMatchId: null,
    nextMatchSlot: null,
    nextLoserMatchId: null,
    nextLoserMatchSlot: null,
    status: EMPTY_MATCH_STATUS,
    score: '',
  };
}

function createRound({ prefix, count, roundIndex, type, title, date }) {
  return {
    id: `${prefix}-round-${roundIndex + 1}`,
    title,
    date,
    roundIndex,
    bracketType: type,
    matches: Array.from({ length: count }, (_, position) => createMatch(
      `${prefix}-r${roundIndex + 1}-m${position + 1}`,
      title,
      roundIndex,
      type,
      position,
      date,
    )),
  };
}

function connectWinner(source, target, slot) {
  source.nextMatchId = target.id;
  source.nextMatchSlot = slot;
}

function connectLoser(source, target, slot) {
  source.nextLoserMatchId = target.id;
  source.nextLoserMatchSlot = slot;
}

function prepareEntrants(players, size) {
  const playerSeed = (player) => player.seed === null || player.seed === undefined || player.seed === '' ? NaN : Number(player.seed);
  const sorted = players.slice().sort((a, b) => {
    const aSeed = playerSeed(a);
    const bSeed = playerSeed(b);
    if (Number.isFinite(aSeed) && Number.isFinite(bSeed)) return aSeed - bSeed;
    if (Number.isFinite(aSeed)) return -1;
    if (Number.isFinite(bSeed)) return 1;
    return 0;
  });
  const usedSeeds = new Set();
  const entrants = [];
  let nextSeed = 1;

  sorted.forEach((player) => {
    if (!player?.id && !player?.playerId) return;
    let seed = playerSeed(player);
    if (!Number.isInteger(seed) || seed < 1 || seed > size || usedSeeds.has(seed)) {
      while (usedSeeds.has(nextSeed) && nextSeed <= size) nextSeed += 1;
      seed = nextSeed;
    }
    if (seed > size) return;
    usedSeeds.add(seed);
    entrants.push({ ...player, id: String(player.id || player.playerId), seed, winner: false });
  });

  return new Map(entrants.map((player) => [player.seed, player]));
}

function setPlayer(match, slot, player) {
  const current = match.players[slot];
  if (current?.id === player?.id && current?.isBye === player?.isBye) return false;
  match.players[slot] = player ? { ...player, winner: false } : null;
  match.player1 = match.players[0];
  match.player2 = match.players[1];
  return true;
}

function assignSeeds(rounds, entrantsBySeed, size, pairConsecutive = false) {
  if (pairConsecutive) {
    const entrants = [...entrantsBySeed.values()].sort((left, right) => left.seed - right.seed);
    rounds[0]?.matches.forEach((match, matchIndex) => {
      setPlayer(match, 0, entrants[matchIndex * 2] || null);
      setPlayer(match, 1, entrants[(matchIndex * 2) + 1] || null);
    });
    return;
  }
  const order = seedOrder(size);
  rounds[0]?.matches.forEach((match, matchIndex) => {
    const firstSeed = order[matchIndex * 2];
    const secondSeed = order[(matchIndex * 2) + 1];
    setPlayer(match, 0, entrantsBySeed.get(firstSeed) || null);
    setPlayer(match, 1, entrantsBySeed.get(secondSeed) || null);
  });
}

function resultMap(results) {
  if (Array.isArray(results)) return new Map(results.map((item) => [String(item.matchId || item.id), item]));
  return new Map(Object.entries(results || {}));
}

function resultWinner(result, match) {
  const directWinner = result?.winnerId || result?.winner?.id || (typeof result?.winner === 'string' ? result.winner : null);
  if (directWinner) return String(directWinner);
  if (result?.status !== 'completed' || !result.score) return null;

  const playerIds = result.playerIds || [result.player1?.id, result.player2?.id];
  const scores = String(result.score).split(/\s*[–-]\s*/).map(Number);
  if (playerIds.length !== 2 || scores.length !== 2 || scores.some((score) => !Number.isFinite(score)) || scores[0] === scores[1]) return null;
  const index = scores[0] > scores[1] ? 0 : 1;
  return playerIds[index] ? String(playerIds[index]) : match.players[index]?.id || null;
}

function applyResultsAndByes(groups, matches, results, generated) {
  const byId = new Map(matches.map((match) => [match.id, match]));
  const resultsById = resultMap(results);

  matches.forEach((match) => {
    const result = resultsById.get(match.id);
    if (!result) return;
    const resultPlayers = result.players || [result.player1, result.player2];
    resultPlayers.forEach((player, slot) => {
      if (player) setPlayer(match, slot, typeof player === 'object' ? player : { id: String(player), name: String(player) });
    });
    match.status = result.status || match.status;
    match.score = result.score || '';
    match.winnerId = resultWinner(result, match);
    match.loserId = result.loserId ? String(result.loserId) : null;
    const scores = String(result.score || '').split(/\s*[–-]\s*/).map(Number);
    if (scores.length === 2 && scores.every(Number.isFinite)) {
      match.players.forEach((player, slot) => { if (player) player.score = String(scores[slot]); });
    }
  });

  if (generated) {
    groups.filter((group) => group.bracketType === 'single' || group.bracketType === 'winners').forEach((group) => {
      group.rounds[0]?.matches.forEach((match) => {
        const populated = match.players.filter((player) => player && !player.isBye);
        const existingBye = match.players.some((player) => player?.isBye);
        const emptySlot = match.players.findIndex((player) => !player);
        if (populated.length !== 1 || match.winnerId) return;
        const player = populated[0];
        if (!existingBye) {
          if (emptySlot < 0) return;
          setPlayer(match, emptySlot, { id: `bye-${match.id}`, name: 'BYE', isBye: true });
        }
        match.winnerId = player.id;
        match.status = 'bye';
      });
    });
    groups.filter((group) => group.bracketType === 'roundRobin').forEach((group) => {
      group.rounds.flatMap((round) => round.matches).forEach((match) => {
        const player = match.players.find((item) => item && !item.isBye);
        const emptySlot = match.players.findIndex((item) => !item);
        if (!match.hasStructuralBye || !player || emptySlot < 0 || match.winnerId) return;
        setPlayer(match, emptySlot, { id: `bye-${match.id}`, name: 'BYE', isBye: true });
        match.winnerId = player.id;
        match.status = 'bye';
      });
    });
  }

  // A pass over the graph resolves results regardless of whether their source
  // was a winners-bracket or losers-bracket match.
  for (let pass = 0; pass < matches.length; pass += 1) {
    let changed = false;
    matches.forEach((match) => {
      if (!match.winnerId) return;
      const winner = match.players.find((player) => player?.id === String(match.winnerId));
      const loser = match.players.find((player) => player && !player.isBye && player.id !== String(match.winnerId));
      if (loser && !match.loserId) match.loserId = loser.id;
      if (winner && match.nextMatchId) {
        const next = byId.get(match.nextMatchId);
        if (next) changed = setPlayer(next, match.nextMatchSlot ?? 0, winner) || changed;
      }
      if (loser && match.nextLoserMatchId) {
        const nextLoser = byId.get(match.nextLoserMatchId);
        if (nextLoser) changed = setPlayer(nextLoser, match.nextLoserMatchSlot ?? 0, loser) || changed;
      }
      match.players.forEach((player) => {
        if (player) player.winner = player.id === String(match.winnerId);
      });
      match.player1 = match.players[0];
      match.player2 = match.players[1];
    });
    if (!changed) break;
  }
}

function buildSingle(size, dates, entrantsBySeed, pairConsecutive) {
  const roundCount = Math.log2(size);
  const rounds = Array.from({ length: roundCount }, (_, roundIndex) => {
    const count = size / (2 ** (roundIndex + 1));
    return createRound({
      prefix: 'single',
      count,
      roundIndex,
      type: 'single',
      title: roundTitle(count),
      date: dates[roundIndex] || '',
    });
  });

  rounds.slice(0, -1).forEach((round, roundIndex) => {
    round.matches.forEach((match, position) => connectWinner(match, rounds[roundIndex + 1].matches[Math.floor(position / 2)], position % 2));
  });
  assignSeeds(rounds, entrantsBySeed, size, pairConsecutive);
  return { groups: [{ id: 'single', title: '', bracketType: 'single', startColumn: 0, rounds }], rounds };
}

function buildDouble(size, dates, entrantsBySeed, pairConsecutive) {
  const roundCount = Math.log2(size);
  const winnersRounds = Array.from({ length: roundCount }, (_, roundIndex) => {
    const count = size / (2 ** (roundIndex + 1));
    return createRound({
      prefix: 'winners',
      count,
      roundIndex,
      type: 'winners',
      title: roundTitle(count),
      date: dates[roundIndex] || '',
    });
  });
  const losersRoundCount = Math.max(0, (2 * roundCount) - 2);
  const losersRounds = Array.from({ length: losersRoundCount }, (_, roundIndex) => {
    const count = size / (2 ** (Math.floor(roundIndex / 2) + 2));
    return createRound({
      prefix: 'losers',
      count,
      roundIndex,
      type: 'losers',
      title: roundIndex === losersRoundCount - 1 ? 'Losers Final' : `Losers Round ${roundIndex + 1}`,
      date: dates[roundIndex % Math.max(1, dates.length)] || '',
    });
  });

  winnersRounds.slice(0, -1).forEach((round, roundIndex) => {
    round.matches.forEach((match, position) => connectWinner(match, winnersRounds[roundIndex + 1].matches[Math.floor(position / 2)], position % 2));
  });
  winnersRounds.forEach((round, roundIndex) => {
    const losersRoundIndex = roundIndex === 0 ? 0 : (2 * roundIndex) - 1;
    round.matches.forEach((match, position) => {
      const targetRound = losersRounds[losersRoundIndex];
      if (!targetRound) return;
      if (roundIndex === 0) connectLoser(match, targetRound.matches[Math.floor(position / 2)], position % 2);
      else connectLoser(match, targetRound.matches[position], 1);
    });
  });
  losersRounds.forEach((round, roundIndex) => {
    const nextRound = losersRounds[roundIndex + 1];
    if (!nextRound) return;
    round.matches.forEach((match, position) => {
      if (roundIndex % 2 === 0) connectWinner(match, nextRound.matches[position], 0);
      else connectWinner(match, nextRound.matches[Math.floor(position / 2)], position % 2);
    });
  });
  assignSeeds(winnersRounds, entrantsBySeed, size, pairConsecutive);
  const groups = [
    { id: 'losers', title: 'Losers Bracket', bracketType: 'losers', startColumn: 0, rounds: losersRounds },
    { id: 'winners', title: 'Winners Bracket', bracketType: 'winners', startColumn: losersRounds.length, rounds: winnersRounds },
  ];
  return { groups, rounds: winnersRounds };
}

function buildRoundRobin(size, dates, entrantsBySeed) {
  const slots = Array.from({ length: size }, (_, index) => index + 1);
  if (slots.length % 2) slots.push(null);
  const rounds = [];
  const fixed = slots[0];
  let rotating = slots.slice(1);
  const roundCount = slots.length - 1;

  for (let roundIndex = 0; roundIndex < roundCount; roundIndex += 1) {
    const order = [fixed, ...rotating];
    const round = createRound({
      prefix: 'round-robin',
      count: Math.floor(slots.length / 2),
      roundIndex,
      type: 'roundRobin',
      title: `Round ${roundIndex + 1}`,
      date: dates[roundIndex] || '',
    });
    round.matches.forEach((match, position) => {
      const firstSeed = order[position];
      const secondSeed = order[order.length - position - 1];
      const firstPlayer = firstSeed ? entrantsBySeed.get(firstSeed) || null : null;
      const secondPlayer = secondSeed ? entrantsBySeed.get(secondSeed) || null : null;
      setPlayer(match, 0, firstPlayer);
      setPlayer(match, 1, secondPlayer);
      match.hasStructuralBye = firstSeed === null || secondSeed === null;
    });
    rounds.push(round);
    rotating = [rotating.at(-1), ...rotating.slice(0, -1)];
  }

  return { groups: [{ id: 'roundRobin', title: 'Round Robin', bracketType: 'roundRobin', startColumn: 0, rounds }], rounds };
}

export function buildTournamentBracket({ size, format, players = [], results = [], generated = false, dates = [], pairConsecutive = false }) {
  const normalized = normalizeFormat(format);
  const bracketSize = normalizeSize(size, normalized.key);
  const entrantsBySeed = prepareEntrants(players, bracketSize);
  const structure = normalized.key === 'double'
    ? buildDouble(bracketSize, dates, entrantsBySeed, pairConsecutive)
    : normalized.key === 'roundRobin'
      ? buildRoundRobin(bracketSize, dates, entrantsBySeed)
      : buildSingle(bracketSize, dates, entrantsBySeed, pairConsecutive);
  const matches = structure.groups.flatMap((group) => group.rounds.flatMap((round) => round.matches));
  applyResultsAndByes(structure.groups, matches, results, generated);

  return {
    format: normalized.label,
    eliminationType: normalized.key,
    bracketSize,
    generated,
    groups: structure.groups,
    rounds: structure.rounds,
    matches,
  };
}
