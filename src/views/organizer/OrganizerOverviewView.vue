<script setup>
import { computed, onMounted, ref } from 'vue';
import { useStore } from 'vuex';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import OrganizerSummary from '../../components/organizer/OrganizerSummary.vue';
import CompetitionProcessStatus from '../../components/common/CompetitionProcessStatus.vue';
import TournamentCreationModeDialog from '../../components/create-tournament/TournamentCreationModeDialog.vue';

const store = useStore();
const router = useRouter();
const creationModeDialogOpen = ref(false);
function startTournamentCreation(mode) {
  router.push({ name: 'tournament-create', query: { mode, step: 1 } });
}
const { t, d, locale } = useI18n();
const data = computed(() => store.getters['organizer/data']);
const profile = computed(() => store.getters['organizer/profile']);
function dashboardCount(key, fallback) {
  const value = data.value?.statistics?.[key];
  return value !== null && value !== undefined && Number.isFinite(Number(value)) ? Number(value) : fallback;
}
function profileCount(key, fallback) {
  const value = profile.value?.[key];
  return value !== null && value !== undefined && Number.isFinite(Number(value))
    ? Number(value)
    : fallback;
}
const venueCount = computed(() => dashboardCount('venues_count', profileCount('venues_count', venues.value.length)));
const organizerIdentity = computed(() => ({
  ...(data.value?.organizer || {}),
  name: profile.value?.name || '',
  logo: profile.value?.logo || '',
  established: profile.value?.established_at || '',
  competitionCount: dashboardCount('total_competitions', profile.value?.tournaments != null || profile.value?.leagues != null
    ? profileCount('tournaments', 0) + profileCount('leagues', 0)
    : data.value?.organizer?.competitionCount || 0),
}));
const requests = computed(() => data.value?.joinRequests || []);
const tournaments = computed(() => (data.value?.tournaments || []).filter((item) => data.value.tournamentStatus[item.id] !== 'completed'));
const matches = computed(() => data.value?.matches || []);
const attentionMatches = computed(() => store.getters['organizer/attentionMatches']);
const attentionMatchesLoading = computed(() => store.getters['organizer/attentionMatchesLoading']);
const attentionMatchesError = computed(() => store.getters['organizer/attentionMatchesError']);
const attentionMatchesPagination = computed(() => store.getters['organizer/attentionMatchesPagination']);
const venues = computed(() => data.value?.venues || []);
const competitionFilter = ref('all');
const matchFilter = ref('all');
const paymentTotal = computed(() => {
  const amount = requests.value
    .filter((item) => ['awaitingPayment', 'paymentSent'].includes(item.status))
    .reduce((total, item) => total + (Number.parseFloat(String(item.entryFee).replace(/[^\d.]/g, '')) || 0), 0);
  return new Intl.NumberFormat(locale.value, { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 }).format(amount);
});
const summaryStats = computed(() => [
  { key: 'tournaments', value: dashboardCount('total_tournaments', profileCount('tournaments', data.value?.tournaments?.length || 0)), icon: 'org-trophy' },
  { key: 'leagues', value: dashboardCount('total_leagues', profileCount('leagues', data.value?.leagues?.length || 0)), icon: 'org-users' },
  { key: 'requests', value: dashboardCount('pending_requests_count', profileCount('join_requests_count', requests.value.filter((item) => item.status === 'pending').length)), icon: 'org-user-plus' },
  { key: 'payments', value: dashboardCount('payment_reviews_count', requests.value.filter((item) => ['awaitingPayment', 'paymentSent'].includes(item.status)).length), icon: 'org-card', note: paymentTotal.value, noteKey: 'totalValue' },
  {
    key: 'matches',
    value: data.value?.statistics?.matches_count === null
      ? '—'
      : dashboardCount('matches_count', profileCount('matches_count', matches.value.filter((item) => new Date(item.dateTime) >= new Date()).length)),
    icon: 'org-calendar',
    noteKey: data.value?.statistics && Object.hasOwn(data.value.statistics, 'matches_count')
      ? null
      : (profile.value?.matches_count == null ? 'nextSevenDays' : null),
  },
  { key: 'venues', value: dashboardCount('venues_count', venueCount.value), icon: 'org-pin' },
]);
const recentRequests = computed(() => requests.value.slice(0, 5));
const upcomingCompetitions = computed(() => {
  if (Array.isArray(data.value?.upcomingCompetitions)) return data.value.upcomingCompetitions;
  const publishedTournaments = tournaments.value
    .filter((item) => data.value.tournamentStatus[item.id] === 'published')
    .map((item) => ({ ...item, kind: 'tournament', processStatus: item.processStatus ?? item.process_status ?? null }));
  const activeLeagues = (data.value?.leagues || [])
    .filter((item) => data.value.leagueManagement[item.id]?.state === 'active')
    .map((item) => ({
      ...item,
      kind: 'league',
      status: 'active',
      cover: item.image,
      startAt: data.value.leagueManagement[item.id]?.startAt,
      location: item.region,
      joinedPlayers: item.players,
    }));
  return [...publishedTournaments, ...activeLeagues];
});
const visibleCompetitions = computed(() => upcomingCompetitions.value
  .filter((item) => competitionFilter.value === 'all' || item.kind === competitionFilter.value)
  .slice(0, 3));
