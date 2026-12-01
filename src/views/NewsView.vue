<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useStore } from 'vuex';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import AppToast from '../components/common/AppToast.vue';
import CueArenaFooter from '../components/layout/CueArenaFooter.vue';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import CueArenaMobileNav from '../components/layout/CueArenaMobileNav.vue';
import NewsArticleCard from '../components/news/NewsArticleCard.vue';
import { useTimedNotice } from '../composables/useTimedNotice';
import '../assets/styles/news.css';

const store = useStore();
const router = useRouter();
const { t, te } = useI18n();
const searchText = ref('');
const category = ref('all');
const featuredOnly = ref(false);
const viewMode = ref('grid');
const page = ref(1);
const filtersOpen = ref(false);
const perPage = 6;
const { message: toast, showNotice } = useTimedNotice(2200);

const articles = computed(() => store.getters['news/articles']);
const categories = computed(() => store.getters['news/categories']);
const loading = computed(() => store.getters['news/loading']);
const error = computed(() => store.getters['news/error']);
const pagination = computed(() => store.getters['news/pagination']);
const resultCount = computed(() => pagination.value.total || 0);
const totalPages = computed(() => Math.max(1, pagination.value.totalPages || 1));
const visibleArticles = computed(() => articles.value);
const pageNumbers = computed(() => Array.from({ length: totalPages.value }, (_, index) => index + 1));
const rangeStart = computed(() => resultCount.value ? (pagination.value.currentPage - 1) * pagination.value.perPage + 1 : 0);
const rangeEnd = computed(() => Math.min(pagination.value.currentPage * pagination.value.perPage, resultCount.value));
const pageTitle = computed(() => category.value === 'all' ? t('newsPage.allNews') : categoryLabel(categories.value.find((item) => item.key === category.value)));
let fetchTimer;

watch([searchText, category, featuredOnly, page], () => {
  window.clearTimeout(fetchTimer);
  fetchTimer = window.setTimeout(fetchArticles, searchText.value ? 280 : 0);
});
watch(totalPages, (value) => { if (page.value > value) page.value = value; });
onMounted(fetchArticles);
onBeforeUnmount(() => window.clearTimeout(fetchTimer));

function selectCategory(key) { category.value = key; page.value = 1; }
function goPage(next) { page.value = Math.min(totalPages.value, Math.max(1, next)); }
function openArticle(article) { router.push({ name: 'news-detail', params: { slug: article.slug } }); }
function retry() { fetchArticles(); }
function categoryLabel(item) {
  if (!item) return '';
  const translationKey = `newsPage.categories.${item.key}`;
  return te(translationKey) ? t(translationKey) : item.name || item.key;
}
function fetchArticles() {
  store.dispatch('news/fetch', {
    page: page.value,
    perPage,
    category: category.value,
    featured: featuredOnly.value,
    search: searchText.value,
  });
}
</script>

