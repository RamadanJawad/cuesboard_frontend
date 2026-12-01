import test from 'node:test';
import assert from 'node:assert/strict';
import { homeLiveMatchRoute, liveMatchRoute, tournamentDetailsRoute } from './liveRoutes.js';

test('Live rows open their own Match ID and preserve the Competition ID separately', () => {
  assert.deepEqual(liveMatchRoute({ id: 29, competitionId: 12 }, 12), {
    name: 'live-match-detail',
    params: { id: 29 },
    query: { competitionId: 12 },
  });
  assert.deepEqual(liveMatchRoute({ featuredLiveMatchId: 582, competitionId: 82 }), {
    name: 'live-match-detail',
    params: { id: 582 },
    query: { competitionId: 82 },
  });
  assert.equal(liveMatchRoute({ featuredLiveMatchId: null, competitionId: 82 }), null);
});

test('Tournament Details uses the competition ID', () => {
  assert.deepEqual(tournamentDetailsRoute(82), { name: 'tournament-detail', params: { id: 82 } });
  assert.equal(tournamentDetailsRoute({ competitionId: 82, publicRoute: '/tournaments/82' }), '/tournaments/82');
  assert.equal(tournamentDetailsRoute(null), null);
});

test('Home live cards route with the match ID and keep the competition ID separate', () => {
  assert.deepEqual(homeLiveMatchRoute({ id: 29, competitionId: 12 }), {
    name: 'live-match-detail',
    params: { id: 29 },
    query: { competitionId: 12 },
  });
  assert.equal(homeLiveMatchRoute({ id: null, competitionId: 12 }), null);
});
