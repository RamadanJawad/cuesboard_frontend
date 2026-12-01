<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import AppToast from '../components/common/AppToast.vue';
import CueArenaFooter from '../components/layout/CueArenaFooter.vue';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import CueArenaMobileNav from '../components/layout/CueArenaMobileNav.vue';
import PlayerAccountNav from '../components/players/PlayerAccountNav.vue';
import PlayerHistoryScreen from '../components/players/PlayerHistoryScreen.vue';
import { registrationStatuses } from '../constants/registrationStatuses.js';
import { useTimedNotice } from '../composables/useTimedNotice';
import CompetitionProcessStatus from '../components/common/CompetitionProcessStatus.vue';
import { competitionDetailsRoute, historySlotKey, matchDateValue, matchOutcome, recordedMatchScore } from '../utils/playerHistory.js';
import { formatBilliardsRanking } from '../utils/playerRankings.js';
import '../assets/styles/player-dashboard.css';

const route = useRoute();
const router = useRouter();
const store = useStore();
const { t, d, locale } = useI18n();
const { message: toast, showNotice } = useTimedNotice(2200);
const search = ref('');
const dashboard = computed(() => store.getters['players/dashboard']);
const ownerHistory = computed(() => store.getters['players/historyFor'](historySlotKey('owner')));
const activitySummary = computed(() => ownerHistory.value.summary);
const activityLoading = computed(() => ownerHistory.value.summaryLoading);
const activityError = computed(() => ownerHistory.value.summaryError);
const recentMatchesPage = computed(() => ownerHistory.value.overviewRecentMatches);
const recentMatches = computed(() => recentMatchesPage.value.items.map((match) => ({
  id: match.id,
  date: matchDateValue(match),
  opponent: match.opponent?.name || '',
  image: match.opponent?.image || '/images/player-placeholder.svg',
  country: match.opponent?.country || '',
  countryFlagEmoji: match.opponent?.flagEmoji || '',
  competition: match.competition?.name || '',
  result: matchOutcome(match, dashboard.value?.player?.id) === 'win' ? 'W' : matchOutcome(match, dashboard.value?.player?.id) === 'loss' ? 'L' : '',
  score: recordedMatchScore(match),
})));
const joinedTournaments = computed(() => activitySummary.value?.tournaments.joined ?? dashboard.value?.stats.joinedTournaments ?? null);
const joinedLeagues = computed(() => activitySummary.value?.leagues.joined ?? dashboard.value?.stats.activeLeagues ?? null);
const totalWins = computed(() => activitySummary.value?.matches.wins ?? dashboard.value?.stats.wins ?? null);
const pendingRequests = computed(() => activitySummary.value?.tournaments.pendingRequests ?? null);
const upcomingMatches = computed(() => activitySummary.value?.matches.upcoming ?? null);
const recentForm = computed(() => activitySummary.value?.matches.recentForm ?? []);
const registrationPage = computed(() => store.state.registrations.my);
const joinRequests = computed(() => registrationPage.value.items.slice(0, 5));
const approvedCompetitionPage = computed(() => store.state.registrations.approvedCompetitions);
const requestsLoading = computed(() => registrationPage.value.loading);
const requestsError = computed(() => registrationPage.value.error);
const loading = computed(() => store.getters['players/dashboardLoading']);
const error = computed(() => store.getters['players/dashboardError']);
const notFound = computed(() => store.getters['players/dashboardNotFound']);
const activeTab = computed(() => ['overview', 'tournaments', 'leagues', 'matches'].includes(route.query.tab) ? route.query.tab : 'overview');
const isHistoryTab = computed(() => ['tournaments', 'leagues', 'matches'].includes(activeTab.value));
const competitionFilter = computed(() => activeTab.value === 'tournaments' ? 'tournament' : activeTab.value === 'leagues' ? 'league' : 'all');
const visibleCompetitions = computed(() => {
  const rows = approvedCompetitionPage.value.items;
  return rows.filter((item) => competitionFilter.value === 'all' || item.type === competitionFilter.value).slice(0, 3);
});
const competitionCounts = computed(() => {
  const rows = approvedCompetitionPage.value.items;
  return { all: approvedCompetitionPage.value.pagination?.total ?? rows.length, tournaments: rows.filter((item) => item.type === 'tournament').length, leagues: rows.filter((item) => item.type === 'league').length };
});

