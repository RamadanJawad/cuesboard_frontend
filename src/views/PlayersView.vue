<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { useStore } from 'vuex';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import AppToast from '../components/common/AppToast.vue';
import CueArenaFooter from '../components/layout/CueArenaFooter.vue';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import CueArenaMobileNav from '../components/layout/CueArenaMobileNav.vue';
import PlayerProfileCard from '../components/players/PlayerProfileCard.vue';
import { useTimedNotice } from '../composables/useTimedNotice';
import '../assets/styles/players.css';

const store = useStore();
const router = useRouter();
const { t, n, locale } = useI18n();
const headerSearch = ref('');
const filters = reactive({ search: '', country: 'all', gender: 'all', intlMin: '', intlMax: '', cueMin: '', cueMax: '' });
const sort = ref('international');
const page = ref(1);
const filtersOpen = ref(false);
const { message: toast, showNotice } = useTimedNotice();

const players = computed(() => store.getters['players/items']);
const stats = computed(() => store.getters['players/stats'] || {});
const pagination = computed(() => store.getters['players/pagination']);
const loading = computed(() => store.getters['players/loading']);
const error = computed(() => store.getters['players/error']);
const countries = computed(() => store.getters['countries/items'] || []);
const rankValidationError = computed(() => {
  if (filters.intlMin !== '' && filters.intlMax !== '' && Number(filters.intlMin) > Number(filters.intlMax)) {
    return t('playersPage.rankBoundsError', { rank: t('playersPage.internationalRank') });
  }
  if (filters.cueMin !== '' && filters.cueMax !== '' && Number(filters.cueMin) > Number(filters.cueMax)) {
    return t('playersPage.rankBoundsError', { rank: t('playersPage.cueArenaRanking') });
  }
  return '';
});

const filteredPlayers = computed(() => {
  return [...players.value].sort((a, b) => {
    if (sort.value === 'cueArena') return a.cueArenaRank - b.cueArenaRank;
    if (sort.value === 'name') return a.name.localeCompare(b.name);
    if (sort.value === 'recent') return a.lastActiveDays - b.lastActiveDays;
    return a.internationalRank - b.internationalRank;
  });
});

const resultTotal = computed(() => pagination.value.total ?? stats.value.totalPlayers ?? players.value.length);
const resultFrom = computed(() => pagination.value.total ? ((pagination.value.currentPage - 1) * pagination.value.perPage) + 1 : 0);
const resultTo = computed(() => Math.min(pagination.value.currentPage * pagination.value.perPage, pagination.value.total));
const visiblePlayers = computed(() => filteredPlayers.value);
const totalPages = computed(() => Math.max(1, Number(pagination.value.totalPages) || 1));
const pageButtons = computed(() => {
  const last = totalPages.value;
  if (last <= 7) return Array.from({ length: last }, (_, index) => index + 1);
  if (page.value <= 4) return [1, 2, 3, 4, 5, '…', last];
  if (page.value >= last - 3) return [1, '…', last - 4, last - 3, last - 2, last - 1, last];
  return [1, '…', page.value - 1, page.value, page.value + 1, '…', last];
});

let filterRequestTimer;
function fetchPage(pageNumber) {
  if (filterRequestTimer) clearTimeout(filterRequestTimer);
  if (rankValidationError.value) return;
  filterRequestTimer = setTimeout(() => {
    store.dispatch('players/fetch', {
      page: pageNumber,
      perPage: 12,
      search: filters.search.trim(),
      countryId: filters.country === 'all' ? '' : filters.country,
      gender: filters.gender === 'all' ? '' : filters.gender,
      internationalRankMin: filters.intlMin,
      internationalRankMax: filters.intlMax,
      cueRankMin: filters.cueMin,
      cueRankMax: filters.cueMax,
    });
  }, 250);
}

watch([() => filters.search, () => filters.country, () => filters.gender, () => filters.intlMin, () => filters.intlMax, () => filters.cueMin, () => filters.cueMax], () => {
  page.value = 1;
  fetchPage(1);
});
watch(page, fetchPage);
onMounted(() => {
  store.dispatch('players/fetch', { page: page.value, perPage: 12 });
  store.dispatch('countries/fetch').catch(() => {});
});
onBeforeUnmount(() => { if (filterRequestTimer) clearTimeout(filterRequestTimer); });

