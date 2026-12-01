<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import '../../assets/styles/organizer-articles.css';

const emit = defineEmits(['notice']);
const store = useStore();
const { t, d } = useI18n();
const search = ref('');
const status = ref('all');
const categoryId = ref('');
const page = ref(1);
const pendingDelete = ref(null);
const loading = computed(() => store.getters['organizerArticles/listLoading']);
const error = computed(() => store.getters['organizerArticles/listError']);
const articles = computed(() => store.getters['organizerArticles/articles']);
const categories = computed(() => store.getters['organizerArticles/categories']);
const pagination = computed(() => store.getters['organizerArticles/pagination']);
const totalPages = computed(() => Math.max(1, Number(pagination.value.totalPages) || 1));
let timer;

watch([search, status, categoryId, page], () => {
  window.clearTimeout(timer);
  timer = window.setTimeout(loadArticles, search.value ? 300 : 0);
});
onMounted(async () => {
  try { await store.dispatch('organizerArticles/loadCategories'); } catch { /* category failure is shown beside the selector */ }
  loadArticles();
});
onBeforeUnmount(() => window.clearTimeout(timer));

async function loadArticles() {
  try { await store.dispatch('organizerArticles/loadList', { page: page.value, perPage: 12, status: status.value, categoryId: categoryId.value, search: search.value.trim() }); }
  catch { /* list error state offers retry */ }
}
function statusLabel(value) {
  const key = `organizer.articles.status.${value}`;
  return t(key, value || '');
}
function dateLabel(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : d(date, 'short');
}
function dateCaption(article) {
  return article.status === 'published' && article.published_at ? t('organizer.articles.publishedOn') : t('organizer.articles.updated');
}
function dateValue(article) {
  return article.status === 'published' ? (article.published_at || article.updated_at || article.created_at) : (article.submitted_at || article.updated_at || article.created_at);
}
async function submitArticle(article) {
  try {
    await store.dispatch('organizerArticles/submit', article.id);
    emit('notice', t('organizer.articles.submitted'));
    await loadArticles();
  } catch (failure) { emit('notice', failure.message || t('organizer.articles.submitError')); }
}
async function deleteArticle(article) {
  if (pendingDelete.value) return;
  if (!window.confirm(t('organizer.articles.deleteConfirm', { title: article.title || t('organizer.articles.untitled') }))) return;
  pendingDelete.value = article.id;
  try {
    await store.dispatch('organizerArticles/remove', article.id);
    emit('notice', t('organizer.articles.deleted'));
    await loadArticles();
  } catch (failure) { emit('notice', failure.message || t('organizer.articles.deleteError')); }
  finally { pendingDelete.value = null; }
}
</script>

