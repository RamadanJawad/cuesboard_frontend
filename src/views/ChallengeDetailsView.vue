<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useStore } from 'vuex';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import CueArenaFooter from '../components/layout/CueArenaFooter.vue';
import CueArenaMobileNav from '../components/layout/CueArenaMobileNav.vue';
import EmptyState from '../components/common/EmptyState.vue';
import ChallengeDeleteDialog from '../components/challenges/ChallengeDeleteDialog.vue';
import { useChallengeDeletion } from '../composables/useChallengeDeletion.js';
import { useChallengeScoreSubscription } from '../composables/useLiveScoreSubscription.js';
import { liveScoreManager } from '../services/realtime/liveScoreManager.js';
import { createUuid } from '../utils/organizerScoreActions.js';
import { canDeleteChallenge as canDeleteChallengeAccess, challengeManageLocation, isChallengeManager } from '../utils/challengeAccess.js';
import '../assets/styles/challenges.css';

const route = useRoute();
const router = useRouter();
const store = useStore();
const { t, locale } = useI18n();
const requestId = ref('');
const loading = computed(() => store.getters['challenges/detailLoading'](route.params.id));
const loadError = computed(() => store.getters['challenges/detailError'](route.params.id));
const detail = computed(() => store.getters['challenges/detail'](route.params.id));
const challenge = computed(() => detail.value?.challenge || null);
const units = computed(() => detail.value?.units || []);
const currentUnit = computed(() => detail.value?.current_unit || units.value.find((unit) => unit.status === 'in_progress') || null);
const score = computed(() => {
  const scoreState = detail.value?.score || {};
  const challengeRevision = Number(challenge.value?.score_revision ?? 0);
  if (Number(scoreState.score_revision ?? -1) < challengeRevision) {
    return { player_1: challenge.value?.player_1_score, player_2: challenge.value?.player_2_score };
  }
  return scoreState.score || null;
});
const status = computed(() => challenge.value?.challenge_statuses || '');
const scoreRevision = computed(() => Math.max(Number(detail.value?.score?.score_revision ?? 0), Number(challenge.value?.score_revision ?? 0)));
const canManage = computed(() => isChallengeManager(challenge.value));
const canDeleteAccess = computed(() => canDeleteChallengeAccess(challenge.value, store.getters['auth/currentUser']?.id));
const isTerminal = computed(() => ['completed', 'cancelled'].includes(status.value));
const playerOne = computed(() => challenge.value?.player_1 || {});
const playerTwo = computed(() => challenge.value?.player_2 || {});
const winnerName = computed(() => challenge.value?.winner?.full_name
  || [playerOne.value, playerTwo.value].find((player) => String(player.id) === String(challenge.value?.winner_id))?.full_name
  || '');
let pollTimer = null;
const deletion = useChallengeDeletion({
  challengeId: () => route.params.id,
  canDelete: canDeleteAccess,
  onUnavailable: () => clearInterval(pollTimer),
});
const canDelete = deletion.allowed;
const deleteDialogOpen = deletion.dialogOpen;
const deleting = deletion.deleting;
const deleteError = deletion.error;
const challengeUnavailable = computed(() => deletion.unavailable.value
  || store.getters['challenges/detailUnavailable'](route.params.id));
const subscriptionIds = computed(() => challenge.value && !challengeUnavailable.value ? [route.params.id] : []);
const notice = ref('');
const cancelError = ref('');
const cancelAttempt = ref(null);
const cancelling = ref(false);

watch(challengeUnavailable, (unavailable) => {
  if (unavailable) liveScoreManager.markChallengeDeleted(route.params.id);
}, { immediate: true });

async function refresh() {
  if (!route.params.id) return;
  await store.dispatch('challenges/fetchDetails', String(route.params.id));
}

useChallengeScoreSubscription(subscriptionIds, {
  onScore: async (event) => {
    store.dispatch('challenges/applyLiveScore', { id: route.params.id, event });
    await refresh().catch(() => {});
  },
  onDeleted: deletion.receiveDeletedEvent,
  onReconnect: () => refresh().catch(() => {}),
});

watch(() => route.params.id, async (id) => {
  notice.value = route.query.created === '1' ? t('challenges.createSuccess') : '';
  try { await store.dispatch('challenges/fetchDetails', String(id)); }
  catch { /* The page presents the stored error and retry action. */ }
}, { immediate: true });

watch([() => route.params.id, status, challengeUnavailable], ([id, currentStatus, unavailable]) => {
  clearInterval(pollTimer);
  if (id && currentStatus === 'in_progress' && !unavailable) pollTimer = setInterval(() => refresh().catch(() => {}), 20000);
}, { immediate: true });

onBeforeUnmount(() => clearInterval(pollTimer));

function playerInitials(player) {
  return String(player?.full_name || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => Array.from(part)[0]).join('').toLocaleUpperCase(locale.value) || '—';
}

function winConditionText(item = challenge.value) {
  if (item?.win_condition_type === 'best_of') return t('challenges.bestOf', { count: item.best_of ?? '—' });
  if (item?.win_condition_type === 'race_to') return t('challenges.raceTo', { count: item.race_to ?? '—' });
  return '—';
}

