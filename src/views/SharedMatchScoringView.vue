<script setup>
import '../assets/styles/scoring-atmosphere.css';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import OrganizerScoringBoard from '../components/scoring/OrganizerScoringBoard.vue';
import { useLiveScoreSubscription } from '../composables/useLiveScoreSubscription.js';
import { sharedScoringService, clearScoringCapabilityFragment, isScoringCapabilityToken, readScoringCapabilityFromLocation } from '../services/modules/sharedScoring.service.js';
import { liveScoreManager } from '../services/realtime/liveScoreManager.js';
import { supportsSharedScoringProfile } from '../utils/competitionScoringProfiles.js';
import { createScoreAdjustmentAction, createUuid, flushScoreAdjustmentQueue, projectScoreAdjustments, scoreAdjustmentErrorKind, supportsRackFinishClassification } from '../utils/organizerScoreActions.js';

const { locale, t, te } = useI18n();
const isArabic = computed(() => String(locale.value || '').toLowerCase().startsWith('ar'));
const tr = (en, ar) => isArabic.value ? ar : en;
const fullscreenActive = ref(false);
const fullscreenAvailable = ref(false);
const fullscreenNotice = ref('');
function syncFullscreen() { fullscreenActive.value = Boolean(document.fullscreenElement); }
async function toggleFullscreen() {
  fullscreenNotice.value = '';
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { fullscreenNotice.value = tr('Fullscreen is unavailable. You can continue scoring here.', 'ملء الشاشة غير متاح. يمكنك متابعة التسجيل هنا.'); }
}
function onFullscreenShortcut(event) {
  const target = event.target;
  const isEditable = target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
  if (!fullscreenAvailable.value || isEditable || event.repeat || !event.metaKey || !event.shiftKey || event.altKey || event.ctrlKey || event.key.toLowerCase() !== 'f') return;
  event.preventDefault();
  void toggleFullscreen();
}
onMounted(() => {
  fullscreenAvailable.value = Boolean(document.fullscreenEnabled && document.documentElement.requestFullscreen);
  document.addEventListener('fullscreenchange', syncFullscreen);
  window.addEventListener('keydown', onFullscreenShortcut);
});
onBeforeUnmount(() => {
  document.removeEventListener('fullscreenchange', syncFullscreen);
  window.removeEventListener('keydown', onFullscreenShortcut);
});
const SESSION_TOKEN_KEY = 'cuearena-shared-scoring-capability';
function takeInitialCapability() {
  const hasFragment = window.location.hash.length > 0;
  const fromFragment = readScoringCapabilityFromLocation(window.location);
  if (hasFragment) {
    try {
      window.sessionStorage.removeItem(SESSION_TOKEN_KEY);
      if (fromFragment) window.sessionStorage.setItem(SESSION_TOKEN_KEY, fromFragment);
      clearScoringCapabilityFragment(window.history, window.location);
    } catch {
      // Keep a valid capability in the fragment when session storage is unavailable,
      // so a reload can still recover the scoring link.
      if (fromFragment) return fromFragment;
      clearScoringCapabilityFragment(window.history, window.location);
    }
    return fromFragment;
  }
  try { return window.sessionStorage.getItem(SESSION_TOKEN_KEY) || ''; } catch { return ''; }
}
const token = ref(takeInitialCapability());
const loading = ref(true);
const state = ref('loading');
const error = ref('');
const refreshNotice = ref('');
const scoreQueueError = ref('');
const scoreQueue = ref([]);
const scoreQueueBusy = ref(false);
const scoreQueuePaused = ref(false);
const scoreQueueErrorRecoverable = ref(false);
const scoreQueueNeedsRefresh = ref(false);
const finishBusy = ref(false);
const finishError = ref('');
const finishErrorRecoverable = ref(false);
const data = ref(null);
const finishSelection = ref(null);
const match = computed(() => data.value?.match || null);
const competition = computed(() => data.value?.competition || null);
const players = computed(() => [match.value?.player_1, match.value?.player_2].filter(Boolean).map((player) => ({
  ...player,
  id: String(player.id ?? ''),
  name: player.name || player.full_name || '',
  image: player.image || player.avatar_url || '',
})));
const confirmedScores = computed(() => [match.value?.score?.player_1 ?? null, match.value?.score?.player_2 ?? null]);
const scores = computed(() => projectScoreAdjustments(confirmedScores.value, players.value, scoreQueue.value));
const scoreRevision = computed(() => match.value?.score_revision == null || match.value.score_revision === ''
  ? null
  : Number.isSafeInteger(Number(match.value.score_revision)) ? Number(match.value.score_revision) : null);
const isCompleted = computed(() => state.value === 'completed' || match.value?.status === 'completed');
const scoringProfile = computed(() => data.value?.scoring_profile || competition.value?.scoring_profile || {});
const sharedScoringSupported = computed(() => supportsSharedScoringProfile(scoringProfile.value));
const currentUnitData = computed(() => data.value?.current_unit || match.value?.current_unit || null);
const normalizedUnitType = computed(() => String(competition.value?.unit_type || scoringProfile.value?.unit_type || '').toLowerCase());
const sharedFinishProfile = computed(() => ({
  ...scoringProfile.value,
  mode: scoringProfile.value?.mode || (normalizedUnitType.value === 'rack' ? 'rack_based' : ''),
  unit_type: scoringProfile.value?.unit_type || normalizedUnitType.value,
}));
const canPoll = computed(() => state.value === 'ready'
  && data.value?.can_submit_score === true
  && match.value?.status === 'in_progress'
  && players.value.length === 2
  && sharedScoringSupported.value
  && ['rack', 'frame'].includes(normalizedUnitType.value)
  && scoreRevision.value !== null
  && !isCompleted.value
  && !scoreQueuePaused.value);
const supportsFinishClassification = computed(() => supportsRackFinishClassification(
  competition.value?.game_type,
  sharedFinishProfile.value,
  currentUnitData.value,
));
const canSelectFinish = computed(() => supportsFinishClassification.value
  && canPoll.value
  && scoreQueue.value.length === 0
  && !scoreQueueBusy.value
  && !finishBusy.value);
const canCompleteSelectedFinish = computed(() => canSelectFinish.value
  && Boolean(finishSelection.value)
  && finishSelection.value.unitId === String(currentUnitData.value?.id ?? '')
  && finishSelection.value.revision === scoreRevision.value
  && players.value.some((player) => String(player.id) === finishSelection.value.playerId)
  && (finishSelection.value.type !== 'break_and_run' || finishSelection.value.playerId === currentBreakerId.value));
