<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps({ article: { type: Object, required: true }, mode: { type: String, default: 'grid' } });
defineEmits(['select']);
const { t, d, te, locale } = useI18n();
const title = computed(() => props.article.translations?.[locale.value]?.title || props.article.title);
const excerpt = computed(() => props.article.translations?.[locale.value]?.excerpt || props.article.excerpt);
const category = computed(() => {
  const key = `newsPage.categories.${props.article.categoryKey}`;
  return te(key) ? t(key) : props.article.categoryName || props.article.categoryKey;
});
</script>

<template>
  <button class="nl-card" :class="`nl-card--${mode}`" type="button" @click="$emit('select', article)">
    <span class="nl-card__image">
      <img :src="article.image" :alt="title" :style="{ objectPosition: article.imagePosition }">
      <span v-if="article.featured" class="nl-card__featured"><svg class="nl-icon" aria-hidden="true"><use href="#h-trophy" /></svg>{{ t('newsPage.featured') }}</span>
      <span class="nl-card__category">{{ category }}</span>
    </span>
    <span class="nl-card__body">
      <time class="nl-card__date" :datetime="article.date">{{ d(new Date(`${article.date}T00:00:00`), 'short') }}</time>
      <bdi class="nl-card__title" dir="auto">{{ title }}</bdi>
      <span class="nl-card__excerpt"><bdi dir="auto">{{ excerpt }}</bdi></span>
      <span class="nl-card__read">{{ t('newsPage.readMore') }} <svg class="nl-icon nl-directional" aria-hidden="true"><use href="#i-arrow" /></svg></span>
    </span>
  </button>
</template>