function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function rowScore(unit, key) { return unit?.[key] == null ? '—' : Number(unit[key]); }
function unitTypeLabel(value) {
  const labels = { rack: 'matchDetails.rack', frame: 'matchDetails.frame', game: 'common.labels.gameType' };
  const key = labels[String(value || '').toLowerCase()];
  return key ? t(key) : '—';
}
function unitLabel(unit) { return unitTypeLabel(unit?.unit_type); }
function readableEnum(value) {
  return String(value || '').trim().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').replace(/\b[a-z]/g, (letter) => letter.toLocaleUpperCase(locale.value)) || '—';
}
function unitStatusLabel(unit) {
  if (unit?.voided_at) return t('common.status.unavailable');
  const labels = {
    ready: 'matchDetails.status.ready',
    in_progress: 'matchDetails.status.in_progress',
    completed: 'matchDetails.status.completed',
    cancelled: 'challenges.cancelled',
  };
  const value = String(unit?.status || '').toLowerCase();
  const key = labels[value];
  return key ? t(key) : readableEnum(value);
}
function challengeStatusLabel(value) {
  const labels = {
    ready: 'matchDetails.status.ready',
    in_progress: 'challenges.inProgress',
    completed: 'challenges.completed',
    cancelled: 'challenges.cancelled',
  };
  const normalized = String(value || '').toLowerCase();
  return labels[normalized] ? t(labels[normalized]) : readableEnum(normalized);
}
function scoringModeLabel(value) {
  const labels = {
    rack_based: 'challenges.scoringModes.rackBased',
    frame_based: 'challenges.scoringModes.frameBased',
    point_based: 'challenges.scoringModes.pointBased',
  };
  const normalized = String(value || '').toLowerCase();
  return labels[normalized] ? t(labels[normalized]) : readableEnum(normalized);
}
function shotResultLabel(value) {
  const normalized = String(value || '').toLowerCase();
  const key = `matchDetails.shotResults.${normalized}`;
  return t(key) !== key ? t(key) : readableEnum(normalized);
}
function shotPlayerName(shot) {
  if (String(shot?.player_id) === String(challenge.value?.player_1_id)) return playerOne.value.full_name || '—';
  if (String(shot?.player_id) === String(challenge.value?.player_2_id)) return playerTwo.value.full_name || '—';
  return '—';
}
function currentBreakerName() {
  const breakerId = currentUnit.value?.breaker_player_id;
  if (String(breakerId) === String(challenge.value?.player_1_id)) return playerOne.value.full_name || '—';
  if (String(breakerId) === String(challenge.value?.player_2_id)) return playerTwo.value.full_name || '—';
  return '—';
}

async function cancelChallenge() {
  cancelError.value = '';
  if (!canManage.value || !window.confirm(t('challenges.cancelConfirm'))) return;
  if (!cancelAttempt.value) {
    cancelAttempt.value = {
      expected_score_revision: scoreRevision.value,
      idempotency_key: createUuid(),
    };
  }
  cancelling.value = true;
  try {
    await store.dispatch('challenges/cancel', { id: route.params.id, payload: cancelAttempt.value });
    cancelAttempt.value = null;
    notice.value = t('challenges.cancelSuccess');
    await refresh();
  } catch (error) {
    const statusCode = Number(error?.status);
    if ([409, 404, 401, 403].includes(statusCode)) {
      await refresh().catch(() => {});
      cancelAttempt.value = null;
    }
    cancelError.value = error?.payload?.message || error?.message || t('challenges.cancelError');
  } finally {
    cancelling.value = false;
  }
}

function openManage() {
  const destination = challengeManageLocation(challenge.value);
  if (destination) router.push(destination);
}
</script>

