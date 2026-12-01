<script setup>
import { useI18n } from 'vue-i18n';
import EmptyState from '../common/EmptyState.vue';

const props = defineProps({
  news: {
    type: Array,
    default: () => [],
  },
  single: {
    type: Boolean,
    default: false,
  },
});

const { locale } = useI18n();

function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
    .formatToParts(date)
    .filter((part) => ['day', 'month', 'year'].includes(part.type))
    .map((part) => part.value)
    .join(' ');
}
</script>

<template>
  <section :class="['ch-news', { 'ch-news--single': props.single }]" aria-labelledby="news-heading">
    <div class="ch-section-header">
      <div class="ch-section-header__left">
        <svg class="ch-icon ch-icon--gold" aria-hidden="true"><use href="#h-news" /></svg>
        <h2 id="news-heading" class="ch-section-title">{{ $t('home.sections.latestNews') }}</h2>
        <span class="ch-section-sub">{{ $t('home.sections.newsSubtitle') }}</span>
      </div>
      <router-link to="/news" class="ch-text-link">
        {{ $t('home.sections.viewAllNews') }}
        <svg class="ch-icon" aria-hidden="true"><use href="#i-arrow" /></svg>
      </router-link>
    </div>

    <div v-if="props.news.length" :class="['ch-news__grid', { 'ch-news__grid--single': props.single }]">
      <article v-for="item in props.news" :key="item.id" class="ch-ncard">
        <component
          :is="item.publicRoute ? 'router-link' : 'div'"
          class="ch-ncard__btn"
          :class="{ 'ch-ncard__btn--no-image': !item.image }"
          v-bind="item.publicRoute ? { to: item.publicRoute } : {}"
          :aria-label="item.publicRoute ? item.title : undefined"
        >
          <div v-if="item.image" class="ch-ncard__thumb">
            <img :src="item.image" :alt="item.title" loading="lazy" />
          </div>
          <div class="ch-ncard__body">
            <h3 class="ch-ncard__title"><bdi dir="auto">{{ item.title }}</bdi></h3>
            <p v-if="item.excerpt" class="ch-ncard__excerpt"><bdi dir="auto">{{ item.excerpt }}</bdi></p>
            <p v-if="formatDate(item.date)" class="ch-ncard__meta"><time :datetime="item.date"><bdi dir="auto">{{ formatDate(item.date) }}</bdi></time></p>
          </div>
        </component>
      </article>
    </div>
    <EmptyState v-else class="ch-home-empty-state" density="section" icon="org-info" :title="$t('home.empty.latestNews')" />
  </section>
</template>
