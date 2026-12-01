<script setup>
import { computed, ref, watch, watchEffect } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import AppToast from '../components/common/AppToast.vue';
import CueArenaFooter from '../components/layout/CueArenaFooter.vue';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import CueArenaMobileNav from '../components/layout/CueArenaMobileNav.vue';
import SearchNewsCard from '../components/search/SearchNewsCard.vue';
import SearchPlayerCard from '../components/search/SearchPlayerCard.vue';
import SearchTournamentCard from '../components/search/SearchTournamentCard.vue';
import { useTimedNotice } from '../composables/useTimedNotice';
import '../assets/styles/search-results.css';

const route = useRoute();
const router = useRouter();
const store = useStore();
const { t } = useI18n();
const { message: toast, showNotice } = useTimedNotice();

const activeCategory = ref('all');
const contentTypes = ref([]);
const dateFilter = ref('any');
const location = ref('all');
const gameTypes = ref([]);
const sortBy = ref('relevance');
const shownCount = ref(9);
const filtersOpen = ref(false);

const query = computed(() => typeof route.query.q === 'string' ? route.query.q.trim() : '');
const headerQuery = computed({
  get: () => query.value,
  set: (value) => router.replace({ name: 'search', query: value.trim() ? { q: value } : {} }),
});
const results = computed(() => store.getters['search/results']);
const loading = computed(() => store.getters['search/loading']);
const error = computed(() => store.getters['search/error']);
const counts = computed(() => results.value.counts);

const categories = computed(() => [
  ...['all', 'tournaments', 'players', 'news'].map((key) => ({ key, label: t(`search.categories.${key}`), count: counts.value[key] })),
]);

const visibleTypes = computed(() => {
  if (activeCategory.value !== 'all') return [activeCategory.value];
  return contentTypes.value.length ? contentTypes.value : ['tournaments', 'players', 'news'];
});

function sortItems(items, labelKey = 'name') {
  const copy = [...items];
  if (sortBy.value === 'name') copy.sort((a, b) => a[labelKey].localeCompare(b[labelKey]));
  if (sortBy.value === 'newest' && labelKey === 'title') copy.reverse();
  return copy;
}

const tournaments = computed(() => {
  let items = results.value.tournaments;
  if (gameTypes.value.length) items = items.filter((item) => gameTypes.value.includes(item.gameType));
  if (dateFilter.value === 'past') items = [];
  return sortItems(items);
});
const players = computed(() => sortItems(results.value.players));
const news = computed(() => sortItems(results.value.news, 'title'));

const totalLabel = computed(() => {
  if (activeCategory.value !== 'all') return counts.value[activeCategory.value];
  if (contentTypes.value.length) return contentTypes.value.reduce((sum, type) => sum + counts.value[type], 0);
  return counts.value.all;
});

watch(query, (value) => {
  store.dispatch('search/fetch', value);
  shownCount.value = 9;
}, { immediate: true });

watchEffect(() => {
  document.title = `${query.value ? t('search.title', { query: query.value }) : t('search.emptyTitle')} — CueBoard`;
});

function chooseCategory(category) {
  activeCategory.value = category;
  shownCount.value = 9;
}

function toggleContentType(type) {
  activeCategory.value = 'all';
  const index = contentTypes.value.indexOf(type);
  if (index >= 0) contentTypes.value.splice(index, 1);
  else contentTypes.value.push(type);
}

function clearFilters() {
  activeCategory.value = 'all';
  contentTypes.value = [];
  dateFilter.value = 'any';
  location.value = 'all';
  gameTypes.value = [];
  sortBy.value = 'relevance';
  shownCount.value = 9;
}

function showItemNotice(item) {
  showNotice(t('search.detailsSoon', { item: item.name || item.title }));
}
</script>

