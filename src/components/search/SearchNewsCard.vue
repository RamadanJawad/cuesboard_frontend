<script setup>
defineProps({ article: { type: Object, required: true } });
defineEmits(['select']);
</script>

<template>
  <button class="sr-news-card" type="button" @click="$emit('select', article)">
    <img :src="article.image" :alt="article.title" :style="{ objectPosition: article.imagePosition }">
    <span>
      <strong>{{ article.title }}</strong>
      <small>{{ article.excerpt }}</small>
      <em>{{ article.date }} <i></i> {{ article.readTime }}</em>
    </span>
  </button>
</template>