async function loadOwnerActivity(dashboardRequest = Promise.resolve()) {
  const summaryRequest = store.dispatch('players/fetchHistorySummary', { context: 'owner' });
  const [summary] = await Promise.all([summaryRequest, dashboardRequest]);
  const playerId = store.getters['players/dashboard']?.player?.id;
  if (!summary || playerId == null) return;
  await store.dispatch('players/fetchOverviewRecentMatches', { context: 'owner', playerId, summary }).catch(() => {});
}

async function loadDashboard() {
  const dashboardRequest = store.dispatch('players/fetchDashboard');
  const tasks = [dashboardRequest];
  if (!isHistoryTab.value) {
    tasks.push(
      loadOwnerActivity(dashboardRequest),
      store.dispatch('registrations/fetchPage', { scope: 'my', filters: { page: 1, per_page: 5 } }).catch(() => {}),
      store.dispatch('registrations/fetchApprovedCompetitions', { filter: 'all', sort: 'date_desc', page: 1, per_page: 12 }).catch(() => {}),
    );
  }
  await Promise.all(tasks);
}

function displayCount(value) {
  return value == null ? '—' : value;
}

function formatRegistrationFee(registration) {
  const amount = Number(registration.entry_fee_amount) || 0;
  if (amount <= 0 || !registration.currency) return t('registrationUi.free');
  return new Intl.NumberFormat(locale.value === 'ar' ? 'ar-OM' : 'en-OM', { style: 'currency', currency: registration.currency }).format(amount);
}

function registrationStatusIcon(status) {
  if (status === 'approved') return '#org-check-circle';
  if (status === 'rejected' || status === 'payment_rejected') return '#org-x-circle';
  if (status === 'payment_link_sent') return '#org-card';
  return '#org-clock';
}

function registrationStatusTone(status) {
  return registrationStatuses[status]?.tone || 'pending';
}

function openRegistration(registration) {
  router.push({ name: 'player-registration-details', params: { registrationId: registration.id } });
}

function viewAllRequests() {
  router.push({ name: 'player-registrations' });
}

function retryRequests() {
  store.dispatch('registrations/fetchPage', { scope: 'my', filters: { page: 1, per_page: 5 } }).catch(() => {});
}

function formatDate(value) {
  if (!value) return t('playerDashboard.toBeAnnounced');
  return d(new Date(`${value}T12:00:00`), 'short');
}

function formatMatchDate(value) {
  if (!value) return t('playerDashboard.toBeAnnounced');
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? t('playerDashboard.toBeAnnounced') : d(date, 'short');
}

function displayRank(value, rankingsAvailable) {
  const rank = Number(value);
  return rankingsAvailable === false || value == null || !Number.isFinite(rank) || rank <= 0 ? '—' : `#${rank}`;
}

function formatCompetitionFee(item) {
  const amount = Number(item.entryFee);
  if (!Number.isFinite(amount)) return t('playerDashboard.toBeAnnounced');
  if (amount <= 0 || !item.currency) return t('registrationUi.free');
  try {
    return new Intl.NumberFormat(locale.value === 'ar' ? 'ar-OM' : 'en-OM', { style: 'currency', currency: item.currency }).format(amount);
  } catch {
    return `${item.entryFee} ${item.currency}`;
  }
}

function openProfileEdit() {
  router.push({ name: 'player-edit' });
}

function openCompetition(item) {
  const destination = competitionDetailsRoute(item);
  if (destination) router.push(destination);
}

function viewAllCompetitions() {
  router.push({ name: 'player-registrations', query: { status: 'approved' } });
}

function retryApprovedCompetitions() {
  store.dispatch('registrations/fetchApprovedCompetitions', { filter: 'all', sort: 'date_desc', page: 1, per_page: 12 }).catch(() => {});
}