const canAdjust = computed(() => canPoll.value && !finishSelection.value && !finishBusy.value);
watch(
  () => [String(currentUnitData.value?.id ?? ''), scoreRevision.value, match.value?.status],
  () => {
    const selection = finishSelection.value;
    if (!selection) return;
    if (finishBusy.value) return;
    if (selection.unitId !== String(currentUnitData.value?.id ?? '')
      || selection.revision !== scoreRevision.value
      || match.value?.status !== 'in_progress') {
      finishSelection.value = null;
      finishError.value = finishError.value || tr('The rack changed before this finish was saved. Select the finish again for the current rack.', 'تغير الشوط قبل حفظ النهاية. حدد النهاية مرة أخرى للشوط الحالي.');
      finishErrorRecoverable.value = false;
    }
  },
);
const matchTitle = computed(() => competition.value?.name || tr('Match scoring', 'تسجيل المباراة'));
const gameLabel = computed(() => competition.value?.discipline || competition.value?.game_type || '');
const unitLabel = computed(() => normalizedUnitType.value === 'frame' ? tr('Frame', 'الإطار') : normalizedUnitType.value === 'rack' ? tr('Rack', 'الشوط') : '');
const currentUnit = computed(() => {
  const value = currentUnitData.value?.unit_number ?? data.value?.current_unit_number;
  return value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value);
});
const winningTarget = computed(() => {
  const value = data.value?.winning_target ?? competition.value?.winning_target ?? scoringProfile.value?.winning_target;
  return Number.isSafeInteger(Number(value)) && Number(value) > 0 ? Number(value) : null;
});
const maximumUnits = computed(() => {
  const value = data.value?.maximum_units ?? competition.value?.maximum_units ?? scoringProfile.value?.maximum_units;
  return Number.isSafeInteger(Number(value)) && Number(value) > 0 ? Number(value) : null;
});
const currentBreakerId = computed(() => isCompleted.value ? '' : String(currentUnitData.value?.breaker_player_id || data.value?.current_breaker_player_id || data.value?.next_breaker_player_id || ''));
const nextBreakerId = computed(() => String(data.value?.next_breaker_player_id || ''));
const currentBreakerName = computed(() => players.value.find((player) => String(player.id) === currentBreakerId.value)?.name || '');
const nextBreakerName = computed(() => players.value.find((player) => String(player.id) === nextBreakerId.value)?.name || '');
const statusLabel = computed(() => isCompleted.value ? tr('COMPLETED', 'مكتملة') : match.value?.status === 'in_progress' ? tr('LIVE', 'مباشر') : tr('READY', 'جاهز'));
const isLive = computed(() => match.value?.status === 'in_progress' && !isCompleted.value);
const unitName = computed(() => unitLabel.value);
const roundTypeAliases = Object.freeze({ round16: 'round_of_16', quarterfinal: 'quarter_final', semifinal: 'semi_final' });
function roundTypeLabel(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return tr('Round not set', 'الجولة غير محددة');
  const normalized = raw.toLowerCase().replace(/[\s-]+/g, '_');
  const key = roundTypeAliases[normalized] || normalized;
  const translationKey = `tournamentDesign.rounds.${key}`;
  return te(translationKey) ? t(translationKey) : raw.replaceAll('_', ' ');
}
const tableLabel = computed(() => {
  const table = match.value?.table_number || match.value?.table;
  return table ? tr(`Table ${table}`, `الطاولة ${table}`) : tr('Table not assigned', 'لم تُحدد الطاولة');
});
const displayQueueError = computed(() => isCompleted.value && scoreQueueError.value
  ? tr('The match completed before the remaining queued score actions could be sent.', 'اكتملت المباراة قبل إرسال تعديلات النتيجة المعلقة المتبقية.')
  : scoreQueueError.value);
const competitionIds = computed(() => match.value?.competition_id == null ? [] : [String(match.value.competition_id)]);
let pollTimer = null;

function parseError(caught, fallback) {
  const candidates = [caught?.payload?.errors, caught?.payload?.message, caught?.message];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim() && candidate !== '[object Object]') return candidate;
    if (Array.isArray(candidate)) {
      const messages = candidate.flat(Infinity).filter((item) => typeof item === 'string' && item.trim());
      if (messages.length) return messages.join(' ');
    }
    if (candidate && typeof candidate === 'object') {
      const message = Object.values(candidate).flat(Infinity).find((item) => typeof item === 'string' && item.trim());
      if (message) return message;
    }
  }
  return fallback;
}

function reconcileScore(scoreData) {
  const rawRevision = scoreData?.match?.score_revision;
  const incomingRevision = rawRevision != null && rawRevision !== '' && Number.isSafeInteger(Number(rawRevision))
    ? Number(scoreData.match.score_revision)
    : null;
  const incomingScore = {
    player_1: scoreData?.match?.score?.player_1 ?? null,
    player_2: scoreData?.match?.score?.player_2 ?? null,
  };
  const competitionId = scoreData?.match?.competition_id;
  const matchId = scoreData?.match?.id;
  const reconciled = liveScoreManager.reconcileRestScore(competitionId, matchId, incomingScore, incomingRevision);
  const latest = liveScoreManager.getLatestScore(competitionId, matchId);
  const useSocket = latest && incomingRevision !== null && latest.scoreRevision > incomingRevision;
  return {
    ...scoreData,
    match: {
      ...scoreData.match,
      score: useSocket ? latest.score : reconciled,
      score_revision: useSocket ? latest.scoreRevision : incomingRevision,
    },
  };
}

function startPolling() {
  clearInterval(pollTimer);
  if (!canPoll.value) return;
  pollTimer = setInterval(() => { refreshScore({ quiet: true }); }, 15000);
}

async function refreshScore({ quiet = false, throwOnError = false } = {}) {
  if (!token.value || !isScoringCapabilityToken(token.value)) return false;
  if (!quiet) {
    loading.value = true;
    error.value = '';
  }
  try {
    const result = reconcileScore(await sharedScoringService.get(token.value));
    data.value = result;
    state.value = result.match?.status === 'completed' ? 'completed' : 'ready';
    refreshNotice.value = '';
    error.value = '';
    if (!scoreQueuePaused.value) scoreQueueError.value = '';
    startPolling();
    return true;
  } catch (caught) {
    const statusCode = caught?.status;
    if (statusCode === 401) {
      state.value = 'invalid';
      error.value = tr('The server did not recognize this scoring link. It may have been replaced; ask the organizer for the latest link.', 'لم يتعرف الخادم على رابط التسجيل هذا. ربما تم استبداله؛ اطلب من المنظم أحدث رابط.');
      clearInterval(pollTimer);
      clearCapability();
    } else if (statusCode === 410) {
      state.value = 'unavailable';
      error.value = tr('Scoring access is no longer available.', 'لم تعد صلاحية التسجيل متاحة.');
      clearInterval(pollTimer);
      clearCapability();
    } else {
      const message = statusCode === 429
        ? tr('Too many refresh requests. Wait a moment, then try again.', 'طلبات التحديث كثيرة. انتظر قليلًا ثم حاول مرة أخرى.')
        : parseError(caught, tr('Unable to load match scoring. Check your connection and retry.', 'تعذر تحميل تسجيل المباراة. تحقق من الاتصال ثم أعد المحاولة.'));
      if (quiet && data.value) {
        state.value = 'ready';
        refreshNotice.value = message;
      } else {
        state.value = data.value ? 'ready' : 'error';
        error.value = message;
      }
    }
    if (throwOnError) throw caught;
    return false;
  } finally {
    if (!quiet) loading.value = false;
  }
}

