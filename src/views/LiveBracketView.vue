<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import TournamentBracket from '../components/tournaments/TournamentBracket.vue';
import { tournamentsService } from '../services/modules/tournaments.service';
import { ApiError } from '../services/api/client';
import { buildApiTournamentBracket } from '../utils/apiDoubleEliminationBracket';
import { useLiveScoreSubscription } from '../composables/useLiveScoreSubscription.js';
import { patchBracketNumericScore, reconcilePublicMatchScore } from '../utils/liveScorePatches.js';
import '../assets/styles/live-bracket.css';

const POLL_INTERVAL_MS = 25000;
const MAX_STALE_MS = 120000;
const route = useRoute();
const { t, locale } = useI18n();
const competition = ref(null);
const matches = ref([]);
const bracket = ref(null);
const loading = ref(true);
const refreshing = ref(false);
const unavailable = ref(false);
const loadFailed = ref(false);
const staleSince = ref(null);
const staleExpired = ref(false);
const lastUpdatedAt = ref(null);
let pollTimer;
let staleTimer;
let requestInFlight = false;
let requestRevision = 0;
let refreshAfterCurrentRequest = false;

const scoreCompetitionIds = computed(() => competition.value
  && String(competition.value.status).toLowerCase() === 'published'
  && ['public', 'unlisted'].includes(String(competition.value.visibility).toLowerCase())
  ? [competition.value.id]
  : []);

function rebuildBracket() {
  bracket.value = competition.value && matches.value.length && !staleExpired.value
    ? buildApiTournamentBracket(matches.value, { format: competition.value.format })
    : null;
}
const lastUpdated = computed(() => {
  if (!lastUpdatedAt.value) return '';
  return new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', timeStyle: 'short' }).format(lastUpdatedAt.value);
});
const staleLabel = computed(() => staleSince.value
  ? t('liveBracket.updateIssue', { time: lastUpdated.value })
  : '');

function isPubliclyAvailable(record) {
  return String(record?.status || '').toLowerCase() === 'published'
    && ['public', 'unlisted'].includes(String(record?.visibility || '').toLowerCase());
}

function setDocumentTitle() {
  document.title = competition.value?.name
    ? `${competition.value.name} · ${t('liveBracket.pageTitle')}`
    : t('liveBracket.pageTitle');
}

function markUnavailable() {
  window.clearTimeout(staleTimer);
  competition.value = null;
  matches.value = [];
  bracket.value = null;
  unavailable.value = true;
  loadFailed.value = false;
  staleSince.value = null;
  staleExpired.value = false;
}

function isAccessError(error) {
  return error instanceof ApiError && [401, 403, 404].includes(error.status);
}

function setStale(error) {
  if (isAccessError(error)) {
    markUnavailable();
    return;
  }
  if (!staleSince.value) {
    staleSince.value = Date.now();
    staleTimer = window.setTimeout(() => {
      staleExpired.value = true;
      matches.value = [];
      bracket.value = null;
    }, MAX_STALE_MS);
  }
}

async function loadInitial() {
  const revision = ++requestRevision;
  const competitionId = String(route.params.id || '');
  competition.value = null;
  matches.value = [];
  bracket.value = null;
  loading.value = true;
  unavailable.value = false;
  loadFailed.value = false;
  staleSince.value = null;
  staleExpired.value = false;
  lastUpdatedAt.value = null;
  window.clearTimeout(staleTimer);

  if (!competitionId) {
    markUnavailable();
    loading.value = false;
    return;
  }

  requestInFlight = true;
  try {
    const record = await tournamentsService.getPublicBracketCompetition(competitionId);
    if (revision !== requestRevision) return;
    if (!isPubliclyAvailable(record)) {
      markUnavailable();
      return;
    }
    competition.value = record;
    const rows = await tournamentsService.getPublicBracketMatches(competitionId);
    if (revision !== requestRevision) return;
    if (!rows.length) {
      markUnavailable();
      return;
    }
    matches.value = rows.map((match) => reconcilePublicMatchScore(competitionId, match));
    rebuildBracket();
    lastUpdatedAt.value = new Date();
    setDocumentTitle();
  } catch (error) {
    if (revision === requestRevision) {
      if (isAccessError(error)) markUnavailable();
      else loadFailed.value = true;
    }
  } finally {
    if (revision === requestRevision) {
      requestInFlight = false;
      loading.value = false;
    }
  }
}