const competitionTabs = computed(() => [
  { key: 'all', label: t('organizer.common.all'), count: upcomingCompetitions.value.length },
  { key: 'tournament', label: t('organizer.common.tournaments'), count: upcomingCompetitions.value.filter((item) => item.kind === 'tournament').length },
  { key: 'league', label: t('organizer.common.leagues'), count: upcomingCompetitions.value.filter((item) => item.kind === 'league').length },
]);
const matchTabs = computed(() => [
  { key: 'all', label: t('organizer.common.all'), count: attentionMatchesPagination.value?.total ?? attentionMatches.value.length },
  { key: 'scheduling', label: t('organizer.pages.matches.needScheduling'), count: attentionMatches.value.filter((item) => item.status === 'notScheduled').length },
  { key: 'scores', label: t('organizer.pages.matches.awaitingScores'), count: attentionMatches.value.filter((item) => item.status === 'awaitingScore').length },
]);
const visibleAttentionMatches = computed(() => attentionMatches.value
  .filter((item) => matchFilter.value === 'all' || (matchFilter.value === 'scheduling' && item.status === 'notScheduled') || (matchFilter.value === 'scores' && item.status === 'awaitingScore'))
  .slice(0, 5));

function loadAttentionMatches(force = false) {
  return store.dispatch('organizer/loadAttentionMatches', { page: 1, perPage: 1, force }).catch(() => null);
}
onMounted(() => { void loadAttentionMatches(); });

