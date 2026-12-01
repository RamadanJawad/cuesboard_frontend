<script setup>
import { computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useStore } from 'vuex';
import { useI18n } from 'vue-i18n';
import AppToast from '../../components/common/AppToast.vue';
import CueArenaHeader from '../../components/layout/CueArenaHeader.vue';
import CueArenaFooter from '../../components/layout/CueArenaFooter.vue';
import CueArenaMobileNav from '../../components/layout/CueArenaMobileNav.vue';
import OrganizerNav from '../../components/organizer/OrganizerNav.vue';
import { useTimedNotice } from '../../composables/useTimedNotice';
import '../../assets/styles/organizer.css';

const route = useRoute();
const router = useRouter();
const store = useStore();
const { t } = useI18n();
const data = computed(() => store.getters['organizer/data']);
const loading = computed(() => store.getters['organizer/loading']);
const error = computed(() => store.getters['organizer/error']);
const profile = computed(() => store.getters['organizer/profile']);
const profileLoading = computed(() => store.getters['organizer/profileLoading']);
const profileError = computed(() => store.getters['organizer/profileError']);
const profileLoaded = computed(() => store.getters['organizer/profileLoaded']);
const profileNotFound = computed(() => store.getters['organizer/profileNotFound']);
const navOrganizer = computed(() => {
  if (profileLoaded.value) {
    return profile.value
      ? { ...(data.value?.organizer || {}), name: profile.value.name, logo: profile.value.logo, established: profile.value.established_at }
      : null;
  }
  return data.value?.organizer || null;
});
const { message: toast, showNotice } = useTimedNotice(2400);
const isLeagueManagementRoute = (name) => name === 'organizer-league' || name?.startsWith('organizer-league-');
const isTournamentDetailRoute = (name) => name === 'organizer-tournament' || name?.startsWith('organizer-tournament-');
const activeNav = computed(() => {
  const path = route.path.replace(/\/$/, '') || '/';
  if (path === '/organizer/edit') return 'editProfile';
  if (path.startsWith('/organizer/tournaments')) return 'tournaments';
  if (path.startsWith('/organizer/leagues')) return 'leagues';
  if (path.startsWith('/organizer/articles')) return 'articles';
  if (path === '/organizer/join-requests') return 'requests';
  if (path === '/organizer/matches') return 'matches';
  if (path === '/organizer/venues') return 'venues';
  if (path === '/organizer/terms-and-agreements' || path === '/organizer/organization') return 'agreements';
  return 'overview';
});

watch(() => route.name, async (name) => {
  try {
    await store.dispatch('organizer/loadProfile');
    if (route.name === 'organizer-overview' && profileNotFound.value) {
      await router.replace({ name: 'organizer-edit' });
      return;
    }
    if (name === 'organizer-venues') await store.dispatch('organizer/loadVenues');
    else if (!['organizer-edit', 'organizer-tournaments', 'organizer-leagues', 'organizer-articles', 'organizer-article-new', 'organizer-article-edit', 'organizer-join-requests', 'organizer-tournament-players'].includes(name) && !isLeagueManagementRoute(name) && !isTournamentDetailRoute(name)) await store.dispatch('organizer/load');
  } catch {
    // The visible load state below provides retry without replacing an unavailable profile with mock values.
  }
}, { immediate: true });

async function retryProfile() {
  try {
    await store.dispatch('organizer/loadProfile', { force: true });
    if (route.name === 'organizer-overview' && profileNotFound.value) {
      await router.replace({ name: 'organizer-edit' });
      return;
    }
    if (route.name === 'organizer-venues') {
      await store.dispatch('organizer/loadVenues');
    } else if (!['organizer-edit', 'organizer-tournaments', 'organizer-leagues', 'organizer-articles', 'organizer-article-new', 'organizer-article-edit', 'organizer-join-requests', 'organizer-tournament-players'].includes(route.name) && !isLeagueManagementRoute(route.name) && !isTournamentDetailRoute(route.name)) {
      await store.dispatch('organizer/load', { force: true });
    }
  } catch {
    // Error state remains visible.
  }
}
</script>

<template>
  <div class="org-app app-page">
    <CueArenaHeader prefix="ca" active-page="" container-class="app-container" />
    <OrganizerNav v-if="profileLoaded && profile" :active-nav="activeNav" :organizer="navOrganizer" />
    <main class="org-main">
      <div v-if="profileLoading && !profileLoaded" class="org-load-state" role="status">{{ t('organizerProfileLoadState') }}</div>
      <section v-else-if="profileError && !profileLoaded" class="org-load-state" role="alert"><p>{{ t('organizer.common.error') }}</p><p class="org-load-state__detail">{{ profileError }}</p><button class="org-button org-button--quiet" type="button" @click="retryProfile">{{ t('organizer.common.retry') }}</button></section>
      <template v-else-if="['organizer-edit', 'organizer-venues', 'organizer-tournaments', 'organizer-leagues', 'organizer-articles', 'organizer-article-new', 'organizer-article-edit', 'organizer-join-requests', 'organizer-tournament-players'].includes(route.name) || isLeagueManagementRoute(route.name) || isTournamentDetailRoute(route.name)"><RouterView v-slot="{ Component }"><component :is="Component" @notice="showNotice" /></RouterView></template>
      <div v-else-if="loading && !data" class="org-load-state" role="status">{{ t('organizer.common.loading') }}</div>
      <section v-else-if="error && !data" class="org-load-state" role="alert"><p>{{ t('organizer.common.error') }}</p><p class="org-load-state__detail">{{ error }}</p><button class="org-button org-button--quiet" type="button" @click="store.dispatch('organizer/load', { force: true })">{{ t('organizer.common.retry') }}</button></section>
      <section v-else-if="!data" class="org-load-state" role="alert"><p>{{ t('organizer.common.error') }}</p><button class="org-button org-button--quiet" type="button" @click="store.dispatch('organizer/load', { force: true })">{{ t('organizer.common.retry') }}</button></section>
      <RouterView v-else v-slot="{ Component }"><component :is="Component" @notice="showNotice" /></RouterView>
    </main>
    <CueArenaFooter @notice="showNotice" />
    <CueArenaMobileNav />
    <AppToast :message="toast" show-icon />
  </div>
</template>
