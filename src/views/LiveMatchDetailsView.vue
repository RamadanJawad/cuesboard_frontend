<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import AppToast from '../components/common/AppToast.vue';
import CueArenaFooter from '../components/layout/CueArenaFooter.vue';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import CueArenaMobileNav from '../components/layout/CueArenaMobileNav.vue';
import { useTimedNotice } from '../composables/useTimedNotice';
import { tournamentDetailsRoute } from '../utils/liveRoutes.js';
import { useLiveScoreSubscription } from '../composables/useLiveScoreSubscription.js';
import '../assets/styles/live-details.css';

const route = useRoute();
const router = useRouter();
const store = useStore();
const { locale, t } = useI18n();
const search = ref('');
const activeSection = ref('racks-game-log');
const expandedUnitId = ref(null);
const requestedHistoryFor = ref(null);
const { message: toast, showNotice } = useTimedNotice(2200);
const match = computed(() => store.getters['liveDetail/match']);
const loading = computed(() => store.getters['liveDetail/loading']);
const error = computed(() => store.getters['liveDetail/error']);
const notFound = computed(() => store.getters['liveDetail/notFound']);
const gameLog = computed(() => store.getters['liveDetail/gameLog']);
const headToHead = computed(() => store.getters['liveDetail/headToHead']);
const detail = computed(() => match.value?.match ?? null);
const playerOne = computed(() => detail.value?.players?.[0] || null);
const playerTwo = computed(() => detail.value?.players?.[1] || null);
const units = computed(() => detail.value?.units || []);
const unitsSummary = computed(() => {
  const unitType = units.value.every((unit) => unit.unit_type === 'frame') ? 'frames'
    : units.value.every((unit) => unit.unit_type === 'rack') ? 'racks' : 'units';
  return t('matchDetails.recordedUnitsCount', { count: units.value.length, unit: t(`matchDetails.unitTypes.${unitType}`) });
});
const competitionId = computed(() => match.value?.competitionId ?? route.query.competitionId ?? null);
const scoreCompetitionIds = computed(() => match.value?.competitionId == null ? [] : [match.value.competitionId]);
const placeholderAvatar = '/images/player-placeholder.svg';
const isWinnerOnly = computed(() => detail.value?.resultType === 'winner_only');
const scoreIsRecorded = computed(() => !isWinnerOnly.value && (detail.value?.score?.playerOne != null || detail.value?.score?.playerTwo != null));
const scoreOne = computed(() => detail.value?.score?.playerOne);
const scoreTwo = computed(() => detail.value?.score?.playerTwo);
const winnerId = computed(() => detail.value?.winnerId ?? match.value?.winnerId ?? null);
const winnerName = computed(() => detail.value?.winner?.name || match.value?.winner?.name || '');
const statusLabel = computed(() => {
  const status = match.value?.status || '';
  const translation = t(`matchDetails.status.${status}`);
  return translation === `matchDetails.status.${status}` ? humanize(status) : translation;
});
const competitionTarget = computed(() => match.value?.competitionRoute || tournamentDetailsRoute(competitionId.value));

const sectionLinks = computed(() => [
  { id: 'racks-game-log', label: t('matchDetails.racksAndLog') },
  { id: 'match-statistics', label: t('matchDetails.statistics') },
  { id: 'head-to-head', label: t('matchDetails.headToHead') },
]);

function humanize(value) {
  return String(value || '').replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function matchDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const options = { dateStyle: 'medium', timeStyle: 'short' };
  if (detail.value?.timezone) options.timeZone = detail.value.timezone;
  try {
    return new Intl.DateTimeFormat(locale.value, options).format(date);
  } catch {
    delete options.timeZone;
    return new Intl.DateTimeFormat(locale.value, options).format(date);
  }
}

function timeOnly(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const options = { hour: 'numeric', minute: '2-digit' };
  if (detail.value?.timezone) options.timeZone = detail.value.timezone;
  try {
    return new Intl.DateTimeFormat(locale.value, options).format(date);
  } catch {
    delete options.timeZone;
    return new Intl.DateTimeFormat(locale.value, options).format(date);
  }
}

