import test from 'node:test';
import assert from 'node:assert/strict';
import { buildApiDoubleEliminationBracket, buildApiTournamentBracket } from './apiDoubleEliminationBracket.js';

function source(target, slot, match, result) {
  target[`player_${slot}_source_match_id`] = match.id;
  target[`player_${slot}_source_result`] = result;
}

function competition14Fixture() {
  const records = Array.from({ length: 11 }, (_, index) => ({
    id: `db-${146 + index}`,
    match_number: index + 1,
    round_number: index < 4 ? 1 : index < 6 ? 2 : 3,
    round_type: index < 4 ? 'quarterfinal' : index < 6 ? 'semifinal' : 'semifinal',
    bracket_side: index < 7 ? 'winners' : 'losers',
    status: index === 4 ? 'inProgress' : index === 0 || index === 1 || index === 2 || index === 3 || index === 7 || index === 8 ? 'completed' : 'waitingForPlayers',
    player_1: { id: `p${index + 1}`, name: `Player ${index + 1}` },
    player_2: { id: `p${index + 20}`, name: `Player ${index + 20}` },
  }));
  const byNumber = new Map(records.map((match) => [match.match_number, match]));
  const route = (from, result, to) => {
    byNumber.get(from)[`${result}_next_match_number`] = to;
  };

  // Winners bracket rounds and loser destinations are backed by match numbers.
  route(1, 'winner', 5); route(2, 'winner', 5);
  route(3, 'winner', 6); route(4, 'winner', 6);
  route(1, 'loser', 8); route(2, 'loser', 8);
  route(3, 'loser', 9); route(4, 'loser', 9);
  route(5, 'loser', 10); route(6, 'loser', 11);
  route(8, 'winner', 10); route(9, 'winner', 11);
  route(5, 'winner', 12); route(6, 'winner', 12);
  route(10, 'winner', 13); route(11, 'winner', 13);

  source(byNumber.get(5), 1, byNumber.get(1), 'winner');
  source(byNumber.get(5), 2, byNumber.get(2), 'winner');
  source(byNumber.get(6), 1, byNumber.get(3), 'winner');
  source(byNumber.get(6), 2, byNumber.get(4), 'winner');
  source(byNumber.get(8), 1, byNumber.get(1), 'loser');
  source(byNumber.get(8), 2, byNumber.get(2), 'loser');
  source(byNumber.get(9), 1, byNumber.get(3), 'loser');
  source(byNumber.get(9), 2, byNumber.get(4), 'loser');
  source(byNumber.get(10), 1, byNumber.get(8), 'winner');
  source(byNumber.get(10), 2, byNumber.get(5), 'loser');
  source(byNumber.get(11), 1, byNumber.get(9), 'winner');
  source(byNumber.get(11), 2, byNumber.get(6), 'loser');

  return { records, byNumber };
}

function sizeFixture(participants) {
  const records = [];
  let dbId = 1000;
  let nextNumber = 1;
  const make = (side, stage, count) => Array.from({ length: count }, (_, index) => {
    const match = {
      id: `match-db-${dbId++}`,
      match_number: nextNumber++,
      round_number: side === 'losers' ? stage + 2 : stage + 1,
      bracket_side: side,
      round_type: stage === 0 ? 'round_of_16' : 'semifinal',
      player_1: index === 0 && stage === 0 ? { id: `player-${index}`, name: 'Seed 1' } : null,
      player_2: null,
      is_player_2_bye: index === 0 && stage === 0,
      status: index === 0 && stage === 0 ? 'bye' : 'waiting_for_players',
    };
    records.push(match);
    return match;
  });
  const firstCount = participants / 2;
  const winnerRounds = [];
  for (let count = firstCount, stage = 0; count >= 1; count /= 2, stage += 1) winnerRounds.push(make('winners', stage, count));
  for (let round = 0; round < winnerRounds.length - 1; round += 1) {
    winnerRounds[round].forEach((match, index) => {
      match.winner_next_match_number = winnerRounds[round + 1][Math.floor(index / 2)].match_number;
      source(winnerRounds[round + 1][Math.floor(index / 2)], index % 2 + 1, match, 'winner');
    });
  }
  const loserRounds = [];
  for (let stage = 0, count = Math.max(1, firstCount / 2); stage < Math.max(2, 2 * Math.log2(participants) - 2); stage += 1) {
    loserRounds.push(make('losers', stage, Math.max(1, Math.floor(count))));
    if (stage % 2 === 0) count /= 2;
  }
  // Give each persisted loser-side round real feeders so graph stages are derived, not metadata.
  loserRounds.forEach((round, index) => {
    if (!index) return;
    const prior = loserRounds[index - 1];
    round.forEach((target, slot) => {
      const feeder = prior[Math.min(slot, prior.length - 1)];
      feeder.winner_next_match_number = target.match_number;
      source(target, slot % 2 + 1, feeder, 'winner');
    });
  });
  return records;
}

