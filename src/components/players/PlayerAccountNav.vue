<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import '../../assets/styles/player-account-nav.css';

const props = defineProps({
  player: { type: Object, required: true },
  active: { type: String, default: 'overview' },
});

const { t } = useI18n();
const tabs = computed(() => [
  { id: 'overview', hash: '#overview' },
  { id: 'registrations', route: 'player-registrations' },
  { id: 'invitations', route: 'player-invitations' },
  { id: 'tournaments', hash: '#competitions' },
  { id: 'leagues', hash: '#competitions' },
  { id: 'matches', hash: '#recent-matches' },
]);
</script>

<template>
  <nav class="pdb-account-nav" :aria-label="t('playerDashboard.accountNavigation')">
    <div class="pdb-account-nav__inner app-container">
      <RouterLink class="pdb-account-nav__identity" :to="{ name: 'player-dashboard' }">
        <img :src="player.image || '/images/player-placeholder.svg'" :alt="player.name" :style="{ objectPosition: player.imagePosition || 'center' }">
        <strong>{{ player.name }}</strong>
      </RouterLink>
      <span class="pdb-account-nav__divider" aria-hidden="true"></span>
      <div class="pdb-account-nav__tabs">
        <RouterLink
          v-for="tab in tabs"
          :key="tab.id"
          :to="tab.route ? { name: tab.route } : { name: 'player-dashboard', query: tab.id === 'overview' ? {} : { tab: tab.id }, hash: tab.hash }"
          :class="{ 'is-active': active === tab.id }"
          :aria-current="active === tab.id ? 'page' : undefined"
        >{{ t(`playerDashboard.tabs.${tab.id}`) }}</RouterLink>
      </div>
    </div>
  </nav>
</template>