<template>
  <div class="sr-page">
    <CueArenaHeader v-model="headerQuery" prefix="ca" container-class="app-container" />

    <main>
      <section class="sr-hero">
        <div class="app-container sr-hero__inner">
          <div class="sr-hero__copy">
            <span>{{ $t('search.kicker') }}</span>
            <h1 v-if="query">{{ $t('search.title',{query}) }}</h1>
            <h1 v-else>{{ $t('search.emptyTitle') }}</h1>
            <p>{{ $t('search.subtitle') }}</p>
          </div>
          <div class="sr-hero__statement" aria-hidden="true">{{ $t('search.statement') }}<i></i></div>
        </div>
        <nav class="app-container sr-categories" :aria-label="$t('search.kicker')">
          <button v-for="category in categories" :key="category.key" type="button" :class="{ active: activeCategory === category.key }" @click="chooseCategory(category.key)">{{ category.label }} ({{ category.count }})</button>
        </nav>
      </section>

      <section class="app-container sr-layout">
        <button class="sr-filter-toggle" type="button" :aria-expanded="filtersOpen" @click="filtersOpen = !filtersOpen">
          <svg class="sr-icon"><use href="#td-sort" /></svg> {{ $t('search.filterTitle') }}
        </button>

        <aside :class="['sr-filters', { 'is-open': filtersOpen }]">
          <h2><svg class="sr-icon sr-icon--gold"><use href="#td-sort" /></svg>{{ $t('search.filterTitle') }}</h2>

          <fieldset>
            <legend>{{ $t('search.contentType') }}</legend>
            <label v-for="category in categories.slice(1)" :key="category.key">
              <input type="checkbox" :checked="contentTypes.includes(category.key)" @change="toggleContentType(category.key)">
              <span>{{ category.label }}</span><small>{{ category.count }}</small>
            </label>
          </fieldset>

          <fieldset>
            <legend>{{ $t('search.date') }}</legend>
            <label v-for="option in [{value:'any',key:'common.labels.anyTime'},{value:'upcoming',key:'search.upcoming'},{value:'month',key:'search.thisMonth'},{value:'year',key:'search.thisYear'},{value:'past',key:'search.pastEvents'}]" :key="option.value">
              <input v-model="dateFilter" type="radio" name="search-date" :value="option.value">
              <span>{{ $t(option.key) }}</span>
            </label>
          </fieldset>

          <fieldset>
            <legend>{{ $t('search.location') }}</legend>
            <span class="sr-select"><select v-model="location"><option value="all">{{ $t('search.allCountries') }}</option><option value="ch">Switzerland</option></select><svg class="sr-icon"><use href="#ca-down" /></svg></span>
          </fieldset>

          <fieldset>
            <legend>{{ $t('search.gameType') }}</legend>
            <label v-for="option in [{label:'9-Ball',count:6},{label:'10-Ball',count:2},{label:'8-Ball',count:3},{label:'Blackball',count:4},{label:'Multiball',count:1}]" :key="option.label">
              <input v-model="gameTypes" type="checkbox" :value="option.label">
              <span>{{ option.label }}</span><small>{{ option.count }}</small>
            </label>
          </fieldset>

          <button class="sr-clear" type="button" @click="clearFilters"><svg class="sr-icon"><use href="#td-reset" /></svg>{{ $t('common.actions.clearFilters') }}</button>
        </aside>

        <div class="sr-results">
          <header class="sr-results__top">
            <h2>{{ $t('search.resultsFor',{count:totalLabel,query}) }}</h2>
            <label>{{ $t('common.labels.sortBy') }} <span class="sr-select"><select v-model="sortBy"><option value="relevance">{{ $t('search.relevance') }}</option><option value="name">{{ $t('search.name') }}</option><option value="newest">{{ $t('search.newest') }}</option></select><svg class="sr-icon"><use href="#ca-down" /></svg></span></label>
          </header>

          <div v-if="loading" class="sr-state" role="status">{{ $t('search.searching') }}</div>
          <div v-else-if="error" class="sr-state" role="alert">{{ error }}</div>
          <template v-else>
            <section v-if="visibleTypes.includes('tournaments')" class="sr-section">
              <header><h2><svg class="sr-icon sr-icon--gold"><use href="#i-trophy" /></svg>{{ $t('search.categories.tournaments') }} <small>({{ counts.tournaments }})</small></h2><router-link :to="{ path: '/tournaments', query: query ? { q: query } : {} }">{{ $t('search.viewAllTournaments') }} <svg class="sr-icon"><use href="#i-arrow" /></svg></router-link></header>
              <div class="sr-tournament-grid"><SearchTournamentCard v-for="item in tournaments" :key="item.id" :tournament="item" /></div>
              <p v-if="!tournaments.length" class="sr-empty">{{ $t('search.noTournaments') }}</p>
            </section>

            <section v-if="visibleTypes.includes('players')" class="sr-section">
              <header><h2><svg class="sr-icon sr-icon--gold"><use href="#i-user" /></svg>{{ $t('search.categories.players') }} <small>({{ counts.players }})</small></h2><button type="button" @click="showNotice($t('common.availabilitySoon',{feature:$t('search.categories.players')}))">{{ $t('search.viewAllPlayers') }} <svg class="sr-icon"><use href="#i-arrow" /></svg></button></header>
              <div class="sr-player-grid"><SearchPlayerCard v-for="item in players" :key="item.id" :player="item" @select="showItemNotice" /></div>
            </section>

            <section v-if="visibleTypes.includes('news')" class="sr-section">
              <header><h2><svg class="sr-icon sr-icon--gold"><use href="#h-news" /></svg>{{ $t('search.categories.news') }} <small>({{ counts.news }})</small></h2><button type="button" @click="showNotice($t('common.availabilitySoon',{feature:$t('search.categories.news')}))">{{ $t('search.viewAllNews') }} <svg class="sr-icon"><use href="#i-arrow" /></svg></button></header>
              <div class="sr-news-grid"><SearchNewsCard v-for="item in news" :key="item.id" :article="item" @select="showItemNotice" /></div>
            </section>

            <div class="sr-load-more">
              <i aria-hidden="true"></i><span>{{ $t('search.showingResults',{shown:Math.min(shownCount,totalLabel),total:totalLabel}) }}</span>
              <button type="button" :disabled="shownCount >= totalLabel" @click="shownCount = Math.min(shownCount + 9, totalLabel)">{{ $t('common.actions.loadMore') }} <svg class="sr-icon"><use href="#ca-down" /></svg></button>
            </div>
          </template>
        </div>
      </section>
    </main>

    <CueArenaFooter @notice="showNotice" />
    <CueArenaMobileNav />
    <AppToast :message="toast" show-icon />
  </div>
</template>
