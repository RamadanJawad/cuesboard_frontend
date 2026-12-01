import test from 'node:test';
import assert from 'node:assert/strict';
import { formatBilliardsRanking, normalizeBilliardsRanking } from './playerRankings.js';
import { mapLeaguePlayer } from './leagueMatchApi.js';

test('normalizes non-negative Billiards rankings without treating zero as missing', () => {
  assert.equal(normalizeBilliardsRanking(0), 0);
  assert.equal(normalizeBilliardsRanking('0'), 0);
  assert.equal(normalizeBilliardsRanking(17), 17);
  for (const value of [null, undefined, '', -1, 1.5, 'unknown']) {
    assert.equal(normalizeBilliardsRanking(value), null);
  }
});

test('formats zero, positive, and missing Billiards rankings for cards and tables', () => {
  assert.equal(formatBilliardsRanking(0), '#0');
  assert.equal(formatBilliardsRanking(17), '#17');
  assert.equal(formatBilliardsRanking(0, { prefix: false }), '0');
  assert.equal(formatBilliardsRanking(null), '—');
});

test('League player mapping keeps all three independent ranking values', () => {
  const player = mapLeaguePlayer({
    id: 8,
    name: 'Player One',
    international_rank: 12,
    cue_rank: 8,
    billiards_ranking: 0,
  });
  assert.equal(player.internationalRank, 12);
  assert.equal(player.cueRank, 8);
  assert.equal(player.billiardsRanking, 0);
});
