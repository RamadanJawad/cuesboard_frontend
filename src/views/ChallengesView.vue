<script setup>
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useStore } from 'vuex';
import CueArenaHeader from '../components/layout/CueArenaHeader.vue';
import CueArenaFooter from '../components/layout/CueArenaFooter.vue';
import CueArenaMobileNav from '../components/layout/CueArenaMobileNav.vue';
import AppToast from '../components/common/AppToast.vue';
import EmptyState from '../components/common/EmptyState.vue';
import ChallengeCard from '../components/challenges/ChallengeCard.vue';
import CreateChallengeModal from '../components/challenges/CreateChallengeModal.vue';
import { useChallengeScoreSubscription } from '../composables/useLiveScoreSubscription.js';
import { authService } from '../services/modules/auth.service.js';
import { useTimedNotice } from '../composables/useTimedNotice.js';
import { challengeManageLocation } from '../utils/challengeAccess.js';
import '../assets/styles/challenges.css';

const store = useStore();
const router = useRouter();
const route = useRoute();
const { t, locale } = useI18n();
const { message: toast, showNotice } = useTimedNotice(2600);
const discipline = ref('');
const myChallenges = ref(false);
const page = ref(1);
const headerSearch = ref('');
const perPage = 12;
const showCreateModal = ref(false);
const playerProfileId = ref('');
const profileError = ref('');

const items = computed(() => store.getters['challenges/items']);
const pagination = computed(() => store.getters['challenges/pagination']);
const loading = computed(() => store.getters['challenges/listLoading']);
const loadError = computed(() => store.getters['challenges/listError']);
const authStatus = computed(() => store.getters['auth/status']);
const catalog = computed(() => store.getters['competitionDisciplines/items']);
const pageCount = computed(() => Math.max(1, Number(pagination.value.totalPages) || 1));
const liveChallengeIds = computed(() => items.value
  .map((challenge) => String(challenge.id)));
async function fetchChallenges() {
  await store.dispatch('challenges/fetchList', {
    discipline: myChallenges.value ? '' : discipline.value,
    mine: myChallenges.value,
    page: page.value,
    perPage,
  }).catch(() => {});
}

useChallengeScoreSubscription(liveChallengeIds, {
  onScore: (event) => store.dispatch('challenges/applyLiveScore', { id: event.challengeId, event }).catch(() => {}),
  onDeleted: async (event) => {
    await store.dispatch('challenges/markUnavailable', event.challengeId);
    await fetchChallenges();
  },
  onReconnect: () => fetchChallenges(),
});

watch([discipline, myChallenges, page], fetchChallenges);
watch(() => route.query.filter, (filter) => {
  if (filter === 'mine' && authStatus.value === 'authenticated') myChallenges.value = true;
}, { immediate: true });
watch(authStatus, (status) => {
  if (status === 'authenticated' && route.query.filter === 'mine') myChallenges.value = true;
});
watch(() => route.query.challengeDeleted, async (deleted) => {
  if (deleted !== '1') return;
  showNotice(t('challenges.deleteSuccess'));
  const query = { ...route.query };
  delete query.challengeDeleted;
  await router.replace({ path: route.path, query }).catch(() => {});
}, { immediate: true });

onMounted(async () => {
  store.dispatch('competitionDisciplines/fetch').catch(() => {});
  if (!store.getters['auth/isAuthenticated']) await store.dispatch('auth/initialize').catch(() => false);
  if (route.query.filter === 'mine' && store.getters['auth/isAuthenticated']) myChallenges.value = true;
  fetchChallenges();
});

async function openMyChallenges() {
  if (!store.getters['auth/isAuthenticated']) {
    await router.push({ name: 'login', query: { redirect: '/challenges?filter=mine' } });
    return;
  }
  myChallenges.value = !myChallenges.value;
  if (myChallenges.value) discipline.value = '';
  page.value = 1;
}

function extractPlayerProfile(response) {
  const data = response?.data || {};
  return data.player || data.user?.player || store.getters['auth/currentUser']?.player || null;
}

