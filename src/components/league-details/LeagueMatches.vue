<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { useI18n } from 'vue-i18n';
import {
  filterLeagueMatches,
  getPublicLeagueMatchRoute,
  getLeagueRoundNumbers,
  getLeagueMatchResult,
  groupLeagueMatches,
  paginateLeagueMatches,
  LEAGUE_MATCHES_PER_PAGE,
} from '../../utils/leagueMatches';

const props = defineProps({
  league: { type: Object, required: true },
  resource: { type: Object, default: null },
  indexResource: { type: Object, default: () => ({}) },
  roundCounts: { type: Object, default: () => ({}) },
  roundCountsLoading: { type: Object, default: () => ({}) },
  roundCountsErrors: { type: Object, default: () => ({}) },
  totalMatchCount: { type: Number, default: null },
});
const emit = defineEmits(['page', 'round', 'search', 'rounds-visible', 'retry']);
const { locale, t } = useI18n();

const roundRail = ref(null);
const activeRound = ref(props.resource?.query?.roundNumber ?? null);
const searchInput = ref('');
const statusFilter = ref('');
const scheduleFilter = ref('');
const filtersOpen = ref(false);
const searchPage = ref(1);
const expandedRounds = ref(new Set());
let searchTimer;

const searchActive = computed(() => Boolean(searchInput.value.trim() || statusFilter.value || scheduleFilter.value));
const scopeKey = computed(() => (activeRound.value == null ? 'all' : String(activeRound.value)));
const searchResource = computed(() => props.indexResource?.[scopeKey.value] || null);
const roundsForNavigation = computed(() => getLeagueRoundNumbers(props.league.rounds, props.resource?.items || []));
const formatLabel = computed(() => {
  const format = String(props.league.format || '').trim();
  return format.toLowerCase().replace(/\s+/g, '_') === 'round_robin' ? t('leagueMatchesPage.roundRobin') : format || t('leagueMatchesPage.roundRobin');
});

watch(() => props.resource?.query?.roundNumber, (value) => {
  const nextRound = value == null ? null : Number(value);
  if (activeRound.value !== nextRound) activeRound.value = nextRound;
});

function requestSearch() {
  window.clearTimeout(searchTimer);
  searchPage.value = 1;
  if (!searchActive.value) return;
  searchTimer = window.setTimeout(() => emit('search', { roundNumber: activeRound.value }), 260);
}

