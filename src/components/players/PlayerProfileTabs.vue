<script setup>
import { useI18n } from 'vue-i18n';

defineProps({ active: { type: String, required: true } });
defineEmits(['select']);
const { t } = useI18n();
const tabs = ['overview', 'matches', 'tournaments', 'leagues'];
</script>

<template>
  <nav class="pd-tabs pd-shell" :aria-label="t('playerDetails.profileSections')">
    <button v-for="tab in tabs" :key="tab" type="button" :class="{ active: active === tab }" :aria-current="active === tab ? 'page' : undefined" @click="$emit('select', tab)">{{ t(`playerDetails.tabs.${tab}`) }}</button>
  </nav>
</template>
