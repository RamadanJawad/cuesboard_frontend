<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useStore } from 'vuex';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import AppToast from '../components/common/AppToast.vue';
import CueArenaFooter from '../components/layout/CueArenaFooter.vue';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import CueArenaMobileNav from '../components/layout/CueArenaMobileNav.vue';
import TournamentFilterPanel from '../components/tournaments/TournamentFilterPanel.vue';
import TournamentListItem from '../components/tournaments/TournamentListItem.vue';
import { useTimedNotice } from '../composables/useTimedNotice';
import { useTournamentDiscovery } from '../composables/useTournamentDiscovery';
import { DISCIPLINE_LABEL_KEYS } from '../constants/competitionForm';
import { disciplinesForGameType, gameTypesFromCatalog } from '../utils/competitionDisciplines';
import '../assets/styles/tournament-list.css';

const route = useRoute();
const store = useStore();
const { locale, t } = useI18n();
const filtersOpen = ref(false);
const filterDialog = ref(null);
const filterCloseButton = ref(null);
let filterDialogReturnFocus = null;
const {
  query,
  dateFrom,
  timeframe,
  country,
  game,
  sort,
  filtered,
  loading,
  error,
  loadTournaments,
  resetFilters,
} = useTournamentDiscovery();
const countries = computed(() => store.getters['countries/items'] || []);
const countriesLoaded = computed(() => store.getters['countries/loaded']);
const countriesLoading = computed(() => store.getters['countries/loading']);
const countriesError = computed(() => Boolean(store.getters['countries/error']));
const disciplineCatalog = computed(() => store.getters['competitionDisciplines/items'] || []);
const disciplineCatalogLoaded = computed(() => store.getters['competitionDisciplines/loaded']);
const disciplineCatalogLoading = computed(() => store.getters['competitionDisciplines/loading']);
const disciplineCatalogError = computed(() => Boolean(store.getters['competitionDisciplines/error']));
const gameGroups = computed(() => gameTypesFromCatalog(disciplineCatalog.value).map((gameType) => ({
  gameType,
  label: gameType === 'Pool' ? t('formOptions.pool') : gameType === 'Snooker' ? t('formOptions.snooker') : gameType,
  disciplines: disciplinesForGameType(disciplineCatalog.value, gameType).map((discipline) => {
    const labelKey = DISCIPLINE_LABEL_KEYS[discipline.name];
    return {
      ...discipline,
      label: labelKey ? t(`competitionDisciplines.${labelKey}`) : discipline.name,
    };
  }),
})).filter(({ disciplines }) => disciplines.length));

const { message: toast, showNotice: notify } = useTimedNotice();

watch(filtersOpen, async (open) => {
  if (open) {
    filterDialogReturnFocus = document.activeElement;
    await nextTick();
    if (!filterDialog.value?.open) filterDialog.value?.showModal();
    filterCloseButton.value?.focus();
    return;
  }

  if (filterDialog.value?.open) filterDialog.value.close();
  await nextTick();
  if (filterDialogReturnFocus?.isConnected) filterDialogReturnFocus.focus();
  filterDialogReturnFocus = null;
});

function closeFilterDialog() {
  filtersOpen.value = false;
}

function handleFilterDialogCancel(event) {
  event.preventDefault();
  closeFilterDialog();
}

function handleFilterDialogClose() {
  if (filtersOpen.value) closeFilterDialog();
}

function handleFilterDialogClick(event) {
  if (event.target === filterDialog.value) closeFilterDialog();
}

onBeforeUnmount(() => {
  if (filterDialog.value?.open) filterDialog.value.close();
});

watch(
  () => route.query.q,
  (value) => {
    query.value = typeof value === 'string' ? value.trim() : '';
  },
  { immediate: true },
);

onMounted(() => {
  loadTournaments();
  store.dispatch('countries/fetch').catch(() => {});
  store.dispatch('competitionDisciplines/fetch').catch(() => {});
});

function retryCountries() {
  store.dispatch('countries/fetch', { force: true }).catch(() => {});
}

function retryDisciplineCatalog() {
  store.dispatch('competitionDisciplines/fetch', { force: true }).catch(() => {});
}