function clearCapability() {
  token.value = '';
  try { window.sessionStorage.removeItem(SESSION_TOKEN_KEY); } catch { /* Storage can be disabled by the browser. */ }
}

useLiveScoreSubscription(competitionIds, {
  onScore: (event) => {
    if (!match.value
      || String(event.competitionId) !== String(match.value.competition_id)
      || String(event.matchId) !== String(match.value.id)
      || event.scoreRevision <= Number(match.value.score_revision ?? -1)) return;
    const pending = scoreQueue.value[0];
    if (scoreQueueBusy.value && pending?.inFlight && event.scoreRevision > Number(pending.expected_score_revision)) {
      pending.suppressOptimism = true;
    }
    data.value = {
      ...data.value,
      match: {
        ...match.value,
        score: { player_1: event.score.player_1, player_2: event.score.player_2 },
        score_revision: event.scoreRevision,
      },
    };
    refreshScore({ quiet: true }).catch(() => {});
  },
  onReconnect: () => refreshScore({ quiet: true }),
});

function applyScoreAdjustmentResult(result) {
  if (!match.value) return;
  const resultRevision = Number(result?.score_revision);
  if (!Number.isSafeInteger(resultRevision)) return;
  const reconciled = liveScoreManager.reconcileRestScore(match.value.competition_id, match.value.id, result.score || {}, resultRevision);
  const latest = liveScoreManager.getLatestScore(match.value.competition_id, match.value.id);
  const newest = latest && latest.scoreRevision > resultRevision ? latest : null;
  data.value = {
    ...data.value,
    can_submit_score: result.status !== 'completed',
    match: {
      ...match.value,
      status: result.status || match.value.status,
      winner_id: result.winner_id ?? match.value.winner_id,
      score: newest ? newest.score : reconciled,
      score_revision: newest ? newest.scoreRevision : resultRevision,
    },
  };
  state.value = result.status === 'completed' ? 'completed' : 'ready';
  if (result.status === 'completed') clearInterval(pollTimer);
}

function applySharedFinishResult(result) {
  if (!match.value) return;
  const resultRevision = Number(result?.score_revision);
  if (!Number.isSafeInteger(resultRevision)) return;
  const reconciled = liveScoreManager.reconcileRestScore(match.value.competition_id, match.value.id, result.score || {}, resultRevision);
  const latest = liveScoreManager.getLatestScore(match.value.competition_id, match.value.id);
  const newest = latest && latest.scoreRevision > resultRevision ? latest : null;
  data.value = {
    ...data.value,
    can_submit_score: result.status !== 'completed',
    current_unit: result.current_unit || null,
    current_breaker_player_id: result.current_breaker_player_id ?? result.current_unit?.breaker_player_id ?? null,
    next_breaker_player_id: result.next_breaker_player_id ?? null,
    match: {
      ...match.value,
      status: result.status || match.value.status,
      winner_id: result.winner_id ?? match.value.winner_id,
      score: newest ? newest.score : reconciled,
      score_revision: newest ? latest.scoreRevision : resultRevision,
    },
  };
  state.value = result.status === 'completed' ? 'completed' : 'ready';
  if (result.status === 'completed') clearInterval(pollTimer);
}

function queueErrorMessage(error, kind, refreshFailed = false) {
  if (refreshFailed) return tr('The score was saved, but the latest score could not be refreshed.', 'تم حفظ النتيجة، لكن تعذر تحديث النتيجة الأخيرة.');
  if (kind === 'gone') return tr('Scoring access has expired or the match is complete. This scoring link can no longer submit changes.', 'انتهت صلاحية التسجيل أو اكتملت المباراة. لم يعد رابط التسجيل يقبل التغييرات.');
  if (kind === 'authorization') return tr('This scoring link is no longer authorized.', 'لم يعد رابط التسجيل مخولًا.');
  if (kind === 'uncertain') return tr('The score could not be confirmed. Refresh, then retry with the same action key.', 'تعذر تأكيد النتيجة. حدّث الحالة ثم أعد المحاولة بمفتاح العملية نفسه.');
  if (kind === 'stale_revision') return tr('The score changed elsewhere. Retry this action against the latest revision.', 'تغيرت النتيجة من مكان آخر. أعد هذه العملية باستخدام أحدث مراجعة.');
  return parseError(error, tr('The score action was rejected. Review the latest score before continuing.', 'تم رفض تعديل النتيجة. راجع النتيجة الأخيرة قبل المتابعة.'));
}

async function processScoreQueue() {
  if (scoreQueueBusy.value || scoreQueuePaused.value || !scoreQueue.value.length) return;
  scoreQueueBusy.value = true;
  scoreQueueError.value = '';
  try {
    const result = await flushScoreAdjustmentQueue(scoreQueue.value, {
      getRevision: () => scoreRevision.value,
      canContinue: () => canAdjust.value,
      submit: (payload) => sharedScoringService.submit(token.value, payload),
      refresh: async () => {
        const refreshed = await refreshScore({ quiet: true, throwOnError: true });
        if (!refreshed) throw new Error('The latest shared scoring state could not be loaded.');
        return data.value;
      },
      onCommitted: (resultValue) => applyScoreAdjustmentResult(resultValue),
      afterCommit: async (resultValue) => {
        if (resultValue?.status === 'completed') return;
        const refreshed = await refreshScore({ quiet: true, throwOnError: true });
        if (!refreshed) throw new Error('The latest shared scoring state could not be loaded.');
      },
    });

    if (result.error) {
      const kind = result.errorKind || scoreAdjustmentErrorKind(result.error);
      for (const operation of scoreQueue.value) operation.suppressOptimism = true;
      scoreQueuePaused.value = true;
      scoreQueueErrorRecoverable.value = Boolean(result.refreshFailed) || ['uncertain', 'stale_revision'].includes(kind);
      scoreQueueNeedsRefresh.value = Boolean(result.refreshFailed) || kind === 'uncertain';
      scoreQueueError.value = queueErrorMessage(result.error, kind, result.refreshFailed);
      if (kind === 'gone') {
        state.value = 'unavailable';
        error.value = queueErrorMessage(result.error, kind);
        clearInterval(pollTimer);
        clearCapability();
      } else if (kind === 'authorization') {
        state.value = 'invalid';
        error.value = queueErrorMessage(result.error, kind);
        clearInterval(pollTimer);
        clearCapability();
      }
    } else if (result.blocked && scoreQueue.value.length) {
      for (const operation of scoreQueue.value) operation.suppressOptimism = true;
      scoreQueuePaused.value = true;
      scoreQueueErrorRecoverable.value = false;
      scoreQueueError.value = tr('The match state no longer accepts the queued score actions.', 'لم تعد حالة المباراة تقبل تعديلات النتيجة المعلقة.');
    } else if (!scoreQueue.value.length) {
      scoreQueuePaused.value = false;
      scoreQueueError.value = '';
      scoreQueueNeedsRefresh.value = false;
    }
  } finally {
    scoreQueueBusy.value = false;
    if (scoreQueue.value[0]) scoreQueue.value[0].inFlight = false;
    if (scoreQueue.value.length && !scoreQueuePaused.value) queueMicrotask(() => processScoreQueue());
  }
}

