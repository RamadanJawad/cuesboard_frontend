import { onBeforeUnmount, unref, watch } from 'vue';
import { liveScoreManager } from '../services/realtime/liveScoreManager.js';


function normalizeCompetitionIds(value) {
  const values = Array.isArray(value) ? value : value == null ? [] : [value];
  return [...new Set(values.map((item) => item == null || item === '' ? '' : String(item).trim()).filter(Boolean))].sort();
}

export function useLiveScoreSubscription(competitionIds, { onScore, onReconnect } = {}) {
  const subscription = liveScoreManager.createSubscription([], { onScore, onReconnect });
  let initialized = false;
  const stopWatching = watch(
    () => normalizeCompetitionIds(unref(competitionIds)),
    (ids) => {
      const previous = new Set(subscription.competitionIds);
      subscription.setCompetitionIds(ids);
      const added = ids.some((id) => !previous.has(id));
      if (initialized && added) {
        try {
          const result = onReconnect?.();
          if (result && typeof result.catch === 'function') result.catch(() => {});
        } catch {
          // A failed targeted resync must not interrupt the visible page.
        }
      }
      initialized = true;
    },
    { immediate: true },
  );

  onBeforeUnmount(() => {
    stopWatching();
    subscription.unsubscribe();
  });

  return subscription;
}

export function useChallengeScoreSubscription(challengeIds, { onScore, onDeleted, onReconnect } = {}) {
  const subscription = liveScoreManager.createChallengeSubscription([], { onScore, onDeleted, onReconnect });
  let initialized = false;
  const stopWatching = watch(
    () => normalizeCompetitionIds(unref(challengeIds)),
    (ids) => {
      const previous = new Set(subscription.challengeIds);
      subscription.setChallengeIds(ids);
      const added = ids.some((id) => !previous.has(id));
      if (initialized && added) {
        try {
          const result = onReconnect?.();
          if (result && typeof result.catch === 'function') result.catch(() => {});
        } catch {
          // A targeted refresh must not interrupt the visible page.
        }
      }
      initialized = true;
    },
    { immediate: true },
  );

  onBeforeUnmount(() => {
    stopWatching();
    subscription.unsubscribe();
  });

  return subscription;
}