function clearFilters() {
  Object.assign(filters, { search: '', country: 'all', gender: 'all', intlMin: '', intlMax: '', cueMin: '', cueMax: '' });
  page.value = 1;
}
function goPage(nextPage) {
  if (nextPage === '…') return;
  page.value = Math.max(1, Math.min(totalPages.value, Number(nextPage)));
}
function openProfile(player) {
  if (player.profileRoute) router.push(player.profileRoute);
  else showNotice(t('playersPage.profileSoon'));
}
</script>

<template>
  <div class="pl-page app-page">
    <CueArenaHeader v-model="headerSearch" prefix="ca" active-page="players" container-class="app-container" />
    <main>
      <section class="pl-hero">
        <div class="app-container pl-hero__inner">
          <h1>{{ t('playersPage.title') }}</h1>
          <p>{{ t('playersPage.subtitle') }}</p>
          <div class="pl-stats" :aria-label="t('playersPage.title')">
            <article><svg class="pl-icon"><use href="#h-users" /></svg><span><strong>{{ stats.totalPlayers == null ? '—' : n(stats.totalPlayers) }}</strong><small>{{ t('playersPage.stats.players') }}</small></span></article>
            <article><svg class="pl-icon"><use href="#h-globe" /></svg><span><strong>{{ stats.countries == null ? '—' : n(stats.countries) }}</strong><small>{{ t('playersPage.stats.countries') }}</small></span></article>
            <article><svg class="pl-icon"><use href="#h-trophy" /></svg><span><strong>{{ stats.activeInLeagues == null ? '—' : n(stats.activeInLeagues) }}</strong><small>{{ t('playersPage.stats.active') }}</small></span></article>
            <article><svg class="pl-icon"><use href="#i-bars" /></svg><span><strong>{{ stats.cueArenaRanked == null ? '—' : n(stats.cueArenaRanked) }}</strong><small>{{ t('playersPage.stats.ranked') }}</small></span></article>
          </div>
        </div>
      </section>

      <section class="pl-content ca-content-atmosphere">
        <button class="pl-filter-toggle" type="button" :aria-expanded="filtersOpen" @click="filtersOpen = !filtersOpen">
          <svg class="pl-icon"><use href="#i-bars" /></svg>{{ t('playersPage.filters') }}
        </button>
        <aside class="pl-filters" :class="{ 'pl-filters--open': filtersOpen }" :aria-label="t('playersPage.filters')">
          <label class="pl-search"><svg class="pl-icon"><use href="#i-search" /></svg><input v-model="filters.search" type="search" :placeholder="t('playersPage.search')" :aria-label="t('playersPage.search')"></label>
          <label class="pl-filter-field"><span>{{ t('playersPage.country') }}</span><span class="pl-select"><svg class="pl-icon"><use href="#h-globe" /></svg><select v-model="filters.country"><option value="all">{{ t('playersPage.allCountries') }}</option><option v-for="country in countries" :key="country.id" :value="String(country.id)">{{ country.name }}</option></select></span></label>
          <label class="pl-filter-field"><span>{{ t('playersPage.gender') }}</span><span class="pl-select"><svg class="pl-icon"><use href="#i-user" /></svg><select v-model="filters.gender"><option value="all">{{ t('playersPage.allGenders') }}</option><option value="male">{{ t('playersPage.male') }}</option><option value="female">{{ t('playersPage.female') }}</option></select></span></label>
          <fieldset class="pl-rank-filter pl-rank-filter--primary"><legend><span aria-hidden="true">★</span>{{ t('playersPage.internationalRank') }}</legend><div><input v-model.number="filters.intlMin" type="number" min="1" :placeholder="t('playersPage.minRank')" :aria-label="t('playersPage.minRank')"><input v-model.number="filters.intlMax" type="number" min="1" :placeholder="t('playersPage.maxRank')" :aria-label="t('playersPage.maxRank')"></div><small v-if="rankValidationError && filters.intlMin !== '' && filters.intlMax !== '' && filters.intlMin > filters.intlMax" class="pl-filter-error">{{ rankValidationError }}</small></fieldset>
          <fieldset class="pl-rank-filter"><legend><svg class="pl-icon"><use href="#i-bars" /></svg>{{ t('playersPage.cueArenaRanking') }}</legend><div><input v-model.number="filters.cueMin" type="number" min="1" :placeholder="t('playersPage.minRank')" :aria-label="t('playersPage.minRank')"><input v-model.number="filters.cueMax" type="number" min="1" :placeholder="t('playersPage.maxRank')" :aria-label="t('playersPage.maxRank')"></div><small v-if="rankValidationError && filters.cueMin !== '' && filters.cueMax !== '' && filters.cueMin > filters.cueMax" class="pl-filter-error">{{ rankValidationError }}</small></fieldset>
          <button class="pl-clear" type="button" @click="clearFilters"><svg class="pl-icon"><use href="#td-reset" /></svg>{{ t('playersPage.clearFilters') }}</button>
        </aside>

        <div class="pl-results">
          <header class="pl-results__header">
            <div><h2>{{ t('playersPage.allPlayers') }} <span>({{ n(resultTotal) }})</span></h2><p>{{ t('playersPage.description') }}</p></div>
            <div class="pl-results__controls"><label><span>{{ t('playersPage.sortBy') }}</span><span class="pl-sort-select"><select v-model="sort" :aria-label="t('playersPage.sortBy')"><option value="international">{{ t('playersPage.internationalSort') }}</option><option value="cueArena">{{ t('playersPage.cueArenaSort') }}</option><option value="name">{{ t('playersPage.nameSort') }}</option><option value="recent">{{ t('playersPage.recentlyActiveSort') }}</option></select><svg class="pl-icon" aria-hidden="true"><use href="#td-down" /></svg></span></label></div>
          </header>

          <p v-if="rankValidationError" class="pl-state pl-state--error">{{ rankValidationError }}</p>
          <p v-else-if="loading" class="pl-state">{{ t('playersPage.loading') }}</p>
          <p v-else-if="error" class="pl-state pl-state--error">{{ t('playersPage.error') }}</p>
          <p v-else-if="!filteredPlayers.length" class="pl-state">{{ t('playersPage.empty') }}</p>
          <div v-else class="pl-grid">
            <PlayerProfileCard v-for="player in visiblePlayers" :key="player.id" :player="player">
              <template #actions>
                <button class="pp-card__action" type="button" @click="openProfile(player)">
                  {{ t('playersPage.viewProfile') }}
                  <svg class="pp-icon" aria-hidden="true"><use href="#i-arrow" /></svg>
                </button>
              </template>
            </PlayerProfileCard>
          </div>

          <footer v-if="filteredPlayers.length && !loading && !error && !rankValidationError" class="pl-pagination">
              <span>{{ t('playersPage.showing', { from: resultFrom, to: resultTo, total: resultTotal }) }}</span>
            <nav :aria-label="t('playersPage.allPlayers')">
              <button type="button" :disabled="page === 1" :aria-label="t('playersPage.previousPage')" @click="goPage(page - 1)">{{ locale === 'ar' ? '›' : '‹' }}</button>
              <template v-for="item in pageButtons" :key="item"><span v-if="item === '…'">…</span><button v-else type="button" :class="{ active: page === item }" :aria-current="page === item ? 'page' : undefined" :aria-label="t('playersPage.pageLabel', { page: item })" @click="goPage(item)">{{ item }}</button></template>
              <button type="button" :disabled="page === totalPages" :aria-label="t('playersPage.nextPage')" @click="goPage(page + 1)">{{ locale === 'ar' ? '‹' : '›' }}</button>
            </nav>
          </footer>
        </div>
      </section>
    </main>
    <CueArenaFooter />
    <CueArenaMobileNav />
    <AppToast :message="toast" show-icon />
  </div>
</template>
