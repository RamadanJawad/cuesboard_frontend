import { computed, ref, unref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { liveScoreManager } from '../services/realtime/liveScoreManager.js';

function apiMessage(error) {
  const values = [error?.payload?.errors, error?.payload?.message, error?.message];
  for (const value of values) {
    if (typeof value === 'string' && value.trim() && value !== '[object Object]') return value.trim();
    if (Array.isArray(value)) {
      const nested = value.map((item) => apiMessage({ message: item })).find(Boolean);
      if (nested) return nested;
    }
    if (value && typeof value === 'object') {
      const nested = Object.values(value).map((item) => apiMessage({ message: item })).find(Boolean);
      if (nested) return nested;
    }
  }
  return '';
}

function currentValue(value) { return typeof value === 'function' ? value() : unref(value); }

export function createChallengeDeletionController({
  challengeId,
  canDelete,
  dispatch,
  router,
  t,
  onUnavailable = () => {},
  realtime = liveScoreManager,
} = {}) {
  const dialogOpen = ref(false);
  const deleting = ref(false);
  const error = ref('');
  const unavailable = ref(false);
  const allowed = computed(() => currentValue(canDelete) === true);
  const id = () => {
    const value = currentValue(challengeId);
    return value == null ? '' : String(value);
  };
  watch(() => id(), (next, previous) => {
    if (next === previous) return;
    dialogOpen.value = false;
    deleting.value = false;
    error.value = '';
    unavailable.value = false;
  });

  function markUnavailable() {
    const challengeKey = id();
    if (!challengeKey) return;
    unavailable.value = true;
    dialogOpen.value = false;
    realtime.markChallengeDeleted?.(challengeKey);
    Promise.resolve(dispatch?.('challenges/markUnavailable', challengeKey)).catch(() => {});
    onUnavailable(challengeKey);
  }

  function open() {
    if (!allowed.value || deleting.value || unavailable.value) return;
    error.value = '';
    dialogOpen.value = true;
  }

  function close() {
    if (deleting.value) return;
    dialogOpen.value = false;
    error.value = '';
  }

  async function confirm() {
    if (!allowed.value || deleting.value || unavailable.value) return false;
    const challengeKey = id();
    if (!challengeKey) return false;
    deleting.value = true;
    error.value = '';
    try {
      await dispatch('challenges/deleteChallenge', challengeKey);
    } catch (caught) {
      const status = Number(caught?.status);
      if (status === 404) {
        markUnavailable();
        return false;
      }
      error.value = status === 403
        ? t('challenges.deletePermissionDenied')
        : status === 0 || !Number.isFinite(status) || caught instanceof TypeError
          ? t('challenges.deleteFailure')
          : apiMessage(caught) || t('challenges.deleteFailure');
      return false;
    } finally {
      deleting.value = false;
    }

    realtime.markChallengeDeleted?.(challengeKey);
    dialogOpen.value = false;
    const query = { ...(router.currentRoute.value.query || {}), challengeDeleted: '1' };
    await router.push({ path: '/challenges', query });
    return true;
  }

  async function receiveDeletedEvent(event) {
    if (!event || String(event.challengeId ?? '') !== id()) return false;
    markUnavailable();
    return true;
  }

  return { dialogOpen, deleting, error, unavailable, allowed, open, close, confirm, markUnavailable, receiveDeletedEvent };
}

export function useChallengeDeletion(options) {
  const store = useStore();
  const router = useRouter();
  const { t } = useI18n();
  return createChallengeDeletionController({ ...options, dispatch: store.dispatch.bind(store), router, t });
}