function queueScoreAdjustment(playerId, action) {
  if (finishSelection.value) {
    if (action === 'plus') saveSelectedFinish(playerId);
    return;
  }
  if (!canAdjust.value) return;
  finishError.value = '';
  finishErrorRecoverable.value = false;
  const operation = createScoreAdjustmentAction(playerId, action);
  if (!operation) return;
  scoreQueue.value.push(operation);
  scoreQueueError.value = '';
  if (!scoreQueueBusy.value) processScoreQueue();
}

function selectFinish(playerId, type) {
  if (!canSelectFinish.value) return;
  const id = String(playerId);
  if (type === 'break_and_run' && id !== currentBreakerId.value) return;
  if (finishSelection.value?.playerId === id && finishSelection.value?.type === type) {
    clearFinishSelection();
    return;
  }
  finishSelection.value = {
    playerId: id,
    type,
    unitId: String(currentUnitData.value?.id ?? ''),
    revision: scoreRevision.value,
    idempotencyKey: createUuid(),
  };
  finishError.value = '';
  finishErrorRecoverable.value = false;
}

function clearFinishSelection() {
  finishSelection.value = null;
  finishError.value = '';
  finishErrorRecoverable.value = false;
}

async function saveSelectedFinish(playerId) {
  const selection = finishSelection.value;
  if (!selection || String(playerId) !== selection.playerId || !canCompleteSelectedFinish.value || finishBusy.value) return;
  finishBusy.value = true;
  finishError.value = '';
  finishErrorRecoverable.value = false;
  try {
    const result = await sharedScoringService.complete(token.value, {
      expected_score_revision: selection.revision,
      idempotency_key: selection.idempotencyKey,
      winner_id: Number(selection.playerId),
      finish_type: selection.type,
    });
    applySharedFinishResult(result);
    finishSelection.value = null;
    if (result.status !== 'completed') {
      const refreshed = await refreshScore({ quiet: true });
      if (!refreshed) refreshNotice.value = tr('The finish was saved, but the latest rack details could not be refreshed.', 'تم حفظ نهاية الشوط، لكن تعذر تحديث تفاصيل الشوط الحالي.');
    }
  } catch (caught) {
    const kind = scoreAdjustmentErrorKind(caught);
    finishError.value = kind === 'gone'
      ? tr('Scoring access has expired or the match is complete.', 'انتهت صلاحية التسجيل أو اكتملت المباراة.')
      : kind === 'authorization'
        ? tr('This scoring link is no longer authorized.', 'لم يعد رابط التسجيل مخولًا.')
        : kind === 'stale_revision'
          ? tr('The match changed before this finish could be saved. The latest state is being loaded.', 'تغيرت المباراة قبل حفظ النهاية. جارٍ تحميل آخر حالة.')
          : kind === 'uncertain'
            ? tr('The finish could not be confirmed. Refresh, then retry this same action.', 'تعذر تأكيد النهاية. حدّث الحالة ثم أعد المحاولة للعملية نفسها.')
            : parseError(caught, tr('The finish was rejected. Review the rack and try again.', 'تم رفض النهاية. راجع الشوط ثم حاول مرة أخرى.'));
    finishErrorRecoverable.value = ['uncertain', 'stale_revision', 'conflict'].includes(kind) || Number(caught?.status) === 429;
    if (kind === 'gone') {
      state.value = 'unavailable';
      error.value = finishError.value;
      clearInterval(pollTimer);
      clearCapability();
    } else if (kind === 'authorization') {
      state.value = 'invalid';
      error.value = finishError.value;
      clearInterval(pollTimer);
      clearCapability();
    } else if (['stale_revision', 'conflict'].includes(kind)) {
      await refreshScore({ quiet: true });
    }
  } finally {
    finishBusy.value = false;
    const selectionStillCurrent = finishSelection.value
      && finishSelection.value.unitId === String(currentUnitData.value?.id ?? '')
      && finishSelection.value.revision === scoreRevision.value
      && match.value?.status === 'in_progress';
    if (finishSelection.value && !selectionStillCurrent && state.value === 'ready') {
      finishSelection.value = null;
      finishError.value = finishError.value || tr('The rack changed before this finish was saved. Select the finish again for the current rack.', 'تغير الشوط قبل حفظ النهاية. حدد النهاية مرة أخرى للشوط الحالي.');
      finishErrorRecoverable.value = false;
    }
  }
}

async function retrySelectedFinish() {
  if (!finishSelection.value || !finishErrorRecoverable.value || finishBusy.value) return;
  const selection = finishSelection.value;
  finishError.value = '';
  finishErrorRecoverable.value = false;
  await saveSelectedFinish(selection.playerId);
}

async function retryScoreQueue() {
  if (!scoreQueuePaused.value || scoreQueueBusy.value) return;
  scoreQueuePaused.value = false;
  scoreQueueError.value = '';
  if (scoreQueueNeedsRefresh.value) {
    scoreQueueBusy.value = true;
    try {
      const refreshed = await refreshScore({ quiet: true, throwOnError: true });
      if (!refreshed) throw new Error('The latest shared scoring state could not be loaded.');
      const pending = scoreQueue.value[0];
      if (pending?.needsRefresh) {
        pending.needsRefresh = false;
        pending.expected_score_revision = scoreRevision.value;
      }
      scoreQueueNeedsRefresh.value = false;
    } catch (caught) {
      scoreQueuePaused.value = true;
      scoreQueueErrorRecoverable.value = true;
      scoreQueueError.value = parseError(caught, tr('Unable to refresh the latest score.', 'تعذر تحديث النتيجة الأخيرة.'));
      return;
    } finally {
      scoreQueueBusy.value = false;
    }
  }
  processScoreQueue();
}

function discardScoreQueue() {
  scoreQueue.value.splice(0);
  scoreQueuePaused.value = false;
  scoreQueueNeedsRefresh.value = false;
  scoreQueueError.value = '';
  scoreQueueErrorRecoverable.value = false;
}

function retryLoad() {
  if (state.value === 'invalid' || state.value === 'unavailable') return;
  refreshScore();
}

