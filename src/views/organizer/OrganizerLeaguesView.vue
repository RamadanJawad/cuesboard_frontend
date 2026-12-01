<script setup>
import { computed, onBeforeMount, onMounted, onBeforeUnmount, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useStore } from 'vuex';
import Swal from 'sweetalert2';
import 'sweetalert2/dist/sweetalert2.min.css';
import CroppedImage from '../../components/common/CroppedImage.vue';
import { toOrganizerLeagueCompetitionSummary } from '../../utils/organizerLeagueSummary';

const emit = defineEmits(['notice']);
const store = useStore();
const router = useRouter();
const { t, locale } = useI18n();
const loading = computed(() => store.getters['organizer/leaguesLoading']);
const error = computed(() => store.getters['organizer/leaguesError']);
const organizerName = computed(() => store.getters['organizer/profile']?.name || store.getters['organizer/data']?.organizer?.name || '');
const statusFilter = ref('all');
const gameFilter = ref('all');
const dateFilter = ref('all');
const query = ref('');
const openMenuId = ref(null);
const deletingLeagueId = ref(null);
const localeTag = computed(() => locale.value === 'ar' ? 'ar-OM' : 'en-OM');
const items = computed(() => (store.getters['organizer/leagueItems'] || [])
  .map((item) => toOrganizerLeagueCompetitionSummary(item, localeTag.value)).filter(Boolean));
const statusOptions = computed(() => [...new Set(items.value.map((item) => item.status).filter(Boolean))]);
const gameOptions = computed(() => [...new Set(items.value.map((item) => item.gameType).filter(Boolean))]);
const dateOptions = computed(() => [...new Set(items.value.map((item) => item.startDate.slice(0, 4)).filter(Boolean))].sort());
const visible = computed(() => items.value
  .filter((item) => statusFilter.value === 'all' || item.status === statusFilter.value)
  .filter((item) => gameFilter.value === 'all' || item.gameType === gameFilter.value)
  .filter((item) => dateFilter.value === 'all' || item.startDate.slice(0, 4) === dateFilter.value)
  .filter((item) => !query.value.trim() || `${item.name} ${item.organizer} ${item.venueName} ${item.location} ${item.gameType} ${item.seasonName}`.toLowerCase().includes(query.value.trim().toLowerCase())));
const hasActiveFilters = computed(() => statusFilter.value !== 'all' || gameFilter.value !== 'all' || dateFilter.value !== 'all' || query.value !== '');

onBeforeMount(() => loadLeagues());
onMounted(() => document.addEventListener('click', closeMenuFromOutside));
onBeforeUnmount(() => document.removeEventListener('click', closeMenuFromOutside));

async function retryLoad() {
  try {
    await loadLeagues(true);
  } catch {
    // The list error is rendered below with a retry action.
  }
}

async function loadLeagues(force = false) {
  try {
    await store.dispatch('organizer/loadLeagues', { force, page: 1, perPage: 12 });
  } catch {
    // The list error is rendered below with a retry action.
  }
}

