import assert from 'node:assert/strict';
import test from 'node:test';
import home from './home.js';
import live from './live.js';
import liveDetail from './liveDetail.js';
import tournamentDetail from './tournamentDetail.js';
import { patchBracketNumericScore } from '../../utils/liveScorePatches.js';

const event = {
  competitionId: '12',
  matchId: '29',
  scoreRevision: 8,
  score: { player_1: 5, player_2: 3 },
};

test('live listing score mutation updates only the exact Match score', () => {
  const state = live.state();
  state.items = [{
    competitionId: 12,
    name: 'Keep this competition',
    liveMatches: [{ id: 29, match: { score: { playerOne: 4, playerTwo: 3 }, players: [{ name: 'One' }, { name: 'Two' }] } }],
  }, {
    competitionId: 13,
    name: 'Keep this other competition',
    liveMatches: [{ id: 29, match: { score: { playerOne: 1, playerTwo: 0 } } }],
  }];
  const unrelatedCompetition = state.items[1];
  live.mutations.PATCH_MATCH_SCORE(state, event);

  assert.deepEqual(state.items[0].liveMatches[0].match.score, { playerOne: 5, playerTwo: 3 });
  assert.equal(state.items[0].name, 'Keep this competition');
  assert.equal(state.items[1], unrelatedCompetition);
  assert.deepEqual(state.items[1].liveMatches[0].match.score, { playerOne: 1, playerTwo: 0 });
});

test('homepage score mutation preserves player assignments and ignores a same-ID Match in another Competition', () => {
  const state = home.state();
  state.liveMatches = [{
    id: 29,
    competitionId: 12,
    competitionName: 'Keep the title',
    players: [{ id: 'p1', name: 'One', score: 4 }, { id: 'p2', name: 'Two', score: 3 }],
  }, {
    id: 29,
    competitionId: 13,
    players: [{ score: 1 }, { score: 0 }],
  }];
  home.mutations.PATCH_LIVE_MATCH_SCORE(state, event);

  assert.deepEqual(state.liveMatches[0].players.map((player) => player.score), [5, 3]);
  assert.equal(state.liveMatches[0].competitionName, 'Keep the title');
  assert.deepEqual(state.liveMatches[1].players.map((player) => player.score), [1, 0]);
});

test('live match details accept a completed final score without changing lifecycle fields', () => {
  const state = liveDetail.state();
  state.match = {
    id: 29,
    competitionId: 12,
    status: 'completed',
    winnerId: 'p1',
    match: { score: { playerOne: 4, playerTwo: 3 }, players: [{ id: 'p1' }, { id: 'p2' }] },
  };
  liveDetail.mutations.PATCH_MATCH_SCORE(state, event);

  assert.deepEqual(state.match.match.score, { playerOne: 5, playerTwo: 3 });
  assert.equal(state.match.status, 'completed');
  assert.equal(state.match.winnerId, 'p1');
  assert.deepEqual(state.match.match.players.map((player) => player.id), ['p1', 'p2']);
});

test('public bracket and organizer score adapters leave graph and lifecycle data intact', () => {
  const bracket = {
    matches: [{ id: '29', status: 'completed', winnerId: 'p1', players: [{ id: 'p1', score: '4' }, { id: 'p2', score: '3' }] }],
    edges: [{ sourceId: '29', targetId: '30' }],
  };
  const edges = bracket.edges;
  assert.equal(patchBracketNumericScore(bracket, event), true);
  assert.deepEqual(bracket.matches[0].players.map((player) => player.score), ['5', '3']);
  assert.equal(bracket.matches[0].status, 'completed');
  assert.equal(bracket.matches[0].winnerId, 'p1');
  assert.equal(bracket.edges, edges);
});

test('public tournament store updates numeric scores without replacing match data', () => {
  const state = tournamentDetail.state();
  const match = { id: 29, status: 'in_progress', resultType: 'recorded_units', score1: 4, score2: 3, winnerId: null };
  state.tournament = { id: 12, detail: { matches: [match] } };
  tournamentDetail.mutations.PATCH_MATCH_SCORE(state, event);

  assert.equal(state.tournament.detail.matches[0].score1, 5);
  assert.equal(state.tournament.detail.matches[0].score2, 3);
  assert.equal(state.tournament.detail.matches[0].status, 'in_progress');
  assert.equal(state.tournament.detail.matches[0].resultType, 'recorded_units');
  assert.equal(state.tournament.detail.matches[0].winnerId, null);
});
