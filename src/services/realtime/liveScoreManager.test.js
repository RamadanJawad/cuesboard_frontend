import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createLiveScoreManager,
  normalizeChallengeDeletedEvent,
  normalizeChallengeScoreEvent,
  normalizeScoreEvent,
  scoreRevisionFromPair,
} from './liveScoreManager.js';
import { patchBracketNumericScore, patchPublicMatchScore } from '../../utils/liveScorePatches.js';

function scoreEvent({ competitionId = 12, matchId = 29, playerOne = 3, playerTwo = 1, revision = playerOne + playerTwo } = {}) {
  return {
    event_version: 1,
    competition_id: competitionId,
    match_id: matchId,
    score_revision: revision,
    score: { player_1: playerOne, player_2: playerTwo },
    updated_at: '2026-10-20T12:34:56.000000Z',
  };
}

function fakeEcho() {
  const channels = new Map();
  const leaves = [];
  const connectionHandlers = new Map();
  const echo = {
    channels,
    leaves,
    connectionHandlers,
    connector: { pusher: { connection: { bind(name, handler) { connectionHandlers.set(name, handler); } } } },
    channel(name) {
      if (!channels.has(name)) {
        const listeners = new Map();
        channels.set(name, {
          listeners,
          listen(eventName, handler) { listeners.set(eventName, handler); return this; },
        });
      }
      return channels.get(name);
    },
    leave(name) { leaves.push(name); channels.delete(name); },
    disconnect() {},
  };
  return echo;
}

test('score payload validation accepts the backend monotonic revision independently from score totals', () => {
  assert.deepEqual(normalizeScoreEvent(scoreEvent(), 12), {
    eventVersion: 1,
    competitionId: '12',
    matchId: '29',
    scoreRevision: 4,
    score: { player_1: 3, player_2: 1 },
    updatedAt: '2026-10-20T12:34:56.000000Z',
  });
  assert.equal(normalizeScoreEvent(scoreEvent(), 13), null);
  assert.equal(normalizeScoreEvent({ ...scoreEvent(), score_revision: 5 }, 12).scoreRevision, 5);
  assert.equal(normalizeScoreEvent({ ...scoreEvent(), event_version: 2 }, 12), null);
  assert.equal(normalizeScoreEvent({ ...scoreEvent(), score: { player_1: -1, player_2: 1 } }, 12), null);
  assert.equal(scoreRevisionFromPair({ player_1: 0, player_2: 2 }), 2);
  assert.equal(scoreRevisionFromPair({ player_1: null, player_2: 2 }), null);
});

test('subscriptions share one channel listener and leave only after the last consumer releases it', () => {
  const echo = fakeEcho();
  let echoCreations = 0;
  const manager = createLiveScoreManager({ echoFactory: () => { echoCreations += 1; return echo; } });
  const received = [];
  const first = manager.createSubscription([12], { onScore: (event) => received.push(`first:${event.matchId}`) });
  const second = manager.createSubscription([12], { onScore: (event) => received.push(`second:${event.matchId}`) });

  assert.equal(manager.channelCount, 1);
  assert.equal(echoCreations, 1);
  assert.equal(echo.channels.size, 1);
  const channel = echo.channels.get('competition.12.scores');
  assert.ok(channel.listeners.has('.match.score.updated'));
  channel.listeners.get('.match.score.updated')(scoreEvent());
  assert.deepEqual(received, ['first:29', 'second:29']);

  first.unsubscribe();
  assert.deepEqual(echo.leaves, []);
  second.unsubscribe();
  assert.deepEqual(echo.leaves, ['competition.12.scores']);
  assert.equal(manager.channelCount, 0);
});

test('connection restoration asks active consumers to resynchronize', () => {
  const echo = fakeEcho();
  const manager = createLiveScoreManager({ echoFactory: () => echo });
  let resyncs = 0;
  manager.createSubscription([12], { onReconnect: () => { resyncs += 1; } });
  const stateChange = echo.connectionHandlers.get('state_change');

  stateChange({ current: 'connected', previous: 'connecting' });
  stateChange({ current: 'disconnected', previous: 'connected' });
  stateChange({ current: 'connected', previous: 'connecting' });
  assert.equal(resyncs, 2);
});