function statusCount(status) {
  return items.value.filter((item) => item.status === status).length;
}
function visibilityLabel(value) {
  const key = String(value || '').toLowerCase();
  return ['public', 'private', 'unlisted'].includes(key) ? t(`createLeagueUi.options.${key}`) : value;
}
function openLeague(item, tab = 'overview') {
  const routes = {
    overview: 'organizer-league',
    players: 'organizer-league-players',
    matches: 'organizer-league-matches',
    standings: 'organizer-league-standings',
  };
  router.push({ name: routes[tab], params: { id: item.id } });
}
function toggleMenu(id) {
  openMenuId.value = openMenuId.value === id ? null : id;
}
function runMenuAction(item, tab) {
  openMenuId.value = null;
  openLeague(item, tab);
}
function closeMenuFromOutside(event) {
  if (!event.target.closest('.org-tournament-menu-wrap')) openMenuId.value = null;
}
async function deleteLeague(item) {
  if (deletingLeagueId.value) return;
  const confirmation = await Swal.fire({
    title: t('organizer.pages.leagueDelete.title'),
    text: t('organizer.pages.leagueDelete.confirm', { name: item.name }),
    icon: 'warning',
    iconColor: 'var(--danger, #b33737)',
    showCancelButton: true,
    confirmButtonText: t('organizer.pages.leagueDelete.confirmAction'),
    cancelButtonText: t('organizer.common.cancel'),
    reverseButtons: true,
    focusCancel: true,
    buttonsStyling: false,
    customClass: {
      popup: 'org-delete-alert',
      icon: 'org-delete-alert__icon',
      title: 'org-delete-alert__title',
      htmlContainer: 'org-delete-alert__message',
      actions: 'org-delete-alert__actions',
      confirmButton: 'org-delete-alert__confirm',
      cancelButton: 'org-delete-alert__cancel',
    },
  });
  if (!confirmation.isConfirmed) return;

  deletingLeagueId.value = item.id;
  try {
    const deleted = await store.dispatch('organizer/deleteLeague', item.id);
    if (!deleted) throw new Error('League could not be deleted.');
    emit('notice', t('organizer.pages.leagueDelete.success', { name: item.name }));
  } catch {
    emit('notice', t('organizer.pages.leagueDelete.error'));
  } finally {
    deletingLeagueId.value = null;
  }
}
function resetFilters() {
  statusFilter.value = 'all';
  gameFilter.value = 'all';
  dateFilter.value = 'all';
  query.value = '';
}
</script>

