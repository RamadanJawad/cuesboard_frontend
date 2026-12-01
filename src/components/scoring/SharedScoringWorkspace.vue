<script setup>
import '../../assets/styles/scoring-atmosphere.css';
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useStore } from 'vuex';
import { useChallengeScoreSubscription, useLiveScoreSubscription } from '../../composables/useLiveScoreSubscription.js';
import { liveScoreManager } from '../../services/realtime/liveScoreManager.js';
import OrganizerScoringBoard from './OrganizerScoringBoard.vue';
import ChallengeScoringShareModal from '../challenges/ChallengeScoringShareModal.vue';
import ChallengeDeleteDialog from '../challenges/ChallengeDeleteDialog.vue';
import MatchScoringShareModal from './MatchScoringShareModal.vue';
import { useChallengeDeletion } from '../../composables/useChallengeDeletion.js';
import { competitionMatchScoringAdapter } from '../../services/scoring/competitionMatchScoringAdapter.js';
import { createChallengeScoringAdapter, normalizeChallengeScoringState } from '../../services/scoring/challengeScoringAdapter.js';
import { DISCIPLINE_LABEL_KEYS } from '../../constants/competitionForm.js';
import { manualResultCompletionAllowed, supportsSharedScoringProfile } from '../../utils/competitionScoringProfiles.js';
import { organizerCanShareScoreboard } from '../../utils/organizerPackages.js';
import { canDeleteChallenge as canDeleteChallengeAccess } from '../../utils/challengeAccess.js';
import {
  createScoreAdjustmentAction,
  createUuid,
  flushScoreAdjustmentQueue,
  poolBallAppearance,
  poolBallIdsForDiscipline,
  projectScoreAdjustments,
  scoreAdjustmentErrorKind,
  supportsRackFinishClassification,
} from '../../utils/organizerScoreActions.js';

const route = useRoute();
const router = useRouter();
const store = useStore();
const props = defineProps({
  scope: { type: String, default: 'competition_match', validator: (value) => ['competition_match', 'challenge'].includes(value) },
  scoringToken: { type: String, default: '' },
});
const { locale, t, te } = useI18n();
const challengeAdapter = createChallengeScoringAdapter({
  dispatch: store.dispatch.bind(store),
  getRevision: () => scoreRevision.value,
  getScoringToken: () => props.scoringToken,
});
const scoringAdapter = computed(() => props.scope === 'challenge' ? challengeAdapter : competitionMatchScoringAdapter);
const isChallenge = computed(() => props.scope === 'challenge');
const authStatus = computed(() => store.getters['auth/status']);
const authSessionIdentity = computed(() => store.getters['auth/sessionIdentity']);
const currentUser = computed(() => store.getters['auth/currentUser']);
const currentOrganizerId = computed(() => currentUser.value?.organizer?.id ?? null);
const subscriptions = computed(() => store.getters['organizerPackages/subscriptions']);
const subscriptionsLoading = computed(() => store.getters['organizerPackages/subscriptionsLoading']);
const subscriptionsLoaded = computed(() => store.getters['organizerPackages/subscriptionsLoaded']);
const subscriptionsError = computed(() => store.getters['organizerPackages/subscriptionsError']);
const subscriptionClock = ref(Date.now());
let subscriptionBoundaryTimer = null;
function scheduleSubscriptionBoundary() {
  clearTimeout(subscriptionBoundaryTimer);
  subscriptionClock.value = Date.now();
  if (isChallenge.value) return;
  const now = subscriptionClock.value;
  const boundaries = subscriptions.value.flatMap((item) => [item?.started_at, item?.expires_at])
    .filter((value) => value != null)
    .map((value) => Date.parse(value))
    .filter((value) => Number.isFinite(value) && value > now);
  if (!boundaries.length) return;
  const nextBoundary = Math.min(...boundaries);
  subscriptionBoundaryTimer = setTimeout(scheduleSubscriptionBoundary, Math.min(nextBoundary - now + 1, 2147483647));
}
watch(subscriptions, scheduleSubscriptionBoundary, { immediate: true });
const isArabic = computed(() => String(locale.value || '').toLowerCase().startsWith('ar'));
const tr = (en, ar) => isArabic.value ? ar : en;
const fullscreenActive = ref(false);
const fullscreenAvailable = ref(false);
function syncFullscreen() { fullscreenActive.value = Boolean(document.fullscreenElement); }
async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    // Keep scoring usable if the browser blocks fullscreen changes.
  }
}
onMounted(() => {
  fullscreenAvailable.value = Boolean(document.fullscreenEnabled && document.documentElement.requestFullscreen);
  syncFullscreen();
  document.addEventListener('fullscreenchange', syncFullscreen);
});
onBeforeUnmount(() => document.removeEventListener('fullscreenchange', syncFullscreen));
const roundTypeAliases = Object.freeze({ round16: 'round_of_16', quarterfinal: 'quarter_final', semifinal: 'semi_final' });

function roundTypeLabel(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return tr('Round not set', 'الجولة غير محددة');
  const normalized = raw.toLowerCase().replace(/[\s-]+/g, '_');
  const key = roundTypeAliases[normalized] || normalized;
  const translationKey = `tournamentDesign.rounds.${key}`;
  return te(translationKey) ? t(translationKey) : raw.replaceAll('_', ' ');
}

const loading = ref(true);
const loadError = ref('');
const match = ref(null);
const competition = ref(null);
const scoring = ref(null);
const starterId = ref('');
const showStarter = ref(false);
const activePlayerId = ref('');
const players = reactive([]);
const framePoints = reactive([0, 0]);
const framePointsDraft = reactive([0, 0]);
const notice = ref('');
const busy = ref(false);
const showShareAccess = ref(false);
const scoreQueue = ref([]);
const scoreQueueBusy = ref(false);
const scoreQueuePaused = ref(false);
const scoreQueueError = ref('');
const scoreQueueErrorRecoverable = ref(true);
const scoreQueueNeedsRefresh = ref(false);
const finishSelection = ref(null);
const challengeUnavailable = ref(false);
const startingNextUnit = ref(false);
const nextUnitStartFailed = ref(false);
let scorePollTimer = null;
let scoringRequestEpoch = 0;
let challengeRealtimeSubscription = null;
const scoringMode = ref(localStorage.getItem('cuearena-scoring-mode') === 'detailed' ? 'detailed' : 'quick');
const frameWinnerId = ref('');
const manualWinnerId = ref('');
const foulPoints = ref(4);
const snookerShotType = ref('pot_attempt');
const snookerRedCount = ref(1);
const shotForm = reactive({ type: 'pot_attempt', result: 'success', balls: [] });
const poolBalls = computed(() => poolBallIdsForDiscipline(disciplineName.value).map((id) => ({ id, ...poolBallAppearance(id, disciplineName.value) })));
const snookerBalls = [{ name: 'Red', value: 1, color: 'red', ar: 'أحمر' }, { name: 'Yellow', value: 2, color: 'yellow', ar: 'أصفر' }, { name: 'Green', value: 3, color: 'green', ar: 'أخضر' }, { name: 'Brown', value: 4, color: 'brown', ar: 'بني' }, { name: 'Blue', value: 5, color: 'blue', ar: 'أزرق' }, { name: 'Pink', value: 6, color: 'pink', ar: 'وردي' }, { name: 'Black', value: 7, color: 'black', ar: 'أسود' }];
const scoringProfile = computed(() => scoreData.value?.scoring_profile || competition.value?.scoring_profile || {});
const matchOrganizerId = computed(() => competition.value?.organizer_id
  ?? competition.value?.organizer?.id
  ?? match.value?.organizer_id
  ?? match.value?.competition?.organizer_id
  ?? match.value?.competition?.organizer?.id
  ?? null);
const disciplineName = computed(() => String(competition.value?.discipline || match.value?.discipline || competition.value?.game_type || ''));
const disciplineLabel = computed(() => {
  const key = DISCIPLINE_LABEL_KEYS[disciplineName.value];
  return key ? t(`competitionDisciplines.${key}`) : disciplineName.value || '—';
});
const discipline = computed(() => {
  const value = disciplineName.value.toLowerCase();
  if (competition.value?.game_type === 'Snooker' || ['frame_based', 'timed_frame'].includes(scoringProfile.value.mode)) return 'snooker';
  if (/black\s*ball|blackball/.test(value)) return 'blackball';
  if (/8\s*[- ]?ball|eight[\s-]*ball/.test(value)) return '8ball';
  if (/10\s*[- ]?ball|ten[\s-]*ball/.test(value)) return '10ball';
  if (/9\s*[- ]?ball|nine\s*ball/.test(value)) return '9ball';
  return scoringProfile.value.mode || 'pool';
});
const isSnooker = computed(() => competition.value?.game_type === 'Snooker' || ['frame_based', 'timed_frame'].includes(scoringProfile.value.mode));
const isFrameGame = computed(() => scoringProfile.value.unit_type === 'frame' || ['frame_based', 'timed_frame'].includes(scoringProfile.value.mode));
const isPointBased = computed(() => scoringProfile.value.mode === 'point_based');
const isShootOut = computed(() => scoringProfile.value.mode === 'timed_frame');
const acceptsManualPoints = computed(() => ['manual_unit_points', 'manual_match_points', 'manual_frame_points_or_winner'].includes(scoringProfile.value.result_entry));
const manualPointUnitTarget = computed(() => Number(competition.value?.scoring_options?.unit_target || scoringProfile.value.unit_target || 0));
const needsManualPointPanel = computed(() => ['manual_unit_points', 'manual_match_points'].includes(scoringProfile.value.result_entry) || isShootOut.value);
const selectedManualWinnerIndex = computed(() => players.findIndex((player) => player.id === frameWinnerId.value));
const canCompleteManualResult = computed(() => manualPointValuesValid.value
  && manualResultCompletionAllowed(scoringProfile.value, framePointsDraft, selectedManualWinnerIndex.value, {
    winningTarget: raceTarget.value,
    unitTarget: manualPointUnitTarget.value,
    tieBreakSelected: isShootOut.value && Number(framePointsDraft[0]) === Number(framePointsDraft[1]) ? scoringProfile.value.tie_break : false,
  }));
const supportsShotEntry = computed(() => !isPointBased.value
  && !isShootOut.value
  && !['manual_unit_points'].includes(scoringProfile.value.result_entry)
  && scoringProfile.value.rules_enforcement !== 'manual_officiated'
  && ['rack', 'frame'].includes(scoringProfile.value.unit_type));
const showManualResult = computed(() => acceptsManualPoints.value && isServerLive.value && Boolean(currentUnitData.value) && !isCompleted.value);
const manualPointValuesValid = computed(() => framePointsDraft.every((value) => Number.isInteger(Number(value)) && Number(value) >= 0));
const scoringTimingNote = computed(() => isShootOut.value ? tr(
  `Timed match: ${Math.floor(Number(scoringProfile.value.match_duration_seconds || 600) / 60)} minutes; ${scoringProfile.value.shot_clock_seconds || 15}-second shots in the first five minutes and ${scoringProfile.value.final_shot_clock_seconds || 10}-second shots in the final five. The server does not enforce the clock.`,
  `مباراة محددة بالوقت: ${Math.floor(Number(scoringProfile.value.match_duration_seconds || 600) / 60)} دقائق؛ ${scoringProfile.value.shot_clock_seconds || 15} ثانية للضربة في أول خمس دقائق و${scoringProfile.value.final_shot_clock_seconds || 10} ثوانٍ في آخر خمس دقائق. لا يفرض الخادم الوقت.`,
) : '');
const unitType = computed(() => scoringProfile.value.unit_type || (isFrameGame.value ? 'frame' : 'rack'));
const unitLabel = computed(() => isPointBased.value ? tr('game points', 'نقاط المباراة') : isFrameGame.value ? tr('frame', 'إطار') : tr('rack', 'شوط'));
const unitLabelTitle = computed(() => isPointBased.value ? tr('Match points', 'نقاط المباراة') : isFrameGame.value ? tr('Frame', 'الإطار') : tr('Rack', 'الشوط'));
const title = computed(() => isChallenge.value
  ? `${players[0]?.name || tr('Player 1', 'اللاعب الأول')} · ${players[1]?.name || tr('Player 2', 'اللاعب الثاني')}`
  : competition.value?.name || competition.value?.title || match.value?.competition?.title || tr('Competition match', 'مباراة البطولة'));
const challengeConditionLabel = computed(() => {
  if (!isChallenge.value) return '';
  return match.value?.win_condition_type === 'race_to'
    ? tr(`Race to ${match.value?.race_to ?? '—'}`, `السباق إلى ${match.value?.race_to ?? '—'}`)
    : tr(`Best of ${match.value?.best_of ?? '—'}`, `الأفضل من ${match.value?.best_of ?? '—'}`);
});
const scoreMetricLabel = computed(() => isChallenge.value ? tr('Units won', 'الوحدات المكتسبة') : '');
const scoreData = computed(() => scoring.value || {});
const matchData = computed(() => scoreData.value.match || {});
const scoreCompetitionIds = computed(() => String(competition.value?.status || '').toLowerCase() === 'published'
  && String(competition.value?.visibility || '').toLowerCase() === 'public'
  && competition.value?.id != null
  ? [competition.value.id]
  : []);
const currentUnitData = computed(() => scoreData.value.current_unit || null);
const confirmedScores = computed(() => [
  matchData.value.player_1_score == null ? null : Number(matchData.value.player_1_score),
  matchData.value.player_2_score == null ? null : Number(matchData.value.player_2_score),
]);
const scores = computed(() => isChallenge.value ? confirmedScores.value : projectScoreAdjustments(confirmedScores.value, players, scoreQueue.value));
const scoreRevision = computed(() => matchData.value.score_revision == null || matchData.value.score_revision === ''
  ? null
  : Number.isSafeInteger(Number(matchData.value.score_revision)) ? Number(matchData.value.score_revision) : null);