<template>
  <div class="nl-page app-page">
    <CueArenaHeader v-model="searchText" prefix="ca" active-page="news" container-class="app-container" />
    <main>
      <section class="nl-hero">
        <div class="nl-shell nl-hero__inner">
          <h1>{{ t('newsPage.title') }}</h1>
          <p>{{ t('newsPage.subtitle') }}</p>
          <nav class="nl-category-pills" :aria-label="t('newsPage.categoriesLabel')">
            <button v-for="item in categories" :key="item.key" type="button" :class="{ active: category === item.key }" :aria-pressed="category === item.key" @click="selectCategory(item.key)">{{ categoryLabel(item) }}</button>
          </nav>
        </div>
      </section>

      <section class="nl-layout nl-shell ca-content-atmosphere">
        <button class="nl-filter-toggle" type="button" :aria-expanded="filtersOpen" @click="filtersOpen = !filtersOpen"><svg class="nl-icon"><use href="#td-sort" /></svg>{{ t('newsPage.filters') }}</button>
        <aside class="nl-sidebar" :class="{ 'nl-sidebar--open': filtersOpen }" :aria-label="t('newsPage.filters')">
          <label class="nl-search"><svg class="nl-icon" aria-hidden="true"><use href="#td-search" /></svg><input v-model="searchText" type="search" :placeholder="t('newsPage.search')" :aria-label="t('newsPage.search')"></label>
          <fieldset class="nl-category-filter">
            <legend>{{ t('newsPage.categoriesLabel') }}</legend>
            <label v-for="item in categories" :key="item.key" class="nl-category-option">
              <input type="radio" name="news-category" :value="item.key" :checked="category === item.key" :aria-label="t('newsPage.selectCategory',{category:categoryLabel(item)})" @change="selectCategory(item.key)">
              <span class="nl-checkmark" aria-hidden="true"><svg class="nl-icon"><use href="#i-check" /></svg></span>
              <span class="nl-category-name">{{ categoryLabel(item) }}</span>
              <span v-if="item.count != null" class="nl-category-count">{{ item.count }}</span>
            </label>
          </fieldset>
          <section class="nl-featured-filter" aria-labelledby="nl-featured-heading">
            <h2 id="nl-featured-heading">{{ t('newsPage.featured') }}</h2>
            <label><input v-model="featuredOnly" type="checkbox"><span class="nl-switch" aria-hidden="true"></span><span>{{ t('newsPage.showFeatured') }}</span></label>
          </section>
        </aside>

        <div class="nl-results">
          <header class="nl-results-header">
            <h2>{{ pageTitle }} <span>({{ resultCount }})</span></h2>
            <div class="nl-controls">
              <span class="nl-sort-label"><span>{{ t('newsPage.sort.latest') }}</span></span>
              <div class="nl-view-toggle" role="group" :aria-label="t('newsPage.viewMode')">
                <button type="button" :class="{ active: viewMode === 'grid' }" :aria-pressed="viewMode === 'grid'" :aria-label="t('newsPage.gridView')" @click="viewMode = 'grid'"><svg class="nl-icon"><use href="#td-grid" /></svg></button>
                <button type="button" :class="{ active: viewMode === 'list' }" :aria-pressed="viewMode === 'list'" :aria-label="t('newsPage.listView')" @click="viewMode = 'list'"><svg class="nl-icon"><use href="#td-list" /></svg></button>
              </div>
            </div>
          </header>

          <p v-if="loading" class="nl-state" role="status">{{ t('newsPage.loading') }}</p>
          <section v-else-if="error" class="nl-state nl-state--error"><p>{{ t('newsPage.error') }}</p><button type="button" @click="retry">{{ t('common.actions.retry') }}</button></section>
          <p v-else-if="!visibleArticles.length" class="nl-state">{{ t('newsPage.empty') }}</p>
          <template v-else>
            <div class="nl-cards" :class="`nl-cards--${viewMode}`">
              <NewsArticleCard v-for="article in visibleArticles" :key="article.id" :article="article" :mode="viewMode" @select="openArticle" />
            </div>
            <footer class="nl-pagination">
              <span>{{ t('newsPage.showing', { from: rangeStart, to: rangeEnd, total: resultCount }) }}</span>
              <nav :aria-label="t('newsPage.pagination')">
                <button type="button" :disabled="page === 1" :aria-label="t('common.actions.previous')" @click="goPage(page - 1)"><svg class="nl-icon nl-directional"><use href="#i-arrow" /></svg></button>
                <button v-for="number in pageNumbers" :key="number" type="button" :class="{ active: page === number }" :aria-current="page === number ? 'page' : undefined" :aria-label="t('newsPage.pageLabel',{page:number})" @click="goPage(number)">{{ number }}</button>
                <button type="button" :disabled="page === totalPages" :aria-label="t('common.actions.next')" @click="goPage(page + 1)"><svg class="nl-icon nl-directional"><use href="#i-arrow" /></svg></button>
              </nav>
            </footer>
          </template>
        </div>
      </section>
    </main>
    <CueArenaFooter @notice="showNotice" />
    <CueArenaMobileNav />
    <AppToast :message="toast" show-icon />
  </div>
</template>