<template>
  <div class="org-shell org-tournaments-page org-leagues-page">
    <header class="org-page-heading org-tournaments-heading">
      <div>
        <h1>{{ t('organizer.pages.leagues.title') }}</h1>
        <p>{{ t('organizer.pages.leagues.subtitle', { organizer: organizerName }) }}</p>
      </div>
      <RouterLink class="org-button org-button--gold org-tournaments-create" :to="{ name: 'league-create' }">
        <svg class="org-icon org-tournaments-create__icon" aria-hidden="true"><use href="#org-award" /></svg>
        {{ t('organizer.pages.leagues.create') }}
      </RouterLink>
    </header>

    <div class="org-toolbar org-tournament-toolbar">
      <div class="org-tournament-filters">
        <label class="org-tournament-select">
          <span class="org-tournament-sr-only">{{ t('organizer.common.status') }}</span>
          <svg class="org-icon org-tournament-select__leading" aria-hidden="true"><use href="#org-trophy" /></svg>
          <select v-model="statusFilter" :aria-label="t('organizer.common.status')">
            <option value="all">{{ t('organizer.common.allStatuses') }}</option>
            <option v-for="status in statusOptions" :key="status" :value="status">{{ t(`organizer.status.${status}`) }} ({{ statusCount(status) }})</option>
          </select>
          <svg class="org-icon org-tournament-select__chevron" aria-hidden="true"><use href="#org-chevron-down" /></svg>
        </label>
        <label class="org-tournament-select">
          <span class="org-tournament-sr-only">{{ t('organizer.common.gameType') }}</span>
          <svg class="org-icon org-tournament-select__leading" aria-hidden="true"><use href="#org-eight-ball" /></svg>
          <select v-model="gameFilter" :aria-label="t('organizer.common.gameType')">
            <option value="all">{{ t('organizer.pages.leagues.games') }}</option>
            <option v-for="game in gameOptions" :key="game" :value="game">{{ game }}</option>
          </select>
          <svg class="org-icon org-tournament-select__chevron" aria-hidden="true"><use href="#org-chevron-down" /></svg>
        </label>
        <label class="org-tournament-select org-tournament-select--date">
          <span class="org-tournament-sr-only">{{ t('organizer.common.date') }}</span>
          <svg class="org-icon org-tournament-select__leading" aria-hidden="true"><use href="#org-calendar" /></svg>
          <select v-model="dateFilter" :aria-label="t('organizer.common.date')">
            <option value="all">{{ t('organizer.pages.leagues.season') }}</option>
            <option v-for="year in dateOptions" :key="year" :value="year">{{ year }}</option>
          </select>
          <svg class="org-icon org-tournament-select__chevron" aria-hidden="true"><use href="#org-chevron-down" /></svg>
        </label>
        <label class="org-search org-tournament-search">
          <svg class="org-icon" aria-hidden="true"><use href="#i-search" /></svg>
          <input v-model="query" type="search" :placeholder="t('organizer.pages.leagues.search')" :aria-label="t('organizer.pages.leagues.search')">
        </label>
        <button class="org-button org-tournament-reset" type="button" :disabled="!hasActiveFilters" @click="resetFilters">
          <svg class="org-icon" aria-hidden="true"><use href="#td-reset" /></svg>{{ t('organizer.common.clearFilters') }}
        </button>
      </div>
    </div>

    <section v-if="visible.length" class="org-tournament-grid org-league-management-grid" :aria-label="t('organizer.pages.leagues.title')">
      <article v-for="item in visible" :key="item.id" class="org-tournament-card org-league-card org-league-management-card" :class="{ 'has-open-menu': openMenuId === item.id }">
        <div class="org-tournament-card__cover org-league-card__cover">
          <CroppedImage class="org-league-card__image" :src="item.coverImage" :crop="item.coverCrop" :alt="item.name" />
          <span v-if="item.status" class="org-status org-tournament-card__status" :class="`is-${item.status}`"><span class="org-tournament-card__status-dot" aria-hidden="true"></span>{{ t(`organizer.status.${item.status}`) }}</span>
        </div>
        <div class="org-tournament-menu-wrap" @click.stop @keydown.esc.stop="openMenuId = null">
          <button class="org-icon-button org-tournament-card__more" type="button" :aria-label="t('organizer.common.actions')" :aria-expanded="openMenuId === item.id" :aria-controls="`league-actions-${item.id}`" @click="toggleMenu(item.id)">
            <svg class="org-icon" aria-hidden="true"><use href="#org-dots" /></svg>
          </button>
          <div v-if="openMenuId === item.id" :id="`league-actions-${item.id}`" class="org-more-menu org-tournament-card-menu" role="menu">
            <button type="button" role="menuitem" @click="runMenuAction(item, 'players')"><svg class="org-icon" aria-hidden="true"><use href="#org-users" /></svg><span>{{ t('organizer.common.managePlayers') }}</span></button>
            <button type="button" role="menuitem" @click="runMenuAction(item, 'standings')"><svg class="org-icon" aria-hidden="true"><use href="#org-ranking" /></svg><span>{{ t('organizer.leagueDetail.tabs.standings') }}</span></button>
            <button type="button" role="menuitem" @click="runMenuAction(item, 'matches')"><svg class="org-icon" aria-hidden="true"><use href="#org-calendar" /></svg><span>{{ t('organizer.common.manageMatches') }}</span></button>
          </div>
        </div>
        <div class="org-tournament-card__body">
          <div class="org-tournament-card__title-row">
            <bdi dir="auto"><h2>{{ item.name }}</h2></bdi>
            <span class="org-player-count" :aria-label="item.approvedPlayers === null ? `${item.maxPlayers} ${t('competitionFields.maxPlayers')}` : `${item.approvedPlayers} / ${item.maxPlayers ?? '—'} ${t('organizer.common.players')}`">
              <svg class="org-icon" aria-hidden="true"><use href="#org-users" /></svg>
              <span>
                <b>{{ item.approvedPlayers === null ? item.maxPlayers ?? '—' : `${item.approvedPlayers} / ${item.maxPlayers ?? '—'}` }}</b>
                <small>{{ item.approvedPlayers === null ? t('competitionFields.maxPlayers') : t('organizer.leagueManagement.approvedPlayers') }}</small>
                <small v-if="item.registeredPlayers !== null">{{ item.registeredPlayers }} {{ t('organizer.leagueManagement.playersRegistered') }}</small>
              </span>
            </span>
          </div>
          <div v-if="item.seasonName || item.dates" class="org-league-card__schedule">
            <div v-if="item.seasonName" class="org-league-card__schedule-item">
              <span>{{ t('createLeague.fields.seasonName') }}</span>
              <strong>{{ item.seasonName }}</strong>
            </div>
            <div v-if="item.dates" class="org-league-card__schedule-item">
              <span>{{ t('createLeagueUi.seasonDuration') }}</span>
              <time :datetime="item.startDate">{{ item.dates }}</time>
            </div>
          </div>
          <div v-if="item.venueName || item.location" class="org-league-card__location">
            <svg class="org-icon" aria-hidden="true"><use href="#org-pin" /></svg>
            <div>
              <strong v-if="item.venueName">{{ item.venueName }}</strong>
              <span v-if="item.location">{{ item.location }}</span>
            </div>
          </div>
          <div class="org-league-card__facts">
            <span v-if="item.gameType" class="org-game-pill"><svg class="org-icon" aria-hidden="true"><use href="#org-eight-ball" /></svg>{{ item.gameType }}</span>
            <span class="org-league-card__fact"><svg class="org-icon" aria-hidden="true"><use href="#org-coin" /></svg><span>{{ t('createLeague.fields.entryFee') }} <strong>{{ item.entryFeeLabel }}</strong></span></span>
            <span v-if="item.rounds" class="org-league-card__fact"><svg class="org-icon" aria-hidden="true"><use href="#org-calendar" /></svg><span>{{ t(Number(item.rounds) === 1 ? 'createLeague.round' : 'createLeague.rounds', { count: item.rounds }) }}</span></span>
            <span v-if="item.format === 'round-robin'" class="org-league-card__fact"><svg class="org-icon" aria-hidden="true"><use href="#org-trophy" /></svg><span>{{ t('createLeague.roundRobin') }}</span></span>
          </div>
          <div v-if="item.discipline || item.prizePool !== null || item.visibility || item.tags.length || item.isFeatured" class="org-tournament-card__detail-pills org-league-card__detail-pills">
            <span v-if="item.discipline" class="org-format-pill">{{ t('competitionFields.discipline') }} <strong>{{ item.discipline }}</strong></span>
            <span v-if="item.prizePool !== null" class="org-format-pill">{{ t('competitionFields.prizePool') }} <strong>{{ item.prizePoolLabel }}</strong></span>
            <span v-if="item.visibility" class="org-format-pill">{{ t('competitionFields.visibility') }} <strong>{{ visibilityLabel(item.visibility) }}</strong></span>
            <span v-for="tag in item.tags" :key="tag" class="org-format-pill org-league-card__tag">{{ tag }}</span>
            <span v-if="item.isFeatured" class="org-format-pill">{{ t('tournaments.featured') }}</span>
          </div>
          <div class="org-card-actions org-tournament-card__actions">
            <button class="org-button org-button--small org-button--quiet" type="button" @click="openLeague(item, 'overview')"><svg class="org-icon" aria-hidden="true"><use href="#org-eye" /></svg>{{ t('organizer.common.view') }}</button>
            <RouterLink class="org-button org-button--small org-button--outline org-tournament-edit" :to="{ name: 'organizer-league-edit', params: { id: item.id } }"><svg class="org-icon" aria-hidden="true"><use href="#org-edit" /></svg>{{ t('organizer.common.edit') }}</RouterLink>
            <button class="org-button org-button--small org-button--outline org-tournament-delete" type="button" :disabled="Boolean(deletingLeagueId)" :aria-busy="deletingLeagueId === item.id" @click="deleteLeague(item)">
              <svg class="org-icon" aria-hidden="true"><use href="#org-trash" /></svg>{{ deletingLeagueId === item.id ? t('organizer.pages.tournaments.deleting') : t('common.actions.delete') }}
            </button>
          </div>
        </div>
      </article>
    </section>
    <section v-else-if="loading && !store.getters['organizer/leaguesLoaded']" class="org-empty org-empty--large" role="status">{{ t('organizer.common.loading') }}</section>
    <section v-else-if="error" class="org-empty org-empty--large" role="alert"><p>{{ t('organizer.common.error') }}</p><button class="org-button org-button--outline" type="button" @click="retryLoad">{{ t('organizer.common.retry') }}</button></section>
    <p v-else class="org-empty org-empty--large">{{ t('organizer.pages.leagues.empty') }}</p>
  </div>
</template>
