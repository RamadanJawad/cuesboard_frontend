const SIDES = ['winners', 'losers'];

function asKey(value) {
  return value == null ? '' : String(value);
}

function normalizeResult(value) {
  const result = String(value || '').toLowerCase();
  return result === 'winner' || result === 'loser' ? result : '';
}

function normalizeSide(value, isDouble = true) {
  const side = String(value || '').toLowerCase();
  if (side.includes('loser')) return 'losers';
  if (side.includes('winner')) return 'winners';
  return isDouble ? '' : 'winners';
}

function isFinalRoundType(value) {
  const roundType = String(value || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  return /^(final|finals|grand_final|winners?_final|losers?_final)$/.test(roundType);
}

function roundTitle(side, stageIndex, stageMatches, isLastStage) {
  const terminal = stageMatches.some((match) => {
    const winnerNext = match.winner_next_match_number ?? match.winnerNextMatchNumber;
    return isLastStage && isFinalRoundType(match.round_type || match.round) && winnerNext == null;
  });

  if (terminal) return side === 'losers' ? 'Losers Final' : 'Winners Final';
  return `${side === 'losers' ? 'Losers' : 'Winners'} Round ${stageIndex + 1}`;
}

function singleRoundTitle(stageMatches) {
  const raw = String(stageMatches[0]?.round_type || stageMatches[0]?.round || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (/^(final|finals)$/.test(raw)) return 'Final';
  if (raw.includes('semi')) return 'Semi Finals';
  if (raw.includes('quarter')) return 'Quarter Finals';
  const roundOf = raw.match(/round(?:_of)?_(\d+)/);
  if (roundOf) return `Round of ${roundOf[1]}`;
  if (stageMatches.length > 1) return `Round of ${stageMatches.length * 2}`;
  return raw ? raw.replaceAll('_', ' ') : 'Final';
}

function makeWarning(code, matchNumber, details = {}) {
  return { code, matchNumber: matchNumber ?? null, ...details };
}

/**
 * Build a persisted-match bracket from the Competition Matches API graph.
 * `id`/source IDs are database IDs; next-match fields are match numbers.
 */
export function buildApiDoubleEliminationBracket(matches = [], options = {}) {
  const warnings = [];
  const nodes = matches.map((match, index) => {
    const side = normalizeSide(match.bracket_side ?? match.bracketType, options.isDouble !== false);
    const isPlayer2Bye = Boolean(match.is_player_2_bye ?? match.isPlayer2Bye);
    if (!side) warnings.push(makeWarning('missing-bracket-side', match.match_number, { databaseId: match.id }));
    const players = match.players || [match.player1 || match.player_1 || null, match.player2 || match.player_2 || null];
    const resultType = match.resultType ?? match.result_type ?? 'none';
    const recordedPlayers = [0, 1].map((index) => {
      const player = players[index] || null;
      if (!player) return null;
      const scoreValue = match[`player_${index + 1}_score`]
        ?? match[`player${index + 1}_score`]
        ?? player.score;
      return {
        ...player,
        score: resultType === 'recorded_units' && scoreValue != null && scoreValue !== ''
          ? String(scoreValue)
          : null,
      };
    });
    const playerSlots = [recordedPlayers[0], isPlayer2Bye ? {
      id: `api-bye-${match.id ?? index + 1}`,
      name: 'BYE',
      isBye: true,
      winner: false,
    } : recordedPlayers[1]];
    const winnerId = match.winnerId ?? match.winner_id ?? (isPlayer2Bye ? playerSlots[0]?.id ?? null : null);
    if (isPlayer2Bye && playerSlots[0]) playerSlots[0] = { ...playerSlots[0], winner: true };
    return {
      ...match,
      id: asKey(match.id ?? `unidentified-${index + 1}`),
      matchNumber: Number(match.match_number ?? match.matchNumber ?? index + 1),
      bracketType: side || 'unassigned',
      players: playerSlots,
      isPlayer2Bye,
      winnerId,
      resultType,
      loserId: match.loserId ?? match.loser_id ?? null,
      status: isPlayer2Bye ? 'bye' : (match.status || 'pending'),
      score: match.score || '',
    };
  });

  const byDatabaseId = new Map();
  const byMatchNumber = new Map();
  nodes.forEach((node) => {
    if (node.id && !node.id.startsWith('unidentified-')) {
      if (byDatabaseId.has(node.id)) warnings.push(makeWarning('duplicate-database-id', node.matchNumber, { databaseId: node.id }));
      else byDatabaseId.set(node.id, node);
    }
    const numberKey = asKey(node.matchNumber);
    if (numberKey) {
      if (byMatchNumber.has(numberKey)) warnings.push(makeWarning('duplicate-match-number', node.matchNumber));
      else byMatchNumber.set(numberKey, node);
    }
  });

  const edgesByKey = new Map();
  const inbound = new Map(nodes.map((node) => [node.id, []]));
  const addEdge = (source, target, result, targetSlot, evidence) => {
    const edge = {
      id: `${source.id}:${result || 'unknown'}:${target.id}:${targetSlot ?? 'unknown'}`,
      sourceId: source.id,
      targetId: target.id,
      result: result || 'unknown',
      targetSlot: Number.isInteger(targetSlot) ? targetSlot : null,
      evidence,
    };
    if (!edgesByKey.has(edge.id)) {
      edgesByKey.set(edge.id, edge);
      inbound.get(target.id)?.push(edge);
    }
    return edge;
  };

  const sourceSlots = (match) => [1, 2].map((slot) => ({
    slotIndex: slot - 1,
    sourceId: asKey(match[`player_${slot}_source_match_id`] ?? match[`player${slot}SourceMatchId`]),
    result: normalizeResult(match[`player_${slot}_source_result`] ?? match[`player${slot}SourceResult`]),
  })).filter((slot) => slot.sourceId);

  // Resolve the target's source IDs against database IDs.
  nodes.forEach((target) => {
    sourceSlots(target).forEach(({ slotIndex, sourceId, result }) => {
      const source = byDatabaseId.get(sourceId);
      if (!source) {
        warnings.push(makeWarning('missing-source-match', target.matchNumber, { databaseId: sourceId }));
        return;
      }
      if (!result) warnings.push(makeWarning('missing-source-result', target.matchNumber, { databaseId: sourceId, slot: slotIndex + 1 }));
      const edge = addEdge(source, target, result, slotIndex, 'source');
      const expectedDestination = result === 'winner'
        ? source.winner_next_match_number ?? source.winnerNextMatchNumber
        : result === 'loser'
          ? source.loser_next_match_number ?? source.loserNextMatchNumber
          : null;
      if (expectedDestination != null && asKey(expectedDestination) !== asKey(target.matchNumber)) {
        warnings.push(makeWarning('source-destination-conflict', target.matchNumber, {
          databaseId: source.id,
          sourceMatchNumber: source.matchNumber,
          expectedMatchNumber: expectedDestination,
          slot: slotIndex + 1,
        }));
      }
      return edge;
    });
  });

  // Resolve destination match numbers against match_number, never database id.
  nodes.forEach((source) => {
    [
      ['winner', source.winner_next_match_number ?? source.winnerNextMatchNumber],
      ['loser', source.loser_next_match_number ?? source.loserNextMatchNumber],
    ].forEach(([result, destinationNumber]) => {
      if (destinationNumber == null || destinationNumber === '') return;
      const target = byMatchNumber.get(asKey(destinationNumber));
      // A link to a not-yet-generated future match is valid and has no endpoint yet.
      if (!target) return;
      const targetSlot = sourceSlots(target).find((slot) => slot.sourceId === source.id && slot.result === result)?.slotIndex ?? null;
      if (targetSlot == null) warnings.push(makeWarning('destination-source-missing', source.matchNumber, {
        databaseId: source.id,
        destinationMatchNumber: target.matchNumber,
        result,
      }));
      addEdge(source, target, result, targetSlot, 'destination');
    });
  });

  const edges = [...edgesByKey.values()];
  const incomingById = new Map(nodes.map((node) => [node.id, edges.filter((edge) => edge.targetId === node.id)]));
  const depths = new Map();
  const visiting = new Set();
  const depthFor = (node) => {
    if (depths.has(node.id)) return depths.get(node.id);
    if (visiting.has(node.id)) {
      warnings.push(makeWarning('progression-cycle', node.matchNumber, { databaseId: node.id }));
      return Math.max(0, Number(node.round_number || node.roundNumber || 1) - 1);
    }
    visiting.add(node.id);
    const predecessors = incomingById.get(node.id) || [];
    const predecessorDepths = predecessors.map((edge) => depthFor(byDatabaseId.get(edge.sourceId))).filter(Number.isFinite);
    let depth = predecessorDepths.length ? Math.max(...predecessorDepths) + 1 : 0;
    if (!predecessors.length && Number(node.round_number ?? node.roundNumber) > 1) {
      // Fallback only for disconnected/incomplete API records; keep the record visible.
      depth = Math.max(0, Number(node.round_number ?? node.roundNumber) - 1);
      const hasDeclaredSource = sourceSlots(node).length > 0;
      warnings.push(makeWarning('disconnected-source-fallback', node.matchNumber, {
        databaseId: node.id,
        hasDeclaredSource,
      }));
    }
    visiting.delete(node.id);
    depths.set(node.id, depth);
    return depth;
  };
  nodes.forEach(depthFor);

  const isDouble = options.isDouble !== false;
  nodes.forEach((node) => {
    const graphDepth = depths.get(node.id) || 0;
    node.bracketStageIndex = Math.max(0, graphDepth - (node.bracketType === 'losers' && isDouble ? 1 : 0));
    node.roundKey = `${node.bracketType}-round-${node.bracketStageIndex + 1}`;
  });

  const sides = isDouble
    ? ['losers', 'winners', ...(nodes.some((node) => node.bracketType === 'unassigned') ? ['unassigned'] : [])]
    : ['winners'];
  const groups = sides.map((side) => {
    const sideNodes = nodes.filter((node) => node.bracketType === side);
    const maxStage = sideNodes.length ? Math.max(...sideNodes.map((node) => node.bracketStageIndex)) : -1;
    const rounds = Array.from({ length: maxStage + 1 }, (_, stageIndex) => {
      const stageMatches = sideNodes
        .filter((node) => node.bracketStageIndex === stageIndex)
        .sort((left, right) => left.matchNumber - right.matchNumber);
      const title = isDouble
        ? roundTitle(side, stageIndex, stageMatches, stageIndex === maxStage)
        : singleRoundTitle(stageMatches);
      stageMatches.forEach((match, position) => {
        match.round = title;
        match.bracketRoundTitle = title;
        match.bracketRoundKey = `${side}-round-${stageIndex + 1}`;
        match.position = position;
        const winnerNext = match.winner_next_match_number ?? match.winnerNextMatchNumber;
        match.isTerminal = stageIndex === maxStage && isFinalRoundType(match.round_type || match.round) && winnerNext == null;
      });
      return {
        id: `${side}-round-${stageIndex + 1}`,
        key: `${side}-round-${stageIndex + 1}`,
        title,
        date: '',
        roundIndex: stageIndex,
        bracketType: side,
        matches: stageMatches,
      };
    });
    return {
      id: side,
      title: !isDouble && side === 'winners' ? '' : side === 'winners' ? 'Winners Bracket' : side === 'losers' ? 'Losers Bracket' : 'Unassigned Bracket Side',
      bracketType: side,
      startColumn: 0,
      rounds,
    };
  });

  const losers = groups.find((group) => group.bracketType === 'losers');
  const winners = groups.find((group) => group.bracketType === 'winners');
  if (winners) winners.startColumn = losers?.rounds.length || 0;

  // Order each stage around its actual feeder positions, then enforce a minimum row gap.
  const rowCount = Math.max(1, ...groups.flatMap((group) => group.rounds.map((round) => round.matches.length)));
  const rowStep = Number(options.rowStep) || 82;
  const minCenter = Number(options.headerSpace) || 96;
  const maxCenter = minCenter + ((rowCount - 1) * rowStep);
  const allDepths = [...new Set(nodes.map((node) => depths.get(node.id) || 0))].sort((a, b) => a - b);
  allDepths.forEach((depth) => {
    groups.forEach((group) => {
      const round = group.rounds.find((item) => item.matches.some((match) => (depths.get(match.id) || 0) === depth));
      if (!round) return;
      const candidates = round.matches.map((match) => {
        const feederY = (incomingById.get(match.id) || [])
          .map((edge) => byDatabaseId.get(edge.sourceId)?.layoutY)
          .filter(Number.isFinite);
        return { match, desiredY: feederY.length ? feederY.reduce((sum, value) => sum + value, 0) / feederY.length : null };
      });
      candidates.sort((left, right) => {
        if (left.desiredY != null && right.desiredY != null && left.desiredY !== right.desiredY) return left.desiredY - right.desiredY;
        if (left.desiredY != null) return -1;
        if (right.desiredY != null) return 1;
        return left.match.matchNumber - right.match.matchNumber;
      });
      const positions = candidates.map((candidate, index) => {
        const fallbackY = minCenter + (((index + 0.5) / candidates.length) * rowCount * rowStep) - (rowStep / 2);
        return Math.max(minCenter, Math.min(maxCenter, candidate.desiredY ?? fallbackY));
      });
      for (let index = 1; index < positions.length; index += 1) {
        positions[index] = Math.max(positions[index], positions[index - 1] + rowStep);
      }
      const overflow = positions.length ? Math.max(0, positions[positions.length - 1] - maxCenter) : 0;
      candidates.forEach((candidate, index) => {
        candidate.match.layoutY = positions[index] - overflow;
      });
    });
  });

  const matchById = new Map(nodes.map((node) => [node.id, node]));
  edges.forEach((edge) => {
    const source = matchById.get(edge.sourceId);
    if (!source) return;
    if (edge.result === 'winner') {
      source.nextMatchId = edge.targetId;
      source.nextMatchSlot = edge.targetSlot;
    } else if (edge.result === 'loser') {
      source.nextLoserMatchId = edge.targetId;
      source.nextLoserMatchSlot = edge.targetSlot;
    }
  });

  const winnerFirstRound = groups.find((group) => group.bracketType === 'winners')?.rounds[0]?.matches || [];
  const bracketSize = 2 ** Math.ceil(Math.log2(Math.max(2, winnerFirstRound.length * 2)));
  return {
    format: options.format || 'Double Elimination',
    eliminationType: isDouble ? 'double' : 'single',
    bracketSize,
    generated: true,
    groups,
    rounds: groups.find((group) => group.bracketType === 'winners')?.rounds || [],
    matches: groups.flatMap((group) => group.rounds.flatMap((round) => round.matches)),
    edges,
    warnings,
    layout: { rowCount, rowStep, headerSpace: minCenter },
  };
}

export function buildApiTournamentBracket(matches = [], options = {}) {
  const format = options.format || matches[0]?.competition?.format || '';
  const isDouble = options.isDouble ?? String(format).toLowerCase().includes('double');
  return buildApiDoubleEliminationBracket(matches, { ...options, format, isDouble });
}