test('stale and duplicate events are rejected independently for each Match', () => {
  const echo = fakeEcho();
  const manager = createLiveScoreManager({ echoFactory: () => echo });
  const received = [];
  manager.createSubscription([12, 13], { onScore: (event) => received.push(event) });

  echo.channels.get('competition.12.scores').listeners.get('.match.score.updated')(scoreEvent({ matchId: 29, playerOne: 2, playerTwo: 0 }));
  echo.channels.get('competition.12.scores').listeners.get('.match.score.updated')(scoreEvent({ matchId: 29, playerOne: 2, playerTwo: 0 }));
  echo.channels.get('competition.12.scores').listeners.get('.match.score.updated')(scoreEvent({ matchId: 29, playerOne: 1, playerTwo: 0 }));
  echo.channels.get('competition.12.scores').listeners.get('.match.score.updated')(scoreEvent({ matchId: 30, playerOne: 0, playerTwo: 1 }));
  echo.channels.get('competition.13.scores').listeners.get('.match.score.updated')(scoreEvent({ competitionId: 13, matchId: 29, playerOne: 0, playerTwo: 1 }));

  assert.equal(received.length, 3);
  assert.equal(received[0].scoreRevision, 2);
  assert.equal(received[1].matchId, '30');
  assert.equal(received[2].competitionId, '13');
  assert.equal(manager.getLatestScore(12, 29).scoreRevision, 2);
  assert.equal(manager.getLatestScore(12, 30).scoreRevision, 1);
  assert.equal(manager.getLatestScore(13, 29).scoreRevision, 1);
});

test('REST reconciliation retains a newer socket score and accepts a later authoritative REST score', () => {
  const echo = fakeEcho();
  const manager = createLiveScoreManager({ echoFactory: () => echo });
  manager.createSubscription([12], {});
  const listener = echo.channels.get('competition.12.scores').listeners.get('.match.score.updated');
  listener(scoreEvent({ playerOne: 4, playerTwo: 2 }));

  assert.deepEqual(manager.reconcileRestScore(12, 29, { playerOne: 3, playerTwo: 2 }), {
    playerOne: 4,
    playerTwo: 2,
  });
  assert.deepEqual(manager.reconcileRestScore(12, 29, null), {
    player_1: 4,
    player_2: 2,
  });
  assert.deepEqual(manager.reconcileRestScore(12, 29, { playerOne: 5, playerTwo: 2 }), {
    playerOne: 5,
    playerTwo: 2,
  });
  assert.deepEqual(manager.reconcileRestScore(12, 29, { playerOne: 3, playerTwo: 2 }), {
    playerOne: 5,
    playerTwo: 2,
  });
});

test('REST reconciliation preserves a monotonic backend revision when a correction lowers the score sum', () => {
  const manager = createLiveScoreManager({ echoFactory: fakeEcho });
  const corrected = manager.reconcileRestScore(12, 29, { player_1: 3, player_2: 1 }, 7);

  assert.deepEqual(corrected, { player_1: 3, player_2: 1 });
  assert.equal(manager.getLatestScore(12, 29).scoreRevision, 7);
});

test('Challenge events use an isolated public channel, revision cache, and listener lifecycle', () => {
  const echo = fakeEcho();
  const manager = createLiveScoreManager({ echoFactory: () => echo });
  const challengeEvents = [];
  const matchEvents = [];
  let challengeReconnects = 0;
  const challenge = manager.createChallengeSubscription([42], {
    onScore: (event) => challengeEvents.push(event),
    onReconnect: () => { challengeReconnects += 1; },
  });
  const competition = manager.createSubscription([42], {
    onScore: (event) => matchEvents.push(event),
  });
  assert.deepEqual(manager.getSubscribedChallengeIds(), ['42']);
  assert.ok(echo.channels.has('challenge.42.scores'));
  assert.ok(echo.channels.has('competition.42.scores'));
  assert.ok(echo.channels.get('challenge.42.scores').listeners.has('.challenge.score.updated'));

  const challengeEvent = {
    event_version: 1,
    challenge_id: 42,
    score_revision: 5,
    player_1_score: 3,
    player_2_score: 2,
    challenge_statuses: 'in_progress',
    winner_id: null,
    current_unit_id: 91,
    updated_at: '2026-11-15T12:00:00Z',
  };
  const normalized = normalizeChallengeScoreEvent(challengeEvent, 42);
  assert.equal(normalized.challengeId, '42');
  assert.equal(normalized.scoreRevision, 5);
  assert.equal(normalizeChallengeScoreEvent({ ...challengeEvent, event_version: 2 }, 42), null);
  assert.equal(normalizeChallengeScoreEvent({ ...challengeEvent, challenge_statuses: 'pending' }, 42), null);

  const challengeListener = echo.channels.get('challenge.42.scores').listeners.get('.challenge.score.updated');
  challengeListener(challengeEvent);
  challengeListener(challengeEvent);
  challengeListener({ ...challengeEvent, score_revision: 4, player_1_score: 2 });
  challengeListener({ ...challengeEvent, challenge_id: 43, score_revision: 6 });
  assert.equal(challengeEvents.length, 1);
  assert.equal(challengeEvents[0].currentUnitId, '91');
  assert.equal(manager.getLatestChallengeScore(42).scoreRevision, 5);
  assert.equal(matchEvents.length, 0, 'Challenge updates do not enter the Competition Match callback');
  assert.deepEqual(manager.reconcileRestChallengeScore(42, { player_1: 1, player_2: 1 }, 4), { player_1: 3, player_2: 2 });

  echo.connectionHandlers.get('state_change')({ current: 'connected', previous: 'connecting' });
  assert.equal(challengeReconnects, 1);
  challenge.unsubscribe();
  assert.deepEqual(manager.getSubscribedChallengeIds(), []);
  assert.ok(echo.channels.has('competition.42.scores'), 'the Competition Match channel remains subscribed');
  competition.unsubscribe();
  manager.resetForTests();
});

