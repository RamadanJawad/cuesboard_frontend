<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import OrganizerMatchActionsMenu from '../../components/organizer/OrganizerMatchActionsMenu.vue';
import UpdateMatchScheduleDialog from '../../components/organizer/UpdateMatchScheduleDialog.vue';
import SetMatchWinnerDialog from '../../components/organizer/SetMatchWinnerDialog.vue';
import { buildOrganizerMatchQuery, ORGANIZER_MATCH_ROUND_TYPES } from '../../utils/organizerMatchFilters.js';

const emit = defineEmits(['notice']);
const store = useStore();
const router = useRouter();
const { t, d, te } = useI18n();
const data = computed(() => store.getters['organizer/data']);
const matches = computed(() => store.getters['organizer/allMatches'] || []);
const matchesPagination = computed(() => store.getters['organizer/allMatchesPagination']);
const loading = computed(() => store.getters['organizer/allMatchesLoading']);
const loadError = computed(() => store.getters['organizer/allMatchesError']);
const competitionFilter = ref('all');
const typeFilter = ref('all');
const roundFilter = ref('all');
const statusFilter = ref('all');
const venueFilter = ref('all');
const query = ref('');
const scheduleMatchId = ref(null);
const scheduleVenues = ref([]);
const scheduleCompetition = ref({});
const scheduleContextLoading = ref(false);
const scheduleContextError = ref('');
const scheduleSaving = ref(false);
const scheduleError = ref('');
const scheduleFieldErrors = ref({});
const winnerMatchId = ref(null);
const winnerSaving = ref(false);
const winnerError = ref('');
const page = ref(1);
const pageError = ref('');
const failedPage = ref(null);
const totalPages = computed(() => Math.max(1, Number(matchesPagination.value?.totalPages) || 1));
const paginationPages = computed(() => {
  const total = totalPages.value;
  const current = Math.min(total, Math.max(1, Number(matchesPagination.value?.currentPage || page.value) || 1));
  if (total <= 7) return Array.from({ length: total }, (_, index) => ({ type: 'page', value: index + 1 }));

  let start = Math.max(2, current - 1);
  let end = Math.min(total - 1, current + 1);
  if (current <= 2) end = Math.min(total - 1, 4);
  if (current >= total - 1) start = Math.max(2, total - 3);

  const items = [{ type: 'page', value: 1 }];
  if (start > 2) items.push({ type: 'ellipsis', value: 'start' });
  for (let value = start; value <= end; value += 1) items.push({ type: 'page', value });
  if (end < total - 1) items.push({ type: 'ellipsis', value: 'end' });
  items.push({ type: 'page', value: total });
  return items;
});
const scheduleMatch = computed(() => matches.value.find((match) => String(match.id) === String(scheduleMatchId.value)) || null);
const winnerMatch = computed(() => matches.value.find((match) => String(match.id) === String(winnerMatchId.value)) || null);
const competitionOptions = computed(() => {
  const knownCompetitions = [
    ...(data.value?.tournaments || []).map((item) => ({ ...item, type: 'tournament' })),
    ...(data.value?.leagues || []).map((item) => ({ ...item, type: 'league' })),
    ...(store.getters['organizer/tournamentItems'] || []).map((item) => ({ ...item, type: 'tournament' })),
    ...(store.getters['organizer/leagueItems'] || []).map((item) => ({ ...item, type: 'league' })),
    ...matches.value.map((match) => matchCompetition(match)).filter(Boolean),
  ];
  const byId = new Map();
  knownCompetitions.forEach((item) => {
    if (item?.id != null) byId.set(String(item.id), { ...item, id: String(item.id), title: item.title || item.name || '' });
  });
  return [...byId.values()].filter((item) => item.title);
});
const roundOptions = computed(() => ORGANIZER_MATCH_ROUND_TYPES);
const venueOptions = computed(() => [...new Map([
  ...data.value.venues.map((venue) => [String(venue.id), venue]),
  ...matches.value.filter((match) => match.venue).map((match) => [String(match.venue.id || match.venueId), match.venue]),
].filter(([id]) => id && id !== 'undefined')).values()]);
const visible = computed(() => matches.value);
const hasActiveFilters = computed(() => competitionFilter.value !== 'all'
  || typeFilter.value !== 'all'
  || roundFilter.value !== 'all'
  || statusFilter.value !== 'all'
  || venueFilter.value !== 'all'
  || Boolean(query.value.trim()));
