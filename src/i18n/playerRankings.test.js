import test from 'node:test';
import assert from 'node:assert/strict';
import en from './locales/en.js';
import ar from './locales/ar.js';

test('player ranking labels are present in English and Arabic', () => {
  assert.deepEqual(en.playerRankings, {
    snookerRankings: 'Snooker Rankings',
    internationalRanking: 'International Ranking',
    cueStandingsRanking: 'CueBoard Ranking',
    billiardsRankings: 'Billiards Rankings',
    billiardsRanking: 'Billiards Ranking',
  });
  assert.deepEqual(ar.playerRankings, {
    snookerRankings: 'تصنيفات السنوكر',
    internationalRanking: 'التصنيف العالمي',
    cueStandingsRanking: 'تصنيف CueBoard',
    billiardsRankings: 'تصنيفات البلياردو',
    billiardsRanking: 'تصنيف البلياردو',
  });
});