onMounted(async () => {
  if (!isScoringCapabilityToken(token.value)) {
    state.value = 'invalid';
    error.value = tr('Open the complete scoring link from the organizer; this page address by itself does not include access.', 'افتح رابط التسجيل الكامل من المنظم؛ فعنوان هذه الصفحة وحده لا يتضمن صلاحية الوصول.');
    loading.value = false;
    clearCapability();
    return;
  }
  await refreshScore();
});

onBeforeUnmount(() => {
  clearInterval(pollTimer);
  clearCapability();
});
</script>

<template>
  <main class="shared-scoring-page score-page score-page--organizer app-page" :dir="isArabic ? 'rtl' : 'ltr'">
    <div class="shared-scoring-shell">
      <header class="org-score-header shared-scoring-header">
        <span class="org-score-brand shared-scoring-brand" aria-label="CueBoard">Cue<span>Board</span><small>{{ tr('Match Scoring', 'تسجيل النتائج') }}</small></span>
        <div class="org-score-header__actions">
          <button v-if="fullscreenAvailable" class="score-fullscreen shared-fullscreen" type="button" :aria-pressed="fullscreenActive" :aria-label="fullscreenActive ? tr('Exit fullscreen', 'إنهاء ملء الشاشة') : tr('Enter fullscreen', 'ملء الشاشة')" :title="fullscreenActive ? tr('Exit fullscreen (Shift + Command + F)', 'إنهاء ملء الشاشة (Shift + Command + F)') : tr('Enter fullscreen (Shift + Command + F)', 'ملء الشاشة (Shift + Command + F)')" @click="toggleFullscreen"><svg aria-hidden="true" viewBox="0 0 24 24"><path v-if="fullscreenActive" d="M4 8h4V4m8 0v4h4m0 8h-4v4m-8 0v-4H4" /><path v-else d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4" /></svg></button>
        </div>
      </header>

      <p v-if="fullscreenNotice" role="status" class="shared-scoring-completion-note">{{ fullscreenNotice }}</p>
      <section v-if="loading" class="shared-scoring-state" role="status">
        <span class="shared-scoring-spinner" aria-hidden="true"></span>
        <p>{{ tr('Loading match scoring…', 'جارٍ تحميل تسجيل المباراة…') }}</p>
      </section>
      <section v-else-if="state === 'invalid' || state === 'unavailable' || state === 'error'" class="shared-scoring-state" :class="{ 'is-error': state !== 'error' }" role="alert">
        <span class="shared-scoring-state__mark" aria-hidden="true">{{ state === 'error' ? '!' : '×' }}</span>
        <h1>{{ state === 'invalid' ? tr('Invalid scoring link', 'رابط التسجيل غير صالح') : state === 'unavailable' ? tr('Scoring access is no longer available', 'لم تعد صلاحية التسجيل متاحة') : tr('Scoring unavailable', 'التسجيل غير متاح') }}</h1>
        <p>{{ error }}</p>
        <button v-if="state === 'error'" type="button" @click="retryLoad">{{ tr('Retry', 'إعادة المحاولة') }}</button>
      </section>
      <template v-else-if="match && competition">
        <div class="org-score-header__details shared-scoring-context">
          <h1>{{ matchTitle }}</h1>
          <p>
            <span class="score-live" :class="{ 'is-ready': !isLive && !isCompleted, 'is-preview': isCompleted }"><i></i>{{ statusLabel }}</span>
            <span>{{ roundTypeLabel(match.round || match.round_type || match.roundKey) }}</span>
            <span v-if="gameLabel">{{ gameLabel }}</span>
            <span v-if="match.match_number">{{ tr('Match {number}', 'المباراة {number}').replace('{number}', String(match.match_number)) }}</span>
            <span>{{ tableLabel }}</span>
          </p>
        </div>

        <p v-if="refreshNotice" class="shared-scoring-refresh-notice" role="status">
          <span>{{ refreshNotice }}</span>
          <button type="button" :disabled="loading" @click="refreshScore()">{{ tr('Retry', 'إعادة المحاولة') }}</button>
        </p>

        <p v-if="!sharedScoringSupported && !isCompleted" class="shared-scoring-completion-note" role="status">{{ tr('This discipline requires organizer-entered results. Shared quick scoring is unavailable.', 'يتطلب هذا التخصص إدخال النتائج من المنظم. التسجيل السريع المشترك غير متاح.') }}</p>

        <OrganizerScoringBoard
          :players="players"
          :scores="scores"
          :confirmed-scores="confirmedScores"
          :current-unit="currentUnit"
          :unit-label="unitName"
          :discipline="gameLabel"
          :winning-target="winningTarget"
          :maximum-units="maximumUnits"
          :current-breaker-id="currentBreakerId"
          :current-breaker-name="currentBreakerName"
          :next-breaker-name="nextBreakerName"
          :status-label="statusLabel"
          :is-live="isLive"
          :completed="isCompleted"
          :winner-id="String(match.winner_id ?? '')"
          :can-adjust="canAdjust"
          :saving="scoreQueueBusy || finishBusy"
          :pending-count="scoreQueue.length"
          :queue-error="displayQueueError"
          :can-retry-queue="scoreQueuePaused && scoreQueueErrorRecoverable && !isCompleted"
          :can-discard-queue="scoreQueuePaused && !scoreQueueErrorRecoverable && scoreQueue.length > 0"
          :supports-finish-classification="supportsFinishClassification"
          :finish-selection="finishSelection"
          :finish-disabled="!canSelectFinish"
          :show-finish-intent="true"
          :quick-completes-on-plus="Boolean(finishSelection)"
          :can-quick-complete="canCompleteSelectedFinish"
          @score-adjust="queueScoreAdjustment"
          @select-finish="selectFinish"
          @retry-queue="retryScoreQueue"
          @discard-queue="discardScoreQueue"
        />

        <p v-if="finishError" class="shared-scoring-finish-error" role="alert">{{ finishError }}</p>
        <div v-if="finishSelection && finishErrorRecoverable" class="shared-scoring-finish-retry">
          <button type="button" :disabled="finishBusy" @click="retrySelectedFinish">{{ tr('Retry finish', 'إعادة محاولة إنهاء الشوط') }}</button>
        </div>
      </template>
    </div>
  </main>
</template>

