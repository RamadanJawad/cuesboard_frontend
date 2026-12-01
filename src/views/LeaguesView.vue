<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useStore } from 'vuex';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import AppToast from '../components/common/AppToast.vue';
import LeagueCard from '../components/leagues/LeagueCard.vue';
import LeagueFilterPanel from '../components/leagues/LeagueFilterPanel.vue';
import CueArenaFooter from '../components/layout/CueArenaFooter.vue';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import CueArenaMobileNav from '../components/layout/CueArenaMobileNav.vue';
import { useTimedNotice } from '../composables/useTimedNotice';
import { DEFAULT_REGION } from '../constants/defaultRegion.js';
import { DISCIPLINE_LABEL_KEYS } from '../constants/competitionForm';
import { disciplinesForGameType, gameTypesFromCatalog } from '../utils/competitionDisciplines';
import '../assets/styles/leagues.css';

const store = useStore();
const router = useRouter();
const { t, locale } = useI18n();
const query = ref('');
const season = ref('2026');
const country = ref('');
const game = ref('');
const status = ref('All Statuses');
const sort = ref('Featured first');
const gamePill = ref('All');
const currentPage = ref(1);
const pageSize = ref(12);
const filtersOpen = ref(false);
const filterDialog = ref(null);
const filterCloseButton = ref(null);
let filterDialogReturnFocus = null;
const { message: toast, showNotice } = useTimedNotice();

const items = computed(() => store.getters['leagues/items']);
const pagination = computed(() => store.getters['leagues/pagination']);
const leagueDraft = computed(() => store.getters['createLeague/draft']);
const livePreviewItem = computed(() => {
  const draft = leagueDraft.value;
  if (!draft) return null;

  const primaryVenue = draft.venues.find((venue) => venue.primary) || draft.venues[0];
  const countryName = draft.basic.country || '';
  const location = [draft.basic.city || primaryVenue?.city, countryName].filter(Boolean).join(', ') || t('createLeague.countryFallback');
  const leagueFormat = draft.format.format === 'round_robin' ? t('createLeague.roundRobin') : '';
  const formatDate = (value) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return '';
    const date = new Date(`${value}T12:00:00`);
    return Number.isFinite(date.getTime())
      ? new Intl.DateTimeFormat(locale.value, { month: 'short', day: 'numeric', year: 'numeric' }).format(date)
      : '';
  };
  const startDate = formatDate(draft.schedule.startDate) ? draft.schedule.startDate : '';
  const endDate = formatDate(draft.schedule.endDate) ? draft.schedule.endDate : '';
  const dateLabel = [formatDate(startDate), formatDate(endDate)].filter(Boolean).join(' – ');
  const amount = (value) => value === '' || value == null || !Number.isFinite(Number(value)) ? null : Number(value);

  return {
    id: 'league_live_preview',
    isLivePreview: true,
    title: draft.basic.name || t('createLeague.leagueFallback'),
    organizer: draft.basic.organizer || t('createLeague.organizerFallback'),
    image: draft.basic.cover || draft.additional.cover,
    coverCrop: draft.basic.coverCrop || draft.additional.coverCrop,
    startDate,
    endDate,
    dateLabel,
    season: draft.schedule.startDate?.slice(0, 4) || '',
    region: countryName,
    location,
    countryCode: countryName === 'United Kingdom' ? 'gb' : 'global',
    players: Number(draft.format.maxPlayers) || 0,
    gameType: draft.format.gameType,
    format: leagueFormat,
    formatKey: draft.format.format === 'round_robin' ? 'createLeague.roundRobin' : '',
    rounds: Number(draft.format.rounds) || 0,
    entryFee: amount(draft.format.entryFee),
    prizePool: amount(draft.format.prizePool),
    currency: draft.format.currency || DEFAULT_REGION.currency,
    description: draft.basic.description || t('createLeague.descriptionFallback'),
    popularity: Number.MAX_SAFE_INTEGER,
  };
});
const listingItems = computed(() => livePreviewItem.value
  ? [livePreviewItem.value, ...items.value.filter((league) => league.id !== livePreviewItem.value.id)]
  : items.value);
