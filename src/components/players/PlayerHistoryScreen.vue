<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useStore } from 'vuex';
import PlayerHistorySidebar from './PlayerHistorySidebar.vue';
import {
  HISTORY_PAGE_SIZE,
  competitionDetailsRoute,
  historySlotKey,
  matchDateValue,
  matchDetailsRoute,
  matchOutcome,
  recordedMatchScore,
} from '../../utils/playerHistory.js';
import '../../assets/styles/player-history.css';

const props = defineProps({
  context: { type: String, required: true, validator: (value) => ['owner', 'public'].includes(value) },
  player: { type: Object, required: true },
});

const route = useRoute();
const router = useRouter();
const store = useStore();
const { t, d, locale, te } = useI18n();
const search = ref('');
const city = ref('');
const gameType = ref('');
const processStatus = ref('');
const sort = ref('date_desc');
const competitionId = ref('');
const opponentId = ref('');
const activeFilter = ref('all');
const pageNumber = ref(1);
const knownCompetitions = ref([]);
const knownOpponents = ref([]);
let debounceTimer;

const section = computed(() => ['tournaments', 'leagues', 'matches'].includes(route.query.tab) ? route.query.tab : 'tournaments');
const competitionType = computed(() => section.value === 'leagues' ? 'league' : 'tournament');
const slotKey = computed(() => historySlotKey(props.context, props.player?.id));
const history = computed(() => store.getters['players/historyFor'](slotKey.value));
const isOwner = computed(() => props.context === 'owner');
const isMatchScreen = computed(() => section.value === 'matches');
const competitionPage = computed(() => history.value.competitions);
const matchPage = computed(() => history.value.matches);
const visibleItems = computed(() => isMatchScreen.value ? matchPage.value.items : competitionPage.value.items);
const pagination = computed(() => isMatchScreen.value ? matchPage.value.pagination : competitionPage.value.pagination);
const loading = computed(() => isMatchScreen.value ? matchPage.value.loading : competitionPage.value.loading);
const listError = computed(() => isMatchScreen.value ? matchPage.value.error : competitionPage.value.error);

const sectionTitle = computed(() => {
  if (section.value === 'matches') return t(isOwner.value ? 'playerHistory.myMatches' : 'playerHistory.publicMatches', { name: props.player.name || '' });
  if (section.value === 'leagues') return t(isOwner.value ? 'playerHistory.myLeagues' : 'playerHistory.publicLeagues', { name: props.player.name || '' });
  return t(isOwner.value ? 'playerHistory.myTournaments' : 'playerHistory.publicTournaments', { name: props.player.name || '' });
});

const lifecycleTabs = computed(() => section.value === 'matches'
  ? ['all', 'upcoming', 'in_progress', 'completed', 'unscheduled']
  : section.value === 'tournaments'
    ? ['all', 'upcoming', 'active', 'past']
    : ['all', 'upcoming', 'active', 'past']);

function setLifecycleFilter(value) {
  activeFilter.value = value;
  pageNumber.value = 1;
  loadList();
}

function currentFilters() {
  if (isMatchScreen.value) {
    return {
      filter: activeFilter.value,
      search: search.value,
      competitionId: competitionId.value,
      gameType: gameType.value,
      opponentId: opponentId.value,
      sort: sort.value,
      perPage: HISTORY_PAGE_SIZE,
      page: pageNumber.value,
    };
  }
  return {
    type: competitionType.value,
    filter: activeFilter.value,
    search: search.value,
    city: city.value,
    gameType: gameType.value,
    processStatus: processStatus.value,
    sort: sort.value,
    perPage: HISTORY_PAGE_SIZE,
    page: pageNumber.value,
  };
}

function loadList() {
  if (isMatchScreen.value) {
    store.dispatch('players/fetchHistoryMatches', { context: props.context, playerId: props.player.id, filters: currentFilters() });
  } else {
    store.dispatch('players/fetchHistoryCompetitions', { context: props.context, playerId: props.player.id, filters: currentFilters() });
  }
}

function setPage(nextPage) {
  const totalPages = pagination.value?.totalPages || 0;
  if (nextPage < 1 || nextPage > totalPages) return;
  pageNumber.value = nextPage;
  loadList();
}

