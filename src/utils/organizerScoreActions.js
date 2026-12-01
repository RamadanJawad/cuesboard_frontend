export function createScoreAdjustmentAction(playerId, action, keyFactory = createUuid) {
  const numericPlayerId = Number(playerId);
  if (!Number.isSafeInteger(numericPlayerId) || numericPlayerId < 1) return null;
  if (!['plus', 'minus'].includes(action)) return null;

  return {
    player_id: numericPlayerId,
    action,
    idempotency_key: keyFactory(),
    expected_score_revision: null,
    inFlight: false,
    suppressOptimism: false,
    needsRefresh: false,
  };
}

export function scoreAdjustmentPayload(operation, expectedRevision) {
  if (!operation || !Number.isSafeInteger(Number(expectedRevision))) return null;
  return {
    expected_score_revision: Number(expectedRevision),
    idempotency_key: operation.idempotency_key,
    adjustments: [{
      player_id: Number(operation.player_id),
      action: operation.action,
    }],
  };
}

export function projectScoreAdjustments(scores, players, operations) {
  const projected = (scores || []).slice(0, 2).map((score) => {
    const numeric = score == null ? null : Number(score);
    return Number.isSafeInteger(numeric) && numeric >= 0 ? numeric : null;
  });

  for (const operation of (operations || [])) {
    if (operation?.suppressOptimism) continue;
    const playerIndex = (players || []).findIndex((player) => Number(player?.id) === Number(operation?.player_id));
    if (playerIndex < 0 || projected[playerIndex] == null) continue;
    const next = projected[playerIndex] + (operation.action === 'plus' ? 1 : -1);
    projected[playerIndex] = Math.max(0, next);
  }
  return projected;
}

export function canRemoveScoreWin(score) {
  const value = Number(score);
  return Number.isSafeInteger(value) && value > 0;
}

export function supportsRackFinishClassification(gameType, profile, currentUnit) {
  return String(gameType || '').trim().toLowerCase() === 'pool'
    && profile?.mode === 'rack_based'
    && profile?.unit_type === 'rack'
    && (!currentUnit?.unit_type || String(currentUnit.unit_type).toLowerCase() === 'rack');
}

export function poolBallIdsForDiscipline(discipline) {
  const normalized = String(discipline || '').trim().toLowerCase();
  if (/black\s*ball|blackball/.test(normalized)) return Array.from({ length: 15 }, (_, index) => String(index + 1));
  if (/chinese\s*8|heyball|8\s*[- ]?ball|eight[\s-]*ball/.test(normalized)) return Array.from({ length: 15 }, (_, index) => String(index + 1));
  if (/10\s*[- ]?ball|ten\s*ball/.test(normalized)) return Array.from({ length: 10 }, (_, index) => String(index + 1));
  if (/9\s*[- ]?ball|nine\s*ball/.test(normalized)) return Array.from({ length: 9 }, (_, index) => String(index + 1));
  return [];
}

export function poolBallAppearance(ballId, discipline) {
  const number = Number(ballId);
  const isBlackball = /black\s*ball|blackball/i.test(String(discipline || ''));
  if (isBlackball) {
    if (number === 8) return { color: 'black', striped: false };
    return { color: number >= 9 ? 'yellow' : 'red', striped: number >= 9 };
  }

  const colors = {
    1: 'yellow', 2: 'blue', 3: 'red', 4: 'purple', 5: 'orange',
    6: 'green', 7: 'maroon', 8: 'black', 9: 'yellow', 10: 'blue',
    11: 'red', 12: 'purple', 13: 'orange', 14: 'green', 15: 'maroon',
  };
  return { color: colors[number] || 'white', striped: number > 8 && number !== 8 };
}

export function createUuid() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  if (globalThis.crypto?.getRandomValues) {
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (token) => {
    const random = Math.floor(Math.random() * 16);
    return (token === 'x' ? random : (random & 0x3) | 0x8).toString(16);
  });
}

export function scoreAdjustmentErrorKind(error) {
  const status = Number(error?.status);
  const messages = [error?.payload?.message, error?.message, error?.payload?.errors]
    .flatMap((value) => {
      if (typeof value === 'string') return [value];
      if (Array.isArray(value)) return value.flat(Infinity).filter((item) => typeof item === 'string');
      if (value && typeof value === 'object') return Object.values(value).flat(Infinity).filter((item) => typeof item === 'string');
      return [];
    })
    .join(' ')
    .toLowerCase();

  if (status === 409) {
    if (/this match is complete|match is completed|match complete|score corrections cannot reverse|completed challenge|challenge is complete|only an in-progress challenge/.test(messages)) return 'match_completed';
    if (/revision is stale|stale score revision|stale revision/.test(messages)) return 'stale_revision';
    return 'conflict';
  }
  if (status === 410) return 'gone';
  if (status === 422) return 'invalid';
  if (status === 401 || status === 403) return 'authorization';
  if (!Number.isFinite(status) || status === 0 || status === 408 || status === 429 || status >= 500) return 'uncertain';
  return 'rejected';
}

export async function flushScoreAdjustmentQueue(queue, options) {
  let processed = 0;
  let consecutiveConflicts = 0;
  const maxConflictRetries = options.maxConflictRetries ?? 3;

  while (queue.length) {
    const operation = queue[0];
    if (!options.canContinue()) return { processed, blocked: true };

    try {
      if (operation.needsRefresh) {
        const wasUncertain = Boolean(operation.uncertain);
        await options.refresh();
        operation.needsRefresh = false;
        if (!wasUncertain || !options.preserveUncertainPayload) operation.expected_score_revision = options.getRevision();
        if (!wasUncertain) operation.suppressOptimism = false;
      }

      if (operation.expected_score_revision == null) {
        operation.expected_score_revision = options.getRevision();
      }
      const payload = scoreAdjustmentPayload(operation, operation.expected_score_revision);
      if (!payload) return { processed, blocked: true, error: new Error('A current score revision is required.') };

      operation.inFlight = true;
      const result = await options.submit(payload);
      operation.inFlight = false;
      options.onCommitted(result, operation);
      queue.shift();
      processed += 1;
      consecutiveConflicts = 0;

      try {
        await options.afterCommit?.(result, operation);
      } catch (error) {
        if (queue[0]) queue[0].needsRefresh = true;
        return { processed, error, refreshFailed: true };
      }
    } catch (error) {
      operation.inFlight = false;
      const errorKind = scoreAdjustmentErrorKind(error);
      if (errorKind !== 'stale_revision') {
        operation.suppressOptimism = true;
        operation.needsRefresh = errorKind === 'uncertain';
        operation.uncertain = errorKind === 'uncertain';
        return { processed, error, errorKind };
      }

      operation.needsRefresh = true;
      operation.uncertain = false;
      operation.suppressOptimism = true;
      if (options.autoRetryStale === false) return { processed, error, errorKind };
      try {
        await options.refresh();
      } catch (refreshError) {
        return { processed, error: refreshError, refreshFailed: true };
      }
      operation.needsRefresh = false;
      operation.expected_score_revision = options.getRevision();
      operation.suppressOptimism = false;
      consecutiveConflicts += 1;
      if (consecutiveConflicts >= maxConflictRetries) return { processed, error, conflictsExhausted: true };
    }
  }

  return { processed, empty: true };
}

