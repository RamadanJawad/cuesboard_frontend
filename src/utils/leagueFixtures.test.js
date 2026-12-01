import test from 'node:test';
import assert from 'node:assert/strict';
import {
  approvedDistinctPlayerIds,
  isWinnerOnlyMatch,
  leagueGenerationPayload,
  mergeMatchPages,
  paginateRows,
  recordedMatchScore,
  validateRoundRobinFixtures,
} from './leagueFixtures.js';

function roundRobinFixtureSet(playerCount) {
  const players = Array.from({ length: playerCount }, (_, index) => String(index + 1));
  let circle = players.slice();
  const matches = [];
  let matchNumber = 1;
  for (let round = 1; round < playerCount; round += 1) {
    for (let index = 0; index < playerCount / 2; index += 1) {
      matches.push({
        id: String(matchNumber),
        match_number: matchNumber,
        round_number: round,
        round_type: 'regular_round',
        status: 'ready',
        player_1_id: Number(circle[index]),
        player_2_id: Number(circle[playerCount - 1 - index]),
        scheduled_at: null,
        venue_id: null,
        table_number: null,
        winner_id: null,
        loser_id: null,
        winner_next_match_number: null,
        loser_next_match_number: null,
        bracket_side: null,
        player_1_source_match_id: null,
        player_2_source_match_id: null,
      });
      matchNumber += 1;
    }
    circle = [circle[0], circle[playerCount - 1], ...circle.slice(1, playerCount - 1)];
  }
  return { players, matches };
}

test('approved player count uses distinct approved Player IDs only', () => {
  assert.deepEqual(approvedDistinctPlayerIds([
    { playerId: '7', approvalStatus: 'approved' },
    { playerId: 7, approvalStatus: 'approved' },
    { playerId: '8', approvalStatus: 'pending' },
    { playerId: '', approvalStatus: 'approved' },
  ]), ['7']);
});

test('winner-only results never display stored zero scores as a played 0–0', () => {
  const adminWinner = { status: 'completed', result_type: 'winner_only', player_1_score: 0, player_2_score: 0, winner_id: 5 };
  assert.equal(isWinnerOnlyMatch(adminWinner), true);
  assert.equal(recordedMatchScore(adminWinner), '');
  assert.equal(isWinnerOnlyMatch({ status: 'completed', player_1_score: 0, player_2_score: 0, winner_id: 5 }), true);
  assert.equal(recordedMatchScore({ status: 'ready', result_type: 'none', player_1_score: 0, player_2_score: 0 }), '');
  assert.equal(recordedMatchScore({ status: 'completed', result_type: 'recorded_units', player_1_score: 2, player_2_score: 1 }), '2–1');
});

test('League fixture generation sends the requested scheduling choice without a creation mode', () => {
  assert.deepEqual(leagueGenerationPayload('11'), {
    method: 'POST',
    path: '/api/organizer/matches/generate',
    body: { competition_id: 11, schedule_matches: true },
  });
  assert.deepEqual(leagueGenerationPayload('11', false), {
    method: 'POST',
    path: '/api/organizer/matches/generate',
    body: { competition_id: 11, schedule_matches: false },
  });
});

test('40-player fixture validation checks all 780 matches and round structure', () => {
  const { players, matches } = roundRobinFixtureSet(40);
  const result = validateRoundRobinFixtures(matches, players);
  assert.equal(result.valid, true, result.errors.join('\n'));
  assert.equal(result.matchCount, 780);
  assert.equal(result.uniquePairCount, 780);
  assert.equal(result.roundCount, 39);
  assert.ok(result.perRound.every((round) => round.playerCount === 40));
});

test('fixture validation rejects repeat pairings and same-round player conflicts', () => {
  const { players, matches } = roundRobinFixtureSet(4);
  matches[1].player_1_id = matches[0].player_1_id;
  const result = validateRoundRobinFixtures(matches, players);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes('Duplicate player pairing')));
  assert.ok(result.errors.some((error) => error.includes('more than once in round')));
});

test('initial fixture validation checks ready unscheduled state, while refreshed fixtures allow results', () => {
  const { players, matches } = roundRobinFixtureSet(4);
  matches[0].status = 'completed';
  matches[0].winner_id = 1;
  matches[0].loser_id = 4;
  matches[0].player_1_score = 2;
  matches[0].player_2_score = 0;

  const initial = validateRoundRobinFixtures(matches, players);
  assert.equal(initial.valid, false);
  assert.ok(initial.errors.some((error) => error.includes('not generated in ready state')));
  assert.ok(initial.errors.some((error) => error.includes('already has a result')));

  const refreshed = validateRoundRobinFixtures(matches, players, { initialState: false });
  assert.equal(refreshed.valid, true, refreshed.errors.join('\n'));
});

test('client pagination covers all fixture rows without overlap', () => {
  const rows = Array.from({ length: 780 }, (_, index) => index + 1);
  const first = paginateRows(rows, 1, 25);
  const last = paginateRows(rows, 99, 25);
  assert.equal(first.total, 780);
  assert.equal(first.pageCount, 32);
  assert.deepEqual([first.from, first.to, first.items.length], [1, 25, 25]);
  assert.deepEqual([last.currentPage, last.from, last.to, last.items.length], [32, 776, 780, 5]);
  assert.equal(new Set([...first.items, ...last.items]).size, 30);
});

test('organizer match paging appends rows without duplicates and keeps the newest match data', () => {
  const merged = mergeMatchPages(
    [{ id: '840', status: 'notScheduled' }],
    [{ id: '840', status: 'completed' }, { id: '841', status: 'notScheduled' }],
  );
  assert.deepEqual(merged, [
    { id: '840', status: 'completed' },
    { id: '841', status: 'notScheduled' },
  ]);
});