const loading = computed(() => store.getters['leagues/loading']);
const error = computed(() => store.getters['leagues/error']);
const countryItems = computed(() => store.getters['countries/items']);
const countriesLoading = computed(() => store.getters['countries/loading']);
const countriesError = computed(() => Boolean(store.getters['countries/error']));
const countries = computed(() => [...countryItems.value].sort((a, b) => a.name.localeCompare(b.name, locale.value)));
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
const statuses = [
  { value: 'waiting_registration', key: 'registrationPhase' },
  { value: 'match_generated', key: 'matchesGenerated' },
  { value: 'in_progress', key: 'inProgress' },
  { value: 'completed', key: 'completed' },
  { value: 'cancelled', key: 'cancelled' },
];
const gamePills = computed(() => {
  const disciplines = new Map();
  gameGroups.value.forEach(({ disciplines: groupDisciplines }) => {
    groupDisciplines.forEach((discipline) => {
      if (!disciplines.has(discipline.name)) {
        disciplines.set(discipline.name, { value: discipline.name, label: discipline.label });
      }
    });
  });

  return [
    { value: 'All', label: t('tournaments.filters.all') },
    ...disciplines.values(),
  ];
});
const pages = computed(() => {
  const total = pagination.value.totalPages || 1;
  if (total <= 5) return Array.from({ length: total }, (_, index) => index + 1);
  if (currentPage.value <= 3) return [1, 2, 3, '…', total];
  if (currentPage.value >= total - 2) return [1, '…', total - 2, total - 1, total];
  return [1, '…', currentPage.value - 1, currentPage.value, currentPage.value + 1, '…', total];
});

const filteredItems = computed(() => {
  const search = query.value.trim().toLowerCase();
  const result = listingItems.value.filter((league) => {
    const matchesQuery = !search || `${league.title} ${league.organizer}`.toLowerCase().includes(search);
    const matchesSeason = season.value === 'All Seasons' || league.season === season.value;
    const matchesCountry = matchesCountryFilter(league);
    const matchesGame = matchesLeagueDiscipline(league, game.value);
    const matchesPill = gamePill.value === 'All' || matchesLeagueDiscipline(league, gamePill.value);
    const matchesStatus = status.value === 'All Statuses' || league.processStatus === status.value;
    return matchesQuery && matchesSeason && matchesCountry && matchesGame && matchesPill && matchesStatus;
  });

  return [...result].sort((a, b) => {
    if (a.isLivePreview !== b.isLivePreview) return a.isLivePreview ? -1 : 1;
    if (sort.value === 'Name A-Z') return a.title.localeCompare(b.title);
    if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
    return 0;
  });
});

const filtersActive = computed(() => query.value || season.value !== '2026' || Boolean(country.value) || Boolean(game.value) || status.value !== 'All Statuses' || gamePill.value !== 'All');
const resultLabel = computed(() => {
  if (filtersActive.value) return t('leagues.showing', { from: 1, to: filteredItems.value.length, total: filteredItems.value.length });
  const total = pagination.value.total;
  const start = total ? ((currentPage.value - 1) * pageSize.value) + 1 : 0;
  const end = Math.min(currentPage.value * pageSize.value, total);
  return t('leagues.showing', { from: start, to: end, total });
});

watch([query, season, country, game, status, gamePill], () => { currentPage.value = 1; });
watch([currentPage, pageSize], ([page, perPage]) => store.dispatch('leagues/fetch', { page, perPage }));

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

function resetLeagueFilters() {
  query.value = '';
  season.value = '2026';
  country.value = '';
  game.value = '';
  status.value = 'All Statuses';
  sort.value = 'Featured first';
  gamePill.value = 'All';
}

onBeforeUnmount(() => {
  if (filterDialog.value?.open) filterDialog.value.close();
});

