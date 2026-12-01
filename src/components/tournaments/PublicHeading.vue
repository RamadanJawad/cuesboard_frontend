<script setup>
import PublicIcon from './PublicIcon.vue';
defineProps({ icon: String, title: String, subtitle: String });
</script>
<template><header class="tp-heading"><span class="tp-icon-disc"><PublicIcon :name="icon" /></span><div><h2>{{ title }}</h2><p v-if="subtitle">{{ subtitle }}</p></div><slot /></header></template>
