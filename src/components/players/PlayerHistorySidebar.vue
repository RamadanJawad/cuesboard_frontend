<script setup>
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { historyQuickActions } from '../../utils/playerHistory.js';
import '../../assets/styles/player-history.css';

const props = defineProps({
  context: { type: String, default: 'owner', validator: (value) => ['owner', 'public'].includes(value) },
  playerId: { type: [String, Number], default: null },
  section: { type: String, default: 'tournaments', validator: (value) => ['tournaments', 'leagues', 'matches', 'registrations'].includes(value) },
});

const { t } = useI18n();
const quickActions = computed(() => historyQuickActions(props.context, props.playerId, props.section));
const discoverLeagues = computed(() => props.section === 'leagues');
</script>

<template>
  <aside class="ph-sidebar">
    <section class="ph-panel ph-quick-actions">
      <header class="ph-panel__heading"><h2><svg class="ph-panel__heading-icon"><use href="#org-ranking" /></svg>{{ t('playerHistory.quickActions') }}</h2></header>
      <nav :aria-label="t('playerHistory.quickActions')">
        <RouterLink v-for="action in quickActions" :key="action.label" class="ph-quick-action" :class="{ 'is-active': action.active }" :aria-current="action.active ? 'page' : undefined" :to="action.to">
          <span class="ph-quick-action__icon"><svg class="ph-icon"><use :href="action.icon" /></svg></span>
          <span class="ph-quick-action__copy"><strong>{{ t(`playerHistory.actions.${action.label}`) }}</strong><small>{{ t(`playerHistory.actions.${action.detail}`) }}</small></span>
          <svg class="ph-icon ph-quick-action__arrow"><use href="#i-arrow" /></svg>
        </RouterLink>
      </nav>
    </section>
    <RouterLink class="ph-discover-card" :to="{ name: discoverLeagues ? 'leagues' : 'tournaments' }">
      <img src="/images/player-cover-default.png" alt="" loading="lazy">
      <span class="ph-discover-card__content"><small>{{ t('playerHistory.discover') }}</small><strong>{{ t(discoverLeagues ? 'playerHistory.discoverLeagues' : 'playerHistory.discoverTournaments') }}</strong><span>{{ t(discoverLeagues ? 'playerHistory.discoverLeaguesHelp' : 'playerHistory.discoverTournamentsHelp') }}</span><b>{{ t(discoverLeagues ? 'playerHistory.actions.browseLeagues' : 'playerHistory.actions.browseTournaments') }}<svg class="ph-icon"><use href="#i-arrow" /></svg></b></span>
    </RouterLink>
  </aside>
</template>