function player(id) { return data.value?.players?.find((item) => String(item.id) === String(id)); }
function competition(id) { return data.value?.tournaments?.find((item) => String(item.id) === String(id)) || data.value?.leagues?.find((item) => String(item.id) === String(id)); }
function matchPlayer(match, index) { return match.players?.[index] || match[`player${index + 1}`] || player(match.playerIds?.[index]); }
function matchPlayers(match) { return [matchPlayer(match, 0), matchPlayer(match, 1)].filter(Boolean); }
function matchCompetition(match) { return competition(match.competitionId) || match.competition || {}; }
function requestPlayer(request) {
  return data.value?.joinRequestPlayers?.find((item) => item.id === request.playerId)
    || player(request.playerId)
    || { name: request.playerName || '', image: '' };
}
function requestCompetition(request) {
  return data.value?.joinRequestCompetitions?.find((item) => item.id === request.competitionId)
    || competition(request.competitionId)
    || { title: request.competitionTitle || request.competitionName || '' };
}
function requestStatus(request) {
  if (request.approvalStatus === 'approved' || request.approvalStatus === 'rejected') return request.approvalStatus;
  if (request.paymentStatus === 'payment_sent') return 'paymentSent';
  if (request.paymentStatus === 'awaiting_payment') return 'awaitingPayment';
  return request.status || 'pending';
}
function go(name) { router.push({ name }); }
function matchAction(match) { router.push({ name: match.status === 'needsSeeding' ? 'organizer-tournament-seeding' : 'organizer-matches', ...(match.status === 'needsSeeding' ? { params: { id: match.competitionId } } : {}) }); }
function matchIssue(match) { return match.status === 'awaitingScore' ? 'score' : match.status === 'notScheduled' ? 'schedule' : 'seed'; }
function statusIcon(status) {
  if (['awaitingPayment', 'paymentSent'].includes(status)) return 'org-card';
  if (['pending', 'draft'].includes(status)) return 'org-clock';
  if (['approved', 'published', 'active', 'completed', 'paid', 'live'].includes(status)) return 'org-check-circle';
  if (status === 'rejected') return 'org-alert';
  return 'org-check-circle';
}
function competitionIcon(kind) { return kind === 'league' ? 'org-users' : 'org-trophy'; }
function matchIssueIcon(match) { return match.status === 'awaitingScore' ? 'org-scoreboard' : match.status === 'notScheduled' ? 'org-calendar' : 'org-bracket'; }
</script>