function formatDate(date) {
  if (!date) return t('common.status.dateTbc');
  const parsedDate = new Date(/^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T12:00:00` : date);
  if (Number.isNaN(parsedDate.getTime())) return t('common.status.dateTbc');
  return new Intl.DateTimeFormat(locale.value, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(parsedDate);
}

</script>

<template>
  <div class="tournaments-page">
    <CueArenaHeader
      v-model="query"
      prefix="ca"
      active-page="tournaments"
      container-class="app-container"
    />

    <main id="top">
      <section class="td-hero">
        <div class="app-container td-hero__inner">
          <div class="td-hero__copy">
            <span>{{ $t('tournamentUi.heroKicker') }}</span>
            <h1>{{ $t('tournamentUi.heroTitle') }}</h1>
            <p>{{ $t('tournaments.subtitle') }}</p>
          </div>
          <div class="td-hero__statement">
            {{ $t('tournamentUi.heroStatement') }}<i></i>
          </div>
        </div>
      </section>

      <div class="app-container td-content ca-content-atmosphere">
        <TournamentFilterPanel
          panel-id="tournament-filters-desktop"
          class="td-filter-panel--desktop"
          :query="query"
          :date-from="dateFrom"
          :timeframe="timeframe"
          :sort="sort"
          :country="country"
          :game="game"
          :countries="countries"
          :countries-loaded="countriesLoaded"
          :countries-loading="countriesLoading"
          :countries-error="countriesError"
          :game-groups="gameGroups"
          :catalog-loaded="disciplineCatalogLoaded"
          :catalog-loading="disciplineCatalogLoading"
          :catalog-error="disciplineCatalogError"
          @update:query="query = $event"
          @update:date-from="dateFrom = $event"
          @update:timeframe="timeframe = $event"
          @update:sort="sort = $event"
          @update:country="country = $event"
          @update:game="game = $event"
          @retry-countries="retryCountries"
          @retry-disciplines="retryDisciplineCatalog"
          @reset="resetFilters"
        />

        <section class="td-listing" aria-live="polite">
          <div class="td-listing__bar">
            <div class="td-time-tabs">
              <button
                type="button"
                :class="{ active: timeframe === 'all' }"
                :aria-pressed="timeframe === 'all'"
                @click="timeframe = 'all'"
              >
                {{ $t('tournaments.filters.all') }}
              </button>
              <button
                type="button"
                :class="{ active: timeframe === 'future' }"
                :aria-pressed="timeframe === 'future'"
                @click="timeframe = 'future'"
              >
                {{ $t('tournaments.filters.upcoming') }}
              </button>
              <button
                type="button"
                :class="{ active: timeframe === 'past' }"
                :aria-pressed="timeframe === 'past'"
                @click="timeframe = 'past'"
              >
                {{ $t('tournaments.filters.past') }}
              </button>
            </div>

            <div class="td-listing__tools">
              <button
                class="td-mobile-filter-toggle"
                type="button"
                aria-haspopup="dialog"
                aria-controls="tournament-filter-dialog"
                :aria-expanded="filtersOpen"
                @click="filtersOpen = true"
              >
                <svg class="td-icon" aria-hidden="true"><use href="#org-sliders" /></svg>
                {{ $t('tournaments.filters.title') }}
              </button>
              <span>{{ $t('tournamentUi.found',{count:filtered.length}) }}</span>
            </div>
          </div>

          <div v-if="loading" class="td-loading" role="status">{{ $t('tournaments.loading') }}</div>
          <div v-else-if="error" class="td-empty td-error" role="alert">
            <h2>{{ $t('tournaments.errorTitle') }}</h2>
            <p>{{ error }}</p>
            <button type="button" @click="loadTournaments">{{ $t('common.actions.retry') }}</button>
          </div>
          <div v-else-if="filtered.length" class="td-tournaments is-grid">
            <TournamentListItem
              v-for="(tournament, index) in filtered"
              :key="tournament.id"
              :tournament="tournament"
              :featured="tournament.isFeatured ?? (index === 0 && timeframe === 'future')"
              :start-date="formatDate(tournament.startAt)"
              @copied="notify($t('competitionShare.linkCopied'))"
            />
          </div>
          <div v-else class="td-empty">
            <h2>{{ $t('tournaments.empty') }}</h2>
            <button type="button" @click="resetFilters">{{ $t('common.actions.resetFilters') }}</button>
          </div>
        </section>
      </div>
    </main>

    <dialog
      id="tournament-filter-dialog"
      ref="filterDialog"
      class="td-filter-dialog"
      aria-labelledby="tournament-filter-dialog-title"
      @cancel="handleFilterDialogCancel"
      @close="handleFilterDialogClose"
      @click="handleFilterDialogClick"
    >
      <header class="td-filter-dialog__header">
        <h2 id="tournament-filter-dialog-title">{{ $t('tournaments.filters.title') }}</h2>
        <form method="dialog">
          <button
            ref="filterCloseButton"
            class="td-filter-dialog__close"
            type="submit"
            :aria-label="$t('common.actions.close')"
          >
            <svg class="td-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" /></svg>
          </button>
        </form>
      </header>

      <div class="td-filter-dialog__body">
        <TournamentFilterPanel
          panel-id="tournament-filters-mobile"
          :query="query"
          :date-from="dateFrom"
          :timeframe="timeframe"
          :sort="sort"
          :country="country"
          :game="game"
          :countries="countries"
          :countries-loaded="countriesLoaded"
          :countries-loading="countriesLoading"
          :countries-error="countriesError"
          :game-groups="gameGroups"
          :catalog-loaded="disciplineCatalogLoaded"
          :catalog-loading="disciplineCatalogLoading"
          :catalog-error="disciplineCatalogError"
          @update:query="query = $event"
          @update:date-from="dateFrom = $event"
          @update:timeframe="timeframe = $event"
          @update:sort="sort = $event"
          @update:country="country = $event"
          @update:game="game = $event"
          @retry-countries="retryCountries"
          @retry-disciplines="retryDisciplineCatalog"
          @reset="resetFilters"
        />
      </div>

      <footer class="td-filter-dialog__footer">
        <form method="dialog">
          <button class="td-filter-dialog__apply" type="submit">
            {{ $t('tournaments.filters.showResults') }}
          </button>
        </form>
      </footer>
    </dialog>

    <CueArenaFooter @notice="notify" />
    <CueArenaMobileNav />
    <AppToast :message="toast" toast-class="td-toast" />
  </div>
</template>