<template>
  <div class="challenges-page challenge-detail-page" :dir="locale.startsWith('ar') ? 'rtl' : 'ltr'">
    <CueArenaHeader v-model="requestId" prefix="ca" active-page="challenges" container-class="app-container" />
    <main class="challenge-shell challenge-detail-main">
      <nav class="challenge-breadcrumb" :aria-label="t('common.navigation.discover')"><router-link to="/challenges">{{ t('challenges.title') }}</router-link><span aria-hidden="true">/</span><strong>{{ t('challenges.details') }}</strong></nav>
      <div v-if="loading && !challenge" class="challenge-detail-skeleton" role="status">{{ t('challenges.loadingDetails') }}</div>
      <section v-else-if="challengeUnavailable" class="challenge-detail-error" role="status"><h1>{{ t('challenges.unavailableTitle') }}</h1><p>{{ t('challenges.unavailableDescription') }}</p><router-link class="challenge-button challenge-button--quiet" to="/challenges">{{ t('challenges.title') }}</router-link></section>
      <section v-else-if="loadError && !challenge" class="challenge-detail-error" role="alert"><h1>{{ t('challenges.detailsError') }}</h1><p>{{ loadError }}</p><button class="challenge-button challenge-button--quiet" type="button" @click="refresh">{{ t('challenges.retry') }}</button></section>
      <section v-else-if="!challenge" class="challenge-detail-error" role="status"><EmptyState density="section" icon="org-trophy" :title="t('challenges.notFound')" /><router-link class="challenge-button challenge-button--quiet" to="/challenges">{{ t('challenges.title') }}</router-link></section>
      <template v-else>
        <div v-if="notice" class="challenge-detail-notice" role="status">{{ notice }}</div>
        <section class="challenge-scoreboard" aria-label="Challenge scoreboard">
          <div class="challenge-scoreboard__context">
            <span class="challenge-status-badge" :class="`is-${status}`"><i></i>{{ t(`challenges.${status === 'in_progress' ? 'inProgress' : status}`, status) }}</span>
            <strong class="challenge-scoreboard__discipline">{{ challenge.discipline || '—' }}</strong>
            <span class="challenge-scoreboard__format">{{ winConditionText() }}<i>·</i>{{ challenge.break_format === 'alternate_break' ? t('challenges.alternateBreak') : challenge.break_format === 'winner_break' ? t('challenges.winnerBreak') : '—' }}</span>
          </div>
          <div class="challenge-detail-player challenge-detail-player--one"><span class="challenge-detail-avatar"><img v-if="playerOne.image" :src="playerOne.image" alt="" /><b v-else>{{ playerInitials(playerOne) }}</b></span><strong>{{ playerOne.full_name || '—' }}</strong><small>{{ t('challenges.playerOne') }}</small><span v-if="String(challenge.winner_id) === String(playerOne.id) && winnerName" class="challenge-winner-tag">{{ t('challenges.winner') }}</span></div>
          <div class="challenge-detail-score" dir="ltr"><strong>{{ score?.player_1 ?? challenge.player_1_score ?? '—' }}</strong><span class="challenge-score-rail"><i></i></span><strong>{{ score?.player_2 ?? challenge.player_2_score ?? '—' }}</strong><small>{{ t('challenges.score') }}</small></div>
          <div class="challenge-detail-player challenge-detail-player--two"><span class="challenge-detail-avatar"><img v-if="playerTwo.image" :src="playerTwo.image" alt="" /><b v-else>{{ playerInitials(playerTwo) }}</b></span><strong>{{ playerTwo.full_name || '—' }}</strong><small>{{ t('challenges.playerTwo') }}</small><span v-if="String(challenge.winner_id) === String(playerTwo.id) && winnerName" class="challenge-winner-tag">{{ t('challenges.winner') }}</span></div>
          <div v-if="winnerName && status === 'completed'" class="challenge-final-winner"><span>{{ t('challenges.winner') }}</span><strong>{{ winnerName }}</strong></div>
        </section>

        <div class="challenge-detail-actions">
          <p v-if="status === 'cancelled'" role="status">{{ t('challenges.canceledReadOnly') }}</p>
          <p v-else-if="status === 'completed'" role="status">{{ t('challenges.completedReadOnly') }}</p>
          <span v-else>{{ t('challenges.publicRead') }}</span>
          <div><button v-if="canManage" class="challenge-button challenge-button--primary" type="button" @click="openManage">{{ t('challenges.manage') }}</button><button v-if="canManage" class="challenge-button challenge-button--danger" type="button" :disabled="cancelling" @click="cancelChallenge">{{ cancelling ? t('challenges.cancelling') : t('challenges.cancelChallenge') }}</button><button v-if="canDelete" class="challenge-button challenge-button--delete" type="button" :disabled="deleting" @click="deletion.open"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5" /></svg>{{ t('challenges.deleteChallenge') }}</button></div>
        </div>
        <p v-if="cancelError" class="challenge-detail-error-inline" role="alert">{{ cancelError }} <button v-if="cancelAttempt" type="button" @click="cancelChallenge">{{ t('challenges.retry') }}</button></p>

        <section v-if="status === 'in_progress'" class="challenge-current-unit" aria-labelledby="challenge-current-unit-heading" aria-live="polite">
          <header class="challenge-current-unit__header">
            <div class="challenge-current-unit__title">
              <span class="challenge-current-unit__icon"><svg aria-hidden="true"><use href="#org-scoreboard" /></svg></span>
              <div><small>{{ t('challenges.currentScoringUnit') }}</small><h2 id="challenge-current-unit-heading">{{ currentUnit ? t('challenges.unit', { number: currentUnit.unit_number }) : t('challenges.noCurrentUnit') }}</h2></div>
            </div>
            <span v-if="currentUnit" class="challenge-current-unit__status" :class="`is-${currentUnit.status || 'unknown'}`"><i></i>{{ unitStatusLabel(currentUnit) }}</span>
          </header>
          <div v-if="currentUnit" class="challenge-current-unit__facts">
            <article class="challenge-current-unit__fact">
              <span class="challenge-current-unit__fact-icon"><svg aria-hidden="true"><use href="#i-user" /></svg></span>
              <div><small>{{ t('matchDetails.breaker') }}</small><strong>{{ currentBreakerName() }}</strong></div>
            </article>
            <article v-if="currentUnit.player_1_points != null || currentUnit.player_2_points != null" class="challenge-current-unit__fact">
              <span class="challenge-current-unit__fact-icon"><svg aria-hidden="true"><use href="#i-bars" /></svg></span>
              <div><small>{{ t('challenges.unitPoints') }}</small><strong dir="ltr">{{ rowScore(currentUnit, 'player_1_points') }} — {{ rowScore(currentUnit, 'player_2_points') }}</strong></div>
            </article>
            <article class="challenge-current-unit__fact">
              <span class="challenge-current-unit__fact-icon"><svg aria-hidden="true"><use href="#org-list-numbered" /></svg></span>
              <div><small>{{ t('challenges.shots') }}</small><strong dir="ltr">{{ Array.isArray(currentUnit.shots) ? currentUnit.shots.length : '—' }}</strong></div>
            </article>
          </div>
        </section>

        <section class="challenge-facts-section" aria-labelledby="challenge-facts-heading">
          <header class="challenge-facts-heading">
            <span class="challenge-facts-heading__icon"><svg aria-hidden="true"><use href="#org-document" /></svg></span>
            <h2 id="challenge-facts-heading">{{ t('challenges.details') }}</h2>
          </header>
          <div class="challenge-facts-grid">
            <article class="challenge-fact-card">
              <div class="challenge-fact-card__heading"><span class="challenge-fact-card__icon"><svg aria-hidden="true"><use href="#org-bracket" /></svg></span><small>{{ t('challenges.disciplineLabel') }}</small></div>
              <strong class="challenge-fact-card__value">{{ challenge.discipline || '—' }}</strong>
              <span class="challenge-fact-card__note">{{ unitTypeLabel(challenge.scoring_profile?.unit_type) }}</span>
            </article>
            <article class="challenge-fact-card">
              <div class="challenge-fact-card__heading"><span class="challenge-fact-card__icon"><svg aria-hidden="true"><use href="#i-trophy" /></svg></span><small>{{ t('challenges.winCondition') }}</small></div>
              <strong class="challenge-fact-card__value">{{ winConditionText() }}</strong>
              <span class="challenge-fact-card__note">{{ challenge.winning_target != null ? `${challenge.winning_target} ${t('challenges.unitWins').toLocaleLowerCase(locale)}` : '—' }}</span>
            </article>
            <article class="challenge-fact-card">
              <div class="challenge-fact-card__heading"><span class="challenge-fact-card__icon"><svg aria-hidden="true"><use href="#org-bolt" /></svg></span><small>{{ t('challenges.breakFormat') }}</small></div>
              <strong class="challenge-fact-card__value">{{ challenge.break_format === 'alternate_break' ? t('challenges.alternateBreak') : challenge.break_format === 'winner_break' ? t('challenges.winnerBreak') : readableEnum(challenge.break_format) }}</strong>
              <span class="challenge-fact-card__note">{{ scoringModeLabel(challenge.scoring_profile?.mode) }}</span>
            </article>
            <article class="challenge-fact-card">
              <div class="challenge-fact-card__heading"><span class="challenge-fact-card__icon"><svg aria-hidden="true"><use href="#org-clock" /></svg></span><small>{{ status === 'completed' ? t('challenges.completedAt') : status === 'cancelled' ? t('challenges.cancelledAt') : t('challenges.startedAt') }}</small></div>
              <strong class="challenge-fact-card__value">{{ formatDate(status === 'completed' ? challenge.completed_at : status === 'cancelled' ? challenge.cancelled_at : challenge.started_at) || '—' }}</strong>
              <span class="challenge-fact-card__note" :class="`is-${status || 'unknown'}`">{{ challengeStatusLabel(status) }}</span>
            </article>
          </div>
        </section>

        <section class="challenge-units-panel" aria-labelledby="challenge-unit-history-heading">
          <header class="challenge-units-panel__header">
            <div class="challenge-units-panel__title">
              <span class="challenge-units-panel__icon"><svg aria-hidden="true"><use href="#org-scoreboard" /></svg></span>
              <div><h2 id="challenge-unit-history-heading">{{ t('challenges.unitHistory') }}</h2><p>{{ t('challenges.unitWins') }}</p></div>
            </div>
            <span v-if="loading" class="challenge-units-panel__loading" role="status"><i></i>{{ t('common.status.loading') }}</span>
          </header>
          <EmptyState v-if="!units.length" density="inline" icon="org-clock" :title="t('challenges.noUnits')" />
          <div v-else class="challenge-unit-list">
            <article v-for="unit in units" :key="unit.id" class="challenge-unit-row" :class="{ 'is-voided': !!unit.voided_at }">
              <div class="challenge-unit-row__summary">
                <div class="challenge-unit-row__heading">
                  <span class="challenge-unit-row__icon"><svg aria-hidden="true"><use href="#org-bracket" /></svg></span>
                  <strong>{{ t('challenges.unit', { number: unit.unit_number }) }} <small>{{ unitLabel(unit) }}</small></strong>
                  <span class="challenge-unit-row__status" :class="`is-${unit.voided_at ? 'voided' : unit.status || 'unknown'}`"><i></i>{{ unitStatusLabel(unit) }}</span>
                </div>
                <div class="challenge-unit-row__metrics">
                  <span><small><svg aria-hidden="true"><use href="#i-user" /></svg>{{ t('matchDetails.breaker') }}</small><b>{{ String(unit.breaker_player_id) === String(challenge.player_1_id) ? playerOne.full_name : String(unit.breaker_player_id) === String(challenge.player_2_id) ? playerTwo.full_name : '—' }}</b></span>
                  <span><small><svg aria-hidden="true"><use href="#i-trophy" /></svg>{{ t('challenges.winner') }}</small><b>{{ String(unit.winner_id) === String(challenge.player_1_id) ? playerOne.full_name : String(unit.winner_id) === String(challenge.player_2_id) ? playerTwo.full_name : '—' }}</b></span>
                  <span class="challenge-unit-wins"><small><svg aria-hidden="true"><use href="#org-bracket" /></svg>{{ t('challenges.unitWins') }}</small><b dir="ltr">{{ rowScore(unit, 'number_of_units_player_1') }} — {{ rowScore(unit, 'number_of_units_player_2') }}</b></span>
                  <span v-if="unit.player_1_points != null || unit.player_2_points != null" class="challenge-unit-points"><small><svg aria-hidden="true"><use href="#i-bars" /></svg>{{ t('challenges.unitPoints') }}</small><b dir="ltr">{{ rowScore(unit, 'player_1_points') }} — {{ rowScore(unit, 'player_2_points') }}</b></span>
                </div>
              </div>
              <details v-if="Array.isArray(unit.shots) && unit.shots.length" class="challenge-shot-details">
                <summary><svg aria-hidden="true"><use href="#i-bars" /></svg><span>{{ t('challenges.shots') }}</span><b>{{ unit.shots.length }}</b><svg class="challenge-shot-details__chevron" aria-hidden="true"><use href="#i-arrow" /></svg></summary>
                <div class="challenge-shot-scroll"><table><thead><tr><th>{{ t('matchDetails.shot') }}</th><th>{{ t('matchDetails.player') }}</th><th>{{ t('matchDetails.result') }}</th><th>{{ t('challenges.ballsPotted') }}</th><th>{{ t('challenges.pointsAwarded') }}</th></tr></thead><tbody><tr v-for="shot in unit.shots" :key="shot.id"><td>{{ shot.shot_number ?? '—' }}</td><td>{{ shotPlayerName(shot) }}</td><td>{{ shotResultLabel(shot.shot_result) }}<small v-if="shot.is_foul"> · {{ t('matchDetails.foul') }}</small></td><td>{{ shot.balls_potted ?? '—' }}</td><td>{{ shot.points_awarded ?? '—' }}</td></tr></tbody></table></div>
              </details>
              <p v-else class="challenge-unit-empty-shots"><svg aria-hidden="true"><use href="#i-info" /></svg>{{ t('challenges.noShots') }}</p>
            </article>
          </div>
        </section>
      </template>
    </main>
    <CueArenaFooter />
    <CueArenaMobileNav />
    <ChallengeDeleteDialog :open="deleteDialogOpen" :loading="deleting" :error="deleteError" @close="deletion.close" @confirm="deletion.confirm" />
  </div>