test('challenge.deleted uses its own alias, clears the score cache, and does not touch Competition subscriptions', () => {
  const echo = fakeEcho();
  const manager = createLiveScoreManager({ echoFactory: () => echo });
  const deletedEvents = [];
  const scores = [];
  const challenge = manager.createChallengeSubscription([42], {
    onScore: (event) => scores.push(event),
    onDeleted: (event) => deletedEvents.push(event),
  });
  const competition = manager.createSubscription([42], { onScore: () => assert.fail('Challenge event reached the Competition listener') });
  const channel = echo.channels.get('challenge.42.scores');
  assert.ok(channel.listeners.has('.challenge.deleted'));
  assert.equal(normalizeChallengeDeletedEvent({ event_version: 1, challenge_id: 42, deleted: true }, 42).challengeId, '42');
  assert.equal(normalizeChallengeDeletedEvent({ event_version: 1, challenge_id: 43, deleted: true }, 42), null);
  assert.equal(normalizeChallengeDeletedEvent({ event_version: 1, challenge_id: 42, deleted: false }, 42), null);

  channel.listeners.get('.challenge.score.updated')({
    event_version: 1, challenge_id: 42, score_revision: 3, player_1_score: 2, player_2_score: 1,
    challenge_statuses: 'in_progress', winner_id: null, current_unit_id: 7,
  });
  assert.equal(manager.getLatestChallengeScore(42).scoreRevision, 3);
  channel.listeners.get('.challenge.deleted')({ event_version: 1, challenge_id: 42, deleted: true });
  channel.listeners.get('.challenge.score.updated')({
    event_version: 1, challenge_id: 42, score_revision: 4, player_1_score: 3, player_2_score: 1,
    challenge_statuses: 'in_progress', winner_id: null, current_unit_id: 8,
  });

  assert.deepEqual(deletedEvents, [{ eventVersion: 1, challengeId: '42', deleted: true }]);
  assert.equal(manager.getLatestChallengeScore(42), null);
  assert.equal(scores.length, 1);
  assert.ok(echo.channels.has('competition.42.scores'));
  assert.deepEqual(manager.getSubscribedChallengeIds(), ['42']);
  challenge.unsubscribe();
  assert.ok(echo.channels.has('competition.42.scores'));
  competition.unsubscribe();
  manager.resetForTests();
});

test('final numeric score patches preserve bracket structure and unrelated match data', () => {
  const bracket = {
    groups: [{ rounds: [{ matches: [{ id: '29', status: 'in_progress', winnerId: null, players: [{ id: 'p1', score: null }, { id: 'p2', score: null }] }] }] }],
    matches: [{ id: '29', status: 'in_progress', winnerId: null, players: [{ id: 'p1', score: null }, { id: 'p2', score: null }] }],
    edges: [{ id: '29:30' }],
  };
  const event = normalizeScoreEvent(scoreEvent({ playerOne: 5, playerTwo: 3, revision: 8 }), 12);
  assert.equal(patchBracketNumericScore(bracket, event), true);
  assert.deepEqual(bracket.matches[0].players.map((player) => player.score), ['5', '3']);
  assert.equal(bracket.matches[0].status, 'in_progress');
  assert.equal(bracket.matches[0].winnerId, null);
  assert.deepEqual(bracket.edges, [{ id: '29:30' }]);

  const publicMatch = patchPublicMatchScore({ id: 29, status: 'in_progress', winnerId: null, score1: null, score2: null }, event);
  assert.equal(publicMatch.score1, 5);
  assert.equal(publicMatch.score2, 3);
  assert.equal(publicMatch.status, 'in_progress');
  assert.equal(publicMatch.winnerId, null);
});