<template>
  <div class="org-shell org-overview">
    <header class="org-page-heading org-page-heading--overview">
      <div><h1>{{ t('organizer.pages.overview.title') }}</h1><p>{{ t('organizer.pages.overview.subtitle', { organizer: organizerIdentity.name }) }}</p></div>
      <OrganizerSummary :organizer="organizerIdentity" :venue-count="venueCount" :overview-icons="true" />
    </header>

    <section class="org-stat-grid" :aria-label="t('organizer.pages.overview.title')">
      <article v-for="item in summaryStats" :key="item.key" class="org-stat-card"><span class="org-stat-icon"><svg class="org-icon" aria-hidden="true"><use :href="`#${item.icon}`" /></svg></span><div><small class="org-stat-label">{{ t(`organizer.pages.overview.stats.${item.key}`) }}</small><strong>{{ item.value }}</strong><small v-if="item.noteKey" class="org-stat-note">{{ item.note || t(`organizer.pages.overview.stats.${item.noteKey}`) }}</small></div></article>
    </section>

    <section class="org-quick-actions">
      <button class="org-button org-button--gold" type="button" @click="creationModeDialogOpen = true"><svg class="org-icon" aria-hidden="true"><use href="#org-trophy" /></svg>{{ t('organizer.common.createTournament') }}<svg class="org-icon org-directional org-cta-arrow" aria-hidden="true"><use href="#i-arrow" /></svg></button>
      <RouterLink class="org-button org-button--outline" :to="{ name: 'league-create' }"><svg class="org-icon" aria-hidden="true"><use href="#org-users" /></svg>{{ t('organizer.common.createLeague') }}<svg class="org-icon org-directional org-cta-arrow" aria-hidden="true"><use href="#i-arrow" /></svg></RouterLink>
      <RouterLink class="org-button org-button--outline" :to="{ name: 'organizer-venues' }"><svg class="org-icon" aria-hidden="true"><use href="#org-pin" /></svg>{{ t('organizer.common.createVenue') }}<svg class="org-icon org-directional org-cta-arrow" aria-hidden="true"><use href="#i-arrow" /></svg></RouterLink>
    </section>

    <section class="org-overview-grid">
      <article class="org-panel org-overview-panel org-requests-panel">
        <header class="org-panel-heading"><h2><svg class="org-icon" aria-hidden="true"><use href="#org-user-plus" /></svg>{{ t('organizer.pages.overview.recentRequests') }}</h2><button class="org-text-action" type="button" @click="go('organizer-join-requests')">{{ t('organizer.pages.overview.allRequests') }} <svg class="org-icon org-directional"><use href="#i-arrow" /></svg></button></header>
        <div v-if="!recentRequests.length" class="org-empty">{{ t('organizer.pages.overview.noRequests') }}</div>
        <div v-else class="org-table-wrap"><table class="org-table org-overview-request-table"><thead><tr><th>{{ t('organizer.common.player') }}</th><th>{{ t('organizer.common.competition') }}</th><th>{{ t('organizer.common.fee') }}</th><th>{{ t('organizer.common.status') }}</th><th>{{ t('organizer.pages.requests.action') }}</th></tr></thead><tbody><tr v-for="request in recentRequests" :key="request.id"><td><span class="org-person"><img v-if="requestPlayer(request).image" :src="requestPlayer(request).image" alt=""><span v-else class="org-person__initials" aria-hidden="true">{{ requestPlayer(request).name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part.charAt(0)).join('') }}</span><bdi dir="auto">{{ requestPlayer(request).name }}</bdi></span></td><td><span class="org-overview-competition"><bdi dir="auto">{{ requestCompetition(request).title || requestCompetition(request).name }}</bdi><small><svg class="org-icon org-row-icon" aria-hidden="true"><use :href="`#${competitionIcon(request.type)}`" /></svg>{{ t(`organizer.common.${request.type}`) }}</small></span></td><td class="org-overview-fee">{{ request.entryFee }}</td><td><span class="org-status" :class="`is-${requestStatus(request).toLowerCase()}`"><svg class="org-icon org-row-icon" aria-hidden="true"><use :href="`#${statusIcon(requestStatus(request))}`" /></svg>{{ t(`organizer.status.${requestStatus(request)}`) }}</span></td><td><button class="org-button org-button--small org-overview-review" type="button" @click="go('organizer-join-requests')">{{ requestStatus(request) === 'awaitingPayment' ? t('organizer.pages.overview.sendPayment') : t('organizer.pages.overview.review') }}<svg class="org-icon org-directional" aria-hidden="true"><use href="#i-arrow" /></svg></button></td></tr></tbody></table></div>
      </article>

      <article class="org-panel org-overview-panel">
        <header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#org-trophy" /></svg>{{ t('organizer.pages.overview.upcoming') }}</h2><button class="org-text-action" type="button" @click="go('organizer-tournaments')">{{ t('organizer.pages.overview.manageAll') }} <svg class="org-icon org-directional"><use href="#i-arrow" /></svg></button></header>
        <div class="org-overview-tabs" role="tablist" :aria-label="t('organizer.pages.overview.upcoming')"><button v-for="tab in competitionTabs" :key="tab.key" type="button" role="tab" :aria-selected="competitionFilter === tab.key" :class="{ active: competitionFilter === tab.key }" @click="competitionFilter = tab.key">{{ tab.label }} <span>({{ tab.count }})</span></button></div>
        <div v-if="!visibleCompetitions.length" class="org-empty">{{ t('organizer.pages.overview.noCompetitions') }}</div>
        <div v-else class="org-competition-list"><article v-for="event in visibleCompetitions" :key="`${event.kind}-${event.id}`" class="org-competition-row"><div class="org-competition-cover"><img :src="event.cover" alt=""><span class="org-type-badge org-type-badge--icon" :class="`is-${event.kind}`"><svg class="org-icon org-row-icon" aria-hidden="true"><use :href="`#${competitionIcon(event.kind)}`" /></svg>{{ t(`organizer.common.${event.kind}`) }}</span></div><div class="org-competition-info"><bdi dir="auto"><strong>{{ event.title }}</strong></bdi><small><svg class="org-icon" aria-hidden="true"><use href="#org-calendar" /></svg>{{ event.startAt ? d(new Date(`${event.startAt}T00:00:00`), 'short') : t('global.status.dateTbc') }}</small><small><svg class="org-icon" aria-hidden="true"><use href="#org-pin" /></svg>{{ event.location }}</small></div><span class="org-competition-count"><b><svg class="org-icon" aria-hidden="true"><use href="#org-users" /></svg>{{ event.joinedPlayers ?? '—' }}</b><small>{{ t('organizer.common.players') }}</small><CompetitionProcessStatus v-if="event.kind === 'tournament'" :status="event.processStatus" /><span v-else class="org-status" :class="`is-${event.status}`"><svg class="org-icon org-row-icon" aria-hidden="true"><use :href="`#${statusIcon(event.status)}`" /></svg>{{ t(`organizer.status.${event.status}`) }}</span><RouterLink class="org-button org-button--small org-button--outline" :to="event.kind === 'tournament' ? { name: 'organizer-tournament', params: { id: event.id } } : { name: 'organizer-leagues' }">{{ t('organizer.common.manage') }}</RouterLink></span></article></div>
      </article>

      <article class="org-panel org-overview-panel">
        <header class="org-panel-heading"><h2><svg class="org-icon" aria-hidden="true"><use href="#org-alert" /></svg>{{ t('organizer.pages.overview.attention') }}</h2><button class="org-text-action" type="button" @click="go('organizer-matches')">{{ t('organizer.pages.overview.viewMatches') }} <svg class="org-icon org-directional"><use href="#i-arrow" /></svg></button></header>
        <div class="org-overview-tabs org-overview-tabs--matches" role="tablist" :aria-label="t('organizer.pages.overview.attention')"><button v-for="tab in matchTabs" :key="tab.key" type="button" role="tab" :aria-selected="matchFilter === tab.key" :class="{ active: matchFilter === tab.key }" @click="matchFilter = tab.key">{{ tab.label }} <span>({{ tab.count }})</span></button></div>
        <div v-if="attentionMatchesLoading" class="org-empty" role="status">{{ t('organizer.pages.overview.matchesLoading') }}</div>
        <div v-else-if="attentionMatchesError" class="org-empty" role="alert"><span>{{ attentionMatchesError || t('organizer.pages.overview.matchesLoadError') }}</span><button class="org-button org-button--small org-button--outline" type="button" @click="loadAttentionMatches(true)">{{ t('organizer.common.retry') }}</button></div>
        <div v-else-if="!visibleAttentionMatches.length" class="org-empty">{{ t('organizer.pages.overview.noMatches') }}</div>
        <div v-else class="org-attention-list"><article v-for="match in visibleAttentionMatches" :key="match.id" class="org-attention-row"><span class="org-avatar-pair"><img v-for="(item, index) in matchPlayers(match)" :key="item.id || index" :src="item.image || '/images/player-placeholder.svg'" alt=""></span><div><strong>{{ matchPlayer(match, 0)?.name || '—' }} {{ t('organizer.common.vs') }} {{ matchPlayer(match, 1)?.name || t('organizer.pages.tournament.opponentTbd') }}</strong><small>{{ matchCompetition(match).title || matchCompetition(match).name || '—' }}</small></div><span class="org-status" :class="`is-${matchIssue(match)}`"><svg class="org-icon org-row-icon" aria-hidden="true"><use :href="`#${matchIssueIcon(match)}`" /></svg>{{ t(`organizer.pages.overview.attention${matchIssue(match) === 'score' ? 'Score' : 'Schedule'}`) }}</span><div class="org-match-actions"><button class="org-button org-button--small org-button--outline" type="button" @click="matchAction(match)">{{ match.status === 'awaitingScore' ? t('organizer.pages.matches.updateScore') : t('organizer.pages.matches.scheduleMatch') }}</button><button class="org-icon-button org-overflow-button" type="button" :aria-label="t('organizer.pages.overview.moreActions')" @click="matchAction(match)"><svg class="org-icon" aria-hidden="true"><use href="#org-dots" /></svg></button></div></article></div>
      </article>
    </section>
    <TournamentCreationModeDialog :visible="creationModeDialogOpen" @close="creationModeDialogOpen = false" @select="startTournamentCreation" />
  </div>
</template>
