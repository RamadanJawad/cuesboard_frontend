<script setup>
import { useRouter } from 'vue-router';
import LiveMatchCard from './LiveMatchCard.vue';
import EmptyState from '../common/EmptyState.vue';
import { homeLiveMatchRoute } from '../../utils/liveRoutes.js';

const props = defineProps({
  matches: {
    type: Array,
    default: () => [],
  },
});

const emit = defineEmits(['notice']);
const router = useRouter();

function viewMatch(match) {
  const target = homeLiveMatchRoute(match);
  if (target) router.push(target);
}
</script>

<template>
  <section class="ch-live" aria-labelledby="live-heading">
    <div class="ch-section-header">
      <div class="ch-section-header__left">
        <span class="ch-live-dot" aria-hidden="true"></span>
        <h2 id="live-heading" class="ch-section-title">{{ $t('home.sections.liveNow') }}</h2>
        <span class="ch-section-sub">{{ $t('home.sections.liveSubtitle') }}</span>
      </div>
      <router-link to="/live" class="ch-text-link">
        {{ $t('home.sections.viewAllLive') }}
        <svg class="ch-icon" aria-hidden="true"><use href="#i-arrow" /></svg>
      </router-link>
    </div>

    <div v-if="props.matches.length" class="ch-live__grid">
      <button
        v-for="match in props.matches"
        :key="match.id"
        type="button"
        class="ch-lmc-wrap"
        :aria-label="`${$t('common.actions.view')} ${match.competitionName}`"
        @click="viewMatch(match)"
      >
        <LiveMatchCard :match="match" />
      </button>
    </div>
    <EmptyState v-else class="ch-home-empty-state" density="section" icon="org-info" :title="$t('home.empty.liveMatches')" />
  </section>
</template>