async function refreshMatches() {
  if (requestInFlight) {
    refreshAfterCurrentRequest = true;
    return;
  }
  if (!competition.value || unavailable.value) return;
  const revision = requestRevision;
  requestInFlight = true;
  refreshing.value = true;
  const competitionId = String(route.params.id || '');
  try {
    const rows = await tournamentsService.getPublicBracketMatches(competitionId);
    if (revision !== requestRevision) return;
    if (!rows.length) {
      markUnavailable();
      return;
    }
    matches.value = rows.map((match) => reconcilePublicMatchScore(competitionId, match));
    rebuildBracket();
    lastUpdatedAt.value = new Date();
    staleSince.value = null;
    staleExpired.value = false;
    window.clearTimeout(staleTimer);
  } catch (error) {
    if (revision === requestRevision) setStale(error);
  } finally {
    if (revision === requestRevision) {
      requestInFlight = false;
      refreshing.value = false;
      if (refreshAfterCurrentRequest) {
        refreshAfterCurrentRequest = false;
        void refreshMatches();
      }
    }
  }
}

function retry() {
  void loadInitial();
}

watch(() => route.params.id, loadInitial, { immediate: true });
watch(() => competition.value?.name, setDocumentTitle);

useLiveScoreSubscription(scoreCompetitionIds, {
  onScore: (event) => patchBracketNumericScore(bracket.value, event),
  onReconnect: () => { void refreshMatches(); },
});

onMounted(() => {
  pollTimer = window.setInterval(() => { void refreshMatches(); }, POLL_INTERVAL_MS);
});

onBeforeUnmount(() => {
  window.clearInterval(pollTimer);
  window.clearTimeout(staleTimer);
  requestRevision += 1;
});
</script>

<template>
  <main class="live-bracket-page" :dir="locale === 'ar' ? 'rtl' : 'ltr'">
    <header v-if="competition" class="live-bracket-heading">
      <h1><bdi dir="auto">{{ competition.name }}</bdi></h1>
      <div class="live-bracket-heading__status" aria-live="polite">
        <span v-if="refreshing" class="live-bracket-refresh-dot" aria-hidden="true"></span>
        <span v-if="staleSince" role="status">{{ staleLabel }}</span>
        <span v-else-if="lastUpdated">{{ t('liveBracket.lastUpdated', { time: lastUpdated }) }}</span>
      </div>
    </header>

    <section v-if="loading" class="live-bracket-state" role="status">
      <span class="live-bracket-spinner" aria-hidden="true"></span>
      <p>{{ t('liveBracket.loading') }}</p>
    </section>
    <section v-else-if="unavailable" class="live-bracket-state" role="status">
      <h2>{{ t('liveBracket.unavailableTitle') }}</h2>
      <p>{{ t('liveBracket.unavailable') }}</p>
    </section>
    <section v-else-if="loadFailed || staleExpired || !bracket" class="live-bracket-state" role="alert">
      <h2>{{ t('liveBracket.loadErrorTitle') }}</h2>
      <p>{{ staleExpired ? t('liveBracket.staleExpired') : t('liveBracket.loadError') }}</p>
      <button type="button" @click="retry">{{ t('common.actions.retry') }}</button>
    </section>

    <TournamentBracket
      v-else
      class="live-bracket-canvas"
      :class="{ 'live-bracket-canvas--double': bracket.eliminationType === 'double' }"
      :bracket="bracket"
      embedded
    />
  </main>
</template>
