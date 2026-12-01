<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import Swal from 'sweetalert2';
import 'sweetalert2/dist/sweetalert2.min.css';
import CompetitionProcessStatus from '../../components/common/CompetitionProcessStatus.vue';
import TournamentCreationModeDialog from '../../components/create-tournament/TournamentCreationModeDialog.vue';

const emit = defineEmits(['notice']);
const store = useStore();
const router = useRouter();
const creationModeDialogOpen = ref(false);
function startTournamentCreation(mode) {
  router.push({ name: 'tournament-create', query: { mode, step: 1 } });
}
const { t, d, locale } = useI18n();
const data = computed(() => store.getters['organizer/data']);
const profileName = computed(() => store.getters['organizer/profile']?.name || 'your organization');
const items = computed(() => store.getters['organizer/tournamentItems'].map((item) => ({ ...item })));
const loading = computed(() => store.getters['organizer/tournamentsLoading']);
const error = computed(() => store.getters['organizer/tournamentsError']);
const activeStatus = ref('all');
const game = ref('all');
const dateFilter = ref('all');
const query = ref('');
const openMenuId = ref(null);
const deletingTournamentId = ref(null);
const statuses = ['published', 'draft', 'completed'];
const gameOptions = computed(() => [...new Set(items.value.map((item) => item.gameType).filter(Boolean))]);
const dateOptions = computed(() => [...new Set(items.value.map((item) => item.startAt?.slice(0, 4)).filter(Boolean))].sort());
const visible = computed(() => items.value
  .filter((item) => activeStatus.value === 'all' || item.organizerStatus === activeStatus.value)
  .filter((item) => game.value === 'all' || item.gameType === game.value)
  .filter((item) => !query.value.trim() || `${item.title} ${item.location} ${item.gameType} ${item.discipline}`.toLowerCase().includes(query.value.trim().toLowerCase()))
  .filter((item) => dateFilter.value === 'all' || item.startAt?.slice(0, 4) === dateFilter.value));
const hasActiveFilters = computed(() => activeStatus.value !== 'all'
  || game.value !== 'all'
  || dateFilter.value !== 'all'
  || query.value !== '');

function statusCount(status) {
  return items.value.filter((item) => item.organizerStatus === status).length;
}

function moneyAmount(value, currency) {
  const symbol = ({ GBP: '£', USD: '$', EUR: '€', EGP: 'E£', OMR: 'ر.ع.' })[String(currency || 'GBP').toUpperCase()] || '£';
  if (value == null || value === '') return '—';
  const amount = Number(value);
  return `${symbol}${Number.isFinite(amount)
    ? new Intl.NumberFormat(locale.value, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount)
    : value}`;
}

function eventDateRange(item) {
  const start = item.startAt ? new Date(`${item.startAt}T12:00:00`) : null;
  const end = item.endAt ? new Date(`${item.endAt}T12:00:00`) : null;
  return [start, end].filter((date) => date && !Number.isNaN(date.getTime())).map((date) => d(date, 'short')).join(' – ');
}