async function beginCreate() {
  profileError.value = '';
  if (!store.getters['auth/isAuthenticated']) {
    await store.dispatch('auth/initialize').catch(() => false);
  }
  if (!store.getters['auth/isAuthenticated']) {
    await router.push({ name: 'login', query: { redirect: '/challenges' } });
    return;
  }
  try {
    const profile = extractPlayerProfile(await authService.getProfile());
    if (!profile || profile.id == null) {
      await router.push({ path: '/profile/edit', query: { returnTo: '/challenges' } });
      return;
    }
    playerProfileId.value = String(profile.id);
    showCreateModal.value = true;
  } catch (error) {
    profileError.value = error?.message || t('challenges.playerProfileRequired');
  }
}

function onCreated(challenge) {
  showCreateModal.value = false;
  const destination = challengeManageLocation(challenge);
  if (!destination) {
    fetchChallenges();
    return;
  }
  router.push(destination);
}

function goToPage(nextPage) {
  if (nextPage < 1 || nextPage > pageCount.value) return;
  page.value = nextPage;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

</script>

<template>
  <div class="challenges-page" :dir="locale.startsWith('ar') ? 'rtl' : 'ltr'">
    <CueArenaHeader v-model="headerSearch" prefix="ca" active-page="challenges" container-class="app-container" />
    <main>
      <section class="challenge-hero">
        <div class="challenge-shell challenge-hero__inner">
          <div class="challenge-hero__copy"><p class="challenge-hero__eyebrow">{{ t('common.navigation.challenges') }}</p><h1>{{ t('challenges.title') }}</h1><p>{{ t('challenges.subtitle') }}</p></div>
          <button class="challenge-button challenge-button--primary challenge-create-button" type="button" @click="beginCreate">
            <span class="challenge-create-button__icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg></span>
            <span>{{ t('challenges.create') }}</span>
          </button>
        </div>
      </section>

      <section class="challenge-shell challenge-browser" aria-labelledby="challenge-results-title">
        <div class="challenge-toolbar">
          <div class="challenge-toolbar__heading"><h2 id="challenge-results-title">{{ t('challenges.title') }}</h2><span v-if="!loading && !loadError">{{ t('common.resultsCount', { count: pagination.total }) }}</span></div>
          <div class="challenge-filter-row">
            <select v-model="discipline" :disabled="myChallenges" :aria-label="t('challenges.discipline')" @change="page = 1"><option value="">{{ t('challenges.allDisciplines') }}</option><option v-for="item in catalog.filter((row) => [1,2,3,4,5,6,8,9,10,11,12].includes(Number(row.id)))" :key="item.id" :value="item.name">{{ item.name }}</option></select>
            <button type="button" class="challenge-my-filter" :class="{ active: myChallenges }" :aria-pressed="myChallenges" @click="openMyChallenges">{{ t('challenges.myChallenges') }}</button>
          </div>
        </div>

        <section class="challenge-results-panel" aria-live="polite">
          <div v-if="loading" class="challenge-card-grid" role="status" :aria-label="t('challenges.loading')">
            <article v-for="skeleton in 6" :key="skeleton" class="challenge-skeleton"><i></i><i></i><i></i></article>
          </div>
          <div v-else-if="loadError" class="challenge-state challenge-state--error" role="alert"><strong>{{ t('challenges.loadError') }}</strong><p>{{ loadError }}</p><button type="button" class="challenge-button challenge-button--quiet" @click="fetchChallenges">{{ t('challenges.retry') }}</button></div>
          <EmptyState v-else-if="!items.length" density="section" icon="org-trophy" :title="myChallenges ? t('challenges.emptyMyTitle') : t('challenges.emptyTitle')" :description="myChallenges ? t('challenges.emptyMyDescription') : t('challenges.emptyDescription')" />
          <div v-else class="challenge-card-grid"><ChallengeCard v-for="challenge in items" :key="challenge.id" :challenge="challenge" /></div>
          <nav v-if="!loading && !loadError && pagination.total > 0" class="challenge-pagination" :aria-label="t('challenges.filters')">
            <button type="button" class="challenge-button challenge-button--quiet" :disabled="page <= 1" :aria-label="t('challenges.previous')" @click="goToPage(page - 1)">{{ t('common.actions.previous') }}</button>
            <span>{{ t('challenges.page', { current: page, total: pageCount }) }}</span>
            <button type="button" class="challenge-button challenge-button--quiet" :disabled="page >= pageCount" :aria-label="t('challenges.next')" @click="goToPage(page + 1)">{{ t('common.actions.next') }}</button>
          </nav>
        </section>
        <p v-if="profileError" class="challenge-inline-error" role="alert">{{ profileError }}</p>
      </section>
    </main>
    <CueArenaFooter />
    <CueArenaMobileNav />
    <AppToast :message="toast" show-icon />
    <CreateChallengeModal v-model="showCreateModal" :player-profile-id="playerProfileId" @close="showCreateModal = false" @created="onCreated" />
  </div>
</template>

<style scoped>
.challenge-shell { width: var(--app-container-width); margin-inline: auto; }
.challenge-hero { position: relative; overflow: hidden; border-block: 1px solid var(--border-subtle); background: linear-gradient(100deg, color-mix(in srgb, var(--surface-2) 88%, var(--bg-base)) 0%, var(--surface-1) 72%); }
.challenge-hero::after { position: absolute; inset-block: 0; inset-inline-end: 9%; width: 1px; background: color-mix(in srgb, var(--color-accent) 24%, transparent); content: ''; transform: skewX(-20deg); }
.challenge-hero__inner { display: flex; min-height: 222px; align-items: center; justify-content: space-between; gap: 30px; padding-block: 34px; }
.challenge-hero__copy { max-width: 690px; }
.challenge-hero__eyebrow { margin: 0 0 9px; color: var(--color-accent); font-size: 10px; font-weight: 850; letter-spacing: .16em; text-transform: uppercase; }
.challenge-hero h1 { margin: 0; color: var(--text-primary); font-size: clamp(36px, 5vw, 58px); font-weight: 830; letter-spacing: -.07em; line-height: .98; }
.challenge-hero__copy > p:last-child { max-width: 480px; margin: 13px 0 0; color: var(--text-secondary); font-size: 14px; }
.challenge-button { display: inline-flex; min-height: 42px; align-items: center; justify-content: center; gap: 8px; border: 1px solid var(--border-subtle); border-radius: 9px; padding: 0 15px; font: inherit; font-size: 12px; font-weight: 750; text-decoration: none; cursor: pointer; transition: transform 120ms ease, background 120ms ease, opacity 120ms ease; }
.challenge-button:hover:not(:disabled) { transform: translateY(-1px); }
.challenge-button:focus-visible { outline: 2px solid var(--focus-ring); outline-offset: 2px; }
.challenge-button:disabled { opacity: .5; cursor: not-allowed; }
.challenge-button svg { width: 17px; height: 17px; fill: none; stroke: currentColor; stroke-width: 2; }
.challenge-button--primary { border-color: var(--color-accent); color: #fff; background: var(--color-accent); }
.challenge-button--quiet { color: var(--text-secondary); background: var(--surface-1); }
.challenge-create-button { min-height: 48px; gap: 10px; border-radius: 11px; padding-inline: 17px; font-size: 13px; font-weight: 800; letter-spacing: -.015em; box-shadow: 0 7px 18px color-mix(in srgb, var(--color-accent) 22%, transparent); }
.challenge-create-button:hover:not(:disabled) { box-shadow: 0 10px 24px color-mix(in srgb, var(--color-accent) 28%, transparent); }
.challenge-create-button__icon { display: grid; width: 27px; height: 27px; flex: 0 0 27px; place-items: center; border: 1px solid color-mix(in srgb, var(--on-accent) 35%, transparent); border-radius: 8px; background: color-mix(in srgb, var(--on-accent) 11%, transparent); }
.challenge-create-button__icon svg { width: 15px; height: 15px; stroke-width: 2.4; }
.challenge-browser { padding-block: 29px 44px; }
.challenge-toolbar { display: grid; gap: 15px; margin-bottom: 16px; }
.challenge-toolbar__heading { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.challenge-toolbar__heading h2 { margin: 0; font-size: 19px; letter-spacing: -.035em; }
.challenge-toolbar__heading span { color: var(--text-muted); font-size: 11px; }
.challenge-filter-row { display: flex; flex-wrap: wrap; align-items: center; gap: 9px; }
.challenge-my-filter { min-height: 34px; border: 0; border-radius: 7px; padding-inline: 12px; color: var(--text-secondary); background: transparent; font: inherit; font-size: 11px; font-weight: 700; white-space: nowrap; cursor: pointer; }
.challenge-my-filter.active { color: var(--text-primary); background: var(--surface-2); box-shadow: inset 0 0 0 1px var(--border-subtle); }
.challenge-filter-row select { min-height: 42px; min-width: 178px; border: 1px solid var(--border-subtle); border-radius: 9px; padding: 0 12px; color: var(--text-primary); background: var(--surface-1); font: inherit; font-size: 11px; }
.challenge-filter-row select:disabled { opacity: .58; }
.challenge-my-filter { min-height: 42px; border: 1px solid var(--border-subtle); background: var(--surface-1); }
.challenge-results-panel { min-height: 260px; border: 1px solid var(--border-subtle); border-radius: 13px; padding: 15px; background: color-mix(in srgb, var(--surface-1) 82%, var(--bg-base)); }
.challenge-card-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 13px; }
.challenge-skeleton { display: grid; gap: 12px; min-height: 250px; border: 1px solid var(--border-subtle); border-radius: 13px; padding: 15px; background: var(--surface-1); }
.challenge-skeleton i { display: block; align-self: center; height: 12px; border-radius: 99px; background: linear-gradient(90deg, var(--surface-2), color-mix(in srgb, var(--surface-2) 60%, var(--bg-base)), var(--surface-2)); background-size: 200% 100%; animation: challenge-shimmer 1.4s ease-in-out infinite; }
.challenge-skeleton i:nth-child(1) { width: 42%; }.challenge-skeleton i:nth-child(2) { width: 100%; height: 70px; }.challenge-skeleton i:nth-child(3) { width: 66%; }
@keyframes challenge-shimmer { to { background-position: -200% 0; } }
.challenge-state { display: grid; justify-items: center; gap: 8px; padding: 55px 16px; text-align: center; }
.challenge-state strong { font-size: 15px; }.challenge-state p { max-width: 520px; margin: 0; color: var(--text-secondary); font-size: 12px; }
.challenge-state--error strong, .challenge-inline-error { color: var(--danger, #b83a4b); }
.challenge-pagination { display: flex; align-items: center; justify-content: center; gap: 16px; margin-top: 16px; }
.challenge-pagination span { color: var(--text-secondary); font-size: 11px; font-variant-numeric: tabular-nums; }
.challenge-inline-error { margin: 12px 0 0; font-size: 12px; }
@media (max-width: 1040px) { .challenge-card-grid { grid-template-columns: repeat(2, minmax(0,1fr)); } }
@media (max-width: 680px) { .challenge-hero__inner { min-height: 196px; align-items: flex-start; flex-direction: column; justify-content: center; gap: 18px; }.challenge-hero::after { inset-inline-end: 5%; }.challenge-hero h1 { font-size: clamp(34px, 10vw, 48px); }.challenge-hero__copy > p:last-child { font-size: 12px; }.challenge-browser { padding-block: 22px 34px; }.challenge-filter-row { align-items: stretch; }.challenge-filter-row select { flex: 1; min-width: 130px; }.challenge-my-filter { flex: 1; }.challenge-results-panel { padding: 10px; }.challenge-card-grid { grid-template-columns: minmax(0,1fr); gap: 10px; }.challenge-skeleton { min-height: 218px; }.challenge-pagination { gap: 8px; }.challenge-pagination .challenge-button { padding-inline: 10px; font-size: 10px; } }
@media (prefers-reduced-motion: reduce) { .challenge-card, .challenge-button { transition: none; }.challenge-skeleton i { animation: none; } }
</style>
