import Echo from 'laravel-echo';
import Pusher from 'pusher-js';

const EVENT_NAME = '.match.score.updated';
const SCORE_EVENT_VERSION = 1;
const CHALLENGE_EVENT_NAME = '.challenge.score.updated';
const CHALLENGE_DELETED_EVENT_NAME = '.challenge.deleted';
const CHALLENGE_EVENT_VERSION = 1;

function normalizeId(value) {
  if (value == null || value === '') return null;
  const id = String(value).trim();
  return id || null;
}

function normalizeScoreValue(value) {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) return null;
  return value;
}

function normalizeRestScoreValue(value) {
  if (typeof value === 'number') return normalizeScoreValue(value);
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    const normalized = Number(value.trim());
    return normalizeScoreValue(normalized);
  }
  return null;
}

export function scoreRevisionFromPair(score) {
  if (!score || typeof score !== 'object') return null;
  const playerOne = normalizeRestScoreValue(score.player_1 ?? score.playerOne);
  const playerTwo = normalizeRestScoreValue(score.player_2 ?? score.playerTwo);
  if (playerOne == null || playerTwo == null) return null;
  const revision = playerOne + playerTwo;
  return Number.isSafeInteger(revision) ? revision : null;
}

export function normalizeScoreEvent(event, expectedCompetitionId = null) {
  if (!event || typeof event !== 'object' || event.event_version !== SCORE_EVENT_VERSION) return null;
  const competitionId = normalizeId(event.competition_id);
  const matchId = normalizeId(event.match_id);
  const playerOne = normalizeScoreValue(event.score?.player_1);
  const playerTwo = normalizeScoreValue(event.score?.player_2);
  const scoreRevision = normalizeScoreValue(event.score_revision);
  if (!competitionId || !matchId || playerOne == null || playerTwo == null || scoreRevision == null) return null;
  if (expectedCompetitionId != null && competitionId !== normalizeId(expectedCompetitionId)) return null;
  return {
    eventVersion: SCORE_EVENT_VERSION,
    competitionId,
    matchId,
    scoreRevision,
    score: { player_1: playerOne, player_2: playerTwo },
    updatedAt: typeof event.updated_at === 'string' ? event.updated_at : null,
  };
}

export function normalizeChallengeScoreEvent(event, expectedChallengeId = null) {
  if (!event || typeof event !== 'object' || event.event_version !== CHALLENGE_EVENT_VERSION) return null;
  const challengeId = normalizeId(event.challenge_id);
  const scoreRevision = normalizeScoreValue(event.score_revision);
  const playerOne = normalizeScoreValue(event.player_1_score);
  const playerTwo = normalizeScoreValue(event.player_2_score);
  const status = String(event.challenge_statuses || '');
  if (!challengeId || scoreRevision == null || playerOne == null || playerTwo == null
    || !['in_progress', 'completed', 'cancelled'].includes(status)) return null;
  if (expectedChallengeId != null && challengeId !== normalizeId(expectedChallengeId)) return null;
  return {
    eventVersion: CHALLENGE_EVENT_VERSION,
    challengeId,
    scoreRevision,
    playerOneScore: playerOne,
    playerTwoScore: playerTwo,
    challengeStatuses: status,
    winnerId: event.winner_id == null ? null : normalizeId(event.winner_id),
    currentUnitId: event.current_unit_id == null ? null : normalizeId(event.current_unit_id),
    updatedAt: typeof event.updated_at === 'string' ? event.updated_at : null,
  };
}

export function normalizeChallengeDeletedEvent(event, expectedChallengeId = null) {
  if (!event || typeof event !== 'object' || event.event_version !== CHALLENGE_EVENT_VERSION || event.deleted !== true) return null;
  const challengeId = normalizeId(event.challenge_id);
  if (!challengeId || (expectedChallengeId != null && challengeId !== normalizeId(expectedChallengeId))) return null;
  return { eventVersion: CHALLENGE_EVENT_VERSION, challengeId, deleted: true };
}

function scoreKey(competitionId, matchId) {
  const competition = normalizeId(competitionId);
  const match = normalizeId(matchId);
  return competition && match ? `${competition}:${match}` : null;
}

