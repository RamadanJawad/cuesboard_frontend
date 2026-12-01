<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import AppToast from '../components/common/AppToast.vue';
import EmptyState from '../components/common/EmptyState.vue';
import CueArenaFooter from '../components/layout/CueArenaFooter.vue';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import CueArenaMobileNav from '../components/layout/CueArenaMobileNav.vue';
import { useTimedNotice } from '../composables/useTimedNotice';
import { useLiveScoreSubscription } from '../composables/useLiveScoreSubscription.js';
import { liveMatchRoute, tournamentDetailsRoute } from '../utils/liveRoutes.js';
import '../assets/styles/live.css';

const store = useStore();
const { locale, t } = useI18n();
const search = ref('');
const siteSearch = ref('');
const selectedDiscipline = ref('');
const selectedSort = ref('starts_at');
const selectedCountry = ref('');
const clockNow = ref(Date.now());
const { message: toast, showNotice: announce } = useTimedNotice(2600);

const disciplines = [
  { value: '', label: 'allDisciplines' },
  { value: '8-Ball (Eight Ball)', label: 'eightBall' },
  { value: '9-Ball', label: 'nineBall' },
  { value: '10-Ball', label: 'tenBall' },
  { value: 'Blackball', label: 'blackball' },
  { value: 'Snooker', label: 'snooker' },
];
const sorts = ['starts_at', 'participants', 'name'];
const items = computed(() => store.state.live.items);
const pagination = computed(() => store.state.live.pagination);
const loading = computed(() => store.state.live.loading);
const loadingMore = computed(() => store.state.live.loadingMore);
const error = computed(() => store.state.live.error);
const errorPage = computed(() => store.state.live.errorPage);
const countries = computed(() => store.getters['countries/items']);
const countryLoading = computed(() => store.getters['countries/loading']);
const countryError = computed(() => store.getters['countries/error']);
const canLoadMore = computed(() => pagination.value.currentPage < pagination.value.totalPages);
const scoreCompetitionIds = computed(() => items.value.map((item) => item.competitionId).filter((id) => id != null));

let searchTimer;
let refreshTimer;

function filters() {
  return {
    query: search.value.trim(),
    discipline: selectedDiscipline.value,
    country: selectedCountry.value,
    sort: selectedSort.value,
  };
}

function loadFirstPage() {
  clearTimeout(searchTimer);
  store.dispatch('live/fetch', { filters: filters() });
}

watch([selectedDiscipline, selectedSort, selectedCountry], loadFirstPage);
watch(search, () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadFirstPage, 300);
});

function locationLabel(item) {
  const country = countries.value.find((row) => row.iso2.toLowerCase() === item.country);
  return [item.city, country?.name || item.country.toUpperCase()].filter(Boolean).join(', ');
}

function tournamentRoute(tournament) {
  return tournamentDetailsRoute(tournament);
}

function matchRoute(match, tournament) {
  return liveMatchRoute(match, tournament.competitionId);
}

function liveMatchesLabel(tournament) {
  const count = Number(tournament.liveMatchesCount) || 0;
  return t(count === 1 ? 'live.match.liveMatch' : 'live.match.liveMatches', { count });
}

function loadMoreCompetitions() {
  if (!loadingMore.value && canLoadMore.value) store.dispatch('live/fetch', { filters: filters(), append: true });
}

function matchState(tournament) {
  return store.state.live.competitionMatches[String(tournament.competitionId)] || null;
}

function matchesFor(tournament) {
  return matchState(tournament)?.items || tournament.liveMatches || [];
}

function competitionHasMore(tournament) {
  const state = matchState(tournament);
  return state
    ? state.pagination.currentPage < state.pagination.totalPages
    : tournament.hasMoreLiveMatches;
}

function loadMoreMatches(tournament) {
  if (matchState(tournament)?.loading) return;
  store.dispatch('live/fetchCompetitionMatches', { competitionId: tournament.competitionId });
}

