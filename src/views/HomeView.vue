<script setup>
import { computed, onMounted, ref } from 'vue';
import { useStore } from 'vuex';
import AppToast from '../components/common/AppToast.vue';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import HomeHero from '../components/home/HomeHero.vue';
import LiveNowSection from '../components/home/LiveNowSection.vue';
import FeaturedTournamentsSection from '../components/home/FeaturedTournamentsSection.vue';
import PopularPlayersSection from '../components/home/PopularPlayersSection.vue';
import LatestNewsSection from '../components/home/LatestNewsSection.vue';
import UpcomingTournamentsSection from '../components/home/UpcomingTournamentsSection.vue';
import CueArenaFooter from '../components/layout/CueArenaFooter.vue';
import CueArenaMobileNav from '../components/layout/CueArenaMobileNav.vue';
import { useTimedNotice } from '../composables/useTimedNotice';
import { useLiveScoreSubscription } from '../composables/useLiveScoreSubscription.js';
import '../assets/styles/home.css';

const store = useStore();
const search = ref('');
const { message: toast, showNotice } = useTimedNotice(2400);

onMounted(() => {
  store.dispatch('home/fetch');
});

// Vuex getters → props for child sections
const liveMatches         = computed(() => store.getters['home/liveMatches']);
const scoreCompetitionIds = computed(() => liveMatches.value.map((match) => match.competitionId).filter((id) => id != null));
const featuredTournaments = computed(() => store.getters['home/featuredTournaments']);
const popularPlayers      = computed(() => store.getters['home/popularPlayers']);
const latestNews          = computed(() => store.getters['home/latestNews']);
const upcomingTournaments = computed(() => store.getters['home/upcomingTournaments']);
const stats               = computed(() => store.getters['home/stats']);
const loading             = computed(() => store.getters['home/loading']);
const loaded              = computed(() => store.getters['home/loaded']);
const error               = computed(() => store.getters['home/error']);
const sectionStatus       = computed(() => store.getters['home/sectionStatus']);
const popularPlayersStatus = computed(() => sectionStatus.value.popular_players || {});
const popularPlayersAvailable = computed(() => popularPlayersStatus.value.available !== false);

useLiveScoreSubscription(scoreCompetitionIds, {
  onScore: (event) => store.commit('home/PATCH_LIVE_MATCH_SCORE', event),
  onReconnect: () => store.dispatch('home/refreshLiveScores'),
});

function retryHomeRequest() {
  store.dispatch('home/fetch');
}
</script>

<template>
  <div class="ch-page">
    <CueArenaHeader
      v-model="search"
      prefix="ca"
      active-page="home"
      container-class="app-container"
    />

    <main id="top">
      <!-- 1. Hero -->
      <HomeHero :stats="stats" />

      <div class="app-container ch-shell">
        <div v-if="loading && !loaded" class="ch-home-state" role="status" aria-live="polite">
          <span class="ch-home-state__spinner" aria-hidden="true"></span>
          <span>{{ $t('home.states.loading') }}</span>
        </div>
        <div v-else-if="error && !loaded" class="ch-home-state ch-home-state--error" role="alert">
          <div>
            <strong>{{ $t('home.states.errorTitle') }}</strong>
            <p>{{ $t('home.states.error') }}</p>
          </div>
          <button type="button" class="ch-home-state__retry" @click="retryHomeRequest">
            {{ $t('home.states.retry') }}
          </button>
        </div>

        <!-- 2. Live Now -->
        <LiveNowSection v-if="loaded" :matches="liveMatches" />

        <!-- 3. Featured Tournaments -->
        <FeaturedTournamentsSection v-if="loaded" :tournaments="featuredTournaments" />

        <!-- 4. Popular Players -->
        <PopularPlayersSection
          v-if="loaded"
          :players="popularPlayers"
          :available="popularPlayersAvailable"
          :selection-basis="popularPlayersStatus.selection_basis || ''"
          :is-popularity-metric="popularPlayersStatus.is_popularity_metric !== false"
        />

        <!-- 5. Latest News + Upcoming Tournaments (two-column row) -->
        <div
          v-if="loaded"
          :class="['ch-bottom-row', { 'ch-bottom-row--both-empty': !latestNews.length && !upcomingTournaments.length }]"
        >
          <LatestNewsSection :news="latestNews" :single="latestNews.length === 1" />
          <UpcomingTournamentsSection :tournaments="upcomingTournaments" />
        </div>
      </div>
    </main>

    <CueArenaFooter @notice="showNotice" />
    <CueArenaMobileNav />
    <AppToast :message="toast" show-icon />
  </div>
</template>