<style scoped>
:global(body:has(.shared-scoring-page)) { padding-bottom:0; }
.shared-scoring-page { min-height:100vh; min-height:100dvh; display:flex; justify-content:center; padding:clamp(14px,3vw,32px); color:var(--text-primary); background:radial-gradient(ellipse at 50% -20%,var(--surface-highlight,transparent),transparent 58%),var(--bg-base); }
.shared-scoring-shell { display:flex; width:min(100%,1080px); min-height:calc(100dvh - clamp(28px,6vw,64px)); flex-direction:column; }
.shared-scoring-header { display:flex; align-items:center; justify-content:space-between; gap:14px; min-height:48px; margin-bottom:clamp(22px,5vh,54px); border-bottom:1px solid var(--border-subtle); padding-bottom:14px; }
.shared-scoring-brand { color:var(--text-primary); font:750 21px/1 Inter,ui-sans-serif,system-ui,sans-serif; letter-spacing:-.06em; }
.shared-scoring-brand span { color:var(--accent-primary); }
.shared-scoring-status { display:inline-flex; align-items:center; gap:8px; border:1px solid var(--live-border,var(--border-subtle)); border-radius:999px; padding:7px 11px; color:var(--live,var(--color-live)); background:var(--live-soft,var(--surface-1)); font:750 11px/1 Inter,ui-sans-serif,system-ui,sans-serif; letter-spacing:.09em; }
.shared-scoring-status i { width:7px; height:7px; border-radius:50%; background:currentColor; }
.shared-scoring-status.is-complete { border-color:var(--border-subtle); color:var(--text-secondary); background:var(--surface-1); }
.shared-scoring-context { display:flex; align-items:end; justify-content:space-between; gap:16px; margin-bottom:22px; }
.shared-scoring-context h1 { margin:0; font-family:Inter,ui-sans-serif,system-ui,sans-serif; font-size:clamp(21px,3vw,30px); font-weight:750; letter-spacing:-.04em; line-height:1.2; }
.shared-scoring-context p { display:flex; gap:5px; flex-wrap:wrap; margin:7px 0 0; color:var(--text-muted); font-size:12px; }
.shared-scoring-unit { color:var(--text-secondary); font-size:11px; font-weight:700; text-align:end; }
.shared-scoring-state { display:grid; min-height:50vh; align-content:center; justify-items:center; gap:12px; text-align:center; }
.shared-scoring-state p { max-width:460px; margin:0; color:var(--text-secondary); font-size:14px; line-height:1.55; }
.shared-scoring-state h1 { margin:0; font-family:Inter,ui-sans-serif,system-ui,sans-serif; font-size:clamp(22px,4vw,30px); font-weight:750; }
.shared-scoring-state__mark { display:grid; width:52px; height:52px; place-items:center; border:1px solid var(--border-strong); border-radius:50%; color:var(--accent-primary); font:500 28px/1 ui-monospace,monospace; }
.shared-scoring-state button { min-height:46px; border:1px solid var(--border-strong); border-radius:9px; padding:0 20px; color:var(--text-primary); background:var(--surface-1); font:650 14px Inter,ui-sans-serif,system-ui,sans-serif; cursor:pointer; }
.shared-scoring-spinner { width:26px; height:26px; border:2px solid var(--border-subtle); border-top-color:var(--accent-primary); border-radius:50%; animation:shared-score-spin .8s linear infinite; }
.shared-scoring-final { display:grid; justify-items:center; gap:7px; margin:20px 0; border:1px solid var(--border-subtle); border-radius:14px; padding:24px; background:var(--surface-glass,var(--surface-1)); text-align:center; }
.shared-scoring-final span { color:var(--text-muted); font-size:11px; font-weight:700; letter-spacing:.1em; text-transform:uppercase; }
.shared-scoring-final strong { font:700 clamp(48px,10vw,78px)/1 ui-monospace,SFMono-Regular,Menlo,monospace; font-variant-numeric:tabular-nums; letter-spacing:-.06em; }
.shared-scoring-final b { color:var(--accent-primary); font-family:Inter,ui-sans-serif,system-ui,sans-serif; font-size:15px; }
.shared-scoring-completion-note { color:var(--success,var(--text-secondary)); font-size:13px; text-align:center; }
.shared-scoring-refresh-notice { display:flex; align-items:center; justify-content:space-between; gap:12px; margin:0 0 14px; border:1px solid var(--border-subtle); border-radius:9px; padding:10px 12px; color:var(--text-secondary); background:var(--surface-1); font-size:12px; line-height:1.45; }
.shared-scoring-refresh-notice button { flex:none; border:1px solid var(--border-strong); border-radius:7px; padding:7px 10px; color:var(--text-primary); background:var(--surface-2); font:650 12px/1.2 Inter,ui-sans-serif,system-ui,sans-serif; cursor:pointer; }
@keyframes shared-score-spin { to { transform:rotate(360deg); } }
@media(max-width:600px) {
  .shared-scoring-page { padding:12px; }
  .shared-scoring-shell { min-height:calc(100dvh - 24px); }
  .shared-scoring-header { min-height:42px; margin-bottom:24px; padding-bottom:11px; }
  .shared-scoring-context { align-items:start; flex-direction:column; gap:9px; margin-bottom:16px; }
  .shared-scoring-unit { text-align:start; }
  .shared-scoring-refresh-notice { align-items:flex-start; flex-direction:column; }
  .shared-scoring-refresh-notice button { width:100%; }
}
@media(prefers-reduced-motion:reduce) { .shared-scoring-spinner { animation:none; } }

/* Override the global column route shell explicitly on both axes. */
.shared-scoring-page { align-items:center; justify-content:flex-start; padding:clamp(20px,4vw,56px); }
.shared-scoring-shell { width:min(100%,1160px); min-width:0; margin-inline:auto; min-height:calc(100dvh - 112px); }
.shared-scoring-header { min-height:44px; margin-bottom:28px; padding-bottom:16px; }
.shared-scoring-brand { font-size:18px; letter-spacing:-.06em; }
.shared-scoring-context { align-items:center; margin-bottom:24px; gap:20px; }
.shared-scoring-context>div { min-width:0; }
.shared-scoring-context h1 { font-size:clamp(20px,2.2vw,30px); font-weight:650; overflow-wrap:anywhere; }
.shared-scoring-context p { font-size:13px; }
.shared-scoring-unit { flex:none; padding:8px 12px; border-radius:8px; background:var(--surface-2); font-size:12px; }
.shared-scoring-state { flex:1; min-height:60dvh; align-content:center; padding:32px 0; }
.shared-scoring-state h1,.shared-scoring-final b { overflow-wrap:anywhere; }
.shared-scoring-final { padding:clamp(32px,6vw,72px); margin:0; border-radius:20px; background:var(--surface-1); }
.shared-scoring-final strong { font-family:Inter,ui-sans-serif,system-ui,sans-serif; font-size:clamp(64px,10vw,120px); font-weight:650; }
@media(min-width:1600px) { .shared-scoring-shell { width:min(100%,1280px); } }
@media(max-width:600px) {
 .shared-scoring-page { padding:16px 12px; }
 .shared-scoring-shell { min-height:calc(100dvh - 32px); }
 .shared-scoring-header { margin-bottom:22px; }
 .shared-scoring-context { align-items:flex-start; gap:10px; margin-bottom:18px; }
 .shared-scoring-unit { padding:0; background:transparent; font-size:11px; }
}