function retry() {
  if (errorPage.value != null) {
    store.dispatch('live/fetch', { filters: filters(), append: true });
  } else if (items.value.length && pagination.value.currentPage > 0) {
    store.dispatch('live/refresh', { filters: filters() });
  } else {
    loadFirstPage();
  }
}

function clearFilters() {
  search.value = '';
  selectedDiscipline.value = '';
  selectedCountry.value = '';
  selectedSort.value = 'starts_at';
}

function roundLabel(match) {
  const roundNumber = match.match.roundNumber;
  const rawRoundType = String(match.match.roundType || '').trim();
  const roundTypeKey = `tournamentDesign.rounds.${rawRoundType.toLowerCase().replaceAll(' ', '_')}`;
  const translatedRoundType = rawRoundType ? t(roundTypeKey) : '';
  const roundType = translatedRoundType && translatedRoundType !== roundTypeKey
    ? translatedRoundType
    : rawRoundType
    .split(/[_-]+/)
    .filter(Boolean)
    .map((part) => `${part.charAt(0).toLocaleUpperCase(locale.value)}${part.slice(1)}`)
    .join(' ');
  return [roundNumber != null ? `${t('live.match.round')} ${roundNumber}` : '', roundType].filter(Boolean).join(' · ');
}

function winCondition(match) {
  const condition = match.match.winCondition;
  if (condition.type === 'race_to' && condition.raceTo != null) return t('live.details.raceTo', { count: condition.raceTo });
  if (condition.type === 'best_of' && condition.bestOf != null) return t('live.details.bestOf', { count: condition.bestOf });
  return '';
}

function tableLabel(match) {
  const value = String(match.match.table || '').trim();
  if (!value) return '';
  return /^table\b/i.test(value) ? value : `${t('live.match.table')} ${value}`;
}

function startedAgo(match) {
  if (!match.match.startedAt) return '';
  const startedAt = Date.parse(match.match.startedAt);
  if (!Number.isFinite(startedAt) || startedAt > clockNow.value) return '';
  const elapsedMinutes = Math.floor((clockNow.value - startedAt) / 60000);
  if (elapsedMinutes < 1) return t('live.match.startedJustNow');
  if (elapsedMinutes < 60) return t('live.match.startedMinutesAgo', { count: elapsedMinutes });
  const elapsedHours = Math.floor(elapsedMinutes / 60);
  if (elapsedHours < 24) return t('live.match.startedHoursAgo', { count: elapsedHours });
  return t('live.match.startedDaysAgo', { count: Math.floor(elapsedHours / 24) });
}

function retryCompetitionMatches(tournament) {
  loadMoreMatches(tournament);
}

useLiveScoreSubscription(scoreCompetitionIds, {
  onScore: (event) => store.commit('live/PATCH_MATCH_SCORE', event),
  onReconnect: () => store.dispatch('live/refreshVisibleScores'),
});

onMounted(() => {
  loadFirstPage();
  store.dispatch('countries/fetch').catch(() => {});
  refreshTimer = setInterval(() => {
    clockNow.value = Date.now();
    if (!loading.value && !loadingMore.value) store.dispatch('live/refresh', { filters: filters() });
  }, 30000);
});

onBeforeUnmount(() => {
  clearTimeout(searchTimer);
  clearInterval(refreshTimer);
});
</script>

