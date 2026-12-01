import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterLeagueMatches,
  getLeagueMatchQuery,
  getPublicLeagueMatchRoute,
  getLeagueRoundNumbers,
  getLeagueMatchResult,
  groupLeagueMatches,
  paginateLeagueMatches,
} from './leagueMatches.js';

function fixture(id, roundNumber, extra = {}) {
  return {
    id,
    roundNumber,
    player1: { name: `Player ${id}` },
    player2: { name: `Opponent ${id}` },
    status: 'ready',
    scheduledAt: null,
    ...extra,
  };
}

test('groups a 780-fixture, 39-round schedule without losing fixture identity', () => {
  const matches = Array.from({ length: 780 }, (_, index) => fixture(index + 1, Math.floor(index / 20) + 1));
  const groups = groupLeagueMatches(matches);

  assert.equal(groups.length, 39);
  assert.deepEqual(groups.map((round) => round.roundNumber), Array.from({ length: 39 }, (_, index) => index + 1));
  assert.ok(groups.every((round) => round.matches.length === 20));
  assert.equal(new Set(groups.flatMap((round) => round.matches.map((match) => match.id))).size, 780);
  assert.equal(getLeagueRoundNumbers(39, groups.flatMap((round) => round.matches)).length, 39);
});

test('round navigation follows league round metadata and actual returned round numbers', () => {
  assert.deepEqual(getLeagueRoundNumbers(3, [fixture(1, 2), fixture(2, 5)]), [1, 2, 3, 4, 5]);
  assert.deepEqual(getLeagueRoundNumbers(null, [fixture(1, 3)]), [1, 2, 3]);
});

test('round requests use only the confirmed API pagination and round parameters', () => {
  assert.deepEqual(getLeagueMatchQuery({ page: 2, perPage: 50, roundNumber: 39 }), {
    page: 2,
    per_page: 50,
    round_number: 39,
  });
  assert.deepEqual(getLeagueMatchQuery({}), { page: 1, per_page: 50 });
});

test('pagination covers the complete fixture set once across API-sized pages', () => {
  const matches = Array.from({ length: 780 }, (_, index) => fixture(index + 1, Math.floor(index / 20) + 1));
  const pages = Array.from({ length: 16 }, (_, index) => paginateLeagueMatches(matches, index + 1, 50));
  const ids = pages.flatMap((page) => page.items.map((match) => match.id));

  assert.equal(pages[0].pagination.total, 780);
  assert.equal(pages[0].pagination.totalPages, 16);
  assert.equal(pages.at(-1).items.length, 30);
  assert.equal(ids.length, 780);
  assert.equal(new Set(ids).size, 780);
});

test('search and status/schedule filters apply together to player names', () => {
  const matches = [
    fixture(1, 1, { player1: { name: 'Ahmed Hassan' }, status: 'ready' }),
    fixture(2, 1, { player2: { name: 'Ahmed Hassan' }, status: 'completed', scheduledAt: '2026-10-20T15:00:00Z' }),
    fixture(3, 2, { player1: { name: 'Mona Ali' }, status: 'ready', scheduledAt: '2026-10-21T15:00:00Z' }),
  ];

  assert.deepEqual(filterLeagueMatches(matches, { query: 'ahmed', status: 'completed', schedule: 'scheduled' }).map((match) => match.id), [2]);
  assert.deepEqual(filterLeagueMatches(matches, { schedule: 'unscheduled' }).map((match) => match.id), [1]);
});

test('winner-only and unplayed matches never display their stored 0–0 as a score', () => {
  assert.deepEqual(getLeagueMatchResult({ resultType: 'recorded_units', score1: 5, score2: 3 }), {
    type: 'score', player1Score: 5, player2Score: 3,
  });
  assert.deepEqual(getLeagueMatchResult({ resultType: 'winner_only', score1: 0, score2: 0, winnerId: 7 }), {
    type: 'winner', winnerId: 7,
  });
  assert.deepEqual(getLeagueMatchResult({ resultType: 'none', score1: 0, score2: 0 }), { type: 'none' });
});

test('public details route exists only for a live public fixture', () => {
  assert.deepEqual(getPublicLeagueMatchRoute({ id: 17, status: 'in_progress' }), {
    name: 'live-match-detail',
    params: { id: 17 },
  });
  assert.equal(getPublicLeagueMatchRoute({ id: 18, status: 'completed' }), null);
  assert.equal(getPublicLeagueMatchRoute({ id: 19, status: 'ready' }), null);
});