.shared-scoring-shell { width:min(100%,1440px); }
.shared-scoring-context { margin-bottom:18px; }
.shared-scoring-context h1 { font-size:18px; }
.shared-scoring-header { gap:12px; margin-bottom:20px; }
.shared-scoring-brand { margin-inline-end:auto; }
.shared-fullscreen { width:42px; height:42px; display:grid; place-items:center; color:var(--text-primary); border:1px solid var(--border-strong); border-radius:10px; background:var(--surface-1); cursor:pointer; }
.shared-fullscreen svg { width:20px; fill:none; stroke:currentColor; stroke-width:1.6; }
.shared-fullscreen:focus-visible { outline:2px solid var(--focus-ring); outline-offset:3px; }
:global(:fullscreen .shared-scoring-page) { padding:clamp(12px,2vh,32px); }
:global(:fullscreen .shared-scoring-shell) { width:min(100%,1600px); }

.shared-scoring-context h1 { display:none; }
.shared-scoring-context p { margin:0; }
.shared-scoring-context { margin-bottom:14px; }
.shared-scoring-shell { flex:1; }
.shared-scoring-page:has(.score-draft) { justify-content:flex-start; }
@media(min-width:1000px) and (min-height:850px) { .shared-scoring-page { padding-block:28px; } }

/* Shared scoring uses the same compact organizer console and three-panel board. */
.shared-scoring-page.score-page--organizer { --bg-base:var(--color-bg-0); --surface-1:var(--color-bg-2); --surface-2:var(--color-bg-3); --text-primary:var(--color-text-primary); --text-secondary:var(--color-text-secondary); --text-muted:var(--color-text-muted); --border-subtle:var(--color-border-subtle); --border-strong:var(--color-border-strong); width:100%; min-height:100vh; min-height:100dvh; display:flex; flex-direction:column; gap:16px; padding:clamp(12px,1.25vw,24px); color:var(--text-primary); background:var(--bg-base); }
.shared-scoring-page.score-page--organizer::before { background:radial-gradient(ellipse at 50% 35%,transparent 28%,color-mix(in srgb,var(--bg-base) 68%,transparent) 100%),radial-gradient(ellipse at 12% 8%,color-mix(in srgb,var(--surface-2) 34%,transparent),transparent 48%),linear-gradient(145deg,var(--bg-base),var(--surface-1) 52%,var(--bg-base)); box-shadow:inset 0 1px 0 color-mix(in srgb,var(--border-subtle) 24%,transparent); }
.shared-scoring-page.score-page--organizer .shared-scoring-shell { display:flex; width:min(100%,1440px); min-width:0; min-height:calc(100dvh - 60px); flex:1; flex-direction:column; justify-content:flex-start; justify-content:safe center; margin-inline:auto; }
.shared-scoring-page.score-page--organizer .shared-scoring-header { display:grid; grid-template-columns:minmax(0,1fr) auto minmax(0,1fr); grid-template-areas:'. brand actions'; align-items:center; gap:14px 20px; min-height:72px; padding:0 0 12px; margin:0; border:0; }
.shared-scoring-page.score-page--organizer .shared-scoring-brand { position:static; grid-area:brand; display:flex; flex-wrap:wrap; align-items:baseline; justify-content:center; margin:0; transform:none; color:var(--text-primary); font:750 clamp(28px,3.4vw,48px)/.95 Georgia,'Times New Roman',serif; letter-spacing:-.055em; white-space:nowrap; }
.shared-scoring-page.score-page--organizer .shared-scoring-brand > span { color:var(--accent-primary); }
.shared-scoring-page.score-page--organizer .shared-scoring-brand small { flex-basis:100%; margin-top:7px; color:var(--text-secondary); font:700 9px/1 Inter,ui-sans-serif,system-ui,sans-serif; letter-spacing:.24em; text-align:center; }
.shared-scoring-page.score-page--organizer .org-score-header__actions { grid-area:actions; display:flex; align-items:center; justify-self:end; }
.shared-scoring-page.score-page--organizer .shared-fullscreen { width:44px; min-height:44px; border-radius:9px; }
.shared-scoring-page.score-page--organizer .shared-scoring-context { display:grid; justify-items:center; gap:8px; padding:1px 0 14px; margin:0 0 2px; border-bottom:1px solid var(--border-subtle); text-align:center; }
.shared-scoring-page.score-page--organizer .shared-scoring-shell > .org-scoreboard { margin-top:8px; }
.shared-scoring-page.score-page--organizer .shared-scoring-context h1 { display:block; max-width:100%; margin:0; overflow-wrap:anywhere; color:var(--text-primary); font:730 clamp(16px,1.5vw,20px)/1.2 Inter,ui-sans-serif,system-ui,sans-serif; letter-spacing:-.02em; }
.shared-scoring-page.score-page--organizer .shared-scoring-context p { display:flex; flex-wrap:wrap; justify-content:center; align-items:center; gap:8px 13px; margin:0; color:var(--text-secondary); font-size:11px; }
.shared-scoring-page.score-page--organizer .shared-scoring-context p > span:not(.score-live) + span { border-inline-start:1px solid var(--border-subtle); padding-inline-start:12px; }
.shared-scoring-page.score-page--organizer .shared-scoring-state { display:grid; min-height:55dvh; flex:1; align-content:center; justify-items:center; gap:12px; padding:32px 0; text-align:center; }
.shared-scoring-page.score-page--organizer .shared-scoring-state p { max-width:460px; margin:0; color:var(--text-secondary); font-size:14px; line-height:1.55; }
.shared-scoring-page.score-page--organizer .shared-scoring-state h1 { margin:0; color:var(--text-primary); font:750 clamp(22px,4vw,30px)/1.2 Inter,ui-sans-serif,system-ui,sans-serif; }
.shared-scoring-page.score-page--organizer .shared-scoring-state__mark { display:grid; width:52px; height:52px; place-items:center; border:1px solid var(--border-strong); border-radius:50%; color:var(--accent-primary); font:500 28px/1 ui-monospace,monospace; }
.shared-scoring-page.score-page--organizer .shared-scoring-state button { min-height:44px; border:1px solid var(--border-strong); border-radius:9px; padding:0 20px; color:var(--text-primary); background:var(--surface-1); font:650 14px Inter,ui-sans-serif,system-ui,sans-serif; cursor:pointer; }
.shared-scoring-page.score-page--organizer .shared-scoring-spinner { width:26px; height:26px; border:2px solid var(--border-subtle); border-top-color:var(--accent-primary); border-radius:50%; animation:shared-score-spin .8s linear infinite; }
.shared-scoring-page.score-page--organizer .shared-scoring-completion-note { color:var(--text-secondary); font-size:13px; text-align:center; }
.shared-scoring-page.score-page--organizer .shared-scoring-refresh-notice { display:flex; align-items:center; justify-content:space-between; gap:12px; margin:0; border:1px solid var(--border-subtle); border-radius:9px; padding:10px 12px; color:var(--text-secondary); background:var(--surface-1); font-size:12px; line-height:1.45; }
.shared-scoring-page.score-page--organizer .shared-scoring-refresh-notice button { flex:none; border:1px solid var(--border-strong); border-radius:7px; padding:7px 10px; color:var(--text-primary); background:var(--surface-2); font:650 12px/1.2 Inter,ui-sans-serif,system-ui,sans-serif; cursor:pointer; }
.shared-scoring-page.score-page--organizer .shared-scoring-finish-error { margin:14px 0 0; border:1px solid var(--danger,var(--border-strong)); border-radius:10px; padding:12px 14px; color:var(--text-primary); background:var(--surface-1); font-size:12px; line-height:1.45; }
.shared-scoring-page.score-page--organizer .shared-scoring-finish-retry { display:flex; justify-content:flex-end; margin-top:8px; }
.shared-scoring-page.score-page--organizer .shared-scoring-finish-retry button { min-height:36px; border:1px solid var(--border-strong); border-radius:8px; padding:0 12px; color:var(--text-primary); background:var(--surface-2); font:650 12px/1.2 Inter,ui-sans-serif,system-ui,sans-serif; cursor:pointer; }
.shared-scoring-page.score-page--organizer .shared-scoring-finish-retry button:disabled { cursor:wait; opacity:.6; }