function retryList() {
  loadList();
}

function scheduleFilterUpdate() {
  pageNumber.value = 1;
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(loadList, 280);
}

function rememberMatchOptions(items) {
  if (!items?.length) return;
  const competitions = new Map(knownCompetitions.value.map((item) => [String(item.id), item]));
  const opponents = new Map(knownOpponents.value.map((item) => [String(item.id), item]));
  items.forEach((item) => {
    if (item.competition?.id != null) competitions.set(String(item.competition.id), { id: item.competition.id, name: item.competition.name });
    if (item.opponent?.id != null) opponents.set(String(item.opponent.id), { id: item.opponent.id, name: item.opponent.name });
  });
  knownCompetitions.value = [...competitions.values()];
  knownOpponents.value = [...opponents.values()];
}

function openCompetition(item) {
  const target = competitionDetailsRoute(item);
  if (target) router.push(target);
}

function openMatch(match) {
  const target = matchDetailsRoute(match.id);
  if (target) router.push(target);
}

function lifecycleLabel(value) {
  const key = `playerHistory.lifecycle.${value}`;
  return te(key) ? t(key) : value ? value.replace(/_/g, ' ') : t('playerHistory.unknown');
}

function filterLabel(value) {
  if (isMatchScreen.value && value === 'all') return t('playerHistory.filters.allMatches');
  return t(`playerHistory.filters.${value}`);
}

function formatDate(value, timeZone) {
  if (!value) return '';
  const date = value.length === 10 ? new Date(`${value}T12:00:00`) : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(locale.value === 'ar' ? 'ar-OM' : 'en-OM', {
      dateStyle: 'medium',
      ...(value.length === 10 ? {} : { timeStyle: 'short' }),
      ...(timeZone ? { timeZone } : {}),
    }).format(date);
  } catch {
    return d(date, 'short');
  }
}

function dateRange(item) {
  const start = formatDate(item.startDate);
  const end = formatDate(item.endDate);
  if (start && end) return `${start} – ${end}`;
  return start || end || t('playerHistory.dateToBeAnnounced');
}

function formatFee(item) {
  if (item.entryFee == null || item.entryFee === '') return t('playerHistory.unavailable');
  const amount = Number(item.entryFee);
  if (Number.isFinite(amount) && amount === 0) return t('registrationUi.free');
  if (Number.isFinite(amount) && item.currency) {
    try {
      return new Intl.NumberFormat(locale.value === 'ar' ? 'ar-OM' : 'en-OM', { style: 'currency', currency: item.currency }).format(amount);
    } catch { /* Keep the backend amount when currency is not recognized by Intl. */ }
  }
  return [item.entryFee, item.currency].filter(Boolean).join(' ');
}

function formatType(item) {
  return [item.gameType, item.discipline].filter(Boolean).join(' · ') || t('playerHistory.typeUnavailable');
}

function competitionLocation(item) {
  return [item.city, item.country].filter(Boolean).join(', ') || t('playerHistory.locationUnavailable');
}

function competitionMatchLine(item) {
  if (section.value === 'leagues') {
    const standing = item.standing;
    if (!standing) return t('playerHistory.standingUnavailable');
    const details = [
      standing.position != null ? t('playerHistory.positionValue', { value: standing.position }) : '',
      standing.played != null ? t('playerHistory.playedValue', { value: standing.played }) : '',
      standing.points != null ? t('playerHistory.pointsValue', { value: standing.points }) : '',
    ].filter(Boolean);
    return details.join(' · ') || t('playerHistory.standingUnavailable');
  }
  const matches = item.matchSummary;
  if (matches.total == null && matches.wins == null && matches.losses == null) return t('playerHistory.matchStatsUnavailable');
  const line = [];
  if (matches.total != null) line.push(t('playerHistory.matchesValue', { value: matches.total }));
  if (matches.wins != null) line.push(t('playerHistory.winsValue', { value: matches.wins }));
  if (matches.losses != null) line.push(t('playerHistory.lossesValue', { value: matches.losses }));
  if (item.result?.place != null) line.push(t('playerHistory.positionValue', { value: item.result.place }));
  return line.join(' · ');
}