<template>
  <div class="org-shell org-articles-page">
    <header class="org-page-heading org-articles-heading">
      <div><span class="org-articles-kicker">{{ t('organizer.articles.kicker') }}</span><h1>{{ t('organizer.articles.title') }}</h1><p>{{ t('organizer.articles.subtitle') }}</p></div>
      <RouterLink class="org-button org-button--gold" :to="{ name: 'organizer-article-new' }"><svg class="org-icon" aria-hidden="true"><use href="#org-plus-circle" /></svg>{{ t('organizer.articles.create') }}</RouterLink>
    </header>

    <section class="org-articles-toolbar" :aria-label="t('organizer.articles.filters')">
      <label class="org-articles-search"><svg class="org-icon" aria-hidden="true"><use href="#i-search" /></svg><input v-model="search" type="search" :placeholder="t('organizer.articles.search')"></label>
      <label><span class="org-articles-sr-only">{{ t('organizer.common.status') }}</span><select v-model="status"><option value="all">{{ t('organizer.common.allStatuses') }}</option><option v-for="item in ['draft','pending_review','published','rejected']" :key="item" :value="item">{{ statusLabel(item) }}</option></select></label>
      <label><span class="org-articles-sr-only">{{ t('organizer.articles.category') }}</span><select v-model="categoryId"><option value="">{{ t('organizer.articles.allCategories') }}</option><option v-for="item in categories" :key="item.id" :value="String(item.id)">{{ item.name }}</option></select></label>
    </section>
    <p v-if="store.getters['organizerArticles/categoriesError']" class="org-articles-inline-error">{{ t('organizer.articles.categoriesError') }}</p>

    <section v-if="loading && !articles.length" class="org-articles-state" role="status">{{ t('organizer.articles.loading') }}</section>
    <section v-else-if="error && !articles.length" class="org-articles-state org-articles-state--error" role="alert"><p>{{ t('organizer.articles.loadError') }}</p><p>{{ error }}</p><button class="org-button org-button--outline" type="button" @click="loadArticles">{{ t('organizer.common.retry') }}</button></section>
    <section v-else-if="!articles.length" class="org-articles-empty"><span class="org-articles-empty__mark" aria-hidden="true">Aa</span><h2>{{ t('organizer.articles.emptyTitle') }}</h2><p>{{ t('organizer.articles.emptyBody') }}</p><RouterLink class="org-button org-button--gold" :to="{ name: 'organizer-article-new' }">{{ t('organizer.articles.createFirst') }}</RouterLink></section>
    <section v-else class="org-article-list" :aria-label="t('organizer.articles.title')" :aria-busy="loading">
      <article v-for="article in articles" :key="article.id" class="org-article-row">
        <div class="org-article-row__cover"><img v-if="article.cover" :src="article.cover" alt="" loading="lazy"><span v-else aria-hidden="true">Aa</span></div>
        <div class="org-article-row__copy"><div class="org-article-row__eyebrow"><span class="org-article-row__category">{{ article.category?.name || t('organizer.articles.uncategorized') }}</span><span class="org-article-status" :class="`is-${article.status}`"><i aria-hidden="true"></i>{{ statusLabel(article.status) }}</span></div><h2><RouterLink :to="{ name: 'organizer-article-edit', params: { id: article.id } }" :aria-disabled="article.status === 'pending_review'" @click="article.status === 'pending_review' && $event.preventDefault()">{{ article.title || t('organizer.articles.untitled') }}</RouterLink></h2><p>{{ article.excerpt || article.description?.replace(/<[^>]*>/g, ' ').slice(0, 170) || t('organizer.articles.noExcerpt') }}</p><div class="org-article-row__meta"><span class="org-article-row__date"><svg class="org-icon" aria-hidden="true"><use href="#org-calendar" /></svg>{{ dateCaption(article) }} {{ dateLabel(dateValue(article)) }}</span><span v-if="article.rejection_reason" class="org-article-row__rejection">{{ article.rejection_reason }}</span></div></div>
        <div class="org-article-row__actions"><span v-if="article.status === 'pending_review'" class="org-article-row__locked">{{ t('organizer.articles.underReview') }}</span><RouterLink v-else class="org-article-action org-article-action--edit" :to="{ name: 'organizer-article-edit', params: { id: article.id } }"><svg class="org-icon" aria-hidden="true"><use href="#org-edit" /></svg>{{ t('organizer.common.edit') }}</RouterLink><button v-if="article.status === 'draft' || article.status === 'rejected'" class="org-article-action org-article-action--submit" type="button" @click="submitArticle(article)">{{ t('organizer.articles.submit') }}</button><button class="org-article-action org-article-action--delete" type="button" :aria-label="`${t('organizer.articles.delete')} ${article.title || t('organizer.articles.untitled')}`" :disabled="pendingDelete === article.id" @click="deleteArticle(article)"><svg class="org-icon" aria-hidden="true"><use href="#org-trash" /></svg><span>{{ pendingDelete === article.id ? t('organizer.articles.deleting') : t('organizer.articles.delete') }}</span></button></div>
      </article>
      <footer v-if="totalPages > 1" class="org-articles-pagination"><span>{{ t('newsPage.showing', { from: (pagination.currentPage - 1) * pagination.perPage + 1, to: Math.min(pagination.currentPage * pagination.perPage, pagination.total), total: pagination.total }) }}</span><nav :aria-label="t('newsPage.pagination')"><button type="button" :disabled="page <= 1" @click="page -= 1">{{ t('common.actions.previous') }}</button><span>{{ page }} / {{ totalPages }}</span><button type="button" :disabled="page >= totalPages" @click="page += 1">{{ t('common.actions.next') }}</button></nav></footer>
    </section>
  </div>
</template>