function dateOnly(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

function roundLabel() {
  if (!detail.value) return '';
  const roundTypeKey = `tournamentDesign.rounds.${String(detail.value.roundType).trim().toLowerCase().replaceAll(' ', '_')}`;
  const translatedRoundType = detail.value.roundType ? t(roundTypeKey) : '';
  const roundType = translatedRoundType === roundTypeKey ? humanize(detail.value.roundType) : translatedRoundType;
  return [detail.value.roundNumber != null ? `${t('matchDetails.round')} ${detail.value.roundNumber}` : '', roundType]
    .filter(Boolean).join(' · ');
}

const winConditionLabel = computed(() => {
  if (detail.value?.winCondition?.raceTo != null) return t('live.details.raceTo', { count: detail.value.winCondition.raceTo });
  if (detail.value?.winCondition?.bestOf != null) return t('live.details.bestOf', { count: detail.value.winCondition.bestOf });
  return '';
});

const matchInfoRows = computed(() => {
  if (!match.value || !detail.value) return [];
  const venue = detail.value.venue;
  const rows = [
    { icon: '#i-trophy', label: t('matchDetails.competition'), value: match.value.name },
    { icon: '#i-live', label: t('matchDetails.matchNumber'), value: detail.value.matchNumber != null ? `#${detail.value.matchNumber}` : '' },
    { icon: '#i-arrow', label: t('matchDetails.round'), value: roundLabel() },
    { icon: '#i-trophy', label: t('matchDetails.discipline'), value: match.value.game },
    { icon: '#i-live', label: t('matchDetails.format'), value: winConditionLabel.value },
    { icon: '#i-pin', label: t('matchDetails.venue'), value: venue?.name || '' },
    { icon: '#i-live', label: t('matchDetails.table'), value: detail.value.table ? `${t('matchDetails.table')} ${detail.value.table}` : '' },
    { icon: '#i-calendar', label: t('matchDetails.scheduled'), value: matchDateTime(detail.value.scheduledAt) },
    { icon: '#i-calendar', label: t('matchDetails.started'), value: matchDateTime(detail.value.startedAt) },
    { icon: '#i-calendar', label: t('matchDetails.finished'), value: matchDateTime(detail.value.finishedAt) },
  ];
  return rows.filter((row) => row.value);
});

const comparisonStats = computed(() => {
  const stats = detail.value?.statistics;
  if (!stats) return [];
  const rows = [];
  if (stats.unitStatisticsAvailable && stats.playerOneUnitsWon != null && stats.playerTwoUnitsWon != null) {
    rows.push({
      key: 'units-won',
      label: t('matchDetails.unitsWon'),
      kind: 'comparison',
      one: stats.playerOneUnitsWon,
      two: stats.playerTwoUnitsWon,
      total: stats.playerOneUnitsWon + stats.playerTwoUnitsWon,
    });
  }
  const points = stats.unitPoints;
  if (stats.unitPointsAvailable && points && (points.player_1 != null || points.player_2 != null)) {
    rows.push({ key: 'unit-points', label: t('matchDetails.unitPoints'), kind: 'comparison', one: points.player_1, two: points.player_2 });
  }
  if (stats.recordedUnitsCount != null) rows.push({ key: 'recorded-units', label: t('matchDetails.recordedUnits'), kind: 'total', value: stats.recordedUnitsCount });
  else if (stats.completedUnitsCount != null) rows.push({ key: 'completed-units', label: t('matchDetails.completedUnits'), kind: 'total', value: stats.completedUnitsCount });
  if (stats.shotRecordsAvailable && stats.recordedShotsCount != null) rows.push({ key: 'recorded-shots', label: t('matchDetails.recordedShots'), kind: 'total', value: stats.recordedShotsCount });
  if (stats.shotRecordsAvailable && stats.shotStatistics?.balls_potted != null) rows.push({ key: 'recorded-balls', label: t('matchDetails.recordedBalls'), kind: 'total', value: stats.shotStatistics.balls_potted });
  return rows;
});

const hasStatistics = computed(() => comparisonStats.value.length > 0);
const historyIsLiveOnly = computed(() => match.value?.status !== 'in_progress'
  && headToHead.value.pagination.currentPage === 0
  && !headToHead.value.error
  && headToHead.value.items.length === 0
  && headToHead.value.totalMatches === 0);
let refreshTimer;

useLiveScoreSubscription(scoreCompetitionIds, {
  onScore: (event) => store.commit('liveDetail/PATCH_MATCH_SCORE', event),
  onReconnect: () => store.dispatch('liveDetail/refreshMatch', String(route.params.id)),
});

function competitionRoute(id, type, publicRoute = '') {
  if (publicRoute) return publicRoute;
  if (id == null) return null;
  return type === 'league' ? { name: 'league-details', params: { leagueId: id } } : { name: 'tournament-detail', params: { id } };
}

function playerRoute(player) {
  return player?.id == null ? null : { name: 'player-details', params: { id: player.id } };
}

function statusText(status) {
  const translation = t(`matchDetails.status.${status}`);
  return translation === `matchDetails.status.${status}` ? humanize(status) : translation;
}

function unitLabel(unit) {
  return unit.unit_type === 'frame' ? t('matchDetails.frame') : t('matchDetails.rack');
}

function unitWinner(unit) {
  if (unit.winner?.name) return unit.winner.name;
  if (String(unit.winner_id) === String(playerOne.value?.id)) return playerOne.value?.name || '';
  if (String(unit.winner_id) === String(playerTwo.value?.id)) return playerTwo.value?.name || '';
  return '';
}

function unitMatchScore(unit) {
  if (unit.status === 'in_progress') {
    if (scoreOne.value == null && scoreTwo.value == null) return '';
    return `${scoreOne.value ?? '—'} – ${scoreTwo.value ?? '—'}`;
  }
  if (unit.status !== 'completed') return '';
  const one = unit.number_of_units_player_1;
  const two = unit.number_of_units_player_2;
  if (one == null && two == null) return '';
  return `${one ?? '—'} – ${two ?? '—'}`;
}

function unitTime(unit) {
  const started = timeOnly(unit.started_at);
  const finished = timeOnly(unit.finished_at);
  return [started, finished].filter(Boolean).join(' – ');
}

function unitPoints(unit) {
  const isSnookerFrame = unit.unit_type === 'frame' && /snooker/i.test(match.value?.game || '');
  if (!isSnookerFrame || (unit.player_1_points == null && unit.player_2_points == null)) return '';
  return `${unit.player_1_points ?? '—'} – ${unit.player_2_points ?? '—'}`;
}

function toggleUnit(unit) {
  if (String(expandedUnitId.value) === String(unit.id)) {
    expandedUnitId.value = null;
    return;
  }
  expandedUnitId.value = unit.id;
  if (unit.shot_records_available === true) {
    store.dispatch('liveDetail/fetchGameLog', { id: String(route.params.id), unitId: unit.id });
  }
}

function retryGameLog() {
  if (expandedUnitId.value != null) {
    store.dispatch('liveDetail/fetchGameLog', { id: String(route.params.id), unitId: expandedUnitId.value });
  }
}

function loadMoreGameLog() {
  if (expandedUnitId.value != null) {
    store.dispatch('liveDetail/fetchGameLog', { id: String(route.params.id), unitId: expandedUnitId.value, append: true });
  }
}

function retryHeadToHead() {
  if (!historyIsLiveOnly.value) return;
  store.dispatch('liveDetail/fetchHeadToHead', { id: String(route.params.id) });
}

function loadMoreHeadToHead() {
  store.dispatch('liveDetail/fetchHeadToHead', { id: String(route.params.id), append: true });
}

function historyWinner(row) {
  if (String(row.winner_id) === String(row.playerOne?.id)) return row.playerOne?.name || '';
  if (String(row.winner_id) === String(row.playerTwo?.id)) return row.playerTwo?.name || '';
  return '';
}

function shotTypeLabel(type) {
  const translated = t(`matchDetails.shotTypes.${type}`);
  return translated === `matchDetails.shotTypes.${type}` ? humanize(type) : translated;
}

function shotResultLabel(result) {
  const translated = t(`matchDetails.shotResults.${result}`);
  return translated === `matchDetails.shotResults.${result}` ? humanize(result) : translated;
}

function setActiveSection(id) {
  activeSection.value = id;
}

function updateActiveSection() {
  const candidates = sectionLinks.value
    .map(({ id }) => ({ id, top: document.getElementById(id)?.getBoundingClientRect().top ?? Infinity }))
    .filter((section) => section.top <= 190)
    .sort((a, b) => b.top - a.top);
  if (candidates[0]) activeSection.value = candidates[0].id;
}

function retryMatch() {
  store.dispatch('liveDetail/fetchById', String(route.params.id));
}

function goToTournament() {
  const target = competitionTarget.value;
  if (target) router.push(target);
}

watch(() => route.params.id, (id) => {
  activeSection.value = 'racks-game-log';
  expandedUnitId.value = null;
  requestedHistoryFor.value = null;
  store.dispatch('liveDetail/fetchById', String(id));
}, { immediate: true });

watch(match, (current) => {
  if (!current || current.status !== 'in_progress' || requestedHistoryFor.value === String(current.id)) return;
  requestedHistoryFor.value = String(current.id);
  store.dispatch('liveDetail/fetchHeadToHead', { id: String(current.id) });
});

watch([() => route.params.id, () => match.value?.status, notFound], ([id, status, missing]) => {
  clearInterval(refreshTimer);
  if (id && status === 'in_progress' && !missing) {
    refreshTimer = setInterval(() => store.dispatch('liveDetail/refreshMatch', String(route.params.id)), 20000);
  }
}, { immediate: true });

onMounted(() => {
  window.addEventListener('scroll', updateActiveSection, { passive: true });
  updateActiveSection();
});
onBeforeUnmount(() => {
  clearInterval(refreshTimer);
  window.removeEventListener('scroll', updateActiveSection);
});
</script>

<template>
  <div class="ldetail-page">
    <CueArenaHeader v-model="search" prefix="ca" active-page="live" container-class="app-container" />

    <main>
      <section v-if="match" class="app-container ldetail-breadcrumb">
        <router-link to="/live">← {{ $t('live.details.back') }}</router-link>
        <div class="ldetail-breadcrumb__trail">
          <span>{{ statusLabel }}</span>
          <b>{{ match.name }}</b>
          <span v-if="detail?.roundNumber != null">{{ roundLabel() }}</span>
          <span v-if="detail?.table">{{ $t('common.labels.table') }} {{ detail.table }}</span>
        </div>
        <div class="ldetail-breadcrumb__meta">
          <em :class="`is-${match.status}`">{{ statusLabel }}</em>
          <b>{{ match.name }}</b>
          <span v-if="detail?.startedAt"><svg><use href="#i-calendar" /></svg>{{ matchDateTime(detail.startedAt) }}</span>
          <span v-if="detail?.venue?.city"><svg><use href="#i-pin" /></svg>{{ detail.venue.city }}</span>
        </div>
      </section>

      <section v-if="loading && !match" class="ldetail-state app-container" role="status">
        {{ $t('common.status.loading') }}
      </section>
      <section v-else-if="error || notFound" class="ldetail-state app-container" role="alert">
        <h1>{{ notFound ? $t('live.matchNotFound') : $t('live.matchLoadError') }}</h1>
        <p>{{ notFound ? $t('live.matchIdUnavailable') : error }}</p>
        <div class="ldetail-state__actions">
          <button v-if="error && !notFound" type="button" @click="retryMatch">{{ $t('common.actions.retry') }}</button>
          <button v-if="competitionId != null" type="button" @click="goToTournament">{{ $t('live.details.viewTournament') }}</button>
          <button type="button" @click="router.push('/live')">{{ $t('live.details.back') }}</button>
        </div>
      </section>

      <template v-else-if="match && detail">
        <section class="app-container ldetail-scoreboard" aria-labelledby="match-title">
          <div class="ldetail-scoreboard__inner">
            <header class="ldetail-scoreboard__context">
              <span class="ldetail-scoreboard__status" :class="`is-${match.status}`"><i></i>{{ statusLabel }}</span>
              <router-link v-if="competitionTarget" class="ldetail-scoreboard__competition" :to="competitionTarget">{{ match.name }}</router-link>
              <h1 id="match-title" class="ldetail-scoreboard__match-meta">
                <span v-if="match.competitionType">{{ $t(`matchDetails.competitionMatchLabels.${match.competitionType}`) }}</span>
                <span v-if="detail.matchNumber != null">{{ $t('matchDetails.match') }} #{{ detail.matchNumber }}</span>
                <span v-if="roundLabel()">{{ roundLabel() }}</span>
                <span v-if="match.game">{{ match.game }}</span>
                <span v-if="winConditionLabel">{{ winConditionLabel }}</span>
              </h1>
            </header>

            <article v-if="playerOne" class="ldetail-hero-player ldetail-hero-player--one">
              <router-link v-if="playerRoute(playerOne)" :to="playerRoute(playerOne)" class="ldetail-hero-player__link">
                <span class="ldetail-hero-player__portrait">
                  <img :src="playerOne.image || placeholderAvatar" :alt="''" />
                </span>
                <span class="ldetail-hero-player__copy">
                  <strong>{{ playerOne.name }}</strong>
                  <span v-if="playerOne.countryName" class="ldetail-hero-player__country"><span>{{ playerOne.flagEmoji }}</span>{{ playerOne.countryName }}</span>
                  <span v-if="String(winnerId) === String(playerOne.id)" class="ldetail-winner"><svg><use href="#i-trophy" /></svg>{{ $t('matchDetails.winner') }}</span>
                </span>
              </router-link>
              <div v-else class="ldetail-hero-player__link">
                <span class="ldetail-hero-player__portrait"><img :src="placeholderAvatar" alt="" /></span>
                <span class="ldetail-hero-player__copy"><strong>{{ playerOne.name }}</strong></span>
              </div>
            </article>

            <div class="ldetail-score" :class="{ 'is-winner-only': isWinnerOnly }" aria-live="polite">
              <template v-if="isWinnerOnly">
                <span class="ldetail-score__label">{{ $t('matchDetails.winnerRecorded') }}</span>
                <strong class="ldetail-score__winner">{{ winnerName || '—' }}</strong>
                <small>{{ $t('matchDetails.winnerOnly') }}</small>
              </template>
              <template v-else-if="scoreIsRecorded">
                <span class="ldetail-score__format">{{ winConditionLabel || $t('matchDetails.resultLabel') }}</span>
                <div class="ldetail-score__numbers">
                  <strong>{{ scoreOne ?? '—' }}</strong>
                  <i aria-hidden="true"></i>
                  <strong>{{ scoreTwo ?? '—' }}</strong>
                </div>
                <span class="ldetail-score__state"><i></i>{{ statusLabel }}</span>
              </template>
              <template v-else>
                <span class="ldetail-score__format">{{ winConditionLabel || $t('matchDetails.match') }}</span>
                <span class="ldetail-score__pending">{{ $t('matchDetails.noScore') }}</span>
                <span class="ldetail-score__state"><i></i>{{ statusLabel }}</span>
              </template>
            </div>

            <article v-if="playerTwo" class="ldetail-hero-player ldetail-hero-player--two">
              <router-link v-if="playerRoute(playerTwo)" :to="playerRoute(playerTwo)" class="ldetail-hero-player__link">
                <span class="ldetail-hero-player__portrait">
                  <img :src="playerTwo.image || placeholderAvatar" :alt="''" />
                </span>
                <span class="ldetail-hero-player__copy">
                  <strong>{{ playerTwo.name }}</strong>
                  <span v-if="playerTwo.countryName" class="ldetail-hero-player__country"><span>{{ playerTwo.flagEmoji }}</span>{{ playerTwo.countryName }}</span>
                  <span v-if="String(winnerId) === String(playerTwo.id)" class="ldetail-winner"><svg><use href="#i-trophy" /></svg>{{ $t('matchDetails.winner') }}</span>
                </span>
              </router-link>
              <div v-else class="ldetail-hero-player__link">
                <span class="ldetail-hero-player__portrait"><img :src="placeholderAvatar" alt="" /></span>
                <span class="ldetail-hero-player__copy"><strong>{{ playerTwo.name }}</strong></span>
              </div>
            </article>
          </div>
        </section>

        <section class="app-container ldetail-panel ldetail-information" aria-labelledby="match-information-title">
          <h2 id="match-information-title"><svg><use href="#i-calendar" /></svg>{{ $t('live.details.information') }}</h2>
          <dl class="ldetail-information__grid">
            <div v-for="(row, index) in matchInfoRows" :key="`${row.label}-${index}`" class="ldetail-information__item">
              <dt><span><svg><use :href="row.icon" /></svg></span>{{ row.label }}</dt>
              <dd>{{ row.value }}</dd>
            </div>
          </dl>
        </section>

        <nav class="app-container ldetail-tabs" :aria-label="$t('live.details.information')">
          <a v-for="section in sectionLinks" :key="section.id" :href="`#${section.id}`" :class="{ active: activeSection === section.id }" :aria-current="activeSection === section.id ? 'location' : undefined" @click="setActiveSection(section.id)">
            {{ section.label }}
          </a>
        </nav>

        <section id="racks-game-log" class="app-container ldetail-panel ldetail-racks" aria-labelledby="racks-title">
          <header class="ldetail-section-heading">
            <div>
              <h2 id="racks-title"><svg><use href="#i-live" /></svg>{{ $t('matchDetails.racksAndLog') }}</h2>
              <p v-if="units.length">{{ unitsSummary }}<span v-if="winConditionLabel"> · {{ winConditionLabel }}</span></p>
            </div>
          </header>

          <div v-if="units.length" class="ldetail-rack-list">
            <article v-for="unit in units" :key="unit.id" class="ldetail-rack-item" :class="{ 'is-expanded': String(expandedUnitId) === String(unit.id) }">
              <button class="ldetail-rack-row" type="button" :aria-expanded="String(expandedUnitId) === String(unit.id)" :aria-controls="`rack-log-${unit.id}`" @click="toggleUnit(unit)">
                <span class="ldetail-rack-row__number">{{ unit.unit_number }}</span>
                <span class="ldetail-rack-row__unit"><strong>{{ unitLabel(unit) }} {{ unit.unit_number }}</strong><small>{{ unitTime(unit) || '—' }}</small></span>
                <span class="ldetail-rack-row__cell"><small>{{ $t('matchDetails.breaker') }}</small><span>{{ unit.breaker?.name || '—' }}</span></span>
                <span class="ldetail-rack-row__cell"><small>{{ $t('matchDetails.unitWinner') }}</small><strong>{{ unitWinner(unit) || '—' }}</strong></span>
                <span class="ldetail-rack-row__cell ldetail-rack-row__score"><small>{{ $t('matchDetails.matchScore') }}</small><strong>{{ unitMatchScore(unit) || '—' }}</strong><small v-if="unitPoints(unit)">{{ $t('matchDetails.unitPoints') }} {{ unitPoints(unit) }}</small></span>
                <span class="ldetail-rack-row__status" :class="`is-${unit.status}`">{{ statusText(unit.status) }}</span>
                <svg class="ldetail-rack-row__chevron"><use href="#i-arrow" /></svg>
              </button>

              <div v-if="String(expandedUnitId) === String(unit.id)" :id="`rack-log-${unit.id}`" class="ldetail-game-log">
                <header class="ldetail-game-log__heading">
                  <div>
                    <h3>{{ unitLabel(unit) }} {{ unit.unit_number }} · {{ $t('matchDetails.shots') }}</h3>
                    <p v-if="unit.shot_records_available === true">{{ unit.shots_count ?? gameLog.items.length }} {{ $t('matchDetails.recorded') }}</p>
                  </div>
                </header>

                <p v-if="unit.shot_records_available !== true" class="ldetail-empty-note">{{ $t('matchDetails.noShotData') }}</p>
                <div v-else-if="gameLog.loading && !gameLog.items.length" class="ldetail-inline-state" role="status">{{ $t('live.loadingHistory') }}</div>
                <div v-else-if="gameLog.error && !gameLog.items.length" class="ldetail-inline-state" role="alert">
                  <p>{{ gameLog.error }}</p><button type="button" @click="retryGameLog">{{ $t('common.actions.retry') }}</button>
                </div>
                <template v-else>
                  <div v-if="gameLog.items.length" class="ldetail-shot-scroll" tabindex="0" :aria-label="$t('matchDetails.shots')">
                    <table class="ldetail-shot-table">
                      <thead><tr>
                        <th scope="col">{{ $t('matchDetails.shot') }}</th><th scope="col">{{ $t('matchDetails.player') }}</th><th scope="col">{{ $t('matchDetails.visit') }}</th><th scope="col">{{ $t('matchDetails.type') }}</th><th scope="col">{{ $t('matchDetails.result') }}</th><th scope="col">{{ $t('matchDetails.balls') }}</th><th scope="col">{{ $t('matchDetails.ballsPotted') }}</th><th scope="col">{{ $t('matchDetails.points') }}</th><th scope="col">{{ $t('matchDetails.foul') }}</th>
                      </tr></thead>
                      <tbody>
                        <tr v-for="shot in gameLog.items" :key="shot.id">
                          <td>{{ shot.shot_number ?? '—' }}</td>
                          <td>{{ shot.player?.name || '—' }}</td>
                          <td>{{ shot.visit_number ?? '—' }}</td>
                          <td><span class="ldetail-shot-type">{{ shotTypeLabel(shot.shot_type) }}</span></td>
                          <td>{{ shotResultLabel(shot.shot_result) }}</td>
                          <td><span v-if="shot.ball_types?.length" class="ldetail-ball-list"><i v-for="(ball, index) in shot.ball_types" :key="`${shot.id}-${ball}-${index}`">{{ ball }}</i></span><span v-else>—</span></td>
                          <td>{{ shot.balls_potted ?? '—' }}</td><td>{{ shot.points_awarded ?? '—' }}</td><td>{{ shot.is_foul ? $t('matchDetails.yes') : $t('matchDetails.no') }}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <p v-else class="ldetail-empty-note">{{ $t('matchDetails.noShotData') }}</p>
                  <div v-if="gameLog.error && gameLog.items.length" class="ldetail-inline-state" role="alert"><p>{{ gameLog.error }}</p><button type="button" @click="retryGameLog">{{ $t('common.actions.retry') }}</button></div>
                  <button v-if="gameLog.pagination.currentPage < gameLog.pagination.totalPages" class="ldetail-load-more" type="button" :disabled="gameLog.loadingMore" @click="loadMoreGameLog">{{ gameLog.loadingMore ? $t('live.loadingHistory') : $t('matchDetails.loadShots') }}</button>
                </template>
              </div>
            </article>
          </div>
          <p v-else class="ldetail-empty-note">{{ $t('matchDetails.noUnits') }}</p>
        </section>

        <section id="match-statistics" class="app-container ldetail-panel ldetail-statistics" aria-labelledby="statistics-title">
          <header class="ldetail-section-heading">
            <div><h2 id="statistics-title"><svg><use href="#i-trophy" /></svg>{{ $t('matchDetails.statistics') }}</h2></div>
            <span class="ldetail-data-note"><svg><use href="#i-live" /></svg>{{ $t('matchDetails.basedOnRecords') }}</span>
          </header>
          <div v-if="playerOne && playerTwo" class="ldetail-stats-players">
            <router-link v-if="playerRoute(playerOne)" :to="playerRoute(playerOne)"><img :src="playerOne.image || placeholderAvatar" alt="" /><strong>{{ playerOne.name }}</strong><span v-if="playerOne.countryName">{{ playerOne.flagEmoji }} {{ playerOne.countryName }}</span></router-link>
            <span class="ldetail-stats-players__versus">{{ $t('common.labels.versus') }}</span>
            <router-link v-if="playerRoute(playerTwo)" :to="playerRoute(playerTwo)"><img :src="playerTwo.image || placeholderAvatar" alt="" /><strong>{{ playerTwo.name }}</strong><span v-if="playerTwo.countryName">{{ playerTwo.flagEmoji }} {{ playerTwo.countryName }}</span></router-link>
          </div>
          <div v-if="hasStatistics" class="ldetail-stats-list">
            <div v-for="row in comparisonStats" :key="row.key" class="ldetail-stats-row" :class="`is-${row.kind}`">
              <template v-if="row.kind === 'comparison'">
                <strong class="ldetail-stats-row__value">{{ row.one ?? '—' }}</strong>
                <div class="ldetail-stats-row__label"><span>{{ row.label }}</span>
                  <div v-if="row.key === 'units-won'" class="ldetail-stat-bars" aria-hidden="true">
                    <i><b :style="{ width: `${row.total ? (row.one / row.total) * 100 : 0}%` }"></b></i><i><b :style="{ width: `${row.total ? (row.two / row.total) * 100 : 0}%` }"></b></i>
                  </div>
                </div>
                <strong class="ldetail-stats-row__value">{{ row.two ?? '—' }}</strong>
              </template>
              <template v-else><span></span><span class="ldetail-stats-row__total-label">{{ row.label }}</span><strong class="ldetail-stats-row__total">{{ row.value }}</strong></template>
            </div>
          </div>
          <p v-if="!hasStatistics" class="ldetail-availability">{{ $t('matchDetails.statisticsUnavailable') }}</p>
        </section>

        <section id="head-to-head" class="app-container ldetail-panel ldetail-head-to-head" aria-labelledby="head-to-head-title">
          <header class="ldetail-section-heading">
            <div><h2 id="head-to-head-title"><svg><use href="#i-trophy" /></svg>{{ $t('matchDetails.headToHead') }}</h2><p>{{ playerOne?.name }} <span>·</span> {{ playerTwo?.name }}</p></div>
            <span v-if="headToHead.totalMatches" class="ldetail-data-note">{{ $t('matchDetails.totalMatches', { count: headToHead.totalMatches }) }}</span>
          </header>
          <div v-if="historyIsLiveOnly" class="ldetail-inline-state">{{ $t('matchDetails.historyLiveOnly') }}</div>
          <div v-else-if="headToHead.loading && !headToHead.items.length" class="ldetail-inline-state" role="status">{{ $t('live.loadingHistory') }}</div>
          <div v-else-if="headToHead.error && !headToHead.items.length" class="ldetail-inline-state" role="alert">
            <p>{{ headToHead.notFound ? $t('matchDetails.historyUnavailable') : headToHead.error }}</p>
            <button v-if="!headToHead.notFound" type="button" @click="retryHeadToHead">{{ $t('common.actions.retry') }}</button>
          </div>
          <div v-else-if="headToHead.items.length" class="ldetail-h2h-list">
            <article v-for="row in headToHead.items" :key="row.matchId" class="ldetail-h2h-row">
              <time>{{ dateOnly(row.finished_at || row.competition.startDate) }}</time>
              <div class="ldetail-h2h-row__competition"><strong>{{ row.competition.name }}</strong><small>{{ row.competition.discipline }}<span v-if="row.round_number != null"> · {{ $t('matchDetails.round') }} {{ row.round_number }}</span></small></div>
              <div class="ldetail-h2h-row__players"><span>{{ row.playerOne?.name || '—' }}</span><small>{{ $t('common.labels.versus') }}</small><span>{{ row.playerTwo?.name || '—' }}</span></div>
              <strong v-if="row.score" class="ldetail-h2h-row__score">{{ row.score.player_1 ?? '—' }} – {{ row.score.player_2 ?? '—' }}</strong>
              <span v-else class="ldetail-h2h-row__winner">{{ $t('live.details.wonBy', { player: historyWinner(row) || '—' }) }}</span>
              <router-link v-if="competitionRoute(row.competition.id, row.competition.type)" :to="competitionRoute(row.competition.id, row.competition.type)">{{ $t('matchDetails.viewCompetition') }}</router-link>
            </article>
            <div v-if="headToHead.error" class="ldetail-inline-state" role="alert"><p>{{ headToHead.notFound ? $t('matchDetails.historyUnavailable') : headToHead.error }}</p><button v-if="!headToHead.notFound" type="button" @click="retryHeadToHead">{{ $t('common.actions.retry') }}</button></div>
            <button v-if="headToHead.pagination.currentPage < headToHead.pagination.totalPages" class="ldetail-load-more" type="button" :disabled="headToHead.loadingMore" @click="loadMoreHeadToHead">{{ headToHead.loadingMore ? $t('live.loadingHistory') : $t('matchDetails.loadMore') }}</button>
          </div>
          <div v-else-if="!headToHead.loading" class="ldetail-inline-state">{{ $t('matchDetails.noHistory') }}</div>
        </section>
      </template>
      <section v-else-if="match" class="app-container ldetail-empty"><h1>{{ match.name }}</h1><p>{{ $t('live.details.unavailablePlayers') }}</p></section>
    </main>

    <CueArenaFooter @notice="showNotice" />
    <CueArenaMobileNav />
    <AppToast :message="toast" show-icon />
  </div>
</template>