test('Competition 14 stages and source/destination edges preserve natural loser routing', () => {
  const { records, byNumber } = competition14Fixture();
  const bracket = buildApiDoubleEliminationBracket(records);
  const rounds = (side) => bracket.groups.find((group) => group.bracketType === side).rounds;
  const nums = (round) => round.matches.map((match) => match.matchNumber);

  assert.deepEqual(nums(rounds('winners')[0]), [1, 2, 3, 4]);
  assert.deepEqual(nums(rounds('winners')[1]), [5, 6]);
  assert.deepEqual(nums(rounds('losers')[0]), [8, 9]);
  assert.deepEqual(nums(rounds('losers')[1]), [10, 11]);
  assert.equal(bracket.matches.length, records.length);
  assert.equal(new Set(bracket.matches.map((match) => match.id)).size, records.length);

  const edge = (from, kind) => bracket.edges.find((item) => item.sourceId === byNumber.get(from).id && item.result === kind);
  assert.equal(edge(5, 'loser')?.targetId, byNumber.get(10).id);
  assert.equal(edge(6, 'loser')?.targetId, byNumber.get(11).id);
  assert.equal(edge(8, 'winner')?.targetId, byNumber.get(10).id);
  assert.equal(edge(9, 'winner')?.targetId, byNumber.get(11).id);
  assert.equal(bracket.matches.some((match) => match.matchNumber === 10 || match.matchNumber === 11 ? match.isTerminal : false), false);
  assert.equal(bracket.edges.some((item) => byNumber.get(10).id === item.sourceId && item.targetId === byNumber.get(11).id), false);
  assert.ok(!bracket.matches.some((match) => [12, 13].includes(match.matchNumber)));
  assert.ok(!bracket.groups.some((group) => group.rounds.some((round) => /grand final/i.test(round.title))));
});

test('terminal Winners and Losers matches remain independent without a cross-final', () => {
  const bracket = buildApiDoubleEliminationBracket([
    { id: 'db-w1', match_number: 1, bracket_side: 'winners', round_type: 'final', round_number: 8, winner_next_match_number: null },
    { id: 'db-l1', match_number: 2, bracket_side: 'losers', round_type: 'final', round_number: 9, winner_next_match_number: null },
  ]);
  const winners = bracket.groups.find((group) => group.bracketType === 'winners');
  const losers = bracket.groups.find((group) => group.bracketType === 'losers');
  assert.equal(winners.rounds.at(-1).matches[0].isTerminal, true);
  assert.equal(losers.rounds.at(-1).matches[0].isTerminal, true);
  assert.deepEqual(bracket.edges, []);
  assert.equal(bracket.matches.length, 2);
});

for (const size of [4, 8, 16]) {
  test(`${size}-participant progression keeps every persisted match visible without overlap`, () => {
    const records = sizeFixture(size);
    const bracket = buildApiDoubleEliminationBracket(records);
    const ids = bracket.matches.map((match) => match.id);
    assert.equal(ids.length, records.length);
    assert.equal(new Set(ids).size, records.length);
    assert.ok(bracket.matches.every((match) => Number.isFinite(match.layoutY)));
    const byeMatch = bracket.matches.find((match) => match.isPlayer2Bye);
    assert.equal(byeMatch.players[1].isBye, true);
    assert.equal(byeMatch.players[0].winner, true);
    for (const group of bracket.groups) {
      for (const round of group.rounds) {
        const positioned = round.matches.map((match) => match.layoutY).sort((a, b) => a - b);
        for (let index = 1; index < positioned.length; index += 1) assert.ok(positioned[index] - positioned[index - 1] >= 82);
      }
    }
    assert.ok(bracket.matches.some((match) => match.isPlayer2Bye));
  });
}

