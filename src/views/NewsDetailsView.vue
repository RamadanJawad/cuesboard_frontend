<script setup>
import { computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import CueArenaFooter from '../components/layout/CueArenaFooter.vue';
import CueArenaMobileNav from '../components/layout/CueArenaMobileNav.vue';
import '../assets/styles/news-details.css';

const route = useRoute();
const router = useRouter();
const store = useStore();
const { t, d, te, locale } = useI18n();
const article = computed(() => store.getters['news/currentArticle']);
const loading = computed(() => store.getters['news/detailLoading']);
const error = computed(() => store.getters['news/detailError']);
const title = computed(() => article.value?.translations?.[locale.value]?.title || article.value?.title || '');
const organizerLogo = computed(() => article.value?.organizer?.logo || article.value?.author?.avatar || '');
const organizerName = computed(() => article.value?.organizer?.name || article.value?.author?.name || article.value?.author || '');
const category = computed(() => {
  if (!article.value) return '';
  const key = `newsPage.categories.${article.value.categoryKey}`;
  return te(key) ? t(key) : article.value.categoryName || article.value.categoryKey;
});
const publishedDate = computed(() => (article.value?.publishedAt || article.value?.date || '').slice(0, 10));
const redirectType = computed(() => String(article.value?.redirect?.type || '').toLowerCase());
const redirectTargetId = computed(() => article.value?.redirect?.target_id ?? article.value?.redirect?.targetId ?? '');
const redirectTo = computed(() => {
  if (!redirectTargetId.value) return null;
  if (redirectType.value === 'league') return { name: 'league-details', params: { leagueId: redirectTargetId.value } };
  if (redirectType.value === 'tournament') return { name: 'tournament-detail', params: { id: redirectTargetId.value } };
  if (redirectType.value === 'player') return { name: 'player-details', params: { id: redirectTargetId.value } };
  return null;
});
const redirectLabel = computed(() => redirectTo.value ? t(`newsDetails.redirectTypes.${redirectType.value}`) : '');

watch(() => route.params.slug, (slug) => {
  if (typeof slug === 'string') store.dispatch('news/fetchBySlug', slug);
}, { immediate: true });

function retry() {
  if (typeof route.params.slug === 'string') store.dispatch('news/fetchBySlug', route.params.slug);
}
</script>

<template>
  <div class="nd-page app-page">
    <CueArenaHeader prefix="ca" active-page="news" container-class="app-container" />
    <main class="nd-main">
      <div class="nd-shell">
        <RouterLink class="nd-back" :to="{ name: 'news' }">
          <svg class="nd-icon" aria-hidden="true"><use href="#i-arrow" /></svg>
          <span>{{ t('newsDetails.back') }}</span>
        </RouterLink>

        <p v-if="loading" class="nd-state" role="status">{{ t('newsDetails.loading') }}</p>
        <section v-else-if="error" class="nd-state nd-state--error" role="alert">
          <p>{{ t('newsDetails.error') }}</p>
          <button type="button" @click="retry">{{ t('newsDetails.retry') }}</button>
        </section>
        <section v-else-if="!article" class="nd-state" role="status">{{ t('newsDetails.notFound') }}</section>
        <article v-else class="nd-article">
          <img v-if="article.image" class="nd-cover" :src="article.image" :alt="t('newsDetails.articleImage')" :style="{ objectPosition: article.imagePosition || 'center' }">
          <div class="nd-copy">
            <span class="nd-category">{{ category }}</span>
            <section v-if="redirectTo" class="nd-related" :aria-label="t('newsDetails.relatedLabel')">
              <span class="nd-related__icon" aria-hidden="true"><svg class="nd-icon"><use href="#h-trophy" /></svg></span>
              <div class="nd-related__copy"><span class="nd-related__eyebrow">{{ t('newsDetails.relatedLabel') }}</span><h2>{{ t('newsDetails.relatedTitle', { type: redirectLabel }) }}</h2><p>{{ t('newsDetails.relatedDescription', { type: redirectLabel.toLowerCase() }) }}</p></div>
              <RouterLink class="nd-related__link" :to="redirectTo"><span>{{ t('newsDetails.viewRelated', { type: redirectLabel }) }}</span><svg class="nd-icon nd-related__arrow" aria-hidden="true"><use href="#i-arrow" /></svg></RouterLink>
            </section>
            <h1><bdi dir="auto">{{ title }}</bdi></h1>
            <div class="nd-meta">
              <span class="nd-author-avatar" :class="{ 'nd-author-avatar--image': organizerLogo, 'nd-author-avatar--logo': article.organizer?.logo }">
                <img v-if="organizerLogo" :src="organizerLogo" :alt="t('newsDetails.authorAvatar', { author: organizerName })">
                <span v-else class="nd-brand-mark" aria-hidden="true"><i></i><b></b><em></em></span>
              </span>
              <span class="nd-author-name"><bdi dir="auto">{{ organizerName }}</bdi></span>
              <span class="nd-meta-dot" aria-hidden="true">•</span>
              <time :datetime="publishedDate">{{ d(new Date(`${publishedDate}T00:00:00`), 'short') }}</time>
            </div>
            <div class="nd-divider" aria-hidden="true"></div>
            <div v-if="article.bodyHtml" class="nd-body" v-html="article.bodyHtml"></div>
            <div v-else class="nd-body">
              <p v-for="(block, index) in article.content || []" :key="`${block.type}-${index}`"><bdi dir="auto">{{ block.text }}</bdi></p>
            </div>
          </div>
        </article>
      </div>
    </main>
    <CueArenaFooter />
    <CueArenaMobileNav />
  </div>
</template>