function formatLabel(value) {
  return String(value || '').replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function openEvent(item, tab = 'overview') {
  const routes = {
    overview: 'organizer-tournament',
    players: 'organizer-tournament-players',
    seeding: 'organizer-tournament-seeding',
    matches: 'organizer-tournament-matches',
  };
  router.push({ name: routes[tab], params: { id: item.id } });
}

function toggleMenu(id) {
  openMenuId.value = openMenuId.value === id ? null : id;
}

function runMenuAction(item, tab) {
  openMenuId.value = null;
  openEvent(item, tab);
}

function closeMenuFromOutside(event) {
  if (!event.target.closest('.org-tournament-menu-wrap')) openMenuId.value = null;
}

function editEvent(item) {
  router.push({ name: 'organizer-tournament-edit', params: { id: item.id } });
}

async function deleteEvent(item) {
  if (deletingTournamentId.value) return;
  const confirmation = await Swal.fire({
    title: t('organizer.pages.tournamentDelete.title'),
    text: t('organizer.pages.tournamentDelete.confirm', { name: item.title }),
    icon: 'warning',
    iconColor: 'var(--danger, #b33737)',
    showCancelButton: true,
    confirmButtonText: t('organizer.pages.tournamentDelete.confirmAction'),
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

  deletingTournamentId.value = item.id;
  try {
    const deleted = await store.dispatch('organizer/deleteTournament', item.id);
    if (!deleted) throw new Error('Tournament could not be deleted.');
    emit('notice', t('organizer.pages.tournamentDelete.success', { name: item.title }));
  } catch {
    emit('notice', t('organizer.pages.tournamentDelete.error'));
  } finally {
    deletingTournamentId.value = null;
  }
}

function resetFilters() {
  activeStatus.value = 'all';
  game.value = 'all';
  dateFilter.value = 'all';
  query.value = '';
}

async function loadTournaments(force = false) {
  try {
    await store.dispatch('organizer/loadTournaments', { force, page: 1, perPage: 12 });
  } catch {
    // The list error is rendered below with a retry action.
  }
}

onMounted(() => loadTournaments());
onMounted(() => {
  document.addEventListener('click', closeMenuFromOutside);
});
onBeforeUnmount(() => document.removeEventListener('click', closeMenuFromOutside));
</script>

<template>
  <div class="org-shell org-tournaments-page">
    <header class="org-page-heading org-tournaments-heading">
      <div>
        <h1>{{ t('organizer.pages.tournaments.title') }}</h1>
        <p>{{ t('organizer.pages.tournaments.subtitle', { organizer: data?.organizer?.name || profileName }) }}</p>
      </div>
      <button class="org-button org-button--gold org-tournaments-create" type="button" @click="creationModeDialogOpen = true">
        <svg class="org-icon org-tournaments-create__icon" aria-hidden="true"><use href="#org-award" /></svg>
        {{ t('organizer.pages.tournaments.create') }}
      </button>
    </header>

    <div class="org-toolbar org-tournament-toolbar">
      <div class="org-tournament-filters">
        <label class="org-tournament-select">
          <span class="org-tournament-sr-only">{{ t('organizer.common.status') }}</span>
          <svg class="org-icon org-tournament-select__leading" aria-hidden="true"><use href="#org-trophy" /></svg>
          <select v-model="activeStatus" :aria-label="t('organizer.common.status')">
            <option value="all">{{ t('organizer.common.allStatuses') }}</option>
            <option v-for="status in statuses" :key="status" :value="status">{{ t(`organizer.pages.tournaments.${status === 'draft' ? 'drafts' : status}`) }} ({{ statusCount(status) }})</option>
          </select>
          <svg class="org-icon org-tournament-select__chevron" aria-hidden="true"><use href="#org-chevron-down" /></svg>
        </label>

        <label class="org-tournament-select">
          <span class="org-tournament-sr-only">{{ t('organizer.common.gameType') }}</span>
          <svg class="org-icon org-tournament-select__leading" aria-hidden="true"><use href="#org-eight-ball" /></svg>
          <select v-model="game" :aria-label="t('organizer.common.gameType')">
            <option value="all">{{ t('organizer.pages.tournaments.gameFilter') }}</option>
            <option v-for="option in gameOptions" :key="option" :value="option">{{ option }}</option>
          </select>
          <svg class="org-icon org-tournament-select__chevron" aria-hidden="true"><use href="#org-chevron-down" /></svg>
        </label>

        <label class="org-tournament-select org-tournament-select--date">
          <span class="org-tournament-sr-only">{{ t('organizer.common.date') }}</span>
          <svg class="org-icon org-tournament-select__leading" aria-hidden="true"><use href="#org-calendar" /></svg>
          <select v-model="dateFilter" :aria-label="t('organizer.common.date')">
            <option value="all">{{ t('organizer.pages.tournaments.dateFilter') }}</option>
            <option v-for="year in dateOptions" :key="year" :value="year">{{ year }}</option>
          </select>
          <svg class="org-icon org-tournament-select__chevron" aria-hidden="true"><use href="#org-chevron-down" /></svg>
        </label>

        <label class="org-search org-tournament-search">
          <svg class="org-icon" aria-hidden="true"><use href="#i-search" /></svg>
          <input v-model="query" type="search" :placeholder="t('organizer.pages.tournaments.search')" :aria-label="t('organizer.pages.tournaments.search')">
        </label>

        <button class="org-button org-tournament-reset" type="button" :disabled="!hasActiveFilters" @click="resetFilters">
          <svg class="org-icon" aria-hidden="true"><use href="#td-reset" /></svg>
          {{ t('organizer.common.clearFilters') }}
        </button>
      </div>
    </div>

    <div v-if="loading && !store.getters['organizer/tournamentsLoaded']" class="org-load-state" role="status">{{ t('organizer.common.loading') }}</div>
    <section v-else-if="error && !items.length" class="org-load-state" role="alert">
      <p>{{ t('organizer.common.error') }}</p><p class="org-load-state__detail">{{ error }}</p>
      <button class="org-button org-button--quiet" type="button" @click="loadTournaments(true)">{{ t('organizer.common.retry') }}</button>
    </section>
    <section v-else-if="visible.length" class="org-tournament-grid" :aria-label="t('organizer.pages.tournaments.title')">
      <article v-for="item in visible" :key="item.id" class="org-tournament-card" :class="{ 'has-open-menu': openMenuId === item.id }">
        <div class="org-tournament-card__cover">
          <img v-if="item.cover" :class="`is-${item.coverTone}`" :src="item.cover" alt="" loading="lazy">
          <span class="org-status org-tournament-card__status" :class="`is-${item.organizerStatus}`">
            <span class="org-tournament-card__status-dot" aria-hidden="true"></span>
            {{ t(`organizer.status.${item.organizerStatus}`) }}
          </span>
        </div>
        <div class="org-tournament-menu-wrap" @click.stop @keydown.esc.stop="openMenuId = null">
          <button class="org-icon-button org-tournament-card__more" type="button" :aria-label="t('organizer.common.actions')" :aria-expanded="openMenuId === item.id" :aria-controls="`tournament-actions-${item.id}`" @click="toggleMenu(item.id)">
            <svg class="org-icon" aria-hidden="true"><use href="#org-dots" /></svg>
          </button>
          <div v-if="openMenuId === item.id" :id="`tournament-actions-${item.id}`" class="org-more-menu org-tournament-card-menu" role="menu">
            <button type="button" role="menuitem" @click="runMenuAction(item, 'players')"><svg class="org-icon" aria-hidden="true"><use href="#org-users" /></svg><span>{{ t('organizer.pages.tournaments.managePlayers') }}</span></button>
            <button type="button" role="menuitem" @click="runMenuAction(item, 'seeding')"><svg class="org-icon" aria-hidden="true"><use href="#org-bracket" /></svg><span>{{ item.format === 'Round Robin' ? t('organizer.roundRobin.groupSeeding') : t('organizer.pages.tournaments.seedBracket') }}</span></button>
            <button type="button" role="menuitem" @click="runMenuAction(item, 'matches')"><svg class="org-icon" aria-hidden="true"><use href="#org-calendar" /></svg><span>{{ t('organizer.pages.tournaments.manageMatches') }}</span></button>
          </div>
        </div>

        <div class="org-tournament-card__body">
          <div class="org-tournament-card__title-row">
            <bdi dir="auto"><h2>{{ item.title }}</h2></bdi>
            <CompetitionProcessStatus :status="item.processStatus" />
            <span class="org-player-count" :aria-label="`${item.approvedPlayers ?? item.registeredPlayers ?? item.joinedPlayers} / ${item.maxPlayers} ${t('organizer.pages.tournaments.players')}`">
              <svg class="org-icon" aria-hidden="true"><use href="#org-users" /></svg>
              <span>
                <b>{{ item.approvedPlayers != null ? `${item.approvedPlayers} / ${item.maxPlayers}` : `${item.registeredPlayers ?? item.joinedPlayers} / ${item.maxPlayers}` }}</b>
                <small>{{ item.approvedPlayers != null ? t('organizer.leagueManagement.approvedPlayers') : t('organizer.leagueManagement.playersRegistered') }}</small>
                <small v-if="item.approvedPlayers != null && item.registeredPlayers != null">{{ item.registeredPlayers }} {{ t('organizer.leagueManagement.playersRegistered') }}</small>
              </span>
            </span>
          </div>

          <div class="org-tournament-card__meta org-league-card__meta">
            <div v-if="item.seasonName || item.startAt || item.endAt" class="org-league-card__schedule">
              <div v-if="item.seasonName" class="org-league-card__schedule-item">
                <span>{{ t('createLeague.fields.seasonName') }}</span>
                <strong>{{ item.seasonName }}</strong>
              </div>
              <div v-if="item.startAt || item.endAt" class="org-league-card__schedule-item">
                <span>{{ t('organizer.pages.tournaments.eventDates') }}</span>
                <time :datetime="item.startAt || item.endAt">{{ eventDateRange(item) }}</time>
              </div>
            </div>
            <p v-else-if="item.createdAt || item.updatedAt" class="org-tournament-card__event-date">
              <svg class="org-icon" aria-hidden="true"><use href="#org-calendar" /></svg>
              <span>{{ item.createdAt ? t('organizer.pages.tournaments.created') : t('organizer.pages.tournaments.updated') }}</span>
              <time :datetime="item.createdAt || item.updatedAt">{{ d(new Date(item.createdAt || item.updatedAt), 'short') }}</time>
            </p>
            <div v-if="item.venueName || item.location" class="org-league-card__location">
              <svg class="org-icon" aria-hidden="true"><use href="#org-pin" /></svg>
              <div>
                <strong v-if="item.venueName">{{ item.venueName }}</strong>
                <span>{{ item.venueLocation || item.location }}</span>
              </div>
            </div>
            <div class="org-league-card__facts">
              <span v-if="item.gameType" class="org-game-pill">
                <svg class="org-icon" aria-hidden="true"><use :href="item.gameType === '9 Ball' ? '#org-nine-ball' : '#org-eight-ball'" /></svg>{{ item.gameType }}
              </span>
              <span v-if="item.entryFee !== null && item.entryFee !== undefined && item.entryFee !== ''" class="org-league-card__fact"><svg class="org-icon" aria-hidden="true"><use href="#org-coin" /></svg><span>{{ t('competitionFields.entryFee') }} <strong>{{ moneyAmount(item.entryFee, item.currency) }}</strong></span></span>
              <span v-if="item.raceTo !== null && item.raceTo !== undefined && item.raceTo !== ''" class="org-league-card__fact"><svg class="org-icon" aria-hidden="true"><use href="#org-calendar" /></svg><span>{{ t('live.details.raceTo', { count: item.raceTo }) }}</span></span>
              <span v-if="item.rounds" class="org-league-card__fact"><svg class="org-icon" aria-hidden="true"><use href="#org-calendar" /></svg><span>{{ t(Number(item.rounds) === 1 ? 'createLeague.round' : 'createLeague.rounds', { count: item.rounds }) }}</span></span>
              <span v-if="item.format" class="org-league-card__fact"><svg class="org-icon" aria-hidden="true"><use href="#org-trophy" /></svg><span>{{ item.format }}</span></span>
            </div>
            <div v-if="item.discipline || item.prizePool !== null || item.visibility || item.tags?.length || item.isFeatured" class="org-tournament-card__detail-pills org-league-card__detail-pills">
              <span v-if="item.discipline" class="org-format-pill">{{ t('competitionFields.discipline') }} <strong>{{ item.discipline }}</strong></span>
              <span v-if="item.prizePool !== null && item.prizePool !== undefined" class="org-format-pill">{{ t('competitionFields.prizePool') }} <strong>{{ moneyAmount(item.prizePool, item.currency) }}</strong></span>
              <span v-if="item.visibility" class="org-format-pill">{{ t('competitionFields.visibility') }} <strong>{{ formatLabel(item.visibility) }}</strong></span>
              <span v-for="tag in item.tags || []" :key="tag" class="org-format-pill org-league-card__tag">{{ tag }}</span>
              <span v-if="item.isFeatured" class="org-format-pill">{{ t('tournaments.featured') }}</span>
            </div>
          </div>

          <div class="org-card-actions org-tournament-card__actions">
            <button class="org-button org-button--small org-button--quiet" type="button" @click="openEvent(item)">
              <svg class="org-icon" aria-hidden="true"><use href="#org-eye" /></svg>{{ t('organizer.common.view') }}
            </button>
            <button class="org-button org-button--small org-button--outline org-tournament-edit" type="button" @click="editEvent(item)">
              <svg class="org-icon" aria-hidden="true"><use href="#org-edit" /></svg>{{ t('organizer.common.edit') }}
            </button>
            <button class="org-button org-button--small org-button--outline org-tournament-delete" type="button" :disabled="Boolean(deletingTournamentId)" :aria-busy="deletingTournamentId === item.id" @click="deleteEvent(item)">
              <svg class="org-icon" aria-hidden="true"><use href="#org-trash" /></svg>{{ deletingTournamentId === item.id ? t('organizer.pages.tournaments.deleting') : t('common.actions.delete') }}
            </button>
          </div>
        </div>
      </article>
    </section>
    <p v-else class="org-empty org-empty--large">{{ t('organizer.pages.tournaments.empty') }}</p>
    <TournamentCreationModeDialog :visible="creationModeDialogOpen" @close="creationModeDialogOpen = false" @select="startTournamentCreation" />
  </div>
</template>