const draftUnitType = computed(() => {
  const configured = String(currentUnitData.value?.unit_type || '').toLowerCase();
  if (['rack', 'frame', 'game'].includes(configured)) return configured;
  return unitType.value;
});
const supportsDraftSubmission = computed(() => !isChallenge.value && ['rack', 'frame'].includes(draftUnitType.value)
  && supportsSharedScoringProfile(scoringProfile.value));
const canShareScoreboard = computed(() => supportsDraftSubmission.value && organizerCanShareScoreboard({
  subscriptions: subscriptions.value,
  subscriptionsLoaded: subscriptionsLoaded.value,
  subscriptionsLoading: subscriptionsLoading.value,
  subscriptionsError: subscriptionsError.value,
  now: subscriptionClock.value,
  isAuthenticated: authStatus.value === 'authenticated',
  isOrganizer: currentUser.value?.is_organizer === true,
  currentOrganizerId: currentOrganizerId.value,
  matchOrganizerId: matchOrganizerId.value,
}));
const canQueueScore = computed(() => (supportsDraftSubmission.value || (isChallenge.value && ['rack_based', 'frame_based'].includes(scoringProfile.value.mode)))
  && isServerLive.value
  && !challengeUnavailable.value
  && !isCompleted.value
  && !isWinnerOnlyResult.value
  && confirmedScores.value.every((score) => score !== null)
  && scoreRevision.value !== null
  && !busy.value
  && !scoreQueuePaused.value
  && !finishSelection.value);
const canAdjustPlus = computed(() => !isChallenge.value || scoringProfile.value.result_entry !== 'manual_unit_points');
const isWinnerOnlyResult = computed(() => String(matchData.value.result_type || matchData.value.resultType || scoreData.value.result_type || match.value?.result_type || match.value?.resultType || '') === 'winner_only');
const recordedWinnerId = computed(() => String(matchData.value.winner_id || matchData.value.winnerId || ''));
const raceTarget = computed(() => Number(scoreData.value.winning_target || 0));
const snookerBestOf = computed(() => Number(scoreData.value.maximum_units || 0));
const serverStatus = computed(() => String(matchData.value.status || '').toLowerCase());
const isServerLive = computed(() => serverStatus.value === 'in_progress');
const isCompleted = computed(() => Boolean(scoreData.value.match_completed) || serverStatus.value === 'completed');
const isCancelled = computed(() => isChallenge.value && serverStatus.value === 'cancelled');
const canShareChallenge = computed(() => isChallenge.value
  && !props.scoringToken
  && matchData.value.can_manage === true
  && !isCompleted.value
  && !isCancelled.value);
function syncSubscriptionSession() {
  if (isChallenge.value) return;
  const privateState = store.state.organizerPackages;
  const identity = authSessionIdentity.value;
  if (authStatus.value !== 'authenticated') {
    if (privateState.identity !== identity || privateState.subscriptions.length || privateState.subscriptionsLoaded
      || privateState.subscriptionsLoading || privateState.subscriptionsError) {
      store.commit('organizerPackages/RESET_PRIVATE', identity);
    }
    return;
  }
  if (privateState.identity !== identity) store.commit('organizerPackages/RESET_PRIVATE', identity);
  const currentPrivateState = store.state.organizerPackages;
  if (!currentPrivateState.subscriptionsLoaded && !currentPrivateState.subscriptionsLoading) {
    void store.dispatch('organizerPackages/loadPrivate', 'subscriptions');
  }
}
watch([authStatus, authSessionIdentity], syncSubscriptionSession, { immediate: true });
watch(currentOrganizerId, (organizerId, previousOrganizerId) => {
  if (isChallenge.value || organizerId == null || String(organizerId) === String(previousOrganizerId)
    || authStatus.value !== 'authenticated') return;
  void store.dispatch('organizerPackages/loadPrivate', 'subscriptions');
});
watch(canShareScoreboard, (allowed) => {
  if (!allowed && !isChallenge.value) showShareAccess.value = false;
}, { immediate: true });
function stopUnavailableChallenge() {
  challengeUnavailable.value = true;
  clearInterval(scorePollTimer);
  scoringRequestEpoch += 1;
  loading.value = false;
  match.value = null;
  scoring.value = null;
  competition.value = null;
  players.splice(0);
  scoreQueue.value.splice(0);
  scoreQueueBusy.value = false;
  finishSelection.value = null;
  showStarter.value = false;
  showShareAccess.value = false;
  challengeRealtimeSubscription?.setChallengeIds([]);
}
const challengeDeletion = useChallengeDeletion({
  challengeId: () => route.params.id,
  canDelete: computed(() => isChallenge.value && !props.scoringToken && canDeleteChallengeAccess(matchData.value, currentUser.value?.id)),
  onUnavailable: stopUnavailableChallenge,
});
const canDeleteChallenge = challengeDeletion.allowed;
const deleteDialogOpen = challengeDeletion.dialogOpen;
const deletingChallenge = challengeDeletion.deleting;
const deleteError = challengeDeletion.error;
const isLive = computed(() => isServerLive.value);
const awaitingNextUnit = computed(() => isServerLive.value && !currentUnitData.value && !scoreData.value.can_start_next_unit);
const canStartNextUnit = computed(() => Boolean(scoreData.value.can_start_next_unit)
  && isServerLive.value
  && !currentUnitData.value
  && !isCompleted.value
  && !scoreQueueBusy.value
  && scoreQueue.value.length === 0);
const statusLabel = computed(() => isCompleted.value ? tr('COMPLETED', 'مكتملة') : isCancelled.value ? tr('CANCELLED', 'ملغاة') : isServerLive.value ? tr('LIVE', 'مباشر') : tr('READY', 'جاهز'));
const currentBreakerId = computed(() => String(currentUnitData.value?.breaker_player_id || scoreData.value.current_breaker_player_id || ''));
const nextBreakerId = computed(() => String(scoreData.value.next_breaker_player_id || ''));
const shots = computed(() => Array.isArray(currentUnitData.value?.shots) ? currentUnitData.value.shots : []);
const redCountLimit = computed(() => Number(scoringProfile.value.red_count) || 15);
const redsPottedThisFrame = computed(() => shots.value
  .filter((shot) => String(shot?.shot_result || '').toLowerCase() === 'success')
  .flatMap((shot) => Array.isArray(shot?.ball_types) ? shot.ball_types : [])
  .filter((ball) => String(ball).toLowerCase() === 'red').length);
const redsRemaining = computed(() => Math.max(0, redCountLimit.value - redsPottedThisFrame.value));
const pottedPoolBalls = computed(() => new Set(shots.value
  .filter((shot) => String(shot?.shot_result || '').toLowerCase() === 'success')
  .flatMap((shot) => Array.isArray(shot?.ball_types) ? shot.ball_types : [])
  .map((ball) => String(ball).trim().toLowerCase())
  .filter(Boolean)));
const allPoolBallsPotted = computed(() => poolBalls.value.length > 0 && poolBalls.value.every((ball) => pottedPoolBalls.value.has(String(ball.id).trim().toLowerCase())));
const history = computed(() => Array.isArray(scoreData.value.history) ? scoreData.value.history : []);
const supportsFinish = computed(() => Boolean(currentUnitData.value)
  && !isChallenge.value
  && supportsRackFinishClassification(competition.value?.game_type, scoringProfile.value, currentUnitData.value));
const canSelectFinish = computed(() => supportsFinish.value
  && isServerLive.value
  && Boolean(currentUnitData.value)
  && !isCompleted.value
  && scoreData.value.can_complete_unit !== false
  && !busy.value);
const currentFrame = computed(() => {
  const value = isCompleted.value ? scoreData.value.completed_unit?.unit_number : currentUnitData.value?.unit_number;
  return value == null ? null : Number(value);
});
const unitId = computed(() => currentUnitData.value?.id || '');
const completionBusy = computed(() => scoreQueueBusy.value || scoreQueue.value.length > 0 || scoreQueuePaused.value);
const controlsDisabled = computed(() => challengeUnavailable.value || busy.value || completionBusy.value || !isServerLive.value || !currentUnitData.value || isCompleted.value || currentUnitData.value?.status !== 'in_progress');
const shotControlsDisabled = computed(() => controlsDisabled.value || scoreData.value.can_record_shot === false);
const completeControlsDisabled = computed(() => controlsDisabled.value || scoreData.value.can_complete_unit === false);
const finishControlsDisabled = computed(() => !canSelectFinish.value || completionBusy.value);
const showQuickCompletion = computed(() => scoringMode.value === 'quick'
  && supportsShotEntry.value
  && Boolean(currentUnitData.value)
  && !isCompleted.value);
const canQuickComplete = computed(() => showQuickCompletion.value
  && !completeControlsDisabled.value
  && !completionBusy.value);
const canRetryScoreQueue = computed(() => scoreQueuePaused.value && scoreQueueErrorRecoverable.value);
const canDiscardScoreQueue = computed(() => scoreQueuePaused.value && scoreQueue.value.length > 0 && !scoreQueueErrorRecoverable.value);
const framePointsChanged = computed(() => Number(framePointsDraft[0]) !== framePoints[0] || Number(framePointsDraft[1]) !== framePoints[1]);
const currentBreakerName = computed(() => players.find((player) => String(player.id) === String(currentBreakerId.value))?.name || '—');
const nextBreakerName = computed(() => players.find((player) => String(player.id) === String(nextBreakerId.value))?.name || '');
const canSetManualWinner = computed(() => Boolean(match.value)
  && !isChallenge.value
  && history.value.length === 0
  && !currentUnitData.value
  && !isCompleted.value
  && !busy.value
  && !completionBusy.value);

function supportedDiscipline(value, profile = null) {
  if (['rack_based', 'point_based', 'frame_based', 'timed_frame'].includes(profile?.mode)) return true;
  const normalized = String(value || '').toLowerCase();
  return /snooker|black\s*ball|blackball|8\s*[- ]?ball|eight[\s-]*ball|10\s*[- ]?ball|ten[\s-]*ball|9\s*[- ]?ball|nine\s*ball/.test(normalized);
}
function getPlayerName(player) {
  return player?.name || player?.full_name || tr('Player name unavailable', 'اسم اللاعب غير متاح');
}
function playerIndex(playerId) { return players.findIndex((player) => String(player.id) === String(playerId)); }
function supportedMatch(matchItem) {
  return supportedDiscipline(matchItem?.competition?.discipline || matchItem?.competition?.game_type || matchItem?.discipline, matchItem?.competition?.scoring_profile);
}
function returnToMatchContext() {
  if (isChallenge.value) {
    router.push({ name: 'challenge-details', params: { id: route.params.id } });
    return;
  }
  const requested = typeof route.query.returnTo === 'string' ? route.query.returnTo : '';
  const destination = requested.startsWith('/organizer/') && !requested.startsWith('//')
    ? router.resolve(requested)
    : null;
  if (destination?.matched.length && destination.name !== route.name) {
    router.push(requested);
    return;
  }
  const previousPath = window.history.state?.back;
  const previousDestination = typeof previousPath === 'string' && previousPath.startsWith('/organizer/') && !previousPath.startsWith('//')
    ? router.resolve(previousPath)
    : null;
  if (previousDestination?.matched.length && previousDestination.name !== route.name) {
    router.back();
    return;
  }
  router.push({ name: 'organizer-matches' });
}
function cancelStarter() { returnToMatchContext(); }
function back() { returnToMatchContext(); }
function setScoringState(payload) {
  if (isChallenge.value && challengeUnavailable.value) return;
  const source = isChallenge.value ? normalizeChallengeScoringState(payload) : payload?.scoring || payload?.data?.scoring || payload;
  const responseData = source?.data?.match ? source.data : source?.match ? source : source?.data || source;
  const matchDataValue = responseData?.match || {};
  if (responseData?.current_unit) nextUnitStartFailed.value = false;
  const competitionData = { ...(competition.value || {}), ...(responseData?.competition || matchDataValue.competition || {}) };
  if (!competitionData.scoring_profile && responseData?.scoring_profile) competitionData.scoring_profile = responseData.scoring_profile;
  const competitionId = competitionData.id ?? matchDataValue.competition_id ?? match.value?.competition_id;
  const matchId = matchDataValue.id ?? match.value?.id;
  const incomingRevision = matchDataValue.score_revision == null ? null : Number(matchDataValue.score_revision);
  const previousRevision = scoreRevision.value;
  const previousUnitId = currentUnitData.value?.id == null ? '' : String(currentUnitData.value.id);
  const incomingUnitId = responseData?.current_unit?.id == null ? '' : String(responseData.current_unit.id);
  if (Number.isSafeInteger(incomingRevision) && Number.isSafeInteger(previousRevision) && incomingRevision < previousRevision) return scoreData.value;
  const revisionAdvanced = Number.isSafeInteger(incomingRevision) && Number.isSafeInteger(previousRevision) && incomingRevision > previousRevision;
  const unitChanged = previousUnitId !== incomingUnitId;
  if (finishSelection.value && (unitChanged || revisionAdvanced || responseData?.current_unit?.status !== 'in_progress')) {
    finishSelection.value = null;
    frameWinnerId.value = '';
  }
  if (unitChanged || revisionAdvanced) frameWinnerId.value = '';
  const rawScore = { player_1: matchDataValue.player_1_score ?? null, player_2: matchDataValue.player_2_score ?? null };
  const reconciledScore = isChallenge.value
    ? liveScoreManager.reconcileRestChallengeScore(matchId, rawScore, Number.isSafeInteger(incomingRevision) ? incomingRevision : null)
    : liveScoreManager.reconcileRestScore(competitionId, matchId, rawScore, Number.isSafeInteger(incomingRevision) ? incomingRevision : null);
  const latestSocketScore = isChallenge.value
    ? liveScoreManager.getLatestChallengeScore(matchId)
    : liveScoreManager.getLatestScore(competitionId, matchId);
  const latestRevision = latestSocketScore?.scoreRevision;
  const useSocketScore = latestSocketScore && Number.isSafeInteger(incomingRevision) && latestRevision > incomingRevision;
  const finalScore = useSocketScore
    ? isChallenge.value
      ? { player_1: latestSocketScore.playerOneScore, player_2: latestSocketScore.playerTwoScore }
      : latestSocketScore.score
    : reconciledScore;
  const data = finalScore.player_1 == null || finalScore.player_2 == null
    ? responseData
    : {
      ...responseData,
      match: {
        ...matchDataValue,
        player_1_score: finalScore.player_1,
        player_2_score: finalScore.player_2,
        score_revision: useSocketScore ? latestRevision : incomingRevision,
      },
      ...(isChallenge.value ? { challenge: { ...(responseData?.challenge || {}), player_1_score: finalScore.player_1, player_2_score: finalScore.player_2, score_revision: useSocketScore ? latestRevision : incomingRevision } } : {}),
    };
  scoring.value = data;
  const resolvedMatchData = data?.match || {};
  const p1 = resolvedMatchData.player_1 || match.value?.player1 || {};
  const p2 = resolvedMatchData.player_2 || match.value?.player2 || {};
  const ids = [resolvedMatchData.player_1_id ?? p1.id, resolvedMatchData.player_2_id ?? p2.id];
  players.splice(0, players.length, ...[p1, p2].map((player, index) => ({
    ...player, id: String(ids[index] ?? ''), name: getPlayerName(player), image: player.image || '',
    countryFlag: player.country?.flag_emoji || player.countryFlag || '',
  })));
  competition.value = competitionData;
  const unit = data?.current_unit;
  const pointsDraftWasDirty = framePointsDraft.some((value, index) => Number(value) !== framePoints[index]);
  framePoints.splice(0, 2, Number(unit?.player_1_points || 0), Number(unit?.player_2_points || 0));
  if (unitChanged || !pointsDraftWasDirty) framePointsDraft.splice(0, 2, ...framePoints);
  if (!players.some((player) => player.id === activePlayerId.value)) activePlayerId.value = players[0]?.id || '';
}
async function refreshScoring(matchId = route.params.id, requestEpoch = scoringRequestEpoch) {
  if (isChallenge.value && challengeUnavailable.value) return scoreData.value;
  try {
    const result = await scoringAdapter.value.getState(matchId);
    if (requestEpoch !== scoringRequestEpoch || String(matchId) !== String(route.params.id) || (isChallenge.value && challengeUnavailable.value)) return scoreData.value;
    setScoringState(result);
    return scoreData.value;
  } catch (error) {
    if (isChallenge.value && Number(error?.status) === 404) challengeDeletion.markUnavailable();
    throw error;
  }
}

