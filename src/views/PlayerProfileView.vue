<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import AppToast from '../components/common/AppToast.vue';
import EmptyState from '../components/common/EmptyState.vue';
import CueArenaFooter from '../components/layout/CueArenaFooter.vue';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import CueArenaMobileNav from '../components/layout/CueArenaMobileNav.vue';
import PlayerHistoryScreen from '../components/players/PlayerHistoryScreen.vue';
import PlayerProfileHero from '../components/players/PlayerProfileHero.vue';
import PlayerProfileTabs from '../components/players/PlayerProfileTabs.vue';
import { useTimedNotice } from '../composables/useTimedNotice';
import { historySlotKey, isScheduledUpcomingMatch, matchDetailsRoute, matchOutcome, recordedMatchScore } from '../utils/playerHistory.js';
import '../assets/styles/player-details.css';

const route = useRoute();
const router = useRouter();
const store = useStore();
const { t, d, locale } = useI18n();
const search = ref('');
const { message: toast, showNotice } = useTimedNotice(2200);
const player = computed(() => store.getters['players/profile']);
const loading = computed(() => store.getters['players/profileLoading']);
const error = computed(() => store.getters['players/profileError']);
const notFound = computed(() => store.getters['players/profileNotFound']);
const validTabs = ['overview', 'matches', 'tournaments', 'leagues'];
const tab = computed(() => validTabs.includes(route.query.tab) ? route.query.tab : 'overview');
const isHistoryTab = computed(() => ['matches', 'tournaments', 'leagues'].includes(tab.value));
const historyKey = computed(() => historySlotKey('public', route.params.id));
const profileHistory = computed(() => store.getters['players/historyFor'](historyKey.value));
const profileSummary = computed(() => profileHistory.value.summary);
const summaryLoading = computed(() => profileHistory.value.summaryLoading);
const summaryError = computed(() => profileHistory.value.summaryError);
const summaryLoaded = computed(() => profileHistory.value.summaryLoaded);
const recentMatchesPage = computed(() => profileHistory.value.overviewRecentMatches);
const upcomingMatchesPage = computed(() => profileHistory.value.overviewUpcomingMatches);
const recentHighlights = computed(() => recentMatchesPage.value.items
  .filter((match) => matchOutcome(match, player.value?.id))
  .slice(0, 4));
const scheduledUpcomingMatches = computed(() => upcomingMatchesPage.value.items
  .filter(isScheduledUpcomingMatch)
  .slice(0, 4));
const displayPlayer = computed(() => {
  if (!player.value || !summaryLoaded.value || !profileSummary.value) return player.value;
  return {
    ...player.value,
    tournaments: profileSummary.value.tournaments.joined,
    leagues: profileSummary.value.leagues.joined,
    wins: profileSummary.value.matches.wins,
    losses: profileSummary.value.matches.losses,
  };
});

function loadProfile() {
  store.dispatch('players/fetchProfile', String(route.params.id));
}
function displayValue(value) { return value == null || value === '' ? '—' : value; }
function formatPercent(value) {
  const percent = Number(value);
  if (value == null || value === '' || !Number.isFinite(percent)) return '—';
  const numberLocale = locale.value === 'ar' ? 'ar-OM' : 'en-OM';
  return `${new Intl.NumberFormat(numberLocale, { maximumFractionDigits: 1 }).format(percent)}%`;
}
function formatMatchDate(value, timeZone) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(locale.value === 'ar' ? 'ar-OM' : 'en-OM', {
      dateStyle: 'medium',
      timeStyle: 'short',
      ...(timeZone ? { timeZone } : {}),
    }).format(date);
  } catch {
    return d(date, 'short');
  }
}
function retrySummary() {
  store.dispatch('players/fetchHistorySummary', { context: 'public', playerId: String(route.params.id) });
}
function loadOverviewUpcomingMatches(playerId) {
  store.dispatch('players/fetchProfileOverviewMatches', { playerId, filter: 'upcoming' }).catch(() => {});
}
function loadOverviewData(playerId) {
  if (!playerId) return;
  store.dispatch('players/fetchHistorySummary', { context: 'public', playerId: String(playerId) })
    .then((summary) => {
      if (summary) store.dispatch('players/fetchProfileRecentMatches', { playerId: String(playerId), summary }).catch(() => {});
    });
  loadOverviewUpcomingMatches(String(playerId));
}
function retryRecentMatches() {
  if (summaryLoaded.value && profileSummary.value) {
    store.dispatch('players/fetchProfileRecentMatches', { playerId: String(route.params.id), summary: profileSummary.value }).catch(() => {});
  } else {
    retrySummary();
  }
}
function retryUpcomingMatches() {
  store.dispatch('players/fetchProfileOverviewMatches', { playerId: String(route.params.id), filter: 'upcoming' }).catch(() => {});
}
function openMatch(match) {
  const target = matchDetailsRoute(match?.id);
  if (target) router.push(target);
}
function winnerName(match) {
  if (match.winnerId == null) return '';
  if (String(match.winnerId) === String(player.value?.id)) return player.value?.name || '';
  if (match.opponent?.id != null && String(match.winnerId) === String(match.opponent.id)) return match.opponent.name || '';
  return '';
}
function selectTab(value) { router.replace({ query: { ...route.query, tab: value === 'overview' ? undefined : value } }); }
watch(() => route.params.id, (id) => {
  loadProfile();
  if (tab.value === 'overview') loadOverviewData(id);
}, { immediate: true });
watch(tab, (value) => {
  if (value === 'overview') loadOverviewData(route.params.id);
});
</script>