/* Enlarge the shared scoring console while preserving premium margins and its centered hierarchy. */
.shared-scoring-page.score-page--organizer .shared-scoring-shell { width:min(100%,1720px); }
:global(:root:fullscreen .shared-scoring-page.score-page--organizer) { padding:clamp(12px,1.25vw,24px); }
:global(:root:fullscreen .shared-scoring-page.score-page--organizer .shared-scoring-shell) { width:min(100%,1720px); max-width:1720px; margin-inline:auto; }
@media (min-width:921px) {
  .shared-scoring-page.score-page--organizer .shared-scoring-header { min-height:82px; }
  .shared-scoring-page.score-page--organizer .shared-scoring-brand { font-size:clamp(32px,3.6vw,56px); }
  .shared-scoring-page.score-page--organizer .shared-scoring-brand small { font-size:10px; }
  .shared-scoring-page.score-page--organizer .shared-fullscreen { width:50px; min-height:50px; }
  .shared-scoring-page.score-page--organizer .shared-scoring-context h1 { font-size:clamp(18px,1.7vw,24px); }
  .shared-scoring-page.score-page--organizer .shared-scoring-context p { font-size:12px; }
  .shared-scoring-page.score-page--organizer .org-scoreboard { grid-template-columns:minmax(0,1fr) clamp(220px,16vw,280px) minmax(0,1fr); gap:clamp(12px,1vw,18px); }
  .shared-scoring-page.score-page--organizer :deep(.org-score-player) { min-height:clamp(500px,42vw,580px); padding:clamp(24px,2.1vw,36px); }
  .shared-scoring-page.score-page--organizer :deep(.org-score-player__portrait) { width:clamp(80px,7.2vw,118px); }
  .shared-scoring-page.score-page--organizer :deep(.org-score-player__name) { font-size:clamp(20px,2vw,34px); }
  .shared-scoring-page.score-page--organizer :deep(.org-score-player__score) { min-height:130px; font-size:clamp(135px,12vw,190px); }
  .shared-scoring-page.score-page--organizer :deep(.org-score-player__committed) { min-height:22px; font-size:12px; }
  .shared-scoring-page.score-page--organizer :deep(.org-score-player__actions) { gap:clamp(12px,1vw,18px); margin-top:18px; padding-bottom:20px; }
  .shared-scoring-page.score-page--organizer :deep(.org-score-button) { min-height:74px; }
  .shared-scoring-page.score-page--organizer :deep(.org-score-button svg) { width:32px; height:32px; }
  .shared-scoring-page.score-page--organizer :deep(.org-score-player__finishes) { gap:10px; margin-top:16px; }
  .shared-scoring-page.score-page--organizer :deep(.org-score-player__finishes button) { min-height:46px; font-size:12px; }
  .shared-scoring-page.score-page--organizer :deep(.org-score-context) { gap:20px; padding:24px 18px; }
  .shared-scoring-page.score-page--organizer :deep(.org-score-context__discipline) { font-size:17px; }
  .shared-scoring-page.score-page--organizer :deep(.org-score-context__unit) { padding:16px 12px; }
  .shared-scoring-page.score-page--organizer :deep(.org-score-context__unit span) { font-size:14px; }
  .shared-scoring-page.score-page--organizer :deep(.org-score-context__unit b) { font-size:20px; }
  .shared-scoring-page.score-page--organizer :deep(.org-score-context__progress) { gap:12px; }
  .shared-scoring-page.score-page--organizer :deep(.org-score-context__progress-row > span) { font-size:10px; }
  .shared-scoring-page.score-page--organizer :deep(.org-score-context__segments > i) { height:9px; }
  .shared-scoring-page.score-page--organizer :deep(.org-score-context__progress > strong),
  .shared-scoring-page.score-page--organizer :deep(.org-score-context__scoreline b) { font-size:22px; }
  .shared-scoring-page.score-page--organizer :deep(.org-score-context__breaker) { gap:6px; padding-top:16px; }
  .shared-scoring-page.score-page--organizer :deep(.org-score-context__breaker > span) { font-size:11px; }
  .shared-scoring-page.score-page--organizer :deep(.org-score-context__breaker b) { font-size:14px; }
  .shared-scoring-page.score-page--organizer :deep(.org-score-context__breaker small),
  .shared-scoring-page.score-page--organizer :deep(.org-score-context__sync) { font-size:11px; }
}
@media(max-width:760px) {
  .shared-scoring-page.score-page--organizer { padding:14px 12px; }
  .shared-scoring-page.score-page--organizer .shared-scoring-shell { min-height:calc(100dvh - 28px); }
  .shared-scoring-page.score-page--organizer .shared-scoring-header { min-height:60px; }
  .shared-scoring-page.score-page--organizer .shared-scoring-brand { font-size:32px; }
  .shared-scoring-page.score-page--organizer .shared-scoring-context { padding:8px 0 12px; }
  .shared-scoring-page.score-page--organizer .shared-scoring-context p { gap:7px; font-size:10px; }
  .shared-scoring-page.score-page--organizer .shared-scoring-context p > span:not(.score-live) + span { padding-inline-start:7px; }
  .shared-scoring-page.score-page--organizer .shared-scoring-refresh-notice { align-items:flex-start; flex-direction:column; }
  .shared-scoring-page.score-page--organizer .shared-scoring-refresh-notice button { width:100%; }
  .shared-scoring-page.score-page--organizer .shared-scoring-finish-retry { justify-content:stretch; }
  .shared-scoring-page.score-page--organizer .shared-scoring-finish-retry button { width:100%; }
}
@media(prefers-reduced-motion:reduce) { .shared-scoring-page.score-page--organizer .shared-scoring-spinner { animation:none; } }
</style>