</template>

<style scoped>
.challenge-detail-main { width: var(--app-container-width); margin-inline: auto; padding-block: 18px 50px; }
.challenge-breadcrumb { display: flex; align-items: center; gap: 9px; min-height: 40px; margin-bottom: 12px; color: var(--text-muted); font-size: 11px; }
.challenge-breadcrumb a { color: var(--text-secondary); text-decoration: none; }.challenge-breadcrumb a:hover { color: var(--color-accent); }.challenge-breadcrumb strong { color: var(--text-primary); }
.challenge-detail-skeleton, .challenge-detail-error { display: grid; justify-items: center; gap: 10px; min-height: 250px; align-content: center; border: 1px solid var(--border-subtle); border-radius: 13px; color: var(--text-secondary); background: var(--surface-1); text-align: center; }
.challenge-detail-error h1 { margin: 0; color: var(--text-primary); font-size: 20px; }.challenge-detail-error p { margin: 0; font-size: 12px; }
.challenge-detail-notice { margin-bottom: 12px; border: 1px solid color-mix(in srgb, var(--success, #358866) 40%, var(--border-subtle)); border-radius: 9px; padding: 10px 13px; color: var(--success, #358866); background: color-mix(in srgb, var(--success, #358866) 8%, var(--surface-1)); font-size: 12px; }
.challenge-scoreboard { position: relative; display: grid; grid-template-columns: minmax(0,1fr) minmax(155px,.8fr) minmax(0,1fr); grid-template-rows: auto 1fr auto; align-items: center; gap: 18px 20px; overflow: hidden; border: 1px solid var(--border-strong); border-radius: 14px; padding: 18px 26px 22px; color: var(--text-primary); background: linear-gradient(115deg, var(--surface-2), var(--surface-1) 52%, var(--surface-2)); box-shadow: var(--shadow-md, 0 12px 28px rgba(31,24,20,.1)); }
.challenge-scoreboard::before { position: absolute; top: 0; bottom: 0; left: 50%; width: 1px; background: color-mix(in srgb, var(--color-accent) 33%, var(--border-subtle)); content: ''; transform: skewX(-12deg); }
.challenge-scoreboard__context { position: relative; z-index: 1; grid-column: 1 / -1; display: grid; justify-items: center; gap: 6px; }
.challenge-status-badge { display: inline-flex; align-items: center; gap: 7px; border: 1px solid var(--border-subtle); border-radius: 999px; padding: 5px 10px; color: var(--text-secondary); background: var(--surface-1); font-size: 9px; font-weight: 800; letter-spacing: .06em; text-transform: uppercase; }
.challenge-status-badge i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }.challenge-status-badge.is-in_progress { color: var(--color-accent); }.challenge-status-badge.is-completed { color: var(--success, #358866); }
.challenge-scoreboard__discipline { font-size: clamp(17px, 2vw, 22px); letter-spacing: -.03em; }.challenge-scoreboard__format { display: flex; gap: 8px; color: var(--text-secondary); font-size: 11px; }.challenge-scoreboard__format i { color: var(--color-accent); font-style: normal; }
.challenge-detail-player { position: relative; z-index: 1; display: grid; justify-items: center; gap: 5px; min-width: 0; text-align: center; }.challenge-detail-player strong { max-width: 100%; overflow: hidden; font-size: clamp(13px, 1.6vw, 18px); font-weight: 800; text-overflow: ellipsis; white-space: nowrap; }.challenge-detail-player small { color: var(--text-muted); font-size: 10px; }
.challenge-detail-avatar { display: grid; width: 74px; height: 74px; place-items: center; overflow: hidden; border: 2px solid var(--border-strong); border-radius: 50%; color: var(--color-accent); background: var(--surface-1); font-size: 17px; font-weight: 800; }.challenge-detail-avatar img { display: block; width: 100%; height: 100%; min-width: 0; min-height: 0; object-fit: cover; object-position: center; }
.challenge-detail-score { position: relative; z-index: 1; display: grid; grid-template-columns: 1fr 12px 1fr; align-items: center; justify-items: center; gap: 6px; min-height: 104px; border-inline: 1px solid var(--border-subtle); text-align: center; }.challenge-detail-score strong { font-size: clamp(38px, 6vw, 62px); font-variant-numeric: tabular-nums; font-weight: 850; letter-spacing: -.075em; line-height: 1; }.challenge-detail-score small { grid-column: 1 / -1; color: var(--text-muted); font-size: 9px; font-weight: 750; letter-spacing: .08em; text-transform: uppercase; }
.challenge-score-rail { position: relative; display: grid; width: 12px; height: 56px; place-items: center; }.challenge-score-rail::before { position: absolute; top: 0; bottom: 0; width: 1px; background: var(--border-strong); content: ''; }.challenge-score-rail i { z-index: 1; width: 6px; height: 6px; border-radius: 50%; background: var(--color-accent); box-shadow: 0 0 0 5px var(--surface-1); }
.challenge-winner-tag { color: var(--success, #358866); font-size: 10px; font-weight: 750; }.challenge-final-winner { grid-column: 1 / -1; display: flex; justify-content: center; gap: 6px; color: var(--text-muted); font-size: 11px; }.challenge-final-winner strong { color: var(--text-primary); }
.challenge-detail-actions { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-block: 13px; border: 1px solid var(--border-subtle); border-radius: 11px; padding: 12px 14px; background: var(--surface-1); }.challenge-detail-actions p, .challenge-detail-actions > span { margin: 0; color: var(--text-secondary); font-size: 11px; }.challenge-detail-actions > div { display: flex; flex-wrap: wrap; gap: 8px; }.challenge-button { display: inline-flex; min-height: 39px; align-items: center; justify-content: center; gap: 6px; border: 1px solid var(--border-subtle); border-radius: 8px; padding: 0 13px; color: var(--text-secondary); background: var(--surface-2); font: inherit; font-size: 11px; font-weight: 750; text-decoration: none; cursor: pointer; }.challenge-button:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }.challenge-button:disabled { opacity: .55; cursor: not-allowed; }.challenge-button svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }.challenge-button--primary { border-color: var(--color-accent); color: #fff; background: var(--color-accent); }.challenge-button--danger { color: var(--danger, #b83a4b); }.challenge-button--delete { border-color: color-mix(in srgb, var(--danger, #b83a4b) 25%, var(--border-subtle)); color: var(--danger, #b83a4b); background: color-mix(in srgb, var(--danger, #b83a4b) 4%, var(--surface-1)); }
.challenge-current-unit { position: relative; overflow: hidden; margin-bottom: 12px; border: 1px solid color-mix(in srgb, var(--color-accent) 25%, var(--border-subtle)); border-radius: 14px; padding: 15px; background: linear-gradient(125deg, color-mix(in srgb, var(--color-accent) 5%, var(--surface-1)), var(--surface-1) 48%, color-mix(in srgb, var(--surface-2) 70%, var(--surface-1))); box-shadow: var(--shadow-sm); }
.challenge-current-unit::before { position: absolute; inset-block: 14px; inset-inline-start: 0; width: 3px; border-start-end-radius: 4px; border-end-end-radius: 4px; background: var(--color-accent); content: ''; opacity: .72; }
.challenge-current-unit__header { display: flex; align-items: center; justify-content: space-between; gap: 14px; }
.challenge-current-unit__title { display: flex; min-width: 0; align-items: center; gap: 11px; }
.challenge-current-unit__icon { display: grid; width: 38px; height: 38px; flex: none; place-items: center; border: 1px solid color-mix(in srgb, var(--color-accent) 22%, var(--border-subtle)); border-radius: 11px; color: var(--color-accent); background: color-mix(in srgb, var(--color-accent) 7%, var(--surface-1)); }
.challenge-current-unit__icon svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.challenge-current-unit__title small { color: var(--text-muted); font-size: 9px; font-weight: 700; letter-spacing: .045em; }
.challenge-current-unit h2 { margin: 3px 0 0; color: var(--text-primary); font-size: 17px; letter-spacing: -.025em; }
.challenge-current-unit__status { display: inline-flex; flex: none; align-items: center; gap: 7px; border: 1px solid color-mix(in srgb, var(--color-accent) 27%, var(--border-subtle)); border-radius: 999px; padding: 6px 10px; color: var(--color-accent); background: color-mix(in srgb, var(--color-accent) 6%, var(--surface-1)); font-size: 10px; font-weight: 750; }
.challenge-current-unit__status i { width: 7px; height: 7px; border-radius: 50%; background: currentColor; box-shadow: 0 0 0 3px color-mix(in srgb, currentColor 13%, transparent); }
.challenge-current-unit__status.is-completed { border-color: color-mix(in srgb, var(--success, #358866) 26%, var(--border-subtle)); color: var(--success, #358866); background: color-mix(in srgb, var(--success, #358866) 6%, var(--surface-1)); }
.challenge-current-unit__facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%,220px),1fr)); gap: 8px; margin-top: 14px; }
.challenge-current-unit__fact { display: flex; min-width: 0; min-height: 58px; align-items: center; gap: 9px; border: 1px solid var(--border-subtle); border-radius: 11px; padding: 9px 11px; background: color-mix(in srgb, var(--surface-1) 88%, transparent); }
.challenge-current-unit__fact-icon { display: grid; width: 30px; height: 30px; flex: none; place-items: center; border: 1px solid color-mix(in srgb, var(--color-accent) 16%, var(--border-subtle)); border-radius: 9px; color: var(--color-accent); background: color-mix(in srgb, var(--color-accent) 5%, var(--surface-1)); }
.challenge-current-unit__fact-icon svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.challenge-current-unit__fact > div { display: grid; gap: 4px; min-width: 0; }
.challenge-current-unit__fact small { color: var(--text-muted); font-size: 9px; line-height: 1.25; }
.challenge-current-unit__fact strong { overflow: hidden; color: var(--text-primary); font-size: 11px; font-weight: 750; line-height: 1.3; text-overflow: ellipsis; white-space: nowrap; }
.challenge-detail-error-inline { color: var(--danger, #b83a4b); font-size: 12px; }.challenge-detail-error-inline button { margin-inline-start: 8px; border: 0; color: inherit; background: transparent; font: inherit; text-decoration: underline; cursor: pointer; }
.challenge-facts-section { margin-bottom: 12px; }
.challenge-facts-heading { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.challenge-facts-heading__icon { display: grid; width: 34px; height: 34px; flex: none; place-items: center; border: 1px solid color-mix(in srgb, var(--color-accent) 24%, var(--border-subtle)); border-radius: 10px; color: var(--color-accent); background: color-mix(in srgb, var(--color-accent) 7%, var(--surface-1)); }
.challenge-facts-heading__icon svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.challenge-facts-heading h2 { margin: 0; color: var(--text-primary); font-size: 16px; letter-spacing: -.025em; }
.challenge-facts-grid { display: grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap: 10px; }
.challenge-fact-card { display: grid; gap: 8px; min-width: 0; min-height: 122px; align-content: start; border: 1px solid var(--border-subtle); border-radius: 13px; padding: 14px; background: linear-gradient(145deg, var(--surface-1), color-mix(in srgb, var(--surface-2) 54%, var(--surface-1))); box-shadow: var(--shadow-sm); transition: border-color .18s ease, box-shadow .18s ease, transform .18s ease; }
.challenge-fact-card:hover { transform: translateY(-2px); border-color: color-mix(in srgb, var(--color-accent) 30%, var(--border-subtle)); box-shadow: var(--shadow-md, var(--shadow-sm)); }
.challenge-fact-card__heading { display: flex; min-width: 0; align-items: center; gap: 8px; }
.challenge-fact-card__icon { display: grid; width: 29px; height: 29px; flex: none; place-items: center; border: 1px solid color-mix(in srgb, var(--color-accent) 18%, var(--border-subtle)); border-radius: 9px; color: var(--color-accent); background: color-mix(in srgb, var(--color-accent) 6%, var(--surface-1)); }
.challenge-fact-card__icon svg { width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.challenge-fact-card__heading small { overflow: hidden; color: var(--text-muted); font-size: 10px; font-weight: 700; text-overflow: ellipsis; }
.challenge-fact-card__value { min-width: 0; color: var(--text-primary); font-size: clamp(13px, 1.35vw, 16px); font-weight: 800; line-height: 1.35; overflow-wrap: anywhere; }
.challenge-fact-card__note { min-width: 0; color: var(--text-secondary); font-size: 10px; line-height: 1.4; overflow-wrap: anywhere; }
.challenge-fact-card__note.is-in_progress { color: var(--color-accent); font-weight: 750; }
.challenge-fact-card__note.is-completed { color: var(--success, #358866); font-weight: 750; }
.challenge-units-panel { border: 1px solid var(--border-subtle); border-radius: 15px; padding: clamp(13px, 1.7vw, 20px); background: var(--surface-1); box-shadow: var(--shadow-sm); }
.challenge-units-panel__header { display: flex; align-items: center; justify-content: space-between; gap: 14px; margin-bottom: 15px; }
.challenge-units-panel__title { display: flex; min-width: 0; align-items: center; gap: 11px; }
.challenge-units-panel__icon { display: grid; width: 38px; height: 38px; flex: none; place-items: center; border: 1px solid color-mix(in srgb, var(--color-accent) 25%, var(--border-subtle)); border-radius: 11px; color: var(--color-accent); background: color-mix(in srgb, var(--color-accent) 7%, var(--surface-1)); }
.challenge-units-panel__icon svg { width: 19px; height: 19px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.challenge-units-panel h2 { margin: 0; color: var(--text-primary); font-size: 17px; letter-spacing: -.03em; }
.challenge-units-panel__title p { margin: 4px 0 0; color: var(--text-muted); font-size: 11px; }
.challenge-units-panel__loading { display: inline-flex; flex: none; align-items: center; gap: 7px; border: 1px solid var(--border-subtle); border-radius: 999px; padding: 6px 10px; color: var(--text-muted); background: var(--surface-2); font-size: 10px; }
.challenge-units-panel__loading i { width: 7px; height: 7px; border-radius: 50%; background: var(--color-accent); animation: challenge-unit-pulse 1.2s ease-in-out infinite; }
.challenge-unit-list { display: grid; gap: 10px; }
.challenge-unit-row { overflow: hidden; border: 1px solid var(--border-subtle); border-radius: 13px; background: var(--surface-1); box-shadow: 0 3px 12px color-mix(in srgb, var(--text-primary) 4%, transparent); transition: border-color .18s ease, box-shadow .18s ease; }
.challenge-unit-row:hover { border-color: color-mix(in srgb, var(--color-accent) 34%, var(--border-subtle)); box-shadow: 0 7px 18px color-mix(in srgb, var(--text-primary) 7%, transparent); }
.challenge-unit-row.is-voided { opacity: .68; }
.challenge-unit-row__summary { display: grid; grid-template-columns: minmax(155px, .82fr) minmax(0, 2.2fr); align-items: stretch; }
.challenge-unit-row__heading { display: grid; grid-template-columns: auto minmax(0, 1fr); grid-template-areas: 'icon identity' 'icon status'; align-content: center; align-items: center; gap: 5px 11px; min-width: 0; border-inline-end: 1px solid var(--border-subtle); padding: 14px 16px; }
.challenge-unit-row__icon { display: grid; grid-area: icon; width: 36px; height: 36px; place-items: center; border: 1px solid color-mix(in srgb, var(--color-accent) 23%, var(--border-subtle)); border-radius: 10px; color: var(--color-accent); background: color-mix(in srgb, var(--color-accent) 7%, var(--surface-1)); }
.challenge-unit-row__icon svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.challenge-unit-row__heading > strong { display: grid; grid-area: identity; gap: 3px; min-width: 0; color: var(--text-primary); font-size: 13px; }
.challenge-unit-row__heading > strong small { color: var(--text-muted); font-size: 10px; font-weight: 600; }
.challenge-unit-row__status { display: inline-flex; grid-area: status; width: fit-content; align-items: center; gap: 6px; border: 1px solid var(--border-subtle); border-radius: 999px; padding: 4px 8px; color: var(--text-secondary); background: var(--surface-2); font-size: 9px; font-weight: 700; line-height: 1.2; }
.challenge-unit-row__status i { width: 6px; height: 6px; flex: none; border-radius: 50%; background: currentColor; }
.challenge-unit-row__status.is-in_progress { border-color: color-mix(in srgb, var(--color-accent) 28%, var(--border-subtle)); color: var(--color-accent); background: color-mix(in srgb, var(--color-accent) 6%, var(--surface-1)); }
.challenge-unit-row__status.is-completed { border-color: color-mix(in srgb, var(--success, #358866) 28%, var(--border-subtle)); color: var(--success, #358866); background: color-mix(in srgb, var(--success, #358866) 6%, var(--surface-1)); }
.challenge-unit-row__status.is-voided,
.challenge-unit-row__status.is-cancelled { color: var(--text-muted); }
.challenge-unit-row__metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(112px, 1fr)); align-items: stretch; min-width: 0; padding-block: 8px; }
.challenge-unit-row__metrics > span { display: grid; align-content: center; gap: 7px; min-width: 0; border-inline-start: 1px solid var(--border-subtle); padding: 9px 13px; color: var(--text-primary); }
.challenge-unit-row__metrics > span:first-child { border-inline-start: 0; }
.challenge-unit-row__metrics > span small { display: flex; min-width: 0; align-items: center; gap: 6px; color: var(--text-muted); font-size: 9px; line-height: 1.25; }
.challenge-unit-row__metrics > span small svg { width: 13px; height: 13px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.challenge-unit-row__metrics > span b { overflow: hidden; color: var(--text-primary); font-size: 11px; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.challenge-unit-wins b,
.challenge-unit-points b { font-variant-numeric: tabular-nums; unicode-bidi: isolate; }
.challenge-shot-details { border-top: 1px solid var(--border-subtle); background: color-mix(in srgb, var(--surface-2) 42%, var(--surface-1)); }
.challenge-shot-details summary { display: flex; min-height: 42px; align-items: center; gap: 8px; padding: 7px 15px; color: var(--color-accent); font-size: 10px; font-weight: 750; cursor: pointer; list-style: none; }
.challenge-shot-details summary::-webkit-details-marker { display: none; }
.challenge-shot-details summary > svg:first-child { width: 15px; height: 15px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.challenge-shot-details summary > b { margin-inline-start: auto; border-radius: 999px; padding: 3px 8px; color: var(--text-secondary); background: var(--surface-1); font-size: 9px; font-variant-numeric: tabular-nums; }
.challenge-shot-details__chevron { width: 14px; height: 14px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; transform: rotate(90deg); transition: transform .18s ease; }
.challenge-shot-details[open] .challenge-shot-details__chevron { transform: rotate(-90deg); }
.challenge-shot-scroll { overflow-x: auto; margin: 0; padding: 0 14px 12px; }
.challenge-shot-scroll table { width: 100%; min-width: 500px; border-collapse: collapse; text-align: start; font-size: 10px; }
.challenge-shot-scroll th, .challenge-shot-scroll td { border-bottom: 1px solid var(--border-subtle); padding: 7px 9px; white-space: nowrap; }
.challenge-shot-scroll th { color: var(--text-muted); font-weight: 700; }
.challenge-shot-scroll td { color: var(--text-secondary); }
.challenge-shot-scroll td small { color: var(--danger, #b83a4b); }
.challenge-unit-empty-shots { display: flex; align-items: center; gap: 8px; margin: 0; border-top: 1px solid var(--border-subtle); padding: 10px 15px; color: var(--text-muted); background: color-mix(in srgb, var(--surface-2) 42%, var(--surface-1)); font-size: 10px; line-height: 1.45; }
.challenge-unit-empty-shots svg { width: 15px; height: 15px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
@keyframes challenge-unit-pulse { 50% { opacity: .42; } }
@media (max-width: 900px) {
  .challenge-facts-grid { grid-template-columns: repeat(2,minmax(0,1fr)); }
  .challenge-unit-row__summary { grid-template-columns: minmax(0,1fr); }
  .challenge-unit-row__heading { grid-template-columns: auto minmax(0,1fr) auto; grid-template-areas: 'icon identity status'; border-inline-end: 0; border-bottom: 1px solid var(--border-subtle); }
  .challenge-unit-row__metrics { grid-template-columns: repeat(4,minmax(0,1fr)); }
}
@media (max-width: 600px) {
  .challenge-detail-main { padding-block: 12px 34px; }
  .challenge-scoreboard { grid-template-columns: minmax(0,1fr) minmax(92px,.85fr) minmax(0,1fr); gap: 14px 9px; padding: 16px 10px; }
  .challenge-detail-avatar { width: 56px; height: 56px; font-size: 13px; }
  .challenge-detail-player strong { max-width: 100px; font-size: 12px; }
  .challenge-detail-score { min-height: 86px; }
  .challenge-detail-score strong { font-size: clamp(35px, 12vw, 49px); }
  .challenge-detail-actions { align-items: flex-start; flex-direction: column; }
  .challenge-detail-actions > div { width: 100%; }
  .challenge-detail-actions button { flex: 1; }
  .challenge-current-unit { padding: 12px; }
  .challenge-current-unit__icon { width: 34px; height: 34px; }
  .challenge-current-unit__facts { grid-template-columns: repeat(2,minmax(0,1fr)); gap: 7px; margin-top: 11px; }
  .challenge-current-unit__fact { min-height: 54px; padding: 8px 9px; }
  .challenge-current-unit__fact:last-child:nth-child(odd) { grid-column: 1 / -1; }
  .challenge-facts-grid { gap: 7px; }
  .challenge-facts-heading { margin-bottom: 8px; }
  .challenge-facts-heading__icon { width: 32px; height: 32px; }
  .challenge-facts-heading h2 { font-size: 15px; }
  .challenge-fact-card { min-height: 110px; gap: 7px; padding: 11px; }
  .challenge-fact-card__heading { gap: 7px; }
  .challenge-fact-card__icon { width: 26px; height: 26px; }
  .challenge-fact-card__heading small { font-size: 9px; }
  .challenge-units-panel { padding: 12px; }
  .challenge-units-panel__header { align-items: flex-start; gap: 9px; margin-bottom: 12px; }
  .challenge-units-panel__icon { width: 34px; height: 34px; }
  .challenge-units-panel h2 { font-size: 15px; }
  .challenge-unit-row__heading { grid-template-columns: auto minmax(0,1fr) auto; gap: 8px; padding: 12px; }
  .challenge-unit-row__icon { width: 32px; height: 32px; }
  .challenge-unit-row__metrics { grid-template-columns: repeat(2,minmax(0,1fr)); padding-block: 0; }
  .challenge-unit-row__metrics > span { min-height: 60px; padding: 10px 12px; }
  .challenge-unit-row__metrics > span:nth-child(2n) { border-inline-start: 1px solid var(--border-subtle); }
  .challenge-unit-row__metrics > span:nth-child(odd) { border-inline-start: 0; }
  .challenge-unit-row__metrics > span:nth-child(n+3) { border-top: 1px solid var(--border-subtle); }
}
@media (max-width: 380px) {
  .challenge-current-unit__header { align-items: flex-start; }
  .challenge-current-unit__title { gap: 8px; }
  .challenge-current-unit__status { padding: 5px 8px; font-size: 9px; }
  .challenge-current-unit__facts { grid-template-columns: minmax(0,1fr); }
  .challenge-current-unit__fact:last-child:nth-child(odd) { grid-column: auto; }
  .challenge-facts-grid { grid-template-columns: minmax(0,1fr); }
  .challenge-unit-row__heading { grid-template-columns: auto minmax(0,1fr); grid-template-areas: 'icon identity' 'icon status'; }
}
@media (prefers-reduced-motion: reduce) {
  .challenge-unit-row,
  .challenge-shot-details__chevron,
  .challenge-fact-card { transition: none; }
  .challenge-fact-card:hover { transform: none; }
  .challenge-units-panel__loading i { animation: none; }
}
</style>