watch([searchInput, statusFilter, scheduleFilter], requestSearch);
watch(activeRound, async (roundNumber) => {
  searchPage.value = 1;
  expandedRounds.value = new Set();
  emit('round', { roundNumber, searchActive: searchActive.value });
  if (searchActive.value) requestSearch();
  if (roundNumber == null) return;
  await nextTick();
  roundRail.value?.querySelector(`[data-round="${roundNumber}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
});

const allSearchMatches = computed(() => (searchResource.value?.loaded
  ? filterLeagueMatches(searchResource.value.items, {
    query: searchInput.value,
    status: statusFilter.value,
    schedule: scheduleFilter.value,
  })
  : []));
const visibleMatches = computed(() => {
  if (searchActive.value) return paginateLeagueMatches(allSearchMatches.value, searchPage.value).items;
  return props.resource?.items || [];
});
const groups = computed(() => groupLeagueMatches(visibleMatches.value));
const filteredGroups = computed(() => (searchActive.value ? groupLeagueMatches(allSearchMatches.value) : []));
const pagination = computed(() => {
  if (searchActive.value) return paginateLeagueMatches(allSearchMatches.value, searchPage.value).pagination;
  return props.resource?.pagination || { total: 0, perPage: LEAGUE_MATCHES_PER_PAGE, currentPage: 1, totalPages: 1 };
});
const loading = computed(() => (searchActive.value
  ? Boolean(searchResource.value?.loading || (!searchResource.value?.loaded && !searchResource.value?.error))
  : Boolean(props.resource?.loading && !props.resource?.items?.length)));
const error = computed(() => (searchActive.value ? searchResource.value?.error : props.resource?.error));
const pageStart = computed(() => (pagination.value.total ? (pagination.value.currentPage - 1) * pagination.value.perPage + 1 : 0));
const pageEnd = computed(() => Math.min(pagination.value.currentPage * pagination.value.perPage, pagination.value.total));
const headingTotal = computed(() => props.totalMatchCount ?? (activeRound.value == null ? props.resource?.pagination?.total : null));

watch(() => groups.value.map((round) => round.roundNumber == null ? 'unspecified' : round.roundNumber).join(','), (roundsKey) => {
  if (!roundsKey) return;
  const roundNumbers = groups.value.map((round) => round.roundNumber).filter((number) => number != null);
  if (!searchActive.value && activeRound.value == null && roundNumbers.length) emit('rounds-visible', roundNumbers);

  const nextExpanded = new Set();
  if (activeRound.value != null) {
    groups.value.forEach((round) => nextExpanded.add(roundKey(round)));
  } else if (searchActive.value) {
    groups.value.forEach((round) => nextExpanded.add(roundKey(round)));
  } else {
    groups.value.slice(0, 2).forEach((round) => nextExpanded.add(roundKey(round)));
  }
  expandedRounds.value = nextExpanded;
}, { immediate: true });

function roundKey(round) { return round.roundNumber == null ? 'unspecified' : String(round.roundNumber); }
function selectRound(roundNumber) {
  const nextRound = roundNumber == null ? null : Number(roundNumber);
  if (activeRound.value === nextRound) return;
  activeRound.value = nextRound;
}
function toggleRound(round) {
  const key = roundKey(round);
  const next = new Set(expandedRounds.value);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  expandedRounds.value = next;
}
function isExpanded(round) { return expandedRounds.value.has(roundKey(round)); }
function scrollRoundRail(direction) {
  roundRail.value?.scrollBy({ left: direction * Math.max(220, roundRail.value.clientWidth * 0.65), behavior: 'smooth' });
}
function roundCount(round) {
  if (searchActive.value) {
    return filteredGroups.value.find((item) => item.roundNumber === round.roundNumber)?.matches.length ?? 0;
  }
  if (activeRound.value != null && Number(activeRound.value) === Number(round.roundNumber)) {
    return Number(props.resource?.query?.roundNumber) === Number(activeRound.value) ? props.resource?.pagination?.total ?? null : null;
  }
  if (round.roundNumber == null) return null;
  return props.roundCounts?.[round.roundNumber] ?? null;
}
function roundCountLabel(round) {
  const count = roundCount(round);
  if (count != null) return t(searchActive.value ? 'leagueMatchesPage.matchingCount' : 'leagueMatchesPage.roundCount', { count });
  if (props.roundCountsLoading?.[round.roundNumber]) return t('leagueMatchesPage.countLoading');
  if (props.roundCountsErrors?.[round.roundNumber]) return t('leagueMatchesPage.countUnavailable');
  return t('leagueMatchesPage.countLoading');
}
function roundDateLabel(round) {
  if (searchActive.value || round.roundNumber == null) return '';
  const expected = roundCount(round);
  if (expected == null || round.matches.length !== expected) return '';
  const scheduled = round.matches.filter((match) => match.scheduledAt);
  if (!scheduled.length) return t('leagueMatchesPage.unscheduledRound');
  if (scheduled.length !== round.matches.length) return t('leagueMatchesPage.scheduleVaries');
  const labels = new Set(scheduled.map((match) => dateOnlyLabel(match.scheduledAt, match.timezone)));
  if (labels.size !== 1) return t('leagueMatchesPage.scheduleVaries');
  return [...labels][0];
}
function dateOnlyLabel(value, timezone) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(locale.value, { dateStyle: 'medium', ...(timezone ? { timeZone: timezone } : {}) }).format(date);
}
function dateTimeLabel(value, timezone) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(locale.value, { dateStyle: 'short', timeStyle: 'short', ...(timezone ? { timeZone: timezone } : {}) }).format(date);
}
function statusLabel(status) {
  const key = `leagueMatchesPage.${status}`;
  return t(key) === key ? status : t(key);
}
function resultFor(match) { return getLeagueMatchResult(match); }
function detailsRoute(match) { return getPublicLeagueMatchRoute(match); }
function winnerIs(match, playerId) {
  return match.winnerId != null && playerId != null && String(match.winnerId) === String(playerId);
}
function handlePage(page) {
  if (searchActive.value) {
    searchPage.value = page;
    return;
  }
  emit('page', { page, roundNumber: activeRound.value });
}
function clearFilters() {
  searchInput.value = '';
  statusFilter.value = '';
  scheduleFilter.value = '';
  filtersOpen.value = false;
  searchPage.value = 1;
}
function retry() {
  if (searchActive.value) emit('retry', { kind: 'index', roundNumber: activeRound.value });
  else emit('retry', { kind: 'matches' });
}
onBeforeUnmount(() => window.clearTimeout(searchTimer));
</script>

<template>
  <section class="ld-league-matches lm-page">
    <header class="lm-heading">
      <div class="lm-heading__copy">
        <span class="lm-eyebrow">{{ $t('leagueMatchesPage.eyebrow') }}</span>
        <h2>{{ $t('leagueMatchesPage.title') }}</h2>
        <p>{{ $t('leagueMatchesPage.description') }}</p>
      </div>
      <div class="lm-format" :aria-label="$t('leagueMatchesPage.format')">
        <span>{{ formatLabel }}</span>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5" /></svg>
      </div>
    </header>

    <section class="lm-fixtures" :aria-label="$t('leagueMatchesPage.title')">
      <div class="lm-toolbar">
        <div class="lm-round-picker">
          <button class="lm-rail-control" type="button" :aria-label="$t('leagueMatchesPage.previousRounds')" @click="scrollRoundRail(-1)">
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12.5 4.5-5.5 5.5 5.5 5.5" /></svg>
          </button>
          <nav ref="roundRail" class="lm-round-rail" :aria-label="$t('leagueMatchesPage.allRounds')">
            <button type="button" class="lm-round-chip" :class="{ 'is-active': activeRound == null }" :aria-pressed="activeRound == null" @click="selectRound(null)">{{ $t('leagueMatchesPage.allRounds') }}</button>
            <button
              v-for="roundNumber in roundsForNavigation"
              :key="roundNumber"
              type="button"
              class="lm-round-chip"
              :class="{ 'is-active': Number(activeRound) === roundNumber }"
              :data-round="roundNumber"
              :aria-pressed="Number(activeRound) === roundNumber"
              @click="selectRound(roundNumber)"
            >{{ $t('leagueMatchesPage.round', { number: roundNumber }) }}</button>
          </nav>
          <button class="lm-rail-control" type="button" :aria-label="$t('leagueMatchesPage.nextRounds')" @click="scrollRoundRail(1)">
            <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.5 4.5 5.5 5.5-5.5 5.5" /></svg>
          </button>
        </div>

        <div class="lm-controls">
          <label class="lm-search">
            <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.7" cy="8.7" r="5.5" /><path d="m13 13 4 4" /></svg>
            <span class="visually-hidden">{{ $t('leagueMatchesPage.searchPlaceholder') }}</span>
            <input v-model="searchInput" type="search" :placeholder="$t('leagueMatchesPage.searchPlaceholder')" autocomplete="off">
          </label>
          <div class="lm-filter-wrap">
            <button class="lm-filter-toggle" :class="{ 'is-active': statusFilter || scheduleFilter }" type="button" :aria-label="$t('leagueMatchesPage.filters')" :aria-expanded="filtersOpen" @click="filtersOpen = !filtersOpen">
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M5.5 10h9M8 15h4" /></svg>
              <span>{{ $t('leagueMatchesPage.filters') }}</span>
              <i v-if="statusFilter || scheduleFilter" aria-hidden="true"></i>
            </button>
            <div v-if="filtersOpen" class="lm-filter-panel">
              <label>
                <span>{{ $t('leagueMatchesPage.statusFilter') }}</span>
                <select v-model="statusFilter">
                  <option value="">{{ $t('leagueMatchesPage.allStatuses') }}</option>
                  <option value="waiting_for_players">{{ $t('leagueMatchesPage.waiting_for_players') }}</option>
                  <option value="ready">{{ $t('leagueMatchesPage.ready') }}</option>
                  <option value="in_progress">{{ $t('leagueMatchesPage.in_progress') }}</option>
                  <option value="completed">{{ $t('leagueMatchesPage.completed') }}</option>
                </select>
              </label>
              <label>
                <span>{{ $t('leagueMatchesPage.scheduleFilter') }}</span>
                <select v-model="scheduleFilter">
                  <option value="">{{ $t('leagueMatchesPage.allSchedules') }}</option>
                  <option value="scheduled">{{ $t('leagueMatchesPage.scheduled') }}</option>
                  <option value="unscheduled">{{ $t('leagueMatchesPage.unscheduled') }}</option>
                </select>
              </label>
              <button v-if="statusFilter || scheduleFilter" class="lm-clear-filters" type="button" @click="clearFilters">{{ $t('common.actions.clearFilters') }}</button>
            </div>
          </div>
        </div>
      </div>
      <p class="lm-search-help">{{ $t('leagueMatchesPage.searchHelp') }}</p>
      <div v-if="headingTotal != null" class="lm-total-count" aria-live="polite">
        {{ $t('leagueData.matchCount', { count: headingTotal }) }}
        <span v-if="activeRound != null"> · {{ $t('leagueMatchesPage.round', { number: activeRound }) }}</span>
      </div>

      <p v-if="loading" class="lm-state" role="status">
        <span class="lm-spinner" aria-hidden="true"></span>{{ $t(searchActive ? 'leagueMatchesPage.loadingAll' : 'leagueMatchesPage.loading') }}
      </p>
      <div v-else-if="error" class="lm-state lm-state--error" role="alert">
        <p>{{ error || $t(searchActive ? 'leagueMatchesPage.searchError' : 'leagueMatchesPage.loadError') }}</p>
        <button type="button" @click="retry">{{ $t('leagueMatchesPage.retry') }}</button>
      </div>
      <p v-else-if="!searchActive && !resource?.items?.length && !resource?.loading" class="lm-state lm-state--empty">
        {{ pagination.total ? $t('leagueMatchesPage.noResults') : $t('leagueMatchesPage.empty') }}
      </p>
      <p v-else-if="searchActive && searchResource?.loaded && !allSearchMatches.length" class="lm-state lm-state--empty">
        {{ $t('leagueMatchesPage.noResults') }}
      </p>

      <div v-if="!loading && !error && groups.length" class="lm-round-list">
        <section v-for="round in groups" :key="roundKey(round)" class="lm-round-section">
          <h3 class="visually-hidden">{{ round.roundNumber == null ? $t('leagueMatchesPage.roundUnspecified') : $t('leagueMatchesPage.round', { number: round.roundNumber }) }}</h3>
          <button class="lm-round-heading" type="button" :aria-expanded="isExpanded(round)" @click="toggleRound(round)">
            <span class="lm-round-number" aria-hidden="true">{{ round.roundNumber ?? '—' }}</span>
            <span class="lm-round-title">
              <strong>{{ round.roundNumber == null ? $t('leagueMatchesPage.roundUnspecified') : $t('leagueMatchesPage.round', { number: round.roundNumber }) }}</strong>
              <small>{{ roundDateLabel(round) }}</small>
            </span>
            <span class="lm-round-count">{{ roundCountLabel(round) }}</span>
            <svg class="lm-round-chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5" /></svg>
          </button>

          <Transition name="lm-expand">
            <div v-show="isExpanded(round)" class="lm-round-body">
              <div class="lm-table-scroll">
                <table class="lm-match-table">
                  <colgroup><col class="col-match"><col class="col-player"><col class="col-result"><col class="col-player"><col class="col-table"><col class="col-status"><col class="col-action"></colgroup>
                  <thead>
                    <tr>
                      <th scope="col">{{ $t('leagueMatchesPage.match') }}</th>
                      <th scope="col">{{ $t('leagueMatchesPage.player1') }}</th>
                      <th scope="col" class="is-center">{{ $t('leagueMatchesPage.result') }}</th>
                      <th scope="col">{{ $t('leagueMatchesPage.player2') }}</th>
                      <th scope="col">{{ $t('leagueMatchesPage.table') }}</th>
                      <th scope="col">{{ $t('leagueMatchesPage.statusLabel') }}</th>
                      <th scope="col"><span class="visually-hidden">{{ $t('leagueMatchesPage.details') }}</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="match in round.matches" :key="match.id" class="lm-match-row">
                      <td class="lm-match-number">#{{ match.matchNumber ?? match.id }}</td>
                      <td>
                        <span class="lm-player" :class="{ 'is-winner': winnerIs(match, match.player1Id) }">
                          <img v-if="match.player1?.image" class="lm-avatar" :src="match.player1.image" alt="" loading="lazy">
                          <span v-else class="lm-avatar lm-avatar--empty" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M5.5 20c.5-3.5 2.8-5.5 6.5-5.5s6 2 6.5 5.5"/></svg></span>
                          <span class="lm-player__identity">
                            <strong>{{ match.player1?.name || $t('leagueData.playerTbd') }}</strong>
                            <small v-if="winnerIs(match, match.player1Id)">{{ $t('leagueMatchesPage.winner') }}</small>
                          </span>
                          <span v-if="match.player1?.flag" class="lm-flag" :aria-label="match.player1.country" :title="match.player1.country">{{ match.player1.flag }}</span>
                        </span>
                      </td>
                      <td class="is-center"><span class="lm-result" :class="`is-${resultFor(match).type}`">
                        <template v-if="resultFor(match).type === 'score'"><b>{{ resultFor(match).player1Score ?? '—' }}</b><i>–</i><b>{{ resultFor(match).player2Score ?? '—' }}</b></template>
                        <span v-else-if="resultFor(match).type === 'winner'">{{ $t('leagueMatchesPage.winnerOnly') }}</span>
                        <template v-else><b>—</b><i>–</i><b>—</b></template>
                      </span></td>
                      <td>
                        <span class="lm-player lm-player--second" :class="{ 'is-winner': winnerIs(match, match.player2Id) }">
                          <img v-if="match.player2?.image" class="lm-avatar" :src="match.player2.image" alt="" loading="lazy">
                          <span v-else class="lm-avatar lm-avatar--empty" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M5.5 20c.5-3.5 2.8-5.5 6.5-5.5s6 2 6.5 5.5"/></svg></span>
                          <span class="lm-player__identity">
                            <strong>{{ match.player2?.name || $t('leagueData.playerTbd') }}</strong>
                            <small v-if="winnerIs(match, match.player2Id)">{{ $t('leagueMatchesPage.winner') }}</small>
                          </span>
                          <span v-if="match.player2?.flag" class="lm-flag" :aria-label="match.player2.country" :title="match.player2.country">{{ match.player2.flag }}</span>
                        </span>
                      </td>
                      <td class="lm-table-cell" :title="[match.venueName, match.venueCity].filter(Boolean).join(', ')">
                        <span v-if="match.tableNumber != null">{{ $t('leagueData.table', { number: match.tableNumber }) }}</span>
                        <span v-else class="is-unassigned">{{ $t('leagueMatchesPage.noTable') }}</span>
                      </td>
                      <td>
                        <span class="lm-status" :class="`is-${match.status}`"><i aria-hidden="true"></i>{{ statusLabel(match.status) }}</span>
                        <small class="lm-status__schedule">{{ match.scheduledAt ? dateTimeLabel(match.scheduledAt, match.timezone) : $t('leagueMatchesPage.unscheduled') }}</small>
                      </td>
                      <td class="lm-action-cell">
                        <RouterLink v-if="detailsRoute(match)" class="lm-details" :to="detailsRoute(match)" :aria-label="$t('leagueMatchesPage.liveDetails', { number: match.matchNumber ?? match.id })">
                          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.5 4.5 5.5 5.5-5.5 5.5" /></svg>
                        </RouterLink>
                        <button v-else class="lm-details is-unavailable" type="button" disabled :title="$t('leagueMatchesPage.publicDetailsUnavailable')" :aria-label="$t('leagueMatchesPage.details')">
                          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.5 4.5 5.5 5.5-5.5 5.5" /></svg>
                        </button>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div class="lm-mobile-list">
                <article v-for="match in round.matches" :key="match.id" class="lm-mobile-match">
                  <header>
                    <strong>#{{ match.matchNumber ?? match.id }}</strong>
                    <span class="lm-status" :class="`is-${match.status}`"><i aria-hidden="true"></i>{{ statusLabel(match.status) }}</span>
                    <RouterLink v-if="detailsRoute(match)" class="lm-details" :to="detailsRoute(match)" :aria-label="$t('leagueMatchesPage.liveDetails', { number: match.matchNumber ?? match.id })"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.5 4.5 5.5 5.5-5.5 5.5" /></svg></RouterLink>
                    <button v-else class="lm-details is-unavailable" type="button" disabled :title="$t('leagueMatchesPage.publicDetailsUnavailable')" :aria-label="$t('leagueMatchesPage.details')"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.5 4.5 5.5 5.5-5.5 5.5" /></svg></button>
                  </header>
                  <div class="lm-mobile-match__players">
                    <span class="lm-mobile-player" :class="{ 'is-winner': winnerIs(match, match.player1Id) }">
                      <img v-if="match.player1?.image" class="lm-avatar" :src="match.player1.image" alt="" loading="lazy">
                      <span v-else class="lm-avatar lm-avatar--empty" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M5.5 20c.5-3.5 2.8-5.5 6.5-5.5s6 2 6.5 5.5"/></svg></span>
                      <span><strong>{{ match.player1?.name || $t('leagueData.playerTbd') }}</strong><small v-if="winnerIs(match, match.player1Id)">{{ $t('leagueMatchesPage.winner') }}</small></span>
                    </span>
                    <span class="lm-mobile-result" :class="`is-${resultFor(match).type}`">
                      <template v-if="resultFor(match).type === 'score'">{{ resultFor(match).player1Score ?? '—' }}–{{ resultFor(match).player2Score ?? '—' }}</template>
                      <span v-else-if="resultFor(match).type === 'winner'">{{ $t('leagueMatchesPage.winnerOnly') }}</span>
                      <template v-else>—</template>
                    </span>
                    <span class="lm-mobile-player lm-mobile-player--second" :class="{ 'is-winner': winnerIs(match, match.player2Id) }">
                      <img v-if="match.player2?.image" class="lm-avatar" :src="match.player2.image" alt="" loading="lazy">
                      <span v-else class="lm-avatar lm-avatar--empty" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M5.5 20c.5-3.5 2.8-5.5 6.5-5.5s6 2 6.5 5.5"/></svg></span>
                      <span><strong>{{ match.player2?.name || $t('leagueData.playerTbd') }}</strong><small v-if="winnerIs(match, match.player2Id)">{{ $t('leagueMatchesPage.winner') }}</small></span>
                    </span>
                  </div>
                  <footer>
                    <span>{{ match.tableNumber != null ? $t('leagueData.table', { number: match.tableNumber }) : $t('leagueMatchesPage.noTable') }}</span>
                    <span>{{ match.scheduledAt ? dateTimeLabel(match.scheduledAt, match.timezone) : $t('leagueMatchesPage.unscheduled') }}</span>
                  </footer>
                </article>
              </div>
            </div>
          </Transition>
        </section>
      </div>

      <nav v-if="pagination.totalPages > 1 && !loading && !error" class="lm-pagination" :aria-label="$t(searchActive ? 'leagueMatchesPage.allPagination' : activeRound == null ? 'leagueMatchesPage.allPagination' : 'leagueMatchesPage.roundPagination')">
        <span>{{ $t('leagueMatchesPage.showing', { from: pageStart, to: pageEnd, total: pagination.total }) }}</span>
        <div>
          <button type="button" :disabled="pagination.currentPage <= 1" @click="handlePage(pagination.currentPage - 1)">{{ $t('leagueMatchesPage.previous') }}</button>
          <span>{{ $t('leagueMatchesPage.page', { page: pagination.currentPage, pages: pagination.totalPages }) }}</span>
          <button type="button" :disabled="pagination.currentPage >= pagination.totalPages" @click="handlePage(pagination.currentPage + 1)">{{ $t('leagueMatchesPage.next') }}</button>
        </div>
      </nav>
      <p v-if="resource?.loading && resource.items?.length && !searchActive" class="lm-inline-loading" role="status">{{ $t('leagueMatchesPage.loading') }}</p>
    </section>
  </section>
</template>

<style scoped>
.lm-page{min-width:0;color:var(--text-primary)}
.lm-heading{position:relative;display:flex;min-height:118px;align-items:flex-start;justify-content:space-between;gap:20px;overflow:hidden;margin:0 0 16px;padding:16px 14px 18px;border-radius:12px;background-image:linear-gradient(90deg,color-mix(in srgb,var(--bg-base) 97%,transparent) 0%,color-mix(in srgb,var(--bg-base) 88%,transparent) 43%,color-mix(in srgb,var(--bg-base) 35%,transparent) 100%),url('/images/background.png');background-position:center,72% 52%;background-size:cover,cover;background-repeat:no-repeat}
.lm-heading__copy{position:relative;z-index:1;max-width:680px}.lm-eyebrow{display:block;margin-bottom:5px;color:var(--accent-text);font-size:.68rem;font-weight:800;letter-spacing:.22em;text-transform:uppercase}.lm-heading h2{margin:0;color:var(--text-primary);font-size:clamp(1.7rem,3vw,2.5rem);font-weight:820;letter-spacing:-.05em;line-height:1.05}.lm-heading p{margin:7px 0 0;color:var(--text-secondary);font-size:.91rem;line-height:1.45}
.lm-format{position:relative;z-index:1;display:flex;min-width:136px;min-height:36px;align-items:center;justify-content:space-between;gap:15px;margin-top:8px;padding:0 12px;border:1px solid var(--border-subtle);border-radius:9px;background:color-mix(in srgb,var(--surface-1) 90%,transparent);color:var(--text-primary);font-size:.78rem;font-weight:700;white-space:nowrap}.lm-format svg,.lm-round-chevron,.lm-rail-control svg,.lm-search svg,.lm-filter-toggle svg,.lm-details svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-linecap:round;stroke-linejoin:round;stroke-width:1.7}
.lm-fixtures{min-width:0;padding:10px 10px 12px;border:1px solid var(--border-subtle);border-radius:12px;background:color-mix(in srgb,var(--surface-1) 86%,transparent)}
.lm-toolbar{display:flex;min-width:0;align-items:center;justify-content:space-between;gap:14px}.lm-round-picker{display:flex;min-width:0;align-items:center;gap:6px}.lm-rail-control{display:grid;width:32px;height:34px;flex:0 0 32px;place-items:center;border:1px solid var(--border-subtle);border-radius:8px;background:var(--surface-1);color:var(--text-secondary);cursor:pointer}.lm-rail-control:hover{border-color:var(--accent-deep);color:var(--accent-deep)}.lm-round-rail{display:flex;min-width:0;align-items:center;gap:6px;overflow-x:auto;padding:2px 1px 6px;scrollbar-width:thin;scrollbar-color:var(--border-strong) transparent;scroll-behavior:smooth}.lm-round-chip{min-height:33px;flex:0 0 auto;padding:0 11px;border:1px solid var(--border-subtle);border-radius:8px;background:var(--surface-1);color:var(--text-secondary);font-size:.73rem;font-weight:650;white-space:nowrap;cursor:pointer;transition:background-color .18s ease,border-color .18s ease,color .18s ease}.lm-round-chip:hover{border-color:var(--accent-deep);color:var(--text-primary)}.lm-round-chip.is-active{border-color:var(--accent-border);background:var(--accent-primary);color:var(--on-accent)}
.lm-controls{display:flex;flex:0 0 auto;align-items:center;gap:8px}.lm-search{display:flex;width:min(230px,24vw);min-width:170px;height:35px;align-items:center;gap:8px;padding:0 10px;border:1px solid var(--border-subtle);border-radius:8px;background:var(--surface-1);color:var(--accent-text)}.lm-search input{width:100%;min-width:0;border:0;outline:0;background:transparent;color:var(--text-primary);font:inherit;font-size:.75rem}.lm-search input::placeholder{color:var(--text-muted);opacity:1}.lm-filter-wrap{position:relative}.lm-filter-toggle{position:relative;display:flex;height:35px;align-items:center;justify-content:center;gap:6px;padding:0 10px;border:1px solid var(--border-subtle);border-radius:8px;background:var(--surface-1);color:var(--text-secondary);font-size:.75rem;cursor:pointer}.lm-filter-toggle:hover,.lm-filter-toggle.is-active{border-color:var(--accent-deep);color:var(--accent-deep)}.lm-filter-toggle svg{width:16px;height:16px}.lm-filter-toggle i{position:absolute;top:6px;inset-inline-end:6px;width:5px;height:5px;border-radius:50%;background:var(--accent-primary)}.lm-filter-panel{position:absolute;z-index:8;top:calc(100% + 7px);inset-inline-end:0;display:grid;width:230px;gap:12px;padding:13px;border:1px solid var(--border-subtle);border-radius:10px;background:var(--surface-1);box-shadow:var(--shadow-md)}.lm-filter-panel label{display:grid;gap:5px;color:var(--text-secondary);font-size:.72rem;font-weight:650}.lm-filter-panel select{height:34px;padding:0 9px;border:1px solid var(--border-subtle);border-radius:7px;background:var(--bg-base);color:var(--text-primary);font:inherit}.lm-clear-filters{justify-self:start;padding:2px 0;border:0;background:none;color:var(--accent-text);font:inherit;font-size:.72rem;font-weight:700;cursor:pointer}.lm-search-help{margin:7px 2px 0;color:var(--text-muted);font-size:.68rem;line-height:1.4}.lm-total-count{margin:8px 2px;color:var(--text-secondary);font-size:.72rem;font-variant-numeric:tabular-nums}
.lm-state{display:flex;min-height:120px;align-items:center;justify-content:center;gap:10px;margin:8px 0 0;padding:20px;border:1px dashed var(--border-subtle);border-radius:9px;color:var(--text-secondary);font-size:.86rem;text-align:center}.lm-state p{margin:0}.lm-state button{padding:7px 11px;border:1px solid var(--border-subtle);border-radius:7px;background:var(--surface-1);color:var(--text-primary);font:inherit;cursor:pointer}.lm-state--error{flex-wrap:wrap;color:var(--color-danger,var(--color-live))}.lm-spinner{width:16px;height:16px;border:2px solid var(--border-strong);border-top-color:var(--accent-border);border-radius:50%;animation:lm-spin .8s linear infinite}@keyframes lm-spin{to{transform:rotate(360deg)}}
.lm-round-list{display:grid;gap:10px;margin-top:8px}.lm-round-section{min-width:0;overflow:hidden;border:1px solid var(--border-subtle);border-radius:10px;background:color-mix(in srgb,var(--surface-1) 92%,transparent)}.lm-round-heading{display:grid;width:100%;min-height:47px;grid-template-columns:26px minmax(0,1fr) auto 18px;align-items:center;gap:9px;padding:6px 10px;border:0;background:color-mix(in srgb,var(--surface-2) 66%,transparent);color:var(--text-primary);text-align:start;cursor:pointer;transition:background .18s ease}.lm-round-heading:hover{background:color-mix(in srgb,var(--accent-deep) 8%,var(--surface-2))}.lm-round-number{display:grid;width:24px;height:28px;place-items:center;border-radius:6px;background:var(--accent-primary);color:var(--on-accent);font-size:.76rem;font-weight:800;font-variant-numeric:tabular-nums}.lm-round-title{display:grid;min-width:0;gap:2px}.lm-round-title strong{overflow:hidden;font-size:.88rem;font-weight:780;text-overflow:ellipsis;white-space:nowrap}.lm-round-title small{min-height:1em;color:var(--text-secondary);font-size:.68rem}.lm-round-count{color:var(--text-secondary);font-size:.71rem;white-space:nowrap}.lm-round-chevron{color:var(--text-secondary);transition:transform .2s ease}.lm-round-heading[aria-expanded="true"] .lm-round-chevron{transform:rotate(180deg)}.lm-round-body{min-width:0;border-top:1px solid var(--border-subtle)}.lm-expand-enter-active,.lm-expand-leave-active{overflow:hidden;transition:opacity .18s ease,transform .18s ease}.lm-expand-enter-from,.lm-expand-leave-to{opacity:0;transform:translateY(-4px)}
.lm-table-scroll{width:100%;overflow-x:auto}.lm-match-table{width:100%;min-width:820px;table-layout:fixed;border-collapse:collapse;text-align:start}.lm-match-table .col-match{width:8%}.lm-match-table .col-player{width:23%}.lm-match-table .col-result{width:14%}.lm-match-table .col-table{width:10%}.lm-match-table .col-status{width:16%}.lm-match-table .col-action{width:6%}.lm-match-table thead{background:var(--surface-2);color:var(--text-secondary)}.lm-match-table th{height:31px;padding:0 9px;font-size:.67rem;font-weight:650;text-align:start;white-space:nowrap}.lm-match-table td{height:48px;padding:5px 9px;border-top:1px solid var(--border-subtle);color:var(--text-secondary);font-size:.72rem}.lm-match-table .is-center{text-align:center}.lm-match-row{transition:background-color .16s ease}.lm-match-row:hover{background:color-mix(in srgb,var(--accent-deep) 5%,var(--surface-1))}.lm-match-number{font-size:.69rem!important;font-variant-numeric:tabular-nums;white-space:nowrap}.lm-player{display:flex;min-width:0;align-items:center;gap:7px;color:var(--text-primary)}.lm-player--second{direction:inherit}.lm-avatar{width:29px;height:29px;flex:0 0 29px;border-radius:50%;object-fit:cover;background:var(--surface-2)}.lm-avatar--empty{display:grid;place-items:center;color:var(--text-muted)}.lm-avatar--empty svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-linecap:round;stroke-linejoin:round;stroke-width:1.4}.lm-player__identity{display:grid;min-width:0;gap:2px}.lm-player__identity strong{overflow:hidden;color:var(--text-primary);font-size:.74rem;font-weight:700;text-overflow:ellipsis;white-space:nowrap}.lm-player__identity small{color:var(--accent-text);font-size:.61rem;font-weight:700}.lm-player.is-winner .lm-player__identity strong{color:var(--accent-text)}.lm-flag{flex:0 0 auto;font-size:.74rem;line-height:1}.lm-result{display:inline-flex;max-width:100%;align-items:center;justify-content:center;gap:7px;color:var(--text-primary);font-variant-numeric:tabular-nums}.lm-result b{display:grid;min-width:25px;height:25px;place-items:center;border-radius:5px;background:color-mix(in srgb,var(--accent-primary) 9%,var(--surface-2));color:var(--accent-text);font-size:.85rem;font-weight:800}.lm-result i{color:var(--text-muted);font-style:normal}.lm-result.is-winner{color:var(--text-secondary);font-size:.64rem;line-height:1.3}.lm-table-cell{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.is-unassigned{color:var(--text-muted)}.lm-status{display:inline-flex;align-items:center;gap:6px;color:var(--text-secondary);font-size:.68rem;white-space:nowrap}.lm-status>i{width:6px;height:6px;flex:0 0 6px;border-radius:50%;background:var(--text-muted)}.lm-status.is-ready>i{background:var(--success,var(--color-success))}.lm-status.is-in_progress>i{background:var(--color-live)}.lm-status.is-completed>i{background:var(--color-success)}.lm-status.is-waiting_for_players>i{background:var(--text-muted)}.lm-status__schedule{display:block;overflow:hidden;margin-top:3px;color:var(--text-muted);font-size:.61rem;text-overflow:ellipsis;white-space:nowrap}.lm-action-cell{text-align:center}.lm-details{display:inline-grid;width:26px;height:26px;place-items:center;border:1px solid transparent;border-radius:6px;background:transparent;color:var(--text-secondary);text-decoration:none;cursor:pointer}.lm-details:hover{border-color:var(--border-subtle);background:var(--surface-2);color:var(--accent-deep)}.lm-details svg{width:16px;height:16px}.lm-details.is-unavailable{color:var(--text-muted);cursor:not-allowed;opacity:.65}.lm-mobile-list{display:none}
.lm-pagination{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:12px 2px 0;color:var(--text-secondary);font-size:.72rem;font-variant-numeric:tabular-nums}.lm-pagination>div{display:flex;align-items:center;gap:10px}.lm-pagination button{min-height:30px;padding:0 10px;border:1px solid var(--border-subtle);border-radius:7px;background:var(--surface-1);color:var(--text-primary);font:inherit;cursor:pointer}.lm-pagination button:hover:not(:disabled){border-color:var(--accent-border);color:var(--accent-text)}.lm-pagination button:disabled{cursor:not-allowed;opacity:.42}.lm-inline-loading{margin:7px 2px 0;color:var(--text-muted);font-size:.68rem}.visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;clip-path:inset(50%)}
@media(max-width:1000px){.lm-toolbar{align-items:flex-start;flex-direction:column}.lm-round-picker{width:100%}.lm-round-rail{flex:1}.lm-controls{width:100%;justify-content:flex-end}.lm-search{width:min(300px,55vw)}}
@media(max-width:680px){.lm-heading{min-height:112px;padding:15px 12px;background-position:center,68% 50%}.lm-heading p{max-width:44ch;font-size:.82rem}.lm-format{min-width:auto;gap:8px;padding:0 9px;font-size:.7rem}.lm-fixtures{padding:8px}.lm-round-picker{gap:4px}.lm-rail-control{width:29px;height:32px;flex-basis:29px}.lm-round-chip{min-height:31px;padding:0 9px;font-size:.69rem}.lm-controls{justify-content:stretch}.lm-search{width:auto;min-width:0;flex:1}.lm-filter-toggle{width:37px;padding:0}.lm-filter-toggle span{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}.lm-filter-panel{width:min(260px,calc(100vw - 48px))}.lm-search-help{font-size:.64rem}.lm-match-table{display:none}.lm-mobile-list{display:grid}.lm-mobile-match{display:grid;gap:7px;padding:8px 10px;border-top:1px solid var(--border-subtle)}.lm-mobile-match:first-child{border-top:0}.lm-mobile-match>header{display:flex;align-items:center;gap:8px;color:var(--text-secondary)}.lm-mobile-match>header>strong{margin-inline-end:auto;color:var(--text-primary);font-size:.68rem;font-variant-numeric:tabular-nums}.lm-mobile-match__players{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:6px}.lm-mobile-player{display:flex;min-width:0;align-items:center;gap:6px}.lm-mobile-player--second{justify-content:flex-end;text-align:end}.lm-mobile-player>span:not(.lm-avatar){display:grid;min-width:0;gap:1px}.lm-mobile-player strong{display:-webkit-box;overflow:hidden;color:var(--text-primary);font-size:.72rem;font-weight:700;line-height:1.2;-webkit-box-orient:vertical;-webkit-line-clamp:2}.lm-mobile-player small{color:var(--accent-text);font-size:.59rem;font-weight:700}.lm-mobile-result{min-width:39px;color:var(--text-primary);font-size:.76rem;font-weight:800;font-variant-numeric:tabular-nums;text-align:center}.lm-mobile-result.is-winner{max-width:76px;color:var(--text-secondary);font-size:.56rem;line-height:1.25}.lm-mobile-match>footer{display:flex;justify-content:space-between;gap:8px;color:var(--text-muted);font-size:.61rem}.lm-mobile-match>footer span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lm-round-count{font-size:.64rem}.lm-round-title strong{font-size:.81rem}.lm-pagination{align-items:flex-start;flex-direction:column}.lm-pagination>div{width:100%;justify-content:space-between}.lm-pagination>div>span{margin-inline:auto}.lm-state{min-height:96px;font-size:.78rem}}
@media(max-width:380px){.lm-heading{align-items:flex-start;flex-direction:column;gap:8px}.lm-format{margin-top:0}.lm-round-heading{grid-template-columns:24px minmax(0,1fr) auto 16px;gap:7px;padding-inline:7px}.lm-round-count{max-width:80px;overflow:hidden;text-overflow:ellipsis}.lm-mobile-match__players{gap:4px}.lm-avatar{width:25px;height:25px;flex-basis:25px}.lm-mobile-player{gap:4px}.lm-mobile-player strong{font-size:.67rem}}
:dir(rtl) .lm-rail-control:first-child svg,:dir(rtl) .lm-rail-control:last-child svg,:dir(rtl) .lm-details svg{transform:scaleX(-1)}
</style>