useLiveScoreSubscription(scoreCompetitionIds, {
  onScore: (event) => {
    if (String(event.competitionId) !== String(competition.value?.id)
      || String(event.matchId) !== String(match.value?.id)
      || !scoring.value?.match) return;
    if (Number.isSafeInteger(scoreRevision.value) && event.scoreRevision <= scoreRevision.value) return;
    const inFlight = scoreQueue.value[0];
    if (scoreQueueBusy.value && inFlight?.inFlight && event.scoreRevision > Number(inFlight.expected_score_revision)) {
      inFlight.suppressOptimism = true;
    }
    if (finishSelection.value) {
      finishSelection.value = null;
      frameWinnerId.value = '';
    }
    scoring.value = {
      ...scoring.value,
      match: {
        ...scoring.value.match,
        player_1_score: event.score.player_1,
        player_2_score: event.score.player_2,
        score_revision: event.scoreRevision,
      },
    };
    refreshScoring().catch(() => {});
  },
  onReconnect: () => !isChallenge.value ? refreshScoring().catch(() => {}) : undefined,
});
const scoreChallengeIds = computed(() => isChallenge.value && route.params.id && !challengeUnavailable.value ? [String(route.params.id)] : []);
challengeRealtimeSubscription = useChallengeScoreSubscription(scoreChallengeIds, {
  onScore: (event) => {
    if (challengeUnavailable.value || String(event.challengeId) !== String(route.params.id) || !scoring.value?.match) return;
    if (Number.isSafeInteger(scoreRevision.value) && event.scoreRevision <= scoreRevision.value) return;
    const inFlight = scoreQueue.value[0];
    if (scoreQueueBusy.value && inFlight?.inFlight) inFlight.suppressOptimism = true;
    if (finishSelection.value) { finishSelection.value = null; frameWinnerId.value = ''; }
    scoring.value = {
      ...scoring.value,
      challenge: { ...(scoring.value.challenge || {}), challenge_statuses: event.challengeStatuses, winner_id: event.winnerId, player_1_score: event.playerOneScore, player_2_score: event.playerTwoScore, score_revision: event.scoreRevision },
      match: { ...scoring.value.match, status: event.challengeStatuses, winner_id: event.winnerId, player_1_score: event.playerOneScore, player_2_score: event.playerTwoScore, score_revision: event.scoreRevision },
      status: event.challengeStatuses,
      match_completed: event.challengeStatuses === 'completed',
    };
    store.dispatch('challenges/applyLiveScore', { id: event.challengeId, event: { score_revision: event.scoreRevision, player_1_score: event.playerOneScore, player_2_score: event.playerTwoScore, challenge_statuses: event.challengeStatuses, winner_id: event.winnerId, updated_at: event.updatedAt } }).catch(() => {});
    refreshScoring().catch(() => {});
  },
  onDeleted: challengeDeletion.receiveDeletedEvent,
  onReconnect: () => isChallenge.value && !challengeUnavailable.value ? refreshScoring().catch(() => {}) : undefined,
});
function errorMessages(value) {
  if (typeof value === 'string') return value.trim() ? [value.trim()] : [];
  if (typeof value === 'number') return [String(value)];
  if (Array.isArray(value)) return value.flatMap(errorMessages);
  if (!value || typeof value !== 'object') return [];
  if (typeof value.msg === 'string') return errorMessages(value.msg);
  if (typeof value.message === 'string') return errorMessages(value.message);
  return Object.values(value).flatMap(errorMessages);
}
function showApiError(error, fallback) {
  if (isChallenge.value && Number(error?.status) === 404) {
    challengeDeletion.markUnavailable();
    return;
  }
  const details = [error?.payload?.errors, error?.payload?.message]
    .flatMap(errorMessages)
    .join(' ');
  const message = typeof error?.message === 'string' && error.message !== '[object Object]'
    ? error.message
    : '';
  notice.value = details || message || fallback;
}
async function loadMatch() {
  let shouldAutoStartNextUnit = false;
  const requestEpoch = ++scoringRequestEpoch;
  scoreQueue.value.splice(0);
  scoreQueuePaused.value = false;
  scoreQueueError.value = '';
  scoreQueueNeedsRefresh.value = false;
  finishSelection.value = null;
  manualWinnerId.value = '';
  nextUnitStartFailed.value = false;
  challengeUnavailable.value = false;
  loading.value = true; loadError.value = ''; notice.value = ''; match.value = null; scoring.value = null;
  showStarter.value = false; starterId.value = ''; frameWinnerId.value = '';
  try {
    const id = String(route.params.id || '');
    if (!id) throw new Error(tr('This match is unavailable.', 'هذه المباراة غير متاحة.'));
    if (isChallenge.value) {
      const data = await scoringAdapter.value.getState(id);
      if (requestEpoch !== scoringRequestEpoch || id !== String(route.params.id)) return;
      const challengeState = data?.match;
      if (!challengeState) throw new Error(tr('The Challenge scoring API returned an invalid response.', 'أعادت واجهة تسجيل التحدي استجابة غير صالحة.'));
      match.value = { ...challengeState, id: String(challengeState.id) };
      competition.value = { ...(data.competition || {}) };
      if (!supportedDiscipline(competition.value.discipline, data.scoring_profile)) throw new Error(tr('This Challenge has no supported scoring profile.', 'لا يوجد ملف تسجيل مدعوم لهذا التحدي.'));
      setScoringState(data);
      if (players.length !== 2 || players.some((player) => !player.id)) throw new Error(tr('Both players must be assigned before scoring.', 'يجب تعيين كلا اللاعبين قبل التسجيل.'));
      if (scoreData.value.can_start_match) { starterId.value = ''; showStarter.value = true; }
      else if (isServerLive.value) activePlayerId.value = players[0].id;
      shouldAutoStartNextUnit = canStartNextUnit.value;
    } else {
    const result = await scoringAdapter.value.getState(id);
    if (requestEpoch !== scoringRequestEpoch || id !== String(route.params.id)) return;
    const data = result?.data?.match ? result.data : result;
    const matchDataValue = data?.match;
    if (!matchDataValue) throw new Error(tr('The scoring API returned an invalid match.', 'أعادت واجهة التسجيل بيانات مباراة غير صالحة.'));
    const competitionId = String(matchDataValue.competition_id ?? route.query.competitionId ?? '');
    const [context, apiCompetition] = competitionId ? await Promise.all([
      store.dispatch('organizer/loadTournamentMatches', { id: competitionId }).catch(() => null),
      store.dispatch('organizer/loadTournamentDetails', { id: competitionId }).catch(() => null),
    ]) : [null, null];
    if (requestEpoch !== scoringRequestEpoch || id !== String(route.params.id)) return;
    const contextMatch = context?.matches?.find((item) => String(item.id) === id);
    match.value = { ...matchDataValue, id: String(matchDataValue.id), result_type: matchDataValue.result_type || contextMatch?.resultType, round: contextMatch?.round || '' };
    competition.value = { ...(apiCompetition || {}), ...(data.competition || {}), ...(context?.competition || {}) };
    const disciplineValue = data.competition?.discipline || data.competition?.game_type || apiCompetition?.discipline || apiCompetition?.game_type || '';
    const scoringProfileValue = data.competition?.scoring_profile || data.scoring_profile || apiCompetition?.scoring_profile || null;
    if (!supportedDiscipline(disciplineValue, scoringProfileValue)) throw new Error(tr('This match has no supported scoring profile.', 'لا يوجد ملف تسجيل مدعوم لهذه المباراة.'));
    competition.value.discipline = disciplineValue;
    setScoringState(data);
    if (players.length !== 2 || players.some((player) => !player.id)) throw new Error(tr('Both players must be assigned before scoring.', 'يجب تعيين كلا اللاعبين قبل التسجيل.'));
    if (scoreData.value.can_start_match) { starterId.value = ''; showStarter.value = true; }
    else if (isServerLive.value) activePlayerId.value = players[0].id;
    shouldAutoStartNextUnit = canStartNextUnit.value;
    }
  } catch (error) {
    if (requestEpoch !== scoringRequestEpoch) return;
    if (isChallenge.value && Number(error?.status) === 404) challengeDeletion.markUnavailable();
    else loadError.value = error?.message || tr('Unable to load this match.', 'تعذر تحميل هذه المباراة.');
  }
  finally { if (requestEpoch === scoringRequestEpoch) loading.value = false; }
  if (requestEpoch !== scoringRequestEpoch) return;
  if (shouldAutoStartNextUnit && canStartNextUnit.value) await startNextUnit({ automatic: true });
}
async function withBusy(action, fallback = tr('The scoring update could not be saved.', 'تعذر حفظ تحديث التسجيل.')) {
  if (busy.value) return;
  busy.value = true; notice.value = '';
  try { await action(); }
  catch (error) {
    if (isChallenge.value && Number(error?.status) === 409) await refreshScoring().catch(() => {});
    showApiError(error, fallback);
  }
  finally { busy.value = false; }
}
function responseError(error, fallback) {
  const details = [...new Set([error?.payload?.errors, error?.payload?.message].flatMap(errorMessages))].join(' ');
  const message = typeof error?.message === 'string' && error.message !== '[object Object]' ? error.message : '';
  return details || message || fallback;
}
function applyScoreAdjustmentResult(result) {
  if (isChallenge.value) {
    setScoringState(result);
    return;
  }
  const resultRevision = Number(result?.score_revision);
  if (!Number.isSafeInteger(resultRevision)) return;
  const score = result?.score || {};
  const reconciled = liveScoreManager.reconcileRestScore(competition.value?.id, match.value?.id, {
    player_1: score.player_1 ?? null,
    player_2: score.player_2 ?? null,
  }, resultRevision);
  const latest = liveScoreManager.getLatestScore(competition.value?.id, match.value?.id);
  const currentRevision = scoreRevision.value;
  if (Number.isSafeInteger(currentRevision) && resultRevision < currentRevision && !(latest && latest.scoreRevision > currentRevision)) return;
  const latestIsNewer = latest && latest.scoreRevision > resultRevision;
  const finalScore = latestIsNewer ? latest.score : reconciled;
  scoring.value = {
    ...scoreData.value,
    match: {
      ...matchData.value,
      status: result?.status || matchData.value.status,
      winner_id: result?.winner_id ?? matchData.value.winner_id,
      player_1_score: finalScore.player_1,
      player_2_score: finalScore.player_2,
      score_revision: latestIsNewer ? latest.scoreRevision : resultRevision,
    },
    match_completed: result?.status === 'completed' || scoreData.value.match_completed,
  };
  match.value = { ...match.value, ...scoring.value.match };
}
async function processScoreQueue() {
  if (scoreQueueBusy.value || scoreQueuePaused.value || !scoreQueue.value.length) return;
  const requestEpoch = scoringRequestEpoch;
  const matchId = String(route.params.id);
  scoreQueueBusy.value = true;
  scoreQueueError.value = '';
  try {
    const result = await flushScoreAdjustmentQueue(scoreQueue.value, {
      getRevision: () => scoreRevision.value,
      canContinue: () => requestEpoch === scoringRequestEpoch && canQueueScore.value,
      submit: (payload) => scoringAdapter.value.submitScoreAdjustment(matchId, payload),
      refresh: () => refreshScoring(matchId, requestEpoch),
      ...(isChallenge.value ? { autoRetryStale: false, preserveUncertainPayload: true } : {}),
      onCommitted: (resultValue) => {
        if (requestEpoch === scoringRequestEpoch) applyScoreAdjustmentResult(resultValue);
      },
      afterCommit: async () => {
        if (requestEpoch !== scoringRequestEpoch) return;
        scoreQueueNeedsRefresh.value = true;
        await refreshScoring(matchId, requestEpoch);
        scoreQueueNeedsRefresh.value = false;
      },
    });

    if (requestEpoch !== scoringRequestEpoch) return;
    if (result.error) {
      if (isChallenge.value && Number(result.error?.status) === 404) {
        challengeDeletion.markUnavailable();
        return;
      }
      const errorKind = result.errorKind || scoreAdjustmentErrorKind(result.error);
      for (const operation of scoreQueue.value) operation.suppressOptimism = true;
      scoreQueuePaused.value = true;
      scoreQueueErrorRecoverable.value = Boolean(result.refreshFailed) || ['uncertain', 'stale_revision'].includes(errorKind);
      scoreQueueNeedsRefresh.value = Boolean(result.refreshFailed) || errorKind === 'uncertain' || (isChallenge.value && errorKind === 'stale_revision');
      if (result.refreshFailed) {
        scoreQueueError.value = tr('The score was saved, but the latest rack state could not be refreshed.', 'تم حفظ النتيجة، لكن تعذر تحديث حالة الشوط الأخيرة.');
      } else if (errorKind === 'match_completed') {
        scoreQueueError.value = isChallenge.value
          ? tr('This Challenge is complete or cancelled. Scoring is now read only.', 'اكتمل التحدي أو أُلغي. أصبح التسجيل للقراءة فقط.')
          : tr('This match is complete. Minus cannot correct a completed match result.', 'اكتملت المباراة. لا يمكن استخدام زر الناقص لتصحيح نتيجة مباراة مكتملة.');
      } else if (errorKind === 'gone') {
        scoreQueueError.value = isChallenge.value ? tr('Scoring is no longer available for this Challenge.', 'لم يعد التسجيل متاحًا لهذا التحدي.') : tr('Scoring is no longer available for this match.', 'لم يعد التسجيل متاحًا لهذه المباراة.');
      } else if (errorKind === 'authorization') {
        scoreQueueError.value = isChallenge.value ? tr('Only the Challenge creator can update this score.', 'منشئ التحدي فقط يمكنه تحديث النتيجة.') : tr('You no longer have permission to update this match score.', 'لم تعد تملك صلاحية تحديث نتيجة هذه المباراة.');
      } else if (errorKind === 'uncertain') {
        scoreQueueError.value = tr('The score could not be confirmed. Refresh, then retry with the same action key.', 'تعذر تأكيد النتيجة. حدّث الحالة ثم أعد المحاولة بمفتاح العملية نفسه.');
      } else if (errorKind === 'stale_revision') {
        scoreQueueError.value = isChallenge.value
          ? tr('The Challenge changed elsewhere. Refresh the authoritative state, then retry this action.', 'تغير التحدي من مكان آخر. حدّث الحالة المعتمدة ثم أعد هذه العملية.')
          : tr('The score is changing elsewhere. Refresh the latest state, then retry this action.', 'تتغير النتيجة من مكان آخر. حدّث الحالة الأخيرة ثم أعد هذه العملية.');
      } else {
        scoreQueueError.value = responseError(result.error, tr('The score action was rejected. Review the latest state before continuing.', 'تم رفض تعديل النتيجة. راجع الحالة الأخيرة قبل المتابعة.'));
      }
      if (['match_completed', 'invalid'].includes(errorKind) || (isChallenge.value && Number(result.error?.status) === 409 && errorKind !== 'stale_revision')) {
        await refreshScoring(matchId, requestEpoch).catch(() => {});
      }
    } else if (result.blocked && scoreQueue.value.length) {
      for (const operation of scoreQueue.value) operation.suppressOptimism = true;
      scoreQueuePaused.value = true;
      scoreQueueErrorRecoverable.value = false;
      scoreQueueError.value = isCompleted.value
        ? tr('The match completed before the remaining score actions could be sent.', 'اكتملت المباراة قبل إرسال تعديلات النتيجة المتبقية.')
        : tr('The match state no longer accepts the remaining score actions.', 'لم تعد حالة المباراة تقبل تعديلات النتيجة المتبقية.');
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
  if (action === 'plus' && finishSelection.value) {
    const id = String(playerId);
    if (!showQuickCompletion.value || !canQuickComplete.value || finishSelection.value.playerId !== id) return;
    void completeUnit(id, finishSelection.value.type);
    return;
  }
  if (!canQueueScore.value) return;
  const operation = createScoreAdjustmentAction(playerId, action);
  if (!operation) return;
  scoreQueue.value.push(operation);
  scoreQueueError.value = '';
  if (!scoreQueueBusy.value) processScoreQueue();
}
async function retryScoreQueue() {
  if (!scoreQueuePaused.value || scoreQueueBusy.value) return;
  scoreQueuePaused.value = false;
  scoreQueueError.value = '';
  if (scoreQueueNeedsRefresh.value) {
    scoreQueueBusy.value = true;
    try {
      await refreshScoring();
      scoreQueueNeedsRefresh.value = false;
      const pending = scoreQueue.value[0];
      if (pending?.needsRefresh) {
        pending.needsRefresh = false;
        if (!pending.uncertain || !isChallenge.value) {
          pending.expected_score_revision = scoreRevision.value;
          if (isChallenge.value) pending.idempotency_key = createUuid();
        }
      }
    } catch (error) {
      scoreQueuePaused.value = true;
      scoreQueueErrorRecoverable.value = true;
      scoreQueueError.value = responseError(error, tr('Unable to refresh the latest scoring state.', 'تعذر تحديث حالة التسجيل الأخيرة.'));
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
}
function selectFinish(playerId, type) {
  const id = String(playerId);
  if (!canSelectFinish.value) return;
  if (type === 'break_and_run' && id !== currentBreakerId.value) {
    notice.value = tr('Break & Run requires the recorded breaker to win this rack.', 'يتطلب تصنيف ضربة البداية والإنهاء فوز لاعب ضربة البداية المسجل بالشوط.');
    return;
  }
  if (finishSelection.value?.playerId === id && finishSelection.value?.type === type) {
    finishSelection.value = null;
    return;
  }
  frameWinnerId.value = id;
  finishSelection.value = { playerId: id, type, unitId: String(unitId.value), revision: scoreRevision.value };
  notice.value = '';
}
function selectUnitWinner(playerId) {
  const id = String(playerId || '');
  if (finishSelection.value && finishSelection.value.playerId !== id) {
    finishSelection.value = null;
    notice.value = tr('The finish classification was cleared because the rack winner changed.', 'تم إلغاء تصنيف نهاية الشوط لتغيير الفائز.');
  }
  frameWinnerId.value = id;
}
async function recordManualMatchWinner() {
  if (!manualWinnerId.value || !canSetManualWinner.value) return;
  const winnerId = Number(manualWinnerId.value);
  await withBusy(async () => {
    const result = await scoringAdapter.value.setWinner(route.params.id, winnerId);
    const winner = result?.match?.winnerId ?? winnerId;
    scoring.value = {
      ...scoreData.value,
      match: { ...matchData.value, status: 'completed', winner_id: winner },
      match_completed: true,
    };
    match.value = { ...match.value, ...scoring.value.match };
    showStarter.value = false;
    notice.value = tr('Match winner recorded.', 'تم تسجيل الفائز بالمباراة.');
    await refreshScoring().catch(() => {});
  }, tr('The match winner could not be recorded.', 'تعذر تسجيل الفائز بالمباراة.'));
}
async function beginMatch() {
  if (!starterId.value || busy.value || completionBusy.value) return;
  await withBusy(async () => {
    const result = await scoringAdapter.value.startMatch(route.params.id, starterId.value);
    setScoringState(result); showStarter.value = false; activePlayerId.value = starterId.value;
    notice.value = tr('Match started.', 'بدأت المباراة.');
  }, tr('Unable to start this match.', 'تعذر بدء المباراة.'));
}
async function startNextUnit({ automatic = false } = {}) {
  if (!canStartNextUnit.value || startingNextUnit.value) return false;
  startingNextUnit.value = true;
  nextUnitStartFailed.value = false;
  let started = false;
  const start = async () => {
    setScoringState(await scoringAdapter.value.startUnit(route.params.id));
    started = true;
    nextUnitStartFailed.value = false;
    notice.value = automatic ? '' : tr(`${unitLabelTitle.value} started.`, `بدأ ${unitLabelTitle.value}.`);
  };

  if (automatic) {
    try { await start(); }
    catch (error) {
      await refreshScoring().catch(() => {});
      if (canStartNextUnit.value) {
        nextUnitStartFailed.value = true;
        showApiError(error, tr(`The ${unitLabel.value} completed, but the next ${unitLabel.value} could not start automatically.`, `اكتمل ${unitLabel.value}، لكن تعذر بدء ${unitLabel.value} التالي تلقائيًا.`));
      } else if (currentUnitData.value) {
        notice.value = '';
      }
    }
  } else {
    await withBusy(start, tr('Unable to start the next rack.', 'تعذر بدء الشوط التالي.'));
    if (!started) {
      await refreshScoring().catch(() => {});
      nextUnitStartFailed.value = canStartNextUnit.value;
    }
  }
  startingNextUnit.value = false;
  return started;
}
async function saveManualPoints() {
  if (!unitId.value || controlsDisabled.value || !manualPointValuesValid.value || shots.value.length) return;
  await withBusy(async () => {
    const result = await scoringAdapter.value.updateUnitScore(route.params.id, unitId.value, { player_1_points: Math.max(0, Number(framePointsDraft[0]) || 0), player_2_points: Math.max(0, Number(framePointsDraft[1]) || 0) });
    setScoringState(result); notice.value = tr('Unit points saved.', 'تم حفظ نقاط الوحدة.');
  }, tr('Unable to save unit points.', 'تعذر حفظ نقاط الوحدة.'));
}
async function completeUnit(playerId, requestedFinishType = null) {
  if (!playerId || !unitId.value || completeControlsDisabled.value || completionBusy.value) return;
  const selectedWinnerId = String(playerId);
  const finishType = requestedFinishType || (finishSelection.value?.playerId === selectedWinnerId ? finishSelection.value.type : null);
  if (finishSelection.value && finishSelection.value.playerId !== selectedWinnerId) {
    notice.value = tr('Choose the selected finish winner or clear the finish classification before completing the rack.', 'اختر الفائز المحدد للتصنيف أو ألغِ تصنيف النهاية قبل إنهاء الشوط.');
    return;
  }
  if (finishType && !supportsFinish.value) {
    notice.value = tr('This scoring profile does not support a rack finish classification.', 'لا يدعم ملف التسجيل هذا تصنيف نهاية الشوط.');
    return;
  }
  if (finishType === 'break_and_run' && selectedWinnerId !== currentBreakerId.value) {
    notice.value = tr('Break & Run requires the recorded breaker to win this rack.', 'يتطلب تصنيف ضربة البداية والإنهاء فوز لاعب ضربة البداية المسجل بالشوط.');
    return;
  }
  const shootOutTie = isShootOut.value && Number(framePointsDraft[0]) === Number(framePointsDraft[1]);
  const shouldSendWinReason = shootOutTie ? scoringProfile.value.tie_break : undefined;
  if (needsManualPointPanel.value && !canCompleteManualResult.value) {
    notice.value = tr('The selected winner must meet this discipline’s point target.', 'يجب أن يحقق الفائز المحدد هدف النقاط لهذا التخصص.');
    return;
  }
  await withBusy(async () => {
    if (acceptsManualPoints.value && framePointsChanged.value) {
      if (!manualPointValuesValid.value) throw new Error(tr('Enter whole, non-negative points for both players.', 'أدخل نقاطًا صحيحة غير سالبة لكلا اللاعبين.'));
      if (shots.value.length) throw new Error(tr('Manual points cannot be changed after detailed shots have been recorded.', 'لا يمكن تغيير النقاط يدوياً بعد تسجيل ضربات تفصيلية.'));
      const saved = await scoringAdapter.value.updateUnitScore(route.params.id, unitId.value, { player_1_points: Math.max(0, Number(framePointsDraft[0]) || 0), player_2_points: Math.max(0, Number(framePointsDraft[1]) || 0) });
      setScoringState(saved);
      if (finishType) {
        finishSelection.value = { playerId: selectedWinnerId, type: finishType, unitId: String(unitId.value), revision: scoreRevision.value };
        frameWinnerId.value = selectedWinnerId;
      }
    }
    const result = await scoringAdapter.value.completeUnit(route.params.id, unitId.value, selectedWinnerId, shouldSendWinReason, finishType);
    setScoringState(result);
    finishSelection.value = null;
    frameWinnerId.value = '';
    nextUnitStartFailed.value = false;
    notice.value = isCompleted.value ? tr('Match completed.', 'اكتملت المباراة.') : tr(`${unitLabelTitle.value} completed.`, `اكتمل ${unitLabelTitle.value}.`);
    await refreshScoring().catch(() => {});
    if (canStartNextUnit.value) await startNextUnit({ automatic: true });
  });
}
function setFramePoints(index, value) { framePointsDraft[index] = Math.max(0, Number(value) || 0); }
async function logPoolShot() {
  if (!activePlayerId.value || controlsDisabled.value || allPoolBallsPotted.value) return;
  const payload = { player_id: Number(activePlayerId.value), shot_type: shotForm.type, shot_result: shotForm.result, ball_types: shotForm.result === 'success' ? [...shotForm.balls] : [], idempotency_key: createUuid() };
  await submitShot(payload);
}
async function submitShot(payload) {
  if (!unitId.value || shotControlsDisabled.value) return;
  await withBusy(async () => {
    try {
      await scoringAdapter.value.recordShot(route.params.id, unitId.value, payload);
      await refreshScoring();
    }
    catch (error) {
      if (error instanceof TypeError || error?.name === 'AbortError') {
        await refreshScoring();
        // The same idempotency key makes this a safe reconciliation retry of the same logical shot.
        await scoringAdapter.value.recordShot(route.params.id, unitId.value, payload);
        await refreshScoring();
      } else { await refreshScoring().catch(() => {}); throw error; }
    }
    if (!isSnooker.value && !isFrameGame.value) shotForm.balls.splice(0);
    notice.value = tr('Shot recorded.', 'تم تسجيل الضربة.');
  }, tr('Shot could not be confirmed. Refresh the match before trying again.'));
}
async function scoreSnookerBall(ball) {
  if (!activePlayerId.value) return;
  const count = ball.name === 'Red' ? Math.min(redsRemaining.value, Math.max(1, Number(snookerRedCount.value) || 1)) : 1;
  if (ball.name === 'Red' && count < 1) return;
  await submitShot({ player_id: Number(activePlayerId.value), shot_type: snookerShotType.value, shot_result: 'success', ball_types: Array(count).fill(ball.name.toLowerCase()), idempotency_key: createUuid() });
}
async function recordSnookerFoul() {
  await submitShot({ player_id: Number(activePlayerId.value), shot_type: 'other', shot_result: 'foul', ball_types: [], foul_points: Math.min(7, Math.max(4, Number(foulPoints.value) || 4)), idempotency_key: createUuid() });
}
async function recordSnookerMiss() { await submitShot({ player_id: Number(activePlayerId.value), shot_type: 'pot_attempt', shot_result: 'miss', ball_types: [], idempotency_key: createUuid() }); }
async function recordSnookerSafety() { await submitShot({ player_id: Number(activePlayerId.value), shot_type: 'safety', shot_result: 'success', ball_types: [], idempotency_key: createUuid() }); }
async function undo() {
  if (!unitId.value || controlsDisabled.value || !shots.value.length) return;
  await withBusy(async () => { setScoringState(await scoringAdapter.value.undoShot(route.params.id, unitId.value)); notice.value = tr('Last shot undone.', 'تم التراجع عن آخر ضربة.'); });
}
function toggleBall(ballId) {
  if (pottedPoolBalls.value.has(String(ballId).trim().toLowerCase())) return;
  const index = shotForm.balls.indexOf(ballId);
  if (index < 0) shotForm.balls.push(ballId); else shotForm.balls.splice(index, 1);
}
function setScoringMode(mode) { scoringMode.value = mode; localStorage.setItem('cuearena-scoring-mode', mode); }
watch(() => route.params.id, loadMatch, { immediate: true });
watch(isServerLive, (live) => {
  clearInterval(scorePollTimer);
  if (live) {
    scorePollTimer = setInterval(() => {
      if (!busy.value && !scoreQueueBusy.value) refreshScoring().catch(() => {});
    }, 15000);
  }
});
onBeforeUnmount(() => { scoringRequestEpoch += 1; clearInterval(scorePollTimer); clearTimeout(subscriptionBoundaryTimer); });
</script>

<template>
  <main class="score-page score-page--organizer" :dir="isArabic ? 'rtl' : 'ltr'">
    <section v-if="loading" class="score-state" role="status">{{ isChallenge ? tr('Loading Challenge…', 'جارٍ تحميل التحدي…') : tr('Loading match…', 'جارٍ تحميل المباراة…') }}</section>
    <section v-else-if="isChallenge && challengeUnavailable" class="score-state score-state--error" role="status">
      <h1>{{ t('challenges.unavailableTitle') }}</h1>
      <p>{{ t('challenges.unavailableDescription') }}</p>
      <router-link class="score-back" to="/challenges">{{ t('challenges.title') }}</router-link>
    </section>
    <section v-else-if="loadError" class="score-state score-state--error" role="alert">
      <button type="button" class="score-back" @click="back"><span aria-hidden="true">←</span> {{ isChallenge ? tr('Back to Challenge', 'العودة إلى التحدي') : tr('Back to matches', 'العودة إلى المباريات') }}</button>
      <h1>{{ isChallenge ? tr('Challenge scoring unavailable', 'تسجيل التحدي غير متاح') : tr('Match unavailable', 'المباراة غير متاحة') }}</h1>
      <p>{{ loadError }}</p>
    </section>
    <template v-else-if="match">
      <header class="org-score-header">
        <button type="button" class="score-back" @click="back">
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m14.5 5-7 7 7 7M8 12h13" /></svg>
          {{ isChallenge ? tr('Back to Challenge', 'العودة إلى التحدي') : tr('Back to matches', 'العودة إلى المباريات') }}
        </button>
        <a class="org-score-brand" href="/" aria-label="CueBoard">Cue<span>Board</span><small>{{ isChallenge ? tr('Challenge Scoring', 'تسجيل التحدي') : tr('Match Scoring', 'تسجيل النتائج') }}</small></a>
        <div class="org-score-header__details">
          <h1>{{ title }}</h1>
          <p>
            <span class="score-live" :class="{ 'is-ready': !isLive, 'is-preview': isCompleted }"><i></i>{{ statusLabel }}</span>
            <span>{{ isChallenge ? challengeConditionLabel : roundTypeLabel(match.round || match.round_type || match.roundKey) }}</span>
            <span>{{ disciplineLabel }}</span>
            <span v-if="!isChallenge">{{ match.table_number || match.table ? tr(`Table ${match.table_number || match.table}`, `الطاولة ${match.table_number || match.table}`) : tr('Table not assigned', 'لم تُحدد الطاولة') }}</span>
          </p>
        </div>
        <div v-if="canDeleteChallenge || canShareChallenge || canShareScoreboard || fullscreenAvailable" class="org-score-header__actions">
          <button v-if="canDeleteChallenge" type="button" class="score-delete" :disabled="deletingChallenge" @click="challengeDeletion.open">
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5" /></svg>
            {{ t('challenges.deleteChallenge') }}
          </button>
          <button v-if="canShareChallenge" type="button" class="score-share" @click="showShareAccess = true">
            <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.7 10.6 6.6-4.2M8.7 13.4l6.6 4.2" /></svg>
            {{ tr('Share Scoring', 'مشاركة التسجيل') }}
          </button>
          <button v-if="canShareScoreboard" type="button" class="score-share" :disabled="!isServerLive || isCompleted" @click="showShareAccess = true">
            <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.7 10.6 6.6-4.2M8.7 13.4l6.6 4.2" /></svg>
            {{ tr('Share Scoring', 'مشاركة التسجيل') }}
          </button>
          <button v-if="fullscreenAvailable" type="button" class="score-fullscreen" :aria-pressed="fullscreenActive" :aria-label="fullscreenActive ? tr('Exit fullscreen', 'إنهاء ملء الشاشة') : tr('Enter fullscreen', 'ملء الشاشة')" :title="fullscreenActive ? tr('Exit fullscreen', 'إنهاء ملء الشاشة') : tr('Enter fullscreen', 'ملء الشاشة')" @click="toggleFullscreen">
            <svg aria-hidden="true" viewBox="0 0 24 24"><path v-if="fullscreenActive" d="M4 8h4V4m8 0v4h4m0 8h-4v4m-8 0v-4H4" /><path v-else d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4" /></svg>
          </button>
        </div>
      </header>

      <OrganizerScoringBoard
        :players="players"
        :challenge-context="isChallenge"
        :scores="scores"
        :confirmed-scores="confirmedScores"
        :current-unit="currentFrame"
        :unit-label="unitLabelTitle"
        :discipline="disciplineLabel"
        :winning-target="raceTarget || null"
        :maximum-units="snookerBestOf || null"
        :current-breaker-id="currentBreakerId"
        :current-breaker-name="currentBreakerName"
        :next-breaker-name="nextBreakerName"
        :status-label="statusLabel"
        :is-live="isLive"
        :completed="isCompleted"
        :winner-id="recordedWinnerId"
        :score-metric-label="scoreMetricLabel"
        :can-adjust="canQueueScore"
        :can-adjust-plus="canAdjustPlus"
        :quick-completes-on-plus="!isChallenge && showQuickCompletion && Boolean(finishSelection)"
        :can-quick-complete="canQuickComplete"
        :saving="scoreQueueBusy"
        :pending-count="scoreQueue.length"
        :queue-error="scoreQueueError"
        :can-retry-queue="canRetryScoreQueue"
        :can-discard-queue="canDiscardScoreQueue"
        :supports-finish-classification="supportsFinish"
        :finish-selection="finishSelection"
        :finish-disabled="finishControlsDisabled"
        :show-finish-intent="scoringMode !== 'detailed'"
        @score-adjust="queueScoreAdjustment"
        @select-finish="selectFinish"
        @retry-queue="retryScoreQueue"
        @discard-queue="discardScoreQueue"
      />

      <section v-if="canSetManualWinner" class="org-score-manual-winner">
        <fieldset class="org-score-winner-select">
          <legend>{{ tr('Manual match winner', 'الفائز بالمباراة يدويًا') }}</legend>
          <label v-for="player in players" :key="player.id" :class="{ 'is-selected': manualWinnerId === player.id }">
            <input v-model="manualWinnerId" type="radio" name="manual-match-winner" :value="player.id">
            <span>{{ player.name }}</span>
          </label>
        </fieldset>
        <button type="button" class="org-score-completion__submit" :disabled="!manualWinnerId || busy" @click="recordManualMatchWinner">
          {{ busy ? tr('Saving…', 'جارٍ الحفظ…') : tr('Record match winner', 'تسجيل الفائز بالمباراة') }}
        </button>
      </section>

      <p v-if="isWinnerOnlyResult" class="org-score-note" role="status">{{ tr('Winner recorded; no rack or frame score was recorded.', 'تم تسجيل الفائز؛ لم يتم تسجيل نتيجة الأشواط أو الإطارات.') }}</p>
      <p v-if="scoringTimingNote" class="org-score-note" role="note">{{ scoringTimingNote }}</p>
      <p v-if="isSnooker && !isShootOut" class="org-score-note" role="note">{{ tr(`This profile uses ${scoringProfile.red_count || 15} reds. Shot entry is manual and does not enforce the complete rules or miss decisions.`, `يستخدم هذا الملف ${scoringProfile.red_count || 15} كرة حمراء. تسجيل الضربات يدوي ولا يفرض جميع القواعد أو قرارات الإعادة بعد الإخفاق.`) }}</p>
      <p v-if="isPointBased" class="org-score-note" role="note">{{ tr('This match records total points manually; shot sequence and foul points are not tracked.', 'تُسجل نقاط المباراة يدويًا؛ ولا يتم تتبع تسلسل الضربات أو نقاط الأخطاء.') }}</p>
      <p v-else-if="scoringProfile.result_entry === 'manual_unit_points' && !scoringProfile.rack_variant" class="org-score-note" role="note">{{ tr('Rack points are entered manually. Assigned scoring pockets and owed balls are not tracked.', 'تُدخل نقاط الشوط يدويًا. لا يتم تتبع الجيوب المخصصة للاعبين أو الكرات المستحقة.') }}</p>
      <p v-else-if="scoringProfile.result_entry === 'manual_unit_points' && scoringProfile.rack_variant" class="org-score-note" role="note">{{ tr('Rack points are entered manually. Called bank shots are not validated; the selected rack variant and target are saved.', 'تُدخل نقاط الشوط يدويًا. لا يتم التحقق من ضربات البنك المعلنة؛ ويتم حفظ نوع ترتيب الكرات والهدف المحددين.') }}</p>
      <p v-if="notice" class="org-score-notice" role="status">{{ notice }}</p>

      <section v-if="startingNextUnit || (canStartNextUnit && nextUnitStartFailed)" class="org-score-next-unit" role="status">
        <div>
          <strong>{{ nextBreakerName ? tr(`${nextBreakerName} breaks next`, `اللاعب التالي: ${nextBreakerName}`) : tr(`Next ${unitLabelTitle}`, `${unitLabelTitle} التالي`) }}</strong>
          <span>{{ startingNextUnit ? tr(`Starting the next ${unitLabel} automatically…`, `جارٍ بدء ${unitLabel} التالي تلقائيًا…`) : tr('The automatic start failed. Retry when the table is ready.', 'تعذر البدء تلقائيًا. أعد المحاولة عندما تصبح الطاولة جاهزة.') }}</span>
        </div>
        <button v-if="canStartNextUnit && nextUnitStartFailed" type="button" :disabled="busy || scoreQueueBusy" @click="startNextUnit()">
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m8 5 11 7-11 7z" /></svg>
          {{ tr('Retry', 'إعادة المحاولة') }}
        </button>
      </section>
      <section v-else-if="awaitingNextUnit" class="org-score-next-unit" role="status">
        <div><strong>{{ tr('Unit complete', 'اكتملت الوحدة') }}</strong><span>{{ tr('Waiting for the backend scoring state.', 'في انتظار حالة التسجيل من الخادم.') }}</span></div>
        <button type="button" :disabled="busy || scoreQueueBusy" @click="refreshScoring">{{ tr('Refresh', 'تحديث') }}</button>
      </section>

      <nav v-if="supportsShotEntry && !isWinnerOnlyResult" class="org-score-mode" role="tablist" :aria-label="tr('Scoring mode', 'طريقة التسجيل')">
        <button type="button" role="tab" :aria-selected="scoringMode === 'quick'" :class="{ 'is-active': scoringMode === 'quick' }" @click="setScoringMode('quick')">{{ tr('Score Board', 'لوحة النتيجة') }}</button>
        <button type="button" role="tab" :aria-selected="scoringMode === 'detailed'" :class="{ 'is-active': scoringMode === 'detailed' }" @click="setScoringMode('detailed')">{{ tr('Advanced Scoring', 'التسجيل المتقدم') }}</button>
      </nav>

      <section v-if="showManualResult && needsManualPointPanel" class="score-detail org-score-detail org-score-detail--manual" :aria-label="tr('Manual point result', 'نتيجة النقاط اليدوية')">
        <div class="score-detail__heading"><h2>{{ tr(isPointBased ? 'Match points' : isShootOut ? 'Frame points and tie-break' : 'Unit points', isPointBased ? 'نقاط المباراة' : isShootOut ? 'نقاط الإطار وكسر التعادل' : 'نقاط الوحدة') }}</h2></div>
        <div class="score-detail__grid">
          <label v-for="(player, index) in players" :key="player.id"><span>{{ player.name }} · {{ tr('points', 'نقطة') }}</span><input type="number" min="0" step="1" inputmode="numeric" :value="framePointsDraft[index]" :disabled="controlsDisabled || shots.length > 0" @input="setFramePoints(index,$event.target.value === '' ? '' : Number($event.target.value))"></label>
          <p v-if="isPointBased" class="org-score-note" role="note">{{ tr(`Match target: ${raceTarget} points. The match is completed after the target is reached.`, `هدف المباراة: ${raceTarget} نقطة. تُنهى المباراة عند بلوغ الهدف.`) }}</p>
          <p v-else-if="scoringProfile.result_entry === 'manual_unit_points'" class="org-score-note" role="note">{{ tr(`Rack target: ${manualPointUnitTarget} points. The rack score and winner must agree.`, `هدف الشوط: ${manualPointUnitTarget} نقطة. يجب أن تتطابق نتيجة الشوط مع الفائز.`) }}</p>
          <p v-if="isShootOut && Number(framePointsDraft[0]) === Number(framePointsDraft[1])" class="org-score-note" role="note">{{ tr('The frame is tied. Run the blue-ball shoot-out, then select the player who won it.', 'الإطار متعادل. نفّذ كسر التعادل بالكرة الزرقاء ثم اختر اللاعب الفائز به.') }}</p>
          <fieldset class="score-frame-winner">
            <legend>{{ isShootOut && Number(framePointsDraft[0]) === Number(framePointsDraft[1]) ? tr('Blue-ball shoot-out winner', 'الفائز بكسر التعادل بالكرة الزرقاء') : tr(`${unitLabelTitle} winner`, `الفائز بـ${unitLabelTitle}`) }}</legend>
            <label v-for="player in players" :key="player.id" :class="{ 'is-selected': frameWinnerId === player.id }"><input type="radio" name="manual-result-winner" :checked="frameWinnerId === player.id" :disabled="completeControlsDisabled" @change="selectUnitWinner(player.id)"><span>{{ player.name }}</span></label>
          </fieldset>
          <div class="score-detail__footer">
            <button class="score-tool" type="button" :disabled="controlsDisabled || !framePointsChanged || !manualPointValuesValid || shots.length > 0" @click="saveManualPoints">{{ busy ? tr('Saving…', 'جارٍ الحفظ…') : tr('Save points', 'حفظ النقاط') }}</button>
            <button v-if="!finishSelection" class="score-action score-action--compact" type="button" :disabled="completeControlsDisabled || !canCompleteManualResult" @click="completeUnit(frameWinnerId)">{{ isPointBased ? tr('Complete match', 'إنهاء المباراة') : tr(`Complete ${unitLabel}`, `إنهاء ${unitLabel}`) }}</button>
          </div>
        </div>
      </section>

      <template v-if="supportsShotEntry && !isSnooker && scoringMode === 'detailed' && !isWinnerOnlyResult">
        <section class="score-detail score-detail--pool org-score-detail" :aria-label="tr('Detailed shot entry', 'تسجيل الضربة بالتفصيل')">
          <div class="score-detail__heading">
            <div class="score-detail__title">
              <span>{{ tr('DETAILED SCORING', 'التسجيل التفصيلي') }}</span>
              <h2>{{ tr('Record a shot', 'تسجيل ضربة') }}</h2>
              <p>{{ tr('Track each attempt and mark the balls potted.', 'سجّل كل محاولة وحدد الكرات المُدخلة.') }}</p>
            </div>
            <span class="score-detail__count"><b>{{ shots.length }}</b>{{ tr('shots this rack', 'ضربات في هذا الشوط') }}</span>
          </div>
          <div class="score-detail__grid">
            <label><span>{{ tr('Player', 'اللاعب') }}</span><select v-model="activePlayerId" :disabled="shotControlsDisabled"><option value="">{{ tr('Select a player', 'اختر لاعباً') }}</option><option v-for="player in players" :key="player.id" :value="player.id">{{ player.name }}</option></select></label>
            <label><span>{{ tr('Shot', 'نوع الضربة') }}</span><select v-model="shotForm.type" :disabled="shotControlsDisabled"><option value="break">{{ tr('Break', 'ضربة البداية') }}</option><option value="pot_attempt">{{ tr('Pot attempt', 'محاولة إدخال كرة') }}</option><option value="safety">{{ tr('Safety', 'دفاع') }}</option><option value="escape">{{ tr('Escape', 'خروج من سنوكر') }}</option><option value="other">{{ tr('Other', 'أخرى') }}</option></select></label>
            <label><span>{{ tr('Result', 'النتيجة') }}</span><select v-model="shotForm.result" :disabled="shotControlsDisabled"><option value="success">{{ tr('Success', 'ناجحة') }}</option><option value="miss">{{ tr('Miss', 'إخفاق') }}</option><option value="foul">{{ tr('Foul', 'خطأ') }}</option></select></label>
            <fieldset v-if="poolBalls.length" class="score-ball-select">
              <legend>{{ tr('Balls potted', 'الكرات المُدخلة') }}</legend>
              <label v-for="ball in poolBalls" :key="ball.id" :class="{ 'is-selected': shotForm.balls.includes(ball.id), 'is-unavailable': pottedPoolBalls.has(ball.id) }" :aria-label="tr(`Ball ${ball.id}`, `الكرة ${ball.id}`)">
                <input type="checkbox" :checked="shotForm.balls.includes(ball.id)" :disabled="shotControlsDisabled || shotForm.result !== 'success' || pottedPoolBalls.has(ball.id)" @change="toggleBall(ball.id)">
                <span class="cue-ball" :class="[`is-${ball.color}`, { 'is-striped': ball.striped }]"><i>{{ ball.id }}</i></span>
              </label>
            </fieldset>
            <p v-else class="org-score-ball-unavailable">{{ tr('Ball selection is not available for this profile.', 'اختيار الكرات غير متاح لملف التسجيل هذا.') }}</p>
            <button class="score-detail__submit" type="button" :disabled="shotControlsDisabled || !activePlayerId || allPoolBallsPotted" @click="logPoolShot">
              <svg aria-hidden="true" viewBox="0 0 20 20"><path d="M10 4v12M4 10h12" /></svg>
              {{ busy ? tr('Saving…', 'جارٍ الحفظ…') : tr('Add shot', 'إضافة ضربة') }}
            </button>
          </div>
          <p v-if="allPoolBallsPotted" class="score-pool-complete-note" role="status">{{ tr('All balls are potted. Complete the rack to continue.', 'تم إدخال جميع الكرات. أنهِ الشوط للمتابعة.') }}</p>
          <div class="score-detail__footer score-detail__footer--pool">
            <button class="score-tool score-tool--undo" type="button" :disabled="shotControlsDisabled || !shots.length" :aria-label="tr('Undo last shot', 'تراجع عن آخر ضربة')" @click="undo">
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></svg>
              {{ tr('Undo last shot', 'تراجع عن آخر ضربة') }}
            </button>
            <div class="score-detail__rack-completion">
              <div class="score-detail__rack-completion-copy">
                <span>{{ tr('RACK COMPLETION', 'إنهاء الشوط') }}</span>
                <strong>{{ finishSelection ? (finishSelection.type === 'break_and_run' ? tr('Break & Run', 'ضربة بداية وإنهاء') : tr('Runout', 'إنهاء الطاولة')) : tr('Select the rack winner', 'اختر الفائز بالشوط') }}</strong>
                <small>{{ finishSelection ? `${players.find((player) => String(player.id) === finishSelection.playerId)?.name} · ${tr('classification will be saved with the rack', 'سيُحفظ التصنيف مع الشوط')}` : tr('Choose the winner to enable completion.', 'اختر الفائز لتفعيل الإنهاء.') }}</small>
              </div>
              <fieldset class="score-frame-winner">
                <legend>{{ tr(`${unitLabelTitle} winner`, `الفائز بـ${unitLabelTitle}`) }}</legend>
                <label v-for="player in players" :key="player.id" :class="{ 'is-selected': frameWinnerId === player.id }"><input type="radio" name="pool-unit-winner" :checked="frameWinnerId === player.id" :disabled="completeControlsDisabled" @change="selectUnitWinner(player.id)"><span>{{ player.name }}</span></label>
              </fieldset>
              <button class="score-action score-action--compact" type="button" :disabled="completeControlsDisabled || !frameWinnerId" @click="completeUnit(frameWinnerId, finishSelection?.playerId === frameWinnerId ? finishSelection.type : null)">
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m5 12 5 5L20 7" /></svg>
                {{ busy ? tr('Saving…', 'جارٍ الحفظ…') : tr(`Complete ${unitLabel}`, `إنهاء ${unitLabel}`) }}
              </button>
            </div>
          </div>
        </section>
      </template>

      <template v-if="supportsShotEntry && isSnooker && scoringMode === 'detailed' && !isWinnerOnlyResult">
        <section class="score-detail score-detail--snooker org-score-detail" :aria-label="tr('Detailed snooker scoring', 'التسجيل التفصيلي للسنوكر')">
          <div class="score-detail__heading">
            <h2>{{ tr('Record a visit', 'تسجيل الجولة') }}</h2>
            <div class="score-detail__selectors">
              <label><span>{{ tr('At the table', 'على الطاولة') }}</span><select v-model="activePlayerId" :disabled="shotControlsDisabled"><option value="">{{ tr('Select a player', 'اختر لاعباً') }}</option><option v-for="player in players" :key="player.id" :value="player.id">{{ player.name }}</option></select></label>
              <label><span>{{ tr('Shot type', 'نوع الضربة') }}</span><select v-model="snookerShotType" :disabled="shotControlsDisabled"><option value="break">{{ tr('Break', 'ضربة البداية') }}</option><option value="pot_attempt">{{ tr('Pot attempt', 'محاولة إدخال كرة') }}</option><option value="other">{{ tr('Other', 'أخرى') }}</option></select></label>
            </div>
          </div>
          <div class="score-ball-controls" :aria-label="tr('Snooker ball points', 'نقاط كرات السنوكر')">
            <button v-for="ball in snookerBalls" :key="ball.name" class="score-ball" type="button" :disabled="shotControlsDisabled || !activePlayerId" @click="scoreSnookerBall(ball)"><i :class="`is-${ball.color}`"></i><span>{{ tr(ball.name, ball.ar) }}<small>{{ ball.value }}</small></span></button>
          </div>
          <div class="score-detail__snooker-tools">
            <label v-if="snookerShotType === 'pot_attempt'" class="score-foul-select"><span>{{ tr('Reds potted in this shot', 'الكرات الحمراء في الضربة') }}</span><input v-model.number="snookerRedCount" type="number" min="1" :max="Math.max(1, redsRemaining)" :disabled="controlsDisabled || !redsRemaining"></label>
            <label class="score-foul-select"><span>{{ tr('Foul points to opponent (4–7)', 'نقاط الخطأ للخصم (٤–٧)') }}</span><input v-model.number="foulPoints" type="number" min="4" max="7" step="1" :disabled="controlsDisabled"></label>
            <button class="score-tool score-tool--danger" type="button" :disabled="controlsDisabled || !activePlayerId" @click="recordSnookerFoul">{{ tr('Foul', 'خطأ') }}</button>
            <button class="score-tool" type="button" :disabled="controlsDisabled || !activePlayerId" @click="recordSnookerMiss">{{ tr('Miss', 'إخفاق') }}</button>
            <button class="score-tool" type="button" :disabled="controlsDisabled || !activePlayerId" @click="recordSnookerSafety">{{ tr('Safety', 'دفاع') }}</button>
            <button class="score-tool" type="button" :disabled="controlsDisabled || !shots.length" @click="undo">{{ tr('Undo last shot', 'تراجع عن آخر ضربة') }}</button>
          </div>
          <div class="score-detail__frame-footer">
            <span>{{ tr(`${shots.length} shots this frame`, `${shots.length} ضربات في هذا الإطار`) }}</span>
            <fieldset class="score-frame-winner">
              <legend>{{ tr('Frame winner', 'الفائز بالإطار') }}</legend>
              <label v-for="player in players" :key="player.id" :class="{ 'is-selected': frameWinnerId === player.id }"><input type="radio" name="detailed-frame-winner" :checked="frameWinnerId === player.id" :disabled="completeControlsDisabled" @change="selectUnitWinner(player.id)"><span>{{ player.name }}</span></label>
            </fieldset>
            <button class="score-action score-action--compact" type="button" :disabled="completeControlsDisabled || !frameWinnerId" @click="completeUnit(frameWinnerId)">{{ tr('Complete frame', 'إنهاء الإطار') }}</button>
          </div>
        </section>
      </template>

      <section v-if="isCompleted || isCancelled" class="score-match-finish org-score-match-finish">
        <span>{{ isCancelled ? tr('Challenge cancelled', 'تم إلغاء التحدي') : isChallenge ? tr('Challenge complete', 'اكتمل التحدي') : tr('Match complete', 'اكتملت المباراة') }}</span>
        <strong>{{ players.find((player) => String(player.id) === String(matchData.winner_id))?.name || (isCancelled ? tr('Scoring history is read only', 'سجل النتائج للقراءة فقط') : tr('Final result recorded', 'تم تسجيل النتيجة النهائية')) }}</strong>
      </section>

      <div v-if="showStarter" class="score-modal-layer" role="presentation">
        <section class="score-starter" role="dialog" aria-modal="true" :aria-labelledby="'score-starter-title'">
          <h2 id="score-starter-title">{{ isChallenge ? tr('Who breaks first?', 'من يبدأ ضربة البداية؟') : tr('Who starts?', 'من يبدأ؟') }}</h2>
          <span class="score-starter__accent"></span>
          <div class="score-starter__players">
            <button v-for="player in players" :key="player.id" type="button" class="score-starter-player" :class="{ 'is-selected': starterId === player.id }" :aria-pressed="starterId === player.id" @click="starterId = player.id">
              <span class="score-starter-player__portrait"><img v-if="player.image" :src="player.image" :alt="player.name"><b v-else>{{ player.name.slice(0, 1) }}</b></span>
              <strong>{{ player.name }}</strong>
              <small>{{ player.countryFlag || player.country?.iso2 || '' }}</small>
              <i v-if="starterId === player.id" class="score-starter-player__check" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m5 12 5 5L20 7" /></svg></i>
            </button>
          </div>
          <div class="score-starter__actions">
            <button type="button" class="score-cancel" @click="cancelStarter">{{ tr('Cancel', 'إلغاء') }}</button>
            <button type="button" class="score-start" :disabled="!starterId || busy" @click="beginMatch">{{ busy ? tr('Starting…', 'جارٍ البدء…') : isChallenge ? tr('Start Challenge scoring', 'بدء تسجيل التحدي') : tr('Start match', 'بدء المباراة') }} <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12h15m-6-6 6 6-6 6" /></svg></button>
          </div>
          <p v-if="notice" class="score-starter__api-note" role="alert">{{ notice }}</p>
        </section>
      </div>
      <ChallengeScoringShareModal v-if="showShareAccess && canShareChallenge" :challenge-id="route.params.id" :completed="isCompleted || isCancelled" @close="showShareAccess = false" />
      <MatchScoringShareModal v-if="showShareAccess && canShareScoreboard" :match-id="route.params.id" :completed="isCompleted" @close="showShareAccess = false" />
      <ChallengeDeleteDialog :open="deleteDialogOpen" :loading="deletingChallenge" :error="deleteError" @close="challengeDeletion.close" @confirm="challengeDeletion.confirm" />
    </template>
  </main>
</template>
<style scoped>
:global(body:has(.score-page--organizer)) { padding-bottom: 0; }
.score-page.score-page--organizer { --bg-base: var(--color-bg-0); --surface-1: var(--color-bg-2); --surface-2: var(--color-bg-3); --text-primary: var(--color-text-primary); --text-secondary: var(--color-text-secondary); --text-muted: var(--color-text-muted); --border-subtle: var(--color-border-subtle); --border-strong: var(--color-border-strong); width: 100%; min-height: 100vh; display: flex; flex-direction: column; gap: 16px; padding: clamp(14px, 2.2vw, 30px); color: var(--text-primary); background: var(--bg-base); }
.score-page--organizer::before { background: radial-gradient(ellipse at 50% 35%, transparent 28%, color-mix(in srgb, var(--bg-base) 68%, transparent) 100%), radial-gradient(ellipse at 12% 8%, color-mix(in srgb, var(--surface-2) 34%, transparent), transparent 48%), linear-gradient(145deg, var(--bg-base), var(--surface-1) 52%, var(--bg-base)); box-shadow: inset 0 1px 0 color-mix(in srgb, var(--border-subtle) 24%, transparent); }
.score-page--organizer > :not(.score-starter-layer):not(.share-modal-layer) { width: min(100%, 1440px); max-width: 1440px; margin-inline: auto; }
.org-score-header { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr); grid-template-areas: 'back brand share' 'details details details'; align-items: center; gap: 14px 20px; margin-bottom: 2px; }
.org-score-header__actions { grid-area: share; display: flex; align-items: center; justify-self: end; gap: 8px; }
.score-delete { display: inline-flex; min-height: 42px; align-items: center; justify-content: center; gap: 7px; border: 1px solid color-mix(in srgb, var(--danger, #b83a4b) 34%, var(--border-subtle)); border-radius: 9px; padding: 0 11px; color: var(--danger, #b83a4b); background: color-mix(in srgb, var(--danger, #b83a4b) 5%, var(--surface-1)); font: inherit; font-size: 10px; font-weight: 750; cursor: pointer; }
.score-delete:hover:not(:disabled) { background: color-mix(in srgb, var(--danger, #b83a4b) 10%, var(--surface-1)); }
.score-delete:disabled { opacity: .55; cursor: not-allowed; }
.score-delete svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.score-back { grid-area: back; display: inline-flex; min-height: 44px; align-items: center; justify-self: start; gap: 9px; border: 1px solid transparent; border-radius: 9px; padding: 0 8px; color: var(--text-secondary); background: transparent; font: inherit; font-size: 13px; font-weight: 650; cursor: pointer; }
.score-back:hover { border-color: var(--border-subtle); color: var(--text-primary); background: var(--surface-1); }
.score-back svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-linecap: round; stroke-linejoin: round; stroke-width: 1.8; }
.org-score-brand { grid-area: brand; display: flex; flex-wrap: wrap; align-items: baseline; justify-content: center; color: var(--text-primary); font: 750 clamp(28px, 3.4vw, 48px)/.95 Georgia, 'Times New Roman', serif; letter-spacing: -.055em; text-decoration: none; white-space: nowrap; }
.org-score-brand > span { color: var(--accent-primary); }
.org-score-brand small { flex-basis: 100%; margin-top: 7px; color: var(--text-secondary); font: 700 9px/1 Inter, ui-sans-serif, system-ui, sans-serif; letter-spacing: .24em; text-align: center; }
.score-share { display: inline-flex; min-height: 44px; align-items: center; gap: 8px; border: 1px solid var(--accent-border); border-radius: 9px; padding: 0 13px; color: var(--accent-text); background: var(--surface-1); font: 700 12px/1 Inter, ui-sans-serif, system-ui, sans-serif; white-space: nowrap; cursor: pointer; }
.score-share:hover:not(:disabled) { background: var(--surface-2); }
.score-share svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.score-share:disabled { cursor: not-allowed; opacity: .5; }
.score-fullscreen { display: grid; width: 44px; min-height: 44px; place-items: center; border: 1px solid var(--border-strong); border-radius: 9px; color: var(--text-primary); background: var(--surface-1); cursor: pointer; }
.score-fullscreen:hover { border-color: var(--accent-border); background: var(--surface-2); }
.score-fullscreen svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.org-score-header__details { grid-area: details; display: grid; justify-items: center; gap: 8px; border-bottom: 1px solid var(--border-subtle); padding: 1px 0 14px; text-align: center; }
.org-score-header__details h1 { max-width: 100%; margin: 0; overflow-wrap: anywhere; color: var(--text-primary); font-size: clamp(16px, 1.5vw, 20px); font-weight: 730; letter-spacing: -.02em; }
.org-score-header__details p { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 8px 13px; margin: 0; color: var(--text-secondary); font-size: 11px; }
.org-score-header__details p > span:not(.score-live) + span { border-inline-start: 1px solid var(--border-subtle); padding-inline-start: 12px; }
.score-live { display: inline-flex; min-height: 26px; align-items: center; gap: 7px; border-radius: 999px; padding: 0 10px; color: var(--live); background: var(--live-soft, var(--surface-2)); font-size: 10px; font-weight: 800; letter-spacing: .04em; }
.score-live i { width: 7px; height: 7px; border-radius: 50%; background: currentColor; }
.score-live.is-ready { color: var(--success); background: var(--success-soft, var(--surface-2)); }
.score-live.is-preview { color: var(--text-secondary); background: var(--surface-2); }
.org-score-note { max-width: 1020px; margin: 0 auto; color: var(--text-secondary); font-size: 11px; line-height: 1.55; text-align: center; }
.org-score-notice { border: 1px solid var(--border-subtle); border-radius: 9px; padding: 10px 13px; color: var(--text-primary); background: var(--surface-1); font-size: 12px; }
.org-score-next-unit { display: flex; align-items: center; justify-content: space-between; gap: 14px; border: 1px solid var(--border-subtle); border-radius: 12px; padding: 13px 16px; background: var(--surface-1); }
.org-score-next-unit > div { display: grid; gap: 3px; }
.org-score-next-unit strong { color: var(--text-primary); font-size: 13px; }
.org-score-next-unit span { color: var(--text-secondary); font-size: 11px; }
.org-score-next-unit button { display: inline-flex; min-height: 42px; flex: none; align-items: center; justify-content: center; gap: 8px; border: 1px solid var(--accent-border); border-radius: 9px; padding: 0 14px; color: var(--on-accent); background: var(--accent-primary); font: inherit; font-size: 12px; font-weight: 750; cursor: pointer; }
.org-score-next-unit button:disabled { cursor: not-allowed; opacity: .5; }
.org-score-next-unit button svg { width: 16px; height: 16px; fill: currentColor; }
.org-score-winner-select legend { color: var(--text-muted); font-size: 10px; font-weight: 750; letter-spacing: .04em; }
.org-score-manual-winner { display: flex; align-items: end; justify-content: space-between; flex-wrap: wrap; gap: 12px; border: 1px solid var(--border-subtle); border-radius: 12px; padding: 12px 15px; background: var(--surface-1); }
.org-score-winner-select { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; margin: 0; border: 0; padding: 0; }
.org-score-winner-select legend { width: 100%; margin-bottom: 4px; }
.org-score-winner-select label { display: inline-flex; min-height: 34px; align-items: center; gap: 7px; border: 1px solid var(--border-subtle); border-radius: 999px; padding: 0 10px; color: var(--text-primary); background: var(--surface-2); font-size: 11px; cursor: pointer; }
.org-score-winner-select label.is-selected { border-color: var(--accent-border); background: var(--accent-subtle); }
.org-score-winner-select input { accent-color: var(--accent-primary); }
.org-score-mode { display: flex; width: max-content; max-width: 100%; align-items: center; justify-content: center; gap: 4px; align-self: center; border: 1px solid var(--border-subtle); border-radius: 11px; padding: 4px; background: var(--surface-1); }
.org-score-mode button { min-width: 162px; min-height: 39px; border: 1px solid transparent; border-radius: 8px; padding: 0 14px; color: var(--text-secondary); background: transparent; font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; }
.org-score-mode button.is-active { border-color: var(--accent-border); color: var(--text-primary); background: var(--surface-2); }
.org-score-detail { margin-top: 0; border-color: var(--border-subtle); border-radius: 13px; padding: clamp(16px, 2vw, 24px); color: var(--text-primary); background: var(--surface-1); box-shadow: var(--shadow-sm); }
.org-score-detail.score-detail--pool .score-detail__heading { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 19px; border-bottom: 1px solid var(--border-subtle); padding-bottom: 15px; }
.org-score-detail .score-detail__title { display: grid; gap: 4px; }
.org-score-detail.score-detail--pool .score-detail__heading h2 { margin: 0; color: var(--text-primary); font: 700 22px/1.2 Georgia, 'Times New Roman', serif; }
.org-score-detail .score-detail__title > span { color: var(--accent-text); font-size: 9px; font-weight: 800; letter-spacing: .14em; }
.org-score-detail .score-detail__title p { margin: 2px 0 0; color: var(--text-secondary); font-size: 11px; line-height: 1.4; }
.org-score-detail .score-detail__count { display: inline-flex; min-height: 38px; flex: none; align-items: center; gap: 8px; border: 1px solid var(--border-subtle); border-radius: 999px; padding: 0 13px; color: var(--text-secondary); background: var(--surface-2); font-size: 11px; white-space: nowrap; }
.org-score-detail .score-detail__count b { color: var(--accent-text); font: 750 17px/1 ui-sans-serif, system-ui, sans-serif; }
.org-score-detail.score-detail--pool .score-detail__grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); align-items: end; gap: 13px 12px; }
.org-score-detail.score-detail--pool .score-detail__grid > label { display: grid; grid-column: span 2; gap: 7px; min-width: 0; color: var(--text-secondary); font-size: 11px; font-weight: 650; letter-spacing: .01em; }
.org-score-detail.score-detail--pool .score-detail__grid > label select,
.org-score-detail.score-detail--pool .score-detail__grid > label input { width: 100%; min-width: 0; min-height: 45px; border: 1px solid var(--border-strong); border-radius: 8px; padding-inline: 11px; color: var(--text-primary); background: var(--surface-input); font: inherit; font-size: 12px; }
.org-score-detail.score-detail--pool .score-detail__grid > label select:focus-visible,
.org-score-detail.score-detail--pool .score-detail__grid > label input:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
.org-score-detail.score-detail--pool .score-detail__submit { display: inline-flex; grid-column: span 2; min-height: 46px; align-items: center; justify-content: center; gap: 9px; align-self: end; border: 1px solid var(--accent-border); border-radius: 9px; padding: 0 16px; color: var(--on-accent); background: var(--accent-primary); font: inherit; font-size: 12px; font-weight: 750; cursor: pointer; transition: filter .15s ease, transform .15s ease; }
.org-score-detail .score-detail__submit:hover:not(:disabled) { filter: brightness(1.08); transform: translateY(-1px); }
.org-score-detail .score-detail__submit svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; }
.org-score-detail.score-detail--pool .score-detail__submit:disabled { cursor: not-allowed; opacity: .5; }
.score-ball-select { grid-column: span 4; display: flex; min-width: 0; min-height: 66px; align-items: center; flex-wrap: wrap; gap: 6px; margin: 0; border: 1px solid var(--border-subtle); border-radius: 10px; padding: 8px 12px 10px; background: var(--surface-2); }
.score-ball-select legend { padding: 0 5px; color: var(--text-secondary); font-size: 9px; font-weight: 750; letter-spacing: .08em; text-transform: uppercase; }
.score-ball-select label { position: relative; display: grid; width: 42px; min-width: 42px; min-height: 42px; place-items: center; border: 1px solid transparent; border-radius: 50%; padding: 2px; cursor: pointer; transition: border-color .15s ease, background-color .15s ease; }
.score-ball-select label.is-selected { border-color: var(--accent-primary); background: var(--accent-subtle); }
.score-ball-select label.is-unavailable { cursor: not-allowed; opacity: .34; }
.score-ball-select label input { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); }
.score-ball-select label input:focus-visible + .cue-ball { outline: 3px solid var(--focus-ring); outline-offset: 3px; }
.cue-ball { --ball-color: #d6b000; position: relative; display: grid; width: 34px; aspect-ratio: 1; place-items: center; overflow: hidden; border: 1px solid #0005; border-radius: 50%; background: radial-gradient(circle at 31% 25%, #fff9 0 7%, transparent 19%), radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--ball-color) 60%, white), var(--ball-color) 48%, color-mix(in srgb, var(--ball-color) 58%, black)); box-shadow: inset -4px -6px 8px #0006, 0 2px 4px #0003; }
.cue-ball.is-striped { background: radial-gradient(circle at 31% 25%, #fff9 0 7%, transparent 19%), linear-gradient(to bottom, transparent 0 30%, #f6f2ec 30% 70%, transparent 70%), radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--ball-color) 60%, white), var(--ball-color) 48%, color-mix(in srgb, var(--ball-color) 58%, black)); }
.cue-ball i { z-index: 1; display: grid; width: 48%; aspect-ratio: 1; place-items: center; border-radius: 50%; color: #211c1e; background: #f6f2ec; font: 800 9px/1 ui-sans-serif, system-ui, sans-serif; font-style: normal; }
.cue-ball.is-yellow { --ball-color: #e2b600; }.cue-ball.is-blue { --ball-color: #174baf; }.cue-ball.is-red { --ball-color: #c91c27; }.cue-ball.is-purple { --ball-color: #672585; }.cue-ball.is-orange { --ball-color: #ed7400; }.cue-ball.is-green { --ball-color: #087246; }.cue-ball.is-maroon { --ball-color: #781f28; }.cue-ball.is-black { --ball-color: #17191b; }.cue-ball.is-white { --ball-color: #e7e1d8; }
.org-score-ball-unavailable { grid-column: span 4; margin: 0; color: var(--text-muted); font-size: 11px; }
.org-score-detail .score-detail__footer--pool { display: grid; grid-template-areas: 'undo completion'; grid-template-columns: auto minmax(0,1fr); align-items: stretch; gap: 14px; margin-top: 17px; padding-top: 14px; border-top: 1px solid var(--border-subtle); }
.org-score-detail .score-tool--undo,
.org-score-detail .score-tool { min-height: 42px; border: 1px solid var(--border-strong); border-radius: 8px; padding: 0 12px; color: var(--text-secondary); background: var(--surface-2); font: inherit; font-size: 11px; font-weight: 700; cursor: pointer; }
.org-score-detail .score-tool--undo { grid-area: undo; display: inline-flex; align-items: center; align-self: center; justify-content: center; gap: 8px; white-space: nowrap; }
.org-score-detail .score-tool--undo svg { width: 15px; height: 15px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.org-score-detail .score-tool:disabled { cursor: not-allowed; opacity: .5; }
.org-score-detail .score-detail__rack-completion { grid-area: completion; display: grid; min-width: 0; grid-template-columns: minmax(0,1fr) minmax(260px,440px) auto; align-items: center; gap: 14px; border: 1px solid var(--border-subtle); border-inline-start: 2px solid var(--accent-border); border-radius: 10px; padding: 10px 12px; background: var(--surface-2); box-shadow: inset 0 1px 0 color-mix(in srgb, var(--text-primary) 3%, transparent); }
.org-score-detail .score-detail__rack-completion-copy { display: grid; min-width: 0; gap: 3px; }
.org-score-detail .score-detail__rack-completion-copy > span { color: var(--accent-text); font-size: 9px; font-weight: 800; letter-spacing: .1em; }
.org-score-detail .score-detail__rack-completion-copy strong { overflow: hidden; color: var(--text-primary); font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }
.org-score-detail .score-detail__rack-completion-copy small { color: var(--text-secondary); font-size: 10px; line-height: 1.4; }
.org-score-detail.score-detail--pool .score-detail__rack-completion .score-frame-winner { display: grid; min-width: 0; grid-template-columns: repeat(2,minmax(0,1fr)); align-items: center; gap: 5px; margin: 0; border: 0; padding: 0; background: transparent; }
.org-score-detail.score-detail--pool .score-detail__rack-completion .score-frame-winner legend { grid-column: 1 / -1; width: 100%; margin: 0 0 2px; padding: 0; color: var(--text-muted); font-size: 9px; font-weight: 750; }
.org-score-detail.score-detail--pool .score-detail__rack-completion .score-frame-winner label { display: inline-flex; min-width: 0; min-height: 35px; align-items: center; gap: 7px; border: 1px solid var(--border-subtle); border-radius: 7px; padding: 0 9px; color: var(--text-primary); background: var(--surface-1); font-size: 10px; cursor: pointer; transition: border-color .15s ease, background-color .15s ease; }
.org-score-detail.score-detail--pool .score-detail__rack-completion .score-frame-winner label.is-selected { border-color: var(--accent-border); background: var(--accent-subtle); }
.org-score-detail.score-detail--pool .score-detail__rack-completion .score-frame-winner label span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.org-score-detail.score-detail--pool .score-detail__rack-completion .score-frame-winner input { flex: none; accent-color: var(--accent-primary); }
.org-score-detail .score-action--compact { display: inline-flex; min-height: 44px; align-items: center; justify-content: center; gap: 8px; border: 1px solid var(--accent-border); border-radius: 8px; padding-inline: 13px; color: var(--on-accent); background: var(--accent-primary); font: inherit; font-size: 11px; font-weight: 750; cursor: pointer; }
.org-score-detail .score-action--compact svg { width: 16px; height: 16px; flex: none; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.org-score-detail .score-detail__rack-completion .score-action--compact { min-width: 132px; white-space: nowrap; transition: filter .15s ease, transform .15s ease; }
.org-score-detail .score-detail__rack-completion .score-action--compact:hover:not(:disabled) { filter: brightness(1.08); transform: translateY(-1px); }
.org-score-detail .score-action:disabled { cursor: not-allowed; opacity: .5; }
.org-score-detail .score-detail__footer:not(.score-detail__footer--pool) { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 9px; margin-top: 12px; }
.org-score-detail .score-detail__footer .score-tool { min-height: 42px; }
.org-score-detail .score-detail__selectors { display: flex; flex-wrap: wrap; gap: 10px; }
.org-score-detail .score-detail__selectors label { display: grid; gap: 5px; color: var(--text-secondary); font-size: 10px; font-weight: 700; }
.org-score-detail .score-detail__selectors select { min-height: 40px; border: 1px solid var(--border-strong); border-radius: 8px; padding-inline: 10px; color: var(--text-primary); background: var(--surface-input); font: inherit; }
.org-score-detail .score-ball-controls { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 8px; margin-bottom: 12px; }
.org-score-detail .score-ball { min-height: 70px; border: 1px solid var(--border-subtle); border-radius: 9px; padding: 8px; color: var(--text-primary); background: var(--surface-2); font: inherit; font-size: 11px; cursor: pointer; }
.org-score-detail .score-ball > i { width: 34px; }
.org-score-detail .score-ball > span { display: flex; align-items: center; gap: 7px; }
.org-score-detail .score-detail__snooker-tools { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin: 10px 0; }
.org-score-detail .score-foul-select { display: flex; min-height: 42px; align-items: center; gap: 8px; border: 1px solid var(--border-subtle); border-radius: 8px; padding: 5px 9px; color: var(--text-secondary); background: var(--surface-2); font-size: 10px; }
.org-score-detail .score-foul-select input { width: 65px; min-height: 30px; }
.org-score-detail .score-detail__frame-footer { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; margin-top: 12px; border-top: 1px solid var(--border-subtle); padding-top: 12px; }
.org-score-match-finish { border-color: var(--accent-border); color: var(--text-primary); background: var(--surface-1); }
.score-state { display: grid; min-height: 75vh; align-content: center; justify-items: center; gap: 12px; text-align: center; }
.score-state h1 { margin: 12px 0 0; color: var(--text-primary); font: 700 28px Georgia, 'Times New Roman', serif; }
.score-state p { color: var(--text-secondary); }
.score-modal-layer { position: fixed; z-index: 40; inset: 0; display: grid; place-items: center; padding: 18px; background: color-mix(in srgb, var(--bg-base) 74%, transparent); backdrop-filter: blur(5px); }
.score-starter { width: min(680px, 100%); border: 1px solid var(--border-subtle); border-radius: 16px; padding: clamp(22px, 4vw, 38px); color: var(--text-primary); background: var(--surface-1); box-shadow: var(--shadow-lg); }
.score-starter h2 { margin: 0; color: var(--text-primary); text-align: center; font: 700 clamp(24px, 4vw, 34px)/1.1 Georgia, 'Times New Roman', serif; }
.score-starter__accent { display: block; width: 38px; height: 2px; margin: 16px auto 22px; background: var(--accent-primary); }
.score-starter__players { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.score-starter-player { position: relative; display: grid; min-width: 0; justify-items: center; gap: 9px; min-height: 210px; border: 1px solid var(--border-subtle); border-radius: 12px; padding: 16px; color: var(--text-primary); background: var(--surface-2); font: inherit; cursor: pointer; }
.score-starter-player.is-selected { border-color: var(--accent-primary); background: var(--accent-subtle); }
.score-starter-player__portrait { display: grid; width: 88px; aspect-ratio: 1; place-items: center; overflow: hidden; border: 2px solid var(--border-strong); border-radius: 50%; background: var(--surface-1); font-size: 30px; font-weight: 750; }
.score-starter-player__portrait img { display: block; width: 100%; height: 100%; min-width: 0; min-height: 0; border-radius: inherit; object-fit: cover; object-position: center 60%; transform: scale(1.08) translateY(-4%); }
.score-starter-player > strong { max-width: 100%; overflow-wrap: anywhere; text-align: center; font-size: 15px; }
.score-starter-player > small { color: var(--text-secondary); }
.score-starter-player__check { position: absolute; inset-block-start: 10px; inset-inline-end: 10px; display: grid; width: 24px; aspect-ratio: 1; place-items: center; border-radius: 50%; color: var(--on-accent); background: var(--accent-primary); }
.score-starter-player__check svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.score-starter__actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 18px; }
.score-cancel,
.score-start { display: inline-flex; min-height: 48px; align-items: center; justify-content: center; gap: 8px; border: 1px solid var(--border-strong); border-radius: 9px; color: var(--text-primary); background: var(--surface-2); font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; }
.score-start { border-color: var(--accent-border); color: var(--on-accent); background: var(--accent-primary); }
.score-start:disabled { cursor: not-allowed; opacity: .5; }
.score-start svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.score-starter__api-note { margin: 12px 0 0; color: var(--danger); font-size: 11px; text-align: center; }
.score-page--organizer button:focus-visible,
.score-page--organizer select:focus-visible,
.score-page--organizer input:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
@media (max-width: 760px) {
  .score-page--organizer { gap: 12px; padding: 14px 12px; }
  .org-score-header { grid-template-columns: minmax(0,1fr) auto; grid-template-areas: 'back share' 'brand brand' 'details details'; gap: 10px; }
  .org-score-brand { font-size: 31px; }
  .org-score-header__details { padding-bottom: 11px; }
  .org-score-header__details p { gap: 7px; font-size: 10px; }
  .score-share { min-height: 40px; padding: 0 10px; font-size: 10px; }
  .score-fullscreen { width: 40px; min-height: 40px; }
  .org-score-next-unit { align-items: stretch; flex-direction: column; padding: 12px; }
  .org-score-next-unit button { width: 100%; }
  .org-score-mode { width: 100%; }
  .org-score-mode button { min-width: 0; flex: 1; padding-inline: 8px; font-size: 11px; }
  .org-score-detail { padding: 13px; }
  .org-score-detail.score-detail--pool .score-detail__heading { align-items: flex-start; }
  .org-score-detail.score-detail--pool .score-detail__heading h2 { font-size: 19px; }
  .org-score-detail .score-detail__title p { max-width: 30ch; font-size: 10px; }
  .org-score-detail .score-detail__count { min-height: 34px; gap: 6px; padding-inline: 10px; font-size: 10px; }
  .org-score-detail .score-detail__count b { font-size: 15px; }
  .org-score-detail.score-detail--pool .score-detail__grid { grid-template-columns: repeat(2, minmax(0,1fr)); gap: 10px 8px; }
  .org-score-detail.score-detail--pool .score-detail__grid > label { grid-column: span 1; }
  .org-score-detail.score-detail--pool .score-detail__grid > label:nth-of-type(3) { grid-column: 1 / -1; }
  .score-ball-select,
  .org-score-ball-unavailable,
  .org-score-detail.score-detail--pool .score-detail__grid .score-detail__submit { grid-column: 1 / -1; }
  .score-ball-select { display: grid; grid-template-columns: repeat(5, minmax(36px,1fr)); justify-content: stretch; gap: 4px; padding-inline: 8px; }
  .score-ball-select legend { grid-column: 1 / -1; }
  .score-ball-select label { width: 38px; min-width: 38px; justify-self: center; }
  .org-score-detail.score-detail--pool .score-detail__submit { min-height: 45px; }
  .org-score-detail .score-detail__footer--pool { grid-template-areas: 'completion' 'undo'; grid-template-columns: minmax(0,1fr); gap: 10px; }
  .org-score-detail .score-detail__rack-completion { grid-template-columns: minmax(0,1fr); gap: 10px; padding: 12px; }
  .org-score-detail.score-detail--pool .score-detail__rack-completion .score-frame-winner { gap: 6px; }
  .org-score-detail .score-detail__rack-completion .score-action--compact { width: 100%; }
  .org-score-detail .score-tool--undo { justify-self: end; width: auto; }
  .org-score-detail .score-detail__frame-footer { align-items: stretch; flex-direction: column; }
  .org-score-detail .score-detail__frame-footer > * { width: 100%; }
  .org-score-detail .score-ball-controls { grid-template-columns: repeat(4, minmax(0,1fr)); }
  .org-score-detail .score-ball { min-height: 62px; flex-direction: column; }
  .org-score-detail .score-ball > span { display: grid; justify-items: center; gap: 2px; }
}
@media (prefers-reduced-motion: reduce) { .score-page--organizer * { scroll-behavior: auto; } }
</style>