function makeEcho() {
  const env = import.meta.env || {};
  const key = env.VITE_REVERB_APP_KEY;
  const host = env.VITE_REVERB_HOST;
  if (!key || !host) return null;

  const port = Number(env.VITE_REVERB_PORT) || undefined;
  const scheme = String(env.VITE_REVERB_SCHEME || 'https').toLowerCase();
  if (typeof window !== 'undefined') window.Pusher = Pusher;
  return new Echo({
    broadcaster: 'reverb',
    key,
    wsHost: host,
    wsPort: port || 80,
    wssPort: port || 443,
    forceTLS: scheme === 'https',
    enabledTransports: ['ws', 'wss'],
  });
}

/** A single Echo client and reference-counted Competition channel registry. */
export function createLiveScoreManager({ echoFactory = makeEcho } = {}) {
  let echo = null;
  let connectionBound = false;
  let hasConnected = false;
  const channels = new Map();
  const sessions = new Set();
  const latestScores = new Map();
  const challengeChannels = new Map();
  const latestChallengeScores = new Map();
  const deletedChallenges = new Set();

  function getEcho() {
    if (echo) return echo;
    try {
      echo = echoFactory();
    } catch {
      echo = null;
    }
    bindConnection();
    return echo;
  }

  function bindConnection() {
    if (connectionBound || !echo) return;
    const connection = echo.connector?.pusher?.connection;
    if (!connection?.bind) return;
    connectionBound = true;
    connection.bind('state_change', ({ current, previous } = {}) => {
      if (current !== 'connected') return;
      if (previous !== 'connected' || !hasConnected) {
        hasConnected = true;
        sessions.forEach((session) => {
          if (!session.closed) {
            const result = session.onReconnect?.();
            if (result && typeof result.catch === 'function') result.catch(() => {});
          }
        });
      }
    });
  }

  function dispatch(channelCompetitionId, event) {
    const normalized = normalizeScoreEvent(event, channelCompetitionId);
    if (!normalized) return;
    const key = scoreKey(normalized.competitionId, normalized.matchId);
    const previous = latestScores.get(key);
    if (previous && normalized.scoreRevision <= previous.scoreRevision) return;
    latestScores.set(key, { ...normalized, source: 'socket' });
    channels.get(String(channelCompetitionId))?.sessions.forEach((session) => {
      if (!session.closed && session.competitionIds.has(String(channelCompetitionId))) {
        session.onScore?.(normalized);
      }
    });
  }

  function acquire(competitionId, session) {
    const id = String(competitionId);
    let record = channels.get(id);
    if (!record) {
      const client = getEcho();
      if (!client) return false;
      const channelName = `competition.${id}.scores`;
      const channel = client.channel(channelName);
      const handler = (event) => dispatch(id, event);
      channel.listen(EVENT_NAME, handler);
      record = { channelName, channel, sessions: new Set() };
      channels.set(id, record);
    }
    record.sessions.add(session);
    return true;
  }

  function release(competitionId, session) {
    const id = String(competitionId);
    const record = channels.get(id);
    if (!record) return;
    record.sessions.delete(session);
    if (record.sessions.size) return;
    echo?.leave(record.channelName);
    channels.delete(id);
  }

  function dispatchChallenge(channelChallengeId, event) {
    if (deletedChallenges.has(normalizeId(channelChallengeId))) return;
    const normalized = normalizeChallengeScoreEvent(event, channelChallengeId);
    if (!normalized) return;
    const key = `challenge:${normalized.challengeId}`;
    const previous = latestChallengeScores.get(key);
    if (previous && normalized.scoreRevision <= previous.scoreRevision) return;
    latestChallengeScores.set(key, { ...normalized, source: 'socket' });
    challengeChannels.get(String(channelChallengeId))?.sessions.forEach((session) => {
      if (!session.closed && session.challengeIds.has(String(channelChallengeId))) session.onScore?.(normalized);
    });
  }

  function dispatchChallengeDeleted(channelChallengeId, event) {
    const normalized = normalizeChallengeDeletedEvent(event, channelChallengeId);
    if (!normalized || deletedChallenges.has(normalized.challengeId)) return;
    deletedChallenges.add(normalized.challengeId);
    latestChallengeScores.delete(`challenge:${normalized.challengeId}`);
    challengeChannels.get(normalized.challengeId)?.sessions.forEach((session) => {
      if (!session.closed && session.challengeIds.has(normalized.challengeId)) {
        const result = session.onDeleted?.(normalized);
        if (result && typeof result.catch === 'function') result.catch(() => {});
      }
    });
  }

  function acquireChallenge(challengeId, session) {
    const id = String(challengeId);
    let record = challengeChannels.get(id);
    if (!record) {
      const client = getEcho();
      if (!client) return false;
      const channelName = `challenge.${id}.scores`;
      const channel = client.channel(channelName);
      const handler = (event) => dispatchChallenge(id, event);
      const deletedHandler = (event) => dispatchChallengeDeleted(id, event);
      channel.listen(CHALLENGE_EVENT_NAME, handler);
      channel.listen(CHALLENGE_DELETED_EVENT_NAME, deletedHandler);
      record = { channelName, channel, sessions: new Set() };
      challengeChannels.set(id, record);
    }
    record.sessions.add(session);
    return true;
  }

  function releaseChallenge(challengeId, session) {
    const id = String(challengeId);
    const record = challengeChannels.get(id);
    if (!record) return;
    record.sessions.delete(session);
    if (record.sessions.size) return;
    echo?.leave(record.channelName);
    challengeChannels.delete(id);
  }

  function createSubscription(ids, { onScore, onReconnect } = {}) {
    const session = {
      competitionIds: new Set(),
      onScore: typeof onScore === 'function' ? onScore : null,
      onReconnect: typeof onReconnect === 'function' ? onReconnect : null,
      closed: false,
      setCompetitionIds(nextIds) {
        if (session.closed) return;
        const next = new Set((nextIds || []).map(normalizeId).filter(Boolean));
        session.competitionIds.forEach((id) => { if (!next.has(id)) release(id, session); });
        next.forEach((id) => { if (!session.competitionIds.has(id)) acquire(id, session); });
        session.competitionIds = next;
      },
      unsubscribe() {
        if (session.closed) return;
        session.closed = true;
        session.competitionIds.forEach((id) => release(id, session));
        session.competitionIds.clear();
        sessions.delete(session);
      },
    };
    sessions.add(session);
    session.setCompetitionIds(ids);
    return session;
  }

  function createChallengeSubscription(ids, { onScore, onDeleted, onReconnect } = {}) {
    const session = {
      challengeIds: new Set(),
      onScore: typeof onScore === 'function' ? onScore : null,
      onDeleted: typeof onDeleted === 'function' ? onDeleted : null,
      onReconnect: typeof onReconnect === 'function' ? onReconnect : null,
      closed: false,
      setChallengeIds(nextIds) {
        if (session.closed) return;
        const next = new Set((nextIds || []).map(normalizeId).filter(Boolean));
        session.challengeIds.forEach((id) => { if (!next.has(id)) releaseChallenge(id, session); });
        next.forEach((id) => { if (!session.challengeIds.has(id)) acquireChallenge(id, session); });
        session.challengeIds = next;
      },
      unsubscribe() {
        if (session.closed) return;
        session.closed = true;
        session.challengeIds.forEach((id) => releaseChallenge(id, session));
        session.challengeIds.clear();
        sessions.delete(session);
      },
    };
    sessions.add(session);
    session.setChallengeIds(ids);
    return session;
  }

  function getLatestScore(competitionId, matchId) {
    const value = latestScores.get(scoreKey(competitionId, matchId));
    return value ? { ...value, score: { ...value.score } } : null;
  }

  function getLatestChallengeScore(challengeId) {
    const value = latestChallengeScores.get(`challenge:${normalizeId(challengeId)}`);
    return value ? { ...value } : null;
  }

  function clearChallengeScore(challengeId) {
    latestChallengeScores.delete(`challenge:${normalizeId(challengeId)}`);
  }

  function markChallengeDeleted(challengeId) {
    const id = normalizeId(challengeId);
    if (!id) return;
    deletedChallenges.add(id);
    clearChallengeScore(id);
  }

  function getConnectionState() {
    return echo?.connector?.pusher?.connection?.state || 'disconnected';
  }

  function getSubscribedCompetitionIds() {
    return [...channels.keys()];
  }

  function getSubscribedChallengeIds() {
    return [...challengeChannels.keys()];
  }

  function reconcileRestScore(competitionId, matchId, score, suppliedRevision = null) {
    const sourceScore = score && typeof score === 'object' ? score : {};
    const revision = normalizeScoreValue(suppliedRevision) ?? scoreRevisionFromPair(sourceScore);
    const key = scoreKey(competitionId, matchId);
    if (!key) return score;

    let latest = latestScores.get(key);
    if (revision != null && (!latest || revision > latest.scoreRevision)) {
      const playerOne = normalizeRestScoreValue(sourceScore.player_1 ?? sourceScore.playerOne);
      const playerTwo = normalizeRestScoreValue(sourceScore.player_2 ?? sourceScore.playerTwo);
      latest = {
        competitionId: normalizeId(competitionId),
        matchId: normalizeId(matchId),
        scoreRevision: revision,
        score: { player_1: playerOne, player_2: playerTwo },
        source: 'rest',
      };
      latestScores.set(key, latest);
    }

    if (!latest || (revision != null && revision >= latest.scoreRevision)) return score;
    if ('playerOne' in sourceScore || 'playerTwo' in sourceScore) {
      return { ...sourceScore, playerOne: latest.score.player_1, playerTwo: latest.score.player_2 };
    }
    return { ...sourceScore, player_1: latest.score.player_1, player_2: latest.score.player_2 };
  }

  function reconcileRestChallengeScore(challengeId, score, suppliedRevision = null) {
    const id = normalizeId(challengeId);
    if (!id) return score;
    const sourceScore = score && typeof score === 'object' ? score : {};
    const revision = normalizeScoreValue(suppliedRevision);
    const key = `challenge:${id}`;
    let latest = latestChallengeScores.get(key);
    if (revision != null && (!latest || revision > latest.scoreRevision)) {
      const playerOne = normalizeRestScoreValue(sourceScore.player_1 ?? sourceScore.playerOne);
      const playerTwo = normalizeRestScoreValue(sourceScore.player_2 ?? sourceScore.playerTwo);
      if (playerOne != null && playerTwo != null) {
        latest = { challengeId: id, scoreRevision: revision, playerOneScore: playerOne, playerTwoScore: playerTwo, source: 'rest' };
        latestChallengeScores.set(key, latest);
      }
    }
    if (!latest || (revision != null && revision >= latest.scoreRevision)) return score;
    if ('playerOne' in sourceScore || 'playerTwo' in sourceScore) {
      return { ...sourceScore, playerOne: latest.playerOneScore, playerTwo: latest.playerTwoScore };
    }
    return { ...sourceScore, player_1: latest.playerOneScore, player_2: latest.playerTwoScore };
  }

  function resetForTests() {
    channels.forEach((record) => echo?.leave(record.channelName));
    challengeChannels.forEach((record) => echo?.leave(record.channelName));
    sessions.forEach((session) => { session.closed = true; });
    channels.clear();
    challengeChannels.clear();
    sessions.clear();
    latestScores.clear();
    latestChallengeScores.clear();
    deletedChallenges.clear();
    echo?.disconnect?.();
    echo = null;
    connectionBound = false;
    hasConnected = false;
  }

  return {
    createSubscription,
    createChallengeSubscription,
    clearChallengeScore,
    markChallengeDeleted,
    getConnectionState,
    getLatestScore,
    getLatestChallengeScore,
    getSubscribedCompetitionIds,
    getSubscribedChallengeIds,
    reconcileRestScore,
    reconcileRestChallengeScore,
    resetForTests,
    get channelCount() { return channels.size; },
  };
}

export const liveScoreManager = createLiveScoreManager();
export const LIVE_SCORE_EVENT_NAME = EVENT_NAME;
export const LIVE_CHALLENGE_DELETED_EVENT_NAME = CHALLENGE_DELETED_EVENT_NAME;