function matchState(match) {
  if (match.status === 'completed') return matchOutcome(match, props.player.id) ? `matchResult.${matchOutcome(match, props.player.id)}` : 'lifecycle.completed';
  if (match.status === 'in_progress') return 'lifecycle.in_progress';
  if (match.scheduleState === 'waiting_for_players' || match.status === 'waiting_for_players') return 'matchState.waitingForPlayers';
  if (match.scheduleState === 'unscheduled') return 'matchState.unscheduled';
  if (match.scheduleState === 'scheduled' || match.scheduledAt) return 'matchState.scheduled';
  return match.status === 'ready' ? 'matchState.unscheduled' : 'matchState.unresolved';
}

function isKnownMatchFilter(filter) {
  return ['all', 'upcoming', 'in_progress', 'completed', 'unscheduled'].includes(filter);
}

function winnerName(match) {
  if (match.winnerId == null) return '';
  if (String(match.winnerId) === String(props.player.id)) return props.player.name || '';
  if (match.opponent?.id != null && String(match.winnerId) === String(match.opponent.id)) return match.opponent.name;
  return '';
}

function formatLabel(value) {
  const key = `playerHistory.formats.${value}`;
  return te(key) ? t(key) : value.replace(/_/g, ' ');
}

watch(() => [props.context, props.player?.id], () => {
  pageNumber.value = 1;
  activeFilter.value = isMatchScreen.value && isKnownMatchFilter(route.query.filter) ? route.query.filter : 'all';
  loadList();
}, { immediate: true });

watch(() => section.value, (nextSection) => {
  pageNumber.value = 1;
  activeFilter.value = nextSection === 'matches' && isKnownMatchFilter(route.query.filter) ? route.query.filter : 'all';
  loadList();
});

watch(() => route.query.filter, (filter) => {
  if (section.value === 'matches' && isKnownMatchFilter(filter)) setLifecycleFilter(filter);
});

watch([search, city, gameType, processStatus, sort, competitionId, opponentId], scheduleFilterUpdate);
watch(() => matchPage.value.items, rememberMatchOptions, { deep: true });

onBeforeUnmount(() => clearTimeout(debounceTimer));
</script>