function viewAllMatches() {
  router.push({ name: 'player-dashboard', query: { tab: 'matches' } });
}

loadDashboard();
</script>

<template>
  <div class="pdb-page app-page">
    <CueArenaHeader v-model="search" prefix="ca" active-page="players" container-class="app-container" />
    <main class="pdb-main ca-content-atmosphere">
      <template v-if="loading">
        <section class="pdb-state app-container" role="status">{{ t('playerDashboard.loading') }}</section>
      </template>
      <section v-else-if="error" class="pdb-state app-container" role="alert">
        <h1>{{ t('playerDashboard.loadError') }}</h1><p>{{ error }}</p>
        <button class="pdb-button pdb-button--primary" type="button" @click="loadDashboard">{{ t('common.actions.retry') }}</button>
      </section>
      <section v-else-if="notFound || !dashboard" class="pdb-state app-container">
        <h1>{{ t('playerDashboard.notFound') }}</h1><p>{{ t('playerDashboard.notFoundHelp') }}</p>
        <RouterLink class="pdb-button pdb-button--outline" to="/players">{{ t('playerDashboard.browsePlayers') }}</RouterLink>
      </section>
      <template v-else>
        <PlayerAccountNav :player="dashboard.player" :active="activeTab" />
        <PlayerHistoryScreen v-if="isHistoryTab" context="owner" :player="dashboard.player" />
        <template v-else>
        <div class="pdb-shell app-container">
          <section id="overview" class="pdb-hero" aria-labelledby="pdb-title">
            <div class="pdb-hero__intro">
              <h1 id="pdb-title">{{ t('playerDashboard.title') }}</h1>
              <p>{{ t('playerDashboard.description') }}</p>
            </div>

            <article id="profile-summary" class="pdb-profile-card">
              <div class="pdb-profile-card__top">
                <img class="pdb-profile-card__avatar" :src="dashboard.player.image || '/images/player-placeholder.svg'" :alt="dashboard.player.name || t('common.labels.player')" :style="{ objectPosition: dashboard.player.imagePosition || 'center' }">
                <div class="pdb-profile-card__identity">
                  <div class="pdb-profile-card__name-line">
                    <h2>{{ dashboard.player.name }}</h2>
                    <span v-if="['england', 'wales'].includes(dashboard.player.countryCode)" :class="['pdb-flag', `pdb-flag--${dashboard.player.countryCode}`]" role="img" :aria-label="dashboard.player.country || 'NA'"></span>
                    <span class="pdb-pro">{{ dashboard.player.membershipLevel }}</span>
                    <span v-if="dashboard.player.verified" class="pdb-verified"><svg class="pdb-icon"><use href="#org-check-circle" /></svg>{{ t('playerDashboard.verified') }}</span>
                  </div>
                  <div class="pdb-profile-card__meta">
                    <span><svg class="pdb-icon"><use href="#org-pin" /></svg><bdi dir="auto">{{ dashboard.player.city || 'NA' }}, {{ dashboard.player.country || 'NA' }}</bdi></span>
                    <span><svg class="pdb-icon"><use href="#org-globe" /></svg><bdi dir="ltr">{{ dashboard.player.disciplines.join(' · ') || '—' }}</bdi></span>
                  </div>
                </div>
              </div>
              <div class="pdb-profile-card__stats">
                <div class="pdb-profile-stat">
                  <svg class="pdb-profile-stat__icon"><use href="#org-globe" /></svg>
                  <span><bdi class="pdb-profile-stat__value" dir="ltr">{{ displayRank(dashboard.rankings.international.rank, dashboard.player.rankingsAvailable) }}</bdi><strong>{{ t('playerRankings.internationalRanking') }}</strong></span>
                </div>
                <div class="pdb-profile-stat">
                  <svg class="pdb-profile-stat__icon"><use href="#org-ranking" /></svg>
                  <span><bdi class="pdb-profile-stat__value" dir="ltr">{{ displayRank(dashboard.rankings.cueArena.rank, dashboard.player.rankingsAvailable) }}</bdi><strong>{{ t('playerRankings.cueStandingsRanking') }}</strong></span>
                </div>
                <div class="pdb-profile-stat">
                  <svg class="pdb-profile-stat__icon"><use href="#org-ranking" /></svg>
                  <span><bdi class="pdb-profile-stat__value" dir="ltr">{{ formatBilliardsRanking(dashboard.rankings.billiards.rank) }}</bdi><strong>{{ t('playerRankings.billiardsRanking') }}</strong></span>
                </div>
                <div class="pdb-profile-stat"><svg class="pdb-profile-stat__icon"><use href="#org-trophy" /></svg><span><bdi class="pdb-profile-stat__value" dir="ltr">{{ displayCount(joinedTournaments) }}</bdi><strong>{{ t('playerDashboard.tournaments') }}</strong></span></div>
                <div class="pdb-profile-stat"><svg class="pdb-profile-stat__icon"><use href="#org-users" /></svg><span><bdi class="pdb-profile-stat__value" dir="ltr">{{ displayCount(joinedLeagues) }}</bdi><strong>{{ t('playerDashboard.leagues') }}</strong></span></div>
                <div class="pdb-profile-stat"><svg class="pdb-profile-stat__icon"><use href="#org-trophy" /></svg><span><bdi class="pdb-profile-stat__value" dir="ltr">{{ displayCount(totalWins) }}</bdi><strong>{{ t('playerDashboard.wins') }}</strong></span></div>
                <div class="pdb-profile-stat pdb-profile-stat--country"><span v-if="['england', 'wales'].includes(dashboard.player.countryCode)" :class="['pdb-flag', `pdb-flag--${dashboard.player.countryCode}`]" role="img" :aria-label="dashboard.player.country || 'NA'"></span><span><bdi class="pdb-profile-stat__value" dir="auto">{{ dashboard.player.country || 'NA' }}</bdi><strong>{{ t('playerDashboard.country') }}</strong></span></div>
              </div>
            </article>
          </section>

          <div v-if="activityLoading && !activitySummary" class="pdb-overview-state" role="status">{{ t('playerDashboard.activityLoading') }}</div>
          <div v-else-if="activityError && !activitySummary" class="pdb-overview-state pdb-overview-state--error" role="alert">
            <span>{{ t('playerDashboard.activityError') }}</span>
            <button class="pdb-table-action" type="button" @click="loadOwnerActivity()">{{ t('common.actions.retry') }}</button>
          </div>

          <section class="pdb-stat-grid" :aria-label="t('playerDashboard.summary')">
            <article class="pdb-stat-card">
              <span class="pdb-stat-card__icon"><svg class="pdb-icon"><use href="#org-trophy" /></svg></span>
              <div><h2>{{ t('playerDashboard.joinedTournaments') }}</h2><p><bdi dir="ltr">{{ displayCount(joinedTournaments) }}</bdi></p></div>
            </article>
            <article class="pdb-stat-card">
              <span class="pdb-stat-card__icon"><svg class="pdb-icon"><use href="#org-users" /></svg></span>
              <div><h2>{{ t('playerDashboard.activeLeagues') }}</h2><p><bdi dir="ltr">{{ displayCount(joinedLeagues) }}</bdi></p></div>
            </article>
            <article class="pdb-stat-card">
              <span class="pdb-stat-card__icon"><svg class="pdb-icon"><use href="#org-user-plus" /></svg></span>
              <div><h2>{{ t('playerDashboard.pendingRequests') }}</h2><p><bdi dir="ltr">{{ displayCount(pendingRequests) }}</bdi></p><span>{{ t('playerDashboard.waitingApproval') }}</span></div>
            </article>
            <article class="pdb-stat-card">
              <span class="pdb-stat-card__icon"><svg class="pdb-icon"><use href="#org-calendar" /></svg></span>
              <div><h2>{{ t('playerDashboard.upcomingMatches') }}</h2><p><bdi dir="ltr">{{ displayCount(upcomingMatches) }}</bdi></p><span>{{ t('playerDashboard.next7Days') }}</span></div>
            </article>
            <article class="pdb-stat-card">
              <span class="pdb-stat-card__icon"><svg class="pdb-icon"><use href="#org-trophy" /></svg></span>
              <div><h2>{{ t('playerDashboard.totalWins') }}</h2><p><bdi dir="ltr">{{ displayCount(totalWins) }}</bdi></p></div>
            </article>
            <article class="pdb-stat-card pdb-stat-card--form">
              <span class="pdb-stat-card__icon"><svg class="pdb-icon"><path d="m3 17 6-6 4 3 8-9M15 5h6v6" /></svg></span>
              <div><h2>{{ t('playerDashboard.recentForm') }}</h2><p class="pdb-form" :aria-label="t('playerDashboard.lastFourMatches')"><b v-if="recentForm.length" v-for="(result, index) in recentForm" :key="index" :class="result === 'W' ? 'is-win' : 'is-loss'">{{ result }}</b><span v-else>{{ activityLoading ? '…' : activityError ? '—' : t('playerDashboard.noRecentForm') }}</span></p><span>{{ t('playerDashboard.lastFourMatches') }}</span></div>
            </article>
          </section>

          <nav class="pdb-actions" :aria-label="t('playerDashboard.quickActions')">
            <button class="pdb-button pdb-button--primary" type="button" @click="openProfileEdit"><svg class="pdb-icon"><use href="#org-edit" /></svg>{{ t('playerDashboard.editProfile') }}<svg class="pdb-icon pdb-button__arrow"><use href="#i-arrow" /></svg></button>
            <RouterLink class="pdb-button pdb-button--outline" :to="{ name: 'tournaments' }"><svg class="pdb-icon"><use href="#i-search" /></svg>{{ t('playerDashboard.findTournaments') }}<svg class="pdb-icon pdb-button__arrow"><use href="#i-arrow" /></svg></RouterLink>
            <RouterLink class="pdb-button pdb-button--outline" :to="{ name: 'leagues' }"><svg class="pdb-icon"><use href="#org-users" /></svg>{{ t('playerDashboard.findLeagues') }}<svg class="pdb-icon pdb-button__arrow"><use href="#i-arrow" /></svg></RouterLink>
          </nav>

          <section class="pdb-panels" :aria-label="t('playerDashboard.activity')">
            <article id="join-requests" class="pdb-panel pdb-panel--requests">
              <header class="pdb-panel__heading">
                <h2><svg class="pdb-panel__heading-icon"><use href="#org-user-plus" /></svg>{{ t('playerDashboard.myJoinRequests') }}</h2>
                <RouterLink :to="{ name: 'player-registrations' }">{{ t('playerDashboard.viewAllRequests') }}<svg class="pdb-icon"><use href="#i-arrow" /></svg></RouterLink>
              </header>
              <div v-if="requestsLoading && !joinRequests.length" class="pdb-requests-state" role="status">{{ t('registrationUi.loading') }}</div>
              <div v-else-if="requestsError && !joinRequests.length" class="pdb-requests-state pdb-requests-state--error" role="alert">
                <span>{{ requestsError }}</span><button type="button" @click="retryRequests">{{ t('registrationUi.retry') }}</button>
              </div>
              <div v-else-if="!joinRequests.length" class="pdb-requests-state">{{ t('registrationUi.emptyBody') }}</div>
              <div v-else class="pdb-table-scroll" :aria-busy="requestsLoading">
                <table class="pdb-table pdb-request-table">
                  <thead><tr><th>{{ t('playerDashboard.competition') }}</th><th>{{ t('playerDashboard.type') }}</th><th>{{ t('playerDashboard.entryFee') }}</th><th>{{ t('playerDashboard.status') }}</th><th>{{ t('playerDashboard.action') }}</th></tr></thead>
                  <tbody>
                    <tr v-for="request in joinRequests" :key="request.id">
                      <td :data-label="t('playerDashboard.competition')"><span class="pdb-competition-name"><img :src="request.competition?.cover || '/images/player-cover-placeholder.svg'" alt=""><bdi dir="auto">{{ request.competition?.name || '—' }}</bdi></span></td>
                      <td :data-label="t('playerDashboard.type')"><span class="pdb-type"><svg class="pdb-icon"><use :href="request.competition?.type === 'league' ? '#org-users' : '#org-trophy'" /></svg>{{ t(`registrationUi.types.${request.competition?.type}`) }}</span></td>
                      <td :data-label="t('playerDashboard.entryFee')"><bdi dir="auto">{{ formatRegistrationFee(request) }}</bdi></td>
                      <td :data-label="t('playerDashboard.status')"><span :class="['pdb-status', `is-${registrationStatusTone(request.status)}`]"><svg class="pdb-icon"><use :href="registrationStatusIcon(request.status)" /></svg>{{ t(`registrationUi.status.${request.status}`) }}</span></td>
                      <td :data-label="t('playerDashboard.action')"><button class="pdb-table-action" type="button" @click="openRegistration(request)">{{ t('registrationUi.details') }}</button></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </article>

            <article id="competitions" class="pdb-panel pdb-panel--competitions">
              <header class="pdb-panel__heading">
                <h2><svg class="pdb-panel__heading-icon"><use href="#org-trophy" /></svg>{{ t('playerDashboard.competitionsSection') }}</h2>
                <button class="pdb-view-all" type="button" @click="viewAllCompetitions">{{ t('common.actions.viewAll') }}<svg class="pdb-icon"><use href="#i-arrow" /></svg></button>
              </header>
              <div class="pdb-competition-tabs" role="tablist" :aria-label="t('playerDashboard.competitionFilters')">
                <RouterLink :to="{ name: 'player-dashboard', hash: '#competitions' }" role="tab" :aria-selected="competitionFilter === 'all'">{{ t('playerDashboard.all') }} <bdi dir="ltr">({{ competitionCounts.all }})</bdi></RouterLink>
                <RouterLink :to="{ name: 'player-dashboard', query: { tab: 'tournaments' }, hash: '#competitions' }" role="tab" :aria-selected="competitionFilter === 'tournament'">{{ t('playerDashboard.tournaments') }} <bdi dir="ltr">({{ competitionCounts.tournaments }})</bdi></RouterLink>
                <RouterLink :to="{ name: 'player-dashboard', query: { tab: 'leagues' }, hash: '#competitions' }" role="tab" :aria-selected="competitionFilter === 'league'">{{ t('playerDashboard.leagues') }} <bdi dir="ltr">({{ competitionCounts.leagues }})</bdi></RouterLink>
              </div>
              <div class="pdb-competition-list">
                <p v-if="approvedCompetitionPage.loading && !approvedCompetitionPage.items.length" class="pdb-empty" role="status">{{ t('playerDashboard.competitionsLoading') }}</p>
                <div v-else-if="approvedCompetitionPage.error && !approvedCompetitionPage.items.length" class="pdb-requests-state pdb-requests-state--error" role="alert"><span>{{ approvedCompetitionPage.error }}</span><button type="button" @click="retryApprovedCompetitions">{{ t('common.actions.retry') }}</button></div>
                <article v-for="item in visibleCompetitions" :key="item.id" class="pdb-competition-card">
                  <button class="pdb-competition-card__cover" type="button" :aria-label="t('playerDashboard.viewCompetition', { name: item.name })" @click="openCompetition(item)"><img :src="item.image || '/images/player-cover-placeholder.svg'" alt=""></button>
                  <div class="pdb-competition-card__main">
                    <div class="pdb-competition-card__meta"><span class="pdb-type"><svg class="pdb-icon"><use :href="item.type === 'league' ? '#org-users' : '#org-trophy'" /></svg>{{ t(`playerDashboard.${item.type}`) }}</span><small><svg class="pdb-icon"><use href="#org-calendar" /></svg>{{ formatDate(item.date) }}</small></div>
                    <button class="pdb-competition-card__title" type="button" @click="openCompetition(item)"><bdi dir="auto">{{ item.name }}</bdi></button>
                    <small v-if="item.location"><svg class="pdb-icon"><use href="#org-pin" /></svg><bdi dir="auto">{{ item.location }}</bdi></small>
                    <small v-else><svg class="pdb-icon"><use href="#org-globe" /></svg>{{ t('playerDashboard.locationToBeAnnounced') }}</small>
                  </div>
                  <div class="pdb-competition-card__aside">
                    <div class="pdb-competition-card__fee"><small>{{ t('playerDashboard.entryFee') }}</small><strong><bdi dir="auto">{{ formatCompetitionFee(item) }}</bdi></strong></div>
                    <CompetitionProcessStatus :status="item.processStatus" />
                    <button class="pdb-competition-card__details" type="button" @click="openCompetition(item)">{{ t('playerDashboard.viewDetails') }}</button>
                  </div>
                </article>
                <p v-if="!approvedCompetitionPage.loading && !approvedCompetitionPage.error && !visibleCompetitions.length" class="pdb-empty">{{ t('playerDashboard.noCompetitions') }}</p>
              </div>
            </article>

            <article id="recent-matches" class="pdb-panel pdb-panel--matches">
              <header class="pdb-panel__heading">
                <h2><svg class="pdb-panel__heading-icon"><use href="#org-clock" /></svg>{{ t('playerDashboard.recentMatches') }}</h2>
                <button class="pdb-view-all" type="button" @click="viewAllMatches">{{ t('playerDashboard.viewAllMatches') }}<svg class="pdb-icon"><use href="#i-arrow" /></svg></button>
              </header>
              <div v-if="(activityLoading || recentMatchesPage.loading) && !recentMatches.length" class="pdb-match-state" role="status">{{ t('playerDashboard.recentMatchesLoading') }}</div>
              <div v-else-if="recentMatchesPage.error || (activityError && !activitySummary)" class="pdb-match-state pdb-match-state--error" role="alert">
                <span>{{ t('playerDashboard.recentMatchesError') }}</span>
                <button class="pdb-table-action" type="button" @click="loadOwnerActivity()">{{ t('common.actions.retry') }}</button>
              </div>
              <div v-else-if="!recentMatches.length" class="pdb-match-state">{{ t('playerDashboard.noRecentMatches') }}</div>
              <div v-else class="pdb-table-scroll" :aria-busy="recentMatchesPage.loading">
                <table class="pdb-table pdb-match-table">
                  <thead><tr><th>{{ t('playerDashboard.date') }}</th><th>{{ t('playerDashboard.opponent') }}</th><th>{{ t('playerDashboard.competition') }}</th><th>{{ t('playerDashboard.result') }}</th><th>{{ t('playerDashboard.score') }}</th></tr></thead>
                  <tbody>
                    <tr v-for="match in recentMatches" :key="match.id">
                      <td :data-label="t('playerDashboard.date')"><time v-if="match.date" :datetime="match.date">{{ formatMatchDate(match.date) }}</time><span v-else>—</span></td>
                      <td :data-label="t('playerDashboard.opponent')"><span class="pdb-opponent"><img :src="match.image" alt=""><span v-if="match.countryFlagEmoji" class="pdb-opponent__flag" role="img" :aria-label="match.country">{{ match.countryFlagEmoji }}</span><bdi dir="auto">{{ match.opponent || '—' }}</bdi></span></td>
                      <td :data-label="t('playerDashboard.competition')"><bdi dir="auto" class="pdb-match-competition">{{ match.competition }}</bdi></td>
                      <td :data-label="t('playerDashboard.result')"><b v-if="match.result" :class="['pdb-result', match.result === 'W' ? 'is-win' : 'is-loss']" :aria-label="t(match.result === 'W' ? 'playerDashboard.win' : 'playerDashboard.loss')">{{ match.result }}</b><span v-else>—</span></td>
                      <td :data-label="t('playerDashboard.score')"><bdi class="pdb-score" dir="ltr">{{ match.score ?? '—' }}</bdi></td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </article>
          </section>
        </div>
        </template>
      </template>
    </main>
    <CueArenaFooter @notice="showNotice" />
    <CueArenaMobileNav />
    <AppToast :message="toast" show-icon />
  </div>
</template>