test('incomplete API records remain visible and unresolved future destinations are not fabricated', () => {
  const records = [
    { id: 'db-1', match_number: 1, bracket_side: 'winners', round_type: 'quarterfinal', winner_next_match_number: 99, player_1: { id: 'p1', name: 'P1' }, player_2: null },
    { id: 'db-2', match_number: 2, bracket_side: 'losers', round_type: 'semifinal', player_1_source_match_id: 'db-missing', player_1_source_result: 'winner' },
  ];
  const bracket = buildApiDoubleEliminationBracket(records);
  assert.equal(bracket.matches.length, 2);
  assert.deepEqual(bracket.edges, []);
  assert.equal(bracket.matches[0].isTerminal, false);
  assert.ok(bracket.warnings.some((warning) => warning.code === 'missing-source-match'));
  assert.ok(!bracket.matches.some((match) => match.matchNumber === 99));
});

test('single-elimination brackets use the persisted graph without inventing a final or numeric results', () => {
  const records = [
    { id: 'single-db-1', match_number: 1, round_number: 1, round_type: 'semi_final', bracket_side: null, status: 'completed', player_1: { id: 1, name: 'A' }, player_2: { id: 2, name: 'B' }, winner_id: 1, result_type: 'winner_only', player_1_score: 0, player_2_score: 0, winner_next_match_number: 3 },
    { id: 'single-db-2', match_number: 2, round_number: 1, round_type: 'semi_final', bracket_side: null, status: 'ready', player_1: { id: 3, name: 'C' }, player_2: { id: 4, name: 'D' }, winner_next_match_number: 3 },
    { id: 'single-db-3', match_number: 3, round_number: 2, round_type: 'final', bracket_side: null, status: 'waiting_for_players', player_1_source_match_id: 'single-db-1', player_1_source_result: 'winner', player_2_source_match_id: 'single-db-2', player_2_source_result: 'winner' },
  ];
  const bracket = buildApiTournamentBracket(records, { format: 'Single Elimination' });
  const final = bracket.groups[0].rounds.at(-1).matches[0];

  assert.equal(bracket.eliminationType, 'single');
  assert.equal(bracket.matches.length, records.length);
  assert.equal(bracket.edges.length, 2);
  assert.equal(final.round, 'Final');
  assert.equal(final.players[0], null);
  assert.equal(bracket.matches[0].result_type, 'winner_only');
  assert.equal(bracket.matches[0].players[0].score, null);
  assert.deepEqual(bracket.edges.map((edge) => [edge.sourceId, edge.targetId]), [
    ['single-db-1', 'single-db-3'],
    ['single-db-2', 'single-db-3'],
  ]);
  assert.ok(!bracket.matches.some((match) => /grand final/i.test(match.round)));
});

test('recorded unit scores preserve explicit zero while winner-only zeroes stay hidden', () => {
  const bracket = buildApiTournamentBracket([
    { id: 'score-db-1', match_number: 1, round_type: 'final', bracket_side: null, result_type: 'recorded_units', status: 'completed', player_1: { id: 1, name: 'A' }, player_2: { id: 2, name: 'B' }, player_1_score: 0, player_2_score: 1, winner_id: 2 },
    { id: 'score-db-2', match_number: 2, round_type: 'final', bracket_side: null, result_type: 'winner_only', status: 'completed', player_1: { id: 3, name: 'C', score: 0 }, player_2: { id: 4, name: 'D', score: 0 }, player_1_score: 0, player_2_score: 0, winner_id: 3 },
  ], { format: 'Single Elimination' });
  const [recorded, administrative] = bracket.groups[0].rounds[0].matches;

  assert.equal(recorded.players[0].score, '0');
  assert.equal(recorded.players[1].score, '1');
  assert.equal(administrative.players[0].score, null);
  assert.equal(administrative.players[1].score, null);
});