<template>
  <div class="ph-screen">
    <div class="ph-shell app-container">
      <header class="ph-hero">
        <div class="ph-hero__intro">
          <h1>{{ sectionTitle }}</h1>
          <p>{{ t(`playerHistory.descriptions.${section}`) }}</p>
        </div>
      </header>

      <div class="ph-layout" :class="{ 'ph-layout--competitions': !isMatchScreen }">
        <section class="ph-panel ph-history-panel" :class="{ 'ph-history-panel--competitions': !isMatchScreen }" :aria-label="sectionTitle">
          <header class="ph-panel__heading">
            <h2><svg class="ph-panel__heading-icon"><use :href="section === 'leagues' ? '#org-users' : section === 'matches' ? '#org-clock' : '#org-trophy'" /></svg>{{ sectionTitle }}</h2>
            <span v-if="pagination.total != null" class="ph-total"><bdi dir="ltr">{{ pagination.total }}</bdi></span>
          </header>

          <nav v-if="!isMatchScreen" class="ph-lifecycle-tabs" :aria-label="t('playerHistory.lifecycleFilters')">
            <button v-for="item in lifecycleTabs" :key="item" type="button" :class="{ 'is-active': activeFilter === item }" :aria-pressed="activeFilter === item" @click="setLifecycleFilter(item)">{{ filterLabel(item) }}</button>
          </nav>
          <nav v-else class="ph-lifecycle-tabs" :aria-label="t('playerHistory.lifecycleFilters')">
            <button v-for="item in lifecycleTabs" :key="item" type="button" :class="{ 'is-active': activeFilter === item }" :aria-pressed="activeFilter === item" @click="setLifecycleFilter(item)">{{ filterLabel(item) }}</button>
          </nav>

          <div v-if="isMatchScreen" class="ph-filters ph-filters--matches">
            <label class="ph-field ph-field--search"><svg class="ph-icon"><use href="#i-search" /></svg><input v-model="search" type="search" :placeholder="t('playerHistory.searchMatches')" :aria-label="t('playerHistory.searchMatches')"></label>
            <label class="ph-field"><svg class="ph-icon"><use href="#org-trophy" /></svg><select v-model="competitionId" :aria-label="t('playerHistory.filters.competition')"><option value="">{{ t('playerHistory.allCompetitions') }}</option><option v-for="item in knownCompetitions" :key="item.id" :value="String(item.id)">{{ item.name }}</option></select></label>
            <label class="ph-field"><svg class="ph-icon"><use href="#org-users" /></svg><select v-model="opponentId" :aria-label="t('playerHistory.filters.opponent')"><option value="">{{ t('playerHistory.allOpponents') }}</option><option v-for="item in knownOpponents" :key="item.id" :value="String(item.id)">{{ item.name }}</option></select></label>
            <label class="ph-field"><svg class="ph-icon"><use href="#org-list" /></svg><input v-model="gameType" type="search" :placeholder="t('playerHistory.allGameTypes')" :aria-label="t('playerHistory.filters.gameType')"></label>
            <label class="ph-field"><svg class="ph-icon"><use href="#org-calendar" /></svg><select v-model="sort" :aria-label="t('playerHistory.sortMatches')"><option value="date_desc">{{ t('playerHistory.sort.newest') }}</option><option value="date_asc">{{ t('playerHistory.sort.oldest') }}</option></select></label>
          </div>
          <div v-else class="ph-filters ph-filters--competitions">
            <label class="ph-field ph-field--search"><svg class="ph-icon"><use href="#i-search" /></svg><input v-model="search" type="search" :placeholder="t(section === 'leagues' ? 'playerHistory.searchLeagues' : 'playerHistory.searchTournaments')" :aria-label="t(section === 'leagues' ? 'playerHistory.searchLeagues' : 'playerHistory.searchTournaments')"></label>
            <label class="ph-field"><svg class="ph-icon"><use href="#org-pin" /></svg><input v-model="city" type="search" :placeholder="t('playerHistory.allCities')" :aria-label="t('playerHistory.filters.city')"></label>
            <label class="ph-field"><svg class="ph-icon"><use href="#org-list" /></svg><input v-model="gameType" type="search" :placeholder="t('playerHistory.allGameTypes')" :aria-label="t('playerHistory.filters.gameType')"></label>
            <label class="ph-field"><svg class="ph-icon"><use href="#org-clock" /></svg><select v-model="processStatus" :aria-label="t('playerHistory.filters.lifecycle')"><option value="">{{ t('playerHistory.allStatuses') }}</option><option v-for="status in ['waiting_registration', 'match_generated', 'in_progress', 'completed', 'cancelled']" :key="status" :value="status">{{ lifecycleLabel(status) }}</option></select></label>
            <label class="ph-field"><svg class="ph-icon"><use href="#org-calendar" /></svg><select v-model="sort" :aria-label="t('playerHistory.sortCompetitions')"><option value="date_desc">{{ t('playerHistory.sort.newest') }}</option><option value="date_asc">{{ t('playerHistory.sort.oldest') }}</option><option value="name_asc">{{ t('playerHistory.sort.nameAz') }}</option><option value="name_desc">{{ t('playerHistory.sort.nameZa') }}</option></select></label>
          </div>

          <div v-if="loading && !visibleItems.length" class="ph-list-state" role="status">{{ t('playerHistory.loading') }}</div>
          <div v-else-if="listError && !visibleItems.length" class="ph-list-state ph-list-state--error" role="alert">
            <p>{{ listError }}</p><button class="ph-button ph-button--outline" type="button" @click="retryList">{{ t('common.actions.retry') }}</button>
          </div>
          <div v-else-if="!visibleItems.length" class="ph-list-state">
            <svg class="ph-list-state__icon"><use :href="isMatchScreen ? '#org-clock' : section === 'leagues' ? '#org-users' : '#org-trophy'" /></svg>
            <h3>{{ t(`playerHistory.empty.${section}`) }}</h3>
            <p>{{ t(`playerHistory.emptyHelp.${section}`) }}</p>
          </div>

          <div v-else-if="!isMatchScreen" class="ph-competition-grid" :aria-busy="loading">
            <article v-for="item in visibleItems" :key="`${item.type}-${item.id}`" class="ph-competition-card">
              <button class="ph-competition-card__cover" type="button" :aria-label="t('playerHistory.viewCompetition', { name: item.name })" @click="openCompetition(item)">
                <img :src="item.cover || '/images/player-cover-default.png'" alt="" @error="$event.target.src = '/images/player-cover-default.png'">
                <span class="ph-lifecycle-badge" :class="`is-${item.processStatus || 'unknown'}`">{{ lifecycleLabel(item.processStatus) }}</span>
                <span v-if="item.discipline" class="ph-discipline-badge"><bdi dir="auto">{{ item.discipline }}</bdi></span>
              </button>
              <div class="ph-competition-card__body">
                <h3><button type="button" @click="openCompetition(item)"><bdi dir="auto">{{ item.name || t('playerHistory.unknown') }}</bdi></button></h3>
                <p class="ph-card-type"><svg class="ph-icon"><use :href="item.type === 'league' ? '#org-users' : '#org-trophy'" /></svg><bdi dir="auto">{{ formatType(item) }}</bdi><span v-if="item.format"> · {{ formatLabel(item.format) }}</span></p>
                <p class="ph-card-meta"><svg class="ph-icon"><use href="#org-calendar" /></svg><bdi dir="auto">{{ dateRange(item) }}</bdi></p>
                <p class="ph-card-meta"><svg class="ph-icon"><use href="#org-pin" /></svg><bdi dir="auto">{{ competitionLocation(item) }}</bdi></p>
                <div class="ph-card-details">
                  <div><small>{{ t('playerHistory.entryFee') }}</small><strong><bdi dir="auto">{{ formatFee(item) }}</bdi></strong></div>
                  <div v-if="item.participantsCount != null"><small>{{ t('playerHistory.participants') }}</small><strong><bdi dir="ltr">{{ item.participantsCount }}<template v-if="item.maxPlayers != null"> / {{ item.maxPlayers }}</template></bdi></strong></div>
                  <div v-if="item.standing?.position != null" :title="item.standing.played != null ? t('playerHistory.playedValue', { value: item.standing.played }) : undefined"><small>{{ t('playerHistory.standing') }}</small><strong><bdi dir="ltr">#{{ item.standing.position }}</bdi></strong></div>
                  <div v-else-if="item.result?.place != null"><small>{{ t('playerHistory.finalPlace') }}</small><strong><bdi dir="ltr">#{{ item.result.place }}</bdi></strong></div>
                  <div v-if="item.matchSummary.wins != null || item.matchSummary.losses != null"><small>{{ t('playerHistory.playerRecord') }}</small><strong><bdi dir="ltr">{{ item.matchSummary.wins ?? '—' }}–{{ item.matchSummary.losses ?? '—' }}</bdi></strong></div>
                  <div v-if="section === 'leagues' && item.standing?.points != null"><small>{{ t('playerHistory.points') }}</small><strong><bdi dir="ltr">{{ item.standing.points }}</bdi></strong></div>
                </div>
                <p class="ph-player-progress"><svg class="ph-icon"><use href="#org-list" /></svg>{{ competitionMatchLine(item) }}</p>
                <button class="ph-button ph-button--primary ph-competition-card__action" type="button" @click="openCompetition(item)">{{ t(item.processStatus === 'completed' ? 'playerHistory.viewResults' : item.processStatus === 'waiting_registration' ? 'playerHistory.continue' : 'playerHistory.viewCompetitionAction') }}<svg class="ph-icon ph-button__arrow"><use href="#i-arrow" /></svg></button>
              </div>
            </article>
          </div>

          <div v-else class="ph-table-scroll" :aria-busy="loading" tabindex="0" :aria-label="t('playerHistory.matchesTable')">
            <table class="ph-match-table">
              <thead><tr>
                <th>{{ t('playerHistory.columns.date') }}</th><th>{{ t('playerHistory.columns.opponent') }}</th><th>{{ t('playerHistory.columns.competition') }}</th><th>{{ t('playerHistory.columns.gameType') }}</th><th>{{ t('playerHistory.columns.location') }}</th><th>{{ t('playerHistory.columns.result') }}</th><th>{{ t('playerHistory.columns.score') }}</th><th>{{ t('playerHistory.columns.action') }}</th>
              </tr></thead>
              <tbody>
                <tr v-for="match in visibleItems" :key="match.id">
                  <td :data-label="t('playerHistory.columns.date')"><time v-if="matchDateValue(match)" :datetime="matchDateValue(match)"><bdi dir="auto">{{ formatDate(matchDateValue(match), match.competition.timezone) }}</bdi></time><span v-else class="ph-muted">{{ t('playerHistory.matchState.unscheduled') }}</span></td>
                  <td :data-label="t('playerHistory.columns.opponent')"><span class="ph-opponent"><img v-if="match.opponent?.image" :src="match.opponent.image" alt="" @error="$event.target.hidden = true"><bdi dir="auto">{{ match.opponent?.name || t('playerHistory.opponentTbd') }}</bdi></span></td>
                  <td :data-label="t('playerHistory.columns.competition')"><span class="ph-match-competition"><svg class="ph-icon"><use :href="match.competition.type === 'league' ? '#org-users' : '#org-trophy'" /></svg><bdi dir="auto">{{ match.competition.name || t('playerHistory.unknown') }}</bdi></span></td>
                  <td :data-label="t('playerHistory.columns.gameType')"><bdi dir="auto">{{ formatType(match.competition) }}</bdi></td>
                  <td :data-label="t('playerHistory.columns.location')"><span v-if="match.location.venue || match.location.city || match.location.country" class="ph-match-location"><bdi dir="auto">{{ [match.location.city, match.location.country].filter(Boolean).join(', ') || t('playerHistory.locationUnavailable') }}</bdi><small v-if="match.location.venue"><bdi dir="auto">{{ match.location.venue }}</bdi></small></span><span v-else class="ph-muted">{{ t('playerHistory.locationUnavailable') }}</span></td>
                  <td :data-label="t('playerHistory.columns.result')"><span :class="['ph-result', { 'is-win': matchOutcome(match, player.id) === 'win', 'is-loss': matchOutcome(match, player.id) === 'loss' }]">{{ t(`playerHistory.${matchState(match)}`) }}</span><small v-if="match.resultType === 'winner_only' && winnerName(match)" class="ph-winner-only">{{ t('playerHistory.winnerRecorded', { name: winnerName(match) }) }}</small></td>
                  <td :data-label="t('playerHistory.columns.score')"><bdi dir="ltr" class="ph-score">{{ recordedMatchScore(match) || '—' }}</bdi></td>
                  <td :data-label="t('playerHistory.columns.action')"><button class="ph-button ph-button--outline ph-match-action" type="button" @click="openMatch(match)">{{ t('playerHistory.viewMatch') }}<svg class="ph-icon ph-button__arrow"><use href="#i-arrow" /></svg></button></td>
                </tr>
              </tbody>
            </table>
          </div>

          <footer v-if="visibleItems.length && pagination.totalPages > 1" class="ph-pagination" :aria-label="t('playerHistory.pagination')">
            <span>{{ t('playerHistory.pageOf', { page: pagination.currentPage, pages: pagination.totalPages, total: pagination.total }) }}</span>
            <div><button type="button" :disabled="pagination.currentPage <= 1 || loading" :aria-label="t('playerHistory.previousPage')" @click="setPage(pagination.currentPage - 1)"><svg class="ph-icon"><use href="#i-arrow" /></svg>{{ t('playerHistory.previousPage') }}</button><button type="button" :disabled="pagination.currentPage >= pagination.totalPages || loading" :aria-label="t('playerHistory.nextPage')" @click="setPage(pagination.currentPage + 1)">{{ t('playerHistory.nextPage') }}<svg class="ph-icon"><use href="#i-arrow" /></svg></button></div>
          </footer>
        </section>

        <PlayerHistorySidebar :context="context" :player-id="player.id" :section="section" />
      </div>
    </div>
  </div>
</template>