<template>
  <div class="live-page">
    <CueArenaHeader v-model="siteSearch" prefix="ca" active-page="live" container-class="app-container" />

    <main id="top">
      <section class="ca-hero" aria-labelledby="live-page-title">
        <div class="app-container ca-hero__inner">
          <div class="ca-hero__copy">
            <span>{{ $t('live.hero.kicker') }}</span>
            <h1 id="live-page-title">{{ $t('live.hero.title') }} <b>{{ $t('live.hero.accent') }}</b></h1>
            <p>{{ $t('live.hero.subtitle') }}</p>
          </div>
          <div class="ca-hero__statement"><i></i>{{ $t('live.hero.statement') }}</div>
        </div>
      </section>

      <section class="app-container ca-browser" :aria-label="$t('live.listingLabel')">
        <div class="ca-toolbar">
          <label class="ca-toolbar__search">
            <svg aria-hidden="true" viewBox="0 0 20 20"><circle cx="8.8" cy="8.8" r="5.6"/><path d="m13 13 4 4"/></svg>
            <input v-model="search" type="search" :placeholder="$t('live.filters.search')" :aria-label="$t('live.filters.search')" autocomplete="off">
          </label>

          <label class="ca-toolbar__select">
            <svg aria-hidden="true" viewBox="0 0 20 20"><path d="M4 16V6m0 0L2 8m2-2 2 2M10 16V4m0 0L8 6m2-2 2 2M16 16V9m0 0-2 2m2-2 2 2"/></svg>
            <span class="sr-only">{{ $t('live.filters.discipline') }}</span>
            <select v-model="selectedDiscipline" :aria-label="$t('live.filters.discipline')">
              <option v-for="discipline in disciplines" :key="discipline.value || 'all'" :value="discipline.value">{{ $t(`live.filters.${discipline.label}`) }}</option>
            </select>
            <span class="ca-toolbar__chevron" aria-hidden="true">⌄</span>
          </label>

          <label class="ca-toolbar__select ca-toolbar__country">
            <svg aria-hidden="true" viewBox="0 0 20 20"><circle cx="10" cy="10" r="7.5"/><path d="M2.8 10h14.4M10 2.5c2 2.1 3 4.6 3 7.5s-1 5.4-3 7.5c-2-2.1-3-4.6-3-7.5s1-5.4 3-7.5Z"/></svg>
            <span class="sr-only">{{ $t('live.filters.country') }}</span>
            <select v-model="selectedCountry" :disabled="countryLoading || Boolean(countryError) || !countries.length" :aria-label="$t('live.filters.country')">
              <option value="">{{ $t('live.filters.allCountries') }}</option>
              <option v-for="country in countries" :key="country.iso2" :value="country.iso2.toUpperCase()">{{ country.flagEmoji ? `${country.flagEmoji} ` : '' }}{{ country.name }}</option>
            </select>
            <span class="ca-toolbar__chevron" aria-hidden="true">⌄</span>
          </label>

          <div class="ca-toolbar__sort">
            <span>{{ $t('live.filters.sort') }}</span>
            <label class="ca-toolbar__select">
              <select v-model="selectedSort" :aria-label="$t('live.filters.sort')">
                <option v-for="sort in sorts" :key="sort" :value="sort">{{ $t(`live.filters.${sort}`) }}</option>
              </select>
              <span class="ca-toolbar__chevron" aria-hidden="true">⌄</span>
            </label>
          </div>
        </div>

        <p v-if="countryError" class="ca-country-error" role="alert">{{ $t('live.filters.countryUnavailable') }}</p>

        <div v-if="loading && !items.length" class="ca-state" role="status">
          <EmptyState density="compact" icon="i-clock" :title="$t('live.loading')" />
        </div>
        <div v-else-if="error && !items.length" class="ca-state" role="alert">
          <EmptyState density="compact" icon="i-info" :title="$t('live.errorTitle')" :description="error" :action-label="$t('common.actions.retry')" @action="retry" />
        </div>
        <div v-else-if="items.length" class="ca-groups">
          <article v-for="tournament in items" :key="tournament.competitionId" class="ca-card">
            <header class="ca-tournament-header">
              <div class="ca-tournament-cover">
                <img v-if="tournament.image" :src="tournament.image" :alt="''">
                <svg v-else aria-hidden="true" viewBox="0 0 40 40"><circle cx="20" cy="20" r="14"/><path d="M10 10 30 30M30 10 10 30"/><circle cx="20" cy="20" r="4"/></svg>
              </div>
              <div class="ca-tournament-info">
                <div class="ca-tournament-title-line">
                  <h2><bdi dir="auto">{{ tournament.name }}</bdi></h2>
                  <span class="ca-live-count"><i></i>{{ liveMatchesLabel(tournament) }}</span>
                </div>
                <p class="ca-tournament-meta">
                  <span v-if="tournament.game">{{ tournament.game }}</span>
                  <span v-if="tournament.city || tournament.country">{{ locationLabel(tournament) }}</span>
                  <span v-if="tournament.organizer"><bdi dir="auto">{{ tournament.organizer }}</bdi></span>
                </p>
              </div>
              <router-link v-if="tournamentRoute(tournament)" class="ca-tournament-action" :to="tournamentRoute(tournament)">
                {{ $t('live.match.viewTournament') }}
                <svg aria-hidden="true" viewBox="0 0 20 20"><path d="M4 10h12m-5-5 5 5-5 5"/></svg>
              </router-link>
            </header>

            <div class="ca-match-table" role="table" :aria-label="$t('live.match.matchesFor', { tournament: tournament.name })">
              <div class="ca-match-table__head" role="row">
                <span role="columnheader">{{ $t('live.match.matchRound') }}</span>
                <span role="columnheader">{{ $t('live.match.playerOne') }}</span>
                <span role="columnheader">{{ $t('live.match.score') }}</span>
                <span role="columnheader">{{ $t('live.match.playerTwo') }}</span>
                <span role="columnheader">{{ $t('live.match.status') }}</span>
                <span role="columnheader" class="sr-only">{{ $t('live.match.action') }}</span>
              </div>
              <div v-for="match in matchesFor(tournament)" :key="match.id" class="ca-match-table__body" role="rowgroup">
                <router-link v-if="matchRoute(match, tournament)" class="ca-match-row" role="row" :to="matchRoute(match, tournament)" :aria-label="$t('live.match.openMatch', { number: match.match.matchNumber ?? '—' })">
                  <span class="ca-match-context" role="cell">
                    <strong class="ca-match-number">{{ match.match.matchNumber == null ? '—' : `#${match.match.matchNumber}` }}</strong>
                    <span class="ca-match-context__copy">
                      <b>{{ roundLabel(match) || $t('live.match.roundTbc') }}</b>
                      <small>{{ [tableLabel(match), winCondition(match)].filter(Boolean).join(' · ') }}</small>
                    </span>
                  </span>

                  <span class="ca-player ca-player--one" role="cell">
                    <img v-if="match.match.players[0]?.image" :src="match.match.players[0].image" alt="">
                    <span v-else class="ca-player__placeholder" aria-hidden="true"><svg viewBox="0 0 20 20"><circle cx="10" cy="6.4" r="3.1"/><path d="M3.8 17c.3-3.7 2.5-5.6 6.2-5.6s5.9 1.9 6.2 5.6"/></svg></span>
                    <span class="ca-player__country" :aria-label="match.match.players[0]?.countryName || match.match.players[0]?.country || ''">
                      <span v-if="match.match.players[0]?.flagEmoji" aria-hidden="true">{{ match.match.players[0].flagEmoji }}</span>
                      <small v-else-if="match.match.players[0]?.country">{{ match.match.players[0].country.toUpperCase() }}</small>
                    </span>
                    <bdi class="ca-player__name" dir="auto">{{ match.match.players[0]?.name || '—' }}</bdi>
                  </span>

                  <span class="ca-score" role="cell" dir="ltr">
                    <b>{{ match.match.score.playerOne ?? '—' }}</b>
                    <i aria-hidden="true">–</i>
                    <b>{{ match.match.score.playerTwo ?? '—' }}</b>
                  </span>

                  <span class="ca-player ca-player--two" role="cell">
                    <img v-if="match.match.players[1]?.image" :src="match.match.players[1].image" alt="">
                    <span v-else class="ca-player__placeholder" aria-hidden="true"><svg viewBox="0 0 20 20"><circle cx="10" cy="6.4" r="3.1"/><path d="M3.8 17c.3-3.7 2.5-5.6 6.2-5.6s5.9 1.9 6.2 5.6"/></svg></span>
                    <span class="ca-player__country" :aria-label="match.match.players[1]?.countryName || match.match.players[1]?.country || ''">
                      <span v-if="match.match.players[1]?.flagEmoji" aria-hidden="true">{{ match.match.players[1].flagEmoji }}</span>
                      <small v-else-if="match.match.players[1]?.country">{{ match.match.players[1].country.toUpperCase() }}</small>
                    </span>
                    <bdi class="ca-player__name" dir="auto">{{ match.match.players[1]?.name || '—' }}</bdi>
                  </span>

                  <span class="ca-match-status" role="cell">
                    <span v-if="match.status === 'in_progress'" class="ca-live-label"><i></i>{{ $t('live.match.live') }}</span>
                    <span v-else class="ca-live-label ca-live-label--muted">{{ match.status || '—' }}</span>
                    <small v-if="startedAgo(match)">{{ startedAgo(match) }}</small>
                  </span>

                  <span class="ca-match-action" role="cell" aria-hidden="true">
                    <svg viewBox="0 0 20 20"><path d="m7 4 6 6-6 6"/></svg>
                  </span>
                </router-link>
              </div>
            </div>

            <div v-if="matchState(tournament)?.error" class="ca-match-load-error" role="alert">
              <span>{{ $t('live.match.moreMatchesError') }}</span>
              <button type="button" @click="retryCompetitionMatches(tournament)">{{ $t('common.actions.retry') }}</button>
            </div>
            <footer v-if="competitionHasMore(tournament)" class="ca-competition-footer">
              <button type="button" :disabled="matchState(tournament)?.loading" @click="loadMoreMatches(tournament)">
                <span v-if="matchState(tournament)?.loading" class="ca-spinner" aria-hidden="true"></span>
                {{ matchState(tournament)?.loading ? $t('live.match.loadingMatches') : $t('live.match.viewAllMatches') }}
                <small>{{ $t('live.match.matchCountOf', { shown: matchesFor(tournament).length, total: tournament.liveMatchesCount }) }}</small>
                <svg aria-hidden="true" viewBox="0 0 20 20"><path d="M4 10h12m-5-5 5 5-5 5"/></svg>
              </button>
            </footer>
          </article>
        </div>
        <div v-else-if="!loading" class="ca-state ca-state--empty">
          <EmptyState density="section" icon="i-clock" :title="$t('live.empty')" :description="$t('live.emptyHelp')" :action-label="$t('live.clearFilters')" @action="clearFilters" />
        </div>

        <div v-if="error && items.length && errorPage == null" class="ca-inline-error" role="alert">
          <span>{{ $t('live.errorTitle') }}: {{ error }}</span>
          <button type="button" @click="retry">{{ $t('common.actions.retry') }}</button>
        </div>
        <div v-if="!loading && items.length && canLoadMore" class="ca-results">
          <span>{{ $t('live.showing', { shown: items.length, total: pagination.total }) }}</span>
          <button type="button" :disabled="loadingMore" @click="loadMoreCompetitions">
            {{ loadingMore ? $t('live.loadingMore') : $t('common.actions.loadMore') }}
            <span v-if="loadingMore" class="ca-spinner" aria-hidden="true"></span>
            <svg v-else aria-hidden="true" viewBox="0 0 20 20"><path d="m5 8 5 5 5-5"/></svg>
          </button>
        </div>
        <div v-if="errorPage != null" class="ca-inline-error" role="alert">
          <span>{{ $t('live.errorTitle') }} ({{ errorPage }})</span>
          <button type="button" @click="retry">{{ $t('common.actions.retry') }}</button>
        </div>
      </section>
    </main>

    <CueArenaFooter @notice="announce" />
    <CueArenaMobileNav />
    <AppToast :message="toast" show-icon />
  </div>
</template>