<template>
  <div class="pd-page app-page">
    <CueArenaHeader v-model="search" prefix="ca" active-page="players" container-class="app-container" />
    <main>
      <section v-if="loading" class="pd-state pd-shell" role="status">{{ t('playerDetails.loading') }}</section>
      <section v-else-if="error" class="pd-state pd-shell"><h1>{{ t('playerDetails.loadError') }}</h1><p>{{ error }}</p><button type="button" @click="loadProfile">{{ t('common.actions.retry') }}</button></section>
      <section v-else-if="notFound || !player" class="pd-state pd-shell"><h1>{{ t('playerDetails.notFound') }}</h1><p>{{ t('playerDetails.notFoundHelp') }}</p><router-link to="/players">{{ t('playerDetails.back') }}</router-link></section>
      <template v-else-if="isHistoryTab">
        <PlayerHistoryScreen context="public" :player="player" />
      </template>
      <template v-else>
        <PlayerProfileHero :player="displayPlayer" />
        <PlayerProfileTabs :active="tab" @select="selectTab" />
        <div class="pd-shell pd-content">
          <section v-if="tab === 'overview'" class="pd-overview">
            <article class="pd-panel pd-key-stats">
              <header><h2>{{ t('playerDetails.keyStatistics') }}</h2><button type="button" @click="selectTab('matches')">{{ t('playerDetails.viewAllMatches') }} <svg class="pd-icon pd-directional"><use href="#i-arrow" /></svg></button></header>
              <p v-if="summaryLoading" class="pd-data-state" role="status">{{ t('playerDetails.loadingStatistics') }}</p>
              <EmptyState v-else-if="summaryError" density="compact" icon="org-info" :title="t('playerDetails.statisticsError')" :description="summaryError" :action-label="t('common.actions.retry')" @action="retrySummary" />
              <div class="pd-stat-cards" :aria-busy="summaryLoading">
                <article><svg class="pd-icon pd-stat-icon--gold"><use href="#h-trophy" /></svg><b>{{ displayValue(summaryLoaded ? profileSummary?.tournaments.joined : null) }}</b><span>{{ t('playerDetails.tournamentsJoined') }}</span></article>
                <article><svg class="pd-icon pd-stat-icon--red"><use href="#i-bars" /></svg><b>{{ displayValue(summaryLoaded ? profileSummary?.leagues.joined : null) }}</b><span>{{ t('playerDetails.leaguesJoined') }}</span></article>
                <article><svg class="pd-icon pd-stat-icon--green"><path d="m3 17 6-6 4 3 8-9M15 5h6v6" /></svg><b>{{ displayValue(summaryLoaded ? profileSummary?.matches.total : null) }}</b><span>{{ t('playerDetails.totalMatches') }}</span></article>
                <article><svg class="pd-icon pd-stat-icon--cyan"><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="3" /><path d="m12 12 7-7" /></svg><b>{{ summaryLoaded ? formatPercent(profileSummary?.matches.winRate) : '—' }}</b><span>{{ t('playerDetails.winRate') }}</span></article>
              </div>
              <section class="pd-recent-form" :aria-label="t('playerDetails.recentForm')">
                <h3>{{ t('playerDetails.recentForm') }}</h3>
                <p v-if="summaryLoading" class="pd-data-state" role="status">{{ t('playerDetails.loadingStatistics') }}</p>
                <div v-else-if="summaryLoaded && profileSummary?.matches.recentForm.length" class="pd-recent-form__results">
                  <b v-for="(result, index) in profileSummary.matches.recentForm" :key="`${index}-${result}`" :class="['pd-result', result === 'W' ? 'is-win' : 'is-loss']" :aria-label="t(result === 'W' ? 'playerDetails.winOutcome' : 'playerDetails.lossOutcome')">{{ result }}</b>
                </div>
                <EmptyState v-else-if="summaryLoaded && !summaryError" density="inline" icon="org-info" :title="t('playerDetails.noRecentForm')" />
              </section>
              <div v-if="summaryLoaded && profileSummary?.leagues.currentPosition != null" class="pd-league-position">
                <span>{{ t('playerDetails.bestLeaguePosition') }}</span>
                <strong><bdi dir="ltr">#{{ profileSummary.leagues.currentPosition }}</bdi></strong>
                <small v-if="profileSummary.leagues.currentPositionLeagues.length"><bdi dir="auto">{{ profileSummary.leagues.currentPositionLeagues.map((league) => league.competitionName).filter(Boolean).join(', ') }}</bdi></small>
              </div>
            </article>
            <article class="pd-panel pd-upcoming">
              <header><h2>{{ t('playerDetails.upcomingMatches') }}</h2></header>
              <p v-if="upcomingMatchesPage.loading && !upcomingMatchesPage.items.length" class="pd-data-state" role="status">{{ t('playerDetails.loadingMatches') }}</p>
              <EmptyState v-else-if="upcomingMatchesPage.error && !upcomingMatchesPage.items.length" density="compact" icon="org-info" :title="t('playerDetails.matchesError')" :description="upcomingMatchesPage.error" :action-label="t('common.actions.retry')" @action="retryUpcomingMatches" />
              <EmptyState v-else-if="!scheduledUpcomingMatches.length" density="inline" icon="org-calendar" :title="t('playerDetails.noScheduledMatches')" />
              <div v-else class="pd-upcoming-list" :aria-busy="upcomingMatchesPage.loading">
                <button v-for="match in scheduledUpcomingMatches" :key="match.id" type="button" class="pd-upcoming-row" @click="openMatch(match)">
                  <time :datetime="match.scheduledAt">{{ formatMatchDate(match.scheduledAt, match.competition.timezone) }}</time>
                  <bdi class="pd-upcoming-row__competition" dir="auto">{{ match.competition.name || t('playerDetails.competition') }}</bdi>
                  <span class="pd-upcoming-row__opponent"><svg class="pd-icon"><use href="#i-user" /></svg><bdi dir="auto">{{ match.opponent?.name || t('playerHistory.opponentTbd') }}</bdi></span>
                  <svg class="pd-icon pd-directional"><use href="#i-arrow" /></svg>
                </button>
              </div>
            </article>
            <article class="pd-panel pd-highlights">
              <header><h2>{{ t('playerDetails.recentHighlights') }}</h2><button type="button" @click="selectTab('matches')">{{ t('playerDetails.viewAllMatches') }} <svg class="pd-icon pd-directional"><use href="#i-arrow" /></svg></button></header>
              <p v-if="summaryLoading || (recentMatchesPage.loading && !recentMatchesPage.items.length)" class="pd-data-state" role="status">{{ t('playerDetails.loadingMatches') }}</p>
              <EmptyState v-else-if="summaryError" density="compact" icon="org-info" :title="t('playerDetails.matchesError')" :description="summaryError" :action-label="t('common.actions.retry')" @action="retrySummary" />
              <EmptyState v-else-if="recentMatchesPage.error && !recentMatchesPage.items.length" density="compact" icon="org-info" :title="t('playerDetails.matchesError')" :description="recentMatchesPage.error" :action-label="t('common.actions.retry')" @action="retryRecentMatches" />
              <div v-else-if="recentHighlights.length" class="pd-highlights__list" :aria-busy="recentMatchesPage.loading">
                <button v-for="match in recentHighlights" :key="match.id" class="pd-highlight-row" type="button" :aria-label="t('playerDetails.openMatch', { name: match.competition.name || t('playerDetails.competition') })" @click="openMatch(match)">
                  <time :datetime="match.finishedAt || match.startedAt || match.scheduledAt">{{ formatMatchDate(match.finishedAt || match.startedAt || match.scheduledAt, match.competition.timezone) }}</time>
                  <bdi class="pd-highlight-event" dir="auto">{{ match.competition.name || t('playerDetails.competition') }}</bdi>
                  <span class="pd-vs">{{ t('playerDetails.vs') }}</span>
                  <span v-if="match.opponent?.countryCode" :class="['flag', `flag--${match.opponent.countryCode}`]" role="img" :aria-label="match.opponent.country || match.opponent.countryCode"></span>
                  <bdi class="pd-highlight-opponent" dir="auto">{{ match.opponent?.name || t('playerHistory.opponentTbd') }}</bdi>
                  <b :class="['pd-result', matchOutcome(match, player.id) === 'win' ? 'is-win' : 'is-loss']">{{ matchOutcome(match, player.id) === 'win' ? 'W' : 'L' }}</b>
                  <bdi class="pd-highlight-score" dir="auto">{{ recordedMatchScore(match) || (match.resultType === 'winner_only' && winnerName(match) ? t('playerHistory.winnerRecorded', { name: winnerName(match) }) : '—') }}</bdi>
                  <svg class="pd-icon pd-directional"><use href="#i-arrow" /></svg>
                </button>
              </div>
              <EmptyState v-else-if="!recentMatchesPage.loading" density="inline" icon="org-info" :title="t('playerDetails.emptyHighlights')" />
            </article>
          </section>
        </div>
      </template>
    </main>
    <CueArenaFooter @notice="showNotice" />
    <CueArenaMobileNav />
    <AppToast :message="toast" show-icon />
  </div>
</template>
