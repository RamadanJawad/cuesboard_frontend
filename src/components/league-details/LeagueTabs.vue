<script setup>
defineProps({ active: { type: String, required: true } });
defineEmits(['select']);
const tabs = ['overview', 'standings', 'matches', 'players'];
</script>
<template><nav class="ld-tabs app-container" :aria-label="$t('common.navigation.leagues')"><button v-for="tab in tabs" :key="tab" :class="{active:active===tab}" type="button" @click="$emit('select',tab)">{{ $t(`leagueDetails.tabs.${tab}`) }}</button></nav></template>