function matchesCountryFilter(league) {
  if (!country.value) return true;
  const selectedCountry = countries.value.find((item) => item.iso2 === country.value);
  if (!selectedCountry) return false;

  const countryCode = String(league.countryCode || '').toUpperCase();
  const codeMatches = countryCode && countryCode !== 'GLOBAL' && countryCode === selectedCountry.iso2;
  const nameMatches = normalizeCountryName(league.region) === normalizeCountryName(selectedCountry.name);
  return Boolean(codeMatches || nameMatches);
}

function matchesLeagueDiscipline(league, discipline) {
  if (!discipline) return true;
  const tags = Array.isArray(league.tags)
    ? league.tags.map((tag) => typeof tag === 'string' ? tag : tag?.name).filter(Boolean)
    : [];
  return [league.discipline, league.gameType, ...tags].includes(discipline);
}

function normalizeCountryName(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleLowerCase();
}

function retryCountries() {
  store.dispatch('countries/fetch', { force: true }).catch(() => {});
}

function retryDisciplines() {
  store.dispatch('competitionDisciplines/fetch', { force: true }).catch(() => {});
}

onMounted(() => {
  store.dispatch('leagues/fetch', { page: currentPage.value, perPage: pageSize.value });
  if (!disciplineCatalogLoaded.value && !disciplineCatalogLoading.value) {
    store.dispatch('competitionDisciplines/fetch').catch(() => {});
  }
  if (!store.getters['countries/loaded'] && !countriesLoading.value) {
    store.dispatch('countries/fetch').catch(() => {});
  }
});

function selectLeague(league) {
  router.push({ name: 'league-details', params: { leagueId: league.isLivePreview ? 'league_preview' : league.id } });
}

