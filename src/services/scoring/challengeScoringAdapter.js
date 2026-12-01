import { createUuid } from '../../utils/organizerScoreActions.js';
import { sharedChallengeScoringService } from '../modules/sharedChallengeScoring.service.js';

function responseData(payload) {
  return payload?.data?.challenge ? payload.data : payload?.challenge ? payload : payload?.data || payload || {};
}

export function normalizeChallengeScoringState(payload) {
  const data = responseData(payload);
  const challenge = data.challenge || {};
  if (challenge.id == null) return data;
  const profile = data.scoring_profile || challenge.scoring_profile || {};
  const currentUnit = data.current_unit || null;
  const history = Array.isArray(data.history) ? data.history : [];
  const status = challenge.challenge_statuses || 'in_progress';
  const maximumUnits = challenge.win_condition_type === 'race_to'
    ? Math.max(0, Number(challenge.race_to || 0) * 2 - 1)
    : Number(challenge.best_of || 0);
  const winningTarget = data.winning_target ?? challenge.winning_target ?? (challenge.win_condition_type === 'race_to'
    ? Number(challenge.race_to || 0)
    : Math.ceil(Number(challenge.best_of || 0) / 2));
  const match = {
    ...challenge,
    id: String(challenge.id),
    player_1: challenge.player_1 || null,
    player_2: challenge.player_2 || null,
    status,
    player_1_score: Number(challenge.player_1_score ?? 0),
    player_2_score: Number(challenge.player_2_score ?? 0),
    score_revision: Number(challenge.score_revision ?? 0),
    match_completed: status === 'completed',
  };
  const discipline = String(challenge.discipline || '');
  const isSnooker = /snooker/i.test(discipline) || profile.unit_type === 'frame';
  const score = data.score || {
    player_1: match.player_1_score,
    player_2: match.player_2_score,
  };
  return {
    ...data,
    challenge,
    match,
    competition: {
      id: null,
      name: 'Challenge',
      title: 'Challenge',
      discipline,
      game_type: isSnooker ? 'Snooker' : 'Pool',
      scoring_profile: profile,
      scoring_options: challenge.scoring_options || data.scoring_options || {},
      break_format: challenge.break_format,
      status: 'published',
      visibility: 'public',
    },
    scoring_profile: profile,
    current_unit: currentUnit,
    history,
    score,
    score_revision: match.score_revision,
    winner_id: match.winner_id,
    status,
    match_completed: status === 'completed',
    can_start_match: Boolean(data.can_start_unit && !currentUnit && history.length === 0),
    can_start_next_unit: Boolean(data.can_start_unit && !currentUnit && history.length > 0),
    winning_target: Number(winningTarget) || 0,
    maximum_units: maximumUnits,
    current_breaker_player_id: currentUnit?.breaker_player_id ?? null,
    can_record_shot: data.can_record_shot,
    can_complete_unit: data.can_complete_unit,
  };
}

export function createChallengeScoringAdapter({ dispatch, getRevision, getScoringToken = () => '', idempotencyFactory = createUuid }) {
  const pendingAttempts = new Map();
  const requestSlot = (id, operation, unitId, body) => `${id}:${operation}:${unitId || ''}:${JSON.stringify(Object.fromEntries(Object.entries(body).filter(([key]) => !['idempotency_key', 'expected_score_revision'].includes(key))))}`;
  const mutate = async (id, operation, unitId, body = {}, { key = body.idempotency_key } = {}) => {
    const slot = requestSlot(id, operation, unitId, body);
    const currentRevision = body.expected_score_revision ?? getRevision();
    let attempt = pendingAttempts.get(slot);
    if (!attempt || (!attempt.retryExact && Number(attempt.payload.expected_score_revision) !== Number(currentRevision))) {
      attempt = {
        retryExact: false,
        payload: {
          ...body,
          expected_score_revision: currentRevision,
          idempotency_key: key || idempotencyFactory(),
        },
      };
      pendingAttempts.set(slot, attempt);
    }
    try {
      const token = getScoringToken();
      const sharedOperations = {
        startUnit: () => sharedChallengeScoringService.startUnit(id, token, attempt.payload),
        updateUnitScore: () => sharedChallengeScoringService.updateUnitScore(id, unitId, token, attempt.payload),
        recordShot: () => sharedChallengeScoringService.recordShot(id, unitId, token, attempt.payload),
        undoShot: () => sharedChallengeScoringService.undoShot(id, unitId, token, attempt.payload),
        completeUnit: () => sharedChallengeScoringService.completeUnit(id, unitId, token, attempt.payload),
        adjustScore: () => sharedChallengeScoringService.adjustScore(id, token, attempt.payload),
      };
      const result = token
        ? await (sharedOperations[operation] || (() => { throw new Error('Unsupported shared Challenge scoring operation.'); }))()
        : await dispatch('challenges/mutateScoring', { id, operation, unitId, payload: attempt.payload });
      pendingAttempts.delete(slot);
      return normalizeChallengeScoringState(result);
    } catch (error) {
      const status = Number(error?.status);
      attempt.retryExact = !Number.isFinite(status) || status === 0 || status === 408 || status === 429 || status >= 500 || error instanceof TypeError || error?.name === 'AbortError';
      throw error;
    }
  };

  return Object.freeze({
    scope: 'challenge',
    async getState(id) {
      const token = getScoringToken();
      const result = token
        ? await sharedChallengeScoringService.get(id, token)
        : await dispatch('challenges/fetchScoring', id);
      return normalizeChallengeScoringState(result);
    },
    submitScoreAdjustment(id, payload) {
      return mutate(id, 'adjustScore', null, payload, { key: payload.idempotency_key });
    },
    setWinner() {
      throw new Error('Challenge winners are determined by the configured scoring condition.');
    },
    startMatch(id, breakerId) {
      return mutate(id, 'startUnit', null, { breaker_player_id: Number(breakerId) });
    },
    startUnit(id) {
      return mutate(id, 'startUnit', null, {});
    },
    updateUnitScore(id, unitId, payload) {
      return mutate(id, 'updateUnitScore', unitId, payload);
    },
    recordShot(id, unitId, payload) {
      return mutate(id, 'recordShot', unitId, payload, { key: payload.idempotency_key });
    },
    undoShot(id, unitId) {
      return mutate(id, 'undoShot', unitId, {});
    },
    completeUnit(id, unitId, winnerId, winReason, finishType) {
      return mutate(id, 'completeUnit', unitId, {
        winner_id: Number(winnerId),
        ...(winReason ? { win_reason: winReason } : {}),
        ...(finishType ? { finish_type: finishType } : {}),
      });
    },
  });
}