const stats = computed(() => [
  { key: 'needScheduling', value: matches.value.filter((match) => !match.isPlayer2Bye && match.apiStatus !== 'completed' && (!match.scheduledAt || match.venueId == null)).length, icon: 'i-calendar' },
  { key: 'awaitingScores', value: matches.value.filter((match) => match.apiStatus === 'completed' && match.resultType === 'unresolved').length, icon: 'i-trophy' },
  { key: 'liveNow', value: matches.value.filter((match) => match.apiStatus === 'in_progress').length, icon: 'i-live' },
]);
function getPlayer(id, match) { return match?.players?.find((player) => String(player?.id) === String(id)) || data.value.players.find((player) => String(player.id) === String(id)); }
function playerForSlot(match, slot) { return match?.players?.[slot - 1] || getPlayer(match?.playerIds?.[slot - 1], match); }
function matchCompetition(match) {
  const summary = match?.competition || {};
  const full = data.value.tournaments.find((item) => String(item.id) === String(match?.competitionId)) || data.value.leagues.find((item) => String(item.id) === String(match?.competitionId));
  return { ...summary, ...(full || {}) };
}
function competitionType(match) { return matchCompetition(match)?.type || (String(match?.competitionId).startsWith('league') ? 'league' : 'tournament'); }
function timezoneSettingsTo(match) {
  const league = competitionType(match) === 'league';
  return {
    name: league ? 'organizer-league-edit' : 'organizer-tournament-edit',
    params: { id: match.competitionId },
    query: { step: league ? 3 : 4 },
  };
}
function getVenue(id, match) { return match?.venue || data.value.venues.find((venue) => String(venue.id) === String(id)); }
function roundLabel(round) {
  const value = String(round || '').toLowerCase();
  if (!value) return '';
  const key = ({ round16: 'round_of_16', quarterfinal: 'quarter_final', semifinal: 'semi_final' })[value] || value;
  const translationKey = `tournamentDesign.rounds.${key}`;
  return te(translationKey) ? t(translationKey) : value.replaceAll('_', ' ');
}
function statusLabel(match) {
  if (match?.scheduleState === 'unscheduled') return t('organizer.leagueLifecycle.notScheduledYet');
  const key = ({ in_progress: 'live', ready: 'ready', waiting_for_players: 'waitingForPlayers', completed: 'completed' })[match?.apiStatus]
    || match?.status;
  return t(`organizer.status.${key}`);
}
function statusClass(match) {
  const key = ({ in_progress: 'live', waiting_for_players: 'notscheduled' })[match?.apiStatus]
    || String(match?.apiStatus || match?.status || '').replaceAll('_', '-').toLowerCase();
  return `is-${key}`;
}
function resultText(match) {
  if (match?.isPlayer2Bye) return t('organizer.common.none');
  if (match?.resultType === 'winner_only') {
    const winner = getPlayer(match.winnerId, match);
    return winner?.name
      ? `${t('live.details.wonBy', { player: winner.name })} · ${t('matchDetails.winnerOnly')}`
      : t('leagueData.winnerOnly');
  }
  return match?.score || t('organizer.common.none');
}
function clearFilters() {
  competitionFilter.value = 'all';
  typeFilter.value = 'all';
  roundFilter.value = 'all';
  statusFilter.value = 'all';
  venueFilter.value = 'all';
  query.value = '';
}
function canSchedule(match) {
  const statuses = [match?.apiStatus, match?.status].map((value) => String(value || '').toLowerCase());
  return !match?.isPlayer2Bye && !statuses.some((status) => ['in_progress', 'inprogress', 'completed'].includes(status));
}
function canSetWinner(match) {
  const status = String(match?.apiStatus || '').toLowerCase();
  const players = (match?.players || []).filter((player) => player?.id != null);
  return ['ready', 'in_progress'].includes(status) && match?.winnerId == null
    && (match?.isPlayer2Bye ? players.length === 1 : players.length === 2);
}
function canViewMatch(match) { return String(match?.apiStatus || '').toLowerCase() === 'in_progress'; }
function canStartMatch(match) {
  const status = String(match?.apiStatus || '').toLowerCase();
  const players = (match?.players || []).filter((player) => player?.id != null);
  const discipline = String(matchCompetition(match)?.discipline || matchCompetition(match)?.game_type || '').toLowerCase();
  const supported = /snooker/.test(discipline) || /(?:9|10)\s*[- ]?ball|(?:nine|ten)[\s-]*ball/.test(discipline);
  return status === 'ready' && !match?.isPlayer2Bye && players.length === 2 && supported;
}
function canContinueMatch(match) {
  const status = String(match?.apiStatus || '').toLowerCase();
  const discipline = String(matchCompetition(match)?.discipline || matchCompetition(match)?.game_type || '').toLowerCase();
  return status === 'in_progress' && (/snooker/.test(discipline) || /(?:9|10)\s*[- ]?ball|(?:nine|ten)[\s-]*ball/.test(discipline));
}
async function loadScheduleContext() {
  if (!scheduleMatch.value?.competitionId) { scheduleContextError.value = t('organizer.matchSchedule.saveFailed'); return; }
  const matchId = scheduleMatchId.value;
  scheduleVenues.value = [];
  scheduleCompetition.value = {};
  scheduleContextError.value = '';
  scheduleContextLoading.value = true;
  try {
    const context = await store.dispatch('organizer/loadMatchScheduleContext', scheduleMatch.value.competitionId);
    if (String(scheduleMatchId.value) !== String(matchId)) return;
    scheduleCompetition.value = context.competition;
    scheduleVenues.value = context.venues;
  } catch (error) {
    if (String(scheduleMatchId.value) === String(matchId)) scheduleContextError.value = error?.message || t('organizer.matchSchedule.saveFailed');
  } finally {
    if (String(scheduleMatchId.value) === String(matchId)) scheduleContextLoading.value = false;
  }
}
async function openSchedule(match) {
  if (!canSchedule(match)) return;
  scheduleMatchId.value = match.id;
  scheduleError.value = '';
  scheduleFieldErrors.value = {};
  void loadScheduleContext();
}
function menuAction(action, match) {
  if (action === 'schedule') void openSchedule(match);
  if (action === 'winner' && canSetWinner(match)) { winnerError.value = ''; winnerMatchId.value = match.id; }
  if (action === 'start' && canStartMatch(match)) router.push({ name: 'organizer-match-scoring', params: { id: match.id }, query: { competitionId: match.competitionId, returnTo: router.currentRoute.value.fullPath } });
  if (action === 'continue' && canContinueMatch(match)) {
    try {
      if (!document.fullscreenElement && typeof document.documentElement?.requestFullscreen === 'function') {
        void document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch {
      // Scoring still opens normally when the browser doesn't allow fullscreen.
    }
    void router.push({ name: 'organizer-match-scoring', params: { id: match.id }, query: { competitionId: match.competitionId, returnTo: router.currentRoute.value.fullPath } });
  }
  if (action === 'view' && canViewMatch(match)) router.push({ name: 'live-match-detail', params: { id: match.id } });
}
function errorText(value) {
  if (typeof value === 'string' && value.trim()) return [value.trim()];
  if (Array.isArray(value)) return value.flatMap(errorText);
  if (value && typeof value === 'object') return value.message ? errorText(value.message) : Object.values(value).flatMap(errorText);
  return [];
}
async function submitSchedule(payload) {
  const match = scheduleMatch.value;
  if (!match || scheduleSaving.value) return;
  scheduleSaving.value = true;
  scheduleError.value = '';
  scheduleFieldErrors.value = {};
  try {
    await store.dispatch('organizer/updateMatchSchedule', { competitionId: match.competitionId, matchId: match.id, payload });
    scheduleMatchId.value = null;
    emit('notice', t('organizer.matchSchedule.saved'));
    await loadMatches(page.value);
  } catch (error) {
    const details = error?.payload?.errors;
    if (details && typeof details === 'object') scheduleFieldErrors.value = Object.fromEntries(Object.entries(details).map(([key, value]) => [key, errorText(value).join(' ')]).filter(([, value]) => value));
    scheduleError.value = Object.values(scheduleFieldErrors.value).join(' ') || errorText(error?.payload?.message)[0] || error?.message || t('organizer.matchSchedule.saveFailed');
  } finally { scheduleSaving.value = false; }
}
async function submitWinner(winnerId) {
  const match = winnerMatch.value;
  if (!match || !canSetWinner(match) || winnerSaving.value) return;
  winnerSaving.value = true;
  winnerError.value = '';
  try {
    const result = await store.dispatch('organizer/setMatchWinner', { competitionId: match.competitionId, matchId: match.id, winnerId });
    winnerMatchId.value = null;
    await loadMatches(page.value);
    emit('notice', result.refreshFailed ? t('organizer.matchWinner.savedRefreshFailed') : t('organizer.matchWinner.saved'));
  } catch (error) {
    winnerError.value = errorText(error?.payload?.message)[0] || errorText(error?.payload?.errors)[0] || error?.message || t('organizer.matchWinner.saveFailed');
  } finally { winnerSaving.value = false; }
}
async function loadMatches(targetPage = 1) {
  const requestedPage = Math.max(1, Number(targetPage) || 1);
  const requestSequence = ++loadSequence;
  page.value = requestedPage;
  pageError.value = '';
  failedPage.value = null;
  try {
    const request = buildOrganizerMatchQuery({
      competitionId: competitionFilter.value,
      competitionType: typeFilter.value,
      roundType: roundFilter.value,
      statusFilter: statusFilter.value,
      venueId: venueFilter.value,
      search: query.value,
      page: requestedPage,
      perPage: 15,
    });
    const result = await store.dispatch('organizer/loadAllMatches', request);
    if (requestSequence !== loadSequence || !result) return false;
    page.value = Number(result?.pagination?.currentPage) || requestedPage;
    return true;
  } catch (error) {
    if (requestSequence !== loadSequence) return false;
    failedPage.value = requestedPage;
    pageError.value = error?.message || t('organizer.pages.matches.pageLoadFailed');
    return false;
  }
}
function goToPage(targetPage) {
  if (loading.value || targetPage === page.value) return;
  return loadMatches(targetPage);
}
function retryFailedPage() { return loadMatches(failedPage.value || page.value); }
let loadSequence = 0;
let searchDebounceTimer = null;
watch([competitionFilter, typeFilter, roundFilter, statusFilter, venueFilter, query], (nextValues, previousValues) => {
  const nonSearchChanged = nextValues.slice(0, 5).some((value, index) => value !== previousValues[index]);
  page.value = 1;
  clearTimeout(searchDebounceTimer);
  if (nonSearchChanged) {
    void loadMatches(1);
  } else {
    searchDebounceTimer = setTimeout(() => void loadMatches(1), 350);
  }
});
onMounted(() => { void loadMatches(1); });
onBeforeUnmount(() => {
  clearTimeout(searchDebounceTimer);
  loadSequence += 1;
});
</script>

<template>
  <div class="org-shell org-matches-view">
    <header class="org-page-heading"><div><h1>{{ t('organizer.pages.matches.title') }}</h1><p>{{ t('organizer.pages.matches.subtitle') }}</p></div></header>
    <section class="org-match-stats"><article v-for="item in stats" :key="item.key" class="org-match-stat"><span class="org-stat-icon"><svg class="org-icon" aria-hidden="true"><use :href="`#${item.icon}`" /></svg></span><div><small>{{ t(`organizer.pages.matches.${item.key}`) }}</small><strong>{{ item.value }}</strong><span>{{ t(`organizer.pages.matches.${item.key === 'needScheduling' ? 'schedulingHelp' : item.key === 'awaitingScores' ? 'scoresHelp' : 'liveHelp'}`) }}</span></div></article></section>
    <section class="org-filter-bar org-match-filters">
      <label class="org-select-label org-match-filter-competition"><span>{{ t('organizer.pages.matches.competition') }}</span><select v-model="competitionFilter"><option value="all">{{ t('organizer.pages.matches.allCompetitions') }}</option><option v-for="item in competitionOptions" :key="item.id" :value="item.id">{{ item.title || item.name }}</option></select></label>
      <label class="org-select-label org-match-filter-type"><span>{{ t('organizer.pages.matches.competitionType') }}</span><select v-model="typeFilter"><option value="all">{{ t('organizer.pages.matches.allTypes') }}</option><option value="tournament">{{ t('organizer.common.tournament') }}</option><option value="league">{{ t('organizer.common.league') }}</option></select></label>
      <label class="org-select-label org-match-filter-round"><span>{{ t('organizer.pages.matches.round') }}</span><select v-model="roundFilter"><option value="all">{{ t('organizer.pages.matches.allRounds') }}</option><option v-for="round in roundOptions" :key="round" :value="round">{{ roundLabel(round) }}</option></select></label>
      <label class="org-select-label org-match-filter-status"><span>{{ t('organizer.pages.matches.status') }}</span><select v-model="statusFilter"><option value="all">{{ t('organizer.pages.matches.allStatuses') }}</option><option value="live">{{ t('organizer.status.live') }}</option><option value="ready">{{ t('organizer.status.ready') }}</option><option value="scheduledReady">{{ t('organizer.pages.matches.scheduled') }} · {{ t('organizer.status.ready') }}</option><option value="unscheduled">{{ t('organizer.leagueLifecycle.notScheduledYet') }}</option><option value="waitingForPlayers">{{ t('organizer.status.waitingForPlayers') }}</option><option value="completed">{{ t('organizer.status.completed') }}</option></select></label>
      <label class="org-select-label org-match-filter-venue"><span>{{ t('organizer.pages.matches.venue') }}</span><select v-model="venueFilter"><option value="all">{{ t('organizer.pages.matches.allVenues') }}</option><option value="unassigned">{{ t('organizer.pages.matches.venueUnassigned') }}</option><option v-for="venue in venueOptions" :key="venue.id" :value="venue.id">{{ venue.name }}</option></select></label>
      <label class="org-search org-match-filter-search"><svg class="org-icon" aria-hidden="true"><use href="#i-search" /></svg><input v-model="query" type="search" maxlength="100" :placeholder="t('organizer.pages.matches.search')"></label>
      <button class="org-button org-button--outline org-match-filter-clear" type="button" @click="clearFilters"><svg class="org-icon" aria-hidden="true"><use href="#td-reset" /></svg>{{ t('organizer.pages.matches.clear') }}</button>
    </section>
    <section class="org-panel org-match-table-panel"><header class="org-panel-heading"><h2><svg class="org-icon org-gold" aria-hidden="true"><use href="#i-calendar" /></svg>{{ t('organizer.pages.matches.tableTitle') }} <span>({{ Number(matchesPagination?.total ?? matches.length) }})</span></h2></header>
      <p v-if="loading && !matches.length" class="org-load-state" role="status">{{ t('common.status.loading') }}</p>
      <div v-else-if="loadError" class="org-load-state" role="alert"><span>{{ loadError }}</span><button class="org-button org-button--outline" type="button" @click="loadMatches(page)">{{ t('common.actions.retry') }}</button></div>
      <div v-else-if="visible.length" class="org-table-wrap org-match-table-wrap" tabindex="0" role="region" :aria-label="t('organizer.pages.matches.tableTitle')" :aria-busy="loading"><table class="org-table org-global-match-table"><colgroup><col class="match-col-date"><col class="match-col-players"><col class="match-col-competition"><col class="match-col-round"><col class="match-col-venue"><col class="match-col-stream"><col class="match-col-status"><col class="match-col-score"><col class="match-col-action"></colgroup><thead><tr><th>{{ t('organizer.common.dateTime') }}</th><th>{{ t('organizer.common.player') }}</th><th>{{ t('organizer.pages.matches.competition') }}</th><th>{{ t('organizer.pages.matches.round') }}</th><th>{{ t('organizer.pages.matches.venue') }}</th><th>{{ t('organizer.pages.matches.streamUrl') }}</th><th>{{ t('organizer.pages.matches.status') }}</th><th>{{ t('organizer.pages.matches.score') }}</th><th>{{ t('organizer.pages.matches.action') }}</th></tr></thead><tbody><tr v-for="(match, index) in visible" :key="match.id"><td><time v-if="match.dateTime" :datetime="match.dateTime">{{ d(new Date(match.dateTime), 'short') }}<small>{{ new Date(match.dateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }}</small></time><span v-else class="org-muted">{{ match.scheduleState === 'unscheduled' ? t('organizer.leagueLifecycle.notScheduledYet') : t('organizer.common.none') }}</span></td><td><div class="org-vs-players"><span><img v-if="playerForSlot(match, 1)?.image" :src="playerForSlot(match, 1).image" alt=""><bdi dir="auto">{{ playerForSlot(match, 1)?.name || t('organizer.common.none') }}</bdi></span><template v-if="match.isPlayer2Bye"><span><bdi>{{ t('organizer.pages.tournament.bye') }}</bdi></span></template><template v-else><b>{{ t('playerDetails.vs') }}</b><span><img v-if="playerForSlot(match, 2)?.image" :src="playerForSlot(match, 2).image" alt=""><bdi dir="auto">{{ playerForSlot(match, 2)?.name || t('organizer.pages.tournament.opponentTbd') }}</bdi></span></template></div></td><td><div class="org-event-identity"><img v-if="matchCompetition(match)?.cover || matchCompetition(match)?.image" :src="matchCompetition(match).cover || matchCompetition(match).image" alt=""><span><bdi dir="auto">{{ matchCompetition(match)?.title || matchCompetition(match)?.name || t('organizer.common.none') }}</bdi><small>{{ competitionType(match) === 'league' ? t('organizer.common.league') : t('organizer.common.tournament') }}</small></span></div></td><td><span class="org-match-round-cell">{{ t('organizer.leagueManagement.round', { round: match.round_number ?? match.roundIndex + 1 }) }}<small>#{{ match.matchNumber }} · {{ roundLabel(match.roundType || match.round) }}</small></span></td><td><span class="org-venue-cell"><svg class="org-icon" aria-hidden="true"><use href="#i-pin" /></svg>{{ match.scheduleState === 'unscheduled' ? t('organizer.leagueLifecycle.notScheduledYet') : getVenue(match.venueId, match)?.name || t('organizer.pages.matches.venueUnassigned') }}<small v-if="match.scheduleState !== 'unscheduled' && match.table"> · {{ t('organizer.pages.tournament.tableNumber', { number: match.table }) }}</small></span></td><td><a v-if="match.streamUrl" class="org-stream-link" :href="match.streamUrl" target="_blank" rel="noreferrer">{{ t('organizer.pages.matches.streamUrl') }}</a><span v-else class="org-muted">{{ t('organizer.common.none') }}</span></td><td><span class="org-status" :class="statusClass(match)">{{ statusLabel(match) }}</span></td><td><strong>{{ resultText(match) }}</strong></td><td class="org-match-actions-cell"><OrganizerMatchActionsMenu :can-view="canViewMatch(match)" :can-start="canStartMatch(match)" :can-continue="canContinueMatch(match)" :can-schedule="canSchedule(match)" :schedule-label="match.scheduleState === 'unscheduled' ? t('organizer.pages.matches.scheduleMatch') : t('organizer.pages.matches.reschedule')" :can-set-winner="canSetWinner(match)" :open-above="index >= visible.length - 2" @view="menuAction('view', match)" @continue="menuAction('continue', match)" @start="menuAction('start', match)" @schedule="menuAction('schedule', match)" @winner="menuAction('winner', match)" /></td></tr></tbody></table></div><p v-else class="org-empty">{{ hasActiveFilters ? t('organizer.pages.matches.emptyPage') : t('organizer.pages.matches.noMatches') }}</p>
      <nav v-if="totalPages > 1" class="org-match-pagination" :aria-label="t('organizer.pages.matches.pagination')">
        <div class="org-match-pagination__controls" role="group" :aria-busy="loading">
          <button class="org-match-pagination__step" type="button" :aria-label="t('organizer.pages.matches.previousPage')" :disabled="page <= 1 || loading" @click="goToPage(page - 1)"><svg class="org-icon org-match-pagination__arrow org-directional" aria-hidden="true"><use href="#ca-chevron" /></svg><span>{{ t('common.actions.previous') }}</span></button>
          <div class="org-match-pagination__pages">
            <template v-for="item in paginationPages" :key="`${item.type}-${item.value}`">
              <span v-if="item.type === 'ellipsis'" class="org-match-pagination__ellipsis" aria-hidden="true">…</span>
              <button v-else class="org-match-pagination__page" type="button" :aria-current="page === item.value ? 'page' : undefined" :disabled="loading || page === item.value" @click="goToPage(item.value)">{{ item.value }}</button>
            </template>
          </div>
          <button class="org-match-pagination__step" type="button" :aria-label="t('organizer.pages.matches.nextPage')" :disabled="page >= totalPages || loading" @click="goToPage(page + 1)"><span>{{ t('common.actions.next') }}</span><svg class="org-icon org-match-pagination__arrow org-match-pagination__arrow--next" aria-hidden="true"><use href="#ca-chevron" /></svg></button>
        </div>
        <p class="org-match-pagination__summary" aria-live="polite">{{ t('organizer.pages.matches.pageOf', { page, pages: totalPages, total: Number(matchesPagination?.total) || 0 }) }}<span v-if="loading"> · {{ t('common.status.loading') }}</span></p>
        <div v-if="pageError" class="org-match-pagination__error" role="alert"><span>{{ pageError }}</span><button type="button" @click="retryFailedPage">{{ t('common.actions.retry') }}</button></div>
      </nav>
    </section>
    <UpdateMatchScheduleDialog v-if="scheduleMatch" :key="scheduleMatch.id" :match="scheduleMatch" :venues="scheduleVenues" :competition="scheduleCompetition" :timezone-settings-to="timezoneSettingsTo(scheduleMatch)" :loading="scheduleContextLoading" :context-error="scheduleContextError" :saving="scheduleSaving" :error="scheduleError" :field-errors="scheduleFieldErrors" @retry-context="loadScheduleContext" @close="!scheduleSaving && (scheduleMatchId = null)" @clear-error="scheduleError = ''; scheduleFieldErrors = {}" @submit="submitSchedule" />
    <SetMatchWinnerDialog v-if="winnerMatch" :match="winnerMatch" :discipline="matchCompetition(winnerMatch)?.discipline || matchCompetition(winnerMatch)?.game_type || ''" :saving="winnerSaving" :error="winnerError" @close="!winnerSaving && (winnerMatchId = null)" @submit="submitWinner" />
  </div>
</template>