function setPage(page) {
  if (page === '…') return;
  currentPage.value = Math.min(Math.max(1, page), pagination.value.totalPages || 1);
  document.querySelector('.lg-listing')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
</script>

<template>
  <div class="lg-page">
    <CueArenaHeader v-model="query" prefix="ca" active-page="leagues" container-class="app-container" />

    <main>
      <section class="lg-hero">
        <div class="app-container lg-hero__inner">
          <div class="lg-hero__copy">
            <span>{{ $t('leagues.hero.kicker') }}</span>
            <h1>{{ $t('leagues.hero.title') }}</h1>
            <p>{{ $t('leagues.hero.subtitle') }}</p>
          </div>
          <div class="lg-hero__statement" aria-hidden="true">{{ $t('leagues.hero.statement') }}<i></i></div>
        </div>

      </section>

      <section class="app-container lg-content ca-content-atmosphere">
        <LeagueFilterPanel
          class="lg-filters--desktop"
          :countries="countries"
          :countries-loading="countriesLoading"
          :countries-error="countriesError"
          :game-groups="gameGroups"
          :catalog-loaded="disciplineCatalogLoaded"
          :catalog-loading="disciplineCatalogLoading"
          :catalog-error="disciplineCatalogError"
          :statuses="statuses"
          v-model:query="query"
          v-model:season="season"
          v-model:country="country"
          v-model:game="game"
          v-model:status="status"
          v-model:sort="sort"
          @retry-countries="retryCountries"
          @retry-disciplines="retryDisciplines"
        />

        <div class="lg-mobile-filter-row">
          <button
            class="lg-mobile-filter-trigger"
            type="button"
            aria-haspopup="dialog"
            aria-controls="league-filter-dialog"
            :aria-expanded="filtersOpen"
            @click="filtersOpen = true"
          >
            <svg class="lg-icon" aria-hidden="true"><use href="#org-sliders" /></svg>
            {{ $t('leagues.filters.title') }}
          </button>
          <p>{{ resultLabel }}</p>
        </div>

        <div class="lg-subfilters">
          <div class="lg-pills" role="group" :aria-label="$t('leagues.filters.game')">
            <button v-for="pill in gamePills" :key="pill.value" type="button" :class="{ active: gamePill === pill.value }" :aria-pressed="gamePill === pill.value" @click="gamePill = pill.value">{{ pill.label }}</button>
          </div>
          <p>{{ resultLabel }}</p>
        </div>

        <section class="lg-listing" aria-live="polite">
          <div v-if="loading" class="lg-state" role="status">{{ $t('leagues.loading') }}</div>
          <div v-else-if="error" class="lg-state" role="alert"><h2>{{ $t('leagues.errorTitle') }}</h2><p>{{ error }}</p><button type="button" @click="store.dispatch('leagues/fetch', { page: currentPage, perPage: pageSize })">{{ $t('common.actions.retry') }}</button></div>
          <div v-else-if="filteredItems.length" class="lg-grid">
            <LeagueCard v-for="league in filteredItems" :key="league.id" :league="league" @select="selectLeague" @copied="showNotice($t('competitionShare.linkCopied'))" />
          </div>
          <div v-else class="lg-state"><h2>{{ $t('leagues.empty') }}</h2></div>
        </section>

        <nav class="lg-pagination" :aria-label="$t('common.navigation.leagues')">
          <p>{{ resultLabel }}</p>
          <div class="lg-pagination__pages">
            <button type="button" :aria-label="$t('common.actions.previous')" :disabled="currentPage === 1" @click="setPage(Math.max(1, currentPage - 1))"><svg class="lg-icon"><use href="#ca-chevron" /></svg></button>
            <button v-for="(page, index) in pages" :key="`${page}-${index}`" type="button" :disabled="page === '…'" :class="{ active: currentPage === page }" @click="setPage(page)">{{ page }}</button>
            <button type="button" :aria-label="$t('common.actions.next')" :disabled="currentPage >= pagination.totalPages" @click="setPage(Math.min(pagination.totalPages, currentPage + 1))"><svg class="lg-icon"><use href="#ca-chevron" /></svg></button>
          </div>
          <label>{{ $t('common.labels.show') }} <span><select v-model="pageSize"><option :value="12">12</option><option :value="24">24</option><option :value="48">48</option></select><svg class="lg-icon"><use href="#ca-down" /></svg></span> {{ $t('common.labels.perPage') }}</label>
        </nav>
      </section>
    </main>

    <dialog
      id="league-filter-dialog"
      ref="filterDialog"
      class="lg-filter-dialog"
      aria-labelledby="league-filter-dialog-title"
      @cancel="handleFilterDialogCancel"
      @close="handleFilterDialogClose"
      @click="handleFilterDialogClick"
    >
      <header class="lg-filter-dialog__header">
        <h2 id="league-filter-dialog-title">{{ $t('leagues.filters.title') }}</h2>
        <form method="dialog">
          <button
            ref="filterCloseButton"
            class="lg-filter-dialog__close"
            type="submit"
            :aria-label="$t('common.actions.close')"
          >
            <svg class="lg-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" /></svg>
          </button>
        </form>
      </header>

      <div class="lg-filter-dialog__body">
        <LeagueFilterPanel
          class="lg-filters--mobile"
          :countries="countries"
          :countries-loading="countriesLoading"
          :countries-error="countriesError"
          :game-groups="gameGroups"
          :catalog-loaded="disciplineCatalogLoaded"
          :catalog-loading="disciplineCatalogLoading"
          :catalog-error="disciplineCatalogError"
          :statuses="statuses"
          v-model:query="query"
          v-model:season="season"
          v-model:country="country"
          v-model:game="game"
          v-model:status="status"
          v-model:sort="sort"
          @retry-countries="retryCountries"
          @retry-disciplines="retryDisciplines"
        />
      </div>

      <footer class="lg-filter-dialog__footer">
        <button class="lg-filter-dialog__reset" type="button" @click="resetLeagueFilters">{{ $t('common.actions.resetFilters') }}</button>
        <form method="dialog">
          <button class="lg-filter-dialog__apply" type="submit">{{ $t('leagues.filters.showResults') }}</button>
        </form>
      </footer>
    </dialog>

    <CueArenaFooter @notice="showNotice" />
    <CueArenaMobileNav />
    <AppToast :message="toast" show-icon />
  </div>
</template>
